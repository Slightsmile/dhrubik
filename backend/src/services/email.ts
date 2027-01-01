import { getEnv } from "../config/env";

export interface EmailResult {
  delivered: boolean;
}

/**
 * Sends the password-reset email through Resend when RESEND_API_KEY is
 * configured. When it is not (or the provider fails), returns
 * `{ delivered: false }` and the caller logs the link server-side — the raw
 * token is never placed in an API response in production.
 */
export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<EmailResult> {
  const env = getEnv();
  if (!env.RESEND_API_KEY.trim()) return { delivered: false };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [to],
        subject: "Reset your Dhrubik password",
        text: [
          "We received a request to reset your Dhrubik password.",
          "",
          "Open this link within 30 minutes to choose a new password:",
          resetUrl,
          "",
          "If you did not ask for this, you can ignore this email — your password stays unchanged.",
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn(`[email] Resend rejected the password-reset email (${res.status})`);
      return { delivered: false };
    }
    return { delivered: true };
  } catch (err) {
    console.warn("[email] Could not reach the email provider:", err instanceof Error ? err.message : err);
    return { delivered: false };
  }
}
