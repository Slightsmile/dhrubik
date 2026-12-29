"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { useLang, LangToggle } from "@/lib/i18n";
import { BCS_BATCHES } from "@/lib/pricing";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

const COPY = {
  bn: {
    title: "আপনার অ্যাকাউন্ট খুলুন",
    sub: "ফ্রি শুরু করুন — প্রতিদিন ১টি Full Mock ও ১টি Quick Run।",
    name: "পূর্ণ নাম",
    email: "ইমেইল",
    password: "পাসওয়ার্ড",
    passwordHint: "কমপক্ষে ৮ অক্ষর।",
    confirmShow: "পাসওয়ার্ড দেখুন",
    confirmHide: "পাসওয়ার্ড লুকান",
    batch: "টার্গেট বিসিএস ব্যাচ",
    batchOptional: "ঐচ্ছিক — আপনার প্ল্যান সাজাতে সাহায্য করে।",
    batchPrompt: "ব্যাচ নির্বাচন করুন",
    submit: "অ্যাকাউন্ট খুলুন",
    haveAccount: "আগে থেকেই অ্যাকাউন্ট আছে?",
    login: "লগ ইন",
    consent: "অ্যাকাউন্ট খুললে আপনি আমাদের শর্তাবলী ও প্রাইভেসি পলিসি মেনে নিচ্ছেন।",
    modeLabel: {
      FULL_MOCK: "Full Mock দিয়ে শুরু করবেন",
      QUICK_RUN: "Quick Run দিয়ে শুরু করবেন",
      MISTAKE_VAULT: "Mistake Vault দিয়ে শুরু করবেন",
    } as Record<string, string>,
    exists: "এই ইমেইলে আগে থেকেই একটি অ্যাকাউন্ট আছে। লগ ইন করুন।",
    failed: "অ্যাকাউন্ট খোলা যায়নি",
    rules: ["৮ অক্ষরের বেশি", "একটি সংখ্যা বা চিহ্ন"],
  },
  en: {
    title: "Create your account",
    sub: "Free to start — one Full Mock and one Quick Run every day.",
    name: "Full name",
    email: "Email",
    password: "Password",
    passwordHint: "At least 8 characters.",
    confirmShow: "Show password",
    confirmHide: "Hide password",
    batch: "Target BCS batch",
    batchOptional: "Optional — helps tailor your plan.",
    batchPrompt: "Select a batch",
    submit: "Create account",
    haveAccount: "Already have an account?",
    login: "Log in",
    consent: "By creating an account you agree to our Terms and Privacy Policy.",
    modeLabel: {
      FULL_MOCK: "Starting with a Full Mock",
      QUICK_RUN: "Starting with a Quick Run",
      MISTAKE_VAULT: "Starting with the Mistake Vault",
    } as Record<string, string>,
    exists: "An account with this email already exists. Log in instead.",
    failed: "Could not create the account",
    rules: ["8+ characters", "a number or symbol"],
  },
} as const;

export default function RegisterPage() {
  const { status, user, refresh } = useAuth();
  const router = useRouter();
  const { lang } = useLang();
  const c = COPY[lang];
  const [form, setForm] = useState({ name: "", email: "", password: "", targetBcsBatch: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authed") router.replace(user?.role === "ADMIN" ? "/admin" : "/dashboard");
  }, [status, user?.role, router]);

  // Read the preselected mode without useSearchParams (keeps the page static).
  useEffect(() => {
    const id = setTimeout(() => {
      const m = new URLSearchParams(window.location.search).get("mode");
      if (m === "FULL_MOCK" || m === "QUICK_RUN" || m === "MISTAKE_VAULT") setMode(m);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const hasLength = form.password.length >= 8;
  const hasVariety = /[\d\W_]/.test(form.password);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      await api.post("/auth/register", {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.targetBcsBatch ? { targetBcsBatch: form.targetBcsBatch } : {}),
      });
      const me = await refresh();
      router.replace(me?.user.role === "ADMIN" ? "/admin" : mode ? `/dashboard?mode=${mode}` : "/dashboard");
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(Object.fromEntries((err.details as { field: string; message: string }[]).map((d) => [d.field, d.message])));
      }
      if (err instanceof ApiError && err.status === 409) setFormError(c.exists);
      else if (!(err instanceof ApiError) || err.status !== 400) setFormError(err instanceof Error ? err.message : c.failed);
    } finally {
      setLoading(false);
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
      <h1 className="mt-8 text-4xl font-bold tracking-[-0.03em]">{c.title}</h1>
      <p className="mt-2 text-ink-soft">{c.sub}</p>
      {mode && (
        <p className="mt-4 inline-flex items-center gap-2 self-start rounded-full border border-brand/20 bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-deep">
          <Check className="size-4" aria-hidden /> {c.modeLabel[mode] ?? mode}
        </p>
      )}

      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate>
        <Field label={c.name} error={errors.name}>
          <input type="text" autoComplete="name" className={inputClass(!!errors.name)} value={form.name} onChange={set("name")} />
        </Field>
        <Field label={c.email} error={errors.email}>
          <input type="email" autoComplete="email" inputMode="email" className={inputClass(!!errors.email)} value={form.email} onChange={set("email")} />
        </Field>
        <Field label={c.password} error={errors.password}>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className={`${inputClass(!!errors.password)} pr-12`}
              value={form.password}
              onChange={set("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? c.confirmHide : c.confirmShow}
              className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-field text-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff key="off" className="icon-pop-in size-5" aria-hidden />
              ) : (
                <Eye key="on" className="icon-pop-in size-5" aria-hidden />
              )}
            </button>
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {[
              [hasLength, c.rules[0]],
              [hasVariety, c.rules[1]],
            ].map(([ok, label]) => (
              <li key={String(label)} className={`flex items-center gap-1.5 ${ok ? "text-brand-deep" : "text-muted"}`}>
                <Check className={`size-3.5 transition-[opacity,transform] duration-200 ${ok ? "scale-110 opacity-100" : "scale-95 opacity-40"}`} aria-hidden /> {label}
              </li>
            ))}
          </ul>
        </Field>
        <Field label={c.batch} error={errors.targetBcsBatch} hint={c.batchOptional}>
          <select className={`${inputClass(!!errors.targetBcsBatch)} appearance-none bg-surface`} value={form.targetBcsBatch} onChange={set("targetBcsBatch")}>
            <option value="">{c.batchPrompt}</option>
            {BCS_BATCHES.map((b) => (
              <option key={b.value} value={b.value}>
                {lang === "bn" ? b.label : b.value}
              </option>
            ))}
          </select>
        </Field>
        {formError && <p className="shake-once rounded-field bg-cherry-soft px-4 py-3 text-sm font-medium text-cherry">{formError}</p>}
        <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
          {c.submit}
        </Button>
        <p className="text-xs leading-relaxed text-muted">
          {lang === "bn" ? (
            <>
              অ্যাকাউন্ট খুললে আপনি আমাদের{" "}
              <Link href="/terms" className="underline underline-offset-4">
                শর্তাবলী
              </Link>{" "}
              ও{" "}
              <Link href="/privacy" className="underline underline-offset-4">
                প্রাইভেসি পলিসি
              </Link>{" "}
              মেনে নিচ্ছেন।
            </>
          ) : (
            <>
              By creating an account you agree to our{" "}
              <Link href="/terms" className="underline underline-offset-4">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </>
          )}
        </p>
      </form>

      <p className="mt-6 text-sm text-ink-soft">
        {c.haveAccount}{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-4">
          {c.login}
        </Link>
      </p>
    </main>
  );
}
