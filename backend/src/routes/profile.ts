import { Router } from "express";
import bcrypt from "bcrypt";
import { ApiError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { isApiClient, setAuthCookie, signToken, toAuthUser } from "../lib/auth";
import {
  changePasswordSchema,
  deleteAccountSchema,
  profileUpdateSchema,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type ProfileUpdateInput,
} from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";

const router = Router();
const BCRYPT_COST = 10;

router.put("/", requireAuth, validate({ body: profileUpdateSchema }), async (_req, res) => {
  const { body } = validated<ProfileUpdateInput>(res);
  const user = await prisma.user.update({
    where: { id: currentUser(res).id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.targetBcsBatch !== undefined && { targetBcsBatch: body.targetBcsBatch }),
      ...(body.examDate !== undefined && { examDate: body.examDate }),
    },
  });
  res.json({ user: toAuthUser(user) });
});

/** Change the password after confirming the current one. */
router.put("/password", requireAuth, validate({ body: changePasswordSchema }), async (req, res) => {
  const { body } = validated<ChangePasswordInput>(res);
  const me = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(res).id } });
  if (!(await bcrypt.compare(body.currentPassword, me.passwordHash))) {
    throw new ApiError(401, "Current password is incorrect", undefined, "INVALID_CREDENTIALS");
  }
  // Bumping tokenVersion logs out every other session; this device gets a fresh
  // token (and cookie) so the person who changed the password stays signed in.
  const updated = await prisma.user.update({
    where: { id: me.id },
    data: { passwordHash: await bcrypt.hash(body.newPassword, BCRYPT_COST), tokenVersion: { increment: 1 } },
  });
  const token = signToken(updated);
  setAuthCookie(res, token);
  res.json({ ok: true, ...(isApiClient(req) && { token }) });
});

/** Permanently delete the account (and all attempts, vault items, pushes). */
router.delete("/", requireAuth, validate({ body: deleteAccountSchema }), async (_req, res) => {
  const { body } = validated<DeleteAccountInput>(res);
  const me = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(res).id } });
  if (!(await bcrypt.compare(body.password, me.passwordHash))) {
    throw new ApiError(401, "Password is incorrect", undefined, "INVALID_CREDENTIALS");
  }
  if (me.role === "ADMIN") {
    throw new ApiError(400, "Admin accounts cannot be deleted from the app");
  }
  await prisma.user.delete({ where: { id: me.id } });
  res.clearCookie("dhrubik_token", { httpOnly: true, sameSite: "lax", path: "/" });
  res.json({ ok: true });
});

export default router;
