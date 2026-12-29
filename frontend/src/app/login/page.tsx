"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { useLang, LangToggle } from "@/lib/i18n";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

const COPY = {
  bn: {
    title: "লগ ইন",
    sub: "যেখানে থেমেছিলেন সেখান থেকেই শুরু করুন।",
    email: "ইমেইল",
    password: "পাসওয়ার্ড",
    show: "পাসওয়ার্ড দেখুন",
    hide: "পাসওয়ার্ড লুকান",
    forgot: "পাসওয়ার্ড ভুলে গেছেন?",
    submit: "লগ ইন",
    noAccount: "নতুন এখানে?",
    register: "ফ্রি অ্যাকাউন্ট খুলুন",
    invalid: "ইমেইল বা পাসওয়ার্ড সঠিক নয়",
    failed: "লগ ইন করা যায়নি",
  },
  en: {
    title: "Log in",
    sub: "Pick up where you left off.",
    email: "Email",
    password: "Password",
    show: "Show password",
    hide: "Hide password",
    forgot: "Forgot password?",
    submit: "Log in",
    noAccount: "New here?",
    register: "Create a free account",
    invalid: "Invalid email or password",
    failed: "Could not log in",
  },
} as const;

function fieldErrors(err: unknown): Record<string, string> {
  if (err instanceof ApiError && Array.isArray(err.details)) {
    return Object.fromEntries((err.details as { field: string; message: string }[]).map((d) => [d.field, d.message]));
  }
  return {};
}

export default function LoginPage() {
  const { status, user, refresh } = useAuth();
  const router = useRouter();
  const { lang } = useLang();
  const c = COPY[lang];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Already signed in? Admins go straight to the admin panel, students to their dashboard.
  useEffect(() => {
    if (status === "authed") router.replace(user?.role === "ADMIN" ? "/admin" : "/dashboard");
  }, [status, user, router]);

  // Always start with empty fields when the login screen opens after logout.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setPassword("");
      setShowPassword(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      await api.post("/auth/login", { email: email.trim(), password });
      const me = await refresh();
      // Admins land on the admin panel; students on their dashboard.
      router.replace(me?.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      setErrors(fieldErrors(err));
      if (err instanceof ApiError && err.status === 401) setFormError(c.invalid);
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

      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate autoComplete="on">
        <Field label={c.email} error={errors.email}>
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            className={inputClass(!!errors.email)}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label={c.password} error={errors.password}>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className={`${inputClass(!!errors.password)} pr-12`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? c.hide : c.show}
              className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-field text-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff key="off" className="icon-pop-in size-5" aria-hidden />
              ) : (
                <Eye key="on" className="icon-pop-in size-5" aria-hidden />
              )}
            </button>
          </div>
        </Field>
        <div className="-mt-1 flex justify-end">
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-medium text-ink-soft underline underline-offset-4 hover:text-ink">
            {c.forgot}
          </Link>
        </div>
        {formError && <p className="shake-once rounded-field bg-cherry-soft px-4 py-3 text-sm font-medium text-cherry">{formError}</p>}
        <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
          {c.submit}
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-soft">
        {c.noAccount}{" "}
        <Link href="/register" className="font-semibold text-ink underline underline-offset-4">
          {c.register}
        </Link>
      </p>
      <p className="mt-8 text-xs leading-relaxed text-muted">
        {lang === "bn" ? (
          <>
            লগ ইন করলে আপনি আমাদের{" "}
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
            By logging in you agree to our{" "}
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
    </main>
  );
}
