import { Router } from "express";
import { vaultRetrySchema, vaultStatusSchema } from "../lib/schemas";
import { currentUser, requireAuth, requirePro } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { listVault, startVaultRetry } from "../services/vault";

const router = Router();

// The Mistake Vault is a Pro feature.
router.use(requireAuth, requirePro);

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
