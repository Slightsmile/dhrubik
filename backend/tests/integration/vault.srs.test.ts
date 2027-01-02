import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { api, assertDatabaseReady, cleanupUsers, keyOf, signUp, wrongOf } from "../helpers";

const HOUR = 3600 * 1000;

/**
 * The vault item for `questionId`, read straight from the database.
 */
async function itemOf(userId: string, questionId: string) {
  const row = await prisma.mistakeVault.findUnique({ where: { userId_questionId: { userId, questionId } } });
  if (!row) throw new Error(`vault item missing for ${questionId}`);
  return row;
}

/** Makes the item reviewable right now (time-travel for the schedule). */
async function makeDue(userId: string, questionId: string) {
  await prisma.mistakeVault.update({ where: { userId_questionId: { userId, questionId } }, data: { dueAt: new Date() } });
}

/**
 * Starts a vault retry (its single due question), answers `correct` of them
 * correctly and the rest wrong, then submits.
 */
async function runVaultReview(u: { token: string }, correctCount: number) {
  const retry = await api("post", "/api/mistake-vault/retry", u.token, { count: 1 });
  expect(retry.status).toBe(201);
  const attemptId = retry.body.attempt.id;
  const session = await api("get", `/api/exams/${attemptId}`, u.token);
  const key = await keyOf(attemptId);
  const [q] = session.body.questions;
  await api("patch", `/api/exams/${attemptId}/answer`, u.token, { questionId: q.id, selectedOption: correctCount >= 1 ? key.get(q.id) : wrongOf(key.get(q.id)!) });
  const submitted = await api("post", `/api/exams/${attemptId}/submit`, u.token);
  expect(submitted.status).toBe(200);
}

describe("mistake vault spaced repetition (1d → 3d → 7d → mastered)", () => {
  beforeAll(assertDatabaseReady);
  afterAll(cleanupUsers);

  it("schedules reviews 1d → 3d → 7d apart, advances the stage on correct, resets on a miss", async () => {
    const u = await signUp("srs", { pro: true });

    // One miss in a Quick Run lands in the vault at stage 0.
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    const [missed] = session.body.questions;
    await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: missed.id, selectedOption: wrongOf(key.get(missed.id)!) });
    await api("post", `/api/exams/${id}/submit`, u.token);

    let item = await itemOf(u.userId, missed.id);
    expect(item.status).toBe("ACTIVE");
    expect(item.stage).toBe(0);
    expect(item.wrongCount).toBe(1);

    // Fresh misses are not due: the "due today" queue is empty and the retry
    // is blocked with the next review time (~Dhaka midnight + 1 day).
    const list = await api("get", "/api/mistake-vault", u.token);
    expect(list.body.counts.due).toBe(0);
    expect(list.body.items.every((i: { due: boolean }) => !i.due)).toBe(true);
    const dueOnly = await api("get", "/api/mistake-vault?due=1", u.token);
    expect(dueOnly.body.items).toHaveLength(0);
    const blocked = await api("post", "/api/mistake-vault/retry", u.token, { count: 1 });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("VAULT_NOT_DUE");
    const nextDueMs = new Date(blocked.body.details.nextDueAt).getTime();
    expect(nextDueMs).toBeGreaterThan(Date.now());
    expect(nextDueMs - Date.now()).toBeLessThan(25 * HOUR);

    // Correct review 1 → stage 1, due in 3 days.
    await makeDue(u.userId, missed.id);
    await runVaultReview(u, 1);
    item = await itemOf(u.userId, missed.id);
    expect(item.status).toBe("ACTIVE");
    expect(item.stage).toBe(1);
    const d1 = item.dueAt.getTime() - Date.now();
    expect(d1).toBeGreaterThan(48 * HOUR);
    expect(d1).toBeLessThanOrEqual(72 * HOUR);

    // A miss resets to stage 0 (wrongCount + 1), due in a day.
    await makeDue(u.userId, missed.id);
    await runVaultReview(u, 0);
    item = await itemOf(u.userId, missed.id);
    expect(item.status).toBe("ACTIVE");
    expect(item.stage).toBe(0);
    expect(item.wrongCount).toBe(2);
    const dReset = item.dueAt.getTime() - Date.now();
    expect(dReset).toBeGreaterThan(0);
    expect(dReset).toBeLessThan(25 * HOUR);

    // Correct reviews 2 and 3 → stage 1 → stage 2 (due in 7 days).
    await makeDue(u.userId, missed.id);
    await runVaultReview(u, 1);
    item = await itemOf(u.userId, missed.id);
    expect(item.stage).toBe(1);

    await makeDue(u.userId, missed.id);
    await runVaultReview(u, 1);
    item = await itemOf(u.userId, missed.id);
    expect(item.status).toBe("ACTIVE");
    expect(item.stage).toBe(2);
    const d2 = item.dueAt.getTime() - Date.now();
    expect(d2).toBeGreaterThan(144 * HOUR);
    expect(d2).toBeLessThanOrEqual(168 * HOUR);

    // Correct review 4 graduates the question to MASTERED.
    await makeDue(u.userId, missed.id);
    await runVaultReview(u, 1);
    item = await itemOf(u.userId, missed.id);
    expect(item.status).toBe("MASTERED");
    const counts = await api("get", "/api/mistake-vault?status=MASTERED", u.token);
    expect(counts.body.items).toHaveLength(1);
    expect(counts.body.counts.mastered).toBe(1);
  });

  it("exposes the due queue in the list and in the Free-plan preview", async () => {
    const u = await signUp("srspreview", { pro: true });
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    const [a, b] = session.body.questions;
    await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: a.id, selectedOption: wrongOf(key.get(a.id)!) });
    await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: b.id, selectedOption: wrongOf(key.get(b.id)!) });
    await api("post", `/api/exams/${id}/submit`, u.token);

    // Two of the fifty misses are due now; the queue lists exactly those.
    await makeDue(u.userId, a.id);
    await makeDue(u.userId, b.id);
    const dueOnly = await api("get", "/api/mistake-vault?due=1", u.token);
    expect(dueOnly.body.items).toHaveLength(2);
    expect(dueOnly.body.items.every((i: { due: boolean }) => i.due)).toBe(true);
    // Most-overdue first.
    const times = dueOnly.body.items.map((i: { dueAt: string }) => new Date(i.dueAt).getTime());
    expect(times).toEqual([...times].sort((x, y) => x - y));
    expect(dueOnly.body.counts).toMatchObject({ active: 50, due: 2, mastered: 0 });
    expect(new Date(dueOnly.body.counts.nextDueAt).getTime()).toBeLessThanOrEqual(Date.now());

    // The Free-plan preview carries the same due count.
    const preview = await api("get", "/api/mistake-vault/preview", u.token);
    expect(preview.body.counts).toMatchObject({ active: 50, due: 2, mastered: 0 });
  });

  it("revives a mastered question as stage 0 when it is missed again in an exam", async () => {
    const u = await signUp("srsrevive", { pro: true });
    const { body } = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    const [missed] = session.body.questions;
    await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: missed.id, selectedOption: wrongOf(key.get(missed.id)!) });
    await api("post", `/api/exams/${id}/submit`, u.token);

    // Graduate it: three correct reviews through the schedule.
    for (const stage of [0, 1, 2]) {
      expect((await itemOf(u.userId, missed.id)).stage).toBe(stage);
      await makeDue(u.userId, missed.id);
      await runVaultReview(u, 1);
    }
    expect((await itemOf(u.userId, missed.id)).status).toBe("MASTERED");

    // Miss it again in a later exam: back to ACTIVE at stage 0, due tomorrow.
    // Full Mock draws the whole bank, so the question is guaranteed to appear.
    const again = await api("post", "/api/exams/start", u.token, { mode: "FULL_MOCK" });
    const againId = again.body.attempt.id;
    const againSession = await api("get", `/api/exams/${againId}`, u.token);
    const againKey = await keyOf(againId);
    const present = againSession.body.questions.find((q: { id: string }) => q.id === missed.id);
    expect(present).toBeDefined();
    await api("patch", `/api/exams/${againId}/answer`, u.token, { questionId: missed.id, selectedOption: wrongOf(againKey.get(missed.id)!) });
    await api("post", `/api/exams/${againId}/submit`, u.token);

    const item = await itemOf(u.userId, missed.id);
    expect(item.status).toBe("ACTIVE");
    expect(item.stage).toBe(0);
    expect(item.wrongCount).toBe(2);
    expect(item.dueAt.getTime()).toBeGreaterThan(Date.now());
  });
});
