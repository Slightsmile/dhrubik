"use client";

import { useCallback, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { DailyAnswerResponse, DailyResponse, Option } from "@/lib/types";
import { Badge, Button, Card } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { useLang } from "@/lib/i18n";

const OPTIONS: Option[] = ["A", "B", "C", "D"];

/**
 * Question of the day: one question per Dhaka day, answer revealed after the
 * first attempt. Counts toward the study streak.
 */
export function DailyQuestionCard({ onAnswered }: { onAnswered?: (streak: number) => void }) {
  const { lang } = useLang();
  const t = (bn: string, en: string) => (lang === "bn" ? bn : en);
  const source = useCallback(() => api.get<DailyResponse>("/daily"), []);
  const { data, error, loading, reload } = useFetch(source);
  const [picked, setPicked] = useState<Option | null>(null);
  const [reveal, setReveal] = useState<DailyAnswerResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (loading) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted">{t("আজকের প্রশ্ন লোড হচ্ছে…", "Loading today's question…")}</p>
      </Card>
    );
  }
  if (error || !data) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted">{t("আজকের প্রশ্ন এখন পাওয়া যাচ্ছে না।", "Today's question isn't available right now.")}</p>
      </Card>
    );
  }

  const revealed = reveal ?? data.answered;
  const correct = reveal ? reveal.correctAnswer : data.answered?.correctAnswer;
  // Whichever answer the user actually gave (POST result, else the stored one).
  const userPick = reveal ? (reveal.isCorrect ? reveal.correctAnswer : picked) : data.answered?.selectedOption;
  const showWrong = Boolean(revealed) && userPick !== undefined && userPick !== correct;

  async function submit() {
    if (!picked) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.post<DailyAnswerResponse>("/daily/answer", { selectedOption: picked });
      setReveal(res);
      onAnswered?.(res.streak);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t("উত্তর পাঠানো যায়নি।", "Could not submit your answer."));
      void reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          {t("আজকের প্রশ্ন", "Question of the day")}
        </h2>
        <Badge tone="brand">{t(`${data.streak} দিনের স্ট্রিক`, `${data.streak}-day streak`)}</Badge>
      </div>
      <p className="mt-1 text-xs text-muted">
        {data.question.subject} · {data.question.topic}
      </p>
      <p className="mt-3 font-medium">{data.question.question}</p>

      <div className="mt-3 flex flex-col gap-2">
        {OPTIONS.map((o) => {
          const label = data.question[`option${o}` as "optionA"];
          const isChosen = !revealed && picked === o;
          const isRight = Boolean(revealed) && correct === o;
          const isWrongPick = showWrong && userPick === o;
          return (
            <button
              key={o}
              type="button"
              disabled={Boolean(revealed) || busy}
              onClick={() => setPicked(o)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                isRight
                  ? "border-brand bg-brand-soft text-brand-deep"
                  : isWrongPick
                    ? "border-cherry/40 bg-cherry/5 text-cherry"
                    : isChosen
                      ? "border-brand bg-surface text-ink"
                      : "border-line bg-surface text-ink hover:border-brand/40"
              }`}
            >
              <span className="tnum w-4 shrink-0 font-semibold">{o}</span>
              <span className="min-w-0 flex-1">{label}</span>
              {isRight && <CheckCircle2 className="size-4 shrink-0" aria-hidden />}
              {isWrongPick && <XCircle className="size-4 shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>

      {revealed ? (
        <p className="mt-3 rounded-lg bg-surface p-3 text-sm text-ink-soft">
          {t("ব্যাখ্যা: ", "Why: ")}
          {reveal ? reveal.explanation : data.answered?.explanation}
        </p>
      ) : (
        <Button className="mt-3 w-full sm:w-auto" disabled={!picked} loading={busy} onClick={() => void submit()}>
          {t("উত্তর দিন", "Submit answer")}
        </Button>
      )}
      {notice && <p className="mt-2 text-sm text-cherry">{notice}</p>}
    </Card>
  );
}
