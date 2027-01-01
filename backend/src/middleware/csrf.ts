import type { Request } from "express";
import { ApiError } from "../lib/errors";
import { getEnv } from "../config/env";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defence for cookie-authenticated state-changing requests.
 *
 * Browsers attach an `Origin` (and usually `Referer`) header to every
 * cross-site POST/PUT/PATCH/DELETE. Requests whose origin is not the configured
 * frontend are rejected. Requests carrying a Bearer token are not cookie-based,
 * so they are exempt; and server-to-server/curl calls without Origin/Referer
 * (including the test suite) are allowed — a browser cannot omit Origin on a
 * cross-site state-changing fetch.
 */
export function originCheck(req: Request, _res: unknown, next: (err?: unknown) => void) {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  if (req.headers.authorization?.startsWith("Bearer ")) {
    next();
    return;
  }

  const allowed = getEnv()
    .FRONTEND_URL.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const origin = req.headers.origin;
  if (origin) {
    if (!allowed.includes(origin)) {
      next(new ApiError(403, "Request origin is not allowed", { origin }, "FORBIDDEN_ORIGIN"));
      return;
    }
    next();
    return;
  }

  const referer = req.headers.referer;
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowed.includes(refOrigin)) {
        next(new ApiError(403, "Request origin is not allowed", { origin: refOrigin }, "FORBIDDEN_ORIGIN"));
        return;
      }
    } catch {
      next(new ApiError(403, "Request origin is not allowed", undefined, "FORBIDDEN_ORIGIN"));
      return;
    }
  }

  next();
}
