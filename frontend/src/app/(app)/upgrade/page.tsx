"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CreditCard, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Badge, Button, Card, buttonClasses } from "@/components/ui";

const METHODS = [
  { id: "SIMULATED_BKASH" as const, label: "bKash", note: "Mobile financial service" },
  { id: "SIMULATED_SSLCOMMERZ" as const, label: "SSLCommerz", note: "Card / net banking" },
];

const PERKS = [
  "Unlimited Full Mocks and Quick Runs",
  "Mistake Vault with focused retries",
  "AI explanations and a 7-day study plan",
];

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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <header>
        <Badge tone="moss">Pro</Badge>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.03em] md:text-4xl">Everything, for 30 days.</h1>
        <p className="mt-2 text-ink-soft">
          {isPro && plan?.subscription ? `You&apos;re on Pro until ${new Date(plan.subscription.expiryDate).toDateString()}. Buying again extends it by 30 days.` : "Checkout is simulated — no real money moves and no payment details are asked for."}
        </p>
      </header>

      {done ? (
        <Card className="p-6 text-center">
          <Check className="mx-auto size-10 text-moss" aria-hidden />
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">You&apos;re on Pro</h2>
          <p className="mt-1 text-ink-soft">Valid until {new Date(done.expiryDate).toDateString()}.</p>
          <p className="mt-2 text-sm text-muted">
            Reference <code className="font-mono text-ink">{done.paymentRef}</code> · {done.paymentMethod === "SIMULATED_BKASH" ? "bKash (simulated)" : "SSLCommerz (simulated)"}
          </p>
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
        <div className="grid gap-6 md:grid-cols-5">
          <Card className="p-6 md:col-span-3">
            <ul className="flex flex-col gap-3">
              {PERKS.map((p) => (
                <li key={p} className="flex items-start gap-3 text-[15px]">
                  <Check className="mt-0.5 size-5 shrink-0 text-moss" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-end justify-between border-t border-line pt-5">
              <div>
                <p className="text-sm text-muted">Price</p>
                <p className="text-3xl font-bold tracking-tight">৳0</p>
              </div>
              <p className="text-sm text-muted">30 days · demo</p>
            </div>
          </Card>

          <Card className="p-6 md:col-span-2">
            <h2 className="text-lg font-semibold tracking-tight">Payment method</h2>
            <div className="mt-3 flex flex-col gap-2">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  aria-pressed={method === m.id}
                  className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 text-left transition-colors ${
                    method === m.id ? "border-ink bg-moss-soft" : "border-line-strong hover:border-ink"
                  }`}
                >
                  <CreditCard className="size-5 shrink-0" aria-hidden />
                  <span>
                    <span className="block font-semibold">{m.label}</span>
                    <span className="block text-sm text-muted">{m.note} · simulated</span>
                  </span>
                </button>
              ))}
            </div>
            {error && <p className="mt-3 text-sm text-cherry">{error}</p>}
            <Button size="lg" className="mt-4 w-full" loading={loading} onClick={() => void checkout()}>
              Pay now (simulated)
            </Button>
            <p className="mt-3 flex items-start gap-2 text-xs text-muted">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              Technical assessment: upgrading happens instantly and is recorded with a unique reference.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
