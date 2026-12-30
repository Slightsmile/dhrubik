"use client";

import { useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ArrowRight, TrendingUp } from "lucide-react";
import { api, formatDate, MODE_LABEL } from "@/lib/api";
import type { AttemptSummary } from "@/lib/types";
import { Badge, Card, ErrorState, PageLoader, buttonClasses } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";

const ScoreTrendChart = dynamic(() => import("@/components/charts").then((m) => m.ScoreTrendChart), {
  ssr: false,
  loading: () => <div className="h-56 animate-pulse rounded-field bg-paper" />,
});

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** One point per day: repeated attempts on the same date are averaged so the x-axis has no duplicate labels. */
function dailyTrend(attempts: AttemptSummary[]) {
  const days = new Map<string, { label: string; sum: number; count: number }>();
  for (const a of [...attempts].reverse()) {
    const date = new Date(a.submittedAt ?? a.startedAt);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    const entry = days.get(key) ?? { label: shortDate(date.toISOString()), sum: 0, count: 0 };
    entry.sum += a.percentage;
    entry.count += 1;
    days.set(key, entry);
  }
  return [...days.values()].slice(-12).map((d) => ({ label: d.label, percentage: Math.round((d.sum / d.count) * 10) / 10 }));
}

export default function ResultsPage() {
  const router = useRouter();
  const source = useCallback(() => api.get<{ attempts: AttemptSummary[] }>("/exams"), []);
  const { data, error, loading, reload } = useFetch(source);
  const attempts = data?.attempts ?? [];
  const submitted = attempts.filter((a) => a.status === "SUBMITTED");
  const trendPoints = dailyTrend(submitted);
  const best = submitted.length > 0 ? Math.max(...submitted.map((a) => a.percentage)) : 0;
  const average = submitted.length > 0 ? submitted.reduce((n, a) => n + a.percentage, 0) / submitted.length : 0;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Results</h1>
        <p className="mt-1 text-ink-soft">Your recent attempts, newest first.</p>
      </header>

      {loading && <PageLoader label="Loading your results…" />}
      {error && <ErrorState message={error.message} onRetry={() => void reload()} />}

      {!loading && !error && attempts.length === 0 && (
        <Card className="p-8 text-center">
          <p className="text-ink-soft">No exams yet.</p>
          <Link href="/dashboard" className={`${buttonClasses("primary", "md")} mt-4`}>
            Start a mock <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Card>
      )}

      {!loading && !error && submitted.length > 0 && (
        <>
          <section className="grid gap-3 sm:grid-cols-3" aria-label="Score summary">
            <Card className="p-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Attempts</p>
              <p className="tnum mt-1 text-3xl font-bold tracking-tight">{submitted.length}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Best score</p>
              <p className="tnum mt-1 text-3xl font-bold tracking-tight text-brand">{best.toFixed(1)}%</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Average</p>
              <p className="tnum mt-1 text-3xl font-bold tracking-tight">{average.toFixed(1)}%</p>
            </Card>
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <TrendingUp className="size-5 text-brand-deep" aria-hidden /> Score over time
            </h2>
            <Card className="mt-3 p-4 md:p-6">
              {trendPoints.length >= 2 ? (
                <ScoreTrendChart points={trendPoints} />
              ) : (
                <p className="py-6 text-center text-sm text-muted">Take one more mock to see your trend over time.</p>
              )}
            </Card>
          </section>
        </>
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
                  className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-paper"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{MODE_LABEL[a.mode]}</p>
                    <p className="text-sm text-muted">{formatDate(a.startedAt)}</p>
                  </div>
                  {done ? (
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="tnum text-lg font-bold">{a.percentage.toFixed(1)}%</span>
                      <Badge tone={a.passed ? "brand" : "cherry"}>{a.passed ? "Pass" : "Fail"}</Badge>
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
