import type { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { COOKIE_NAME, extractToken, verifyToken, type SessionUser } from "../lib/auth";
import { prisma } from "../lib/prisma";
import { getPlanState } from "../services/subscription";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  targetBcsBatch: true,
  examDate: true,
  tokenVersion: true,
} as const;

/** The authenticated user; call only in routes mounted after requireAuth. */
export function currentUser(res: Response): SessionUser {
  const user = res.locals.user;
  if (!user) throw new Error("currentUser() used without requireAuth middleware");
  return user;
}

/**
 * Requires a valid JWT from the HttpOnly cookie or `Authorization: Bearer …`.
 * The user is loaded fresh on every request, so role changes apply immediately.
 * A token signed with an older `tokenVersion` (password change/reset) is
 * rejected, which invalidates every other session of that user.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req.headers.authorization, req.cookies?.[COOKIE_NAME]);
  if (!token) {
    next(new ApiError(401, "Authentication required", undefined, "UNAUTHENTICATED"));
    return;
  }

  let payload: { userId: string; tv: number };
  try {
    payload = verifyToken(token);
  } catch {
    next(new ApiError(401, "Invalid or expired session", undefined, "UNAUTHENTICATED"));
    return;
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: USER_SELECT });
    if (!user) {
      next(new ApiError(401, "Your session is no longer valid", undefined, "UNAUTHENTICATED"));
      return;
    }
    if (user.tokenVersion !== payload.tv) {
      next(new ApiError(401, "Your session is no longer valid", undefined, "UNAUTHENTICATED"));
      return;
    }
    res.locals.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Must run after requireAuth. */
export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.user?.role !== Role.ADMIN) {
    next(new ApiError(403, "Admin access required", undefined, "FORBIDDEN"));
    return;
  }
  next();
}

/**
 * Pro-only features (Mistake Vault, AI). Must run after requireAuth.
 * Admins pass too, so they can preview everything from the admin dashboard.
 */
export async function requirePro(_req: Request, res: Response, next: NextFunction) {
  try {
    if (res.locals.user?.role === Role.ADMIN) {
      next();
      return;
    }
    const plan = await getPlanState(currentUser(res).id);
    if (!plan.isActivePro) {
      next(new ApiError(403, "This feature needs a Pro subscription", undefined, "PRO_REQUIRED"));
      return;
    }
    res.locals.plan = plan;
    next();
  } catch (err) {
    next(err);
  }
}
