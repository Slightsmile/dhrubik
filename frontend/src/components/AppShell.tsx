"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, LogOut, Sparkles, Trophy, UserRound, Vault } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Badge, buttonClasses } from "@/components/ui";

const NAV = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/mistake-vault", label: "Vault", icon: Vault },
  { href: "/ai", label: "AI Coach", icon: Sparkles },
  { href: "/results", label: "Results", icon: Trophy },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function isNested(active: string | null, href: string) {
  return active !== null && (active === href || active.startsWith(`${href}/`));
}

function DesktopNav({ active, isAdmin }: { active: string | null; isAdmin: boolean }) {
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
      {NAV.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className={`rounded-full px-3 py-2 text-sm font-medium transition-colors ${
            isNested(active, href) ? "bg-ink text-white" : "text-ink-soft hover:bg-ink/5"
          }`}
        >
          {label}
        </Link>
      ))}
      {isAdmin && (
        <Link href="/admin" className={`rounded-full px-3 py-2 text-sm font-medium transition-colors ${isNested(active, "/admin") ? "bg-ink text-white" : "text-ink-soft hover:bg-ink/5"}`}>
          Admin
        </Link>
      )}
    </nav>
  );
}

function BottomNav({ active }: { active: string | null }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label="Main"
    >
      <div className="grid grid-cols-5">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isNested(active, href) ? "text-ink" : "text-muted"}`}>
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

// usePathname() is URL data, so under cacheComponents it must sit inside
// Suspense. The shell itself stays static: only the highlight is streamed,
// and the fallback is the same markup with nothing highlighted.
function LiveDesktopNav({ isAdmin }: { isAdmin: boolean }) {
  return <DesktopNav active={usePathname()} isAdmin={isAdmin} />;
}

function LiveBottomNav() {
  return <BottomNav active={usePathname()} />;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, plan, isAdmin, logout } = useAuth();
  const router = useRouter();

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Link href="/dashboard" className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-[0.18em]">MARKORA</span>
            <span className="hidden text-xs font-medium text-muted sm:inline">BCS Preliminary</span>
          </Link>

          <Suspense fallback={<DesktopNav active={null} isAdmin={isAdmin} />}>
            <LiveDesktopNav isAdmin={isAdmin} />
          </Suspense>

          <div className="flex items-center gap-2">
            <Badge tone={plan?.isActivePro ? "moss" : "neutral"}>{plan?.isActivePro ? "PRO" : "FREE"}</Badge>
            <span className="hidden max-w-40 truncate text-sm text-ink-soft sm:inline">{user?.name}</span>
            <button type="button" onClick={onLogout} className={`${buttonClasses("ghost", "sm")} px-2.5`} aria-label="Log out">
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 md:pb-12">{children}</main>

      <Suspense fallback={<BottomNav active={null} />}>
        <LiveBottomNav />
      </Suspense>
    </div>
  );
}
