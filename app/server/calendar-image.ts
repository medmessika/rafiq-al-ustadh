import { z } from "zod";
import { invokeLLM, listLLMModels, type MessageContent } from "./_core/llm";

const imageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export const calendarImageInputSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(imageMimeTypes),
  dataUrl: z.string().startsWith("data:").max(18_000_000),
});

const pausePeriodSchema = z.object({
  name: z.string(),
  type: z.enum(["holiday", "exams"]),
  start: z.string(),
  end: z.string(),
  confidence: z.number().min(0).max(1),
});

const calendarImageAnalysisSchema = z.object({
  sourceSummary: z.string(),
  periods: z.array(pausePeriodSchema),
});

export type CalendarImageAnalysis = z.infer<typeof calendarImageAnalysisSchema>;

export const calendarImageOutputSchema = {
  name: "teacher_calendar_image_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      sourceSummary: { type: "string" },
      periods: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            type: { type: "string", enum: ["holiday", "exams"] },
            start: { type: "string" },
            end: { type: "string" },
            confidence: { type: "number" },
          },
          required: ["name", "type", "start", "end", "confidence"],
          additionalProperties: false,
        },
      },
    },
    required: ["sourceSummary", "periods"],
    additionalProperties: false,
  },
} as const;

const arabicDigits: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

const cleanText = (value: string) => String(value || "").replace(/\s+/g, " ").trim();

export function normalizeCalendarDate(value: string): string {
  const text = cleanText(value)
    .replace(/[٠-٩]/g, digit => arabicDigits[digit] || digit)
    .replace(/[/.]/g, "-");
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) {
    const alt = text.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (!alt) return "";
    match = [alt[0], alt[3], alt[2], alt[1]] as unknown as RegExpMatchArray;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function normalizeCalendarImageAnalysis(value: CalendarImageAnalysis): CalendarImageAnalysis {
  const seen = new Set<string>();
  return {
    sourceSummary: cleanText(value.sourceSummary),
    periods: value.periods
      .map(period => {
        let start = normalizeCalendarDate(period.start);
        let end = normalizeCalendarDate(period.end) || start;
        if (start && end && end < start) [start, end] = [end, start];
        return {
          name: cleanText(period.name) || (period.type === "exams" ? "فترة اختبارات" : "عطلة"),
          type: period.type,
          start,
          end,
          confidence: Math.max(0, Math.min(1, Number(period.confidence) || 0)),
        };
      })
      .filter(period => Boolean(period.start && period.end))
      .filter(period => {
        const key = `${period.type}|${period.start}|${period.end}|${period.name}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.start.localeCompare(b.start)),
  };
}

function responseContentAsText(content: string | Array<MessageContent>): string {
  if (typeof content === "string") return content;
  return content
    .filter((part): part is Extract<MessageContent, { type: "text" }> => typeof part !== "string" && part.type === "text")
    .map(part => part.text)
    .join("\n");
}

export async function analyzeCalendarImage(input: z.infer<typeof calendarImageInputSchema>): Promise<CalendarImageAnalysis> {
  const parsedInput = calendarImageInputSchema.parse(input);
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
    response_format: { type: "json_schema", json_schema: calendarImageOutputSchema },
    messages: [
      {
        role: "system",
        content: "أنت محلل دقيق لرزنامات العطل المدرسية والاختبارات في التعليم الجزائري. استخرج من الصورة المرفقة حصراً فترات العطل المدرسية وفترات الاختبارات/الفروض الرسمية الظاهرة فيها. لكل فترة: name كما ورد في الصورة (مثل عطلة الشتاء أو اختبارات الفصل الأول)، type إما holiday للعطلة أو exams للاختبارات، start تاريخ أول يوم وend تاريخ آخر يوم بصيغة YYYY-MM-DD بأرقام 0-9. إذا ذُكر تاريخ البداية ومدة بالأيام فاحسب تاريخ النهاية. إذا ذُكر يوم واحد فقط فاجعله البداية والنهاية معاً. لا تخترع فترة أو تاريخاً غير ظاهر، ولا تستخرج أيام الدراسة العادية أو المناسبات ذات اليوم الواحد إلا إن وردت كعطلة صريحة. لا تكرر الفترة نفسها، وحدد confidence منخفضة عند ضعف القراءة. أرجع النتيجة وفق المخطط المطلوب فقط.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: `حلل صورة رزنامة العطل والاختبارات «${parsedInput.fileName}».` },
          document,
        ],
      },
    ],
  });
  const rawContent = responseContentAsText(response.choices[0]?.message.content || "");
  if (!rawContent) throw new Error("لم تُرجع خدمة التحليل نتيجة قابلة للقراءة.");
  return normalizeCalendarImageAnalysis(calendarImageAnalysisSchema.parse(JSON.parse(rawContent)));
}
