import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import request from "supertest";
import { generateVAPIDKeys } from "web-push";
import type { AnswerOption } from "@prisma/client";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";

process.env.NODE_ENV = "test";
// Force the AI fallback path: no outbound calls from the test suite.
process.env.GEMINI_API_KEY = "";
// A throwaway VAPID pair, so the notification suite does not depend on the local .env.
const vapid = generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
process.env.VAPID_PRIVATE_KEY = vapid.privateKey;

export const app = createApp();

export const SEED_PASSWORD = process.env.SEED_PASSWORD || "Password123!";

type Method = "get" | "post" | "put" | "patch" | "delete";

/** Authenticated request helper: `api("post", "/api/exams/start", token, { mode })`. */
export function api(method: Method, path: string, token?: string, body?: unknown) {
  const req = request(app)[method](path);
  // Marks the caller as an API client so login/register return the bearer token.
  req.set("X-Client", "api");
  if (token) req.set("Authorization", `Bearer ${token}`);
  return body === undefined ? req : req.send(body as Record<string, unknown>);
}

const createdUserIds: string[] = [];

/** Registers a fresh user (uniquely named) and optionally upgrades them to Pro. */
export async function signUp(label: string, options: { pro?: boolean } = {}): Promise<{ token: string; userId: string; email: string }> {
  const email = `${label}-${randomUUID()}@integration.test`;
  const res = await api("post", "/api/auth/register", undefined, { name: `Integration ${label}`, email, password: SEED_PASSWORD });
  if (res.status !== 201) throw new Error(`signUp failed: ${res.status} ${res.text}`);
  createdUserIds.push(res.body.user.id);
  if (options.pro) {
    const up = await api("post", "/api/subscription/checkout", res.body.token, { paymentMethod: "SIMULATED_BKASH" });
    if (up.status !== 201) throw new Error(`checkout failed: ${up.status} ${up.text}`);
  }
  return { token: res.body.token, userId: res.body.user.id, email };
}

/** Token for the seeded admin (see prisma/seed.ts). */
export async function adminToken(): Promise<string> {
  const res = await api("post", "/api/auth/login", undefined, { email: "admin@dhrubik.test", password: SEED_PASSWORD });
  if (res.status !== 200) throw new Error(`admin login failed (${res.status}) — is the database seeded? Run: npm run db:seed`);
  return res.body.token;
}

/** Deletes every user created during the test run (cascades to attempts, vault, subscriptions). */
export async function cleanupUsers() {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  createdUserIds.length = 0;
}

/** The answer key of an attempt, read straight from the database. */
export async function keyOf(attemptId: string): Promise<Map<string, AnswerOption>> {
  const rows = await prisma.attemptAnswer.findMany({
    where: { attemptId },
    include: { question: { select: { correctAnswer: true } } },
  });
  return new Map(rows.map((r) => [r.questionId, r.question.correctAnswer]));
}

export const wrongOf = (correct: AnswerOption): AnswerOption => (({ A: "B", B: "C", C: "D", D: "A" } as const)[correct]);

/** Asserts no answer-key material appears in a payload that must not contain it. */
export function expectNoAnswerKey(body: unknown) {
  expect(JSON.stringify(body)).not.toMatch(/"correctAnswer"|"explanation"|"isCorrect":(true|false)/);
}

/** Confirms the database is reachable; otherwise the integration suite cannot run. */
export async function assertDatabaseReady() {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    throw new Error(
      "Integration tests need a migrated, seeded PostgreSQL at DATABASE_URL.\n" +
        "Start one with `npm run db:local`, then `npm run db:migrate && npm run db:seed`.\n" +
        (err instanceof Error ? err.message : String(err)),
    );
  }
  const questions = await prisma.question.count({ where: { isActive: true } });
  if (questions < 100) {
    throw new Error(`Expected a seeded question bank (100 active questions), found ${questions}. Run: npm run db:seed`);
  }
}
