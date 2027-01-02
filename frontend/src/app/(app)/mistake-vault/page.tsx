"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, Crown, RotateCcw, Search, Vault as VaultIcon } from "lucide-react";
import { api, ApiError, formatDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PRO_DURATION_DAYS, PRO_PRICE_LABEL } from "@/lib/pricing";
import type { VaultPreview, VaultResponse } from "@/lib/types";
import { Badge, Button, Card, ErrorState, PageLoader, buttonClasses, inputClass } from "@/components/ui";
import { ExplanationLine, OptionList } from "@/components/OptionList";
import { useFetch } from "@/lib/useFetch";

const RETRY_BATCH = 20;
const PAGE_SIZE = 10;

type Tab = "ACTIVE" | "MASTERED";
type Kind = "all" | "wrong" | "skipped";

export default function MistakeVaultPage() {
  const { isPro, isAdmin } = useAuth();
  const previewSource = useCallback(() => api.get<VaultPreview>("/mistake-vault/preview"), []);
  const { data: preview } = useFetch(previewSource);

  if (isPro || isAdmin) return <VaultContent />;
  return <VaultPaywall preview={preview} />;
}

function VaultPaywall({ preview }: { preview: VaultPreview | null }) {
  const active = preview?.counts.active ?? 0;
  const mastered = preview?.counts.mastered ?? 0;
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Mistake Vault</h1>
        <p className="mt-1 text-ink-soft">Every wrong or skipped exam question is kept here until you master it.</p>
      </header>

      <Card className="relative overflow-hidden p-6 text-center">
        <div aria-hidden className="pointer-events-none absolute inset-x-6 top-24 flex flex-col gap-2 opacity-50 blur-[3px]">
          {[
            "‘সংবাদ’ শব্দের সন্ধি বিচ্ছেদ কোনটি?",
            "What is the antonym of ‘scarce’?",
            "ঐতিহাসিক ৬ দফা কবে ঘোষিত হয়?",
          ].map((q) => (
            <div key={q} className="rounded-field border border-line bg-paper px-4 py-3 text-left text-sm font-medium">
              {q}
            </div>
          ))}
        </div>
        <div className="relative pt-44">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand text-white">
            <Crown className="size-5" aria-hidden />
          </span>
          <Badge tone="brand" className="mt-4">
            Pro
          </Badge>
          <h2 className="mt-3 text-2xl font-bold tracking-tight">
            {active > 0 ? `আপনার ${active}টি ভুল জমে আছে` : "Your vault is waiting"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {active > 0
              ? `${active} mistakes are already stacked up from your exams. Retry them until each one is right — mastered questions leave the vault.`
              : "When you sit a mock, every question you get wrong or skip lands here automatically for focused retries."}
          </p>
          {preview && (
            <p className="tnum mt-3 text-xs text-muted">
              {active} to fix · {mastered} mastered · {preview.counts.total} total collected
            </p>
          )}
          <p className="mt-5 text-sm font-semibold text-ink">
            Pro · {PRO_PRICE_LABEL} / {PRO_DURATION_DAYS} days
          </p>
          <p className="mt-1 text-xs text-muted">bKash, Nagad or card · launch offer: activate without a card for now.</p>
          <Link href="/upgrade" className={`${buttonClasses("primary", "lg")} mt-5 w-full`}>
            Upgrade to Pro
          </Link>
          <Link href="/dashboard" className={`${buttonClasses("secondary", "md")} mt-3 w-full`}>
            Back to dashboard
          </Link>
        </div>
      </Card>
    </div>
  );
}

function VaultContent() {
  const router = useRouter();
  const source = useCallback(() => api.get<VaultResponse>("/mistake-vault"), []);
  const { data, error, loading, reload } = useFetch(source);
  const [tab, setTab] = useState<Tab>("ACTIVE");
  const [kind, setKind] = useState<Kind>("all");
  const [subject, setSubject] = useState("all");
  const [topic, setTopic] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function retry(dueCount: number) {
    setStarting(true);
    setStartError(null);
    try {
      const r = await api.post<{ redirect: string }>("/mistake-vault/retry", { count: Math.min(RETRY_BATCH, dueCount) });
      router.push(r.redirect);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_IN_PROGRESS" && err.details) {
        router.push(`/exam/${(err.details as { attemptId: string }).attemptId}`);
        return;
      }
      if (err instanceof ApiError && err.code === "VAULT_NOT_DUE" && err.details) {
        // Another tab may have reviewed them; refresh so the queue reflects it.
        void reload();
      }
      setStartError(err instanceof Error ? err.message : "Could not start the retry");
    } finally {
      setStarting(false);
    }
  }

  const items = useMemo(() => data?.items ?? [], [data]);
  const subjects = useMemo(() => Array.from(new Set(items.map((i) => i.subject))).sort(), [items]);
  const topics = useMemo(
    () => Array.from(new Set(items.filter((i) => subject === "all" || i.subject === subject).map((i) => i.topic))).sort(),
    [items, subject],
  );
  const term = search.trim().toLowerCase();
  const visible = useMemo(() => {
    const seen = new Set<string>();
    return items.filter((i) => {
      if (seen.has(i.questionId)) return false;
      if (i.status !== tab) return false;
      if (tab === "ACTIVE") {
        if (kind === "wrong" && i.wrongCount === 0) return false;
        if (kind === "skipped" && i.wrongCount > 0) return false;
      }
      if (subject !== "all" && i.subject !== subject) return false;
      if (topic !== "all" && i.topic !== topic) return false;
      if (term && !`${i.question} ${i.subject} ${i.topic}`.toLowerCase().includes(term)) return false;
      seen.add(i.questionId);
      return true;
    });
  }, [items, tab, kind, subject, topic, term]);

  if (loading) return <PageLoader label="Opening your vault…" />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  const { counts } = data;
  const masteryPct = counts.total > 0 ? Math.round((counts.mastered / counts.total) * 100) : 0;
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const pageItems = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = kind !== "all" || subject !== "all" || topic !== "all" || term.length > 0;

  function resetPage() {
    setPage(1);
  }

  return (
    <div className="motion-enter flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Mistake Vault</h1>
        <p className="mt-1 text-ink-soft">
          Your personal list of questions to fix. Reviews repeat 1 → 3 → 7 days apart until you master each one — a miss sends it back to the front of the queue.
        </p>
      </header>

      <Card className="flex flex-col gap-4 bg-navy-deep p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <VaultIcon className="size-5" aria-hidden />
            {counts.due > 0
              ? `${counts.due} due today`
              : counts.active === 0
                ? "Your vault is clear"
                : `${counts.active} question${counts.active === 1 ? "" : "s"} waiting`}
          </p>
          <p className="mt-1 text-sm text-white/70">
            {counts.due > 0
              ? "Reviews repeat 1 → 3 → 7 days apart. Answer right to move up the schedule; a miss sends it back to day one."
              : counts.active === 0
                ? "Wrong or skipped exam questions appear here automatically — tomorrow at the earliest."
                : counts.nextDueAt
                  ? `Nothing due for review right now — the next one arrives ${formatDate(counts.nextDueAt)}.`
                  : "Reviews are spread out so nothing piles up."}
          </p>
          {counts.total > 0 && (
            <div className="mt-4 max-w-sm">
              <div className="flex items-center justify-between text-xs text-white/70">
                <span>Mastery progress</span>
                <span className="tnum font-semibold text-white">
                  {counts.mastered}/{counts.total} · {masteryPct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[#8fb4ff] transition-[width] duration-500" style={{ width: `${masteryPct}%` }} />
              </div>
            </div>
          )}
        </div>
        <Button
          variant="secondary"
          size="lg"
          loading={starting}
          disabled={counts.due === 0}
          onClick={() => void retry(counts.due)}
          className="shrink-0 border-white/30 bg-white text-ink hover:border-white"
        >
          <RotateCcw className="size-4" aria-hidden /> {counts.due > 0 ? "Review due questions" : "Nothing due yet"}
        </Button>
      </Card>
      {startError && <p className="text-sm text-cherry">{startError}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-2" role="tablist" aria-label="Vault status">
          {(["ACTIVE", "MASTERED"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                resetPage();
              }}
              className={`flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${tab === t ? "bg-brand text-white" : "bg-surface text-ink-soft hover:bg-line"}`}
            >
              {t === "ACTIVE" ? "To fix" : "Mastered"} <span className="tnum text-xs opacity-70">{t === "ACTIVE" ? counts.active : counts.mastered}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative flex-1 sm:min-w-56">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
            placeholder="Search questions, subjects, topics"
            aria-label="Search vault"
            className={`${inputClass()} pl-10`}
          />
        </label>
        <select
          aria-label="Filter by subject"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            setTopic("all");
            resetPage();
          }}
          className={`${inputClass()} sm:w-48`}
        >
          <option value="all">All subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by topic"
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value);
            resetPage();
          }}
          className={`${inputClass()} sm:w-44`}
        >
          <option value="all">All topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {tab === "ACTIVE" && (
          <select
            aria-label="Filter by mistake type"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Kind);
              resetPage();
            }}
            className={`${inputClass()} sm:w-36`}
          >
            <option value="all">All types</option>
            <option value="wrong">Wrong</option>
            <option value="skipped">Skipped</option>
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span className="tnum">
          {visible.length} question{visible.length === 1 ? "" : "s"}
          {hasFilters ? " match" : ""}
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setKind("all");
              setSubject("all");
              setTopic("all");
              setSearch("");
              resetPage();
            }}
            className="font-medium text-ink underline underline-offset-4"
          >
            Clear filters
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-ink-soft">
            {hasFilters
              ? "No questions match these filters."
              : tab === "ACTIVE"
                ? "Nothing left to fix — take another exam to fill the vault."
                : "Questions you answer correctly in a retry will show up here."}
          </p>
        </Card>
      ) : (
        <>
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {pageItems.map((item) => (
              <li key={item.id}>
                <details className="group px-4 py-3 open:bg-paper/60">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-1 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate text-base font-medium">{item.question}</span>
                    {tab === "ACTIVE" &&
                      (item.due ? (
                        <Badge tone="amber">Due today</Badge>
                      ) : (
                        <Badge tone="neutral">Next {formatDate(item.dueAt)}</Badge>
                      ))}
                    <Badge tone={tab === "MASTERED" ? "brand" : item.wrongCount > 0 ? "cherry" : "amber"}>
                      {tab === "MASTERED" ? "Mastered ✓" : item.wrongCount === 0 ? "Skipped" : item.wrongCount === 1 ? "Missed once" : `Missed ×${item.wrongCount}`}
                    </Badge>
                    <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <div className="pt-3 pb-2">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <Badge>{item.subject}</Badge>
                      <Badge tone="neutral">{item.topic}</Badge>
                      {item.isPlaceholder && <Badge tone="amber">Sample question</Badge>}
                      {tab === "ACTIVE" && (
                        <Badge tone="neutral">
                          Review {item.stage + 1} of 3 · next {formatDate(item.dueAt)}
                        </Badge>
                      )}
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
          {pages > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm text-muted">
              <span className="tnum">
                Page {safePage} of {pages}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                  <ChevronLeft className="size-4" aria-hidden />
                </Button>
                <Button variant="secondary" size="sm" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)} aria-label="Next page">
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
