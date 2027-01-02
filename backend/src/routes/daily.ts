import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/errors";
import { optionSchema } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { dailyQuestionIndex, dhakaDayKey, dayStart, streakFromDays } from "../services/engagement";
import { startOfDayInDhaka } from "../services/subscription";

const router = Router();

const answerSchema = z.object({ selectedOption: optionSchema });

/** The question of the day: deterministic per Dhaka day, answer key withheld. */
router.get("/", requireAuth, async (_req, res) => {
  const userId = currentUser(res).id;
  const dayKey = dhakaDayKey();

  const questions = await prisma.question.findMany({
    where: { isActive: true },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  if (questions.length === 0) throw new ApiError(404, "No questions available");

  const chosen = questions[dailyQuestionIndex(dayKey, questions.length)];
  const question = await prisma.question.findUnique({
    where: { id: chosen.id },
    include: { subject: true, topic: true },
  });
  if (!question) throw new ApiError(404, "Daily question not found");

  const answered = await prisma.dailyQuestionAnswer.findUnique({
    where: { userId_day: { userId, day: dayStart(dayKey) } },
  });

  res.json({
    day: dayKey,
    streak: await currentStreak(userId),
    question: {
      id: question.id,
      question: question.question,
      optionA: question.optionA,
      optionB: question.optionB,
      optionC: question.optionC,
      optionD: question.optionD,
      subject: question.subject.name,
      topic: question.topic.name,
      isPlaceholder: question.isPlaceholder,
    },
    answered: answered
      ? { selectedOption: answered.selectedOption, isCorrect: answered.isCorrect, correctAnswer: question.correctAnswer, explanation: question.explanation }
      : null,
  });
});

/** Answer today's question once. Idempotent per Dhaka day. */
router.post("/answer", requireAuth, validate({ body: answerSchema }), async (_req, res) => {
  const userId = currentUser(res).id;
  const { body } = validated<{ selectedOption: "A" | "B" | "C" | "D" }>(res);
  const dayKey = dhakaDayKey();

  const existing = await prisma.dailyQuestionAnswer.findUnique({
    where: { userId_day: { userId, day: dayStart(dayKey) } },
  });
  if (existing) {
    throw new ApiError(409, "You already answered today's question. Come back tomorrow.", undefined, "DAILY_ALREADY_ANSWERED");
  }

  const questions = await prisma.question.findMany({ where: { isActive: true }, select: { id: true }, orderBy: { id: "asc" } });
  if (questions.length === 0) throw new ApiError(404, "No questions available");
  const chosen = questions[dailyQuestionIndex(dayKey, questions.length)];
  const question = await prisma.question.findUnique({ where: { id: chosen.id } });
  if (!question) throw new ApiError(404, "Daily question not found");

  const isCorrect = question.correctAnswer === body.selectedOption;
  await prisma.dailyQuestionAnswer.create({
    data: { userId, day: dayStart(dayKey), questionId: question.id, selectedOption: body.selectedOption, isCorrect },
  });

  res.status(201).json({
    isCorrect,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
    streak: await currentStreak(userId),
  });
});

/**
 * Study streak in Dhaka days: a day counts when the user submitted an exam or
 * answered the daily question. Today may still be empty without breaking it.
 */
export async function currentStreak(userId: string, now: Date = new Date()): Promise<number> {
  const since = new Date(startOfDayInDhaka(now).getTime() - 400 * 24 * 60 * 60 * 1000);
  const [attempts, daily] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId, status: "SUBMITTED", submittedAt: { gte: since } },
      select: { submittedAt: true },
    }),
    prisma.dailyQuestionAnswer.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
  ]);

  const days = [
    ...attempts.map((a) => (a.submittedAt ? dhakaDayKey(a.submittedAt) : null)),
    ...daily.map((d) => dhakaDayKey(d.createdAt)),
  ].filter((d): d is string => d !== null);

  return streakFromDays(days, dhakaDayKey(now));
}

export default router;
