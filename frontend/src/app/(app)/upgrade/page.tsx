"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CreditCard, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { PRO_DURATION_DAYS, PRO_PRICE_LABEL, PRO_REFUND_DAYS } from "@/lib/pricing";
import { Badge, Button, Card, buttonClasses } from "@/components/ui";

const METHODS = [
  { id: "SIMULATED_BKASH" as const, label: "bKash / Nagad", note: "Mobile financial service" },
  { id: "SIMULATED_SSLCOMMERZ" as const, label: "Card / SSLCommerz", note: "Debit, credit or net banking" },
];

const PERKS = [
  "Unlimited Full Mocks and Quick Runs",
  "Mistake Vault with focused retries",
  "Study coach: simple explanations and a 7-day plan",
];

function methodLabel(method: string) {
  return method === "SIMULATED_BKASH" ? "bKash / Nagad" : "Card / SSLCommerz";
}

export default function UpgradePage() {
  const { plan, isPro, refresh } = useAuth();
  const router = useRouter();
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"]>("SIMULATED_BKASH");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ expiryDate: string; paymentRef: string; paymentMethod: string } | null>(null);

  async function checkout() {
    setLoading(true);
    setError(null);
    try {
      const r = await api.post<{ subscription: { expiryDate: string; paymentRef: string; paymentMethod: string } }>("/subscription/checkout", {
        paymentMethod: method,
      });
      await refresh();
      setDone(r.subscription);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <Badge tone="brand">Pro</Badge>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.03em] md:text-4xl">Everything, for {PRO_DURATION_DAYS} days.</h1>
        <p className="mt-2 text-ink-soft">
          {isPro && plan?.subscription
            ? `You are on Pro until ${new Date(plan.subscription.expiryDate).toDateString()}. Buying again extends it by ${PRO_DURATION_DAYS} days.`
            : `${PRO_PRICE_LABEL} / ${PRO_DURATION_DAYS} days · bKash, Nagad or card.`}
        </p>
      </header>

      {done ? (
        <Card className="p-6 text-center">
          <Check className="mx-auto size-10 text-brand" aria-hidden />
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">You&apos;re on Pro</h2>
          <p className="mt-1 text-ink-soft">Valid until {new Date(done.expiryDate).toDateString()}.</p>
          <dl className="mx-auto mt-5 max-w-sm divide-y divide-line rounded-field border border-line bg-paper text-left text-sm">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-muted">Amount</dt>
              <dd className="tnum font-semibold">{PRO_PRICE_LABEL}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-muted">Duration</dt>
              <dd className="font-semibold">{PRO_DURATION_DAYS} days</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-muted">Method</dt>
              <dd className="font-semibold">{methodLabel(done.paymentMethod)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-muted">Reference</dt>
              <dd className="min-w-0 break-all font-mono text-xs">{done.paymentRef}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">Launch offer: no payment was taken while the gateway is being connected.</p>
          <div className="mt-6 flex flex-col gap-3">
            <Button size="lg" onClick={() => router.push("/dashboard")}>
              Back to dashboard
            </Button>
            <Link href="/mistake-vault" className={buttonClasses("secondary", "lg")}>
              Open Mistake Vault
            </Link>
          </div>
        </Card>
      ) : (
        <>
          <div className="rounded-card border border-brand/25 bg-brand-soft p-4 text-sm leading-relaxed text-brand-deep">
            <p className="font-semibold">Launch offer</p>
            <p>
              Pro is {PRO_PRICE_LABEL} per {PRO_DURATION_DAYS} days. While the payment gateway is being connected, Pro activates instantly
              without a card and no payment is taken.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <ul className="flex flex-col gap-3">
                {PERKS.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-base">
                    <Check className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm text-muted">Price</p>
                  <p className="tnum text-3xl font-bold tracking-tight">{PRO_PRICE_LABEL}</p>
                </div>
                <p className="text-sm text-muted">{PRO_DURATION_DAYS} days · bKash / Nagad / card</p>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Renewal is not automatic — after {PRO_DURATION_DAYS} days you return to Free unless you choose Pro again.{" "}
                <Link href="/refund" className="underline underline-offset-4">
                  Refund policy
                </Link>{" "}
                ({PRO_REFUND_DAYS} days on your first purchase).
              </p>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-semibold tracking-tight">Payment method</h2>
              <div className="mt-3 flex flex-col gap-2">
                {METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    aria-pressed={method === m.id}
                    className={`flex min-h-14 items-center gap-3 rounded-field border px-4 text-left transition-colors ${
                      method === m.id ? "border-brand bg-brand-soft" : "border-line-strong hover:border-brand"
                    }`}
                  >
                    <CreditCard className="size-5 shrink-0" aria-hidden />
                    <span>
                      <span className="block font-semibold">{m.label}</span>
                      <span className="block text-sm text-muted">{m.note}</span>
                    </span>
                  </button>
                ))}
              </div>
              {error && <p className="mt-3 text-sm text-cherry">{error}</p>}
              <Button size="lg" className="mt-4 w-full" loading={loading} onClick={() => void checkout()}>
                Activate Pro — launch offer
              </Button>
              <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                <ShieldCheck className="size-4 shrink-0" aria-hidden />
                Activation is instant and recorded with a unique reference. No card or payment details are asked for during the launch offer.
              </p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
