"use client";

import { useEffect, useState } from "react";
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

type ExplainLang = "en" | "bn";

const cacheKey = (questionId: string, selectedOption: Option | null, lang: ExplainLang) =>
  `dhrubik.explain.v1:${questionId}:${selectedOption ?? "none"}:${lang}`;

/**
 * "Explain simply" — a beginner-friendly explanation with an example and a
 * mnemonic, in English or Bangla. Pro-gated; results are cached on the device
 * per question/choice/language so repeat views never hit the AI service again.
 */
/** Reveals text like a streamed response; reduced-motion users see it at once. */
function TypedText({ text, delay = 0 }: { text: string; delay?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let i = 0;
    let interval = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = window.setTimeout(() => setShown(text.length), 0);
      return () => window.clearTimeout(id);
    }
    const start = window.setTimeout(() => {
      setShown(0);
      interval = window.setInterval(() => {
        i += 2;
        setShown(Math.min(text.length, i));
        if (i >= text.length) window.clearInterval(interval);
      }, 16);
    }, delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(interval);
    };
  }, [text, delay]);
  return <span className={shown < text.length ? "typing-cursor" : ""}>{text.slice(0, shown)}</span>;
}

export function ExplainButton({ questionId, selectedOption }: { questionId: string; selectedOption: Option | null }) {
  const { isPro, isAdmin } = useAuth();
  const [state, setState] = useState<State>({ status: "idle" });
  const [lang, setLang] = useState<ExplainLang>("en");

  if (!isPro && !isAdmin) {
    return (
      <Link href="/upgrade" className="flex min-h-12 items-center justify-between gap-3 rounded-field border border-brand/25 bg-brand-soft px-4 text-sm font-semibold text-brand-deep">
        <span className="flex items-center gap-2">
          <Sparkles className="size-4" aria-hidden /> Explain simply with AI
        </span>
        <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs text-white">Pro</span>
      </Link>
    );
  }

  async function load(nextLang: ExplainLang = lang) {
    const key = cacheKey(questionId, selectedOption, nextLang);
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        setState({ status: "done", result: JSON.parse(raw) as AiResult<Explanation> });
        return;
      }
    } catch {
      // Cache unavailable — continue with the network call.
    }
    setState({ status: "loading" });
    try {
      const result = await api.post<AiResult<Explanation>>("/ai/explain", { questionId, selectedOption, language: nextLang });
      try {
        window.localStorage.setItem(key, JSON.stringify(result));
      } catch {
        // Ignore blocked storage; the answer is still shown.
      }
      setState({ status: "done", result });
    } catch (err) {
      setState({ status: "error", message: err instanceof Error ? err.message : "Could not generate an explanation" });
    }
  }

  function changeLang(next: ExplainLang) {
    setLang(next);
    setState({ status: "idle" });
  }

  if (state.status === "done") {
    const { data, note } = state.result;
    const sections = [
      { title: lang === "bn" ? "সহজ কথায়" : "In plain words", text: data.simple },
      { title: lang === "bn" ? "উদাহরণ" : "Example", text: data.example },
      { title: lang === "bn" ? "মনে রাখার কৌশল" : "Memory hook", text: data.mnemonic },
    ];
    return (
      <Card className="border-brand/25 bg-brand-soft/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-deep">
            <Sparkles className="size-4" aria-hidden /> {lang === "bn" ? "সহজ করে ব্যাখ্যা" : "Explained simply"}
          </p>
          <div className="inline-flex rounded-full border border-brand/25 bg-surface p-0.5 text-xs font-semibold">
            {(
              [
                ["en", "EN"],
                ["bn", "বাংলা"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => changeLang(id)}
                aria-pressed={lang === id}
                className={`min-h-10 rounded-full px-2.5 ${lang === id ? "bg-brand text-white" : "text-ink-soft"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <dl className="mt-3 flex flex-col gap-3">
          {sections.map((s, i) => (
            <div key={s.title}>
              <dt className="text-xs font-semibold tracking-[0.14em] text-muted">{s.title.toUpperCase()}</dt>
              <dd className="mt-1 text-base leading-relaxed text-ink">
                <TypedText text={s.text} delay={i * 180} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted">{note}</p>
      </Card>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex rounded-full border border-line-strong bg-surface p-0.5 text-xs font-semibold" role="group" aria-label="Explanation language">
        {(
          [
            ["en", "EN"],
            ["bn", "বাংলা"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => changeLang(id)}
            aria-pressed={lang === id}
            className={`min-h-10 rounded-full px-3 ${lang === id ? "bg-brand text-white" : "text-ink-soft"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <Button variant="secondary" size="sm" loading={state.status === "loading"} onClick={() => void load()}>
        <Sparkles className="size-4" aria-hidden />
        {state.status === "error" ? "Try again" : lang === "bn" ? "বাংলায় সহজ ব্যাখ্যা" : "Explain simply with AI"}
      </Button>
      {state.status === "error" && <span className="text-sm text-cherry">{state.message}</span>}
    </div>
  );
}
