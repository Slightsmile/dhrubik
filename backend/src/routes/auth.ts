import { Router } from "express";
import bcrypt from "bcrypt";
import { Prisma, type User } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { clearAuthCookie, isApiClient, setAuthCookie, signToken, toAuthUser } from "../lib/auth";
import { prisma } from "../lib/prisma";
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { getPlanState } from "../services/subscription";

const router = Router();

const BCRYPT_COST = 10;

// Public shape of a user — never includes passwordHash or tokenVersion.
function publicUser(user: User) {
  return { ...toAuthUser(user), createdAt: user.createdAt };
}

router.post("/register", validate({ body: registerSchema }), async (req, res) => {
  const { body } = validated<RegisterInput>(res);
  const passwordHash = await bcrypt.hash(body.password, BCRYPT_COST);

  try {
    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        passwordHash,
        targetBcsBatch: body.targetBcsBatch,
      },
    });
    const token = signToken(user);
    setAuthCookie(res, token);
    // Browsers authenticate with the HttpOnly cookie only; the bearer token is
    // returned just to explicit API clients (tests/scripts: X-Client: api).
    res.status(201).json({ user: publicUser(user), ...(isApiClient(req) && { token }) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new ApiError(409, "An account with this email already exists");
    }
    throw err;
  }
});

router.post("/login", validate({ body: loginSchema }), async (req, res) => {
  const { body } = validated<LoginInput>(res);
  const user = await prisma.user.findUnique({ where: { email: body.email } });

  // Same error for unknown email and wrong password: no account enumeration.
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new ApiError(401, "Invalid email or password", undefined, "INVALID_CREDENTIALS");
  }

  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({ user: publicUser(user), ...(isApiClient(req) && { token }) });
});

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (_req, res) => {
  const authUser = currentUser(res);
  const [user, plan] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: authUser.id } }),
    getPlanState(authUser.id),
  ]);
  res.json({
    user: publicUser(user),
    plan: {
      plan: plan.plan,
      isActivePro: plan.isActivePro,
      subscription: plan.subscription && {
        status: plan.subscription.status,
        startDate: plan.subscription.startDate,
        expiryDate: plan.subscription.expiryDate,
        paymentMethod: plan.subscription.paymentMethod,
      },
    },
  });
});

export default router;
