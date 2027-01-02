"use client";

import { useEffect, useRef, useState } from "react";
import { ADMIN_TABS, type AdminTab } from "./layout";
import { Overview } from "@/components/admin/Overview";
import { QuestionsPanel } from "@/components/admin/QuestionsPanel";
import { SubjectsPanel } from "@/components/admin/SubjectsPanel";
import { ConfigsPanel } from "@/components/admin/ConfigsPanel";
import { AuditPanel } from "@/components/admin/AuditPanel";
import { ResultsPanel, SubscriptionsPanel, UsersPanel } from "@/components/admin/PeoplePanel";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";

const PANELS: Record<AdminTab, React.ComponentType> = {
  overview: Overview,
  questions: QuestionsPanel,
  subjects: SubjectsPanel,
  users: UsersPanel,
  subscriptions: SubscriptionsPanel,
  results: ResultsPanel,
  configs: ConfigsPanel,
  audit: AuditPanel,
};

export default function AdminPage() {
  const { lang } = useLang();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const Panel = PANELS[tab];

  useEffect(() => {
    const measure = () => {
      const index = ADMIN_TABS.findIndex((t) => t.id === tab);
      const el = index >= 0 ? tabRefs.current[index] : null;
      setPill(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [tab, lang]);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] md:text-4xl">{lang === "bn" ? "অ্যাডমিন" : "Admin"}</h1>
        <p className="mt-1 text-ink-soft">
          {lang === "bn"
            ? "প্রশ্ন ব্যাংক, পরীক্ষার সেটিংস আর ব্যবহারকারী ও ফলাফল এক জায়গায় দেখুন।"
            : "Manage the question bank, exam settings and keep an eye on users and results."}
        </p>
      </header>

      <nav className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" aria-label="Admin sections">
        <span
          aria-hidden
          className="admin-pill absolute top-0 h-11 rounded-full bg-brand"
          style={{ width: pill?.width ?? 0, transform: `translateX(${pill?.left ?? 0}px)`, opacity: pill ? 1 : 0 }}
        />
        {ADMIN_TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn(
              "relative z-10 min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
              tab === t.id ? "text-white" : "bg-surface text-ink-soft hover:bg-line",
            )}
          >
            {lang === "bn" ? t.bn : t.label}
          </button>
        ))}
      </nav>

      <div key={tab} className="motion-enter">
        <Panel />
      </div>
    </div>
  );
}
