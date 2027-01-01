import { z } from "zod";
import { invokeLLM, listLLMModels, type MessageContent } from "./_core/llm";

const imageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export const timetableImageInputSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(imageMimeTypes),
  dataUrl: z.string().startsWith("data:").max(18_000_000),
});

const dayKeys = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

const timetableSlotSchema = z.object({
  day: z.enum(dayKeys),
  start: z.string(),
  end: z.string(),
  groupLabel: z.string(),
  room: z.string(),
  confidence: z.number().min(0).max(1),
});

const timetableImageAnalysisSchema = z.object({
  sourceSummary: z.string(),
  slots: z.array(timetableSlotSchema),
});

export type TimetableImageAnalysis = z.infer<typeof timetableImageAnalysisSchema>;

export const timetableImageOutputSchema = {
  name: "teacher_timetable_image_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      sourceSummary: { type: "string" },
      slots: {
        type: "array",
        items: {
          type: "object",
          properties: {
            day: { type: "string", enum: [...dayKeys] },
            start: { type: "string" },
            end: { type: "string" },
            groupLabel: { type: "string" },
            room: { type: "string" },
            confidence: { type: "number" },
          },
          required: ["day", "start", "end", "groupLabel", "room", "confidence"],
          additionalProperties: false,
        },
      },
    },
    required: ["sourceSummary", "slots"],
    additionalProperties: false,
  },
} as const;

const arabicDigits: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

const cleanText = (value: string) => String(value || "").replace(/\s+/g, " ").trim();

export function normalizeTimetableTime(value: string): string {
  const compact = cleanText(value)
    .replace(/[٠-٩]/g, digit => arabicDigits[digit] || digit)
    .replace(/[hH](\d{1,2})/g, ":$1")
    .replace(/[hH]/g, "")
    .replace(/\s+/g, "");
  const match = compact.match(/^(\d{1,2})(?::(\d{1,2}))?$/);
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function normalizeTimetableImageAnalysis(value: TimetableImageAnalysis): TimetableImageAnalysis {
  const seen = new Set<string>();
  return {
    sourceSummary: cleanText(value.sourceSummary),
    slots: value.slots
      .map(slot => ({
        day: slot.day,
        start: normalizeTimetableTime(slot.start),
        end: normalizeTimetableTime(slot.end),
        groupLabel: cleanText(slot.groupLabel),
        room: cleanText(slot.room),
        confidence: Math.max(0, Math.min(1, Number(slot.confidence) || 0)),
      }))
      .filter(slot => Boolean(slot.start && slot.end && slot.groupLabel))
      .filter(slot => {
        const key = `${slot.day}|${slot.start}|${slot.end}|${slot.groupLabel}|${slot.room}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
  };
}

function responseContentAsText(content: string | Array<MessageContent>): string {
  if (typeof content === "string") return content;
  return content
    .filter((part): part is Extract<MessageContent, { type: "text" }> => typeof part !== "string" && part.type === "text")
    .map(part => part.text)
    .join("\n");
}

export async function analyzeTimetableImage(input: z.infer<typeof timetableImageInputSchema>): Promise<TimetableImageAnalysis> {
  const parsedInput = timetableImageInputSchema.parse(input);
  const { data: models } = await listLLMModels();
  const model = models.find(item => item.id === "gemini-3-flash-preview")?.id
    || models.find(item => item.id === "gpt-5-mini")?.id
    || models[0]?.id;
  if (!model) throw new Error("لا يتوفر نموذج تحليل حالياً.");

  const document: MessageContent = {
    type: "image_url",
    image_url: { url: parsedInput.dataUrl, detail: "high" },
  };
  const response = await invokeLLM({
    model,
    maxTokens: 10_000,
    response_format: { type: "json_schema", json_schema: timetableImageOutputSchema },
    messages: [
      {
        role: "system",
        content: "أنت محلل دقيق لجداول توقيت أساتذة التعليم الجزائري. استخرج الحصص الظاهرة حصراً من صورة الجدول المرفقة. تعامل مع الجداول الأفقية أو العمودية، المصورة بزاوية، ذات الأعمدة أو الصفوف المدمجة، والتي تضع الأيام في الأعلى أو على اليمين/اليسار، كما تعامل مع الساعات بصيغة 08h أو 08:00 أو 8-9 أو 09h - 08h. حدّد أولاً محور الأيام ومحور التوقيت، ثم اربط كل خلية غير فارغة بيومها وفترتها، حتى إن كانت الخلية ممتدة عبر حصتين. حوّل اليوم إلى أحد المفاتيح sunday أو monday أو tuesday أو wednesday أو thursday فقط. أرجع بداية الحصة ونهايتها بصيغة HH:MM بأرقام 0-9؛ إذا كان رأس العمود مكتوباً 09h - 08h فالبداية 08:00 والنهاية 09:00، وإذا كان مكتوباً 08h30 - 10h00 فالبداية 08:30 والنهاية 10:00. احتفظ باسم القسم أو الفوج كما ظهر في الخلية في groupLabel، ولا تحاول مطابقة الاسم بقوائم خارج الصورة. اكتب room فقط إذا كان مكتوباً بوضوح، وإلا اتركه فارغاً. لا تخترع حصة أو يوماً أو قاعة من خانة فارغة أو غير مقروءة. لا تكرر الخلية نفسها، وحدد confidence منخفضة عند ضعف القراءة. أرجع النتيجة وفق المخطط المطلوب فقط."
      },
      {
        role: "user",
        content: [
          { type: "text", text: `حلل صورة جدول التوقيت «${parsedInput.fileName}».` },
          document,
        ],
      },
    ],
  });
  const rawContent = responseContentAsText(response.choices[0]?.message.content || "");
  if (!rawContent) throw new Error("لم تُرجع خدمة التحليل نتيجة قابلة للقراءة.");
  return normalizeTimetableImageAnalysis(timetableImageAnalysisSchema.parse(JSON.parse(rawContent)));
}
