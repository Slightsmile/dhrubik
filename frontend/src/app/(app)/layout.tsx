"use client";

import { AppShell } from "@/components/AppShell";
import { useRequireUser } from "@/lib/useRequireUser";
import { PageLoader } from "@/components/ui";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready } = useRequireUser();
  if (!ready) return <PageLoader />;
  return <AppShell>{children}</AppShell>;
}
