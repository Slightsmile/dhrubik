"use client";

import { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { ArrowRight, Check, Copy, Download, Lock, MessageCircle, RotateCcw, Share2, Trophy } from "lucide-react";
import { api, formatDate, MODE_LABEL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AttemptResult, BreakdownRow, ExamConfigs } from "@/lib/types";
import { AnswerReviewItem } from "@/components/AnswerReviewItem";
import { AnimatedNumber, Badge, Button, Card, ErrorState, Modal, PageLoader, buttonClasses } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";

// The AI explain panel (and its network call) loads only when a review item needs it.
const ExplainButton = dynamic(() => import("@/components/ExplainButton").then((m) => m.ExplainButton), {
  ssr: false,
  loading: () => <span className="inline-block h-11 w-48 animate-pulse rounded-full bg-paper" aria-hidden />,
});

// Recharts measures its container, so the charts render in the browser only.
const AccuracyChart = dynamic(() => import("@/components/charts").then((m) => m.AccuracyChart), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-field bg-paper" />,
});
const OutcomeDonut = dynamic(() => import("@/components/charts").then((m) => m.OutcomeDonut), {
  ssr: false,
  loading: () => <div className="h-44 animate-pulse rounded-field bg-paper" />,
});

/** A tiny one-shot confetti burst when a Mistake Vault retry graduates questions. */
function ConfettiLite() {
  const colors = ["#1855f5", "#8fb4ff", "#a3640f", "#c0122f", "#0d1210"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 overflow-hidden">
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${6 + i * 6.5}%`,
              top: 0,
              backgroundColor: colors[i % colors.length],
              animationDelay: `${(i % 5) * 45}ms`,
              "--dx": `${(i % 2 === 0 ? -1 : 1) * (8 + (i % 4) * 5)}px`,
              "--rot": `${(i % 2 === 0 ? -1 : 1) * (160 + i * 12)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

type Filter = "all" | "wrong" | "skipped" | "correct";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "wrong", label: "Wrong" },
  { id: "skipped", label: "Skipped" },
  { id: "correct", label: "Correct" },
];

const SITE_URL = "https://dhrubik.app";

export default function ResultPage() {
  // useParams() is runtime data under cacheComponents → it must sit inside Suspense.
  return (
    <Suspense fallback={<PageLoader label="Loading results…" />}>
      <ResultRoute />
    </Suspense>
  );
}

function ResultRoute() {
  const { attemptId } = useParams<{ attemptId: string }>();
  return <ResultView key={attemptId} attemptId={attemptId} />;
}

function ResultView({ attemptId }: { attemptId: string }) {
  const { isPro } = useAuth();
  const source = useCallback(() => api.get<AttemptResult>(`/exams/${attemptId}/result`), [attemptId]);
  const { data, error, loading, reload } = useFetch(source);
  const configsSource = useCallback(() => api.get<ExamConfigs>("/exams/configs"), []);
  const { data: configs } = useFetch(configsSource);
  const [filter, setFilter] = useState<Filter>("all");
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (loading) return <PageLoader label="Loading results…" />;

  if (error) {
    if (error.code === "EXAM_IN_PROGRESS") {
      return (
        <Card className="mx-auto max-w-md p-6 text-center">
          <p className="text-lg font-semibold">This exam is still in progress</p>
          <p className="mt-1 text-sm text-ink-soft">Results appear once you submit.</p>
          <Link href={`/exam/${attemptId}`} className={`${buttonClasses("primary", "lg")} mt-5`}>
            Back to the exam
          </Link>
        </Card>
      );
    }
    return <ErrorState message={error.message} onRetry={() => void reload()} />;
  }
  if (!data) return null;

  const { attempt, marking, breakdown, answers, reviewLocked } = data;
  const maxScore = attempt.totalQuestions * marking.marksCorrect;
  const counts = reviewLocked
    ? { all: attempt.totalQuestions, wrong: attempt.incorrectCount, skipped: attempt.unansweredCount, correct: attempt.correctCount }
    : {
        all: answers.length,
        wrong: answers.filter((a) => a.selectedOption !== null && !a.isCorrect).length,
        skipped: answers.filter((a) => a.selectedOption === null).length,
        correct: answers.filter((a) => a.isCorrect).length,
      };
  const visible = answers.filter((a) => {
    if (filter === "wrong") return a.selectedOption !== null && !a.isCorrect;
    if (filter === "skipped") return a.selectedOption === null;
    if (filter === "correct") return a.isCorrect;
    return true;
  });
  const hasAttempted = breakdown.subjects.some((s) => s.correct + s.incorrect > 0);
  // Weakest topics need at least 3 answers — untouched or barely-tried topics are not weaknesses.
  const weakestTopics = breakdown.topics
    .filter((t) => t.correct + t.incorrect >= 3)
    .sort((x, y) => x.accuracy - y.accuracy || y.total - x.total)
    .slice(0, 8);

  const capBlocked = !isPro && configs?.configs.filter((c) => c.freeAccess).every((c) => c.usedToday >= c.freeDailyLimit);
  const resetsAt = configs
    ? new Date(configs.resetsAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })
    : "";

  const shareText = [
    `Dhrubik-এ একটি ${MODE_LABEL[attempt.mode]} দিয়েছি!`,
    `স্কোর: ${attempt.score.toFixed(1)} / ${maxScore} (${attempt.percentage.toFixed(1)}%) · পাস মার্ক ${marking.passPercentage}%`,
    `সঠিক ${attempt.correctCount} · ভুল ${attempt.incorrectCount} · বাদ ${attempt.unansweredCount}`,
    `Dhrubik — বিসিএস প্রিলিমিনারি মক টেস্ট: ${SITE_URL}`,
  ].join("\n");

  async function copyShare() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function nativeShare() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: "Dhrubik ফলাফল", text: shareText, url: SITE_URL });
        setShareOpen(false);
      } catch {
        // Dismissed — keep the modal open.
      }
    } else {
      void copyShare();
    }
  }

  return (
    <div className="motion-enter flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted">{MODE_LABEL[attempt.mode]}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] md:text-4xl">{formatDate(attempt.submittedAt ?? attempt.startedAt)}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={attempt.passed ? "brand" : "cherry"} className="stamp-in px-3 py-1 text-sm">
            {attempt.passed ? "Passed" : "Not passed yet"}
          </Badge>
        </div>
      </header>

      {/* Score card */}
      <Card className="relative grid overflow-hidden md:grid-cols-5">
        {attempt.mode === "MISTAKE_VAULT" && attempt.correctCount > 0 && <ConfettiLite />}
        <div className="flex flex-col justify-between gap-6 bg-navy-deep p-6 text-white md:col-span-3 md:p-8">
          <div>
            <p className="text-sm text-white/70">Score</p>
            <p className="tnum mt-1 text-5xl font-bold tracking-[-0.04em] sm:text-6xl md:text-7xl">
              <AnimatedNumber value={attempt.score} immediate format={(n) => n.toFixed(1)} />
              <span className="text-lg font-medium text-white/60 sm:text-2xl"> / {maxScore}</span>
            </p>
            <p className="tnum mt-2 text-lg text-white/80">
              <AnimatedNumber value={attempt.percentage} immediate format={(n) => n.toFixed(1)} />% · pass mark{" "}
              {marking.passPercentage}%
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
            <div>
              <dt className="text-xs text-white/60">Correct</dt>
              <dd className="tnum text-xl font-semibold">{attempt.correctCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/60">Incorrect</dt>
              <dd className="tnum text-xl font-semibold">{attempt.incorrectCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-white/60">Unanswered</dt>
              <dd className="tnum text-xl font-semibold">{attempt.unansweredCount}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col items-center justify-center gap-2 p-4 md:col-span-2">
          <OutcomeDonut correct={attempt.correctCount} incorrect={attempt.incorrectCount} unanswered={attempt.unansweredCount} />
          <ul className="mt-1 flex w-full max-w-[15rem] flex-col gap-1.5 text-xs text-ink-soft">
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-brand" aria-hidden /> Correct
              </span>
              <span className="tnum font-semibold text-ink">{attempt.correctCount}</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-cherry" aria-hidden /> Incorrect
              </span>
              <span className="tnum font-semibold text-ink">{attempt.incorrectCount}</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-line-strong" aria-hidden /> Unanswered
              </span>
              <span className="tnum font-semibold text-ink">{attempt.unansweredCount}</span>
            </li>
          </ul>
        </div>
      </Card>

      {reviewLocked ? (
        <Card className="flex flex-col items-start gap-3 border-brand/25 bg-brand-soft p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="flex items-center gap-2 font-semibold">
              <Lock className="size-4" aria-hidden />
              Basic results
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              Subject and topic breakdown plus the full answer review with explanations are part of Pro.
            </p>
          </div>
          <Link href="/upgrade" className={buttonClasses("primary", "md", "shrink-0 whitespace-nowrap")}>
            Unlock with Pro <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Card>
      ) : (
        <>
      {/* Subject-wise accuracy */}
      <section>
        <h2 className="text-xl font-semibold tracking-tight">Accuracy by subject</h2>
        <p className="mt-1 text-sm text-muted">Correct answers as a share of the questions you attempted.</p>
        {hasAttempted ? (
          <Card className="mt-3 p-4 md:p-6">
            <AccuracyChart rows={breakdown.subjects} />
            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {breakdown.subjects.map((s) => (
                <SubjectRow key={s.id} row={s} />
              ))}
            </ul>
          </Card>
        ) : (
          <Card className="mt-3 p-6 text-center">
            <p className="text-ink-soft">You didn&apos;t answer any questions in this attempt, so there is no subject accuracy to chart yet.</p>
            <Link href="/dashboard" className={`${buttonClasses("primary", "md")} mt-4`}>
              Sit a mock <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Card>
        )}
      </section>

      {/* Topic-wise accuracy */}
      <section>
        <h2 className="text-xl font-semibold tracking-tight">Topics to work on</h2>
        <p className="mt-1 text-sm text-muted">Your weakest attempted topics, lowest accuracy first.</p>
        {weakestTopics.length > 0 ? (
          <Card className="mt-3 divide-y divide-line">
            {weakestTopics.map((t) => (
              <TopicBar key={t.id} row={t} />
            ))}
          </Card>
        ) : (
          <Card className="mt-3 p-6 text-center text-sm text-muted">
            No attempted topics yet — answer a few questions and the topics that need work will appear here.
          </Card>
        )}
      </section>

      {/* Answer review */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Answer review</h2>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter answers">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors ${
                filter === f.id ? "bg-brand text-white" : "bg-surface text-ink-soft hover:bg-line"
              }`}
            >
              {f.label} <span className="tnum text-xs opacity-70">{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <Card className="mt-3 overflow-hidden">
          {visible.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">Nothing here for this filter.</p>
          ) : (
            visible.map((a) => (
              <AnswerReviewItem key={a.questionId} answer={a}>
                {!a.isCorrect && <ExplainButton questionId={a.questionId} selectedOption={a.selectedOption} />}
              </AnswerReviewItem>
            ))
          )}
        </Card>
      </section>
        </>
      )}

      <div className="no-print grid gap-3 sm:grid-cols-2">
        {capBlocked ? (
          <div className="flex flex-col items-center justify-center gap-1 rounded-full border border-line-strong bg-paper px-6 py-3 text-center text-sm text-muted">
            <span className="font-semibold text-ink">Free daily limit reached</span>
            <span>Resets at {resetsAt || "midnight"} BST · or go unlimited with Pro</span>
          </div>
        ) : (
          <Link href="/dashboard" className={buttonClasses("primary", "lg")}>
            <RotateCcw className="size-4" aria-hidden /> Take another exam
          </Link>
        )}
        <Link href="/mistake-vault" className={buttonClasses("secondary", "lg")}>
          <Trophy className="size-4" aria-hidden /> Practice these in the Mistake Vault <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="no-print grid gap-3 sm:grid-cols-2">
        <Button variant="secondary" size="lg" onClick={() => setShareOpen(true)}>
          <Share2 className="size-4" aria-hidden /> Share result card
        </Button>
        <Button variant="secondary" size="lg" onClick={() => window.print()}>
          <Download className="size-4" aria-hidden /> Download PDF report
        </Button>
      </div>

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="Share your result">
        <div className="rounded-card border border-line bg-paper p-4">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">Dhrubik · {MODE_LABEL[attempt.mode]}</p>
          <p className="tnum mt-2 text-3xl font-bold tracking-tight">
            {attempt.score.toFixed(1)}
            <span className="text-base font-medium text-muted"> / {maxScore}</span>
          </p>
          <p className="tnum text-sm text-ink-soft">
            {attempt.percentage.toFixed(1)}% · {attempt.passed ? "পাস ✓" : "আরও অনুশীলন দরকার"}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft whitespace-pre-line">{shareText}</p>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses("primary", "md", "w-full bg-[#128c7e] hover:brightness-95")}
          >
            <MessageCircle className="size-4" aria-hidden /> WhatsApp-এ শেয়ার করুন
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(SITE_URL)}&quote=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses("primary", "md", "w-full bg-[#1877f2] hover:brightness-95")}
          >
            <Share2 className="size-4" aria-hidden /> Facebook-এ শেয়ার করুন
          </a>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => void nativeShare()}>
              <Share2 className="size-4" aria-hidden /> Share
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => void copyShare()}>
              {copied ? (
                <Check key="copied" className="icon-pop-in size-4 text-brand-deep" aria-hidden />
              ) : (
                <Copy key="copy" className="icon-pop-in size-4" aria-hidden />
              )}{" "}
              {copied ? "Copied" : "Copy text"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SubjectRow({ row }: { row: BreakdownRow }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="min-w-0 truncate">{row.name}</span>
      <span className="tnum shrink-0 text-muted">
        {row.correct}/{row.total} · <span className="font-semibold text-ink">{row.accuracy.toFixed(0)}%</span>
      </span>
    </li>
  );
}

function TopicBar({ row }: { row: BreakdownRow }) {
  const attempted = row.correct + row.incorrect;
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-medium">{row.name}</p>
          <p className="text-xs text-muted">{row.subject}</p>
        </div>
        <span className="tnum shrink-0 text-sm font-semibold">{attempted > 0 ? `${row.accuracy.toFixed(0)}%` : "—"}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
        <div
          className={`h-full rounded-full ${row.accuracy >= 70 ? "bg-brand" : row.accuracy >= 45 ? "bg-amber" : "bg-cherry"}`}
          style={{ width: `${attempted > 0 ? row.accuracy : 0}%` }}
        />
      </div>
    </div>
  );
}
