import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { getEnv } from "../config/env";

/**
 * Structured one-line request log + `x-request-id` (reused from the caller
 * when supplied, otherwise generated). Bodies, cookies and headers are never
 * logged. Silent in the test environment; the header is still set.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const id = req.get("x-request-id") || randomUUID();
  res.locals.requestId = id;
  res.setHeader("x-request-id", id);

  if (getEnv().NODE_ENV === "test") {
    next();
    return;
  }

  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Math.round((Number(process.hrtime.bigint() - started) / 1e6) * 10) / 10;
    const line = JSON.stringify({
      level: res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
      msg: "request",
      id,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs,
    });
    if (res.statusCode >= 500) console.error(line);
    else console.log(line);
  });
  next();
}
