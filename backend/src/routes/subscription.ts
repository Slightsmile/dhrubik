import { randomBytes } from "node:crypto";
import { Router } from "express";
import { PaymentMethod, type Subscription } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { checkoutSchema } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { enqueueEmail, enqueuePush } from "../services/outbox";
import { countTodayAttempts, getPlanState, startOfDayInDhaka, subscriptionExpiry } from "../services/subscription";

const router = Router();

function publicSubscription(sub: Subscription) {
  return {
    id: sub.id,
    plan: sub.plan,
    status: sub.status,
    startDate: sub.startDate,
    expiryDate: sub.expiryDate,
    paymentRef: sub.paymentRef,
    paymentMethod: sub.paymentMethod,
  };
}

function newPaymentRef(): string {
  return `PM-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

/** Current plan, per-mode daily limits and how many have been used today. */
router.get("/status", requireAuth, async (_req, res) => {
  const userId = currentUser(res).id;
  const [plan, configs, usedToday] = await Promise.all([
    getPlanState(userId),
    prisma.examConfig.findMany(),
    countTodayAttempts(userId),
  ]);
  res.json({
    plan: plan.plan,
    isActivePro: plan.isActivePro,
    subscription: plan.subscription && publicSubscription(plan.subscription),
    limits: {
      isActivePro: plan.isActivePro,
      freeDailyLimit: Object.fromEntries(configs.map((c) => [c.mode, c.freeDailyLimit])),
      freeAccess: Object.fromEntries(configs.map((c) => [c.mode, c.freeAccess])),
      usedToday,
      resetsAt: new Date(startOfDayInDhaka().getTime() + 24 * 60 * 60 * 1000),
    },
  });
});

/**
 * Activates Pro for 30 days and records a unique paymentRef. During the launch
 * period no payment is taken, so the call activates immediately; when the
 * gateway is connected this handler becomes the confirmation webhook.
 * An active subscription is extended from its current expiry date.
 */
router.post("/checkout", requireAuth, validate({ body: checkoutSchema }), async (_req, res) => {
  const userId = currentUser(res).id;
  const { body } = validated<{ paymentMethod: PaymentMethod }>(res);
  const now = new Date();

  const existing = await prisma.subscription.findUnique({ where: { userId } });
  const extendFrom =
    existing && existing.expiryDate.getTime() > now.getTime() ? existing.expiryDate : now;

  const data = {
    plan: "PRO" as const,
    status: "ACTIVE" as const,
    startDate: existing?.startDate ?? now,
    expiryDate: subscriptionExpiry(extendFrom),
    paymentMethod: body.paymentMethod,
    paymentRef: newPaymentRef(),
  };
  const subscription = await prisma.subscription.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  });

  // Tell the user (email receipt + push confirmation if their devices allow).
  // Both go through the durable outbox, so a delivery failure is retried and
  // never decides whether checkout succeeded.
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  if (me) {
    await enqueueEmail({
      userId,
      kind: "payment-receipt",
      to: me.email,
      subject: "Dhrubik Pro — payment receipt",
      text: [
        `Hi ${me.name},`,
        "",
        `We received your payment of ৳199 for Dhrubik Pro.`,
        `Reference: ${subscription.paymentRef}`,
        `Your Pro plan is active until ${subscription.expiryDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`,
        "",
        "Thank you for practising with Dhrubik!",
      ].join("\n"),
      dedupeKey: `receipt:${userId}:${subscription.paymentRef}`,
    }).catch((err: unknown) => console.warn("[email] receipt enqueue failed:", (err as Error).message));
    void enqueuePush({
      userId,
      kind: "pro-confirmation",
      payload: {
        title: "Dhrubik Pro is active",
        body: `Unlimited exams, the Mistake Vault and the study coach until ${subscription.expiryDate.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`,
        url: "/dashboard",
        tag: "dhrubik-pro",
      },
      dedupeKey: `pro-push:${userId}:${subscription.paymentRef}`,
    }).catch((err: unknown) => console.warn("[push] pro confirmation enqueue failed:", (err as Error).message));
  }

  res.status(201).json({
    message: "Pro is active.",
    subscription: publicSubscription(subscription),
  });
});

export default router;
