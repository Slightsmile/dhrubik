/** `web-push` ships without type definitions. */
declare module "web-push" {
  interface PushSubscription {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }

  interface SendOptions {
    /** Seconds the push service keeps an undelivered message. */
    TTL?: number;
    urgency?: "very-low" | "low" | "normal" | "high";
  }

  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  /** Resolves with the message id; rejects with a `statusCode` when the push service refuses. */
  export function sendNotification(subscription: PushSubscription, payload?: string | Buffer, options?: SendOptions): Promise<string>;
}
