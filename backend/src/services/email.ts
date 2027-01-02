/**
 * Email delivery through Resend. RESEND_API_KEY_empty → not configured, so the
 * caller falls back to logging server-side (password reset) or skipping the
 * message entirely (receipts/reminders). The raw reset token is never returned
 * in an API response in production.
 */
import { getEnv } from "../config/env";

export interface EmailResult {
  delivered: boolean;
}

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;

/** Timeline and provider-agnostic payload for the three transactional emails. */
export interface MailInput {
  to: string;
  subject: string;
  text: string;
}

/** Generic dispatch used by the notification outbox. */
export async function sendRawEmail(to: string, input: { subject: string; text: string }): Promise<EmailResult> {
  return deliver({ to, subject: input.subject, text: input.text }, "outbox");
}

async function deliver(input: MailInput, label: string): Promise<EmailResult> {
  const env = getEnv();
  if (!env.RESEND_API_KEY.trim()) return { delivered: false };
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [input.to], subject: input.subject, text: input.text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[email] Resend rejected the ${label} email (${res.status})`);
      return { delivered: false };
    }
    return { delivered: true };
  } catch (err) {
    console.warn("[email] Could not reach the email provider:", err instanceof Error ? err.message : err);
    return { delivered: false };
  }
}

/** Password reset — the one email that must still work without a provider. */
export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<EmailResult> {
  return deliver(
    {
      to,
      subject: "Reset your Dhrubik password",
      text: [
        "We received a request to reset your Dhrubik password.",
        "",
        "Open this link within 30 minutes to choose a new password:",
        resetUrl,
        "",
        "If you did not ask for this, you can ignore this email — your password stays unchanged.",
      ].join("\n"),
    },
    "password-reset",
  );
}

/** Payment receipt, sent after a successful Pro checkout. */
export async function sendReceiptEmail(to: string, input: { name: string; amountBdt: number; paymentRef: string; expiryDate: string }): Promise<EmailResult> {
  return deliver(
    {
      to,
      subject: "Dhrubik Pro — payment receipt",
      text: [
        `Hi ${input.name},`,
        "",
        `We received your payment of ৳${input.amountBdt} for Dhrubik Pro.`,
        `Reference: ${input.paymentRef}`,
        `Your Pro plan is active until ${input.expiryDate}.`,
        "",
        "Thank you for practising with Dhrubik!",
      ].join("\n"),
    },
    "receipt",
  );
}

/** Exam-day reminder, sent 7 / 3 / 1 day before the student's exam. */
export async function sendExamReminderEmail(to: string, input: { name: string; examDate: string; daysLeft: number }): Promise<EmailResult> {
  const days = input.daysLeft === 0 ? "today" : `in ${input.daysLeft} day${input.daysLeft === 1 ? "" : "s"}`;
  return deliver(
    {
      to,
      subject: `BCS Preliminary is ${days} — are you ready, ${input.name}?`,
      text: [
        `Hi ${input.name},`,
        "",
        `Your BCS Preliminary exam is ${days} (${input.examDate}).`,
        "",
        "Here is your last-minute plan:",
        "  • Take one Full Mock under timed exam conditions.",
        "  • Review every miss in the Mistake Vault.",
        "  • Re-read your Study Coach plan for your weakest topics.",
        "",
        "Good luck — you have got this!",
        "— Dhrubik team",
      ].join("\n"),
    },
    "exam-reminder",
  );
}
