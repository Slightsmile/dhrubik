"use client";

import { useCallback } from "react";
import Link from "next/link";
import { RotateCcw, Sparkles, Target, TrendingDown, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import type { AiResult, AreaNote, WeaknessReport } from "@/lib/types";
import { Badge, Button, Card, ErrorState, PageLoader, buttonClasses } from "@/components/ui";
import { ProGate } from "@/components/ProGate";
import { useFetch } from "@/lib/useFetch";

export default function AiCoachPage() {
  return (
    <ProGate title="AI coach" blurb="Turns your exam history into a weakness report and a 7-day study plan built around the marks you are losing.">
      <CoachContent />
    </ProGate>
  );
}

function CoachContent() {
  const source = useCallback(() => api.get<AiResult<WeaknessReport>>("/ai/weakness-analysis"), []);
  const { data, error, loading, reload } = useFetch(source);

  if (loading) return <PageLoader label="Reading your exam history…" />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  const report = data.data;
  const empty = report.weaknesses.length === 0 && report.strengths.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">AI coach</h1>
          <p className="mt-1 text-ink-soft">Your weakness report and a 7-day study plan from every marked exam.</p>
        </div>
        <Button variant="secondary" onClick={() => void reload()} loading={loading}>
          <RotateCcw className="size-4" aria-hidden /> Regenerate
        </Button>
      </header>

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Badge tone={data.source === "gemini" ? "moss" : "neutral"}>
          <Sparkles className="size-3" aria-hidden /> {data.source === "gemini" ? `Gemini${data.model ? ` · ${data.model}` : ""}` : "Offline summary"}
        </Badge>
        {data.note}
      </p>

      <Card className="p-5 md:p-6">
        <div className="flex items-start gap-4">
          {!empty && (
            <div className="shrink-0 text-center">
              <p className="tnum text-4xl font-bold tracking-[-0.04em]">{report.overallAccuracy.toFixed(0)}%</p>
              <p className="text-xs text-muted">accuracy</p>
            </div>
          )}
          <p className="text-lg leading-relaxed text-ink">{report.summary}</p>
        </div>
      </Card>

      {empty ? (
        <Card className="p-6 text-center">
          <p className="text-ink-soft">Take your first exam and the coach will pinpoint what to study.</p>
          <Link href="/dashboard" className="mt-4 inline-block font-semibold text-moss underline underline-offset-4">
            Go to the dashboard
          </Link>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <AreaCard title="Weakest areas" icon={TrendingDown} tone="cherry" areas={report.weaknesses} />
          <AreaCard title="Strongest areas" icon={TrendingUp} tone="moss" areas={report.strengths} />
        </div>
      )}

      <section>
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <Target className="size-5" aria-hidden /> Your next 7 days
        </h2>
        <ol className="mt-3 flex flex-col gap-3">
          {report.studyPlan.map((d) => (
            <li key={d.day}>
              <Card className="flex gap-4 p-4 md:p-5">
                <span className="tnum flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">D{d.day}</span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold">{d.focus}</p>
                  <ul className="mt-1.5 flex flex-col gap-1 text-sm text-ink-soft">
                    {d.tasks.map((t) => (
                      <li key={t} className="flex gap-2">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-moss" aria-hidden />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/mistake-vault" className={buttonClasses("secondary", "lg")}>
          Practise in the Mistake Vault
        </Link>
        <Link href="/dashboard" className={buttonClasses("primary", "lg")}>
          Take another exam
        </Link>
      </div>
    </div>
  );
}

function AreaCard({ title, icon: Icon, tone, areas }: { title: string; icon: typeof TrendingUp; tone: "cherry" | "moss"; areas: AreaNote[] }) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Icon className={`size-5 ${tone === "moss" ? "text-moss" : "text-cherry"}`} aria-hidden /> {title}
      </h2>
      {areas.length === 0 ? (
        <Card className="mt-3 p-5 text-sm text-muted">Not enough answered questions yet.</Card>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {areas.map((a) => (
            <li key={`${a.subject ?? ""}-${a.name}`}>
              <Card className="p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.name}</p>
                    {a.subject && <p className="truncate text-xs text-muted">{a.subject}</p>}
                  </div>
                  <span className={`tnum shrink-0 text-lg font-bold ${tone === "moss" ? "text-moss" : "text-cherry"}`}>{a.accuracy.toFixed(0)}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
                  <div className={`h-full rounded-full ${tone === "moss" ? "bg-moss" : "bg-cherry"}`} style={{ width: `${Math.max(0, Math.min(100, a.accuracy))}%` }} />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{a.note}</p>
                <p className="tnum mt-1 text-xs text-muted">based on {a.attempted} answered question{a.attempted === 1 ? "" : "s"}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
