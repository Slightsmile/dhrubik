import { Prisma } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { MODE_LABEL, toAttemptSummary, type AttemptSummary, type ExamQuestion } from "../lib/examTypes";
import { pageOf, paginate } from "../lib/pagination";
import { computeEndsAt, isAttemptExpired, isAttemptOpen, shuffle, SUBMIT_GRACE_MS } from "../lib/examUtils";
import { VAULT_MARKING } from "../lib/scoring";
import { prisma } from "../lib/prisma";
import type { ConfigMode, SaveAnswerInput } from "../lib/schemas";
import { attemptWithAnswers, getOwnedAttempt, markingSchemeFor, type AnswerWithQuestion } from "./attempt";
import { submitExam } from "./results";
import { countTodayAttempts, getPlanState, startOfDayInDhaka } from "./subscription";
import { vaultDurationMinutes } from "./vault";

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
  /** False for Pro-only modes: the Free plan cannot start these at all. */
  freeAccess: boolean;
  availableQuestions: number;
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
    configs: configs.map((c) => {
      const view: ExamConfigView = {
        mode: c.mode as ConfigMode,
        questionCount: c.questionCount,
        durationMinutes: c.durationMinutes,
        marksCorrect: c.marksCorrect,
        marksWrong: c.marksWrong,
        passPercentage: c.passPercentage,
        freeDailyLimit: c.freeDailyLimit,
        freeAccess: c.freeAccess,
        availableQuestions: activeCount,
      };
      const live = inProgress.find((a) => a.mode === c.mode && !isAttemptExpired(a));
      return { ...view, usedToday: usedToday[c.mode as ConfigMode] ?? 0, inProgressId: live?.id ?? null };
    }),
  };
}

/**
 * Starts an exam: checks the plan / Free daily limit, draws a random set of
 * active questions matching the ExamConfig, and fixes `endsAt` on the server.
 */
export async function startExam(userId: string, mode: ConfigMode): Promise<AttemptSummary> {
  const config = await prisma.examConfig.findUnique({ where: { mode } });
  if (!config) throw new ApiError(404, `No exam configuration for ${mode}`);

  const [plan, me] = await Promise.all([
    getPlanState(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
  ]);
  // Seeded demo accounts are exempt from the free daily cap so they stay usable.
  const isDemoAccount = me?.email.endsWith("@dhrubik.test") ?? false;
  if (!plan.isActivePro && !isDemoAccount) {
    // A mode flagged freeAccess: false (e.g. the Full Mock) is Pro-only.
    if (!config.freeAccess) {
      throw new ApiError(
        403,
        `${MODE_LABEL[mode]} is a Pro feature. Upgrade to unlock it and every other mode.`,
        { mode, freeAccess: false },
        "PRO_ONLY_MODE",
      );
    }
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

/**
 * Attempt state for the exam screen. Never contains answers or explanations.
 * An expired attempt is auto-submitted on fetch and returned as SUBMITTED.
 */
export async function getExamSession(userId: string, attemptId: string) {
  const attempt = await getOwnedAttempt(userId, attemptId);

  if (attempt.status !== "SUBMITTED" && isAttemptOpen(attempt)) {
    // Vault retries are practice: fixed marking, no ExamConfig row.
    const marking = attempt.mode === "MISTAKE_VAULT" ? VAULT_MARKING : await markingSchemeFor(prisma, attempt.mode);
    return {
      attempt: { ...toAttemptSummary(attempt), serverTime: new Date() },
      config: { marksCorrect: marking.marksCorrect, marksWrong: marking.marksWrong, passPercentage: marking.passPercentage },
      questions: attempt.answers.map(toExamQuestion),
      needsBegin: attempt.begunAt === null,
    };
  }

  // Submitted already, or the clock ran out: finalise it and return the summary.
  const submitted = attempt.status === "SUBMITTED" ? toAttemptSummary(attempt) : await submitExam(userId, attemptId);
  return { attempt: { ...submitted, serverTime: new Date() }, questions: [] as ExamQuestion[] };
}

/**
 * Starts the clock after the pre-exam instructions screen. The first call sets
 * `begunAt` and resets `endsAt` to the full duration, so loading time and
 * reading the rules never eat into exam time. Later calls are no-ops.
 */
export async function beginExam(userId: string, attemptId: string) {
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status === "SUBMITTED") {
    throw new ApiError(409, "This exam has already been submitted", undefined, "EXAM_SUBMITTED");
  }
  if (!isAttemptOpen(attempt)) {
    await submitExam(userId, attemptId);
    throw new ApiError(403, "Time is up — this exam has been submitted", undefined, "EXAM_EXPIRED");
  }
  if (attempt.begunAt) {
    return { begun: false, endsAt: attempt.endsAt, serverTime: new Date() };
  }
  const config = attempt.mode === "MISTAKE_VAULT" ? null : await prisma.examConfig.findUnique({ where: { mode: attempt.mode } });
  const duration = attempt.mode === "MISTAKE_VAULT" ? vaultDurationMinutes(attempt.totalQuestions) : (config?.durationMinutes ?? 0);
  const now = new Date();
  const updated = await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: { begunAt: now, ...(duration > 0 && { endsAt: computeEndsAt(now, duration) }) },
  });
  return { begun: true, endsAt: updated.endsAt, serverTime: now };
}

/** Discards an in-progress attempt (used by the exam "Leave" dialog). */
export async function abandonExam(userId: string, attemptId: string) {
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status === "SUBMITTED") {
    throw new ApiError(409, "This exam has already been submitted", undefined, "EXAM_SUBMITTED");
  }
  await prisma.examAttempt.delete({ where: { id: attempt.id } });
  return { ok: true };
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
    return {
      serverTime: new Date(),
      answer: { questionId: answer.questionId, selectedOption: answer.selectedOption, isMarkedForReview: answer.isMarkedForReview },
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      throw new ApiError(404, "Question is not part of this exam");
    }
    throw err;
  }
}

/** Latest attempts, newest first, paginated. Expired in-progress attempts are auto-submitted. */
export async function listAttempts(userId: string, page = 1, pageSize = 20) {
  await autoSubmitExpired(userId);
  const [attempts, total] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      ...paginate(page, pageSize),
    }),
    prisma.examAttempt.count({ where: { userId } }),
  ]);
  const { items, ...meta } = pageOf(attempts.map((a) => toAttemptSummary(a)), total, page, pageSize);
  return { attempts: items, ...meta };
}

/** Finalises every in-progress attempt that is past its end time + grace. */
export async function autoSubmitExpired(userId: string) {
  const stale = await prisma.examAttempt.findMany({
    where: { userId, status: "IN_PROGRESS", endsAt: { lt: new Date(Date.now() - SUBMIT_GRACE_MS) } },
    select: { id: true },
  });
  for (const { id } of stale) await submitExam(userId, id);
  return stale.length;
}
