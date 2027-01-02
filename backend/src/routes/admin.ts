import { Router } from "express";
import { AnswerOption, Prisma, type ExamMode } from "@prisma/client";
import {
  adminAiSettingsSchema,
  adminBulkImportSchema,
  adminCreateQuestionSchema,
  adminExamConfigSchema,
  adminModeParamSchema,
  adminQuestionQuerySchema,
  adminSubjectSchema,
  adminTopicSchema,
  adminUpdateQuestionSchema,
  idParamSchema,
  listQuerySchema,
  type AdminAiSettings,
  type AdminCreateQuestion,
  type AdminExamConfig,
  type AdminQuestionQuery,
  type AdminUpdateQuestion,
} from "../lib/adminSchemas";
import { ApiError } from "../lib/errors";
import { parseDataset } from "../lib/csv";
import { pageOf, paginate } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { getAiEnabled, setAiEnabled } from "../services/appSettings";
import { startOfDayInDhaka } from "../services/subscription";
import { writeAuditLog } from "../services/audit";

const router = Router();

router.use(requireAuth, requireAdmin);

/** Append one immutable admin-audit row (fire-and-forget but awaited). */
async function audit(res: { locals: { user?: { id: string; name: string } } }, input: { action: string; target: string; targetId?: string | null; summary: string }) {
  const admin = res.locals.user;
  if (!admin) return;
  await writeAuditLog({ adminId: admin.id, adminName: admin.name, ...input });
}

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
    await audit(res, { action: "create", target: "question", targetId: question.id, summary: `Created question "${question.question.slice(0, 60)}"` });
    res.status(201).json({ question: toAdminQuestion(question) });
  } catch (err) {
    throw conflict(err, "That externalId is already in use");
  }
});

/**
 * Bulk question import from CSV/TSV (the seed dataset format) or a JSON array.
 * Subjects and topics are created on demand; rows with an externalId are
 * upserted, so importing the same file twice is safe.
 */
type ValidBulkRow = {
  row: number;
  externalId: string | null;
  subject: string;
  topic: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: AnswerOption;
  explanation: string;
  isPlaceholder: boolean;
  isActive: boolean;
};

/** Human-readable message for a failed row (Zod issues → first message). */
function rowErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return (err as unknown as { details?: { message?: string }[] }).details?.[0]?.message ?? err.message;
  }
  return "Invalid row";
}

function bulkQuestionData(v: ValidBulkRow, subjectId: string, topicId: string) {
  return {
    subjectId,
    topicId,
    question: v.question,
    optionA: v.optionA,
    optionB: v.optionB,
    optionC: v.optionC,
    optionD: v.optionD,
    correctAnswer: v.correctAnswer,
    explanation: v.explanation,
    isPlaceholder: v.isPlaceholder,
    isActive: v.isActive,
  };
}

/**
 * Bulk question import from CSV/TSV (the seed dataset format) or a JSON array.
 * Subjects and topics are created on demand; rows with an externalId are
 * upserted, so importing the same file twice is safe.
 *
 * Batched: rows are validated in memory first (per-row errors keep their line
 * numbers), subjects/topics are created with createMany, existing externalIds
 * are looked up in one query, and writes run in transaction chunks. A failed
 * chunk is retried row by row so an error is still attributed to its own line.
 */
router.post("/questions/bulk", validate({ body: adminBulkImportSchema }), async (_req, res) => {
  const { body } = validated<{ format: "csv" | "json"; data: string }>(res);
  const raw = parseBulkRows(body.format, body.data);
  if (raw.length > 1000) throw new ApiError(400, "Import at most 1000 questions at a time");

  const result = { created: 0, updated: 0, skipped: 0, errors: [] as { row: number; message: string }[] };
  const seenExternalIds = new Set<string>();
  const valid: ValidBulkRow[] = [];

  for (let i = 0; i < raw.length; i++) {
    const row = raw[i];
    const line = i + 2;
    try {
      // Validate everything except the ids (they are resolved once the subject/topic maps exist).
      const parsed = adminCreateQuestionSchema.parse({
        externalId: row.externalId || null,
        subjectId: "pending",
        topicId: "pending",
        question: row.question,
        optionA: row.optionA,
        optionB: row.optionB,
        optionC: row.optionC,
        optionD: row.optionD,
        correctAnswer: row.correctAnswer,
        explanation: row.explanation,
        isPlaceholder: row.isPlaceholder,
        isActive: true,
      });
      if (!row.subject) throw new Error("subject is required");
      if (!row.topic) throw new Error("topic is required");
      if (parsed.externalId && seenExternalIds.has(parsed.externalId)) {
        result.skipped += 1;
        continue;
      }
      if (parsed.externalId) seenExternalIds.add(parsed.externalId);
      valid.push({
        row: line,
        externalId: parsed.externalId ?? null,
        subject: row.subject,
        topic: row.topic,
        question: parsed.question,
        optionA: parsed.optionA,
        optionB: parsed.optionB,
        optionC: parsed.optionC,
        optionD: parsed.optionD,
        correctAnswer: parsed.correctAnswer as AnswerOption,
        explanation: parsed.explanation,
        isPlaceholder: parsed.isPlaceholder,
        isActive: parsed.isActive,
      });
    } catch (err) {
      result.errors.push({ row: line, message: rowErrorMessage(err) });
    }
  }

  if (valid.length > 0) {
    // 1. Subjects and topics in two batches instead of two round-trips per row.
    const subjectNames = [...new Set(valid.map((v) => v.subject))];
    await prisma.subject.createMany({ data: subjectNames.map((name) => ({ name })), skipDuplicates: true });
    const subjects = await prisma.subject.findMany({ where: { name: { in: subjectNames } }, select: { id: true, name: true } });
    const subjectIdByName = new Map(subjects.map((s) => [s.name, s.id]));

    const topicKey = (subjectId: string, name: string) => JSON.stringify([subjectId, name]);
    const topicSeeds = new Map<string, { subjectId: string; name: string }>();
    for (const v of valid) {
      const subjectId = subjectIdByName.get(v.subject)!;
      topicSeeds.set(topicKey(subjectId, v.topic), { subjectId, name: v.topic });
    }
    await prisma.topic.createMany({ data: [...topicSeeds.values()], skipDuplicates: true });
    const topics = await prisma.topic.findMany({
      where: { subjectId: { in: [...new Set(subjects.map((s) => s.id))] } },
      select: { id: true, subjectId: true, name: true },
    });
    const topicIdByKey = new Map(topics.map((t) => [topicKey(t.subjectId, t.name), t.id]));

    // 2. One lookup for every externalId already in the bank.
    const externalIds = valid.map((v) => v.externalId).filter((x): x is string => Boolean(x));
    const existing = externalIds.length
      ? await prisma.question.findMany({ where: { externalId: { in: externalIds } }, select: { id: true, externalId: true } })
      : [];
    const existingIdByExternal = new Map(existing.map((q) => [q.externalId as string, q.id]));

    type Entry = { v: ValidBulkRow; subjectId: string; topicId: string; existingId?: string };
    const entries: Entry[] = valid.map((v) => {
      const subjectId = subjectIdByName.get(v.subject)!;
      return {
        v,
        subjectId,
        topicId: topicIdByKey.get(topicKey(subjectId, v.topic))!,
        existingId: v.externalId ? existingIdByExternal.get(v.externalId) : undefined,
      };
    });

    const opFor = (e: Entry) => {
      const data = bulkQuestionData(e.v, e.subjectId, e.topicId);
      return e.existingId
        ? prisma.question.update({ where: { id: e.existingId }, data })
        : prisma.question.create({ data: { ...data, ...(e.v.externalId ? { externalId: e.v.externalId } : {}) } });
    };
    const countOk = (e: Entry) => {
      if (e.existingId) result.updated += 1;
      else result.created += 1;
    };

    // 3. Writes in transaction chunks; a failed chunk falls back to per-row so
    //    the error is attributed to the exact line that caused it.
    const CHUNK = 100;
    for (let start = 0; start < entries.length; start += CHUNK) {
      const chunk = entries.slice(start, start + CHUNK);
      try {
        await prisma.$transaction(chunk.map(opFor));
        chunk.forEach(countOk);
      } catch {
        for (const e of chunk) {
          try {
            await opFor(e);
            countOk(e);
          } catch (err) {
            result.errors.push({ row: e.v.row, message: rowErrorMessage(err) });
          }
        }
      }
    }
    result.errors.sort((a, b) => a.row - b.row);
  }

  res.status(201).json(result);
});

interface BulkRow {
  externalId: string;
  subject: string;
  topic: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  explanation: string;
  isPlaceholder: boolean;
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value === null || value === undefined ? "" : String(value).trim();
}

function parseBulkRows(format: "csv" | "json", data: string): BulkRow[] {
  if (format === "csv") {
    let rows;
    try {
      rows = parseDataset(data);
    } catch (err) {
      throw new ApiError(400, err instanceof Error ? err.message : "Could not parse the CSV file");
    }
    return rows.map((r) => ({
      externalId: str(r.id),
      subject: str(r.subject),
      topic: str(r.topic),
      question: str(r.question),
      optionA: str(r.option_a),
      optionB: str(r.option_b),
      optionC: str(r.option_c),
      optionD: str(r.option_d),
      correctAnswer: str(r.correct_answer).toUpperCase(),
      explanation: str(r.explanation),
      isPlaceholder: false,
    }));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    throw new ApiError(400, "That file is not valid JSON");
  }
  const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown }).questions) ? (parsed as { questions: unknown[] }).questions : null;
  if (!list) throw new ApiError(400, "JSON must be an array of questions, or { \"questions\": [...] }");

  return list.map((item, index) => {
    if (!item || typeof item !== "object") throw new ApiError(400, `Item ${index + 1} is not an object`);
    const r = item as Record<string, unknown>;
    return {
      externalId: str(r.id ?? r.externalId),
      subject: str(r.subject ?? r.subjectName),
      topic: str(r.topic ?? r.topicName),
      question: str(r.question),
      optionA: str(r.optionA ?? r.option_a),
      optionB: str(r.optionB ?? r.option_b),
      optionC: str(r.optionC ?? r.option_c),
      optionD: str(r.optionD ?? r.option_d),
      correctAnswer: str(r.correctAnswer ?? r.correct_answer).toUpperCase(),
      explanation: str(r.explanation),
      isPlaceholder: Boolean(r.isPlaceholder ?? r.is_placeholder ?? false),
    };
  });
}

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
    await audit(res, { action: "update", target: "question", targetId: params.id, summary: `Updated question "${question.question.slice(0, 60)}"` });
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
  await audit(res, { action: "delete", target: "question", targetId: params.id, summary: `Deleted question ${params.id}` });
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
    await audit(res, { action: "create", target: "subject", targetId: subject.id, summary: `Created subject "${body.name}"` });
    res.status(201).json({ subject });
  } catch (err) {
    throw conflict(err, "A subject with this name already exists");
  }
});

router.put("/subjects/:id", validate({ params: idParamSchema, body: adminSubjectSchema }), async (_req, res) => {
  const { params, body } = validated<{ name: string }, { id: string }>(res);
  try {
    const subject = await prisma.subject.update({ where: { id: params.id }, data: { name: body.name } });
    await audit(res, { action: "update", target: "subject", targetId: params.id, summary: `Renamed subject to "${body.name}"` });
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
  await audit(res, { action: "delete", target: "subject", targetId: params.id, summary: `Deleted subject ${params.id}` });
  res.json({ ok: true });
});

router.post("/topics", validate({ body: adminTopicSchema }), async (_req, res) => {
  const { body } = validated<{ subjectId: string; name: string }>(res);
  try {
    const topic = await prisma.topic.create({ data: { subjectId: body.subjectId, name: body.name } });
    await audit(res, { action: "create", target: "topic", targetId: topic.id, summary: `Created topic "${body.name}"` });
    res.status(201).json({ topic });
  } catch (err) {
    throw conflict(err, "This subject already has a topic with that name");
  }
});

router.put("/topics/:id", validate({ params: idParamSchema, body: adminTopicSchema }), async (_req, res) => {
  const { params, body } = validated<{ subjectId: string; name: string }, { id: string }>(res);
  try {
    const topic = await prisma.topic.update({ where: { id: params.id }, data: { subjectId: body.subjectId, name: body.name } });
    await audit(res, { action: "update", target: "topic", targetId: params.id, summary: `Renamed topic to "${body.name}"` });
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
  await audit(res, { action: "delete", target: "topic", targetId: params.id, summary: `Deleted topic ${params.id}` });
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
  await audit(res, { action: "update", target: "exam-config", targetId: params.mode, summary: `Updated ${params.mode} config (${body.questionCount} questions, ${body.durationMinutes} min, pass ${body.passPercentage}%)` });
  res.json({ config });
});

// ── AI kill switch ────────────────────────────────────────────────────────────

router.get("/ai-settings", async (_req, res) => {
  res.json({ enabled: await getAiEnabled() });
});

router.put("/ai-settings", validate({ body: adminAiSettingsSchema }), async (_req, res) => {
  const { body } = validated<AdminAiSettings>(res);
  const enabled = await setAiEnabled(body.enabled);
  await audit(res, { action: "toggle", target: "ai-settings", summary: `Turned AI ${enabled ? "on" : "off"}` });
  res.json({ enabled });
});

export default router;
