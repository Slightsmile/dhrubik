"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, RotateCcw, Target, Timer, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/Logo";

/** Copy fragment the hero stack needs (subset of the landing COPY object). */
export type HeroStackCopy = {
  lang: "bn" | "en";
  mockLabel: string;
  mockQ: string;
  mockOptions: readonly string[];
  mockPalette: string;
  mockCorrect: string;
  mockWrong: string;
  mockTryAgain: string;
  mockExplanation: string;
  mockCta: string;
  explainLabel: string;
  resultTitle: string;
  resultScore: string;
  resultMeta: string;
  resultWeak: string;
  resultRetry: string;
};

/**
 * Three stacked exam-paper cards in CSS 3D; the front card is the live,
 * answerable mock question. The scene tilts ±8° toward the pointer through a
 * damped spring; low-end and reduced-motion devices get the static stack.
 */
export function HeroStack({ copy }: { copy: HeroStackCopy }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const raf = useRef(0);
  const [seconds, setSeconds] = useState(42 * 60 + 17);
  const [selected, setSelected] = useState<number | null>(null);
  const touched = useRef(false);
  const correctIndex = 2;
  const isCorrect = selected === correctIndex;

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((value) => (value > 0 ? value - 1 : 42 * 60 + 17)), 1000);
    return () => window.clearInterval(id);
  }, []);

  // After a beat, the demo picks the right option on its own unless the visitor already clicked.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => {
      if (!touched.current) setSelected(correctIndex);
    }, 1400);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if ((navigator.hardwareConcurrency ?? 8) <= 4 || nav.connection?.saveData) return;

    const step = () => {
      current.current.x += (target.current.x - current.current.x) * 0.1;
      current.current.y += (target.current.y - current.current.y) * 0.1;
      el.style.transform = `rotateX(${3 - current.current.y}deg) rotateY(${-7 + current.current.x}deg)`;
      raf.current = 0;
      if (Math.abs(current.current.x - target.current.x) > 0.04 || Math.abs(current.current.y - target.current.y) > 0.04) {
        raf.current = requestAnimationFrame(step);
      }
    };
    const kick = () => {
      if (!raf.current) raf.current = requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      target.current = { x: Math.max(-8, Math.min(8, nx * 16)), y: Math.max(-8, Math.min(8, ny * 16)) };
      kick();
    };
    const onLeave = () => {
      target.current = { x: 0, y: 0 };
      kick();
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="hero-stage relative pt-8 pb-14 sm:pt-10">
        <div aria-hidden className="omr-dots pointer-events-none absolute inset-0">
          {/* 100 numbered bubbles, like a Full Mock answer sheet behind the stack. */}
          <div className="omr-sheet">
            {Array.from({ length: 100 }, (_, i) => (
              <span key={i} className="omr-bubble">
                {i + 1}
              </span>
            ))}
          </div>
        </div>
        <div ref={sceneRef} className="hero-scene relative">
          {/* Back layer: palette-grid card */}
          <div className="hero-layer-back absolute top-12 left-0 hidden w-[56%] lg:block rounded-card border border-line bg-paper p-3 text-ink shadow-[0_18px_40px_-24px_rgba(2,24,97,0.4)]" aria-hidden>
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-muted">{copy.mockPalette}</span>
            </div>
            <div className="mt-2 grid grid-cols-8 gap-[3px]">
              {Array.from({ length: 32 }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "aspect-square rounded-full",
                    i < 18 && "motion-palette-cell",
                    i === 3
                      ? "bg-amber"
                      : i === 11
                        ? "bg-brand ring-1 ring-amber ring-inset"
                        : i < 18
                          ? "bg-brand/85"
                          : "border border-line-strong",
                  )}
                  style={i < 18 ? { animationDelay: `${i * 28}ms` } : undefined}
                />
              ))}
            </div>
          </div>

          {/* Mid layer: result card */}
          <div className="hero-layer-mid absolute top-12 right-0 hidden w-[58%] lg:block rounded-card border border-line bg-surface p-4 text-right text-ink shadow-[0_18px_40px_-24px_rgba(2,24,97,0.4)]" aria-hidden>
            <div className="flex items-center justify-end gap-2">
              <span className="text-xs font-semibold text-muted">{copy.resultTitle}</span>
              <Target className="hidden size-4 shrink-0 text-brand-deep xl:block" />
            </div>
            <div className="mt-1.5">
              <span className="tnum font-display text-2xl font-bold xl:text-3xl">{copy.resultScore}</span>
              <p className="hidden text-xs font-semibold text-brand-deep xl:block">{copy.resultMeta}</p>
            </div>
            <div className="mt-3 flex flex-col items-end gap-1.5">
              {[76, 52, 31].map((w, i) => (
                <div key={w} className="flex w-full items-center gap-2">
                  <span className="h-1.5 w-9 shrink-0 rounded-full bg-line" />
                  <span className={cn("h-1.5 rounded-full", i === 0 ? "bg-brand" : i === 1 ? "bg-amber" : "bg-cherry")} style={{ width: `${w}%`, maxWidth: `${w}%` }} />
                </div>
              ))}
            </div>
            <p className="mt-2.5 hidden items-center justify-end gap-1 text-xs font-semibold text-brand-deep xl:flex">
              <RotateCcw className="size-3" /> {copy.resultRetry}
            </p>
          </div>

          {/* Front layer: the live answerable mock card */}
          <div className="hero-layer-front relative mx-auto w-[86%] sm:w-[78%] lg:w-[74%]">
            <div className="overflow-hidden rounded-card border border-line bg-surface text-ink">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <Logo className="h-5" />
                  <span className="hidden text-xs font-medium text-muted sm:inline">{copy.mockLabel}</span>
                </div>
                <span className="tnum inline-flex min-h-10 items-center gap-1.5 rounded-full bg-cherry-soft px-3 text-sm font-semibold text-cherry">
                  <span className="live-blink" aria-hidden />
                  <Timer className="size-4" aria-hidden />
                  {`${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`}
                </span>
              </div>
              <div className="flex flex-col gap-3.5 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-brand-deep">
                    {copy.lang === "bn" ? "বাংলা ভাষা ও সাহিত্য" : "Bangla Language & Literature"}
                  </span>
                  <span className="tnum text-sm text-muted">18 / 100</span>
                </div>
                <p className="bn text-lg font-semibold">{copy.mockQ}</p>
                <ul className="flex flex-col gap-2">
                  {copy.mockOptions.map((option, i) => {
                    const revealCorrect = selected !== null && i === correctIndex;
                    const revealWrong = selected === i && i !== correctIndex;
                    const chosen = selected === i;
                    return (
                      <li key={option}>
                        <button
                          type="button"
                          onClick={() => {
                            touched.current = true;
                            setSelected(i);
                          }}
                          aria-pressed={chosen}
                          className={cn(
                            "flex min-h-12 w-full items-center gap-3 rounded-field border px-3 text-left text-sm transition-[border-color,background-color,transform] duration-150 active:scale-[0.99]",
                            revealCorrect ? "border-brand bg-brand-soft" : revealWrong ? "border-cherry bg-cherry-soft" : "border-line-strong hover:border-ink",
                          )}
                        >
                          <span className="omr-bubble" data-filled={revealCorrect || revealWrong} data-tone={revealCorrect ? "brand" : revealWrong ? "cherry" : undefined}>
                            <span>{["A", "B", "C", "D"][i]}</span>
                          </span>
                          <span className="bn flex-1">{option}</span>
                          {revealCorrect && <Check className="size-4 text-brand-deep" aria-hidden />}
                          {revealWrong && <X className="size-4 text-cherry" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {selected !== null && (
                  <div role="status" className={cn("rounded-field border p-3 text-sm", isCorrect ? "border-brand/40 bg-brand-soft/60" : "border-cherry/30 bg-cherry-soft/60")}>
                    <p className={cn("font-semibold", isCorrect ? "text-brand-deep" : "text-cherry")}>{isCorrect ? copy.mockCorrect : copy.mockWrong}</p>
                    <p className="mt-1 text-ink-soft">
                      <span className="font-semibold text-ink">{copy.explainLabel} </span>
                      {copy.mockExplanation}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {!isCorrect && (
                        <button type="button" onClick={() => setSelected(null)} className="text-xs font-semibold text-ink underline underline-offset-4">
                          {copy.mockTryAgain}
                        </button>
                      )}
                      <Link href="/register" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-deep underline underline-offset-4">
                        {copy.mockCta} <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
