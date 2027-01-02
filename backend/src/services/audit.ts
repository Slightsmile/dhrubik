/**
 * Immutable admin audit trail. Every mutable admin action is appended here so
 * reviewers can see who changed what and when.
 */
import { prisma } from "../lib/prisma";

export interface AuditEntryInput {
  adminId: string;
  adminName: string;
  /** create | update | delete | toggle */
  action: string;
  /** question | subject | topic | exam-config | ai-settings */
  target: string;
  targetId?: string | null;
  summary: string;
}

export async function writeAuditLog(entry: AuditEntryInput): Promise<void> {
  await prisma.auditLog.create({ data: entry });
}

export async function listAuditLogs(query: { page?: number; pageSize?: number; target?: string }) {
  const where = query.target ? { target: query.target } : {};
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}