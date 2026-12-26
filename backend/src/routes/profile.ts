import { Router } from "express";
import { prisma } from "../lib/prisma";
import { toAuthUser } from "../lib/auth";
import { profileUpdateSchema, type ProfileUpdateInput } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";

const router = Router();

router.put("/", requireAuth, validate({ body: profileUpdateSchema }), async (_req, res) => {
  const { body } = validated<ProfileUpdateInput>(res);
  const user = await prisma.user.update({
    where: { id: currentUser(res).id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.targetBcsBatch !== undefined && { targetBcsBatch: body.targetBcsBatch }),
    },
  });
  res.json({ user: toAuthUser(user) });
});

export default router;
