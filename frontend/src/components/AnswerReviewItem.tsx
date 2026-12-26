"use client";

import { Check, Flag, X } from "lucide-react";
import { hasBengali } from "@/lib/api";
import type { Option, ReviewAnswer } from "@/lib/types";
import { Badge } from "@/components/ui";

const OPTIONS: Option[] = ["A", "B", "C", "D"];

function statusOf(a: ReviewAnswer): { label: string; tone: "neutral" | "moss" | "cherry" } {
  if (a.selectedOption === null) return { label: "Skipped", tone: "neutral" };
  return a.isCorrect ? { label: "Correct", tone: "moss" } : { label: "Wrong", tone: "cherry" };
}

/** One question in the results review: your answer, the right one, and why. */
export function AnswerReviewItem({ answer, children }: { answer: ReviewAnswer; children?: React.ReactNode }) {
  const { label, tone } = statusOf(answer);
  return (
    <details className="border-b border-line px-4 py-3 last:border-b-0 open:bg-paper/60">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-1 [&::-webkit-details-marker]:hidden">
        <span className="tnum w-8 shrink-0 text-sm font-semibold text-muted">Q{answer.position + 1}</span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{answer.question}</span>
        <Badge tone={tone}>{label}</Badge>
      </summary>

      <div className="pt-3 pb-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge>{answer.subject}</Badge>
          <Badge tone="neutral">{answer.topic}</Badge>
          {answer.isPlaceholder && <Badge tone="amber">Sample question</Badge>}
          {answer.isMarkedForReview && (
            <Badge tone="amber">
              <Flag className="size-3" aria-hidden /> Marked
            </Badge>
          )}
        </div>

        <ul className="mt-3 flex flex-col gap-1.5">
          {OPTIONS.map((opt) => {
            const isCorrect = answer.correctAnswer === opt;
            const isSelected = answer.selectedOption === opt;
            return (
              <li
                key={opt}
                className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[15px] ${
                  isCorrect ? "border-moss bg-moss-soft" : isSelected ? "border-cherry bg-cherry-soft" : "border-line bg-surface"
                }`}
              >
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCorrect ? "bg-moss text-white" : isSelected ? "bg-cherry text-white" : "bg-paper text-ink"
                  }`}
                >
                  {opt}
                </span>
                <span className={hasBengali(answer[`option${opt}` as const]) ? "bn" : ""}>{answer[`option${opt}` as const]}</span>
                {isCorrect && <Check className="ml-auto size-4 shrink-0 text-moss" aria-label="Correct answer" />}
                {isSelected && !isCorrect && <X className="ml-auto size-4 shrink-0 text-cherry" aria-label="Your answer" />}
              </li>
            );
          })}
        </ul>

        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          <span className="font-semibold text-ink">Why: </span>
          <span className={hasBengali(answer.explanation) ? "bn" : ""}>{answer.explanation}</span>
        </p>

        {children && <div className="mt-3">{children}</div>}
      </div>
    </details>
  );
}
