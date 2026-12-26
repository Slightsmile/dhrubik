"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Vault as VaultIcon } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { VaultResponse } from "@/lib/types";
import { Badge, Button, Card, ErrorState, PageLoader } from "@/components/ui";
import { ProGate } from "@/components/ProGate";
import { ExplanationLine, OptionList } from "@/components/OptionList";
import { useFetch } from "@/lib/useFetch";

const RETRY_BATCH = 20;

type Tab = "ACTIVE" | "MASTERED";

export default function MistakeVaultPage() {
  return (
    <ProGate title="Mistake Vault" blurb="Every question you get wrong or skip is kept here so you can retry it until it sticks.">
      <VaultContent />
    </ProGate>
  );
}

function VaultContent() {
  const router = useRouter();
  const source = useCallback(() => api.get<VaultResponse>("/mistake-vault"), []);
  const { data, error, loading, reload } = useFetch(source);
  const [tab, setTab] = useState<Tab>("ACTIVE");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function retry(activeCount: number) {
    setStarting(true);
    setStartError(null);
    try {
      const r = await api.post<{ redirect: string }>("/mistake-vault/retry", { count: Math.min(RETRY_BATCH, activeCount) });
      router.push(r.redirect);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_IN_PROGRESS" && err.details) {
        router.push(`/exam/${(err.details as { attemptId: string }).attemptId}`);
        return;
      }
      setStartError(err instanceof Error ? err.message : "Could not start the retry");
    } finally {
      setStarting(false);
    }
  }

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  const { items, counts } = data;
  const visible = items.filter((i) => i.status === tab);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Mistake Vault</h1>
        <p className="mt-1 text-ink-soft">Your personal list of questions to fix. Answer one correctly in a retry and it graduates to mastered.</p>
      </header>

      <Card className="flex flex-col gap-4 bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <VaultIcon className="size-5" aria-hidden />
            {counts.active === 0 ? "Your vault is clear" : `${counts.active} question${counts.active === 1 ? "" : "s"} waiting`}
          </p>
          <p className="mt-1 text-sm text-white/70">
            {counts.active === 0
              ? "Wrong or skipped exam questions will appear here automatically."
              : `A retry draws up to ${Math.min(RETRY_BATCH, counts.active)} of them at random, with no negative marking.`}
          </p>
        </div>
        <Button variant="secondary" size="lg" loading={starting} disabled={counts.active === 0} onClick={() => void retry(counts.active)} className="shrink-0 border-white/30 bg-white text-ink hover:border-white">
          Start a retry
        </Button>
      </Card>
      {startError && <p className="text-sm text-cherry">{startError}</p>}

      <div className="flex gap-2" role="tablist" aria-label="Vault status">
        {(["ACTIVE", "MASTERED"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${tab === t ? "bg-ink text-white" : "bg-surface text-ink-soft hover:bg-line"}`}
          >
            {t === "ACTIVE" ? "To fix" : "Mastered"} <span className="tnum text-xs opacity-70">{t === "ACTIVE" ? counts.active : counts.mastered}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-ink-soft">{tab === "ACTIVE" ? "Nothing left to fix — take another exam to fill the vault." : "Questions you answer correctly in a retry will show up here."}</p>
        </Card>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {visible.map((item) => (
            <li key={item.id}>
              <details className="group px-4 py-3 open:bg-paper/60">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-1 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{item.question}</span>
                  <Badge tone={tab === "MASTERED" ? "moss" : item.wrongCount > 0 ? "cherry" : "amber"}>
                    {tab === "MASTERED" ? "Mastered" : item.wrongCount === 0 ? "Skipped" : item.wrongCount === 1 ? "Missed once" : `Missed ×${item.wrongCount}`}
                  </Badge>
                </summary>
                <div className="pt-3 pb-2">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge>{item.subject}</Badge>
                    <Badge tone="neutral">{item.topic}</Badge>
                    {item.isPlaceholder && <Badge tone="amber">Sample question</Badge>}
                  </div>
                  <div className="mt-3">
                    <OptionList options={item} correctAnswer={item.correctAnswer} />
                  </div>
                  <ExplanationLine text={item.explanation} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
