import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { getEnv } from "../config/env";
import { ApiError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { sendPasswordResetEmail } from "./email";

const BCRYPT_COST = 10;
const RESET_TTL_MS = 30 * 60 * 1000;

export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

function frontendOrigin(): string {
  return getEnv()
    .FRONTEND_URL.split(",")[0]
    .trim()
    .replace(/\/$/, "") || "http://localhost:3000";
}

export interface ForgotResult {
  /** Only present outside production when no email provider is configured. */
  devResetUrl?: string;
}

/**
 * Creates a single-use reset token (stored hashed) and emails the link.
 * Returns nothing for unknown emails so the endpoint never reveals whether an
 * account exists.
 */
export async function requestPasswordReset(email: string): Promise<ForgotResult> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return {};

  const token = randomBytes(32).toString("hex");
  const now = new Date();
  await prisma.$transaction([
    // Any earlier unused link stops working when a new one is requested.
    prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashResetToken(token), expiresAt: new Date(now.getTime() + RESET_TTL_MS) },
    }),
  ]);

  const resetUrl = `${frontendOrigin()}/reset-password?token=${token}`;
  const { delivered } = await sendPasswordResetEmail(user.email, resetUrl);
  if (!delivered) {
    console.info(`[auth] Password reset link for ${user.email} (no email provider configured): ${resetUrl}`);
    if (getEnv().NODE_ENV !== "production") return { devResetUrl: resetUrl };
  }
  return {};
}

/**
 * Consumes a reset token: sets the new password, bumps tokenVersion so every
 * existing session is signed out, and invalidates all other reset tokens.
 */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const now = new Date();
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(token) } });
  if (!record || record.usedAt || record.expiresAt.getTime() <= now.getTime()) {
    throw new ApiError(400, "This reset link is invalid or has expired. Request a new one.", undefined, "RESET_TOKEN_INVALID");
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
  await prisma.$transaction([
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: now } }),
    prisma.passwordResetToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: now } }),
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash, tokenVersion: { increment: 1 } } }),
  ]);
}
