"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, KeyRound } from "lucide-react";
import { useLang, LangToggle } from "@/lib/i18n";
import { api, ApiError } from "@/lib/api";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

const COPY = {
  bn: {
    title: "নতুন পাসওয়ার্ড সেট করুন",
    sub: "আপনার অ্যাকাউন্টের জন্য একটি নতুন পাসওয়ার্ড বেছে নিন।",
    newPw: "নতুন পাসওয়ার্ড",
    confirmPw: "নতুন পাসওয়ার্ড আবার লিখুন",
    hint: "কমপক্ষে ৮ অক্ষর।",
    submit: "পাসওয়ার্ড আপডেট করুন",
    saving: "আপডেট হচ্ছে…",
    tooShort: "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।",
    mismatch: "দুটি পাসওয়ার্ড মিলছে না।",
    failed: "পাসওয়ার্ড আপডেট করা যায়নি। আবার চেষ্টা করুন।",
    tokenInvalid: "লিংকটি বৈধ নয়",
    tokenInvalidBody: "এই রিসেট লিংকটি পুরোনো, ব্যবহৃত বা মেয়াদোত্তীর্ণ। একটি নতুন লিংক চান।",
    requestNew: "নতুন রিসেট লিংক চান",
    doneTitle: "পাসওয়ার্ড আপডেট হয়েছে",
    doneBody: "আপনার সব পুরোনো সেশন সাইন আউট হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগ ইন করুন।",
    loginCta: "লগ ইন করুন",
  },
  en: {
    title: "Set a new password",
    sub: "Choose a new password for your account.",
    newPw: "New password",
    confirmPw: "Confirm new password",
    hint: "At least 8 characters.",
    submit: "Update password",
    saving: "Updating…",
    tooShort: "Password must be at least 8 characters.",
    mismatch: "The two passwords don't match.",
    failed: "Could not update your password. Please try again.",
    tokenInvalid: "This link isn't valid",
    tokenInvalidBody: "This reset link is old, already used or expired. Request a fresh one.",
    requestNew: "Request a new reset link",
    doneTitle: "Password updated",
    doneBody: "All your other sessions have been signed out. Log in now with your new password.",
    loginCta: "Log in",
  },
} as const;

const noopSubscribe = () => () => {};

export default function ResetPasswordPage() {
  const { lang } = useLang();
  const c = COPY[lang];
  // Read the token from the URL on the client only (server snapshot is null),
  // so static rendering and hydration stay consistent.
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const token = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get("token"),
    () => null,
  );
  const [tokenDead, setTokenDead] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || tokenDead) return;
    const next: { password?: string; confirm?: string; form?: string } = {};
    if (password.length < 8) next.password = c.tooShort;
    if (confirm !== password) next.confirm = c.mismatch;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      await api.post("/auth/reset-password", { token, newPassword: password });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === "RESET_TOKEN_INVALID") {
        setTokenDead(true);
      } else {
        setErrors({ form: err instanceof ApiError ? err.message : c.failed });
      }
    } finally {
      setSaving(false);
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

      {done ? (
        <>
          <h1 className="mt-8 text-3xl font-bold tracking-[-0.03em]">{c.doneTitle}</h1>
          <div className="mt-4 rounded-card border border-line bg-surface p-5">
            <p className="flex items-center gap-2 font-semibold text-brand-deep">
              <Check className="size-5" aria-hidden /> {c.doneTitle}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{c.doneBody}</p>
          </div>
          <Link
            href="/login"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white"
          >
            {c.loginCta}
          </Link>
        </>
      ) : hydrated && (!token || tokenDead) ? (
        <>
          <h1 className="mt-8 text-3xl font-bold tracking-[-0.03em]">{c.tokenInvalid}</h1>
          <div className="mt-4 rounded-card border border-line bg-surface p-5">
            <p className="flex items-center gap-2 font-semibold text-brand-deep">
              <KeyRound className="size-5" aria-hidden /> {c.tokenInvalid}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{c.tokenInvalidBody}</p>
          </div>
          <Link
            href="/forgot-password"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white"
          >
            {c.requestNew}
          </Link>
        </>
      ) : (
        <>
          <h1 className="mt-8 text-3xl font-bold tracking-[-0.03em]">{c.title}</h1>
          <p className="mt-2 text-ink-soft">{c.sub}</p>
          <form className="mt-8 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
            <Field label={c.newPw} error={errors.password} hint={c.hint}>
              <input
                type="password"
                autoComplete="new-password"
                className={inputClass(!!errors.password)}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label={c.confirmPw} error={errors.confirm}>
              <input
                type="password"
                autoComplete="new-password"
                className={inputClass(!!errors.confirm)}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {errors.form && <p className="text-sm text-cherry">{errors.form}</p>}
            <Button type="submit" size="lg" className="w-full" loading={saving}>
              {saving ? c.saving : c.submit}
            </Button>
          </form>
        </>
      )}
    </main>
  );
}
