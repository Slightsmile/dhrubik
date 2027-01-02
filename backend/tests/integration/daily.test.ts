import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { api, assertDatabaseReady, cleanupUsers, wrongOf } from "../helpers";

describe("daily question", () => {
  beforeAll(assertDatabaseReady);
  afterAll(cleanupUsers);

  it("serves today's question without the answer key, then reveals it on answer", async () => {
    const u = await api("post", "/api/auth/register", undefined, {
      name: "Daily User",
      email: `daily-${Date.now()}@integration.test`,
      password: "Password123!",
    });
    const token = u.body.token;
    const userId = u.body.user.id;

    try {
      const today = await api("get", "/api/daily", token);
      expect(today.status).toBe(200);
      expect(today.body.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(today.body.answered).toBeNull();
      // The answer key must never leak before answering.
      expect(today.body.question).not.toHaveProperty("correctAnswer");
      expect(today.body.question).not.toHaveProperty("explanation");
      expect(JSON.stringify(today.body.question)).not.toMatch(/correctAnswer|explanation/);

      // Same question for the same user twice in a day.
      const again = await api("get", "/api/daily", token);
      expect(again.body.question.id).toBe(today.body.question.id);

      // Learn the key from the database to answer deliberately wrong.
      const key = await prisma.question.findUnique({ where: { id: today.body.question.id }, select: { correctAnswer: true } });
      const wrong = wrongOf(key!.correctAnswer);

      const first = await api("post", "/api/daily/answer", token, { selectedOption: wrong });
      expect(first.status).toBe(201);
      expect(first.body.isCorrect).toBe(false);
      expect(first.body.correctAnswer).toBe(key!.correctAnswer);
      expect(typeof first.body.streak).toBe("number");

      // A second answer the same day is refused.
      const second = await api("post", "/api/daily/answer", token, { selectedOption: wrong });
      expect(second.status).toBe(409);
      expect(second.body.code).toBe("DAILY_ALREADY_ANSWERED");

      // The GET now reports today's answer.
      const after = await api("get", "/api/daily", token);
      expect(after.body.answered).toMatchObject({ selectedOption: wrong, isCorrect: false });
      expect(after.body.answered.correctAnswer).toBe(key!.correctAnswer);

      // Answering counts toward the streak.
      expect(after.body.answered).toBeTruthy();
      const answered = await prisma.dailyQuestionAnswer.count({ where: { userId } });
      expect(answered).toBe(1);
    } finally {
      await prisma.dailyQuestionAnswer.deleteMany({ where: { userId } });
    }
  });

  it("requires a session", async () => {
    const res = await api("get", "/api/daily");
    expect(res.status).toBe(401);
  });
});
