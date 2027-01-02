"use client";

import { useCallback, useState } from "react";
import { api, formatDate } from "@/lib/api";
import type { AuditLogPage } from "@/lib/adminTypes";
import { Card, ErrorState, PageLoader } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";

/** Immutable record of who changed the question bank / exam config, and when. */
export function AuditPanel() {
  const source = useCallback(() => api.get<AuditLogPage>("/stats/audit?pageSize=50"), []);
  const { data, error, loading } = useFetch(source);
  const [filter, setFilter] = useState<string>("all");

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => undefined} />;
  if (!data) return null;

  const targets = ["question", "subject", "topic", "exam-config", "ai-settings"];
  const items = data.items.filter((e) => filter === "all" || e.target === filter);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Audit log</h2>
        <select aria-label="Filter by target" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm">
          <option value="all">All targets</option>
          {targets.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      {items.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted">No audit entries yet.</Card>
      ) : (
        <Card className="divide-y divide-line">
          {items.map((e) => (
            <div key={e.id} className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <span className="capitalize">{e.action}</span> <span className="text-muted">· {e.target}</span>
                </p>
                <p className="truncate text-muted">{e.summary}</p>
              </div>
              <div className="tnum shrink-0 text-xs text-muted sm:text-right">
                <p>{e.adminName}</p>
                <p>{formatDate(e.createdAt)}</p>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}