import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-start justify-center px-6 py-12">
      <Link href="/" aria-label="Dhrubik home">
        <Logo className="h-8" />
      </Link>
      <p className="tnum mt-10 text-sm font-semibold tracking-[0.2em] text-moss-deep">404</p>
      <h1 className="mt-2 text-4xl font-bold tracking-[-0.03em]">এই পাতাটি খুঁজে পাওয়া যায়নি।</h1>
      <p className="mt-2 text-ink-soft">This page doesn&apos;t exist — maybe the link expired or the address has a typo.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 font-semibold text-white">
          <ArrowLeft className="size-4" aria-hidden /> হোমে ফিরুন
        </Link>
        <Link href="/dashboard" className="inline-flex min-h-12 items-center rounded-full border border-line-strong bg-surface px-5 font-semibold text-ink">
          ড্যাশবোর্ড
        </Link>
      </div>
    </main>
  );
}
