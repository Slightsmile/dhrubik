import type { AuthUser } from "../lib/auth";
import type { PlanState } from "../services/subscription";

declare global {
  namespace Express {
    interface Locals {
      /** Set by requireAuth. */
      user?: AuthUser;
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
