import { TRPCError } from "@trpc/server";
import { analyzeTimetableImage, timetableImageInputSchema } from "../timetable-image";
import { publicProcedure, router } from "../_core/trpc";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ANALYSES_PER_WINDOW = 4;
const requestWindows = new Map<string, { count: number; resetAt: number }>();

function consumeAnalysisSlot(headers: Record<string, string | string[] | undefined>) {
  const forwarded = headers["x-forwarded-for"];
  const key = Array.isArray(forwarded) ? forwarded[0] || "unknown" : forwarded?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const current = requestWindows.get(key);
  const window = !current || current.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : current;
  if (window.count >= MAX_ANALYSES_PER_WINDOW) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تم بلوغ حد التحليل المؤقت. أعد المحاولة بعد بضع دقائق." });
  }
  window.count += 1;
  requestWindows.set(key, window);
}

export const timetableRouter = router({
  analyze: publicProcedure
    .input(timetableImageInputSchema)
    .mutation(async ({ input, ctx }) => {
      consumeAnalysisSlot(ctx.req.headers);
      return analyzeTimetableImage(input);
    }),
});
