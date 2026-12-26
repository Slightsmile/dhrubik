"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { api, ApiError, formatDate } from "@/lib/api";
import { Badge, Button, Card, Field, inputClass } from "@/components/ui";

export default function ProfilePage() {
  const { user, plan, isPro, refresh } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [batch, setBatch] = useState(user?.targetBcsBatch ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setMessage(null);
    setLoading(true);
    try {
      await api.put("/profile", { name: name.trim(), targetBcsBatch: batch.trim() || null });
      await refresh();
      setMessage("Profile updated");
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(Object.fromEntries((err.details as { field: string; message: string }[]).map((d) => [d.field, d.message])));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Profile</h1>
        <p className="mt-1 text-ink-soft">{user?.email}</p>
      </header>

      <Card className="p-5 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Plan</p>
            <p className="text-lg font-semibold">{isPro ? "Pro" : "Free"}</p>
          </div>
          <Badge tone={isPro ? "moss" : "neutral"}>{isPro ? "PRO" : "FREE"}</Badge>
        </div>
        {plan?.subscription && (
          <p className="mt-2 text-sm text-muted">
            {plan.subscription.status === "ACTIVE" ? "Active" : "Expired"} · valid until {formatDate(plan.subscription.expiryDate)} · paid via{" "}
            {plan.subscription.paymentMethod === "SIMULATED_BKASH" ? "bKash (simulated)" : "SSLCommerz (simulated)"}
          </p>
        )}
        {!isPro && (
          <Link href="/upgrade" className="mt-4 block text-center font-semibold text-moss underline underline-offset-4">
            Upgrade to Pro
          </Link>
        )}
      </Card>

      <Card className="p-5 md:p-6">
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field label="Full name" error={errors.name}>
            <input type="text" autoComplete="name" className={inputClass(!!errors.name)} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Target BCS batch" error={errors.targetBcsBatch} hint="Shown on your dashboard.">
            <input type="text" list="batches" placeholder="e.g. 47th BCS" className={inputClass(!!errors.targetBcsBatch)} value={batch ?? ""} onChange={(e) => setBatch(e.target.value)} />
            <datalist id="batches">
              {["47th BCS", "48th BCS", "49th BCS", "50th BCS"].map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </Field>
          {message && <p className="text-sm font-medium text-moss">{message}</p>}
          <Button type="submit" loading={loading}>
            Save changes
          </Button>
        </form>
      </Card>
    </div>
  );
}
