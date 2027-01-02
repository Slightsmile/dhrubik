import { Router } from "express";
import { AnswerOption, type Question } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { isAttemptOpen } from "../lib/examUtils";
import { prisma } from "../lib/prisma";
import { explainSchema } from "../lib/schemas";
import { currentUser, requireAuth, requirePro } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { analyzeWeakness, explainQuestion } from "../services/ai";
import { getUserStats } from "../services/history";

const router = Router();

// Every AI feature is Pro-only and rate limited (aiLimiter is mounted on /api/ai).
router.use(requireAuth, requirePro);

/**
 * "Explain simply": a beginner-friendly explanation with an example and a
 * mnemonic. Refuses questions that sit in one of the user's open exams.
 */
router.post("/explain", validate({ body: explainSchema }), async (_req, res) => {
  const userId = currentUser(res).id;
  const { body } = validated<{ questionId: string; selectedOption?: AnswerOption | null; language?: "en" | "bn" }>(res);

  const question = await prisma.question.findUnique({
    where: { id: body.questionId },
    include: { subject: { select: { name: true } }, topic: { select: { name: true } } },
  });
  if (!question) throw new ApiError(404, "Question not found");

  const open = await prisma.attemptAnswer.findFirst({
    where: { questionId: body.questionId, attempt: { userId, status: "IN_PROGRESS" } },
    include: { attempt: { select: { status: true, endsAt: true } } },
  });
  if (open && isAttemptOpen(open.attempt)) {
    throw new ApiError(409, "Finish the exam in progress before asking about its questions", undefined, "EXAM_IN_PROGRESS");
  }

  res.json(
    await explainQuestion(toExplainInput(question, body.selectedOption ?? null, body.language ?? "en"), { userId }),
  );
});

/** Weakness report + personalised 7-day study plan from the user's history. */
router.get("/weakness-analysis", async (_req, res) => {
  const userId = currentUser(res).id;
  const stats = await getUserStats(userId);
  res.json(await analyzeWeakness(stats, { userId }));
});

function toExplainInput(
  q: Question & { subject: { name: string }; topic: { name: string } },
  selectedOption: AnswerOption | null,
  language: "en" | "bn",
) {
  return {
    questionId: q.id,
    question: q.question,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    correctAnswer: q.correctAnswer,
    selectedOption,
    explanation: q.explanation,
    subject: q.subject.name,
    topic: q.topic.name,
    language,
  };
}

export default router;
