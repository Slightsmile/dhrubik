"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Flag, Info, Keyboard, LayoutGrid, Save, Timer, X } from "lucide-react";
import { api, ApiError, hasBengali, MODE_LABEL } from "@/lib/api";
import type { ExamQuestion, ExamSession, Option } from "@/lib/types";
import { Badge, Button, ErrorState, Modal, PageLoader, Spinner, buttonClasses } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { Logo } from "@/components/Logo";
import { useLang } from "@/lib/i18n";
import { remainingTimeMs, timerAnchor } from "@/lib/examTimer";
import { createSaveQueue, type SaveState } from "@/lib/saveQueue";

const OPTIONS: Option[] = ["A", "B", "C", "D"];
const EMPTY: ExamQuestion[] = [];

const EXAM_COPY = {
  bn: {
    briefTitle: "শুরু করার আগে নিয়মগুলো দেখে নিন",
    briefMeta: (q: number, right: number, wrong: number, pass: number) =>
      `${q}টি প্রশ্ন · সঠিক উত্তরে ${right}, ভুল উত্তরে ${wrong}, পাস মার্ক ${pass}%। নিচের বাটন চাপলেই ঘড়ি শুরু হবে।`,
    rule1Title: "সময় সার্ভারে চলবে",
    rule1Body: "Refresh করলেও সময় বাড়বে না। সময় শেষ হলে পরীক্ষা নিজে থেকেই জমা হবে।",
    rule2Title: "প্রতি ট্যাপেই উত্তর সেভ",
    rule2Body: "নেটওয়ার্ক দুর্বল হলে উত্তর সেভ থাকে — ফিরে এলে ঠিক জায়গা থেকেই শুরু করতে পারবেন।",
    rule3Title: "নেগেটিভ মার্কিং আছে",
    rule3Body: (right: number, wrong: number) => `সঠিক +${right}, ভুল ${wrong}, বাদ দিলে ০। নিশ্চিত না হলে বাদ দেওয়াই ভালো।`,
    rule4Title: "ডেস্কটপ শর্টকাট",
    rule4Body: "উত্তর দিতে 1–4 বা A–D, সরতে ← →, মার্ক করতে M।",
    preparing: "প্রস্তুত হচ্ছে…",
    begin: "পরীক্ষা শুরু করুন",
    notNow: "এখন নয় — ড্যাশবোর্ডে ফিরে যান",
    saving: "সেভ হচ্ছে…",
    saved: "সংরক্ষিত ✓",
    saveError: "সেভ করা যায়নি — আবার চেষ্টা হচ্ছে",
    shortcuts: "শর্টকাট: ১–৪ / A–D উত্তর · ← → চলুন · M মার্ক করুন",
    answeredCount: "উত্তর দেওয়া হয়েছে",
    sampleQuestion: "নমুনা প্রশ্ন",
    answerOptions: "উত্তর অপশন",
    leaveTitle: "পরীক্ষা ছেড়ে যাবেন?",
    leaveBody: "আপনি উত্তর দিয়েছেন",
    answered: "উত্তর দেওয়া",
    unanswered: "বাদ দেওয়া",
    marked: "মার্ক করা",
    timeLeft: "সময় বাকি:",
    submitNow: "এখনই জমা দিন",
    keepGoing: "চালিয়ে যান",
    discard: "অ্যাটেম্পট মুছে ফেলুন",
    discardHint: "Discard করলে আপনার উত্তর মুছে যাবে এবং এই অ্যাটেম্পট গণনায় থাকবে না।",
    confirmTitle: "পরীক্ষা জমা দেবেন?",
    confirmBody: "জমা দিলে উত্তর আর বদলানো যাবে না।",
    confirmWrong: (n: number) => ` প্রতিটি ভুল উত্তরে ${n} নম্বর কাটা যাবে।`,
    submit: "জমা দিন",
    submitExam: "পরীক্ষা জমা দিন",
    previous: "আগেরটি",
    next: "পরেরটি",
    markReview: "রিভিউর জন্য মার্ক করুন",
    markedReview: "মার্ক করা হয়েছে",
    questionsTitle: "প্রশ্ন",
    legendAnswered: "উত্তর দেওয়া",
    legendUnanswered: "উত্তর দেওয়া হয়নি",
    legendMarked: "মার্ক করা",
    legendBoth: "উত্তর দেওয়া ও মার্ক করা",
    legendCurrent: "বর্তমান",
    closePalette: "প্যালেট বন্ধ করুন",
    examOver: "এই পরীক্ষা শেষ",
    marking: "আপনার উত্তর যাচাই করা হচ্ছে।",
    viewResults: "ফলাফল দেখুন",
    backDashboard: "ড্যাশবোর্ডে ফিরে যান",
    examLabel: "পরীক্ষা",
    loadingExam: "পরীক্ষা প্রস্তুত হচ্ছে…",
    timeWarning10: "পরীক্ষা শেষ হতে ১০ মিনিট বাকি।",
    timeWarning5: "পরীক্ষা শেষ হতে ৫ মিনিট বাকি।",
    timeWarning1: "শেষ ১ মিনিট! সময় শেষ হলে পরীক্ষা নিজে থেকেই জমা হবে।",
    question: (n: number) => `প্রশ্ন ${n}`,
  },
  en: {
    briefTitle: "Read the rules before you start",
    briefMeta: (q: number, right: number, wrong: number, pass: number) =>
      `${q} questions · ${right} for a correct answer, ${wrong} for a wrong one, ${pass}% to pass. Your clock starts only when you tap the button below.`,
    rule1Title: "The clock runs on the server",
    rule1Body: "Refreshing doesn't add time. When time runs out, the exam submits itself.",
    rule2Title: "Every tap saves your answer",
    rule2Body: "Weak connection? Answers stay saved — continue right where you left off.",
    rule3Title: "Negative marking applies",
    rule3Body: (right: number, wrong: number) => `Correct +${right}, wrong ${wrong}, skipped 0. If you're not sure, leaving it blank is safer.`,
    rule4Title: "Desktop shortcuts",
    rule4Body: "Answer with 1–4 or A–D, move with ← →, mark with M.",
    preparing: "Preparing…",
    begin: "Start exam",
    notNow: "Not now — back to dashboard",
    saving: "Saving…",
    saved: "Saved ✓",
    saveError: "Couldn't save — retrying",
    shortcuts: "Shortcuts: 1–4 / A–D answer · ← → move · M mark for review",
    answeredCount: "answered",
    sampleQuestion: "Sample question",
    answerOptions: "Answer options",
    leaveTitle: "Leave the exam?",
    leaveBody: "You have answered",
    answered: "Answered",
    unanswered: "Unanswered",
    marked: "Marked",
    timeLeft: "Time left:",
    submitNow: "Submit now",
    keepGoing: "Keep going",
    discard: "Discard attempt",
    discardHint: "Discarding erases your answers and removes this attempt from your history.",
    confirmTitle: "Submit your exam?",
    confirmBody: "This locks your answers.",
    confirmWrong: (n: number) => ` Wrong answers cost ${n} marks.`,
    submit: "Submit",
    submitExam: "Submit exam",
    previous: "Previous",
    next: "Next",
    markReview: "Mark for review",
    markedReview: "Marked",
    questionsTitle: "Questions",
    legendAnswered: "Answered",
    legendUnanswered: "Unanswered",
    legendMarked: "Marked",
    legendBoth: "Answered & marked",
    legendCurrent: "Current",
    closePalette: "Close palette",
    examOver: "This exam is over",
    marking: "Your answers are being marked.",
    viewResults: "View results",
    backDashboard: "Back to dashboard",
    examLabel: "Exam",
    loadingExam: "Preparing your exam…",
    timeWarning10: "10 minutes left in the exam.",
    timeWarning5: "5 minutes left in the exam.",
    timeWarning1: "Last minute! The exam submits itself when time runs out.",
    question: (n: number) => `Question ${n}`,
  },
} as const;

interface Patch {
  questionId: string;
  selectedOption?: Option | null;
  isMarkedForReview?: boolean;
}

interface SessionData {
  session: ExamSession;
  questions: ExamQuestion[];
  /** Client clock (ms) when the server payload arrived. */
  receivedAt: number;
  /** endsAt − serverTime as reported by the server. */
  baseRemainingMs: number;
}

function mmss(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export default function ExamPage() {
  // useParams() is runtime data under cacheComponents → it must sit inside Suspense.
  return (
    <Suspense fallback={<PageLoader label="Preparing your exam…" />}>
      <ExamRoute />
    </Suspense>
  );
}

function ExamRoute() {
  const { attemptId } = useParams<{ attemptId: string }>();
  // Keyed so a different attempt remounts the runner with fresh state.
  return <ExamRunner key={attemptId} attemptId={attemptId} />;
}

function ExamRunner({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const { lang } = useLang();
  const T = EXAM_COPY[lang];

  const source = useCallback(async (): Promise<SessionData> => {
    const session = await api.get<ExamSession>(`/exams/${attemptId}`);
    // Anchor the countdown to the server's clock at the moment the payload arrived.
    return { session, questions: session.questions, ...timerAnchor(session.attempt, Date.now()) };
  }, [attemptId]);
  const { data, error, reload } = useFetch(source);

  // Locally edited copy of the answers; falls back to the server payload.
  const [edited, setEdited] = useState<ExamQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [beginning, setBeginning] = useState(false);
  const [beginError, setBeginError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [now, setNow] = useState<number | null>(null);

  const [saveQueue] = useState(() =>
    createSaveQueue({
      onState: setSaveState,
      // 403 (time is up) and 409 (already submitted) will never succeed on retry.
      isFatal: (err) => err instanceof ApiError && (err.status === 403 || err.status === 409),
    }),
  );
  const submittingRef = useRef(false);
  const autoSubmitted = useRef(false);

  const needsBegin = Boolean(data?.session.needsBegin) && data?.session.attempt.status === "IN_PROGRESS";

  // The countdown is always derived from the server's endsAt: refreshes or a
  // wrong device clock cannot extend it, because the offset is taken from the
  // server's own clock at load time.
  const tick = now ?? data?.receivedAt ?? 0;
  const remainingMs = data ? remainingTimeMs(data, tick) : 0;

  useEffect(() => {
    if (!data || needsBegin) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [data, needsBegin]);

  const questions = edited ?? data?.questions ?? EMPTY;
  const current = questions[index];
  const answered = questions.filter((q) => q.selectedOption !== null).length;
  const marked = questions.filter((q) => q.isMarkedForReview).length;

  /** Queue a PATCH; serialised so rapid taps can't race each other. */
  const persist = useCallback(
    (patch: Patch) => {
      void saveQueue.enqueue(() => api.patch(`/exams/${attemptId}/answer`, patch));
    },
    [attemptId, saveQueue],
  );

  function update(id: string, changes: Partial<Pick<ExamQuestion, "selectedOption" | "isMarkedForReview">>, patch: Patch) {
    setEdited((qs) => (qs ?? data?.questions ?? EMPTY).map((q) => (q.id === id ? { ...q, ...changes } : q)));
    persist(patch);
  }

  const choose = (option: Option) => {
    if (!current) return;
    const next = current.selectedOption === option ? null : option;
    update(current.id, { selectedOption: next }, { questionId: current.id, selectedOption: next });
  };

  const toggleReview = () => {
    if (!current) return;
    const next = !current.isMarkedForReview;
    update(current.id, { isMarkedForReview: next }, { questionId: current.id, isMarkedForReview: next });
  };

  const go = (delta: number) => setIndex((i) => Math.min(questions.length - 1, Math.max(0, i + delta)));

  /** Flushes pending saves, then submits. All state updates happen in callbacks. */
  const submit = useCallback((): Promise<void> => {
    if (!data || submittingRef.current) return Promise.resolve();
    submittingRef.current = true;
    autoSubmitted.current = true;
    setSubmitting(true);
    return saveQueue
      .flush()
      .then(() => api.post(`/exams/${attemptId}/submit`))
      .then(() => {
        router.replace(`/results/${attemptId}`);
      })
      .catch((err: unknown) => {
        setSubmitError(err instanceof Error ? err.message : "Could not submit your exam");
        autoSubmitted.current = false; // let the user (or the timer) try again
      })
      .finally(() => {
        submittingRef.current = false;
        setSubmitting(false);
      });
  }, [data, attemptId, router, saveQueue]);

  async function startExam() {
    setBeginning(true);
    setBeginError(null);
    try {
      await api.post(`/exams/${attemptId}/begin`);
      await reload();
    } catch (err) {
      setBeginError(err instanceof Error ? err.message : "Could not start the exam");
      // If the attempt expired, reloading moves the user to the results page.
      await reload();
    } finally {
      setBeginning(false);
    }
  }

  async function discardAttempt() {
    setDiscarding(true);
    setLeaveError(null);
    try {
      await api.post(`/exams/${attemptId}/abandon`);
      router.replace("/dashboard");
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : "Could not discard the attempt");
    } finally {
      setDiscarding(false);
    }
  }

  // Automatic submission when the clock reaches 00:00.
  useEffect(() => {
    if (!data || needsBegin || remainingMs > 0 || autoSubmitted.current) return;
    setConfirmOpen(false);
    setLeaveOpen(false);
    void submit();
  }, [data, needsBegin, remainingMs, submit]);

  // The server auto-submits an expired attempt when it is fetched — go to results.
  useEffect(() => {
    if (data?.session.attempt.status === "SUBMITTED") router.replace(`/results/${attemptId}`);
  }, [data, attemptId, router]);

  // Desktop keyboard shortcuts: A–D or 1–4 to answer, ←/→ to move, M to mark.
  useEffect(() => {
    if (needsBegin) return;
    function onKey(e: KeyboardEvent) {
      if (confirmOpen || leaveOpen || paletteOpen || beginning || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const byNumber = OPTIONS[Number(k) - 1];
      const option = OPTIONS.find((o) => o.toLowerCase() === k) ?? byNumber;
      if (option) choose(option);
      else if (k === "arrowleft") go(-1);
      else if (k === "arrowright") go(1);
      else if (k === "m") toggleReview();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Warn before a full page reload mid-exam (answers are saved server-side anyway).
  useEffect(() => {
    if (!data || needsBegin) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [data, needsBegin]);

  if (error) {
    if (error.code === "EXAM_SUBMITTED" || error.code === "EXAM_EXPIRED") {
      return (
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-xl font-semibold tracking-tight">{T.examOver}</p>
          <p className="text-ink-soft">{T.marking}</p>
          <Link href={`/results/${attemptId}`} className={buttonClasses("primary", "lg")}>
            {T.viewResults}
          </Link>
        </main>
      );
    }
    return (
      <main className="mx-auto max-w-md px-6 py-12">
        <ErrorState message={error.message} onRetry={() => void reload()} />
        <Link href="/dashboard" className="mt-4 block text-center text-sm underline">
          {T.backDashboard}
        </Link>
      </main>
    );
  }

  if (!data || !current) return <PageLoader label={T.loadingExam} />;

  const session = data.session;

  // Pre-exam instructions: the timer only starts when the student taps Start.
  if (needsBegin) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-4 py-10">
        <Link href="/dashboard" className="inline-flex items-center gap-2" aria-label="Dhrubik">
          <Logo className="h-7" />
        </Link>
        <div className="mt-8 rounded-card border border-line bg-surface p-6 md:p-8">
          <Badge tone="brand">{MODE_LABEL[session.attempt.mode]}</Badge>
          <h1 className="mt-4 text-2xl font-bold tracking-[-0.03em] sm:text-3xl md:text-4xl">{T.briefTitle}</h1>
          <p className="mt-2 text-ink-soft">
            {T.briefMeta(session.questions.length, session.config.marksCorrect, session.config.marksWrong, session.config.passPercentage)}
          </p>
          <ul className="mt-6 flex flex-col gap-3 text-base">
            <li className="flex items-start gap-3 rounded-field bg-paper p-3.5">
              <Timer className="mt-0.5 size-5 shrink-0 text-brand-deep" aria-hidden />
              <span>
                <span className="block font-semibold">{T.rule1Title}</span>
                <span className="text-ink-soft">{T.rule1Body}</span>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-field bg-paper p-3.5">
              <Save className="mt-0.5 size-5 shrink-0 text-brand-deep" aria-hidden />
              <span>
                <span className="block font-semibold">{T.rule2Title}</span>
                <span className="text-ink-soft">{T.rule2Body}</span>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-field bg-paper p-3.5">
              <Flag className="mt-0.5 size-5 shrink-0 text-brand-deep" aria-hidden />
              <span>
                <span className="block font-semibold">{T.rule3Title}</span>
                <span className="text-ink-soft">{T.rule3Body(session.config.marksCorrect, session.config.marksWrong)}</span>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-field bg-paper p-3.5">
              <Keyboard className="mt-0.5 size-5 shrink-0 text-brand-deep" aria-hidden />
              <span>
                <span className="block font-semibold">{T.rule4Title}</span>
                <span className="text-ink-soft">{T.rule4Body}</span>
              </span>
            </li>
          </ul>
          {beginError && <p className="mt-4 rounded-field bg-cherry-soft px-4 py-3 text-sm font-medium text-cherry">{beginError}</p>}
          <Button size="lg" className="mt-6 w-full" loading={beginning} onClick={() => void startExam()}>
            {beginning ? T.preparing : T.begin} <ChevronRight className="size-4" aria-hidden />
          </Button>
          <Link href="/dashboard" className="mt-4 block text-center text-sm text-muted underline underline-offset-4">
            {T.notNow}
          </Link>
        </div>
      </main>
    );
  }

  const total = questions.length;
  const urgent = remainingMs <= 5 * 60 * 1000;
  const critical = remainingMs <= 60 * 1000;
  const saveLabel = saveState === "saving" ? T.saving : saveState === "saved" ? T.saved : saveState === "error" ? T.saveError : "";
  // Announces each milestone once as the live region text changes (10 → 5 → 1 minute).
  const timeAnnouncement =
    remainingMs <= 60 * 1000 ? T.timeWarning1 : remainingMs <= 5 * 60 * 1000 ? T.timeWarning5 : remainingMs <= 10 * 60 * 1000 ? T.timeWarning10 : "";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-10 border-b border-line bg-surface">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
            <button
              type="button"
              onClick={() => {
                setLeaveError(null);
                setLeaveOpen(true);
              }}
              className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-paper sm:size-12"
              aria-label="Leave exam"
            >
              <X className="size-5" aria-hidden />
            </button>
            <div className="min-w-0 text-center">
              <p className="truncate text-xs font-semibold tracking-[0.14em] text-muted sm:tracking-[0.18em] md:hidden">{MODE_LABEL[session.attempt.mode]}</p>
              <p className="tnum text-base font-semibold">
                Q {index + 1}
                <span className="text-muted"> / {total}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div
                className={`tnum rounded-full px-2.5 py-1.5 font-mono text-lg font-bold sm:px-3 sm:text-xl ${
                  critical
                    ? "timer-critical bg-cherry text-white"
                    : urgent
                      ? "bg-amber-soft text-amber"
                      : "bg-brand text-white"
                }`}
                role="timer"
                aria-live="off"
              >
                {mmss(remainingMs)}
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen((v) => !v)}
                aria-expanded={paletteOpen}
                aria-label="Question status palette"
                className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors sm:size-12 ${paletteOpen ? "bg-brand text-white" : "bg-paper text-ink hover:bg-line"}`}
              >
                <LayoutGrid className="size-5" aria-hidden />
              </button>
            </div>
          </div>
          {/* Progress: answered / total */}
          <div className="flex items-center gap-3 px-3 pb-3 text-xs text-muted sm:px-4">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(answered / total) * 100}%` }} />
            </div>
            <span className="tnum font-medium">
              {answered}/{total} {T.answeredCount}
            </span>
          </div>
        </header>

        {submitError && (
          <p className="mx-4 mt-3 rounded-field bg-cherry-soft px-4 py-3 text-sm font-medium text-cherry" role="alert">
            {submitError}
          </p>
        )}

        {/* Question */}
        <article key={index} className="question-enter flex flex-1 flex-col px-4 py-5 md:px-8 md:py-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{current.subject}</Badge>
            <Badge tone="neutral">{current.topic}</Badge>
            {current.isPlaceholder && <Badge tone="amber">{T.sampleQuestion}</Badge>}
          </div>
          <h1 className={`mt-4 text-xl font-medium leading-relaxed tracking-tight md:text-2xl ${hasBengali(current.question) ? "bn" : ""}`}>
            {current.question}
          </h1>

          <ul className="mt-6 flex flex-col gap-3" role="radiogroup" aria-label={T.answerOptions}>
            {OPTIONS.map((opt) => {
              const text = current[`option${opt}` as const];
              const selected = current.selectedOption === opt;
              return (
                <li key={opt}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => choose(opt)}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-card border px-3 py-2.5 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] md:px-4 ${
                      selected ? "border-brand bg-brand-soft" : "border-line-strong bg-surface hover:border-brand"
                    }`}
                  >
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        selected ? "bg-brand text-white" : "bg-paper text-ink"
                      }`}
                    >
                      {opt}
                    </span>
                    <span className={`text-base leading-snug ${hasBengali(text) ? "bn" : ""}`}>{text}</span>
                    {selected && <Check className="ml-auto size-4 shrink-0 text-brand-deep" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="mt-4 flex min-h-5 items-center gap-1.5 text-sm text-muted" aria-live="polite">
            {saveState === "saving" && <Spinner className="size-3.5" />}
            {saveState === "saved" && <Check className="size-4 text-brand-deep" aria-hidden />}
            <span className={saveState === "error" ? "text-cherry" : saveState === "saved" ? "text-brand-deep" : ""}>{saveLabel}</span>
          </p>
          <p className="mt-1 hidden items-center gap-1.5 text-xs text-muted md:flex">
            <Info className="size-3.5" aria-hidden />
            {T.shortcuts}
          </p>
        </article>

        {/* Action bar */}
        <div className="sticky bottom-0 z-10 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <button
              type="button"
              onClick={toggleReview}
              aria-pressed={current.isMarkedForReview}
              aria-label={current.isMarkedForReview ? T.markedReview : T.markReview}
              className={`flex min-h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                current.isMarkedForReview ? "bg-amber-soft text-amber" : "bg-paper text-ink hover:bg-line"
              }`}
            >
              <Flag key={`${current.id}-${current.isMarkedForReview ? "on" : "off"}`} className={`size-4 ${current.isMarkedForReview ? "flag-flip" : ""}`} aria-hidden />
              <span className="hidden sm:inline">{current.isMarkedForReview ? T.markedReview : T.markReview}</span>
            </button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => go(-1)} disabled={index === 0} aria-label={T.previous}>
                <ChevronLeft className="size-4" aria-hidden />
                <span className="hidden sm:inline">{T.previous}</span>
              </Button>
              {index === total - 1 ? (
                <Button
                  onClick={() => {
                    setSubmitError(null);
                    setConfirmOpen(true);
                  }}
                >
                  {T.submit}
                </Button>
              ) : (
                <Button onClick={() => go(1)} aria-label={T.next}>
                  <span className="hidden sm:inline">{T.next}</span>
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
          <div className="flex justify-end px-4 pb-3 md:hidden">
            <button
              type="button"
              onClick={() => {
                setSubmitError(null);
                setConfirmOpen(true);
              }}
              className="flex min-h-10 items-center text-sm font-semibold text-muted underline underline-offset-4"
            >
              {T.submitExam}
            </button>
          </div>
        </div>
      </div>

      {/* Question Status Palette: bottom sheet on phones, side panel on desktop */}
      {paletteOpen && (
        <aside className="fixed inset-x-0 bottom-0 z-20 max-h-[70dvh] overflow-y-auto border-t border-line bg-surface p-4 pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:inset-auto md:z-0 md:h-dvh md:max-h-none md:w-80 md:shrink-0 md:border-t-0 md:border-l md:pb-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{T.questionsTitle}</h2>
            <button type="button" onClick={() => setPaletteOpen(false)} className="flex size-11 items-center justify-center rounded-full hover:bg-paper" aria-label={T.closePalette}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
            <li className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm bg-brand" /> {T.legendAnswered}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border border-line-strong" /> {T.legendUnanswered}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm bg-amber" /> {T.legendMarked}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="relative inline-block size-3 rounded-sm bg-amber">
                <span className="absolute right-0 bottom-0 size-1.5 rounded-full bg-brand" />
              </span>{" "}
              {T.legendBoth}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm outline outline-2 outline-offset-1 outline-ink" /> {T.legendCurrent}
            </li>
          </ul>
          <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-5">
            {questions.map((q, i) => {
              const isCurrent = i === index;
              const isAnswered = q.selectedOption !== null;
              const isMarked = q.isMarkedForReview;
              const cls = isMarked
                ? "relative bg-amber text-white"
                : isAnswered
                  ? "bg-brand text-white"
                  : "border border-line-strong bg-surface text-ink";
              return (
                <button
                  key={`${q.id}-${isAnswered ? "a" : "u"}-${isMarked ? "m" : "n"}`}
                  type="button"
                  onClick={() => {
                    setIndex(i);
                    setPaletteOpen(false);
                  }}
                  aria-label={`${T.question(i + 1)}${isMarked ? `, ${T.legendMarked}` : ""}${isAnswered ? `, ${T.legendAnswered}` : `, ${T.legendUnanswered}`}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`tnum relative flex aspect-square min-h-10 items-center justify-center rounded-field text-sm font-semibold ${cls} ${
                    isCurrent ? "outline outline-2 outline-offset-2 outline-ink" : ""
                  } ${isAnswered || isMarked ? "palette-pop" : ""}`}
                >
                  {i + 1}
                  {isMarked && isAnswered && <span className="absolute right-1 bottom-1 size-2 rounded-full bg-brand ring-1 ring-white" aria-hidden />}
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Leave exam: keep going, submit now or discard the attempt */}
      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} title={T.leaveTitle}>
        <p className="text-ink-soft">
          {T.leaveBody} <span className="tnum font-semibold text-ink">{answered}/{total}</span>.
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-field bg-paper p-4 text-center">
          <div>
            <dt className="text-xs text-muted">{T.answered}</dt>
            <dd className="tnum text-lg font-semibold text-brand">{answered}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{T.unanswered}</dt>
            <dd className="tnum text-lg font-semibold">{total - answered}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{T.marked}</dt>
            <dd className="tnum text-lg font-semibold text-amber">{marked}</dd>
          </div>
        </dl>
        <p className={`mt-3 text-center text-xs ${urgent ? "font-semibold text-cherry" : "text-muted"}`}>
          {T.timeLeft} <span className="tnum font-semibold">{mmss(remainingMs)}</span>
        </p>
        {(leaveError || submitError) && <p className="mt-3 text-sm text-cherry">{leaveError || submitError}</p>}
        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            loading={submitting}
            onClick={() => {
              setSubmitError(null);
              setLeaveOpen(false);
              void submit();
            }}
          >
            {T.submitNow}
          </Button>
          <Button variant="secondary" data-autofocus onClick={() => setLeaveOpen(false)}>
            {T.keepGoing}
          </Button>
          <Button variant="danger" loading={discarding} onClick={() => void discardAttempt()}>
            {T.discard}
          </Button>
          <p className="text-center text-xs text-muted">{T.discardHint}</p>
        </div>
      </Modal>

      {/* Screen-reader timer milestones (10 / 5 / 1 minute left) */}
      <span className="sr-only" role="status" aria-live="assertive" aria-atomic="true">
        {timeAnnouncement}
      </span>

      {/* Submit confirmation */}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={T.confirmTitle}>
        <p className="text-ink-soft">
          {T.confirmBody}
          {session.config.marksWrong < 0 ? T.confirmWrong(Math.abs(session.config.marksWrong)) : ""}
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-field bg-paper p-4 text-center">
          <div>
            <dt className="text-xs text-muted">{T.answered}</dt>
            <dd className="tnum text-lg font-semibold text-brand">{answered}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{T.unanswered}</dt>
            <dd className="tnum text-lg font-semibold">{total - answered}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{T.marked}</dt>
            <dd className="tnum text-lg font-semibold text-amber">{marked}</dd>
          </div>
        </dl>
        {submitError && <p className="mt-3 text-sm text-cherry">{submitError}</p>}
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmOpen(false)}>
            {T.keepGoing}
          </Button>
          <Button
            className="flex-1"
            loading={submitting}
            onClick={() => {
              void submit();
            }}
          >
            {T.submit}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
