"use client";

import { Flag } from "lucide-react";
import { hasBengali } from "@/lib/api";
import type { ReviewAnswer } from "@/lib/types";
import { Badge } from "@/components/ui";
import { ExplanationLine, OptionList } from "@/components/OptionList";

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
        <span className={`min-w-0 flex-1 line-clamp-2 text-[15px] font-medium ${hasBengali(answer.question) ? "bn" : ""}`}>{answer.question}</span>
        <Badge tone={tone} className={answer.selectedOption !== null && !answer.isCorrect ? "shake-once" : undefined}>
          {label}
        </Badge>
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

        <div className="mt-3">
          <OptionList options={answer} correctAnswer={answer.correctAnswer} selectedOption={answer.selectedOption} />
        </div>
        <ExplanationLine text={answer.explanation} />

        {children && <div className="mt-4">{children}</div>}
      </div>
    </details>
  );
}
