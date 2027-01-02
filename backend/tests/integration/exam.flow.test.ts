import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { SUBMIT_GRACE_MS } from "../../src/lib/examUtils";
import { api, assertDatabaseReady, cleanupUsers, expectNoAnswerKey, keyOf, signUp, wrongOf } from "../helpers";

const FORBIDDEN_KEYS = /"correctAnswer"|"explanation"/;

describe("exam lifecycle over HTTP", () => {
  beforeAll(assertDatabaseReady);
  afterAll(cleanupUsers);

  it("registers, authenticates with Bearer and cookie, and updates the profile", async () => {
    const email = `auth-${Date.now()}@integration.test`;
    const reg = await api("post", "/api/auth/register", undefined, { name: "Auth Tester", email, password: "Password123!" });
    expect(reg.status).toBe(201);
    expect(reg.body.user).not.toHaveProperty("passwordHash");
    const cookie = reg.headers["set-cookie"]?.[0] ?? "";
    expect(cookie).toMatch(/dhrubik_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const viaBearer = await api("get", "/api/auth/me", reg.body.token);
    expect(viaBearer.status).toBe(200);
    expect(viaBearer.body.plan.plan).toBe("FREE");

    const viaCookie = await api("get", "/api/auth/me").set("Cookie", cookie.split(";")[0]);
    expect(viaCookie.status).toBe(200);

    const profile = await api("put", "/api/profile", reg.body.token, { name: "Renamed Tester", targetBcsBatch: "48th BCS" });
    expect(profile.status).toBe(200);
    expect(profile.body.user).toMatchObject({ name: "Renamed Tester", targetBcsBatch: "48th BCS" });

    await prisma.user.deleteMany({ where: { email } });
  });

  it("rejects invalid input and unauthenticated calls with the JSON error contract", async () => {
    const bad = await api("post", "/api/auth/register", undefined, { name: "X", email: "not-an-email", password: "short" });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe("Validation failed");
    expect(bad.body.details).toEqual(expect.arrayContaining([expect.objectContaining({ field: "email" })]));

    const anon = await api("get", "/api/exams/configs");
    expect(anon.status).toBe(401);
    expect(anon.body.code).toBe("UNAUTHENTICATED");

    const badParam = await api("get", "/api/exams/not-a-real-id", "not.a.token");
    expect(badParam.status).toBe(401);
  });

  it("starts an exam whose questions never include the answer key", async () => {
    const u = await signUp("leak", { pro: true });
    const started = await api("post", "/api/exams/start", u.token, { mode: "FULL_MOCK" });
    expect(started.status).toBe(201);
    expect(started.body.attempt).toMatchObject({ mode: "FULL_MOCK", status: "IN_PROGRESS", totalQuestions: 100 });

    const endsAt = new Date(started.body.attempt.endsAt).getTime();
    const startedAt = new Date(started.body.attempt.startedAt).getTime();
    expect(endsAt - startedAt).toBe(60 * 60 * 1000);

    const session = await api("get", `/api/exams/${started.body.attempt.id}`, u.token);
    expect(session.status).toBe(200);
    expect(session.body.questions).toHaveLength(100);
    expect(new Set(session.body.questions.map((q: { id: string }) => q.id)).size).toBe(100);
    expect(session.body.attempt.serverTime).toBeTruthy();
    expectNoAnswerKey(session.body);
    expect(JSON.stringify(session.body)).not.toMatch(FORBIDDEN_KEYS);
    expect(session.body.questions[0]).not.toHaveProperty("correctAnswer");
  });

  it("saves answers in real time and refuses them once time is up", async () => {
    const u = await signUp("timer");
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const q = session.body.questions;

    const saved = await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q[0].id, selectedOption: "A" });
    expect(saved.status).toBe(200);
    expect(saved.body.answer).toMatchObject({ questionId: q[0].id, selectedOption: "A" });

    const flagged = await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q[0].id, isMarkedForReview: true });
    expect(flagged.body.answer).toMatchObject({ selectedOption: "A", isMarkedForReview: true });

    // Just past the deadline but well inside the 3s grace window. The margin
    // tolerates network latency to a hosted database.
    const justExpired = new Date(Date.now() - 200);
    await prisma.examAttempt.update({ where: { id }, data: { endsAt: justExpired } });
    const inGrace = await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q[1].id, selectedOption: "B" });
    expect(inGrace.status).toBe(200);

    // Past the grace window: rejected.
    await prisma.examAttempt.update({ where: { id }, data: { endsAt: new Date(Date.now() - SUBMIT_GRACE_MS - 1000) } });
    const late = await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q[2].id, selectedOption: "C" });
    expect(late.status).toBe(403);
    expect(late.body.code).toBe("EXAM_EXPIRED");
  });

  it("auto-submits an expired attempt when it is fetched", async () => {
    const u = await signUp("expired");
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    for (const q of session.body.questions.slice(0, 4)) {
      await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q.id, selectedOption: key.get(q.id) });
    }
    await prisma.examAttempt.update({ where: { id }, data: { endsAt: new Date(Date.now() - 60_000) } });

    const fetched = await api("get", `/api/exams/${id}`, u.token);
    expect(fetched.status).toBe(200);
    expect(fetched.body.attempt.status).toBe("SUBMITTED");
    expect(fetched.body.questions).toEqual([]);

    const row = await prisma.examAttempt.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ status: "SUBMITTED", score: 4, correctCount: 4, incorrectCount: 0, unansweredCount: 46 });
    expect(row.submittedAt).not.toBeNull();

    // The result is now readable: the Free plan gets the basic scorecard only.
    const result = await api("get", `/api/exams/${id}/result`, u.token);
    expect(result.status).toBe(200);
    expect(result.body.reviewLocked).toBe(true);
    expect(result.body.answers).toEqual([]);
    expect(result.body.breakdown).toEqual({ subjects: [], topics: [] });
    expect(result.body.attempt).toMatchObject({ score: 4, correctCount: 4, incorrectCount: 0, unansweredCount: 46 });
    const again = await api("post", `/api/exams/${id}/submit`, u.token);
    expect(again.body.attempt.score).toBe(4);
  });

  it("gives Free the basic result and Pro the full review with explanations", async () => {
    const pro = await signUp("reviewpro", { pro: true });
    const { body } = await api("post", "/api/exams/start", pro.token, { mode: "QUICK_RUN" });
    await api("post", `/api/exams/${body.attempt.id}/submit`, pro.token);
    const proResult = await api("get", `/api/exams/${body.attempt.id}/result`, pro.token);
    expect(proResult.status).toBe(200);
    expect(proResult.body.reviewLocked).toBe(false);
    expect(proResult.body.answers).toHaveLength(50);
    expect(proResult.body.breakdown.subjects.length).toBeGreaterThan(0);
  });

  it("scores +1 / −0.5 / 0 on submit, feeds the vault, and is idempotent under concurrency", async () => {
    const u = await signUp("marker", { pro: true });
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    const q = session.body.questions;

    for (const item of q.slice(0, 10)) await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: item.id, selectedOption: key.get(item.id) });
    for (const item of q.slice(10, 15)) await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: item.id, selectedOption: wrongOf(key.get(item.id)!) });
    // 35 left unanswered

    // Result is withheld (and leak-free) while the exam is still open.
    const early = await api("get", `/api/exams/${id}/result`, u.token);
    expect(early.status).toBe(409);
    expect(early.body.code).toBe("EXAM_IN_PROGRESS");
    expect(JSON.stringify(early.body)).not.toMatch(FORBIDDEN_KEYS);

    const parallel = await Promise.all(Array.from({ length: 5 }, () => api("post", `/api/exams/${id}/submit`, u.token)));
    for (const r of parallel) {
      expect(r.status).toBe(200);
      expect(r.body.attempt).toMatchObject({ status: "SUBMITTED", score: 7.5, percentage: 15, correctCount: 10, incorrectCount: 5, unansweredCount: 35, passed: false });
    }

    const vault = await prisma.mistakeVault.findMany({ where: { userId: u.userId } });
    expect(vault).toHaveLength(40); // 5 wrong + 35 skipped, never the 10 correct
    expect(vault.filter((v) => v.wrongCount === 1)).toHaveLength(5);
    expect(vault.every((v) => v.status === "ACTIVE")).toBe(true);

    const result = await api("get", `/api/exams/${id}/result`, u.token);
    expect(result.body.breakdown.subjects.reduce((n: number, s: { total: number }) => n + s.total, 0)).toBe(50);
    expect(result.body.answers.every((a: { isCorrect: boolean }) => typeof a.isCorrect === "boolean")).toBe(true);

    const late = await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q[20].id, selectedOption: "A" });
    expect(late.status).toBe(409);
    expect(late.body.code).toBe("EXAM_SUBMITTED");
  });

  it("keeps the Full Mock Pro-only and limits the Free plan to one Quick Run per day", async () => {
    const u = await signUp("freelimit");

    // A mode flagged freeAccess: false cannot be started on the Free plan at all.
    const proOnly = await api("post", "/api/exams/start", u.token, { mode: "FULL_MOCK" });
    expect(proOnly.status).toBe(403);
    expect(proOnly.body.code).toBe("PRO_ONLY_MODE");

    const first = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    expect(first.status).toBe(201);
    await api("post", `/api/exams/${first.body.attempt.id}/submit`, u.token);

    const blocked = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("DAILY_LIMIT_REACHED");
    expect(blocked.body.details).toMatchObject({ usedToday: 1, limit: 1 });

    await api("post", "/api/subscription/checkout", u.token, { paymentMethod: "SIMULATED_SSLCOMMERZ" });
    const asPro = await api("post", "/api/exams/start", u.token, { mode: "FULL_MOCK" });
    expect(asPro.status).toBe(201);
    const status = await api("get", "/api/subscription/status", u.token);
    expect(status.body).toMatchObject({ plan: "PRO", isActivePro: true });
  });

  it("gates the Mistake Vault and AI features to Pro users", async () => {
    const free = await signUp("gatefree");
    for (const r of [
      await api("get", "/api/mistake-vault", free.token),
      await api("post", "/api/mistake-vault/retry", free.token, {}),
      await api("post", "/api/ai/explain", free.token, { questionId: "x" }),
      await api("get", "/api/ai/weakness-analysis", free.token),
    ]) {
      expect(r.status).toBe(403);
      expect(r.body.code).toBe("PRO_REQUIRED");
    }

    const pro = await signUp("gatepro", { pro: true });
    expect((await api("get", "/api/mistake-vault", pro.token)).status).toBe(200);

    // With no history the coach gates the plan; one submitted exam unlocks the 7-day plan.
    const fresh = await api("get", "/api/ai/weakness-analysis", pro.token);
    expect(fresh.status).toBe(200);
    expect(fresh.body.data.studyPlan).toEqual([]);

    const { body } = await api("post", "/api/exams/start", pro.token, { mode: "QUICK_RUN" });
    await api("post", `/api/exams/${body.attempt.id}/submit`, pro.token);
    const analysis = await api("get", "/api/ai/weakness-analysis", pro.token);
    expect(analysis.status).toBe(200);
    expect(analysis.body.data.studyPlan).toHaveLength(7);
  });

  it("moves vault questions to MASTERED when answered correctly in a retry", async () => {
    const u = await signUp("vaultmaster", { pro: true });
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    for (const q of session.body.questions.slice(0, 6)) {
      await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q.id, selectedOption: wrongOf(key.get(q.id)!) });
    }
    await api("post", `/api/exams/${id}/submit`, u.token);
    const beforeRetry = await api("get", "/api/mistake-vault", u.token);
    expect(beforeRetry.body.counts).toMatchObject({ active: 50, mastered: 0 });
    const priorCount = new Map<string, number>(beforeRetry.body.items.map((i: { questionId: string; wrongCount: number }) => [i.questionId, i.wrongCount]));

    // Spaced repetition: fresh misses are not due for a day, so a retry is
    // blocked until the schedule releases them.
    expect(beforeRetry.body.counts.due).toBe(0);
    const notDue = await api("post", "/api/mistake-vault/retry", u.token, { count: 12 });
    expect(notDue.status).toBe(409);
    expect(notDue.body.code).toBe("VAULT_NOT_DUE");
    expect(new Date(notDue.body.details.nextDueAt).getTime()).toBeGreaterThan(Date.now());

    // Fast-forward: treat these items as stage-2 veterans that are due now,
    // so one correct review in the retry graduates them to MASTERED.
    await prisma.mistakeVault.updateMany({ where: { userId: u.userId, status: "ACTIVE" }, data: { stage: 2, dueAt: new Date() } });

    const retry = await api("post", "/api/mistake-vault/retry", u.token, { count: 12 });
    expect(retry.status).toBe(201);
    expect(retry.body.attempt.mode).toBe("MISTAKE_VAULT");

    const blocked = await api("post", "/api/mistake-vault/retry", u.token, {});
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("ATTEMPT_IN_PROGRESS");

    const vs = await api("get", `/api/exams/${retry.body.attempt.id}`, u.token);
    expectNoAnswerKey(vs.body);
    const vkey = await keyOf(retry.body.attempt.id);
    const vq = vs.body.questions;
    for (const q of vq.slice(0, 9)) await api("patch", `/api/exams/${retry.body.attempt.id}/answer`, u.token, { questionId: q.id, selectedOption: vkey.get(q.id) });
    for (const q of vq.slice(9, 11)) {
      await api("patch", `/api/exams/${retry.body.attempt.id}/answer`, u.token, { questionId: q.id, selectedOption: wrongOf(vkey.get(q.id)!) });
    }
    const submitted = await api("post", `/api/exams/${retry.body.attempt.id}/submit`, u.token);
    // Vault marking: +1 / 0 — nine right, two wrong, one skipped.
    expect(submitted.body.attempt).toMatchObject({ score: 9, incorrectCount: 2, unansweredCount: 1 });

    const mastered = await prisma.mistakeVault.count({ where: { userId: u.userId, status: "MASTERED" } });
    expect(mastered).toBe(9);
    // 50 started active; the 9 answered correctly graduated, the other 41 stay active.
    const stillActive = await prisma.mistakeVault.count({ where: { userId: u.userId, status: "ACTIVE" } });
    expect(stillActive).toBe(41);

    // Answering a vault question wrong again bumps its own count by exactly one.
    const missedIds = vq.slice(9, 11).map((q: { id: string }) => q.id);
    for (const v of await prisma.mistakeVault.findMany({ where: { userId: u.userId, questionId: { in: missedIds } } })) {
      expect(v.status).toBe("ACTIVE");
      expect(v.wrongCount).toBe(priorCount.get(v.questionId)! + 1);
    }
    const after = await api("get", "/api/mistake-vault?status=MASTERED", u.token);
    expect(after.body.items).toHaveLength(9);
  });

  it("serves AI explanations from the deterministic fallback when no key is set", async () => {
    const u = await signUp("aifallback", { pro: true });
    const question = await prisma.question.findFirstOrThrow({ where: { isPlaceholder: false } });
    const res = await api("post", "/api/ai/explain", u.token, { questionId: question.id, selectedOption: "A" });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe("fallback");
    expect(res.body.data.simple).toContain(question.explanation);
    const again = await api("post", "/api/ai/explain", u.token, { questionId: question.id, selectedOption: "A" });
    expect(again.body.data).toEqual(res.body.data);

    const live = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const liveSession = await api("get", `/api/exams/${live.body.attempt.id}`, u.token);
    const locked = await api("post", "/api/ai/explain", u.token, { questionId: liveSession.body.questions[0].id, selectedOption: "A" });
    expect(locked.status).toBe(409);
    expect(locked.body.code).toBe("EXAM_IN_PROGRESS");
  });

  it("never lets one user read another user's attempts", async () => {
    const a = await signUp("owner-a");
    const b = await signUp("owner-b");
    const { body } = await api("post", "/api/exams/start", a.token, { mode: "QUICK_RUN" });
    for (const r of [
      await api("get", `/api/exams/${body.attempt.id}`, b.token),
      await api("patch", `/api/exams/${body.attempt.id}/answer`, b.token, { questionId: "any", selectedOption: "A" }),
      await api("post", `/api/exams/${body.attempt.id}/submit`, b.token),
      await api("get", `/api/exams/${body.attempt.id}/result`, b.token),
    ]) {
      expect(r.status).toBe(404);
    }
    expect((await api("get", "/api/exams", b.token)).body.attempts).toEqual([]);
  });
});
