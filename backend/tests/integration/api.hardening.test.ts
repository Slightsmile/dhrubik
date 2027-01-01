import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../../src/lib/prisma";
import { adminToken, api, app, assertDatabaseReady, cleanupUsers, signUp } from "../helpers";

describe("API hardening: bulk import, pagination, request ids", () => {
  let admin = "";
  const bulkSubjects: string[] = [];

  beforeAll(async () => {
    await assertDatabaseReady();
    admin = await adminToken();
  });

  afterAll(async () => {
    await cleanupUsers();
    for (const name of bulkSubjects) {
      await prisma.question.deleteMany({ where: { subject: { name } } });
      await prisma.subject.deleteMany({ where: { name } });
    }
  });

  it("imports 120 questions in batches, is idempotent, and keeps per-row errors", async () => {
    const suffix = randomUUID().slice(0, 8);
    const subject = `Bulk Subject ${suffix}`;
    bulkSubjects.push(subject);

    const makeRow = (n: number, id = `BLK-${suffix}-${String(n).padStart(3, "0")}`) => ({
      id,
      subject,
      topic: "Batch Topic",
      question: `Bulk question ${n}?`,
      optionA: "Option A",
      optionB: "Option B",
      optionC: "Option C",
      optionD: "Option D",
      correctAnswer: "A",
      explanation: `Explanation for question ${n}.`,
    });

    const rows: Record<string, unknown>[] = Array.from({ length: 120 }, (_, i) => makeRow(i + 1));
    rows.push(makeRow(1)); // duplicate externalId → skipped (row 122)
    rows.push({ ...makeRow(999), explanation: "" }); // invalid (row 123)

    const first = await api("post", "/api/admin/questions/bulk", admin, { format: "json", data: JSON.stringify(rows) });
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ created: 120, updated: 0, skipped: 1 });
    expect(first.body.errors).toHaveLength(1);
    expect(first.body.errors[0]).toMatchObject({ row: 123 });

    // Re-importing the same payload updates instead of duplicating.
    const second = await api("post", "/api/admin/questions/bulk", admin, { format: "json", data: JSON.stringify(rows) });
    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ created: 0, updated: 120, skipped: 1 });
    expect(second.body.errors).toHaveLength(1);

    const inDb = await prisma.question.count({ where: { subject: { name: subject } } });
    expect(inDb).toBe(120);
    const topics = await prisma.topic.count({ where: { subject: { name: subject } } });
    expect(topics).toBe(1);
  });

  it("echoes x-request-id when supplied and generates one otherwise", async () => {
    const echoed = await request(app).get("/api/health").set("x-request-id", "test-request-123");
    expect(echoed.headers["x-request-id"]).toBe("test-request-123");

    const generated = await request(app).get("/api/health");
    expect(generated.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("paginates attempts with the shared page shape", async () => {
    const u = await signUp("pagetest");
    for (let i = 0; i < 2; i++) {
      const started = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
      await api("post", `/api/exams/${started.body.attempt.id}/submit`, u.token);
      if (i === 0) {
        // Free plan allows one Quick Run a day — upgrade for the second attempt.
        await api("post", "/api/subscription/checkout", u.token, { paymentMethod: "SIMULATED_BKASH" });
      }
    }

    const page = await api("get", "/api/exams?page=1&pageSize=1", u.token);
    expect(page.status).toBe(200);
    expect(page.body.attempts).toHaveLength(1);
    expect(page.body).toMatchObject({ total: 2, page: 1, pageSize: 1, pages: 2 });

    const second = await api("get", "/api/exams?page=2&pageSize=1", u.token);
    expect(second.body.attempts).toHaveLength(1);
    expect(second.body.attempts[0].id).not.toBe(page.body.attempts[0].id);

    const capped = await api("get", "/api/exams?pageSize=500", u.token);
    expect(capped.status).toBe(400);
  });

  it("paginates the Mistake Vault when asked, and returns the full list by default", async () => {
    const u = await signUp("vaultpage", { pro: true });
    const started = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    await api("post", `/api/exams/${started.body.attempt.id}/submit`, u.token);

    const all = await api("get", "/api/mistake-vault", u.token);
    expect(all.status).toBe(200);
    expect(all.body.items).toHaveLength(50);
    expect(all.body.counts).toMatchObject({ active: 50, mastered: 0, total: 50 });

    const page = await api("get", "/api/mistake-vault?page=1&pageSize=10", u.token);
    expect(page.status).toBe(200);
    expect(page.body.items).toHaveLength(10);
    expect(page.body).toMatchObject({ total: 50, page: 1, pageSize: 10, pages: 5 });
    expect(page.body.counts).toMatchObject({ active: 50, total: 50 });

    const last = await api("get", "/api/mistake-vault?page=5&pageSize=10", u.token);
    expect(last.body.items).toHaveLength(10);
  });
});
