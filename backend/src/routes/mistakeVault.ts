import { Router } from "express";
import { vaultListQuerySchema, vaultRetrySchema } from "../lib/schemas";
import { currentUser, requireAuth, requirePro } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { getVaultPreview, listVault, startVaultRetry } from "../services/vault";

const router = Router();

router.use(requireAuth);

/** Free users can see how many mistakes are waiting behind the paywall. */
router.get("/preview", async (_req, res) => {
  res.json(await getVaultPreview(currentUser(res).id));
});

// The Mistake Vault itself is a Pro feature.
router.use(requirePro);

/** Active and mastered mistakes with wrongCount. Optional ?status= filter and ?page=&pageSize= pagination. */
router.get("/", validate({ query: vaultListQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { status?: "ACTIVE" | "MASTERED"; page?: number; pageSize?: number }>(res);
  const pagination = query.page !== undefined || query.pageSize !== undefined ? { page: query.page ?? 1, pageSize: query.pageSize ?? 20 } : undefined;
  res.json(await listVault(currentUser(res).id, query.status, pagination));
});

/** Starts a focused practice quiz from the user's active mistakes. */
router.post("/retry", validate({ body: vaultRetrySchema }), async (_req, res) => {
  const { body } = validated<{ count: number }>(res);
  const attempt = await startVaultRetry(currentUser(res).id, body.count);
  res.status(201).json({ attempt, redirect: `/exam/${attempt.id}` });
});

export default router;
