import { rateLimit } from "express-rate-limit";
import { getEnv } from "../config/env";

// Rate limiting is skipped under `vitest` so integration tests aren't throttled.
const skipInTests = () => getEnv().NODE_ENV === "test";

const message = { error: "Too many requests, please try again later." };

/** Login / register brute-force protection. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: skipInTests,
  message,
});

/** General API budget. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: skipInTests,
  message,
});

/** Gemini calls cost money and time — keep this budget tight. */
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: skipInTests,
  message,
});
