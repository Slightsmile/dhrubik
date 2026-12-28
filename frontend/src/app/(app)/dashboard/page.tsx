"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Crown, Flame, Play, Sparkles, Target, TrendingDown, Vault } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, ApiError, formatDate, MODE_LABEL, shortName } from "@/lib/api";
import type { AttemptResult, AttemptSummary, ConfigMode, ExamConfigs } from "@/lib/types";
import { PRO_PRICE_LABEL } from "@/lib/pricing";
import { Badge, Button, Card, PageLoader, buttonClasses } from "@/components/ui";
import { InstallAppCard } from "@/components/InstallAppCard";
import { useFetch } from "@/lib/useFetch";
import { useLang } from "@/lib/i18n";

function resetTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
}

function timeUntil(iso: string, now = Date.now()) {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function dhakaDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

function currentStreak(attempts: AttemptSummary[]): number {
  const days = new Set(attempts.filter((a) => a.status === "SUBMITTED").map((a) => dhakaDay(a.submittedAt ?? a.startedAt)));
  if (days.size === 0) return 0;
  const today = new Date();
  const cursor = new Date(Date.parse(dhakaDay(today.toISOString()) + "T00:00:00Z"));
  // Today may not have a submission yet; a streak from yesterday still counts.
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length === 0) return null;
  const w = 180;
  const h = 44;
  const pad = 4;
  const max = Math.max(100, ...values);
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
  const points = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : pad + i * step;
    const y = h - pad - (Math.max(0, Math.min(max, v)) / max) * (h - pad * 2);
    return `${x},${y}`;
  });
  const passLine = h - pad - (40 / max) * (h - pad * 2);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full overflow-visible" role="img" aria-label={`Score trend: ${values.map((v) => `${v.toFixed(0)}%`).join(", ")}`}>
      <line x1={pad} y1={passLine} x2={w - pad} y2={passLine} stroke="var(--color-line-strong)" strokeDasharray="3 3" strokeWidth="1" />
      {values.length > 1 ? (
        <polyline fill="none" stroke="var(--color-moss)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={points.join(" ")} />
      ) : null}
      {values.map((v, i) => {
        const [x, y] = points[i].split(",");
        return <circle key={i} cx={x} cy={y} r="3" fill={v >= 40 ? "var(--color-moss)" : "var(--color-cherry)"} />;
      })}
    </svg>
  );
}

interface DashboardData {
  configs: ExamConfigs;
  attempts: AttemptSummary[];
  lastResult: AttemptResult | null;
}

export default function DashboardPage() {
  const { user, plan, isPro } = useAuth();
  const { lang } = useLang();
  const router = useRouter();
  const [starting, setStarting] = useState<ConfigMode | null>(null);
  const [startStep, setStartStep] = useState(0);
  const [notice, setNotice] = useState<{ mode: ConfigMode; text: string } | null>(null);
  const [preselected, setPreselected] = useState<ConfigMode | null>(null);
  const [examDays, setExamDays] = useState<number | null>(null);

  // Countdown to the target exam date, computed after mount so the render stays pure.
  useEffect(() => {
    if (!user?.examDate) {
      const clear = window.setTimeout(() => setExamDays(null), 0);
      return () => window.clearTimeout(clear);
    }
    const id = window.setTimeout(() => {
      const end = new Date(new Date(user.examDate as string).setHours(23, 59, 59, 999)).getTime();
      setExamDays(Math.ceil((end - Date.now()) / 86_400_000));
    }, 0);
    return () => window.clearTimeout(id);
  }, [user?.examDate]);

  // Starting an attempt can take several seconds; tell the student what is happening.
  useEffect(() => {
    if (!starting) return;
    const id = setInterval(() => setStartStep((s) => Math.min(s + 1, 2)), 1800);
    return () => clearInterval(id);
  }, [starting]);

  useEffect(() => {
    const id = setTimeout(() => {
      const m = new URLSearchParams(window.location.search).get("mode");
      if (m === "FULL_MOCK" || m === "QUICK_RUN") setPreselected(m);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const source = useCallback(async (): Promise<DashboardData> => {
    const [configs, history] = await Promise.all([
      api.get<ExamConfigs>("/exams/configs"),
      api.get<{ attempts: AttemptSummary[] }>("/exams"),
    ]);
    const lastSubmitted = history.attempts.find((a) => a.status === "SUBMITTED" && a.mode !== "MISTAKE_VAULT");
    let lastResult: AttemptResult | null = null;
    if (lastSubmitted) {
      try {
        lastResult = await api.get<AttemptResult>(`/exams/${lastSubmitted.id}/result`);
      } catch {
        lastResult = null;
      }
    }
    return { configs, attempts: history.attempts, lastResult };
  }, []);
  const { data, error, loading, reload } = useFetch(source);

  async function start(mode: ConfigMode) {
    setStartStep(0);
    setStarting(mode);
    setNotice(null);
    try {
      const r = await api.post<{ attempt: AttemptSummary; redirect: string }>(`/exams/start`, { mode });
      router.push(r.redirect);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_IN_PROGRESS" && err.details) {
        router.push(`/exam/${(err.details as { attemptId: string }).attemptId}`);
        return;
      }
      if (err instanceof ApiError && err.code === "DAILY_LIMIT_REACHED") {
        setNotice({ mode, text: err.message });
        void reload();
        return;
      }
      setNotice({ mode, text: err instanceof Error ? err.message : "Something went wrong" });
    } finally {
      setStarting(null);
    }
  }

  if (loading) return <PageLoader label="Loading your dashboard…" />;

  const configs = data?.configs;
  const attempts = data?.attempts ?? [];
  const active = attempts.filter((a) => a.status === "IN_PROGRESS");
  const submitted = attempts.filter((a) => a.status === "SUBMITTED");
  const history = submitted.slice(0, 5);
  const streak = currentStreak(attempts);
  const trend = [...submitted].reverse().slice(-10).map((a) => a.percentage);
  // One or two answers is not enough evidence to call a subject weak.
  const weakest = data?.lastResult?.breakdown.subjects
    .filter((s) => s.correct + s.incorrect >= 3)
    .sort((a, b) => a.accuracy - b.accuracy)[0];
  const resumeAttempt = active[0];
  const usedModes = configs?.configs.filter((c) => c.usedToday > 0) ?? [];

  return (
    <div className="motion-enter flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Ready when you are{user ? `, ${user.name}` : ""}.</h1>
        <p className="mt-1 text-ink-soft">
          {user?.targetBcsBatch ? `Preparing for the ${user.targetBcsBatch}.` : "Set your target batch on your profile to tailor your plan."}
        </p>
      </header>

      {examDays !== null && examDays >= 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-moss/25 bg-moss-soft p-5">
          <div>
            <p className="text-sm font-semibold text-moss-deep">
              {lang === "bn" ? "আপনার পরীক্ষা" : "Your exam"}
              {user?.targetBcsBatch ? ` · ${user.targetBcsBatch}` : ""}
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-ink">
              {lang === "bn" ? `পরীক্ষার আর ${examDays} দিন` : `${examDays} day${examDays === 1 ? "" : "s"} to go`}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {lang === "bn" ? "প্রতিদিন একটি মক দিয়ে প্রস্তুতি এগিয়ে নিন।" : "Keep the momentum with one mock a day."}
            </p>
          </div>
          <Target className="size-8 shrink-0 text-moss-deep" aria-hidden />
        </Card>
      )}

      {resumeAttempt && (
        <Card className="flex flex-col gap-4 border-amber/30 bg-amber-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 font-semibold text-amber">
              <span className="live-dot" aria-hidden />
              <Play className="size-4" aria-hidden /> Continue where you left off
            </p>
            <p className="mt-1 text-sm text-amber">
              {MODE_LABEL[resumeAttempt.mode]} started {formatDate(resumeAttempt.startedAt)} · the clock is still running.
            </p>
          </div>
          <Link href={`/exam/${resumeAttempt.id}`} className={buttonClasses("primary", "md", "shrink-0")}>
            Resume exam <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Card>
      )}

      {/* Today at a glance */}
      <section className="motion-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Today at a glance">
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <span className="logo-pulse flex">
              <Flame className="size-4 text-amber" aria-hidden />
            </span>{" "}
            Streak
          </p>
          <p className="tnum mt-2 text-3xl font-bold tracking-tight">{streak}</p>
          <p className="text-sm text-muted">{streak === 1 ? "day in a row" : "days in a row"}</p>
        </Card>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <Target className="size-4 text-moss-deep" aria-hidden /> Today&apos;s plan
          </p>
          {usedModes.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {usedModes.map((c) => (
                <li key={c.mode} className="flex items-center justify-between gap-2">
                  <span>{MODE_LABEL[c.mode]}</span>
                  <span className="tnum text-muted">
                    {isPro ? `${c.usedToday} started` : `${Math.min(c.usedToday, c.freeDailyLimit)}/${c.freeDailyLimit}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">Nothing started yet — one Full Mock or Quick Run is waiting.</p>
          )}
        </Card>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <TrendingDown className="size-4 text-cherry" aria-hidden /> Weakest subject
          </p>
          {weakest ? (
            <>
              <p className="mt-2 truncate font-semibold">{shortName(weakest.name)}</p>
              <p className="tnum text-sm text-cherry">{weakest.accuracy.toFixed(0)}% accuracy</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">Sit a mock to see your weakest subject here.</p>
          )}
        </Card>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <CheckCircle2 className="size-4 text-moss-deep" aria-hidden /> Score trend
          </p>
          {trend.length > 0 ? (
            <>
              <Sparkline values={trend} />
              <p className="tnum text-xs text-muted">last {trend.length} · latest {trend[trend.length - 1].toFixed(0)}%</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">Your score trend appears after your first mock.</p>
          )}
        </Card>
      </section>

      <InstallAppCard />

      {error && (
        <Card className="p-5 text-sm text-cherry">
          {error.message}{" "}
          <button type="button" className="underline" onClick={() => void reload()}>
            Retry
          </button>
        </Card>
      )}

      {notice && (
        <Card className="toast-in flex flex-col gap-3 border-amber/30 bg-amber-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-amber">{notice.text}</p>
          {!isPro && (
            <Link href="/upgrade" className={buttonClasses("secondary", "sm", "shrink-0 bg-surface whitespace-nowrap")}>
              Upgrade to Pro · {PRO_PRICE_LABEL}
            </Link>
          )}
        </Card>
      )}

      <section className="motion-stagger grid gap-4 md:grid-cols-2" aria-label="Exam modes">
        {configs?.configs.map((cfg) => {
          const resume = cfg.inProgressId;
          const blocked = !isPro && cfg.usedToday >= cfg.freeDailyLimit && !resume;
          const low = cfg.availableQuestions < cfg.questionCount;
          const highlighted = preselected === cfg.mode;
          return (
            <Card key={cfg.mode} className={`flex flex-col p-5 md:p-6 ${highlighted ? "border-moss ring-2 ring-moss/20" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <Badge tone={cfg.mode === "FULL_MOCK" ? "moss" : "neutral"}>
                  {cfg.mode === "FULL_MOCK" ? "Full length" : "Short session"}
                </Badge>
                <div className="flex items-center gap-1.5">
                  {highlighted && <Badge tone="moss">Selected</Badge>}
                  {resume && <Badge tone="amber">In progress</Badge>}
                </div>
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">{MODE_LABEL[cfg.mode]}</h2>
              <p className="mt-2 text-ink-soft">
                {cfg.questionCount} questions · {cfg.durationMinutes} minutes
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-muted">Correct</dt>
                  <dd className="font-semibold text-moss">+{cfg.marksCorrect}</dd>
                </div>
                <div>
                  <dt className="text-muted">Wrong</dt>
                  <dd className="font-semibold text-cherry">{cfg.marksWrong}</dd>
                </div>
                <div>
                  <dt className="text-muted">Pass mark</dt>
                  <dd className="font-semibold">{cfg.passPercentage}%</dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-1 flex-col gap-2">
                {!isPro && !resume && (
                  <div className="rounded-xl bg-paper p-3 text-sm text-ink-soft">
                    <p>
                      Free plan: {Math.min(cfg.usedToday, cfg.freeDailyLimit)} of {cfg.freeDailyLimit} used today · resets in{" "}
                      {configs ? timeUntil(configs.resetsAt) : "—"} ({configs ? resetTime(configs.resetsAt) : "—"} BST).
                    </p>
                    {blocked && (
                      <p className="mt-1.5 text-muted">
                        You&apos;ve used today&apos;s free {MODE_LABEL[cfg.mode]}. Come back after the reset, or{" "}
                        <Link href="/upgrade" className="font-semibold text-moss-deep underline underline-offset-4">
                          go unlimited with Pro
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                )}
                {low && <p className="text-sm text-amber">Only {cfg.availableQuestions} questions are active — this run will be shorter.</p>}
                <Button size="lg" className="w-full" loading={starting === cfg.mode} disabled={blocked} onClick={() => void start(cfg.mode)}>
                  {resume ? "Resume exam" : "Start"}
                  {!resume && starting !== cfg.mode && <ArrowRight className="size-4" aria-hidden />}
                </Button>
                {starting === cfg.mode && (
                  <p role="status" aria-live="polite" className="text-center text-xs text-muted">
                    {["Reserving your attempt…", "Shuffling the question bank…", "Syncing the server clock…"][startStep]}
                  </p>
                )}
              </div>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label="Pro tools">
        <Link href="/mistake-vault" className="group rounded-card border border-line bg-surface p-5 transition-colors hover:border-ink">
          <Vault className="size-5 text-ink" aria-hidden />
          <h3 className="mt-3 text-lg font-semibold tracking-tight">Mistake Vault</h3>
          <p className="mt-1 text-sm text-ink-soft">Retry the questions you got wrong until they&apos;re mastered.</p>
          {!isPro && (
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-moss">
              <Crown className="size-4" aria-hidden /> Pro
            </p>
          )}
        </Link>
        <Link href="/ai" className="group rounded-card border border-line bg-surface p-5 transition-colors hover:border-ink">
          <Sparkles className="size-5 text-ink" aria-hidden />
          <h3 className="mt-3 text-lg font-semibold tracking-tight">Study coach</h3>
          <p className="mt-1 text-sm text-ink-soft">A weakness report and a 7-day study plan from your attempts.</p>
          {!isPro && (
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-moss">
              <Crown className="size-4" aria-hidden /> Pro
            </p>
          )}
        </Link>
      </section>

      <section aria-label="Recent attempts">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold tracking-tight">Recent attempts</h2>
          <Link href="/results" className="text-sm font-medium text-muted underline underline-offset-4">
            All results
          </Link>
        </div>
        {history.length === 0 && active.length === 0 ? (
          <Card className="mt-3 p-6 text-center text-sm text-muted">No exams yet. Your first attempt is one tap away.</Card>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
            {[...active, ...history].map((a) => {
              const target = a.status === "IN_PROGRESS" ? `/exam/${a.id}` : `/results/${a.id}`;
              return (
                <li key={a.id}>
                  <Link href={target} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
                    <div>
                      <p className="font-medium">{MODE_LABEL[a.mode]}</p>
                      <p className="text-sm text-muted">{formatDate(a.startedAt)}</p>
                    </div>
                    {a.status === "IN_PROGRESS" ? (
                      <Badge tone="amber">Resume</Badge>
                    ) : (
                      <span className={`tnum font-semibold ${a.passed ? "text-moss" : "text-cherry"}`}>
                        {a.score.toFixed(1)} · {a.percentage.toFixed(1)}%
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {plan && !isPro && (
        <Card className="flex flex-col gap-4 border-ink bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-semibold tracking-tight">Unlimited exams, Mistake Vault and study coach</p>
            <p className="mt-1 text-sm text-white/70">
              Pro for 30 days · {PRO_PRICE_LABEL} · bKash, Nagad or card. Launch offer: activate without a card while the gateway is being connected.
            </p>
          </div>
          <Link href="/upgrade" className={buttonClasses("secondary", "lg", "shrink-0 border-white/30 bg-white text-ink hover:border-white")}>
            Upgrade
          </Link>
        </Card>
      )}
    </div>
  );
}
