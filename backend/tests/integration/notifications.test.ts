import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { api, cleanupUsers, signUp } from "../helpers";

// helpers.ts already enabled push with a throwaway key pair before the app was built.
const SUB = {
  endpoint: "https://push.example.invalid/fake-device",
  keys: { p256dh: "BKey".padEnd(88, "a"), auth: "AuthKey".padEnd(22, "b") },
};

describe("push notifications", () => {
  let user: { token: string; userId: string };

  beforeAll(async () => {
    user = await signUp("push");
  });

  afterAll(cleanupUsers);

  it("requires a session", async () => {
    expect((await api("get", "/api/notifications/status")).status).toBe(401);
  });

  it("reports the feature as enabled with the public key", async () => {
    const res = await api("get", "/api/notifications/status", user.token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ enabled: true, devices: 0 });
    expect(res.body.vapidPublicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);
  });

  it("rejects a malformed subscription", async () => {
    const bad = await api("post", "/api/notifications/subscribe", user.token, { endpoint: "not-a-url", keys: SUB.keys });
    expect(bad.status).toBe(400);

    const missing = await api("post", "/api/notifications/subscribe", user.token, { endpoint: SUB.endpoint });
    expect(missing.status).toBe(400);
  });

  it("registers a device once and reports it", async () => {
    const first = await api("post", "/api/notifications/subscribe", user.token, SUB);
    const again = await api("post", "/api/notifications/subscribe", user.token, SUB);
    expect(first.status).toBe(201);
    expect(again.status).toBe(201);

    const res = await api("get", "/api/notifications/status", user.token);
    expect(res.body.devices).toBe(1);
  });

  it("refuses to send a test push to a device that does not exist", async () => {
    // The registered endpoint is fake, so the push service rejects it; the API
    // must report that rather than pretend the notification went out.
    const res = await api("post", "/api/notifications/test", user.token);
    expect(res.status).toBe(502);
    expect(res.body.code).toBe("PUSH_FAILED");
  });

  it("only lets the owner remove a device", async () => {
    const other = await signUp("push-other");
    const res = await api("delete", `/api/notifications/subscription?endpoint=${encodeURIComponent(SUB.endpoint)}`, other.token);
    expect(res.status).toBe(200);
    expect(res.body.removed).toBe(false);

    const mine = await api("delete", `/api/notifications/subscription?endpoint=${encodeURIComponent(SUB.endpoint)}`, user.token);
    expect(mine.body.removed).toBe(true);
    expect((await api("get", "/api/notifications/status", user.token)).body.devices).toBe(0);

    await api("delete", `/api/notifications/subscription?endpoint=${encodeURIComponent(SUB.endpoint)}`, other.token);
    await cleanupUsers();
  });
});
