"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { useLang, LangToggle } from "@/lib/i18n";
import { api, ApiError } from "@/lib/api";
import { SUPPORT_EMAIL } from "@/lib/pricing";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

const COPY = {
  bn: {
    title: "পাসওয়ার্ড ভুলে গেছেন?",
    sub: "আপনার অ্যাকাউন্টের ইমেইল লিখুন — একটি রিসেট লিংক পাঠাব।",
    email: "ইমেইল",
    submit: "রিসেট লিংক পাঠান",
    sending: "পাঠানো হচ্ছে…",
    doneTitle: "ইমেইল দেখুন",
    doneBody:
      "যদি এই ইমেইলে কোনো অ্যাকাউন্ট থাকে, আমরা একটি পাসওয়ার্ড-রিসেট লিংক পাঠিয়েছি। লিংকটি ৩০ মিনিট পর্যন্ত বৈধ এবং একবারই ব্যবহার করা যায়। ইমেইল না পেলে স্প্যাম ফোল্ডার দেখুন বা সাপোর্টে লিখুন।",
    devLink: "ডেভেলপমেন্ট মোড: রিসেট লিংক খুলুন",
    mail: "সাপোর্টে ইমেইল করুন",
    back: "লগ ইনে ফিরে যান",
  },
  en: {
    title: "Forgot your password?",
    sub: "Enter your account email and we'll send you a reset link.",
    email: "Email",
    submit: "Send reset link",
    sending: "Sending…",
    doneTitle: "Check your email",
    doneBody:
      "If an account exists for that email, we've sent a password-reset link. The link is valid for 30 minutes and can be used once. If it doesn't arrive, check your spam folder or write to support.",
    devLink: "Development mode: open the reset link",
    mail: "Email support",
    back: "Back to log in",
  },
} as const;

export default function ForgotPasswordPage() {
  const { lang } = useLang();
  const c = COPY[lang];
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ devResetUrl?: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await api.post<{ ok: boolean; devResetUrl?: string }>("/auth/forgot-password", { email: email.trim() });
      setDone({ devResetUrl: res.devResetUrl });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send the reset email. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" aria-label="Dhrubik home">
          <Logo className="h-8" />
        </Link>
        <LangToggle />
      </div>
      <h1 className="mt-8 text-3xl font-bold tracking-[-0.03em]">{c.title}</h1>
      <p className="mt-2 text-ink-soft">{c.sub}</p>

      {done ? (
        <div className="mt-8 rounded-card border border-line bg-surface p-5">
          <p className="flex items-center gap-2 font-semibold text-brand-deep">
            <Mail className="size-5" aria-hidden /> {c.doneTitle}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{c.doneBody}</p>
          {done.devResetUrl && (
            <a href={done.devResetUrl} className="mt-4 block break-all text-sm font-semibold text-brand underline underline-offset-4">
              {c.devLink}
            </a>
          )}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Password reset — Dhrubik")}&body=${encodeURIComponent(`My account email: ${email}`)}`}
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-semibold text-ink"
          >
            <Mail className="size-4" aria-hidden /> {c.mail} ({SUPPORT_EMAIL})
          </a>
        </div>
      ) : (
        <form className="mt-8 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          <Field label={c.email}>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              className={inputClass(!!error)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          {error && <p className="text-sm text-cherry">{error}</p>}
          <Button type="submit" size="lg" className="w-full" loading={sending}>
            {sending ? c.sending : c.submit}
          </Button>
        </form>
      )}

      <Link href="/login" className="mt-6 text-sm font-semibold text-ink underline underline-offset-4">
        {c.back}
      </Link>
    </main>
  );
}
