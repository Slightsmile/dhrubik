import { Router } from "express";
import { AnswerOption, Prisma, type ExamMode } from "@prisma/client";
import {
  adminCreateQuestionSchema,
  adminExamConfigSchema,
  adminModeParamSchema,
  adminQuestionQuerySchema,
  adminSubjectSchema,
  adminTopicSchema,
  adminUpdateQuestionSchema,
  idParamSchema,
  listQuerySchema,
  type AdminCreateQuestion,
  type AdminExamConfig,
  type AdminQuestionQuery,
  type AdminUpdateQuestion,
} from "../lib/adminSchemas";
import { ApiError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { startOfDayInDhaka } from "../services/subscription";

const router = Router();

router.use(requireAuth, requireAdmin);

const paginate = (page: number, pageSize: number) => ({ skip: (page - 1) * pageSize, take: pageSize });
const pageOf = <T>(items: T[], total: number, page: number, pageSize: number) => ({ items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) });

/** Convert a Prisma unique-violation into a 409 with a readable message. */
function conflict(err: unknown, message: string): ApiError {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return new ApiError(409, message);
    if (err.code === "P2003") return new ApiError(409, "It is still referenced by other records");
    if (err.code === "P2025") return new ApiError(404, "Record not found");
  }
  return new ApiError(400, err instanceof Error ? err.message : "Request failed");
}

// ── Overview ──────────────────────────────────────────────────────────────────

router.get("/stats", async (_req, res) => {
  const [users, proUsers, questions, activeQuestions, placeholders, attempts, todayAttempts] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({ where: { status: "ACTIVE", expiryDate: { gt: new Date() } } }),
    prisma.question.count(),
    prisma.question.count({ where: { isActive: true } }),
    prisma.question.count({ where: { isPlaceholder: true } }),
    prisma.examAttempt.count({ where: { status: "SUBMITTED" } }),
    prisma.examAttempt.count({ where: { startedAt: { gte: startOfDayInDhaka() } } }),
  ]);
  res.json({ users, proUsers, questions, activeQuestions, placeholders, attempts, todayAttempts });
});

// ── Questions ─────────────────────────────────────────────────────────────────

const QUESTION_INCLUDE = { subject: { select: { id: true, name: true } }, topic: { select: { id: true, name: true } } } as const;

type QuestionWithNames = Prisma.QuestionGetPayload<{ include: typeof QUESTION_INCLUDE }>;

/** Flat admin view of a question — the same shape for list, create and update. */
function toAdminQuestion(q: QuestionWithNames) {
  return {
    id: q.id,
    externalId: q.externalId,
    subjectId: q.subjectId,
    subject: q.subject.name,
    topicId: q.topicId,
    topic: q.topic.name,
    question: q.question,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
    isPlaceholder: q.isPlaceholder,
    isActive: q.isActive,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
}

router.get("/questions", validate({ query: adminQuestionQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, AdminQuestionQuery>(res);
  const where: Prisma.QuestionWhereInput = {
    ...(query.search && {
      OR: [
        { question: { contains: query.search, mode: "insensitive" } },
        { explanation: { contains: query.search, mode: "insensitive" } },
        { externalId: { contains: query.search, mode: "insensitive" } },
      ],
    }),
    ...(query.subjectId && { subjectId: query.subjectId }),
    ...(query.topicId && { topicId: query.topicId }),
    ...(query.isPlaceholder !== undefined && { isPlaceholder: query.isPlaceholder === "true" }),
    ...(query.isActive !== undefined && { isActive: query.isActive === "true" }),
  };
  const [items, total] = await Promise.all([
    prisma.question.findMany({ where, include: QUESTION_INCLUDE, orderBy: { createdAt: "desc" }, ...paginate(query.page, query.pageSize) }),
    prisma.question.count({ where }),
  ]);
  res.json(
    pageOf(
      items.map(toAdminQuestion),
      total,
      query.page,
      query.pageSize,
    ),
  );
});

router.post("/questions", validate({ body: adminCreateQuestionSchema }), async (_req, res) => {
  const { body } = validated<AdminCreateQuestion>(res);
  await assertTopicBelongsToSubject(body.topicId, body.subjectId);
  try {
    const question = await prisma.question.create({
      data: { ...body, correctAnswer: body.correctAnswer as AnswerOption, externalId: body.externalId || null },
      include: QUESTION_INCLUDE,
    });
    res.status(201).json({ question: toAdminQuestion(question) });
  } catch (err) {
    throw conflict(err, "That externalId is already in use");
  }
});

router.put("/questions/:id", validate({ params: idParamSchema, body: adminUpdateQuestionSchema }), async (_req, res) => {
  const { params, body } = validated<AdminUpdateQuestion, { id: string }>(res);
  const existing = await prisma.question.findUnique({ where: { id: params.id } });
  if (!existing) throw new ApiError(404, "Question not found");
  const subjectId = body.subjectId ?? existing.subjectId;
  const topicId = body.topicId ?? existing.topicId;
  if (subjectId !== existing.subjectId || topicId !== existing.topicId) {
    await assertTopicBelongsToSubject(topicId, subjectId);
  }
  try {
    const question = await prisma.question.update({
      where: { id: params.id },
      data: { ...body, ...(body.externalId !== undefined && { externalId: body.externalId || null }) },
      include: QUESTION_INCLUDE,
    });
    res.json({ question: toAdminQuestion(question) });
  } catch (err) {
    throw conflict(err, "That externalId is already in use");
  }
});

router.delete("/questions/:id", validate({ params: idParamSchema }), async (_req, res) => {
  const { params } = validated<unknown, { id: string }>(res);
  const used = await prisma.attemptAnswer.count({ where: { questionId: params.id } });
  if (used > 0) {
    throw new ApiError(409, `${used} exam answer${used === 1 ? "" : "s"} reference this question. Deactivate it instead of deleting.`, undefined, "QUESTION_IN_USE");
  }
  try {
    await prisma.question.delete({ where: { id: params.id } });
  } catch (err) {
    throw conflict(err, "Cannot delete this question");
  }
  res.json({ ok: true });
});

async function assertTopicBelongsToSubject(topicId: string, subjectId: string) {
  const topic = await prisma.topic.findUnique({ where: { id: topicId } });
  if (!topic) throw new ApiError(404, "Topic not found");
  if (topic.subjectId !== subjectId) throw new ApiError(400, "Validation failed", [{ field: "topicId", message: "This topic belongs to a different subject" }]);
}

// ── Subjects & topics ─────────────────────────────────────────────────────────

router.get("/subjects", async (_req, res) => {
  const subjects = await prisma.subject.findMany({
    orderBy: { name: "asc" },
    include: {
      topics: { orderBy: { name: "asc" }, include: { _count: { select: { questions: true } } } },
      _count: { select: { questions: true } },
    },
  });
  res.json({
    subjects: subjects.map((s) => ({
      id: s.id,
      name: s.name,
      questionCount: s._count.questions,
      topics: s.topics.map((t) => ({ id: t.id, name: t.name, questionCount: t._count.questions })),
    })),
  });
});

router.post("/subjects", validate({ body: adminSubjectSchema }), async (_req, res) => {
  const { body } = validated<{ name: string }>(res);
  try {
    const subject = await prisma.subject.create({ data: { name: body.name } });
    res.status(201).json({ subject });
  } catch (err) {
    throw conflict(err, "A subject with this name already exists");
  }
});

router.put("/subjects/:id", validate({ params: idParamSchema, body: adminSubjectSchema }), async (_req, res) => {
  const { params, body } = validated<{ name: string }, { id: string }>(res);
  try {
    const subject = await prisma.subject.update({ where: { id: params.id }, data: { name: body.name } });
    res.json({ subject });
  } catch (err) {
    throw conflict(err, "A subject with this name already exists");
  }
});

router.delete("/subjects/:id", validate({ params: idParamSchema }), async (_req, res) => {
  const { params } = validated<unknown, { id: string }>(res);
  const questions = await prisma.question.count({ where: { subjectId: params.id } });
  if (questions > 0) throw new ApiError(409, "Move or delete this subject's questions first", undefined, "SUBJECT_IN_USE");
  await prisma.subject.delete({ where: { id: params.id } }).catch((err: unknown) => { throw conflict(err, "Cannot delete this subject"); });
  res.json({ ok: true });
});

router.post("/topics", validate({ body: adminTopicSchema }), async (_req, res) => {
  const { body } = validated<{ subjectId: string; name: string }>(res);
  try {
    const topic = await prisma.topic.create({ data: { subjectId: body.subjectId, name: body.name } });
    res.status(201).json({ topic });
  } catch (err) {
    throw conflict(err, "This subject already has a topic with that name");
  }
});

router.put("/topics/:id", validate({ params: idParamSchema, body: adminTopicSchema }), async (_req, res) => {
  const { params, body } = validated<{ subjectId: string; name: string }, { id: string }>(res);
  try {
    const topic = await prisma.topic.update({ where: { id: params.id }, data: { subjectId: body.subjectId, name: body.name } });
    res.json({ topic });
  } catch (err) {
    throw conflict(err, "This subject already has a topic with that name");
  }
});

router.delete("/topics/:id", validate({ params: idParamSchema }), async (_req, res) => {
  const { params } = validated<unknown, { id: string }>(res);
  const questions = await prisma.question.count({ where: { topicId: params.id } });
  if (questions > 0) throw new ApiError(409, "Move or delete this topic's questions first", undefined, "TOPIC_IN_USE");
  await prisma.topic.delete({ where: { id: params.id } }).catch((err: unknown) => { throw conflict(err, "Cannot delete this topic"); });
  res.json({ ok: true });
});

// ── Users & subscriptions (read-only) ─────────────────────────────────────────

router.get("/users", validate({ query: listQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { search?: string; page: number; pageSize: number }>(res);
  const where: Prisma.UserWhereInput = query.search
    ? { OR: [{ name: { contains: query.search, mode: "insensitive" } }, { email: { contains: query.search, mode: "insensitive" } }] }
    : {};
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.pageSize),
      select: { id: true, name: true, email: true, role: true, targetBcsBatch: true, createdAt: true, subscription: true, _count: { select: { attempts: true } } },
    }),
    prisma.user.count({ where }),
  ]);
  res.json(
    pageOf(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        targetBcsBatch: u.targetBcsBatch,
        createdAt: u.createdAt,
        attemptCount: u._count.attempts,
        subscription: u.subscription && {
          plan: u.subscription.plan,
          status: u.subscription.status,
          expiryDate: u.subscription.expiryDate,
          paymentMethod: u.subscription.paymentMethod,
          paymentRef: u.subscription.paymentRef,
        },
      })),
      total,
      query.page,
      query.pageSize,
    ),
  );
});

router.get("/subscriptions", validate({ query: listQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { page: number; pageSize: number }>(res);
  const [items, total] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.pageSize),
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.subscription.count(),
  ]);
  res.json(
    pageOf(
      items.map((s) => ({
        id: s.id,
        userId: s.userId,
        userName: s.user.name,
        email: s.user.email,
        plan: s.plan,
        status: s.status,
        startDate: s.startDate,
        expiryDate: s.expiryDate,
        paymentRef: s.paymentRef,
        paymentMethod: s.paymentMethod,
      })),
      total,
      query.page,
      query.pageSize,
    ),
  );
});

// ── Results (read-only) ───────────────────────────────────────────────────────

router.get("/results", validate({ query: listQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { search?: string; page: number; pageSize: number }>(res);
  const where: Prisma.ExamAttemptWhereInput = {
    status: "SUBMITTED",
    ...(query.search && { user: { OR: [{ name: { contains: query.search, mode: "insensitive" } }, { email: { contains: query.search, mode: "insensitive" } }] } }),
  };
  const [items, total] = await Promise.all([
    prisma.examAttempt.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      ...paginate(query.page, query.pageSize),
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.examAttempt.count({ where }),
  ]);
  res.json(
    pageOf(
      items.map((a) => ({
        id: a.id,
        userId: a.userId,
        userName: a.user.name,
        email: a.user.email,
        mode: a.mode as ExamMode,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        totalQuestions: a.totalQuestions,
        correctCount: a.correctCount,
        incorrectCount: a.incorrectCount,
        unansweredCount: a.unansweredCount,
        score: a.score,
        percentage: a.percentage,
        passed: a.passed,
      })),
      total,
      query.page,
      query.pageSize,
    ),
  );
});

// ── Exam configuration ────────────────────────────────────────────────────────

router.get("/exam-configs", async (_req, res) => {
  res.json({ configs: await prisma.examConfig.findMany({ orderBy: { durationMinutes: "desc" } }) });
});

router.put("/exam-configs/:mode", validate({ params: adminModeParamSchema, body: adminExamConfigSchema }), async (_req, res) => {
  const { params, body } = validated<AdminExamConfig, { mode: "FULL_MOCK" | "QUICK_RUN" }>(res);
  const config = await prisma.examConfig.update({ where: { mode: params.mode }, data: body });
  res.json({ config });
});

export default router;
