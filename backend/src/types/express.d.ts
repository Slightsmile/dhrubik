import type { SessionUser } from "../lib/auth";
import type { PlanState } from "../services/subscription";

declare global {
  namespace Express {
    interface Locals {
      /** Set by requireAuth. */
      user?: SessionUser;
      /** Set by requirePro. */
      plan?: PlanState;
      /** Set by the validate() middleware. */
      validated?: Validated;
    }
  }
}

export interface Validated {
  body: unknown;
  params: Record<string, string>;
  query: unknown;
}
