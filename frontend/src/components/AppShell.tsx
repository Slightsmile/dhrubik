"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Crown, Home, LogOut, Shield, Sparkles, Trophy, UserRound, Vault } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";
import { Badge, Button, Modal, ScrollProgress, Skeleton } from "@/components/ui";
import { Logo } from "@/components/Logo";

const NAV = [
  { href: "/dashboard", label: "Home", bn: "হোম", icon: Home },
  { href: "/mistake-vault", label: "Vault", bn: "ভল্ট", icon: Vault },
  { href: "/ai", label: "AI Coach", bn: "AI কোচ", icon: Sparkles },
  { href: "/results", label: "Results", bn: "ফলাফল", icon: Trophy },
  { href: "/profile", label: "Profile", bn: "প্রোফাইল", icon: UserRound },
];

function isNested(active: string | null, href: string) {
  if (!active) return false;
  return active === href || active.startsWith(`${href}/`);
}

function DesktopNav({ active, isAdmin }: { active: string | null; isAdmin: boolean }) {
  const { lang } = useLang();
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
      {NAV.map(({ href, label, bn }) => {
        const current = isNested(active, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`rounded-full px-3 py-2 text-sm font-medium transition-colors ${
              current ? "bg-brand text-white" : "text-ink-soft hover:bg-ink/5"
            }`}
          >
            {lang === "bn" ? bn : label}
          </Link>
        );
      })}
      {isAdmin && (
        <Link
          href="/admin"
          aria-current={isNested(active, "/admin") ? "page" : undefined}
          className={`rounded-full px-3 py-2 text-sm font-medium transition-colors ${isNested(active, "/admin") ? "bg-brand text-white" : "text-ink-soft hover:bg-ink/5"}`}
        >
          Admin
        </Link>
      )}
    </nav>
  );
}

function BottomNav({ active }: { active: string | null }) {
  const { lang } = useLang();
  return (
    <nav
      className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label="Main"
    >
      <div className="grid grid-cols-5">
        {NAV.map(({ href, label, bn, icon: Icon }) => {
          const current = isNested(active, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${current ? "text-ink" : "text-muted"}`}
            >
              <Icon className={`size-5 ${current ? "text-brand-deep" : ""}`} aria-hidden />
              {lang === "bn" ? bn : label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// usePathname() is URL data, so under cacheComponents it must sit inside
// Suspense. The shell itself stays static: only the highlight is streamed.
function LiveDesktopNav({ isAdmin }: { isAdmin: boolean }) {
  return <DesktopNav active={usePathname()} isAdmin={isAdmin} />;
}

function LiveBottomNav() {
  return <BottomNav active={usePathname()} />;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, plan, isAdmin, isPro, logout } = useAuth();
  const { lang } = useLang();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointer(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      await logout();
      setMenuOpen(false);
      setLogoutOpen(false);
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  }

  const planLabel = isAdmin ? "ADMIN" : plan?.isActivePro ? "PRO" : "FREE";

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollProgress />
      <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2" aria-label="Dashboard">
            <Logo className="h-7" />
          </Link>

          <Suspense fallback={<Skeleton className="hidden h-9 w-72 rounded-full md:block" />}>
            <LiveDesktopNav isAdmin={isAdmin} />
          </Suspense>

          <div className="flex items-center gap-1.5">
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={lang === "bn" ? "অ্যাকাউন্ট মেনু" : "Account menu"}
                className="flex min-h-10 items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-ink/5"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                  {initials(user?.name ?? "?")}
                </span>
                <span className="hidden max-w-32 truncate text-sm font-medium text-ink-soft sm:inline">{user?.name}</span>
                <ChevronDown className="hidden size-4 text-muted sm:block" aria-hidden />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="menu-in absolute right-0 mt-2 w-60 overflow-hidden rounded-card border border-line bg-surface shadow-[0_18px_40px_-20px_rgba(13,18,16,0.35)]"
                >
                  <div className="border-b border-line px-4 py-3">
                    <p className="truncate text-sm font-semibold">{user?.name}</p>
                    <p className="truncate text-xs text-muted">{user?.email}</p>
                    <Badge tone={planLabel === "FREE" ? "neutral" : "brand"} className="mt-2">
                      {planLabel}
                    </Badge>
                  </div>
                  <div className="flex flex-col p-1.5 text-sm">
                    <Link href="/profile" role="menuitem" onClick={() => setMenuOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-field px-3 hover:bg-paper">
                      <UserRound className="size-4 text-muted" aria-hidden /> {lang === "bn" ? "প্রোফাইল" : "Profile"}
                    </Link>
                    {!isPro && (
                      <Link href="/upgrade" role="menuitem" onClick={() => setMenuOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-field px-3 hover:bg-paper">
                        <Crown className="size-4 text-brand-deep" aria-hidden /> {lang === "bn" ? "Pro নিন" : "Upgrade to Pro"}
                      </Link>
                    )}
                    {isAdmin && (
                      <Link href="/admin" role="menuitem" onClick={() => setMenuOpen(false)} className="flex min-h-10 items-center gap-2.5 rounded-field px-3 hover:bg-paper">
                        <Shield className="size-4 text-muted" aria-hidden /> Admin
                      </Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setLogoutOpen(true);
                      }}
                      className="flex min-h-10 items-center gap-2.5 rounded-field px-3 text-left text-cherry hover:bg-cherry-soft"
                    >
                      <LogOut className="size-4" aria-hidden /> {lang === "bn" ? "লগ আউট" : "Log out"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 md:pb-12">{children}</main>

      <Suspense fallback={<Skeleton className="fixed inset-x-0 bottom-0 h-14 rounded-none md:hidden" />}>
        <LiveBottomNav />
      </Suspense>

      <Modal open={logoutOpen} onClose={() => setLogoutOpen(false)} title={lang === "bn" ? "লগ আউট করবেন?" : "Log out?"}>
        <p className="text-ink-soft">
          {lang === "bn"
            ? "আপনার পরীক্ষা ও ফলাফল সুরক্ষিত থাকবে। আবার লগ ইন করলে ঠিক জায়গা থেকেই শুরু করতে পারবেন।"
            : "Your exams and results stay saved. Log back in to pick up where you left off."}
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setLogoutOpen(false)}>
            {lang === "bn" ? "থাকুন" : "Stay"}
          </Button>
          <Button variant="danger" className="flex-1" loading={loggingOut} onClick={() => void confirmLogout()}>
            {lang === "bn" ? "লগ আউট" : "Log out"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
