"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2, Circle, Lock, RotateCcw, Sparkles, Target, TrendingDown, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AiResult, AreaNote, AttemptSummary, WeaknessReport } from "@/lib/types";
import { Badge, Button, Card, ErrorState, PageLoader, buttonClasses } from "@/components/ui";
import { ProGate } from "@/components/ProGate";
import { useFetch } from "@/lib/useFetch";

interface CoachData {
  locked: boolean;
  report: AiResult<WeaknessReport> | null;
}

export default function AiCoachPage() {
  return (
    <ProGate title="Study coach" blurb="Turns your exam history into a weakness report and a 7-day study plan built around the marks you are losing.">
      <CoachContent />
    </ProGate>
  );
}

function CoachContent() {
  const source = useCallback(async (): Promise<CoachData> => {
    const history = await api.get<{ attempts: AttemptSummary[] }>("/exams");
    const hasCompleted = history.attempts.some((a) => a.status === "SUBMITTED" && a.mode !== "MISTAKE_VAULT");
    if (!hasCompleted) return { locked: true, report: null };
    const report = await api.get<AiResult<WeaknessReport>>("/ai/weakness-analysis");
    return { locked: false, report };
  }, []);
  const { data, error, loading, reload } = useFetch(source);
  const [regenerating, setRegenerating] = useState(false);

  async function regenerate() {
    setRegenerating(true);
    try {
      await reload();
    } finally {
      setRegenerating(false);
    }
  }

  if (loading) return <PageLoader label="Reading your exam history…" />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  if (data.locked || !data.report) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
        <header>
          <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Study coach</h1>
          <p className="mt-1 text-ink-soft">A weakness report and a 7-day plan, built only from real exam results.</p>
        </header>
        <Card className="p-6 text-center md:p-8">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand text-white">
            <Lock className="size-5" aria-hidden />
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-tight">Complete one mock to unlock</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            There is no marked exam yet, so there is nothing honest to diagnose. Sit one Full Mock or Quick Run — the coach
            will then map your weakest subjects and topics into a 7-day plan.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link href="/dashboard" className={buttonClasses("primary", "lg")}>
              Take your first mock
            </Link>
            <Link href="/dashboard" className={buttonClasses("secondary", "md")}>
              Back to dashboard
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const { source: reportSource, data: report, model, note } = data.report;
  const empty = report.weaknesses.length === 0 && report.strengths.length === 0;

  return (
    <div className="motion-enter flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Study coach</h1>
          <p className="mt-1 text-ink-soft">Your weakness report and a 7-day study plan from every marked exam.</p>
        </div>
        <Button variant="secondary" onClick={() => void regenerate()} loading={regenerating}>
          <RotateCcw className="size-4" aria-hidden /> Regenerate
        </Button>
      </header>

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Badge tone={reportSource === "gemini" ? "brand" : "neutral"}>
          <Sparkles className="size-3" aria-hidden /> {reportSource === "gemini" ? `Gemini${model ? ` · ${model}` : ""}` : "Offline summary"}
        </Badge>
        {note}
      </p>

      <Card className="p-5 md:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          {!empty && (
            <div className="shrink-0 text-center sm:text-left">
              <p className="tnum text-4xl font-bold tracking-[-0.04em]">{report.overallAccuracy.toFixed(0)}%</p>
              <p className="text-xs text-muted">accuracy</p>
            </div>
          )}
          <p className="motion-enter text-base leading-relaxed text-ink sm:text-lg">{report.summary}</p>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <AreaCard title="Weakest areas" icon={TrendingDown} tone="cherry" areas={report.weaknesses} />
        <AreaCard title="Strongest areas" icon={TrendingUp} tone="brand" areas={report.strengths} />
      </div>

      <section>
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <Target className="size-5" aria-hidden /> Your next 7 days
        </h2>
        <p className="mt-1 text-sm text-muted">Tick tasks off as you go — progress is saved on this device. Every task uses a real Dhrubik mode.</p>
        <PlanChecklist plan={report.studyPlan} />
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

function planStorageKey(summary: string) {
  let hash = 0;
  for (let i = 0; i < summary.length; i++) hash = (hash * 31 + summary.charCodeAt(i)) | 0;
  return `dhrubik.plan.v1.${Math.abs(hash)}`;
}

function PlanChecklist({ plan }: { plan: WeaknessReport["studyPlan"] }) {
  const { user } = useAuth();
  const key = `${planStorageKey(plan.map((d) => `${d.day}:${d.focus}:${d.tasks.join("|")}`).join("~"))}${user ? `.${user.id}` : ""}`;
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(key);
        setDone(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
      } catch {
        setDone({});
      }
    }, 0);
    return () => clearTimeout(id);
  }, [key]);

  function toggle(id: string) {
    setDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage blocked — progress just won't persist.
      }
      return next;
    });
  }

  const totalTasks = plan.reduce((n, d) => n + d.tasks.length, 0);
  const doneTasks = plan.reduce((n, d, dayIndex) => n + d.tasks.filter((_, i) => done[`${dayIndex}-${i}`]).length, 0);
  const today = new Date();

  if (plan.length === 0) {
    return <Card className="mt-3 p-6 text-sm text-muted">No study plan yet — the coach builds one after your first marked exam.</Card>;
  }

  const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const circumference = 2 * Math.PI * 16;

  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 40 40" className="size-11 -rotate-90" role="img" aria-label={`Plan progress ${pct}%`}>
            <circle cx="20" cy="20" r="16" fill="none" stroke="var(--color-line)" strokeWidth="4" />
            <circle
              cx="20"
              cy="20"
              r="16"
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - pct / 100)}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>
          <span className="font-medium text-ink">
            {doneTasks} of {totalTasks} tasks done
          </span>
        </div>
        <span className="tnum text-muted">{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ol className="mt-1 flex flex-col gap-3">
        {plan.map((d, dayIndex) => {
          const date = new Date(today);
          date.setDate(today.getDate() + dayIndex);
          const dateLabel = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
          return (
            <li key={d.day}>
              <Card className="flex gap-4 p-4 md:p-5">
                <span className="tnum flex size-11 shrink-0 flex-col items-center justify-center rounded-full bg-brand text-xs font-bold leading-none text-white">
                  D{d.day}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold">{d.focus}</p>
                    {dayIndex === 0 && <Badge tone="brand">Today</Badge>}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    <CalendarDays className="size-3.5" aria-hidden /> {dateLabel}
                  </p>
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-soft">
                    {d.tasks.map((t, i) => {
                      const id = `${dayIndex}-${i}`;
                      const checked = Boolean(done[id]);
                      return (
                        <li key={t}>
                          <button
                            type="button"
                            onClick={() => toggle(id)}
                            aria-pressed={checked}
                            className="flex w-full items-start gap-2 rounded-field px-1 py-1 text-left hover:bg-paper"
                          >
                            {checked ? (
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-deep" aria-hidden />
                            ) : (
                              <Circle className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                            )}
                            <span className={`transition-colors ${checked ? "text-muted line-through decoration-brand/60" : ""}`}>{t}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function AreaCard({ title, icon: Icon, tone, areas }: { title: string; icon: typeof TrendingUp; tone: "cherry" | "brand"; areas: AreaNote[] }) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Icon className={`size-5 ${tone === "brand" ? "text-brand" : "text-cherry"}`} aria-hidden /> {title}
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
                  <span className={`tnum shrink-0 text-lg font-bold ${tone === "brand" ? "text-brand" : "text-cherry"}`}>{a.accuracy.toFixed(0)}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
                  <div className={`h-full rounded-full ${tone === "brand" ? "bg-brand" : "bg-cherry"}`} style={{ width: `${Math.max(0, Math.min(100, a.accuracy))}%` }} />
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
