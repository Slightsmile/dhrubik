"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { useLang, LangToggle } from "@/lib/i18n";
import { SUPPORT_EMAIL } from "@/lib/pricing";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

const COPY = {
  bn: {
    title: "পাসওয়ার্ড ভুলে গেছেন?",
    sub: "আপনার অ্যাকাউন্টের ইমেইল লিখুন — রিসেট করতে আমরা সাহায্য করব।",
    email: "ইমেইল",
    submit: "সাহায্য চান",
    doneTitle: "ইমেইলটি পেয়েছি",
    doneBody:
      "এই মুহূর্তে স্বয়ংক্রিয় পাসওয়ার্ড-রিসেট ইমেইল চালু নেই। উপরের ইমেইল থেকে আমাদের লিখুন, আমরা আপনার অ্যাকাউন্ট যাচাই করে একটি নতুন পাসওয়ার্ড সেট করতে সাহায্য করব।",
    mail: "সাপোর্টে ইমেইল করুন",
    back: "লগ ইনে ফিরে যান",
  },
  en: {
    title: "Forgot your password?",
    sub: "Enter your account email and we'll help you reset it.",
    email: "Email",
    submit: "Get help",
    doneTitle: "We have your email",
    doneBody:
      "Automatic password-reset emails aren't live yet. Write to us from the email you entered and we'll verify your account and help you set a new password.",
    mail: "Email support",
    back: "Back to log in",
  },
} as const;

export default function ForgotPasswordPage() {
  const { lang } = useLang();
  const c = COPY[lang];
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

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
            <MessageCircle className="size-5" aria-hidden /> {c.doneTitle}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{c.doneBody}</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Password reset — Dhrubik")}&body=${encodeURIComponent(`My account email: ${email}`)}`}
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white"
          >
            <Mail className="size-4" aria-hidden /> {c.mail} ({SUPPORT_EMAIL})
          </a>
        </div>
      ) : (
        <form
          className="mt-8 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setDone(true);
          }}
        >
          <Field label={c.email}>
            <input type="email" autoComplete="email" inputMode="email" required className={inputClass()} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" className="w-full">
            {c.submit}
          </Button>
        </form>
      )}

      <Link href="/login" className="mt-6 text-sm font-semibold text-ink underline underline-offset-4">
        {c.back}
      </Link>
    </main>
  );
}
