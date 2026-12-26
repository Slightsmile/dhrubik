import type { NextFunction, Request, Response } from "express";
import { z, type ZodType } from "zod";
import { formatIssues, ApiError } from "../lib/errors";

type Schemas = {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
};

export interface Validated {
  body: unknown;
  params: Record<string, string>;
  query: unknown;
}

declare global {
  namespace Express {
    interface Locals {
      validated?: Validated;
    }
  }
}

/**
 * Zod validation middleware. Parsed (and coerced) values are stored on
 * `res.locals.validated`; read them in a handler with `validated<T>(res)`.
 */
export function validate(schemas: Schemas) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const out: Validated = {
        body: req.body,
        params: req.params as Record<string, string>,
        query: req.query,
      };
      if (schemas.body) out.body = schemas.body.parse(req.body ?? {});
      if (schemas.params) out.params = schemas.params.parse(req.params) as Record<string, string>;
      if (schemas.query) out.query = schemas.query.parse(req.query);
      res.locals.validated = out;
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        next(new ApiError(400, "Validation failed", formatIssues(err)));
        return;
      }
      next(err);
    }
  };
}

export function validated<Body = unknown, Params extends Record<string, string> = Record<string, string>, Query = unknown>(
  res: Response,
): { body: Body; params: Params; query: Query } {
  return res.locals.validated as { body: Body; params: Params; query: Query };
}
