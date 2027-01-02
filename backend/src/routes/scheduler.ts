import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import { getEnv } from "../config/env";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { processDueNotifications } from "../services/outbox";
import { sendExamDayReminders } from "../services/reminders";

const router = Router();

async function runScheduler(req: Request, res: Response) {
  const now = new Date();
  const [{ enqueued, skipped }, deliveries] = await Promise.all([
    sendExamDayReminders(now),
    processDueNotifications(now),
  ]);
  res.json({ ok: true, now: now.toISOString(), reminders: { enqueued, skipped }, deliveries });
}

/**
 * Valid cron secret header → run the job immediately and send the response.
 * Anything else falls through to requireAuth + requireAdmin, so admins can
 * also trigger it from their own session.
 */
function cronBypass(req: Request, res: Response, next: NextFunction) {
  const secret = getEnv().CRON_SECRET.trim();
  const header = req.headers.authorization?.replace(/^Bearer\s+/i, "") ?? req.headers["x-cron-secret"];
  if (secret && typeof header === "string" && header === secret) {
    void runScheduler(req, res).catch((err: unknown) => next(err));
    return;
  }
  next();
}

router.post("/run", cronBypass, requireAuth, requireAdmin, async (req, res) => {
  await runScheduler(req, res);
});

export default router;
