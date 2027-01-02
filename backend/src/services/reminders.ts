/**
 * Scheduled reminders and transactional sends. `sendExamDayReminders` finds
 * users whose `examDate` is 7 / 3 / 1 day away and enqueues an email for each,
 * deduped by user+kind+date so the job is safe to run repeatedly.
 */
import { NotificationChannel, NotificationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { enqueueEmail } from "./outbox";

const TIMING_DAYS = [7, 3, 1] as const;

/** The email address the reminder will go to. */
function niceDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function sendExamDayReminders(now: Date = new Date()): Promise<{ enqueued: number; skipped: number }> {
  const users = await prisma.user.findMany({
    where: { examDate: { not: null } },
    select: { id: true, name: true, email: true, examDate: true },
  });

  let enqueued = 0;
  let skipped = 0;

  for (const user of users) {
    if (!user.examDate) continue;
    const msLeft = new Date(user.examDate).getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));

    if (!TIMING_DAYS.includes(daysLeft as (typeof TIMING_DAYS)[number])) {
      skipped++;
      continue;
    }

    const dedupeKey = `exam-reminder:${user.id}:${niceDate(new Date(user.examDate))}:${daysLeft}`;
    const existing = await prisma.notificationOutbox.findUnique({ where: { dedupeKey } });
    if (existing) {
      skipped++;
      continue;
    }

    await enqueueEmail({
      userId: user.id,
      kind: "exam-reminder",
      to: user.email,
      subject: `BCS Preliminary is ${daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`} — are you ready, ${user.name}?`,
      text: [
        `Hi ${user.name},`,
        "",
        `Your BCS Preliminary exam is ${daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`} (${niceDate(new Date(user.examDate))}).`,
        "",
        "Here is your last-minute plan:",
        "  • Take one Full Mock under timed exam conditions.",
        "  • Review every miss in the Mistake Vault.",
        "  • Re-read your Study Coach plan for your weakest topics.",
        "",
        "Good luck — you have got this!",
        "— Dhrubik",
      ].join("\n"),
      dedupeKey,
    });
    enqueued++;
  }

  return { enqueued, skipped };
}
