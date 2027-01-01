import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../../src/lib/prisma";
import { app, assertDatabaseReady, SEED_PASSWORD } from "../helpers";

const createdUserIds: string[] = [];
const NEW_PASSWORD = "ResetPassword456!";

async function registerUser(label: string) {
  const email = `${label}-${randomUUID()}@integration.test`;
  const res = await request(app).post("/api/auth/register").set("X-Client", "api").send({ name: `Reset ${label}`, email, password: SEED_PASSWORD });
  expect(res.status).toBe(201);
  createdUserIds.push(res.body.user.id);
  return { email, userId: res.body.user.id as string, token: res.body.token as string };
}

async function requestReset(email: string) {
  return request(app).post("/api/auth/forgot-password").send({ email });
}

function tokenFromResetUrl(resetUrl: string): string {
  const token = new URL(resetUrl).searchParams.get("token");
  if (!token) throw new Error("no token in reset url");
  return token;
}

describe("password reset flow", () => {
  beforeAll(assertDatabaseReady);
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  });

  it("answers 200 for unknown and known emails alike (no account enumeration)", async () => {
    const u = await registerUser("enum");
    const known = await requestReset(u.email);
    const unknown = await requestReset(`nobody-${randomUUID()}@integration.test`);
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
    expect(unknown.body.devResetUrl).toBeUndefined();
    // Non-production without an email provider returns the link for local testing.
    expect(typeof known.body.devResetUrl).toBe("string");
  });

  it("resets the password, signs out old sessions, and refuses token reuse", async () => {
    const u = await registerUser("flow");
    const meBefore = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${u.token}`);
    expect(meBefore.status).toBe(200);

    const forgot = await requestReset(u.email);
    const token = tokenFromResetUrl(forgot.body.devResetUrl as string);

    const reset = await request(app).post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });
    expect(reset.status).toBe(200);

    // Every existing session is invalidated by the tokenVersion bump.
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${u.token}`)).status).toBe(401);
    // Old password is dead, new password works.
    expect((await request(app).post("/api/auth/login").send({ email: u.email, password: SEED_PASSWORD })).status).toBe(401);
    const login = await request(app).post("/api/auth/login").send({ email: u.email, password: NEW_PASSWORD });
    expect(login.status).toBe(200);

    // The same link cannot be used twice.
    const again = await request(app).post("/api/auth/reset-password").send({ token, newPassword: "AnotherPassword789!" });
    expect(again.status).toBe(400);
    expect(again.body.code).toBe("RESET_TOKEN_INVALID");
  });

  it("invalidates the previous link when a new one is requested", async () => {
    const u = await registerUser("supersede");
    const first = tokenFromResetUrl((await requestReset(u.email)).body.devResetUrl as string);
    const second = tokenFromResetUrl((await requestReset(u.email)).body.devResetUrl as string);
    const old = await request(app).post("/api/auth/reset-password").send({ token: first, newPassword: NEW_PASSWORD });
    expect(old.status).toBe(400);
    expect(old.body.code).toBe("RESET_TOKEN_INVALID");
    const fresh = await request(app).post("/api/auth/reset-password").send({ token: second, newPassword: NEW_PASSWORD });
    expect(fresh.status).toBe(200);
  });

  it("rejects expired, unknown and malformed tokens and weak passwords", async () => {
    const u = await registerUser("expiry");
    const token = tokenFromResetUrl((await requestReset(u.email)).body.devResetUrl as string);

    await prisma.passwordResetToken.updateMany({
      where: { userId: u.userId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expired = await request(app).post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe("RESET_TOKEN_INVALID");

    const unknown = await request(app).post("/api/auth/reset-password").send({ token: "a".repeat(64), newPassword: NEW_PASSWORD });
    expect(unknown.status).toBe(400);
    expect(unknown.body.code).toBe("RESET_TOKEN_INVALID");

    const malformed = await request(app).post("/api/auth/reset-password").send({ token: "short", newPassword: NEW_PASSWORD });
    expect(malformed.status).toBe(400);

    const weak = await request(app).post("/api/auth/reset-password").send({ token: "a".repeat(64), newPassword: "short" });
    expect(weak.status).toBe(400);
  });
});
