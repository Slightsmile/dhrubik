"use client";

import { useCallback } from "react";
import { api, MODE_LABEL } from "@/lib/api";
import type { AdminStats } from "@/lib/adminTypes";
import { Card, ErrorState, PageLoader } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";

export function Overview() {
  const source = useCallback(() => api.get<AdminStats>("/admin/stats"), []);
  const { data, error, loading, reload } = useFetch(source);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  const tiles = [
    { label: "Users", value: data.users, note: `${data.proUsers} on Pro` },
    { label: "Questions", value: data.questions, note: `${data.placeholders} sample · ${data.activeQuestions} active` },
    { label: "Submitted exams", value: data.attempts, note: `${data.todayAttempts} started today` },
  ];

  const modes = (["FULL_MOCK", "QUICK_RUN"] as const).map((mode) => ({ mode, label: MODE_LABEL[mode] }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="tnum mt-1 text-4xl font-bold tracking-[-0.04em]">{t.value}</p>
            <p className="mt-1 text-sm text-ink-soft">{t.note}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="text-lg font-semibold tracking-tight">Quick guide</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-ink-soft">
          <li>
            <strong className="text-ink">Questions</strong> — add, edit, deactivate or delete MCQs in Bangla or English. A question that has already been answered in an exam cannot be deleted; deactivate it instead.
          </li>
          <li>
            <strong className="text-ink">Subjects &amp; topics</strong> — every question belongs to one topic inside a subject. Results are broken down by both.
          </li>
          <li>
            <strong className="text-ink">Exam settings</strong> — {modes.map((m) => m.label).join(" and ")}: question count, duration, marking (+1 / −0.5 by default), pass mark and the Free daily limit.
          </li>
          <li>
            <strong className="text-ink">Users, Subscriptions and Results</strong> are read-only views of what the API stores.
          </li>
        </ul>
      </Card>
    </div>
  );
}
