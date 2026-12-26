"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth";

/**
 * Gate a page behind login (and optionally behind the ADMIN role).
 * Returns the auth state so the page can render a loader until resolved.
 */
export function useRequireUser(options: { adminOnly?: boolean } = {}) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const adminOnly = options.adminOnly ?? false;

  useEffect(() => {
    if (status === "loading") return;
    if (status === "anon") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (adminOnly && user && user.role !== "ADMIN") router.replace("/dashboard");
  }, [status, user, adminOnly, router, pathname]);

  return {
    ready: status === "authed" && !!user && (!adminOnly || user.role === "ADMIN"),
    user,
  };
}
