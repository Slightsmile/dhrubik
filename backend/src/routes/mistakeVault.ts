import { Router } from "express";
import { vaultRetrySchema, vaultStatusSchema } from "../lib/schemas";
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

/** Active and mastered mistakes with wrongCount. Optional ?status= filter. */
router.get("/", validate({ query: vaultStatusSchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { status?: "ACTIVE" | "MASTERED" }>(res);
  res.json(await listVault(currentUser(res).id, query.status));
});

/** Starts a focused practice quiz from the user's active mistakes. */
router.post("/retry", validate({ body: vaultRetrySchema }), async (_req, res) => {
  const { body } = validated<{ count: number }>(res);
  const attempt = await startVaultRetry(currentUser(res).id, body.count);
  res.status(201).json({ attempt, redirect: `/exam/${attempt.id}` });
});

export default router;
