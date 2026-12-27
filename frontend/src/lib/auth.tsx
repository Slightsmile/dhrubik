"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import type { MeResponse, PlanInfo, User } from "./types";

type Status = "loading" | "anon" | "authed";

interface AuthValue {
  status: Status;
  user: User | null;
  plan: PlanInfo | null;
  isAdmin: boolean;
  isPro: boolean;
  /** Re-fetches /auth/me — call after login, profile edits or checkout. */
  refresh: () => Promise<MeResponse | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

type State = { status: Status; user: User | null; plan: PlanInfo | null };

const ANON: State = { status: "anon", user: null, plan: null };

function authed(me: MeResponse): State {
  return { status: "authed", user: me.user, plan: me.plan };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading", user: null, plan: null });

  // Initial session check. State is only set from the promise callbacks.
  useEffect(() => {
    void api.get<MeResponse>("/auth/me").then(
      (me) => {
        setState(authed(me));
      },
      () => {
        setState(ANON);
      },
    );
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<MeResponse>("/auth/me");
      setState(authed(me));
      return me;
    } catch {
      setState(ANON);
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setState(ANON);
    }
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status: state.status,
      user: state.user,
      plan: state.plan,
      isAdmin: state.user?.role === "ADMIN",
      // Admins get Pro features without a subscription (matches requirePro on the API).
      isPro: (state.plan?.isActivePro ?? false) || state.user?.role === "ADMIN",
      refresh,
      logout,
    }),
    [state, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
