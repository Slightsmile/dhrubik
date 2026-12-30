"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "./cn";

export type Lang = "bn" | "en";

const STORAGE_KEY = "dhrubik.lang";

interface LangValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

const LangContext = createContext<LangValue | null>(null);

/**
 * Site language. Bangla is the default for BCS aspirants; the choice is kept
 * on the device so the landing page and auth screens remember it.
 */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const [savedLang, setSavedLang] = useState<Lang | null>(null);
  const lang = savedLang ?? "bn";

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        setSavedLang(saved === "bn" || saved === "en" ? saved : "bn");
      } catch {
        // Private mode / blocked storage: keep the default.
        setSavedLang("bn");
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const firstApply = useRef(true);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
    if (savedLang === null) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore blocked storage.
    }
    // Crossfade the current page without remounting it, so scroll position and
    // any half-filled form fields are preserved.
    if (firstApply.current) {
      firstApply.current = false;
      return;
    }
    document.documentElement.classList.remove("lang-swap");
    void document.documentElement.offsetWidth;
    document.documentElement.classList.add("lang-swap");
    const id = window.setTimeout(() => document.documentElement.classList.remove("lang-swap"), 260);
    return () => window.clearTimeout(id);
  }, [lang, savedLang]);

  const setLang = useCallback((next: Lang) => setSavedLang(next), []);
  const value = useMemo<LangValue>(() => ({ lang, setLang }), [lang, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside <LangProvider>");
  return ctx;
}

/** Compact বাংলা | EN switch used in the landing header, auth pages and profile. */
export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div
      role="group"
      aria-label={lang === "bn" ? "ভাষা" : "Language"}
      className={cn("inline-flex items-center rounded-full border border-line bg-surface p-0.5 text-xs font-semibold", className)}
    >
      {(
        [
          ["bn", "বাংলা", "Switch to Bangla"],
          ["en", "EN", "Switch to English"],
        ] as const
      ).map(([id, label, aria]) => (
        <button
          key={id}
          type="button"
          aria-label={aria}
          aria-pressed={lang === id}
          onClick={() => setLang(id)}
          className={cn(
            "min-h-10 rounded-full px-2.5 transition-colors sm:px-3",
            lang === id ? "bg-brand text-white" : "text-ink-soft hover:text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
