import { z } from "zod";
import { invokeLLM, listLLMModels, type MessageContent } from "./_core/llm";

const SUPPORTED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

export const studentImportInputSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(SUPPORTED_MIME_TYPES),
  dataUrl: z.string().startsWith("data:").max(18_000_000),
});

const studentSchema = z.object({
  name: z.string(),
  regId: z.string(),
  gender: z.string(),
  birthDate: z.string(),
});

const groupSchema = z.object({
  sourceName: z.string(),
  confidence: z.number().min(0).max(1),
  students: z.array(studentSchema),
});

const analysisSchema = z.object({
  sourceSummary: z.string(),
  groups: z.array(groupSchema).min(1),
});

export type StudentImportAnalysis = z.infer<typeof analysisSchema>;

export const studentImportOutputSchema = {
  name: "teacher_student_list_import",
  strict: true,
  schema: {
    type: "object",
    properties: {
      sourceSummary: { type: "string" },
      groups: {
        type: "array",
        items: {
          type: "object",
          properties: {
            sourceName: { type: "string" },
            confidence: { type: "number" },
            students: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  regId: { type: "string" },
                  gender: { type: "string" },
                  birthDate: { type: "string" },
                },
                required: ["name", "regId", "gender", "birthDate"],
                additionalProperties: false,
              },
            },
          },
          required: ["sourceName", "confidence", "students"],
          additionalProperties: false,
        },
      },
    },
    required: ["sourceSummary", "groups"],
    additionalProperties: false,
  },
} as const;

const clean = (value: string) => String(value || "").replace(/\s+/g, " ").trim();
const normalizeDate = (value: string) => {
  const raw = clean(value).replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit).toString());
  const match = raw.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  return match ? `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}` : raw;
};

export function normalizeStudentImportAnalysis(value: StudentImportAnalysis): StudentImportAnalysis {
  const seen = new Set<string>();
  return {
    sourceSummary: clean(value.sourceSummary),
    groups: value.groups.map(group => ({
      sourceName: clean(group.sourceName) || "قسم غير محدد",
      confidence: Math.max(0, Math.min(1, Number(group.confidence) || 0)),
      students: group.students.map(student => ({
        name: clean(student.name),
        regId: clean(student.regId),
        gender: clean(student.gender),
        birthDate: normalizeDate(student.birthDate),
      })).filter(student => {
        const key = `${group.sourceName}|${student.name}|${student.regId}`;
        if (!student.name || seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    })).filter(group => group.students.length),
  };
}

function responseContentAsText(content: string | Array<MessageContent>): string {
  if (typeof content === "string") return content;
  return content.filter((part): part is Extract<MessageContent, { type: "text" }> => typeof part !== "string" && part.type === "text").map(part => part.text).join("\n");
}

export async function analyzeStudentImport(input: z.infer<typeof studentImportInputSchema>): Promise<StudentImportAnalysis> {
  const parsedInput = studentImportInputSchema.parse(input);
  const { data: models } = await listLLMModels();
  const model = models.find(item => item.id === "gemini-3-flash-preview")?.id || models.find(item => item.id === "gpt-5-mini")?.id || models[0]?.id;
  if (!model) throw new Error("لا يتوفر نموذج تحليل حالياً.");

  const document: MessageContent = parsedInput.mimeType === "application/pdf"
    ? { type: "file_url", file_url: { url: parsedInput.dataUrl, mime_type: "application/pdf" } }
    : { type: "image_url", image_url: { url: parsedInput.dataUrl, detail: "high" } };

  const response = await invokeLLM({
    model,
    maxTokens: 24_000,
    response_format: { type: "json_schema", json_schema: studentImportOutputSchema },
    messages: [
      {
        role: "system",
        content: "أنت خبير في قراءة قوائم التلاميذ الجزائرية المصورة. استخرج الأسماء من الجدول فقط، ولا تخترع أي اسم. قد يحتوي PDF على عدة صفحات وأقسام؛ اجمع كل تلاميذ القسم نفسه في مجموعة واحدة، واستعمل عنوان القسم الظاهر في رأس الصفحة. في كل صف استخرج الاسم واللقب، رقم الترتيب أو التسجيل إن ظهر، الجنس، وتاريخ الميلاد. لا تعتبر رقم الترتيب رقم تسجيل إلا إذا لم يوجد عمود آخر واضح؛ عندها ضعه في regId. اترك الحقل فارغاً إذا لم يكن مقروءاً. حافظ على ترتيب الصفوف. صحح اتجاه النص العربي المعكوس الناتج عن OCR فقط عندما يكون واضحاً. confidence بين 0 و1 حسب وضوح الجدول، وليس حسب التخمين.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: `حلل الملف «${parsedInput.fileName}» وأرجع الأقسام والتلاميذ وفق المخطط المطلوب فقط. هذا الملف مخصص للاستيراد إلى تطبيق الأستاذ، لذلك لا تضع أي شرح خارج JSON.` },
          document,
        ],
      },
    ],
  });

  const rawContent = responseContentAsText(response.choices[0]?.message.content || "");
  if (!rawContent) throw new Error("لم تُرجع خدمة التحليل نتيجة قابلة للقراءة.");
  return normalizeStudentImportAnalysis(analysisSchema.parse(JSON.parse(rawContent)));
}
