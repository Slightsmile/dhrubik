import { randomBytes } from "node:crypto";
import { Router } from "express";
import { PaymentMethod, type Subscription } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { checkoutSchema } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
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
      usedToday,
      resetsAt: new Date(startOfDayInDhaka().getTime() + 24 * 60 * 60 * 1000),
    },
  });
});

/**
 * Simulated bKash / SSLCommerz checkout. No real money moves: the call
 * activates PRO immediately for 30 days and records a unique paymentRef.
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

  res.status(201).json({
    message: "Payment successful (simulated). You are now on Pro.",
    subscription: publicSubscription(subscription),
  });
});

export default router;
