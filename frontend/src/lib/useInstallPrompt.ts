"use client";

import { useCallback, useEffect, useState } from "react";

/** Chrome fires this when the app meets the install criteria. Not in the DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    /** Captured by the inline script in app/layout.tsx before React mounts. */
    __dhrubikInstallPrompt?: BeforeInstallPromptEvent;
  }
}

type InstallState =
  | { kind: "standalone" } // already installed (or running as an app)
  | { kind: "promptable"; event: BeforeInstallPromptEvent } // browser can show its install dialog
  // No dialog offered (or none yet); the user adds it from the browser menu.
  // `canPrompt` is true in browsers that do have an install dialog (Chromium).
  | { kind: "manual"; ios: boolean; canPrompt: boolean }
  | { kind: "unsupported" };

function detect(): InstallState {
  if (typeof window === "undefined") return { kind: "unsupported" };
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return { kind: "standalone" };
  // Chrome fires `beforeinstallprompt` once per load, often before this component exists.
  if (window.__dhrubikInstallPrompt) return { kind: "promptable", event: window.__dhrubikInstallPrompt };
  return {
    kind: "manual",
    ios: /iphone|ipad|ipod/i.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1),
    canPrompt: "onbeforeinstallprompt" in window,
  };
}

/**
 * Whether this browser can install the app and, if so, how to trigger it.
 * iOS never offers a dialog: the only route is Safari's "Add to Home Screen".
 */
export function useInstallPrompt() {
  // Detect only after mount so server HTML and the first client render agree.
  const [state, setState] = useState<InstallState>({ kind: "unsupported" });

  useEffect(() => {
    const detectId = window.setTimeout(() => setState(detect()), 0);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      const prompt = e as BeforeInstallPromptEvent;
      window.__dhrubikInstallPrompt = prompt;
      setState({ kind: "promptable", event: prompt });
    };
    const onInstalled = () => {
      window.__dhrubikInstallPrompt = undefined;
      setState({ kind: "standalone" });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.clearTimeout(detectId);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  /** Show the browser's install dialog. Resolves true if the user accepted. */
  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (state.kind !== "promptable") return false;
    const { event } = state;
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome !== "accepted") return false;
    setState(detect());
    return true;
  }, [state]);

  const dismiss = useCallback(() => setState(detect()), []);

  return { state, promptInstall, dismiss };
}
