"use client";

import { useState } from "react";
import { ADMIN_TABS, type AdminTab } from "./layout";
import { Overview } from "@/components/admin/Overview";
import { QuestionsPanel } from "@/components/admin/QuestionsPanel";
import { SubjectsPanel } from "@/components/admin/SubjectsPanel";
import { ConfigsPanel } from "@/components/admin/ConfigsPanel";
import { ResultsPanel, SubscriptionsPanel, UsersPanel } from "@/components/admin/PeoplePanel";
import { cn } from "@/lib/cn";

const PANELS: Record<AdminTab, React.ComponentType> = {
  overview: Overview,
  questions: QuestionsPanel,
  subjects: SubjectsPanel,
  users: UsersPanel,
  subscriptions: SubscriptionsPanel,
  results: ResultsPanel,
  configs: ConfigsPanel,
};

export default function AdminPage() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const Panel = PANELS[tab];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Admin</h1>
        <p className="mt-1 text-ink-soft">Manage the question bank, exam settings and keep an eye on users and results.</p>
      </header>

      <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" aria-label="Admin sections">
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn(
              "min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
              tab === t.id ? "bg-ink text-white" : "bg-surface text-ink-soft hover:bg-line",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div key={tab} className="motion-enter">
        <Panel />
      </div>
    </div>
  );
}
