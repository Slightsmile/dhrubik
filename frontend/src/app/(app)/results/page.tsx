"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, formatDate, MODE_LABEL } from "@/lib/api";
import type { AttemptSummary } from "@/lib/types";
import { Badge, Card, ErrorState, PageLoader } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";

export default function ResultsPage() {
  const router = useRouter();
  const source = useCallback(() => api.get<{ attempts: AttemptSummary[] }>("/exams"), []);
  const { data, error, loading, reload } = useFetch(source);
  const attempts = data?.attempts ?? [];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Results</h1>
        <p className="mt-1 text-ink-soft">Your recent attempts, newest first.</p>
      </header>

      {loading && <PageLoader />}
      {error && <ErrorState message={error.message} onRetry={() => void reload()} />}

      {!loading && !error && attempts.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-ink-soft">No exams yet.</p>
          <Link href="/dashboard" className="mt-3 inline-block font-semibold text-moss underline underline-offset-4">
            Start one from the dashboard
          </Link>
        </Card>
      )}

      {attempts.length > 0 && (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {attempts.map((a) => {
            const done = a.status === "SUBMITTED";
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => router.push(done ? `/results/${a.id}` : `/exam/${a.id}`)}
                  className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-paper"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{MODE_LABEL[a.mode]}</p>
                    <p className="text-sm text-muted">{formatDate(a.startedAt)}</p>
                  </div>
                  {done ? (
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="tnum text-lg font-bold">{a.percentage.toFixed(1)}%</span>
                      <Badge tone={a.passed ? "moss" : "cherry"}>{a.passed ? "Pass" : "Fail"}</Badge>
                    </div>
                  ) : (
                    <Badge tone="amber">Resume</Badge>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
