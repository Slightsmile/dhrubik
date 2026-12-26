"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

/** Demo accounts created by `npm run db:seed` (see README). */
const DEMO_ACCOUNTS = [
  { label: "Free user", email: "free@dhrubik.test" },
  { label: "Pro user", email: "pro@dhrubik.test" },
  { label: "Admin", email: "admin@dhrubik.test" },
];
const DEMO_PASSWORD = "Password123!";

function fieldErrors(err: unknown): Record<string, string> {
  if (err instanceof ApiError && Array.isArray(err.details)) {
    return Object.fromEntries((err.details as { field: string; message: string }[]).map((d) => [d.field, d.message]));
  }
  return {};
}

export default function LoginPage() {
  const { status, refresh } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Already signed in? Straight to the dashboard.
  useEffect(() => {
    if (status === "authed") router.replace("/dashboard");
  }, [status, router]);


  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      await api.post("/auth/login", { email, password });
      await refresh();
      // Login always lands on the dashboard.
      router.replace("/dashboard");
    } catch (err) {
      setErrors(fieldErrors(err));
      if (!(err instanceof ApiError) || err.status !== 400) {
        setFormError(err instanceof Error ? err.message : "Could not log in");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <Link href="/" aria-label="Dhrubik home">
        <Logo className="h-8" />
      </Link>
      <h1 className="mt-8 text-4xl font-bold tracking-[-0.03em]">Log in</h1>
      <p className="mt-2 text-ink-soft">Pick up where you left off.</p>

      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate>
        <Field label="Email" error={errors.email}>
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            className={inputClass(!!errors.email)}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" error={errors.password}>
          <input
            type="password"
            autoComplete="current-password"
            className={inputClass(!!errors.password)}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {formError && <p className="rounded-xl bg-cherry-soft px-4 py-3 text-sm font-medium text-cherry">{formError}</p>}
        <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
          Log in
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-soft">
        New here?{" "}
        <Link href="/register" className="font-semibold text-ink underline underline-offset-4">
          Create a free account
        </Link>
      </p>

      <section className="mt-10 border-t border-line pt-6">
        <h2 className="text-sm font-semibold">Demo accounts</h2>
        <p className="mt-1 text-sm text-muted">Seeded by the setup script. Password: <code className="font-mono text-ink">{DEMO_PASSWORD}</code></p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.email}
              type="button"
              onClick={() => {
                setEmail(a.email);
                setPassword(DEMO_PASSWORD);
              }}
              className="rounded-full border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-ink"
            >
              {a.label}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
