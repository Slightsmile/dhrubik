import { Router } from "express";
import { prisma } from "../lib/prisma";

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

export default router;
