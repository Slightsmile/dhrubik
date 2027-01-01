import { Router } from "express";
import { paginationQuerySchema } from "../lib/pagination";
import { attemptIdSchema, saveAnswerSchema, startExamSchema, type SaveAnswerInput, type StartExamInput } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { abandonExam, beginExam, getExamConfigs, getExamSession, listAttempts, saveAnswer, startExam } from "../services/exam";
import { getResult, submitExam } from "../services/results";
import { getPlanState } from "../services/subscription";

const router = Router();

router.use(requireAuth);

/** Exam mode cards for the dashboard. */
router.get("/configs", async (_req, res) => {
  res.json(await getExamConfigs(currentUser(res).id));
});

/** Latest attempts, newest first. Optional ?page=&pageSize= (defaults 1 / 20, max 100). */
router.get("/", validate({ query: paginationQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { page: number; pageSize: number }>(res);
  res.json(await listAttempts(currentUser(res).id, query.page, query.pageSize));
});

router.post("/start", validate({ body: startExamSchema }), async (_req, res) => {
  const { body } = validated<StartExamInput>(res);
  const attempt = await startExam(currentUser(res).id, body.mode);
  res.status(201).json({ attempt, redirect: `/exam/${attempt.id}` });
});

router.get("/:attemptId", validate({ params: attemptIdSchema }), async (_req, res) => {
  const { params } = validated<unknown, { attemptId: string }>(res);
  res.json(await getExamSession(currentUser(res).id, params.attemptId));
});

router.patch(
  "/:attemptId/answer",
  validate({ params: attemptIdSchema, body: saveAnswerSchema }),
  async (_req, res) => {
    const { params, body } = validated<SaveAnswerInput, { attemptId: string }>(res);
    res.json(await saveAnswer(currentUser(res).id, params.attemptId, body));
  },
);

router.post("/:attemptId/begin", validate({ params: attemptIdSchema }), async (_req, res) => {
  const { params } = validated<unknown, { attemptId: string }>(res);
  res.json(await beginExam(currentUser(res).id, params.attemptId));
});

router.post("/:attemptId/abandon", validate({ params: attemptIdSchema }), async (_req, res) => {
  const { params } = validated<unknown, { attemptId: string }>(res);
  res.json(await abandonExam(currentUser(res).id, params.attemptId));
});

router.post("/:attemptId/submit", validate({ params: attemptIdSchema }), async (_req, res) => {
  const { params } = validated<unknown, { attemptId: string }>(res);
  const attempt = await submitExam(currentUser(res).id, params.attemptId);
  res.json({ attempt, redirect: `/results/${attempt.id}` });
});

router.get("/:attemptId/result", validate({ params: attemptIdSchema }), async (_req, res) => {
  const { params } = validated<unknown, { attemptId: string }>(res);
  const me = currentUser(res);
  // Basic results for the Free plan; the full breakdown and answer review are Pro.
  const plan = await getPlanState(me.id);
  const includeReview = me.role === "ADMIN" || plan.isActivePro;
  res.json(await getResult(me.id, params.attemptId, { includeReview }));
});

export default router;
