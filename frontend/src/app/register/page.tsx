"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { Button, Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/Logo";

const BATCHES = ["47th BCS", "48th BCS", "49th BCS", "50th BCS"];

export default function RegisterPage() {
  const { status, refresh } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", targetBcsBatch: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "authed") router.replace("/dashboard");
  }, [status, router]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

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
        ...(form.targetBcsBatch.trim() ? { targetBcsBatch: form.targetBcsBatch.trim() } : {}),
      });
      await refresh();
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(Object.fromEntries((err.details as { field: string; message: string }[]).map((d) => [d.field, d.message])));
      }
      if (err instanceof ApiError && err.status === 409) setFormError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <Link href="/" aria-label="Dhrubik home">
        <Logo className="h-8" />
      </Link>
      <h1 className="mt-8 text-4xl font-bold tracking-[-0.03em]">Create your account</h1>
      <p className="mt-2 text-ink-soft">Free to start. One Full Mock and one Quick Run every day.</p>

      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate>
        <Field label="Full name" error={errors.name}>
          <input type="text" autoComplete="name" className={inputClass(!!errors.name)} value={form.name} onChange={set("name")} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" inputMode="email" className={inputClass(!!errors.email)} value={form.email} onChange={set("email")} />
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters.">
          <input type="password" autoComplete="new-password" className={inputClass(!!errors.password)} value={form.password} onChange={set("password")} />
        </Field>
        <Field label="Target BCS batch" error={errors.targetBcsBatch} hint="Optional — helps tailor your plan.">
          <input type="text" list="batches" placeholder="e.g. 47th BCS" className={inputClass(!!errors.targetBcsBatch)} value={form.targetBcsBatch} onChange={set("targetBcsBatch")} />
          <datalist id="batches">
            {BATCHES.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>
        {formError && <p className="rounded-xl bg-cherry-soft px-4 py-3 text-sm font-medium text-cherry">{formError}</p>}
        <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-4">
          Log in
        </Link>
      </p>
    </main>
  );
}
