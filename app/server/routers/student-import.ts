import { TRPCError } from "@trpc/server";
import { analyzeStudentImport, studentImportInputSchema } from "../student-import";
import { publicProcedure, router } from "../_core/trpc";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ANALYSES_PER_WINDOW = 4;
const requestWindows = new Map<string, { count: number; resetAt: number }>();

function requestKey(headers: Record<string, string | string[] | undefined>): string {
  const forwarded = headers["x-forwarded-for"];
  return Array.isArray(forwarded) ? forwarded[0] || "unknown" : forwarded?.split(",")[0]?.trim() || "unknown";
}

function consumeAnalysisSlot(headers: Record<string, string | string[] | undefined>) {
  const key = requestKey(headers);
  const now = Date.now();
  const current = requestWindows.get(key);
  const window = !current || current.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : current;
  if (window.count >= MAX_ANALYSES_PER_WINDOW) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تم بلوغ حد تحليل الملفات مؤقتاً. أعد المحاولة بعد بضع دقائق." });
  }
  window.count += 1;
  requestWindows.set(key, window);
}

export const studentImportRouter = router({
  analyze: publicProcedure.input(studentImportInputSchema).mutation(async ({ input, ctx }) => {
    consumeAnalysisSlot(ctx.req.headers);
    try {
      return await analyzeStudentImport(input);
    } catch (error) {
      console.error("Student import analysis failed", error);
      throw new TRPCError({ code: "BAD_REQUEST", message: error instanceof Error ? error.message : "تعذر تحليل ملف قائمة التلاميذ." });
    }
  }),
});
