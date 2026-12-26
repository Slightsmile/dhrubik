import { Prisma, type ExamConfig } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { MODE_LABEL, toAttemptSummary, type ExamQuestion } from "../lib/examTypes";
import { computeEndsAt, isAttemptExpired, isAttemptOpen, shuffle } from "../lib/examUtils";
import { prisma } from "../lib/prisma";
import type { ConfigMode, SaveAnswerInput } from "../lib/schemas";
import { countTodayAttempts, getPlanState, startOfDayInDhaka } from "./subscription";

// Each answer together with its question text and subject/topic names.
const questionInclude = {
  question: {
    include: { subject: { select: { id: true, name: true } }, topic: { select: { id: true, name: true } } },
  },
} as const satisfies Prisma.AttemptAnswerInclude;

type AnswerWithQuestion = Prisma.AttemptAnswerGetPayload<{ include: typeof questionInclude }>;

// Query args: an attempt plus its answers in exam order.
const attemptWithAnswers = {
  include: { answers: { include: questionInclude, orderBy: { position: "asc" } } },
} as const satisfies Prisma.ExamAttemptDefaultArgs;

export async function getOwnedAttempt(userId: string, attemptId: string) {
  const attempt = await prisma.examAttempt.findUnique({ where: { id: attemptId }, ...attemptWithAnswers });
  // 404 (not 403) so attempt ids of other users can't be probed.
  if (!attempt || attempt.userId !== userId) throw new ApiError(404, "Exam attempt not found");
  return attempt;
}

/** Question + option fields only — no answer key. */
export function toExamQuestion(answer: AnswerWithQuestion): ExamQuestion {
  const q = answer.question;
  return {
    id: q.id,
    position: answer.position,
    question: q.question,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    subjectId: q.subjectId,
    subject: q.subject.name,
    topicId: q.topicId,
    topic: q.topic.name,
    isPlaceholder: q.isPlaceholder,
    selectedOption: answer.selectedOption,
    isMarkedForReview: answer.isMarkedForReview,
  };
}

export interface ExamConfigView {
  mode: ConfigMode;
  questionCount: number;
  durationMinutes: number;
  marksCorrect: number;
  marksWrong: number;
  passPercentage: number;
  freeDailyLimit: number;
  availableQuestions: number;
}

function toConfigView(config: ExamConfig, availableQuestions: number): ExamConfigView {
  return {
    mode: config.mode as ConfigMode,
    questionCount: config.questionCount,
    durationMinutes: config.durationMinutes,
    marksCorrect: config.marksCorrect,
    marksWrong: config.marksWrong,
    passPercentage: config.passPercentage,
    freeDailyLimit: config.freeDailyLimit,
    availableQuestions,
  };
}

/** Everything the dashboard needs to render the exam mode cards. */
export async function getExamConfigs(userId: string) {
  const [configs, activeCount, plan, usedToday, inProgress] = await Promise.all([
    prisma.examConfig.findMany({ orderBy: { durationMinutes: "desc" } }),
    prisma.question.count({ where: { isActive: true } }),
    getPlanState(userId),
    countTodayAttempts(userId),
    prisma.examAttempt.findMany({
      where: { userId, status: "IN_PROGRESS", mode: { in: ["FULL_MOCK", "QUICK_RUN"] } },
      select: { id: true, mode: true, status: true, endsAt: true },
    }),
  ]);

  return {
    isActivePro: plan.isActivePro,
    usedToday,
    resetsAt: new Date(startOfDayInDhaka().getTime() + 24 * 60 * 60 * 1000),
    configs: configs.map((c) => ({
      ...toConfigView(c, activeCount),
      usedToday: usedToday[c.mode as ConfigMode] ?? 0,
      inProgressId:
        inProgress.find((a) => a.mode === c.mode && !isAttemptExpired(a))?.id ?? null,
    })),
  };
}

/**
 * Starts an exam: checks the plan / Free daily limit, draws a random set of
 * active questions matching the ExamConfig, and fixes `endsAt` on the server.
 */
export async function startExam(userId: string, mode: ConfigMode) {
  const config = await prisma.examConfig.findUnique({ where: { mode } });
  if (!config) throw new ApiError(404, `No exam configuration for ${mode}`);

  const plan = await getPlanState(userId);
  if (!plan.isActivePro) {
    const usedToday = (await countTodayAttempts(userId))[mode];
    if (usedToday >= config.freeDailyLimit) {
      throw new ApiError(
        403,
        `Free plan allows ${config.freeDailyLimit} ${MODE_LABEL[mode]} per day. Upgrade to Pro for unlimited exams.`,
        {
          usedToday,
          limit: config.freeDailyLimit,
          resetsAt: new Date(startOfDayInDhaka().getTime() + 24 * 60 * 60 * 1000),
        },
        "DAILY_LIMIT_REACHED",
      );
    }
  }

  const inProgress = await prisma.examAttempt.findFirst({
    where: { userId, mode, status: "IN_PROGRESS", endsAt: { gt: new Date() } },
  });
  if (inProgress) {
    throw new ApiError(409, "You already have this exam in progress", { attemptId: inProgress.id }, "ATTEMPT_IN_PROGRESS");
  }

  const pool = await prisma.question.findMany({ where: { isActive: true }, select: { id: true } });
  if (pool.length === 0) throw new ApiError(409, "The question bank is empty", undefined, "EMPTY_QUESTION_BANK");
  const picked = shuffle(pool.map((q) => q.id)).slice(0, config.questionCount);

  const now = new Date();
  const attempt = await prisma.examAttempt.create({
    data: {
      userId,
      mode,
      status: "IN_PROGRESS",
      startedAt: now,
      endsAt: computeEndsAt(now, config.durationMinutes),
      totalQuestions: picked.length,
      answers: { create: picked.map((questionId, position) => ({ questionId, position })) },
    },
  });
  return toAttemptSummary(attempt, now);
}

/** Attempt state for the exam screen. Never contains answers or explanations. */
export async function getExamSession(userId: string, attemptId: string) {
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status === "SUBMITTED") {
    throw new ApiError(409, "This exam has already been submitted", { attemptId }, "EXAM_SUBMITTED");
  }
  if (isAttemptOpen(attempt)) {
    const config = await prisma.examConfig.findUnique({ where: { mode: attempt.mode as ConfigMode } });
    return {
      attempt: { ...toAttemptSummary(attempt), serverTime: new Date() },
      config: config && {
        marksCorrect: config.marksCorrect,
        marksWrong: config.marksWrong,
        passPercentage: config.passPercentage,
      },
      questions: attempt.answers.map(toExamQuestion),
    };
  }
  throw new ApiError(409, "Time is up — this exam is being submitted", { attemptId }, "EXAM_EXPIRED");
}

/** Real-time save of a selected option and/or the review flag. */
export async function saveAnswer(userId: string, attemptId: string, input: SaveAnswerInput) {
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status === "SUBMITTED") {
    throw new ApiError(409, "This exam has already been submitted", undefined, "EXAM_SUBMITTED");
  }
  if (!isAttemptOpen(attempt)) {
    throw new ApiError(403, "Time is up — answers can no longer be changed", undefined, "EXAM_EXPIRED");
  }

  try {
    const answer = await prisma.attemptAnswer.update({
      where: { attemptId_questionId: { attemptId, questionId: input.questionId } },
      data: {
        ...(input.selectedOption !== undefined && { selectedOption: input.selectedOption }),
        ...(input.isMarkedForReview !== undefined && { isMarkedForReview: input.isMarkedForReview }),
      },
    });
    return { serverTime: new Date(), answer: { questionId: answer.questionId, selectedOption: answer.selectedOption, isMarkedForReview: answer.isMarkedForReview } };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      throw new ApiError(404, "Question is not part of this exam");
    }
    throw err;
  }
}

/** Latest attempts, newest first. */
export async function listAttempts(userId: string, limit = 20) {
  const attempts = await prisma.examAttempt.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
  return attempts.map((a) => toAttemptSummary(a));
}
