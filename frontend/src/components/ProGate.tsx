"use client";

import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PRO_DURATION_DAYS, PRO_PRICE_LABEL } from "@/lib/pricing";
import { Badge, Card, buttonClasses } from "@/components/ui";

/**
 * Renders `children` for Pro users (and admins, mirroring the backend's
 * requirePro); everyone else sees a clean upgrade prompt instead.
 */
export function ProGate({ title, blurb, children }: { title: string; blurb: string; children: React.ReactNode }) {
  const { isPro, isAdmin } = useAuth();
  if (isPro || isAdmin) return <>{children}</>;

  return (
    <Card className="mx-auto max-w-lg p-6 text-center md:p-8">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand text-white">
        <Lock className="size-5" aria-hidden />
      </span>
      <Badge tone="brand" className="mt-4">
        Pro
      </Badge>
      <h1 className="mt-3 text-3xl font-bold tracking-[-0.03em]">{title}</h1>
      <p className="mt-2 text-ink-soft">{blurb}</p>
      <ul className="mx-auto mt-5 max-w-sm space-y-2 text-left text-sm text-ink-soft">
        <li className="flex items-start gap-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> Unlimited Full Mocks and Quick Runs
        </li>
        <li className="flex items-start gap-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> Mistake Vault with focused retries
        </li>
        <li className="flex items-start gap-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> Study coach: simple explanations and a 7-day plan
        </li>
      </ul>
      <p className="tnum mt-5 text-lg font-bold tracking-tight">
        {PRO_PRICE_LABEL} <span className="text-sm font-medium text-muted">/ {PRO_DURATION_DAYS} days</span>
      </p>
      <Link href="/upgrade" className={`${buttonClasses("primary", "lg")} mt-4 w-full`}>
        Upgrade to Pro
      </Link>
      <p className="mt-3 text-xs text-muted">bKash, Nagad or card · launch offer: activate without a card for now.</p>
    </Card>
  );
}
