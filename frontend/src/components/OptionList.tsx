"use client";

import { Check, X } from "lucide-react";
import { hasBengali } from "@/lib/api";
import type { Option } from "@/lib/types";

const OPTIONS: Option[] = ["A", "B", "C", "D"];

export interface OptionText {
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
}

/** Read-only option list: the answer key in green, the chosen wrong answer in red. */
export function OptionList({ options, correctAnswer, selectedOption = null }: { options: OptionText; correctAnswer: Option; selectedOption?: Option | null }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {OPTIONS.map((opt) => {
        const isCorrect = correctAnswer === opt;
        const isSelected = selectedOption === opt;
        const text = options[`option${opt}` as const];
        return (
          <li
            key={opt}
            className={`flex min-h-11 items-center gap-2 rounded-field border px-3 text-base ${
              isCorrect ? "border-brand bg-brand-soft" : isSelected ? "border-cherry bg-cherry-soft" : "border-line bg-surface"
            }`}
          >
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                isCorrect ? "bg-brand text-white" : isSelected ? "bg-cherry text-white" : "bg-paper text-ink"
              }`}
            >
              {opt}
            </span>
            <span className={hasBengali(text) ? "bn" : ""}>{text}</span>
            {isCorrect && <Check className="ml-auto size-4 shrink-0 text-brand" aria-label="Correct answer" />}
            {isSelected && !isCorrect && <X className="ml-auto size-4 shrink-0 text-cherry" aria-label="Your answer" />}
          </li>
        );
      })}
    </ul>
  );
}

/** "Why: …" explanation block, in the Bangla font when needed. */
export function ExplanationLine({ text }: { text: string }) {
  return (
    <div className="mt-3 rounded-field bg-paper px-3 py-2.5">
      <p className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Why</p>
      <p className={`mt-1 text-sm leading-relaxed text-ink-soft ${hasBengali(text) ? "bn" : ""}`}>{text}</p>
    </div>
  );
}
