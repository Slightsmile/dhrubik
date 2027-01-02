/**
 * Reliable outbound notifications. Every email or push message is written to
 * `notification_outbox` first, then delivered. Failures are retried with
 * backoff by `processDueNotifications` (called by the scheduler and the admin
 * run-now endpoint) until `NOTIFICATION_MAX_ATTEMPTS`; devices reported gone by
 * the push service are pruned along the way.
 */
import { NotificationChannel, NotificationStatus, type Prisma } from "@prisma/client";
import { getEnv } from "../config/env";
import { prisma } from "../lib/prisma";
import { sendRawEmail } from "./email";
import { sendToUser } from "./notifications";

export interface OutboxEmailInput {
  userId: string;
  kind: string;
  to: string;
  subject: string;
  text: string;
  /** Optional unique key so re-running a job cannot send the same mail twice. */
  dedupeKey?: string;
  /** When the message may first be delivered (e.g. the reminder's due day). */
  nextAttemptAt?: Date;
}

export async function enqueueEmail(input: OutboxEmailInput): Promise<boolean> {
  const created = await prisma.notificationOutbox.create({
    data: {
      userId: input.userId,
      channel: NotificationChannel.EMAIL,
      kind: input.kind,
      to: input.to,
      subject: input.subject,
      text: input.text,
      dedupeKey: input.dedupeKey,
      nextAttemptAt: input.nextAttemptAt ?? new Date(),
    },
  });
  return created.id.length > 0;
}

export interface OutboxPushInput {
  userId: string;
  kind: string;
  payload: Prisma.InputJsonValue;
  dedupeKey?: string;
}

export async function enqueuePush(input: OutboxPushInput): Promise<void> {
  await prisma.notificationOutbox.create({
    data: {
      userId: input.userId,
      channel: NotificationChannel.PUSH,
      kind: input.kind,
      payload: input.payload,
      dedupeKey: input.dedupeKey,
    },
  });
}

async function deliverEmailRow(row: { id: string; to: string | null; subject: string | null; text: string | null }): Promise<boolean> {
  if (!row.to || !row.subject || !row.text) return false;
  const result = await sendRawEmail(row.to, { subject: row.subject, text: row.text });
  return result.delivered;
}

async function sendPushFromPayload(userId: string, payload: Prisma.JsonValue | null): Promise<boolean> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const p = payload as Record<string, unknown>;
  const result = await sendToUser(userId, {
    title: String(p.title ?? "Dhrubik"),
    body: String(p.body ?? ""),
    url: p.url ? String(p.url) : undefined,
    tag: p.tag ? String(p.tag) : undefined,
  });
  return result.sent > 0;
}

function backoff(now: Date, attempts: number): Date {
  // 1m → 5m → 15m → 30m → 1h …
  const minutes = Math.min(60, Math.pow(5, attempts - 1));
  return new Date(now.getTime() + minutes * 60_000);
}

/**
 * Delivers one batch of due PENDING/FAILED rows with backoff. Returns how many
 * were delivered vs permanently given up on.
 */
export async function processDueNotifications(now: Date = new Date(), limit = 50): Promise<{ sent: number; failed: number }> {
  const maxAttempts = getEnv().NOTIFICATION_MAX_ATTEMPTS;
  const rows = await prisma.notificationOutbox.findMany({
    where: {
      status: { in: [NotificationStatus.PENDING, NotificationStatus.FAILED] },
      nextAttemptAt: { lte: now },
    },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
  });

  let sent = 0;
  let failed = 0;

  for (const row of rows) {
    const attempts = row.attempts + 1;
    try {
      const ok =
        row.channel === NotificationChannel.EMAIL
          ? await deliverEmailRow(row)
          : await sendPushFromPayload(row.userId, row.payload);
      if (ok) {
        await prisma.notificationOutbox.update({
          where: { id: row.id },
          data: { status: NotificationStatus.SENT, attempts, sentAt: now, lastError: null },
        });
        sent++;
      } else {
        throw new Error(row.channel === NotificationChannel.EMAIL ? "email provider rejected" : "push refused");
      }
    } catch (err) {
      const giveUp = attempts >= maxAttempts;
      await prisma.notificationOutbox.update({
        where: { id: row.id },
        data: {
          status: giveUp ? NotificationStatus.FAILED : NotificationStatus.PENDING,
          attempts,
          lastError: err instanceof Error ? err.message : String(err),
          nextAttemptAt: backoff(now, attempts),
        },
      });
      if (giveUp) failed++;
    }
  }

  return { sent, failed };
}

export type OutboxCreateInput = Prisma.NotificationOutboxUncheckedCreateInput;
