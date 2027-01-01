import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role, type User } from "@prisma/client";
import { getEnv } from "../config/env";

export const COOKIE_NAME = "dhrubik_token";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  targetBcsBatch: string | null;
  examDate: Date | null;
}

/** Authenticated user plus the internal session version (never serialised). */
export interface SessionUser extends AuthUser {
  tokenVersion: number;
}

export interface TokenPayload {
  userId: string;
  role: Role;
  /** Session version the token was signed with; must match the user's current value. */
  tv: number;
}

/** "7d" | "12h" | "30m" | "60s" → milliseconds. */
export function parseDuration(value: string): number {
  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(value.trim());
  if (!match) throw new Error(`Invalid JWT_EXPIRES_IN value "${value}" (use e.g. 7d, 12h, 30m)`);
  const units: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(match[1]) * units[match[2].toLowerCase()];
}

export function toAuthUser(user: Pick<User, "id" | "name" | "email" | "role" | "targetBcsBatch" | "examDate">): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    targetBcsBatch: user.targetBcsBatch,
    examDate: user.examDate,
  };
}

/** Signs a JWT bound to the user's current `tokenVersion`. */
export function signToken(user: Pick<SessionUser, "id" | "role" | "tokenVersion">): string {
  const env = getEnv();
  return jwt.sign({ userId: user.id, role: user.role, tv: user.tokenVersion } satisfies TokenPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): TokenPayload {
  const payload = jwt.verify(token, getEnv().JWT_SECRET);
  if (typeof payload === "string" || typeof payload.userId !== "string" || typeof payload.tv !== "number") {
    throw new Error("Malformed token payload");
  }
  return { userId: payload.userId, role: payload.role, tv: payload.tv };
}

/**
 * True for scripts/tests that authenticate with a Bearer token instead of the
 * browser cookie. Browser clients never send this, so the browser only ever
 * receives the token in the HttpOnly cookie, never in the JSON body.
 */
export function isApiClient(req: Request): boolean {
  return req.get("x-client") === "api" || req.query.client === "api";
}

/** HttpOnly, SameSite=Lax cookie (Secure in production) + Bearer header support. */
export function setAuthCookie(res: Response, token: string): void {
  const env = getEnv();
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    maxAge: parseDuration(env.JWT_EXPIRES_IN),
    path: "/",
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "lax", path: "/" });
}

export function extractToken(header: string | undefined, cookie: string | undefined): string | null {
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  return cookie ?? null;
}
