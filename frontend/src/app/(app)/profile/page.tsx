"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Check, Globe2, KeyRound, LogOut, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api, ApiError, formatDate } from "@/lib/api";
import { useLang, LangToggle } from "@/lib/i18n";
import { BCS_BATCHES, PRO_DURATION_DAYS, PRO_PRICE_LABEL } from "@/lib/pricing";
import { useNotifications } from "@/lib/useNotifications";
import { Badge, Button, Card, Field, Modal, inputClass, buttonClasses } from "@/components/ui";

function fieldErrors(err: unknown): Record<string, string> {
  if (err instanceof ApiError && Array.isArray(err.details)) {
    return Object.fromEntries((err.details as { field: string; message: string }[]).map((d) => [d.field, d.message]));
  }
  return {};
}

function methodLabel(method: string) {
  return method === "SIMULATED_BKASH" ? "bKash / Nagad" : "Card / SSLCommerz";
}

export default function ProfilePage() {
  const { user, plan, isPro, refresh, logout } = useAuth();
  const { lang } = useLang();
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? "");
  const [batch, setBatch] = useState(user?.targetBcsBatch ?? "");
  const [examDate, setExamDate] = useState(user?.examDate ? String(user.examDate).slice(0, 10) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Change password
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwDone, setPwDone] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  // Delete account
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Logout
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const notifications = useNotifications();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setMessage(null);
    setLoading(true);
    try {
      await api.put("/profile", {
        name: name.trim(),
        targetBcsBatch: batch.trim() || null,
        examDate: examDate || null,
      });
      await refresh();
      setMessage("Profile updated");
    } catch (err) {
      setErrors(fieldErrors(err));
      if (!(err instanceof ApiError) || err.status !== 400) setMessage(err instanceof Error ? err.message : "Could not update profile");
    } finally {
      setLoading(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwErrors({});
    setPwError(null);
    setPwDone(false);
    if (pw.newPassword.length < 8) {
      setPwErrors({ newPassword: "Password must be at least 8 characters" });
      return;
    }
    if (pw.newPassword !== pw.confirm) {
      setPwErrors({ confirm: "Passwords do not match" });
      return;
    }
    setPwLoading(true);
    try {
      await api.put("/profile/password", { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
      setPwDone(true);
    } catch (err) {
      setPwErrors(fieldErrors(err));
      if (err instanceof ApiError && err.status === 401) setPwErrors({ currentPassword: "Current password is incorrect" });
      else if (!(err instanceof ApiError) || err.status !== 400) setPwError(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setPwLoading(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete("/profile", { password: deletePassword });
      await logout();
      router.replace("/");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete the account");
    } finally {
      setDeleting(false);
    }
  }

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutOpen(false);
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Profile</h1>
        <p className="mt-1 text-ink-soft">{user?.email}</p>
      </header>

      {/* Billing / subscription */}
      <Card className="p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div>
            <p className="text-sm text-muted">Plan</p>
            <p className="text-lg font-semibold">{isPro ? "Pro" : "Free"}</p>
          </div>
          <Badge tone={isPro ? "brand" : "neutral"}>{isPro ? "PRO" : "FREE"}</Badge>
        </div>
        {plan?.subscription ? (
          <dl className="mt-4 grid gap-2 rounded-field bg-paper p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <dt className="text-muted">Status</dt>
              <dd className="font-medium">{plan.subscription.status === "ACTIVE" ? "Active" : "Expired"}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <dt className="text-muted">Valid until</dt>
              <dd className="tnum font-medium">{formatDate(plan.subscription.expiryDate)}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <dt className="text-muted">Payment method</dt>
              <dd className="font-medium">{methodLabel(plan.subscription.paymentMethod)}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <dt className="text-muted">Price</dt>
              <dd className="tnum font-medium">{PRO_PRICE_LABEL} / {PRO_DURATION_DAYS} days</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">
            Free plan: one Quick Run and a basic scorecard per day. Pro is {PRO_PRICE_LABEL} / {PRO_DURATION_DAYS} days.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/upgrade" className={buttonClasses(isPro ? "secondary" : "primary", "md")}>
            {isPro ? "Extend Pro" : "Upgrade to Pro"}
          </Link>
          <Link href="/refund" className="inline-flex min-h-12 items-center text-sm font-medium text-muted underline underline-offset-4">
            Billing & refund terms
          </Link>
        </div>
      </Card>

      {/* Personal details */}
      <Card className="p-5 md:p-6">
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field label="Full name" error={errors.name}>
            <input type="text" autoComplete="name" className={inputClass(!!errors.name)} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Target BCS batch" error={errors.targetBcsBatch} hint="Shown on your dashboard.">
            <select className={inputClass(!!errors.targetBcsBatch)} value={batch} onChange={(e) => setBatch(e.target.value)}>
              <option value="">{lang === "bn" ? "ব্যাচ নির্বাচন করুন" : "Select a batch"}</option>
              {BCS_BATCHES.map((b) => (
                <option key={b.value} value={b.value}>
                  {lang === "bn" ? b.label : b.value}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Exam date" error={errors.examDate} hint="Optional — target BCS preliminary date.">
            <input type="date" className={inputClass(!!errors.examDate)} value={examDate} onChange={(e) => setExamDate(e.target.value)} />
          </Field>
          {message && (
            <p className={`toast-in flex items-center gap-2 text-sm font-medium ${errors.name || errors.targetBcsBatch || errors.examDate ? "text-cherry" : "text-brand"}`}>
              {message}
            </p>
          )}
          <Button type="submit" loading={loading}>
            Save changes
          </Button>
        </form>
      </Card>

      {/* Language */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5 md:p-6">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <Globe2 className="size-4 text-muted" aria-hidden /> Language / ভাষা
          </p>
          <p className="mt-1 text-sm text-muted">Applies to the landing page, auth screens and app navigation on this device.</p>
        </div>
        <LangToggle />
      </Card>

      {/* Notifications */}
      <Card className="p-5 md:p-6">
        <p className="flex items-center gap-2 font-semibold">
          <Bell className="size-4 text-muted" aria-hidden /> Notifications
        </p>
        {!notifications.supported ? (
          <p className="mt-2 text-sm text-muted">This browser can&apos;t receive push notifications.</p>
        ) : notifications.status?.enabled === false ? (
          <p className="mt-2 text-sm text-muted">Push notifications aren&apos;t configured on the server yet.</p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">
              {notifications.status?.subscribed
                ? `On for this device${notifications.status.devices > 1 ? ` · ${notifications.status.devices} devices` : ""}`
                : "Off on this device"}
            </p>
            <div className="flex flex-wrap gap-2">
              {notifications.status?.subscribed ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => void notifications.sendTest()}>
                    Send test
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void notifications.disable()}>
                    Turn off
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => void notifications.enable()}>
                  Enable
                </Button>
              )}
            </div>
          </div>
        )}
        {notifications.error && <p className="mt-2 text-sm text-cherry">{notifications.error}</p>}
      </Card>

      {/* Password */}
      <Card className="p-5 md:p-6">
        <p className="flex items-center gap-2 font-semibold">
          <KeyRound className="size-4 text-muted" aria-hidden /> Change password
        </p>
        <form onSubmit={changePassword} className="mt-4 flex flex-col gap-4" noValidate>
          <Field label="Current password" error={pwErrors.currentPassword}>
            <input
              type="password"
              autoComplete="current-password"
              className={inputClass(!!pwErrors.currentPassword)}
              value={pw.currentPassword}
              onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))}
            />
          </Field>
          <Field label="New password" error={pwErrors.newPassword} hint="At least 8 characters.">
            <input
              type="password"
              autoComplete="new-password"
              className={inputClass(!!pwErrors.newPassword)}
              value={pw.newPassword}
              onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))}
            />
          </Field>
          <Field label="Confirm new password" error={pwErrors.confirm}>
            <input
              type="password"
              autoComplete="new-password"
              className={inputClass(!!pwErrors.confirm)}
              value={pw.confirm}
              onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))}
            />
          </Field>
          {pwError && <p className="text-sm text-cherry">{pwError}</p>}
          {pwDone && (
            <p className="flex items-center gap-2 text-sm font-medium text-brand">
              <Check className="size-4" aria-hidden /> Password changed
            </p>
          )}
          <Button type="submit" loading={pwLoading}>
            Update password
          </Button>
        </form>
      </Card>

      {/* Danger zone */}
      <Card className="border-cherry/30 p-5 md:p-6">
        <p className="flex items-center gap-2 font-semibold text-cherry">
          <Trash2 className="size-4" aria-hidden /> Delete account
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          Permanently removes your account, attempts, results, vault items and notification subscriptions. This cannot be undone.
        </p>
        <Button variant="danger" className="mt-4" onClick={() => { setDeletePassword(""); setDeleteError(null); setDeleteOpen(true); }}>
          Delete my account
        </Button>
      </Card>

      {/* Logout */}
      <div className="flex justify-center pt-2">
        <Button variant="secondary" size="lg" onClick={() => setLogoutOpen(true)}>
          <LogOut className="size-4" aria-hidden /> {lang === "bn" ? "লগ আউট করুন" : "Log out"}
        </Button>
      </div>

      <Modal open={logoutOpen} onClose={() => setLogoutOpen(false)} title={lang === "bn" ? "লগ আউট করবেন?" : "Log out?"}>
        <p className="text-ink-soft">
          {lang === "bn"
            ? "আপনার পরীক্ষা ও ফলাফল সুরক্ষিত থাকবে। আবার লগ ইন করলে ঠিক জায়গা থেকেই শুরু করতে পারবেন।"
            : "Your exams and results stay saved. Log back in to pick up where you left off."}
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" data-autofocus onClick={() => setLogoutOpen(false)}>
            {lang === "bn" ? "থাকুন" : "Stay"}
          </Button>
          <Button variant="danger" className="flex-1" loading={loggingOut} onClick={() => void confirmLogout()}>
            {lang === "bn" ? "লগ আউট" : "Log out"}
          </Button>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete your account?">
        <p className="text-sm text-ink-soft">
          This permanently deletes your account, all exam attempts, results, vault items and notification subscriptions. Type your password to confirm.
        </p>
        <div className="mt-4">
          <Field label="Password" error={deleteError ?? undefined}>
            <input
              type="password"
              autoComplete="current-password"
              className={inputClass(!!deleteError)}
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" loading={deleting} disabled={!deletePassword} onClick={() => void deleteAccount()}>
            Delete account
          </Button>
        </div>
      </Modal>
    </div>
  );
}
