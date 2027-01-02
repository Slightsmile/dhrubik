import { beforeAll, describe, expect, it } from "vitest";
import { adminToken, api, assertDatabaseReady, cleanupUsers, keyOf, signUp } from "../helpers";

describe("analytics & progress", () => {
  beforeAll(assertDatabaseReady);

  it("reports progress only to Pro users, not Free", async () => {
    const pro = await signUp("prog-pro", { pro: true });
    const free = await signUp("prog-free");

    const res = await api("get", "/api/stats/progress", pro.token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ trend: [], subjects: [], overallAccuracy: 0 });
    expect(res.body.prediction).toBeNull();

    const blocked = await api("get", "/api/stats/progress", free.token);
    expect(blocked.status).toBe(403);
  });

  it("builds a trend and predicted band after real submitted exams", async () => {
    const u = await signUp("prog-trend", { pro: true });
    const exam = await api("post", "/api/exams/start", u.token, { mode: "QUICK_RUN" });
    const id = exam.body.attempt.id;
    const session = await api("get", `/api/exams/${id}`, u.token);
    const key = await keyOf(id);
    for (const q of session.body.questions.slice(0, 5)) {
      await api("patch", `/api/exams/${id}/answer`, u.token, { questionId: q.id, selectedOption: key.get(q.id) });
    }
    await api("post", `/api/exams/${id}/submit`, u.token);

    const report = await api("get", "/api/stats/progress", u.token);
    expect(report.status).toBe(200);
    expect(report.body.trend).toHaveLength(1); // one submitted exam
    expect(report.body.trend[0]).toMatchObject({ mode: "QUICK_RUN" });
    expect(typeof report.body.trend[0].percentage).toBe("number");
    expect(report.body.subjects.length).toBeGreaterThan(0);
    expect(typeof report.body.overallAccuracy).toBe("number");
    // Only one exam → below the prediction threshold.
    expect(report.body.prediction).toBeNull();
  });

  it("lets only admins read the audit log and records admin changes", async () => {
    const admin = await adminToken();
    const user = await signUp("audit-user");

    const forbidden = await api("get", "/api/stats/audit", user.token);
    expect(forbidden.status).toBe(403);

    // An admin changes an exam config → an audit entry appears.
    const res = await api("get", "/api/admin/exam-configs", admin);
    const mode = res.body.configs[0].mode;
    await api("put", `/api/admin/exam-configs/${mode}`, admin, {
      questionCount: 100,
      durationMinutes: 60,
      marksCorrect: 1,
      marksWrong: -0.5,
      passPercentage: 40,
      freeDailyLimit: 1,
      freeAccess: false,
    });

    const log = await api("get", "/api/stats/audit?pageSize=50", admin);
    expect(log.status).toBe(200);
    expect(log.body.items.length).toBeGreaterThan(0);
    const entry = log.body.items.find((e: { target: string }) => e.target === "exam-config");
    expect(entry).toBeTruthy();
    expect(entry.action).toBe("update");
    expect(entry.summary).toContain(mode);
  });
});