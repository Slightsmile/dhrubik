import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma";
import { explanationCacheKey, reserveAiQuota } from "../../src/services/ai";
import { getAiEnabled, setAiEnabled } from "../../src/services/appSettings";
import { startOfDayInDhaka } from "../../src/services/subscription";
import { adminToken, api, assertDatabaseReady, cleanupUsers, signUp } from "../helpers";

describe("AI hardening", () => {
  beforeAll(assertDatabaseReady);
  afterAll(async () => {
    await setAiEnabled(true);
    await cleanupUsers();
  });

  it("enforces the per-user daily quota atomically", async () => {
    const u = await signUp("aiquota", { pro: true });
    const now = new Date("2027-01-02T12:00:00.000Z");

    try {
      await expect(reserveAiQuota(u.userId, 2, now)).resolves.toBe(1);
      await expect(reserveAiQuota(u.userId, 2, now)).resolves.toBe(2);
      await expect(reserveAiQuota(u.userId, 2, now)).rejects.toMatchObject({
        status: 429,
        code: "AI_DAILY_LIMIT_REACHED",
      });

      const usage = await prisma.aiDailyUsage.findUnique({
        where: { userId_day: { userId: u.userId, day: startOfDayInDhaka(now) } },
      });
      expect(usage?.count).toBe(2);
    } finally {
      await prisma.aiDailyUsage.deleteMany({ where: { userId: u.userId } });
    }
  });

  it("serves a fresh cached explanation without consuming quota", async () => {
    const u = await signUp("aicache", { pro: true });
    const question = await prisma.question.findFirst({
      where: { isActive: true },
      include: { subject: true, topic: true },
      orderBy: { createdAt: "asc" },
    });
    if (!question) throw new Error("Expected a seeded question");

    const input = {
      questionId: question.id,
      question: question.question,
      optionA: question.optionA,
      optionB: question.optionB,
      optionC: question.optionC,
      optionD: question.optionD,
      correctAnswer: question.correctAnswer,
      selectedOption: null,
      explanation: question.explanation,
      subject: question.subject.name,
      topic: question.topic.name,
      language: "en" as const,
    };
    const cacheKey = explanationCacheKey(input);
    const payload = {
      simple: "Cached simple explanation",
      example: "Cached example",
      mnemonic: "Cached memory hook",
    };

    await prisma.aiExplanationCache.upsert({
      where: { cacheKey },
      create: {
        cacheKey,
        questionId: question.id,
        selectedOption: null,
        language: "en",
        model: "test-model",
        payload,
      },
      update: { model: "test-model", payload },
    });

    try {
      const res = await api("post", "/api/ai/explain", u.token, {
        questionId: question.id,
        selectedOption: null,
        language: "en",
      });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        source: "gemini",
        model: "test-model",
        cached: true,
        data: { simple: "Cached simple explanation" },
      });
      await expect(prisma.aiDailyUsage.count({ where: { userId: u.userId } })).resolves.toBe(0);
    } finally {
      await prisma.aiExplanationCache.deleteMany({ where: { cacheKey } });
    }
  });

  it("lets an admin turn AI off immediately and blocks non-admins from changing it", async () => {
    const u = await signUp("aidisabled", { pro: true });
    const admin = await adminToken();
    const question = await prisma.question.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
    });
    if (!question) throw new Error("Expected a seeded question");

    try {
      const off = await api("put", "/api/admin/ai-settings", admin, { enabled: false });
      expect(off.status).toBe(200);
      expect(off.body).toEqual({ enabled: false });

      const settings = await api("get", "/api/admin/ai-settings", admin);
      expect(settings.status).toBe(200);
      expect(settings.body).toEqual({ enabled: false });
      await expect(getAiEnabled()).resolves.toBe(false);

      const res = await api("post", "/api/ai/explain", u.token, {
        questionId: question.id,
        selectedOption: null,
        language: "en",
      });
      expect(res.status).toBe(200);
      expect(res.body.source).toBe("fallback");
      expect(res.body.note).toContain("turned off");

      const forbidden = await api("put", "/api/admin/ai-settings", u.token, { enabled: true });
      expect(forbidden.status).toBe(403);

      const on = await api("put", "/api/admin/ai-settings", admin, { enabled: true });
      expect(on.status).toBe(200);
      expect(on.body).toEqual({ enabled: true });
    } finally {
      await setAiEnabled(true);
    }
  });
});
