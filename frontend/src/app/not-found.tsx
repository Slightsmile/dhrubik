"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useLang } from "@/lib/i18n";

const COPY = {
  bn: {
    title: "এই পাতাটি খুঁজে পাওয়া যায়নি।",
    body: "ঠিকানা ভুল থাকতে পারে, অথবা লিংকটির মেয়াদ শেষ হয়ে গেছে।",
    home: "হোমে ফিরুন",
    dashboard: "ড্যাশবোর্ড",
  },
  en: {
    title: "This page doesn't exist.",
    body: "The address may have a typo, or the link has expired.",
    home: "Back to home",
    dashboard: "Dashboard",
  },
} as const;

export default function NotFound() {
  const { lang } = useLang();
  const c = COPY[lang];
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-start justify-center px-6 py-12">
      <Link href="/" aria-label="Dhrubik home">
        <Logo className="h-8" />
      </Link>
      <p className="tnum mt-10 text-sm font-semibold tracking-[0.2em] text-brand-deep">404</p>
      <h1 className="mt-2 text-4xl font-bold tracking-[-0.03em]">{c.title}</h1>
      <p className="mt-2 text-ink-soft">{c.body}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-brand px-5 font-semibold text-white">
          <ArrowLeft className="size-4" aria-hidden /> {c.home}
        </Link>
        <Link href="/dashboard" className="inline-flex min-h-12 items-center rounded-full border border-line-strong bg-surface px-5 font-semibold text-ink">
          {c.dashboard}
        </Link>
      </div>
    </main>
  );
}
