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
  GEMINI_MODEL: z.string().default("gemini-flash-latest"),
  // Optional: Resend API key for password-reset emails. Empty = link is logged server-side.
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default("Dhrubik <onboarding@resend.dev>"),
  // Optional: web push. Generate a pair with `npx web-push generate-vapid-keys`.
  // With either key empty the notification feature is reported as off.
  VAPID_PUBLIC_KEY: z.string().default(""),
  VAPID_PRIVATE_KEY: z.string().default(""),
  // How the push service can reach this server if something goes wrong.
  VAPID_SUBJECT: z.string().default("mailto:admin@example.com"),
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
