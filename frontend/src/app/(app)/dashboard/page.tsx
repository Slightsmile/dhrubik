"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Crown, Sparkles, Vault } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, ApiError, formatDate, MODE_LABEL } from "@/lib/api";
import type { AttemptSummary, ConfigMode, ExamConfigs } from "@/lib/types";
import { Badge, Button, Card, PageLoader, buttonClasses } from "@/components/ui";
import { InstallAppCard } from "@/components/InstallAppCard";
import { useFetch } from "@/lib/useFetch";

function resetTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
}

interface DashboardData {
  configs: ExamConfigs;
  attempts: AttemptSummary[];
}

export default function DashboardPage() {
  const { user, plan, isPro } = useAuth();
  const router = useRouter();
  const [starting, setStarting] = useState<ConfigMode | null>(null);
  const [notice, setNotice] = useState<{ mode: ConfigMode; text: string } | null>(null);

  const source = useCallback(async (): Promise<DashboardData> => {
    const [configs, history] = await Promise.all([
      api.get<ExamConfigs>("/exams/configs"),
      api.get<{ attempts: AttemptSummary[] }>("/exams"),
    ]);
    return { configs, attempts: history.attempts };
  }, []);
  const { data, error, loading, reload } = useFetch(source);

  async function start(mode: ConfigMode) {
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

  if (loading) return <PageLoader />;

  const configs = data?.configs;
  const attempts = data?.attempts ?? [];
  const active = attempts.filter((a) => a.status === "IN_PROGRESS");
  const history = attempts.filter((a) => a.status === "SUBMITTED").slice(0, 5);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Ready when you are{user ? `, ${user.name}` : ""}.</h1>
        <p className="mt-1 text-ink-soft">
          {user?.targetBcsBatch ? `Preparing for the ${user.targetBcsBatch}.` : "Set your target batch on your profile to tailor your plan."}
        </p>
      </header>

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
        <Card className="flex flex-col gap-3 border-amber/30 bg-amber-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-amber">{notice.text}</p>
          {!isPro && (
            <Link href="/upgrade" className={buttonClasses("secondary", "sm", "shrink-0 bg-surface whitespace-nowrap")}>
              Upgrade to Pro
            </Link>
          )}
        </Card>
      )}

      <section className="grid gap-4 md:grid-cols-2" aria-label="Exam modes">
        {configs?.configs.map((cfg) => {
          const resume = cfg.inProgressId;
          const blocked = !isPro && cfg.usedToday >= cfg.freeDailyLimit && !resume;
          const low = cfg.availableQuestions < cfg.questionCount;
          return (
            <Card key={cfg.mode} className="flex flex-col p-5 md:p-6">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={cfg.mode === "FULL_MOCK" ? "moss" : "neutral"}>
                  {cfg.mode === "FULL_MOCK" ? "Full length" : "Short session"}
                </Badge>
                {resume && <Badge tone="amber">In progress</Badge>}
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
                  <p className="text-sm text-muted">
                    Free plan: {Math.min(cfg.usedToday, cfg.freeDailyLimit)} of {cfg.freeDailyLimit} used today · resets {resetTime(configs.resetsAt)} BST
                  </p>
                )}
                {low && <p className="text-sm text-amber">Only {cfg.availableQuestions} questions are active — this run will be shorter.</p>}
                <Button size="lg" className="w-full" loading={starting === cfg.mode} disabled={blocked} onClick={() => void start(cfg.mode)}>
                  {resume ? "Resume exam" : "Start"}
                  {!resume && <ArrowRight className="size-4" aria-hidden />}
                </Button>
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
          <h3 className="mt-3 text-lg font-semibold tracking-tight">AI weakness analysis</h3>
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
            <p className="text-lg font-semibold tracking-tight">Unlimited exams, Mistake Vault and AI coach</p>
            <p className="mt-1 text-sm text-white/70">Pro for 30 days. Simulated bKash or SSLCommerz checkout — no real payment.</p>
          </div>
          <Link href="/upgrade" className={buttonClasses("secondary", "lg", "shrink-0 border-white/30 bg-white text-ink hover:border-white")}>
            Upgrade
          </Link>
        </Card>
      )}
    </div>
  );
}
