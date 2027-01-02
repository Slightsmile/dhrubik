/**
 * Optional error reporting. When ERROR_WEBHOOK_URL is set, unhandled server
 * errors are POSTed there as JSON (Sentry's legacy `/api/<project>/store/`
 * endpoint, or any collector that accepts a JSON body). When it is empty —
 * the default — this is a no-op and the error is only logged.
 *
 * Deliberately dependency-free: one fetch, fire-and-forget, never throws.
 */
import { getEnv } from "../config/env";

export interface ErrorContext {
  message: string;
  stack?: string;
  requestId?: string;
  method?: string;
  path?: string;
  status?: number;
}

/** True when a collector is configured. */
export function errorReportingEnabled(): boolean {
  return getEnv().ERROR_WEBHOOK_URL.trim().length > 0;
}

/**
 * Forward one error. Never awaited by the caller and never throws, so a broken
 * or slow collector can never take down the API.
 */
export function reportError(context: ErrorContext): void {
  const url = getEnv().ERROR_WEBHOOK_URL.trim();
  if (!url) return;

  // Shallow, bounded payload: no request bodies, cookies or headers.
  const payload = {
    event_id: context.requestId,
    timestamp: new Date().toISOString(),
    platform: "node",
    level: "error",
    message: context.message,
    exception: context.stack ? { values: [{ type: "Error", value: context.message }] } : undefined,
    tags: { environment: getEnv().NODE_ENV },
    extra: { requestId: context.requestId, method: context.method, path: context.path, status: context.status },
  };

  void fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5_000),
  }).catch(() => {
    // Reporting must never surface its own failures.
  });
}
