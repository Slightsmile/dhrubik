"use client";

import { AppShell } from "@/components/AppShell";
import { useRequireUser } from "@/lib/useRequireUser";
import { LogoLoader } from "@/components/LogoLoader";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready } = useRequireUser();
  if (!ready) return <LogoLoader label="Loading your account…" />;
  return <AppShell>{children}</AppShell>;
}
