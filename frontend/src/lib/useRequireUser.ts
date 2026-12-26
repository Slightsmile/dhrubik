"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth";

/**
 * Gate a page behind login (and optionally behind the ADMIN role).
 * Returns the auth state so the page can render a loader until resolved.
 */
export function useRequireUser(options: { adminOnly?: boolean } = {}) {
  const { status, user } = useAuth();
  const router = useRouter();
  const adminOnly = options.adminOnly ?? false;

  useEffect(() => {
    if (status === "loading") return;
    // Read the location at redirect time — a pathname hook would make every
    // page under this gate dynamic under cacheComponents.
    if (status === "anon") {
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (adminOnly && user && user.role !== "ADMIN") router.replace("/dashboard");
  }, [status, user, adminOnly, router]);

  return {
    ready: status === "authed" && !!user && (!adminOnly || user.role === "ADMIN"),
    user,
  };
}
