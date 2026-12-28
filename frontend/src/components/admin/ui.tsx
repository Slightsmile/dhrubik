"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { ApiError } from "@/lib/api";
import type { Page } from "@/lib/adminTypes";
import { Button, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

/** Picks the Bangla or English variant based on the site language. */
export function useT() {
  const { lang } = useLang();
  return (bn: string, en: string) => (lang === "bn" ? bn : en);
}

export function DataTable({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead className="bg-paper text-xs font-semibold tracking-[0.14em] text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3">
                {h.toUpperCase()}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Cell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block w-full flex-1 sm:max-w-sm">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass(), "pr-4 pl-10")}
        aria-label={placeholder}
      />
    </label>
  );
}

/** Previous / Next pager driven by the API's page metadata. */
export function Pager({ page, onChange }: { page: Page<unknown>; onChange: (page: number) => void }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-muted">
      <span className="tnum">
        {t(`${page.total}টি রেকর্ড`, `${page.total} record${page.total === 1 ? "" : "s"}`)} · {t(`পৃষ্ঠা ${page.page} / ${page.pages}`, `page ${page.page} of ${page.pages}`)}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page.page <= 1} onClick={() => onChange(page.page - 1)} aria-label={t("আগের পৃষ্ঠা", "Previous page")}>
          <ChevronLeft className="size-4" aria-hidden />
        </Button>
        <Button variant="secondary" size="sm" disabled={page.page >= page.pages} onClick={() => onChange(page.page + 1)} aria-label={t("পরের পৃষ্ঠা", "Next page")}>
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong");

/** The API's validation message for one field, if any. */
export function fieldError(err: unknown, field: string): string | undefined {
  if (err instanceof ApiError && Array.isArray(err.details)) {
    return (err.details as { field: string; message: string }[]).find((d) => d.field === field)?.message;
  }
  return undefined;
}

/** Wraps a mutation: exposes a busy flag and the error so forms can show field messages. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function run(fn: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (err) {
      setError(err);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run, clear: () => setError(null) };
}

/** Debounced copy of a value, for search-as-you-type. */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
