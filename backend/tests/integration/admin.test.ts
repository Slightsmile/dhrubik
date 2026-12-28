import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { adminToken, api, assertDatabaseReady, cleanupUsers, signUp } from "../helpers";

const unique = (label: string) => `${label} ${randomUUID().slice(0, 8)}`;

describe("admin API", () => {
  let admin = "";
  const createdSubjectIds: string[] = [];

  beforeAll(async () => {
    await assertDatabaseReady();
    admin = await adminToken();
  });

  afterAll(async () => {
    await cleanupUsers();
    if (createdSubjectIds.length) await prisma.subject.deleteMany({ where: { id: { in: createdSubjectIds } } });
  });

  it("is closed to anonymous, Free and Pro users", async () => {
    const pro = await signUp("notadmin", { pro: true });
    // No credentials at all → 401, not 403.
    const anonymous = await api("get", "/api/admin/stats");
    expect(anonymous.status).toBe(401);

    for (const r of [
      await api("get", "/api/admin/stats", pro.token),
      await api("get", "/api/admin/users", pro.token),
      await api("put", "/api/admin/exam-configs/FULL_MOCK", pro.token, { questionCount: 1, durationMinutes: 1, marksCorrect: 1, marksWrong: 0, passPercentage: 1, freeDailyLimit: 1, freeAccess: false }),
    ]) {
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("FORBIDDEN");
    }
  });

  it("exposes overview counts that match the database", async () => {
    const res = await api("get", "/api/admin/stats", admin);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        users: await prisma.user.count(),
        proUsers: await prisma.subscription.count({ where: { status: "ACTIVE", expiryDate: { gt: new Date() } } }),
        questions: await prisma.question.count(),
        activeQuestions: await prisma.question.count({ where: { isActive: true } }),
        attempts: await prisma.examAttempt.count({ where: { status: "SUBMITTED" } }),
      }),
    );
  });

  it("lists questions with filters and pagination", async () => {
    const all = await api("get", "/api/admin/questions?pageSize=100", admin);
    expect(all.body.total).toBe(await prisma.question.count());
    expect(all.body.items[0]).toMatchObject({ subject: expect.any(String), topic: expect.any(String), correctAnswer: expect.any(String) });

    const official = await api("get", "/api/admin/questions?isPlaceholder=false&pageSize=100", admin);
    expect(official.body.total).toBe(await prisma.question.count({ where: { isPlaceholder: false } }));

    const page = await api("get", "/api/admin/questions?pageSize=30&page=2", admin);
    expect(page.body).toMatchObject({ page: 2, pageSize: 30 });
    expect(page.body.pages).toBe(Math.ceil(all.body.total / 30));
    expect(page.body.items).toHaveLength(30);

    const search = await api("get", "/api/admin/questions?search=Hamlet", admin);
    expect(search.body.items.map((q: { question: string }) => q.question)).toContainEqual(expect.stringContaining("Hamlet"));
  });

  it("creates, updates and deletes an MCQ (Bangla included)", async () => {
    const subject = await prisma.subject.findFirstOrThrow({ where: { name: "Bangladesh Affairs" }, include: { topics: true } });
    const topic = subject.topics[0];
    const question = {
      subjectId: subject.id,
      topicId: topic.id,
      question: "পরীক্ষার জন্য নতুন প্রশ্ন?",
      optionA: "ক",
      optionB: "খ",
      optionC: "গ",
      optionD: "ঘ",
      correctAnswer: "B",
      explanation: "এটি একটি পরীক্ষামূলক ব্যাখ্যা।",
      isPlaceholder: true,
    };

    const created = await api("post", "/api/admin/questions", admin, question);
    expect(created.status).toBe(201);
    expect(created.body.question).toMatchObject({ question: question.question, explanation: question.explanation, correctAnswer: "B", isPlaceholder: true, subject: "Bangladesh Affairs" });

    const updated = await api("put", `/api/admin/questions/${created.body.question.id}`, admin, { isActive: false, explanation: "হালনাগাদ ব্যাখ্যা" });
    expect(updated.status).toBe(200);
    expect(updated.body.question).toMatchObject({ isActive: false, explanation: "হালনাগাদ ব্যাখ্যা", correctAnswer: "B" });

    // Stored byte-for-byte as UTF-8.
    const row = await prisma.question.findUniqueOrThrow({ where: { id: created.body.question.id } });
    expect(row.question).toBe(question.question);

    const deleted = await api("delete", `/api/admin/questions/${created.body.question.id}`, admin);
    expect(deleted.status).toBe(200);
    expect(await prisma.question.count({ where: { id: created.body.question.id } })).toBe(0);
  });

  it("validates admin input", async () => {
    const subject = await prisma.subject.findFirstOrThrow({ where: { name: "General Science" }, include: { topics: true } });
    const otherTopic = await prisma.topic.findFirstOrThrow({ where: { subject: { name: "Mental Ability" } } });

    const invalid = await api("post", "/api/admin/questions", admin, { question: "x" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.details).toEqual(expect.arrayContaining([expect.objectContaining({ field: "correctAnswer" })]));

    // A topic that belongs to another subject is rejected.
    const mismatched = await api("post", "/api/admin/questions", admin, {
      subjectId: subject.id,
      topicId: otherTopic.id,
      question: "Mismatched topic?",
      optionA: "1",
      optionB: "2",
      optionC: "3",
      optionD: "4",
      correctAnswer: "A",
      explanation: "Because",
    });
    expect(mismatched.status).toBe(400);
    expect(mismatched.body.details[0].field).toBe("topicId");

    const badConfig = await api("put", "/api/admin/exam-configs/FULL_MOCK", admin, {
      questionCount: 100,
      durationMinutes: 60,
      marksCorrect: 1,
      marksWrong: 0.5, // positive wrong-answer marks make no sense
      passPercentage: 40,
      freeDailyLimit: 1,
      freeAccess: false,
    });
    expect(badConfig.status).toBe(400);

    const badMode = await api("put", "/api/admin/exam-configs/MISTAKE_VAULT", admin, {
      questionCount: 1,
      durationMinutes: 1,
      marksCorrect: 1,
      marksWrong: 0,
      passPercentage: 40,
      freeDailyLimit: 1,
      freeAccess: true,
    });
    expect(badMode.status).toBe(400);
  });

  it("refuses to delete a question that exam answers reference", async () => {
    const u = await signUp("history");
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const session = await api("get", `/api/exams/${body.attempt.id}`, u.token);
    const usedId = session.body.questions[0].id;

    const res = await api("delete", `/api/admin/questions/${usedId}`, admin);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("QUESTION_IN_USE");
    expect(await prisma.question.count({ where: { id: usedId } })).toBe(1);
  });

  it("manages subjects and topics", async () => {
    const name = unique("Test Subject");
    const created = await api("post", "/api/admin/subjects", admin, { name });
    expect(created.status).toBe(201);
    createdSubjectIds.push(created.body.subject.id);
    const subjectId = created.body.subject.id;

    const duplicate = await api("post", "/api/admin/subjects", admin, { name });
    expect(duplicate.status).toBe(409);

    const topic = await api("post", "/api/admin/topics", admin, { subjectId, name: "Test Topic" });
    expect(topic.status).toBe(201);
    const dupTopic = await api("post", "/api/admin/topics", admin, { subjectId, name: "Test Topic" });
    expect(dupTopic.status).toBe(409);

    const renamed = await api("put", `/api/admin/subjects/${subjectId}`, admin, { name: `${name} Renamed` });
    expect(renamed.body.subject.name).toBe(`${name} Renamed`);

    // A subject with questions cannot be deleted.
    const q = await api("post", "/api/admin/questions", admin, {
      subjectId,
      topicId: topic.body.topic.id,
      question: "Question blocking deletion?",
      optionA: "a",
      optionB: "b",
      optionC: "c",
      optionD: "d",
      correctAnswer: "A",
      explanation: "why",
    });
    expect((await api("delete", `/api/admin/subjects/${subjectId}`, admin)).status).toBe(409);
    expect((await api("delete", `/api/admin/topics/${topic.body.topic.id}`, admin)).status).toBe(409);

    expect((await api("delete", `/api/admin/questions/${q.body.question.id}`, admin)).status).toBe(200);
    expect((await api("delete", `/api/admin/topics/${topic.body.topic.id}`, admin)).status).toBe(200);
    expect((await api("delete", `/api/admin/subjects/${subjectId}`, admin)).status).toBe(200);
    createdSubjectIds.pop();
  });

  it("edits ExamConfig and the change takes effect for examinees", async () => {
    const original = (await api("get", "/api/admin/exam-configs", admin)).body.configs.find((c: { mode: string }) => c.mode === "QUICK_RUN");

    const changed = await api("put", "/api/admin/exam-configs/QUICK_RUN", admin, {
      questionCount: 25,
      durationMinutes: 15,
      marksCorrect: 1,
      marksWrong: -0.25,
      passPercentage: 50,
      freeDailyLimit: 3,
      freeAccess: true,
    });
    expect(changed.status).toBe(200);
    expect(changed.body.config).toMatchObject({ questionCount: 25, durationMinutes: 15, marksWrong: -0.25, passPercentage: 50, freeDailyLimit: 3 });

    const u = await signUp("newconfig");
    const configs = await api("get", "/api/exams/configs", u.token);
    const quick = configs.body.configs.find((c: { mode: string }) => c.mode === "QUICK_RUN");
    expect(quick).toMatchObject({ questionCount: 25, durationMinutes: 15, marksWrong: -0.25, freeDailyLimit: 3 });

    const started = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    expect(started.body.attempt.totalQuestions).toBe(25);
    const minutes = (new Date(started.body.attempt.endsAt).getTime() - new Date(started.body.attempt.startedAt).getTime()) / 60_000;
    expect(minutes).toBe(15);

    // Restore the defaults other tests rely on.
    await api("put", "/api/admin/exam-configs/QUICK_RUN", admin, {
      questionCount: original.questionCount,
      durationMinutes: original.durationMinutes,
      marksCorrect: original.marksCorrect,
      marksWrong: original.marksWrong,
      passPercentage: original.passPercentage,
      freeDailyLimit: original.freeDailyLimit,
      freeAccess: original.freeAccess,
    });
  });

  it("lists users, subscriptions and results read-only", async () => {
    const u = await signUp("listed", { pro: true });
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    await api("post", `/api/exams/${body.attempt.id}/submit`, u.token);

    const users = await api("get", `/api/admin/users?search=${encodeURIComponent(u.email)}`, admin);
    expect(users.body.items[0]).toMatchObject({ id: u.userId, email: u.email, role: "USER", attemptCount: 1 });
    expect(users.body.items[0].subscription.status).toBe("ACTIVE");
    expect(users.body.items[0]).not.toHaveProperty("passwordHash");

    const subs = await api("get", `/api/admin/subscriptions?search=${encodeURIComponent(u.email)}`, admin);
    expect(subs.body.items.map((s: { userId: string }) => s.userId)).toContain(u.userId);

    const results = await api("get", `/api/admin/results?search=${encodeURIComponent(u.email)}`, admin);
    expect(results.body.items[0]).toMatchObject({ userId: u.userId, mode: "QUICK_RUN", totalQuestions: 50 });

    // No write endpoints exist for users / subscriptions / results.
    for (const r of [
      await api("delete", `/api/admin/users/${u.userId}`, admin),
      await api("delete", `/api/admin/subscriptions/${u.userId}`, admin),
      await api("delete", `/api/admin/results/${body.attempt.id}`, admin),
    ]) {
      expect(r.status).toBe(404);
    }
  });
});
