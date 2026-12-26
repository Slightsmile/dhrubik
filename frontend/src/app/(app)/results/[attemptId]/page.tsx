"use client";

import { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { ArrowRight, RotateCcw, Trophy } from "lucide-react";
import { api, formatDate, MODE_LABEL } from "@/lib/api";
import type { AttemptResult, BreakdownRow } from "@/lib/types";
import { AnswerReviewItem } from "@/components/AnswerReviewItem";
import { ExplainButton } from "@/components/ExplainButton";
import { Badge, Card, ErrorState, PageLoader, buttonClasses } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";

// Recharts measures its container, so the charts render in the browser only.
const AccuracyChart = dynamic(() => import("@/components/charts").then((m) => m.AccuracyChart), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-xl bg-paper" />,
});
const OutcomeDonut = dynamic(() => import("@/components/charts").then((m) => m.OutcomeDonut), {
  ssr: false,
  loading: () => <div className="h-44 animate-pulse rounded-xl bg-paper" />,
});

type Filter = "all" | "wrong" | "skipped" | "correct";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "wrong", label: "Wrong" },
  { id: "skipped", label: "Skipped" },
  { id: "correct", label: "Correct" },
];

export default function ResultPage() {
  // useParams() is runtime data under cacheComponents → it must sit inside Suspense.
  return (
    <Suspense fallback={<PageLoader label="Marking your exam…" />}>
      <ResultRoute />
    </Suspense>
  );
}

function ResultRoute() {
  const { attemptId } = useParams<{ attemptId: string }>();
  return <ResultView key={attemptId} attemptId={attemptId} />;
}

function ResultView({ attemptId }: { attemptId: string }) {
  const source = useCallback(() => api.get<AttemptResult>(`/exams/${attemptId}/result`), [attemptId]);
  const { data, error, loading, reload } = useFetch(source);
  const [filter, setFilter] = useState<Filter>("all");

  if (loading) return <PageLoader label="Marking your exam…" />;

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

  const { attempt, marking, breakdown, answers } = data;
  const maxScore = attempt.totalQuestions * marking.marksCorrect;
  const counts = {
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
  // Weakest attempted topics first; topics never touched go to the end.
  const weakestTopics = [...breakdown.topics]
    .sort((x, y) => {
      const ax = x.correct + x.incorrect > 0 ? x.accuracy : 101;
      const ay = y.correct + y.incorrect > 0 ? y.accuracy : 101;
      return ax - ay || y.total - x.total;
    })
    .slice(0, 8);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted">{MODE_LABEL[attempt.mode]}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] md:text-4xl">{formatDate(attempt.submittedAt ?? attempt.startedAt)}</h1>
        </div>
        <Badge tone={attempt.passed ? "moss" : "cherry"} className="px-3 py-1 text-sm">
          {attempt.passed ? "Passed" : "Not passed yet"}
        </Badge>
      </header>

      {/* Score card */}
      <Card className="grid overflow-hidden md:grid-cols-5">
        <div className="flex flex-col justify-between gap-6 bg-ink p-6 text-white md:col-span-3 md:p-8">
          <div>
            <p className="text-sm text-white/70">Score</p>
            <p className="tnum mt-1 text-6xl font-bold tracking-[-0.04em] md:text-7xl">
              {attempt.score.toFixed(1)}
              <span className="text-2xl font-medium text-white/60"> / {maxScore}</span>
            </p>
            <p className="tnum mt-2 text-lg text-white/80">{attempt.percentage.toFixed(1)}% · pass mark {marking.passPercentage}%</p>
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
          <p className="text-xs text-muted">How the paper was answered</p>
        </div>
      </Card>

      {/* Subject-wise accuracy */}
      <section>
        <h2 className="text-xl font-semibold tracking-tight">Accuracy by subject</h2>
        <p className="mt-1 text-sm text-muted">Correct answers as a share of the questions you attempted.</p>
        <Card className="mt-3 p-4 md:p-6">
          <AccuracyChart rows={breakdown.subjects} />
          <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
            {breakdown.subjects.map((s) => (
              <SubjectRow key={s.id} row={s} />
            ))}
          </ul>
        </Card>
      </section>

      {/* Topic-wise accuracy */}
      <section>
        <h2 className="text-xl font-semibold tracking-tight">Topics to work on</h2>
        <p className="mt-1 text-sm text-muted">Your eight weakest topics, lowest accuracy first.</p>
        <Card className="mt-3 divide-y divide-line">
          {weakestTopics.map((t) => (
            <TopicBar key={t.id} row={t} />
          ))}
        </Card>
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
                filter === f.id ? "bg-ink text-white" : "bg-surface text-ink-soft hover:bg-line"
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

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/dashboard" className={buttonClasses("primary", "lg")}>
          <RotateCcw className="size-4" aria-hidden /> Take another exam
        </Link>
        <Link href="/mistake-vault" className={buttonClasses("secondary", "lg")}>
          <Trophy className="size-4" aria-hidden /> Practise these in the Mistake Vault <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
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
          <p className="truncate text-[15px] font-medium">{row.name}</p>
          <p className="text-xs text-muted">{row.subject}</p>
        </div>
        <span className="tnum shrink-0 text-sm font-semibold">{attempted > 0 ? `${row.accuracy.toFixed(0)}%` : "—"}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
        <div
          className={`h-full rounded-full ${row.accuracy >= 70 ? "bg-moss" : row.accuracy >= 45 ? "bg-amber" : "bg-cherry"}`}
          style={{ width: `${attempted > 0 ? row.accuracy : 0}%` }}
        />
      </div>
    </div>
  );
}
