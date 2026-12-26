"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { buttonClasses } from "@/components/ui";

const POINTS = [
  {
    n: "01",
    title: "Real exam conditions",
    body: "A 100-question Full Mock on a 60-minute server-side clock, or a 50-question Quick Run for the commute. Negative marking (+1 / −0.5) and a 40% pass line, exactly like the preliminary.",
  },
  {
    n: "02",
    title: "A vault that remembers",
    body: "Every wrong or skipped question lands in your Mistake Vault. Retry them until you get each one right, then it is marked mastered.",
  },
  {
    n: "03",
    title: "An AI coach on your results",
    body: "Plain-language explanations for the questions you missed, and a 7-day study plan built from your subject and topic accuracy.",
  },
];

export default function Home() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authed") router.replace("/dashboard");
  }, [status, router]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-6 py-8 md:py-12">
      <header className="flex items-baseline gap-3">
        <span className="text-lg font-bold tracking-[0.18em]">MARKORA</span>
        <span className="text-sm text-muted">BCS Preliminary practice</span>
      </header>

      <section className="flex flex-1 flex-col justify-center py-16 md:py-24">
        <p className="mb-4 text-sm font-medium text-moss">Bangla and English · mobile-first</p>
        <h1 className="max-w-3xl text-[2.5rem] font-bold leading-[1.05] tracking-[-0.03em] md:text-7xl">
          Practice the BCS Preliminary like it&apos;s the real thing.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
          Full mocks, a quick run for the commute, a Mistake Vault that never forgets, and an AI coach that turns your
          results into next week&apos;s study plan.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/register" className={buttonClasses("primary", "lg")}>
            Create a free account <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/login" className={buttonClasses("secondary", "lg")}>
            Log in
          </Link>
        </div>
      </section>

      <section className="grid gap-px border-t border-line bg-line md:grid-cols-3">
        {POINTS.map((p) => (
          <div key={p.n} className="bg-paper p-6 md:p-8">
            <span className="tnum text-sm font-semibold text-muted">{p.n}</span>
            <h2 className="mt-3 text-xl font-semibold tracking-tight">{p.title}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{p.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
