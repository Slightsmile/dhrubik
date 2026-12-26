"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Brain, Check, Flag, Lock, RotateCcw, Timer, Zap } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { buttonClasses } from "@/components/ui";

const MODES = [
  {
    icon: BookOpen,
    name: "Full Mock",
    meta: "100 questions · 60 minutes",
    body: "The whole preliminary paper in one sitting, with the same negative marking and pass line as the real thing.",
  },
  {
    icon: Zap,
    name: "Quick Run",
    meta: "50 questions · 30 minutes",
    body: "A shorter session for a commute or a free period. Same rules, less time.",
  },
  {
    icon: RotateCcw,
    name: "Mistake Vault",
    meta: "Your own wrong answers",
    body: "Everything you missed comes back until you get it right. Master a question and it leaves the vault.",
  },
] as const;

const FEATURES = [
  {
    icon: Timer,
    title: "A clock you can't argue with",
    body: "The timer lives on the server. Refresh, lose signal, close the tab — your answers are saved and the exam ends exactly when it should.",
  },
  {
    icon: Brain,
    title: "An AI coach on your results",
    body: "A plain-language explanation for every question you missed, and a seven-day study plan built from your weakest subjects and topics.",
  },
  {
    icon: Flag,
    title: "Built for the phone in your pocket",
    body: "Question palette, mark-for-review and one-tap answering, sized for a thumb. Bangla and English throughout.",
  },
] as const;

const STEPS = [
  ["Create a free account", "Thirty seconds, no card. Pick your target BCS batch so your plan fits."],
  ["Sit a mock or a quick run", "Answer, flag what you're unsure of, and let the clock run. It submits itself when time is up."],
  ["Learn from what you missed", "See your score by subject and topic, retry your mistakes, and follow the AI study plan."],
] as const;

const RULES = [
  ["100", "questions in a full mock"],
  ["60", "minutes on the clock"],
  ["+1 / −0.5", "marks right and wrong"],
  ["40%", "to pass"],
] as const;

const PLANS = [
  {
    name: "Free",
    note: "For trying it out",
    items: ["One Full Mock every day", "One Quick Run every day", "Scores by subject and topic"],
    cta: { label: "Create a free account", href: "/register", className: "" },
    featured: false,
  },
  {
    name: "Pro",
    note: "For the run-up to exam day",
    items: ["Unlimited mocks and quick runs", "Mistake Vault retries", "AI explanations and study plans"],
    cta: { label: "Go Pro", href: "/upgrade", className: "bg-white text-ink hover:bg-white/90" },
    featured: true,
  },
] as const;

const NAV = [
  ["Modes", "#modes"],
  ["Features", "#features"],
  ["How it works", "#how"],
  ["Plans", "#plans"],
] as const;

const PREVIEW_OPTIONS = ["জসীমউদ্‌দীন", "কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "জীবনানন্দ দাশ"];

/** A still frame of the exam screen, built in CSS so it always matches the real UI. */
function ExamPreview() {
  return (
    <div className="rounded-card border border-line bg-surface shadow-[0_24px_60px_-24px_rgba(13,18,16,0.35)]">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="font-bold tracking-tight">Dhrubik</span>
          <span className="hidden text-xs font-medium text-muted sm:inline">Full Mock</span>
        </div>
        <span className="tnum inline-flex min-h-9 items-center gap-1.5 rounded-full bg-cherry-soft px-3 text-sm font-semibold text-cherry">
          <Timer className="size-4" aria-hidden /> 42:17
        </span>
      </div>

      <div className="grid gap-px bg-line md:grid-cols-[1fr_7rem]">
        <div className="flex flex-col gap-4 bg-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-moss-deep">Bangla Language &amp; Literature</span>
            <span className="tnum text-sm text-muted">18 / 100</span>
          </div>
          <p className="bn text-lg font-semibold">‘গীতাঞ্জলি’ কাব্যগ্রন্থের রচয়িতা কে?</p>
          <ul className="flex flex-col gap-2">
            {PREVIEW_OPTIONS.map((option, i) => (
              <li
                key={option}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 text-sm ${
                  i === 2 ? "border-moss bg-moss-soft" : "border-line-strong"
                }`}
              >
                <span className="tnum font-semibold text-muted">{["A", "B", "C", "D"][i]}</span>
                <span className="bn flex-1">{option}</span>
                {i === 2 && <Check className="size-4 text-moss-deep" aria-hidden />}
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden flex-col gap-2 border-l border-line bg-paper p-3 md:flex">
          <span className="text-xs font-semibold text-muted">Palette</span>
          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                className={`tnum flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold ${
                  i === 5 ? "bg-amber-soft text-amber" : i < 17 ? "bg-moss text-white" : "border border-line-strong text-muted"
                }`}
              >
                {i + 1}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authed") router.replace("/dashboard");
  }, [status, router]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-xl font-bold tracking-tight">Dhrubik</span>
          <span className="hidden text-xs font-medium text-muted sm:inline">BCS Preliminary</span>
        </Link>
        <nav aria-label="Landing" className="hidden items-center gap-6 md:flex">
          {NAV.map(([label, href]) => (
            <a key={href} href={href} className="text-sm font-medium text-ink-soft hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className={buttonClasses("ghost", "sm")}>
            Log in
          </Link>
          <Link href="/register" className={buttonClasses("primary", "sm")}>
            Start free
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pt-10 pb-16 md:grid-cols-[1.05fr_1fr] md:pt-16 md:pb-24">
        <div>
          <p className="bn text-moss-deep">বিসিএস প্রিলিমিনারি</p>
          <h1 className="mt-3 text-[2.75rem] leading-[1.02] font-bold tracking-[-0.035em] md:text-6xl">
            Practice the BCS Preliminary like it&apos;s the real thing.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-soft">
            Timed mocks, a quick run for the commute, a vault that remembers every mistake, and an AI coach that turns
            your results into next week&apos;s study plan.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className={buttonClasses("primary", "lg")}>
              Create a free account <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a href="#how" className={buttonClasses("secondary", "lg")}>
              See how it works
            </a>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <Lock className="size-4" aria-hidden /> Free forever for one mock a day. No card needed.
          </p>
        </div>
        <ExamPreview />
      </section>

      {/* Exam rules strip */}
      <section aria-label="Exam format" className="border-y border-line">
        <dl className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-px bg-line md:grid-cols-4">
          {RULES.map(([value, label]) => (
            <div key={label} className="bg-surface px-6 py-6">
              <dt className="tnum text-3xl font-bold tracking-tight md:text-4xl">{value}</dt>
              <dd className="mt-1 text-sm text-muted">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Modes */}
      <section id="modes" className="scroll-mt-8 border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
          <p className="text-sm font-semibold text-moss-deep">Three ways to practice</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">Sit the full paper, or chip away at it.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {MODES.map((m) => (
              <div key={m.name} className="rounded-card border border-line bg-surface p-6">
                <span className="flex size-11 items-center justify-center rounded-full bg-moss-soft text-moss-deep">
                  <m.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-xl font-semibold tracking-tight">{m.name}</h3>
                <p className="tnum mt-1 text-sm font-medium text-muted">{m.meta}</p>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{m.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-8 bg-ink text-white">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
          <p className="text-sm font-semibold text-[#7fd1a6]">Why Dhrubik</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">Serious about the exam, so you can be too.</h2>
          <div className="mt-10 grid gap-px md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="border-t border-white/15 py-6 md:border-t-0 md:px-6 md:py-2 first:md:pl-0 last:md:pr-0">
                <f.icon className="size-6" aria-hidden />
                <h3 className="mt-4 text-xl font-semibold tracking-tight">{f.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/70">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-8 border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
          <h2 className="max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">From sign-up to a study plan in one sitting.</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex gap-4 md:flex-col md:gap-3">
                <span className="tnum flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-sm font-semibold">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="scroll-mt-8 border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
          <p className="text-sm font-semibold text-moss-deep">Plans</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">Start free. Go Pro when the exam gets close.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={`flex flex-col rounded-card border p-6 md:p-8 ${p.featured ? "border-ink bg-ink text-white" : "border-line bg-surface"}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="text-2xl font-bold tracking-tight">{p.name}</h3>
                  {p.featured && <span className="rounded-full bg-moss px-2.5 py-0.5 text-xs font-semibold">Unlimited</span>}
                </div>
                <p className={`mt-2 ${p.featured ? "text-white/70" : "text-ink-soft"}`}>{p.note}</p>
                <ul className="mt-6 flex flex-col gap-3">
                  {p.items.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[15px]">
                      <Check className={`mt-0.5 size-4 shrink-0 ${p.featured ? "text-[#7fd1a6]" : "text-moss-deep"}`} aria-hidden />
                      <span className={p.featured ? "text-white/90" : ""}>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-8">
                  <Link href={p.cta.href} className={buttonClasses(p.featured ? "primary" : "secondary", "lg", `w-full ${p.cta.className}`)}>
                    {p.cta.label}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-6 py-16 md:flex-row md:items-center md:justify-between md:py-24">
          <div>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Your next mock is waiting.</h2>
            <p className="bn mt-3 text-ink-soft">আজই শুরু করুন — প্রথম দিনের মক পরীক্ষা সম্পূর্ণ ফ্রি।</p>
          </div>
          <Link href="/register" className={buttonClasses("primary", "lg")}>
            Create a free account <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <footer className="mt-auto border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            <span className="font-bold tracking-tight text-ink">Dhrubik</span> · BCS Preliminary practice
          </span>
          <span>Bangla and English · Built for mobile</span>
        </div>
      </footer>
    </div>
  );
}
