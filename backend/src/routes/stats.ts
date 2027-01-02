import { Router } from "express";
import { prisma } from "../lib/prisma";
import { currentUser, requireAdmin, requireAuth, requirePro } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { adminAuditQuerySchema } from "../lib/adminSchemas";
import { listAuditLogs } from "../services/audit";
import { getProgressReport } from "../services/analytics";

const router = Router();

/** Public, aggregate-only usage numbers shown on the landing page once they are real. */
router.get("/public", async (_req, res) => {
  const [mocksTaken, questionsAnswered] = await Promise.all([
    prisma.examAttempt.count({
      where: { status: "SUBMITTED", mode: { in: ["FULL_MOCK", "QUICK_RUN"] } },
    }),
    prisma.attemptAnswer.count({
      where: {
        selectedOption: { not: null },
        attempt: { status: "SUBMITTED", mode: { in: ["FULL_MOCK", "QUICK_RUN"] } },
      },
    }),
  ]);
  res.json({ mocksTaken, questionsAnswered });
});

/** Progress analytics: score trend, per-subject accuracy, predicted band. Pro-only. */
router.get("/progress", requireAuth, requirePro, async (_req, res) => {
  res.json(await getProgressReport(currentUser(res).id));
});

/** Admin audit trail of question bank / config changes. */
router.get("/audit", requireAuth, requireAdmin, validate({ query: adminAuditQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { page?: number; pageSize?: number; target?: string }>(res);
  res.json(
    await listAuditLogs({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      target: query.target ?? undefined,
    }),
  );
});

export default router;