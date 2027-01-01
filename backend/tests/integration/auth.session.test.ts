import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { getEnv } from "../../src/config/env";
import { prisma } from "../../src/lib/prisma";
import { app, assertDatabaseReady, SEED_PASSWORD } from "../helpers";

const createdUserIds: string[] = [];
const ORIGIN = getEnv().FRONTEND_URL.split(",")[0].trim();

async function registerBrowserUser(label: string) {
  const email = `${label}-${randomUUID()}@integration.test`;
  const res = await request(app).post("/api/auth/register").send({ name: `Session ${label}`, email, password: SEED_PASSWORD });
  expect(res.status).toBe(201);
  createdUserIds.push(res.body.user.id);
  return { email, userId: res.body.user.id as string, res };
}

describe("session hardening", () => {
  beforeAll(assertDatabaseReady);
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  });

  it("keeps the JWT out of the JSON body for browser clients, but returns it to API clients", async () => {
    const browser = await registerBrowserUser("browser");
    expect(browser.res.body).not.toHaveProperty("token");
    expect(browser.res.body.user).not.toHaveProperty("tokenVersion");
    const cookie = browser.res.headers["set-cookie"]?.[0] ?? "";
    expect(cookie).toContain("dhrubik" + "_token=");
    expect(cookie).toMatch(/HttpOnly/i);

    // The cookie alone authenticates.
    const me = await request(app).get("/api/auth/me").set("Cookie", cookie.split(";")[0]);
    expect(me.status).toBe(200);

    // Login behaves the same way.
    const login = await request(app).post("/api/auth/login").send({ email: browser.email, password: SEED_PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body).not.toHaveProperty("token");

    // Explicit API clients still get a bearer token.
    const apiLogin = await request(app).post("/api/auth/login").set("X-Client", "api").send({ email: browser.email, password: SEED_PASSWORD });
    expect(apiLogin.status).toBe(200);
    expect(typeof apiLogin.body.token).toBe("string");
  });

  it("invalidates every other session on password change and reissues the current one", async () => {
    const u = await registerBrowserUser("pwchange");
    const first = await request(app).post("/api/auth/login").set("X-Client", "api").send({ email: u.email, password: SEED_PASSWORD });
    const oldToken = first.body.token as string;
    const second = await request(app).post("/api/auth/login").set("X-Client", "api").send({ email: u.email, password: SEED_PASSWORD });
    const otherDeviceToken = second.body.token as string;

    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${oldToken}`)).status).toBe(200);

    const changed = await request(app)
      .put("/api/profile/password")
      .set("X-Client", "api")
      .set("Authorization", `Bearer ${oldToken}`)
      .send({ currentPassword: SEED_PASSWORD, newPassword: "NewPassword456!" });
    expect(changed.status).toBe(200);
    expect(typeof changed.body.token).toBe("string");

    // Old tokens (both devices) are dead; the freshly issued one works.
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${oldToken}`)).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${otherDeviceToken}`)).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${changed.body.token}`)).status).toBe(200);

    // Old password no longer logs in; the new one does.
    expect((await request(app).post("/api/auth/login").send({ email: u.email, password: SEED_PASSWORD })).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send({ email: u.email, password: "NewPassword456!" })).status).toBe(200);
  });

  it("rejects a token whose tokenVersion no longer matches the user row", async () => {
    const u = await registerBrowserUser("version");
    const login = await request(app).post("/api/auth/login").set("X-Client", "api").send({ email: u.email, password: SEED_PASSWORD });
    const token = login.body.token as string;
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status).toBe(200);

    await prisma.user.update({ where: { id: u.userId }, data: { tokenVersion: { increment: 1 } } });
    const after = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(after.status).toBe(401);
    expect(after.body.code).toBe("UNAUTHENTICATED");
  });

  it("blocks state-changing cookie requests from a foreign origin and allows the configured frontend", async () => {
    const u = await registerBrowserUser("origin");
    const evil = await request(app).post("/api/auth/login").set("Origin", "https://evil.example").send({ email: u.email, password: SEED_PASSWORD });
    expect(evil.status).toBe(403);
    expect(evil.body.code).toBe("FORBIDDEN_ORIGIN");

    const evilReferer = await request(app)
      .post("/api/auth/login")
      .set("Referer", "https://evil.example/phish")
      .send({ email: u.email, password: SEED_PASSWORD });
    expect(evilReferer.status).toBe(403);

    const good = await request(app).post("/api/auth/login").set("Origin", ORIGIN).send({ email: u.email, password: SEED_PASSWORD });
    expect(good.status).toBe(200);

    // Reads are never blocked, and bearer-token calls are not cookie-based.
    expect((await request(app).get("/api/auth/me").set("Origin", "https://evil.example")).status).toBe(401);
    const apiLogin = await request(app).post("/api/auth/login").set("X-Client", "api").send({ email: u.email, password: SEED_PASSWORD });
    const bearerProfile = await request(app)
      .put("/api/profile")
      .set("Origin", "https://evil.example")
      .set("Authorization", `Bearer ${apiLogin.body.token}`)
      .send({ name: "Bearer User" });
    expect(bearerProfile.status).toBe(200);
  });
});
