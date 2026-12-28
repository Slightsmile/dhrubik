"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LangToggle, useLang } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/pricing";

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: { bn: string; en: string };
  updated: { bn: string; en: string };
  children: React.ReactNode;
}) {
  const { lang } = useLang();
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 md:py-14">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" aria-label="Dhrubik home">
          <Logo className="h-8" />
        </Link>
        <LangToggle />
      </div>
      <h1 className="mt-8 text-3xl font-bold tracking-[-0.03em] md:text-4xl">
        {title.bn.includes(title.en) ? title.bn : `${title.bn} / ${title.en}`}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {updated.bn}
        {updated.en !== updated.bn ? ` · ${updated.en}` : ""}
      </p>
      <div className="mt-8 flex flex-col gap-6 text-[15px] leading-relaxed text-ink-soft [&_h2]:mt-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-1">
        {children}
      </div>
      <p className="mt-10 border-t border-line pt-6 text-sm text-muted">
        {lang === "bn" ? "প্রশ্ন আছে?" : "Questions?"}{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-ink underline underline-offset-4">
          {SUPPORT_EMAIL}
        </a>
      </p>
      <Link href="/" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-moss-deep underline underline-offset-4">
        {lang === "bn" ? "← Dhrubik-এ ফিরুন" : "← Back to Dhrubik"}
      </Link>
    </main>
  );
}
