"use client";

import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useRequireUser } from "@/lib/useRequireUser";
import { Badge, PageLoader, buttonClasses } from "@/components/ui";
import { Logo } from "@/components/Logo";

export const ADMIN_TABS = [
  { id: "overview", label: "Overview" },
  { id: "questions", label: "Questions" },
  { id: "subjects", label: "Subjects & topics" },
  { id: "users", label: "Users" },
  { id: "subscriptions", label: "Subscriptions" },
  { id: "results", label: "Results" },
  { id: "configs", label: "Exam settings" },
] as const;

export type AdminTab = (typeof ADMIN_TABS)[number]["id"];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { ready, user } = useRequireUser({ adminOnly: true });
  const { logout } = useAuth();

  if (!ready) return <PageLoader />;

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <Link href="/dashboard" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-paper" aria-label="Back to the app">
              <ArrowLeft className="size-5" aria-hidden />
            </Link>
            <Logo className="h-6 shrink-0 sm:h-7" />
            <Badge tone="moss" className="shrink-0">Admin</Badge>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-sm text-ink-soft sm:inline">{user?.name}</span>
            <button type="button" onClick={() => void logout()} className={`${buttonClasses("ghost", "sm")} px-2.5`} aria-label="Log out">
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-24 md:pb-12">{children}</main>
    </div>
  );
}
