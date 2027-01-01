import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { getEnv } from "./config/env";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { originCheck } from "./middleware/csrf";
import { requestLogger } from "./middleware/requestLogger";
import { aiLimiter, apiLimiter, authLimiter } from "./middleware/rateLimit";
import adminRoutes from "./routes/admin";
import aiRoutes from "./routes/ai";
import authRoutes from "./routes/auth";
import examRoutes from "./routes/exams";
import mistakeVaultRoutes from "./routes/mistakeVault";
import notificationRoutes from "./routes/notifications";
import profileRoutes from "./routes/profile";
import questionRoutes from "./routes/questions";
import statsRoutes from "./routes/stats";
import subscriptionRoutes from "./routes/subscription";

export function createApp() {
  const env = getEnv();
  const app = express();

  app.disable("x-powered-by");
  // Trust the first hop (Vercel rewrite / Render proxy) for client IPs.
  app.set("trust proxy", 1);
  app.use(requestLogger);

  app.use(helmet());
  // An array (not a bare string) makes `cors` enforce the allow-list; a
  // disallowed origin gets no usable Access-Control-Allow-Origin header.
  const allowedOrigins = env.FRONTEND_URL.split(",").map((o) => o.trim()).filter(Boolean);
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  // Reject cross-site state-changing requests that carry a foreign Origin/Referer.
  app.use("/api", originCheck);

  app.use("/api/auth", authLimiter);
  app.use("/api/ai", aiLimiter);
  app.use("/api", apiLimiter);

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", time: new Date().toISOString(), aiEnabled: env.GEMINI_API_KEY.trim().length > 0 });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/profile", profileRoutes);
  app.use("/api/subscription", subscriptionRoutes);
  app.use("/api/questions", questionRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/exams", examRoutes);
  app.use("/api/mistake-vault", mistakeVaultRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
