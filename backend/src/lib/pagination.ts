import { z } from "zod";

/** Shared pagination primitives for list endpoints (admin + user-facing). */

export const pageSchema = z.coerce.number().int().min(1).default(1);
export const pageSizeSchema = z.coerce.number().int().min(1).max(100).default(20);

export const paginationQuerySchema = z.object({
  page: pageSchema,
  pageSize: pageSizeSchema,
});

export const paginate = (page: number, pageSize: number) => ({ skip: (page - 1) * pageSize, take: pageSize });

export const pageOf = <T>(items: T[], total: number, page: number, pageSize: number) => ({
  items,
  total,
  page,
  pageSize,
  pages: Math.max(1, Math.ceil(total / pageSize)),
});
