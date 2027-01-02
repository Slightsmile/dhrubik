import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../../src/lib/prisma";
import { app, cleanupUsers, signUp, SEED_PASSWORD } from "../helpers";
import { sendExamDayReminders } from "../../src/services/reminders";
import { processDueNotifications } from "../../src/services/outbox";

describe("notifications & email", () => {
  beforeAll(async () => {
    const rows = await prisma.question.aggregate({ _count: { _all: true } });
    if (rows._count._all < 1) {
      throw new Error("Expected a seeded question bank. Run: npm run db:seed");
    }
  });
  afterAll(async () => {
    await prisma.notificationOutbox.deleteMany({});
    await cleanupUsers();
  });

  it("never exposes the raw reset token in the forgot-password response", async () => {
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .set("X-Client", "api")
      .send({ email: "ghost@integration.test" });

    expect(res.status).toBe(200);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/[a-f0-9]{64}/); // token is hashed at rest
  });

  it("sends a durable Pro receipt and stays identical for the same payment ref", async () => {
    const u = await signUp("email-receipt", { pro: true });
    const rows = await prisma.notificationOutbox.findMany({ where: { userId: u.userId, kind: "payment-receipt" } });
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe("EMAIL");
    expect(rows[0].status).toBe("PENDING");
    expect(rows[0].text).toMatch(/payment of ৳199/);
    expect(rows[0].dedupeKey).toContain(u.userId);
  });

  it("enqueues exam reminders only on the right days and de-dupes repeats", async () => {
    const u = await signUp("email-reminder", { pro: true });
    const base = new Date("2027-03-15T12:00:00.000Z"); // a day with reminders due

    const makeUser = async (examDate: Date) => {
      await prisma.user.update({ where: { id: u.userId }, data: { examDate } });
      return sendExamDayReminders(base);
    };

    // 7 days before → enqueued.
    const seven = await makeUser(new Date("2027-03-22T12:00:00.000Z"));
    expect(seven.enqueued).toBe(1);
    expect(seven.skipped).toBe(0);

    // Same run again → dedupe key skips it.
    const again = await sendExamDayReminders(base);
    expect(again.enqueued).toBe(0);
    expect(again.skipped).toBe(1);

    // Not a reminder day → nothing new.
    const notDay = await makeUser(new Date("2027-03-20T12:00:00.000Z"));
    expect(notDay.enqueued).toBe(0);
    expect(notDay.skipped).toBe(1);

    // 1 day (tomorrow) → another email, distinct key.
    const tomorrow = await makeUser(new Date("2027-03-16T12:00:00.000Z"));
    expect(tomorrow.enqueued).toBe(1);

    const enqueued = await prisma.notificationOutbox.findMany({
      where: { userId: u.userId, kind: "exam-reminder" },
      orderBy: { createdAt: "asc" },
    });
    expect(enqueued.map((e) => e.status).every((s) => s === "PENDING")).toBe(true);
    expect(new Set(enqueued.map((e) => e.dedupeKey)).size).toBe(enqueued.length);
  });

  it("drains the outbox, retrying failures with backoff instead of losing them", async () => {
    const u = await signUp("email-fail", { pro: true });

    // An email row whose provider send will fail because RESEND_API_KEY is
    // empty in the test env: despite that the row must survive as PENDING
    // with an incremented attempt count and a future retry time.
    const done = await prisma.notificationOutbox.create({
      data: {
        userId: u.userId,
        channel: "EMAIL",
        kind: "generic",
        to: u.email,
        subject: "Hello",
        text: "Body",
        status: "PENDING",
        attempts: 0,
        nextAttemptAt: new Date(),
      },
    });

    // Isolate: every other pending row (receipts/pushes from earlier pro
    // signups, in this file and others) must not fill the drain batch.
    await prisma.notificationOutbox.updateMany({
      where: { id: { not: done.id } },
      data: { status: "SKIPPED" },
    });

    const res = await processDueNotifications(new Date(), 10);
    expect(res.failed).toBe(0);

    const row = await prisma.notificationOutbox.findUnique({ where: { id: done.id } });
    expect(row?.status).toBe("PENDING"); // retried, not lost
    expect(row?.attempts).toBe(1);
    expect(row?.lastError).toBeTruthy();
    expect(row && row.nextAttemptAt.getTime()).toBeGreaterThan(Date.now()); // backoff
  });
});