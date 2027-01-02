/**
 * Validated environment configuration. Every runtime dependency of the app is
 * declared here, so a missing or malformed variable fails fast at boot.
 */
import { existsSync } from "node:fs";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  FRONTEND_URL: z.url("FRONTEND_URL must be a valid origin").default("http://localhost:3000"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  // Optional: when empty the AI service runs in deterministic fallback mode.
  GEMINI_API_KEY: z.string().default(""),
  // REST version prefix used when calling Gemini. @google/genai 3.x defaults
  // to v1, but the "-latest" model aliases only exist on v1beta.
  GEMINI_API_VERSION: z.string().default("v1beta"),
  GEMINI_MODEL: z.string().default("gemini-flash-latest"),
  // Tried when the primary model errors, times out, or returns invalid JSON.
  // Set to an empty string to disable model fallback.
  GEMINI_FALLBACK_MODEL: z.string().default("gemini-flash-lite-latest"),
  // Actual Gemini calls allowed per user per Dhaka calendar day. Cache hits
  // and deterministic fallback responses do not consume quota. 0 blocks all
  // live AI calls while leaving the fallback coach available.
  AI_DAILY_LIMIT: z.coerce.number().int().min(0).max(10000).default(50),
  // How long a generated question explanation may be reused.
  AI_EXPLANATION_CACHE_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // Optional: Resend API key for password-reset emails. Empty = link is logged server-side.
  RESEND_API_KEY: z.string().default(""),
  // Optional: protects the scheduled notification job endpoint.
  // Empty disables the endpoint (it still requires an admin session, if any).
  CRON_SECRET: z.string().default(""),
  // How many delivery attempts a notification may receive before it is
  // marked FAILED for good.
  NOTIFICATION_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  EMAIL_FROM: z.string().default("Dhrubik <onboarding@resend.dev>"),
  // Optional: web push. Generate a pair with `npx web-push generate-vapid-keys`.
  // With either key empty the notification feature is reported as off.
  VAPID_PUBLIC_KEY: z.string().default(""),
  VAPID_PRIVATE_KEY: z.string().default(""),
  // How the push service can reach this server if something goes wrong.
  VAPID_SUBJECT: z.string().default("mailto:admin@example.com"),
  // Optional: POST target for unhandled server errors (Sentry store endpoint
  // or any JSON collector). Empty = logging only.
  ERROR_WEBHOOK_URL: z.string().default(""),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;

  // Node's built-in .env loader. Variables set by the host platform win.
  if (existsSync(".env")) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // Malformed .env lines are ignored; schema validation reports real problems.
    }
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }
  return (cached = parsed.data);
}
