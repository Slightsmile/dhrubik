import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/errors";
import { getEnv } from "../config/env";

export interface PushPayload {
  title: string;
  body: string;
  /** Page to open when the notification is tapped. */
  url?: string;
  /** Notifications sharing a tag replace each other instead of stacking up. */
  tag?: string;
}

export interface SubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** True when the server holds a VAPID key pair and can send pushes. */
export function notificationsEnabled(): boolean {
  const env = getEnv();
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

function configure() {
  if (!notificationsEnabled()) {
    throw new ApiError(503, "Push notifications are not configured on the server.", undefined, "NOTIFICATIONS_DISABLED");
  }
  const env = getEnv();
  setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

/** What the client needs to decide what to show on this device. */
export async function notificationStatus(userId: string) {
  // `subscribed` is resolved by the client from the device's own endpoint;
  // here we only report whether this user has any registered device.
  const count = await prisma.pushSubscription.count({ where: { userId } });
  return {
    enabled: notificationsEnabled(),
    vapidPublicKey: notificationsEnabled() ? getEnv().VAPID_PUBLIC_KEY : null,
    devices: count,
  };
}

/** Register (or refresh) a device for a user. One row per push endpoint. */
export async function saveSubscription(userId: string, input: SubscriptionInput): Promise<void> {
  configure();
  await prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: { userId, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth },
    update: { userId, p256dh: input.keys.p256dh, auth: input.keys.auth },
  });
}

/** Remove one device. Only the owner's row is ever deleted. */
export async function removeSubscription(userId: string, endpoint: string): Promise<boolean> {
  const { count } = await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  return count > 0;
}

/**
 * Send a push to every device of one user. Endpoints the push service reports
 * as gone (404 / 410) are deleted; other failures are logged and kept, since
 * they are usually transient.
 */
export async function sendToUser(userId: string, payload: PushPayload): Promise<{ sent: number; failed: number }> {
  configure();
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  let sent = 0;
  let failed = 0;

  for (const sub of subs) {
    try {
      await sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 24, urgency: "normal" },
      );
      sent++;
    } catch (err) {
      failed++;
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => undefined);
      } else {
        console.warn(`[push] delivery failed (${status ?? "network"}): ${(err as Error).message}`);
      }
    }
  }
  return { sent, failed };
}

/** Send to one user and fail the request when nothing got through. */
export async function deliverToUser(userId: string, payload: PushPayload): Promise<void> {
  const count = await prisma.pushSubscription.count({ where: { userId } });
  if (count === 0) throw new ApiError(400, "This device has not allowed notifications yet.", undefined, "NO_SUBSCRIPTION");

  const result = await sendToUser(userId, payload);
  if (result.sent === 0) {
    throw new ApiError(502, "The push service did not accept the notification. Try again in a moment.", undefined, "PUSH_FAILED");
  }
}
