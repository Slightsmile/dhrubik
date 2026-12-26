import { Router } from "express";
import { endpointQuerySchema, pushSubscribeSchema } from "../lib/schemas";
import { currentUser, requireAuth } from "../middleware/auth";
import { validate, validated } from "../middleware/validate";
import { deliverToUser, notificationStatus, removeSubscription, saveSubscription } from "../services/notifications";

const router = Router();

// Device registration is tied to a user, so every route needs a session.
router.use(requireAuth);

/** Whether push is configured, the public key, and how many devices are registered. */
router.get("/status", async (_req, res) => {
  res.json(await notificationStatus(currentUser(res).id));
});

/** Register the device the request came from. */
router.post("/subscribe", validate({ body: pushSubscribeSchema }), async (_req, res) => {
  const { body } = validated<{ endpoint: string; keys: { p256dh: string; auth: string } }>(res);
  await saveSubscription(currentUser(res).id, body);
  res.status(201).json({ subscribed: true });
});

/** Forget one device. */
router.delete("/subscription", validate({ query: endpointQuerySchema }), async (_req, res) => {
  const { query } = validated<unknown, Record<string, string>, { endpoint: string }>(res);
  const removed = await removeSubscription(currentUser(res).id, query.endpoint);
  res.json({ subscribed: false, removed });
});

/** Sends a notification to the caller's devices, to confirm the setup works. */
router.post("/test", async (_req, res) => {
  const userId = currentUser(res).id;
  await deliverToUser(userId, {
    title: "Dhrubik notifications are working",
    body: "You'll get a message here when something needs your attention.",
    url: "/dashboard",
    tag: "dhrubik-test",
  });
  res.json({ message: "Test notification sent." });
});

export default router;
