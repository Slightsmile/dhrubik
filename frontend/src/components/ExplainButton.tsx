"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import type { AiResult, Explanation, Option } from "@/lib/types";
import { Button, Card } from "@/components/ui";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; result: AiResult<Explanation> }
  | { status: "error"; message: string };

/**
 * "Explain simply with AI" — a beginner-friendly explanation with an example
 * and a mnemonic. Pro-gated: Free users see a clean upgrade prompt instead.
 */
export function ExplainButton({ questionId, selectedOption }: { questionId: string; selectedOption: Option | null }) {
  const { isPro, isAdmin } = useAuth();
  const [state, setState] = useState<State>({ status: "idle" });

  if (!isPro && !isAdmin) {
    return (
      <Link href="/upgrade" className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-moss/25 bg-moss-soft px-4 text-sm font-semibold text-moss-deep">
        <span className="flex items-center gap-2">
          <Sparkles className="size-4" aria-hidden /> Explain simply with AI
        </span>
        <span className="rounded-full bg-moss px-2.5 py-0.5 text-xs text-white">Pro</span>
      </Link>
    );
  }

  async function load() {
    setState({ status: "loading" });
    try {
      const result = await api.post<AiResult<Explanation>>("/ai/explain", { questionId, selectedOption });
      setState({ status: "done", result });
    } catch (err) {
      setState({ status: "error", message: err instanceof Error ? err.message : "Could not generate an explanation" });
    }
  }

  if (state.status === "done") {
    const { data, note } = state.result;
    const sections = [
      { title: "In plain words", text: data.simple },
      { title: "Example", text: data.example },
      { title: "Memory hook", text: data.mnemonic },
    ];
    return (
      <Card className="border-moss/25 bg-moss-soft/60 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-moss-deep">
          <Sparkles className="size-4" aria-hidden /> Explained simply
        </p>
        <dl className="mt-3 flex flex-col gap-3">
          {sections.map((s) => (
            <div key={s.title}>
              <dt className="text-xs font-semibold tracking-[0.14em] text-muted">{s.title.toUpperCase()}</dt>
              <dd className="mt-1 text-[15px] leading-relaxed text-ink">{s.text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted">{note}</p>
      </Card>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" size="sm" loading={state.status === "loading"} onClick={() => void load()}>
        <Sparkles className="size-4" aria-hidden />
        {state.status === "error" ? "Try again" : "Explain simply with AI"}
      </Button>
      {state.status === "error" && <span className="text-sm text-cherry">{state.message}</span>}
    </div>
  );
}
