"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Crown, Flame, Lock, Play, Sparkles, Target, TrendingDown, Vault } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, ApiError, formatDate, shortName } from "@/lib/api";
import type { AttemptResult, AttemptSummary, ConfigMode, ExamConfigs, ProgressReport, VaultPreview } from "@/lib/types";
import { PRO_PRICE_LABEL } from "@/lib/pricing";
import { Badge, Button, Card, PageLoader, buttonClasses } from "@/components/ui";
import { InstallAppCard } from "@/components/InstallAppCard";
import { DailyQuestionCard } from "@/components/DailyQuestionCard";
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

function Sparkline({ values, lang }: { values: number[]; lang: "bn" | "en" }) {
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
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-12 w-full overflow-visible"
      role="img"
      aria-label={`${lang === "bn" ? "স্কোরের ধারা" : "Score trend"}: ${values.map((v) => `${v.toFixed(0)}%`).join(", ")}`}
    >
      <line x1={pad} y1={passLine} x2={w - pad} y2={passLine} stroke="var(--color-line-strong)" strokeDasharray="3 3" strokeWidth="1" />
      {values.length > 1 ? (
        <polyline fill="none" stroke="var(--color-brand)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={points.join(" ")} />
      ) : null}
      {values.map((v, i) => {
        const [x, y] = points[i].split(",");
        return <circle key={i} cx={x} cy={y} r="3" fill={v >= 40 ? "var(--color-brand)" : "var(--color-cherry)"} />;
      })}
    </svg>
  );
}

interface DashboardData {
  configs: ExamConfigs;
  attempts: AttemptSummary[];
  lastResult: AttemptResult | null;
  vault: VaultPreview | null;
  progress: ProgressReport | null;
}

const BN_MODE: Record<string, string> = {
  FULL_MOCK: "Full Mock",
  QUICK_RUN: "Quick Run",
  MISTAKE_VAULT: "Mistake Vault রিট্রাই",
};

const BN_SUBJECT: Record<string, string> = {
  "Bangla Language & Literature": "বাংলা",
  "English Language & Literature": "English",
  "Geography, Environment & Disaster": "ভূগোল",
  "International Affairs": "আন্তর্জাতিক",
  "Bangladesh Affairs": "বাংলাদেশ",
  "General Science": "সাধারণ বিজ্ঞান",
  "Computer & ICT": "কম্পিউটার",
  "Mathematical Reasoning": "গণিত",
  "Mental Ability": "মানসিক দক্ষতা",
  "Ethics & Good Governance": "নৈতিকতা",
};

export default function DashboardPage() {
  const { user, plan, isPro } = useAuth();
  const { lang } = useLang();
  const bn = lang === "bn";
  const t = (b: string, e: string) => (bn ? b : e);
  const modeName = (mode: AttemptSummary["mode"]) => (bn ? (BN_MODE[mode] ?? mode) : mode);
  const subjectName = (name: string) => (bn ? (BN_SUBJECT[name] ?? shortName(name)) : shortName(name));
  const router = useRouter();
  const [starting, setStarting] = useState<ConfigMode | null>(null);
  const [startStep, setStartStep] = useState(0);
  const [notice, setNotice] = useState<{ mode: ConfigMode; text: string } | null>(null);
  const [preselected, setPreselected] = useState<ConfigMode | null>(null);
  const [examDays, setExamDays] = useState<number | null>(null);
  const [reviewing, setReviewing] = useState(false);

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
    const [configs, history, vault, progress] = await Promise.all([
      api.get<ExamConfigs>("/exams/configs"),
      api.get<{ attempts: AttemptSummary[] }>("/exams"),
      // The vault preview is public to any signed-in user (free users see the
      // count behind the paywall), so it never rejects for plan reasons.
      api.get<VaultPreview>("/mistake-vault/preview").catch(() => null),
      // Progress analytics is Pro-only; a Free user gets a graceful null.
      api.get<ProgressReport>("/stats/progress").catch(() => null),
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
    return { configs, attempts: history.attempts, lastResult, vault, progress };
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
      setNotice({ mode, text: err instanceof Error ? err.message : t("কিছু একটা সমস্যা হয়েছে", "Something went wrong") });
    } finally {
      setStarting(null);
    }
  }

  async function startReview() {
    setReviewing(true);
    setNotice(null);
    try {
      const r = await api.post<{ attempt: AttemptSummary; redirect: string }>("/mistake-vault/retry", { count: 20 });
      router.push(r.redirect);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_IN_PROGRESS" && err.details) {
        router.push(`/exam/${(err.details as { attemptId: string }).attemptId}`);
        return;
      }
      if (err instanceof ApiError && err.code === "VAULT_NOT_DUE" && err.details) {
        const next = (err.details as { nextDueAt: string }).nextDueAt;
        setNotice({ mode: "QUICK_RUN", text: t(`আজ কোনো রিভিউ due নাই। পরের রিভিউ ${formatDate(next)}।`, `Nothing due for review today. Next review ${formatDate(next)}.`) });
        void reload();
        return;
      }
      setNotice({ mode: "QUICK_RUN", text: err instanceof Error ? err.message : t("কিছু একটা সমস্যা হয়েছে", "Something went wrong") });
    } finally {
      setReviewing(false);
    }
  }

  if (loading) return <PageLoader label={t("আপনার ড্যাশবোর্ড লোড হচ্ছে…", "Loading your dashboard…")} />;

  const configs = data?.configs;
  const attempts = data?.attempts ?? [];
  const active = attempts.filter((a) => a.status === "IN_PROGRESS");
  const submitted = attempts.filter((a) => a.status === "SUBMITTED");
  const history = submitted.slice(0, 5);
  const streak = currentStreak(attempts);
  const trend =
    data?.progress?.trend && data.progress.trend.length > 0
      ? data.progress.trend.map((p) => p.percentage).slice(-10)
      : [...submitted].reverse().slice(-10).map((a) => a.percentage);
  const progress = data?.progress ?? null;
  // One or two answers is not enough evidence to call a subject weak.
  const weakest = data?.lastResult?.breakdown.subjects
    .filter((s) => s.correct + s.incorrect >= 3)
    .sort((a, b) => a.accuracy - b.accuracy)[0];
  const resumeAttempt = active[0];
  const usedModes = configs?.configs.filter((c) => c.usedToday > 0) ?? [];

  return (
    <div className="motion-enter flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">
          {t("আপনি প্রস্তুত হলেই শুরু করুন", "Ready when you are")}
          {user ? `, ${user.name}` : ""}.
        </h1>
        <p className="mt-1 text-ink-soft">
          {user?.targetBcsBatch
            ? t(`${user.targetBcsBatch} পরীক্ষার প্রস্তুতি নিচ্ছেন।`, `Preparing for the ${user.targetBcsBatch}.`)
            : t("আপনার প্ল্যান সাজাতে প্রোফাইল থেকে টার্গেট ব্যাচ সেট করুন।", "Set your target batch on your profile to tailor your plan.")}
        </p>
      </header>

      {examDays !== null && examDays >= 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-brand/25 bg-brand-soft p-5">
          <div>
            <p className="text-sm font-semibold text-brand-deep">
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
          <Target className="size-8 shrink-0 text-brand-deep" aria-hidden />
        </Card>
      )}

      {resumeAttempt && (
        <Card className="flex flex-col gap-4 border-amber/30 bg-amber-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 font-semibold text-amber">
              <span className="live-dot" aria-hidden />
              <Play className="size-4" aria-hidden /> {t("যেখানে ছেড়েছিলেন সেখান থেকেই শুরু করুন", "Continue where you left off")}
            </p>
            <p className="mt-1 text-sm text-amber">
              {t(
                `${modeName(resumeAttempt.mode)} শুরু হয়েছে ${formatDate(resumeAttempt.startedAt)} · ঘড়ি এখনো চলছে।`,
                `${modeName(resumeAttempt.mode)} started ${formatDate(resumeAttempt.startedAt)} · the clock is still running.`,
              )}
            </p>
          </div>
          <Link href={`/exam/${resumeAttempt.id}`} className={buttonClasses("primary", "md", "shrink-0")}>
            {t("পরীক্ষা চালিয়ে যান", "Resume exam")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Card>
      )}

      {/* Today at a glance */}
      <section className="motion-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("আজকের এক ঝলক", "Today at a glance")}>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <span className="logo-pulse flex">
              <Flame className="size-4 text-amber" aria-hidden />
            </span>{" "}
            {t("স্ট্রিক", "Streak")}
          </p>
          <p className="tnum mt-2 text-3xl font-bold tracking-tight">{streak}</p>
          <p className="text-sm text-muted">{t(`${streak} দিন একটানা`, `${streak === 1 ? "day" : "days"} in a row`)}</p>
        </Card>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <Target className="size-4 text-brand-deep" aria-hidden /> {t("আজকের পরিকল্পনা", "Today's plan")}
          </p>
          {usedModes.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {usedModes.map((c) => (
                <li key={c.mode} className="flex items-center justify-between gap-2">
                  <span>{modeName(c.mode)}</span>
                  <span className="tnum text-muted">
                    {isPro
                      ? t(`${c.usedToday}টি শুরু`, `${c.usedToday} started`)
                      : `${Math.min(c.usedToday, c.freeDailyLimit)}/${c.freeDailyLimit}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">{t("এখনো কিছু শুরু হয়নি — একটি Full Mock অথবা Quick Run অপেক্ষা করছে।", "Nothing started yet — one Full Mock or Quick Run is waiting.")}</p>
          )}
        </Card>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <TrendingDown className="size-4 text-cherry" aria-hidden /> {t("সবচেয়ে দুর্বল বিষয়", "Weakest subject")}
          </p>
          {weakest ? (
            <>
              <p className="mt-2 truncate font-semibold">{subjectName(weakest.name)}</p>
              <p className="tnum text-sm text-cherry">{t(`${weakest.accuracy.toFixed(0)}% নির্ভুলতা`, `${weakest.accuracy.toFixed(0)}% accuracy`)}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">{t("একটি মক দিলে এখানে আপনার দুর্বল বিষয় দেখা যাবে।", "Sit a mock to see your weakest subject here.")}</p>
          )}
          {progress?.prediction && (
            <p className="tnum mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">
              {t(
                `পরবর্তী পরীক্ষার সম্ভাব্য স্কোর: ${progress.prediction.low}–${progress.prediction.high}%`,
                `Predicted next score: ${progress.prediction.low}–${progress.prediction.high}%`,
              )}{" "}
              <span className="text-ink-soft">· {progress.prediction.note}</span>
            </p>
          )}
        </Card>
        <Card className="motion-card p-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <CheckCircle2 className="size-4 text-brand-deep" aria-hidden /> {t("স্কোরের ধারা", "Score trend")}
          </p>
          {trend.length > 0 ? (
            <>
              <Sparkline values={trend} lang={lang} />
              <p className="tnum text-xs text-muted">
                {t(`শেষ ${trend.length}টি · সর্বশেষ ${trend[trend.length - 1].toFixed(0)}%`, `last ${trend.length} · latest ${trend[trend.length - 1].toFixed(0)}%`)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">{t("প্রথম মক দেওয়ার পর আপনার স্কোরের ধারা এখানে দেখা যাবে।", "Your score trend appears after your first mock.")}</p>
          )}
        </Card>
      </section>

      <InstallAppCard />
      <DailyQuestionCard onAnswered={() => void reload()} />

      {error && (
        <Card className="p-5 text-sm text-cherry">
          {error.message}{" "}
          <button type="button" className="underline" onClick={() => void reload()}>
            {t("আবার চেষ্টা করুন", "Retry")}
          </button>
        </Card>
      )}

      {notice && (
        <Card className="toast-in flex flex-col gap-3 border-amber/30 bg-amber-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-amber">{notice.text}</p>
          {!isPro && (
            <Link href="/upgrade" className={buttonClasses("secondary", "sm", "shrink-0 bg-surface whitespace-nowrap")}>
              {t(`Pro নিন · ${PRO_PRICE_LABEL}`, `Upgrade to Pro · ${PRO_PRICE_LABEL}`)}
            </Link>
          )}
        </Card>
      )}

      <section className="motion-stagger grid gap-4 md:grid-cols-2" aria-label={t("পরীক্ষার মোড", "Exam modes")}>
        {configs?.configs.map((cfg) => {
          const resume = cfg.inProgressId;
          const locked = !isPro && !cfg.freeAccess;
          const blocked = locked || (!isPro && cfg.usedToday >= cfg.freeDailyLimit && !resume);
          const low = cfg.availableQuestions < cfg.questionCount;
          const highlighted = preselected === cfg.mode;
          return (
            <Card key={cfg.mode} className={`flex flex-col p-5 md:p-6 ${highlighted ? "border-brand ring-2 ring-brand/20" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <Badge tone={cfg.mode === "FULL_MOCK" ? "brand" : "neutral"}>
                  {cfg.mode === "FULL_MOCK" ? t("পূর্ণ দৈর্ঘ্য", "Full length") : t("ছোট সেশন", "Short session")}
                </Badge>
                <div className="flex items-center gap-1.5">
                  {locked && (
                    <Badge tone="amber">
                      <Lock className="mr-1 inline size-3" aria-hidden />
                      Pro
                    </Badge>
                  )}
                  {highlighted && <Badge tone="brand">{t("নির্বাচিত", "Selected")}</Badge>}
                  {resume && <Badge tone="amber">{t("চলমান", "In progress")}</Badge>}
                </div>
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">{modeName(cfg.mode)}</h2>
              <p className="mt-2 text-ink-soft">
                {t(`${cfg.questionCount}টি প্রশ্ন · ${cfg.durationMinutes} মিনিট`, `${cfg.questionCount} questions · ${cfg.durationMinutes} minutes`)}
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-muted">{t("সঠিক", "Correct")}</dt>
                  <dd className="font-semibold text-brand">+{cfg.marksCorrect}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("ভুল", "Wrong")}</dt>
                  <dd className="font-semibold text-cherry">{cfg.marksWrong}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("পাস মার্ক", "Pass mark")}</dt>
                  <dd className="font-semibold">{cfg.passPercentage}%</dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-1 flex-col gap-2">
                {locked && (
                  <div className="rounded-field border border-brand/25 bg-brand-soft p-3 text-sm text-ink-soft">
                    <p>
                      {t(
                        `Pro সদস্যদের জন্য — ${cfg.questionCount}টি প্রশ্ন, ${cfg.durationMinutes} মিনিট, নেগেটিভ মার্কিং।`,
                        `Included with Pro — ${cfg.questionCount} questions, ${cfg.durationMinutes} minutes, negative marking.`,
                      )}
                    </p>
                  </div>
                )}
                {!isPro && !resume && !locked && (
                  <div className="rounded-field bg-paper p-3 text-sm text-ink-soft">
                    <p>
                      {t(
                        `ফ্রি প্ল্যান: আজ ${Math.min(cfg.usedToday, cfg.freeDailyLimit)}/${cfg.freeDailyLimit} ব্যবহার হয়েছে · রিসেট ${configs ? timeUntil(configs.resetsAt) : "—"} পরে (${configs ? resetTime(configs.resetsAt) : "—"} BST)।`,
                        `Free plan: ${Math.min(cfg.usedToday, cfg.freeDailyLimit)} of ${cfg.freeDailyLimit} used today · resets in ${configs ? timeUntil(configs.resetsAt) : "—"} (${configs ? resetTime(configs.resetsAt) : "—"} BST).`,
                      )}
                    </p>
                    {blocked && (
                      <p className="mt-1.5 text-muted">
                        {t(`আজকের ফ্রি ${modeName(cfg.mode)} ব্যবহার হয়ে গেছে। রিসেটের পর আবার আসুন, অথবা `, `You've used today's free ${modeName(cfg.mode)}. Come back after the reset, or `)}
                        <Link href="/upgrade" className="font-semibold text-brand-deep underline underline-offset-4">
                          {t("Pro নিয়ে আনলিমিটেড করুন", "go unlimited with Pro")}
                        </Link>
                        ।
                      </p>
                    )}
                  </div>
                )}
                {low && (
                  <p className="text-sm text-amber">
                    {t(`মাত্র ${cfg.availableQuestions}টি প্রশ্ন সক্রিয় — এই পরীক্ষাটি ছোট হবে।`, `Only ${cfg.availableQuestions} questions are active — this run will be shorter.`)}
                  </p>
                )}
                {locked ? (
                  <Link href="/upgrade" className={buttonClasses("primary", "lg", "w-full")}>
                    {t("Pro দিয়ে আনলক করুন", "Unlock with Pro")}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                ) : (
                  <Button size="lg" className="w-full" loading={starting === cfg.mode} disabled={blocked} onClick={() => void start(cfg.mode)}>
                    {resume ? t("পরীক্ষা চালিয়ে যান", "Resume exam") : t("শুরু করুন", "Start")}
                    {!resume && starting !== cfg.mode && <ArrowRight className="size-4" aria-hidden />}
                  </Button>
                )}
                {starting === cfg.mode && (
                  <p role="status" aria-live="polite" className="text-center text-xs text-muted">
                    {[
                      t("আপনার অ্যাটেম্পট সংরক্ষিত হচ্ছে…", "Reserving your attempt…"),
                      t("প্রশ্ন ব্যাংক মেশানো হচ্ছে…", "Shuffling the question bank…"),
                      t("সার্ভার ঘড়ি সিঙ্ক হচ্ছে…", "Syncing the server clock…"),
                    ][startStep]}
                  </p>
                )}
              </div>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label={t("Pro টুলস", "Pro tools")}>
        <Card className="group flex flex-col p-5 transition-colors hover:border-brand">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Vault className="size-5 text-ink" aria-hidden /> Mistake Vault
            </h3>
            {data?.vault && data.vault.counts.due > 0 && (
              <Badge tone="brand">{t(`${data.vault.counts.due}টি due`, `${data.vault.counts.due} due`)}</Badge>
            )}
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            {t(
              "ভুল করা প্রশ্নগুলো আয়ত্ত না হওয়া পর্যন্ত আবার চেষ্টা করুন — ১ → ৩ → ৭ দিন পরপর।",
              "Retry the questions you got wrong until they're mastered — due again in 1 → 3 → 7 days.",
            )}
          </p>
          {data?.vault && data.vault.counts.due > 0 ? (
            isPro ? (
              <div className="mt-4 flex flex-1 flex-col justify-end">
                <Button size="md" className="w-full" loading={reviewing} onClick={() => void startReview()}>
                  {t("রিভিউ শুরু করুন", "Start review")}
                  {!reviewing && <ArrowRight className="size-4" aria-hidden />}
                </Button>
              </div>
            ) : (
              <Link href="/upgrade" className={buttonClasses("primary", "md", "mt-4 w-full")}>
                {t("Pro দিয়ে আনলক করুন", "Unlock with Pro")}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )
          ) : data?.vault && data.vault.counts.active > 0 ? (
            <Link
              href="/mistake-vault"
              className="mt-4 text-sm font-medium text-brand-deep underline underline-offset-4 group-hover:text-brand"
            >
              {t(
                `আজ কিছু due নয় — পরের রিভিউ ${data.vault.counts.nextDueAt ? formatDate(data.vault.counts.nextDueAt) : "শীঘ্রই"}. ভল্ট দেখুন।`,
                `Nothing due today — next review ${data.vault.counts.nextDueAt ? formatDate(data.vault.counts.nextDueAt) : "soon"}. Open the vault.`,
              )}
            </Link>
          ) : (
            <Link href="/mistake-vault" className="mt-4 text-sm font-medium text-muted group-hover:text-brand">
              {t("ভল্ট এখন খালি — ভালো চলেছে!", "Vault is clear — you've got this!")}
            </Link>
          )}
          {!isPro && (
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand">
              <Crown className="size-4" aria-hidden /> Pro
            </p>
          )}
        </Card>
        <Link href="/ai" className="group rounded-card border border-line bg-surface p-5 transition-colors hover:border-brand">
          <Sparkles className="size-5 text-ink" aria-hidden />
          <h3 className="mt-3 text-lg font-semibold tracking-tight">{t("স্টাডি কোচ", "Study coach")}</h3>
          <p className="mt-1 text-sm text-ink-soft">{t("আপনার পরীক্ষার ফলাফল থেকে দুর্বলতার রিপোর্ট ও ৭ দিনের স্টাডি প্ল্যান।", "A weakness report and a 7-day study plan from your attempts.")}</p>
          {!isPro && (
            <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand">
              <Crown className="size-4" aria-hidden /> Pro
            </p>
          )}
        </Link>
      </section>

      <section aria-label={t("সাম্প্রতিক পরীক্ষা", "Recent attempts")}>
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold tracking-tight">{t("সাম্প্রতিক পরীক্ষা", "Recent attempts")}</h2>
          <Link href="/results" className="text-sm font-medium text-muted underline underline-offset-4">
            {t("সব ফলাফল", "All results")}
          </Link>
        </div>
        {history.length === 0 && active.length === 0 ? (
          <Card className="mt-3 p-6 text-center text-sm text-muted">{t("এখনো কোনো পরীক্ষা দেননি। প্রথম পরীক্ষা এক ট্যাপ দূরে।", "No exams yet. Your first attempt is one tap away.")}</Card>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
            {[...active, ...history].map((a) => {
              const target = a.status === "IN_PROGRESS" ? `/exam/${a.id}` : `/results/${a.id}`;
              return (
                <li key={a.id}>
                  <Link href={target} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
                    <div>
                      <p className="font-medium">{modeName(a.mode)}</p>
                      <p className="text-sm text-muted">{formatDate(a.startedAt)}</p>
                    </div>
                    {a.status === "IN_PROGRESS" ? (
                      <Badge tone="amber">{t("চালিয়ে যান", "Resume")}</Badge>
                    ) : (
                      <span className={`tnum font-semibold ${a.passed ? "text-brand" : "text-cherry"}`}>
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
        <Card className="flex flex-col gap-4 border-navy-deep bg-navy-deep p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-semibold tracking-tight">{t("আনলিমিটেড পরীক্ষা, Mistake Vault ও স্টাডি কোচ", "Unlimited exams, Mistake Vault and study coach")}</p>
            <p className="mt-1 text-sm text-white/70">
              {t(
                `৩০ দিনের Pro · ${PRO_PRICE_LABEL} · bKash, Nagad অথবা কার্ড। লঞ্চ অফার: গেটওয়ে চালু না হওয়া পর্যন্ত কার্ড ছাড়াই চালু করুন।`,
                `Pro for 30 days · ${PRO_PRICE_LABEL} · bKash, Nagad or card. Launch offer: activate without a card while the gateway is being connected.`,
              )}
            </p>
          </div>
          <Link href="/upgrade" className={buttonClasses("secondary", "lg", "shrink-0 border-white/30 bg-white text-ink hover:border-white")}>
            {t("Pro নিন", "Upgrade")}
          </Link>
        </Card>
      )}
    </div>
  );
}
