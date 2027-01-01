import { z } from "zod";
import { invokeLLM, listLLMModels, type MessageContent } from "./_core/llm";

const SUPPORTED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const progressionInputSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(SUPPORTED_MIME_TYPES),
  dataUrl: z.string().startsWith("data:").max(18_000_000),
});

const lessonSchema = z.object({
  title: z.string(),
  domain: z.string().optional().default(""),
  week: z.string().optional().default(""),
  elements: z.array(z.string()),
  competencies: z.array(z.string()),
  activities: z.array(z.string()),
  notes: z.string(),
  hours: z.string(),
});

const unitSchema = z.object({
  title: z.string(),
  domain: z.string().optional().default(""),
  week: z.string().optional().default(""),
  notes: z.string(),
  hours: z.string(),
  lessons: z.array(lessonSchema),
});

const curriculumSchema = z.object({
  subject: z.string(),
  stage: z.string(),
  level: z.string(),
  track: z.string(),
  schoolYear: z.string(),
  notes: z.string(),
  confidence: z.number().min(0).max(1),
  units: z.array(unitSchema),
});

const analysisSchema = z.object({
  sourceSummary: z.string(),
  curricula: z.array(curriculumSchema).min(1),
});

export type ProgressionAnalysis = z.infer<typeof analysisSchema>;

export const progressionOutputSchema = {
  name: "teacher_progression_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      sourceSummary: { type: "string" },
      curricula: {
        type: "array",
        items: {
          type: "object",
          properties: {
            subject: { type: "string" },
            stage: { type: "string" },
            level: { type: "string" },
            track: { type: "string" },
            schoolYear: { type: "string" },
            notes: { type: "string" },
            confidence: { type: "number" },
            units: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  domain: { type: "string" },
                  week: { type: "string" },
                  notes: { type: "string" },
                  hours: { type: "string" },
                  lessons: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string" },
                        domain: { type: "string" },
                        week: { type: "string" },
                        elements: { type: "array", items: { type: "string" } },
                        competencies: { type: "array", items: { type: "string" } },
                        activities: { type: "array", items: { type: "string" } },
                        notes: { type: "string" },
                        hours: { type: "string" },
                      },
                      required: ["title", "domain", "week", "elements", "competencies", "activities", "notes", "hours"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["title", "domain", "week", "notes", "hours", "lessons"],
                additionalProperties: false,
              },
            },
          },
          required: ["subject", "stage", "level", "track", "schoolYear", "notes", "confidence", "units"],
          additionalProperties: false,
        },
      },
    },
    required: ["sourceSummary", "curricula"],
    additionalProperties: false,
  },
} as const;

const cleanText = (value: string) => value.replace(/\s+/g, " ").trim();

const cleanLines = (items: string[]) =>
  items.map(cleanText).filter(Boolean).filter((item, index, list) => list.indexOf(item) === index);

export function normalizeProgressionAnalysis(value: ProgressionAnalysis): ProgressionAnalysis {
  return {
    sourceSummary: cleanText(value.sourceSummary),
    curricula: value.curricula.map(curriculum => ({
      ...curriculum,
      subject: cleanText(curriculum.subject),
      stage: cleanText(curriculum.stage),
      level: cleanText(curriculum.level),
      track: cleanText(curriculum.track),
      schoolYear: cleanText(curriculum.schoolYear),
      notes: cleanText(curriculum.notes),
      confidence: Math.max(0, Math.min(1, Number(curriculum.confidence) || 0)),
      units: curriculum.units
        .reduce<Array<(typeof curriculum.units)[number] & { inheritedDomain: string }>>((acc, unit) => {
          // عنوان المجال فوق الجدول يرثه كل وحداته حتى عنوان مجال جديد
          const inheritedDomain = cleanText(unit.domain || "")
            || cleanText(unit.lessons.find(lesson => cleanText(lesson.domain || ""))?.domain || "")
            || acc[acc.length - 1]?.inheritedDomain || "";
          acc.push({ ...unit, inheritedDomain });
          return acc;
        }, [])
        .map(unit => ({
          title: cleanText(unit.title),
          domain: unit.inheritedDomain,
          week: cleanText(unit.week || ""),
          notes: cleanText(unit.notes),
          hours: cleanText(unit.hours),
          lessons: unit.lessons
            .map(lesson => ({
              title: cleanText(lesson.title),
              domain: cleanText(lesson.domain || unit.inheritedDomain || ""),
              week: cleanText(lesson.week || unit.week || ""),
              elements: cleanLines(lesson.elements),
              competencies: cleanLines(lesson.competencies),
              activities: cleanLines(lesson.activities),
              notes: cleanText(lesson.notes),
              hours: cleanText(lesson.hours),
            }))
            .filter(lesson => lesson.title || lesson.elements.length || lesson.competencies.length),
        }))
        .filter(unit => unit.title || unit.lessons.length),
    })),
  };
}

function responseContentAsText(content: string | Array<MessageContent>): string {
  if (typeof content === "string") return content;
  return content
    .filter((part): part is Extract<MessageContent, { type: "text" }> => typeof part !== "string" && part.type === "text")
    .map(part => part.text)
    .join("\n");
}

export async function analyzeProgression(input: z.infer<typeof progressionInputSchema>): Promise<ProgressionAnalysis> {
  const parsedInput = progressionInputSchema.parse(input);
  const { data: models } = await listLLMModels();
  const model = models.find(item => item.id === "gemini-3-flash-preview")?.id
    || models.find(item => item.id === "gpt-5-mini")?.id
    || models[0]?.id;

  if (!model) throw new Error("لا يتوفر نموذج تحليل حالياً.");

  const document: MessageContent = parsedInput.mimeType === "application/pdf"
    ? { type: "file_url", file_url: { url: parsedInput.dataUrl, mime_type: "application/pdf" } }
    : { type: "image_url", image_url: { url: parsedInput.dataUrl, detail: "high" } };

  const response = await invokeLLM({
    model,
    maxTokens: 24_000,
    response_format: { type: "json_schema", json_schema: progressionOutputSchema },
    messages: [
      {
        role: "system",
        content: "أنت محلل دقيق للوثائق التربوية الجزائرية. استخرج البيانات حصراً من الوثيقة المرفقة. لا تخمّن أي درس أو مادة أو مستوى. وثيقة واحدة قد تضم عدة مواد أو مستويات أو شعب؛ أنشئ سجلاً مستقلاً في curricula لكل مجموعة تعليمية منفصلة. احتفظ بصياغة العربية كما وردت، وصحح فقط ترتيب النص الناتج من PDF عندما يكون واضحاً. البنية المعتادة: مجال تعلمي ثم وحدات ثم دروس/مواضيع بعناصر ومدة زمنية؛ انتبه خاصة لعنوان «المجال التعلمي: ...» المكتوب فوق كل جدول لا داخل صفوفه: اقرأه وانسخه حرفيًا في domain لكل وحدة ودرس في ذلك الجدول حتى يظهر عنوان مجال جديد، ولا تترك domain فارغًا ما دام العنوان موجودًا في الوثيقة، والمدة في hours، والأسبوع في week إن ذُكر صراحة فقط. لا تخلط بين الوحدة والدرس: إذا احتوت الوثيقة على مجالات ووحدات فقط ولا تذكر دروساً صريحة، ضع عنوان الوحدة أيضاً كدرس واحد مع عناصرها. لا تخترع ترتيباً زمنياً أو تواريخ أسبوعية عندما لا تكون مذكورة. اترك النص غير المتاح فارغاً، وحدد confidence منخفضة عند ضعف القراءة."
      },
      {
        role: "user",
        content: [
          { type: "text", text: `حلل الملف «${parsedInput.fileName}». أرجع النتيجة وفق المخطط المطلوب فقط.` },
          document,
        ],
      },
    ],
  });

  const rawContent = responseContentAsText(response.choices[0]?.message.content || "");
  if (!rawContent) throw new Error("لم تُرجع خدمة التحليل نتيجة قابلة للقراءة.");

  return normalizeProgressionAnalysis(analysisSchema.parse(JSON.parse(rawContent)));
}
