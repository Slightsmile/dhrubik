"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

/* ── Button ────────────────────────────────────────────────────────────────── */

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-deep active:scale-[0.985] disabled:bg-brand/40",
  secondary: "border border-line-strong bg-surface text-ink hover:border-brand active:scale-[0.985] disabled:text-muted",
  ghost: "text-ink hover:bg-ink/5 disabled:text-muted",
  danger: "bg-cherry text-white hover:brightness-95 active:scale-[0.985] disabled:bg-cherry/40",
};

// min-h-12 keeps every control comfortably thumb-sized on phones.
const SIZES: Record<Size, string> = {
  sm: "min-h-10 px-3 text-sm gap-1.5",
  md: "min-h-12 px-5 text-base gap-2",
  lg: "min-h-14 px-6 text-base gap-2",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className = "") {
  return cn(
    "inline-flex cursor-pointer items-center justify-center rounded-full font-semibold tracking-tight transition-[background-color,border-color,transform,opacity] duration-150 select-none disabled:cursor-not-allowed disabled:active:scale-100",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function Button({ variant = "primary", size = "md", loading = false, className = "", children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      // While loading, the spinner replaces any leading icon in `children`
      // so the button never shows two icons at once.
      className={buttonClasses(variant, size, cn(className, loading && "[&>svg]:hidden"))}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && (
        <span className="inline-flex shrink-0" aria-hidden>
          <LoaderCircle className="size-4 animate-spin" />
        </span>
      )}
      {children}
    </button>
  );
}

/* ── Surfaces ───────────────────────────────────────────────────────────────── */

// className is merged, so e.g. bg-brand here wins over the default bg-surface
// (in Tailwind 4 two bg-* utilities are otherwise decided by stylesheet order).
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-card border border-line bg-surface", className)}>{children}</div>;
}

export function Reveal({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      element?.classList.add("is-visible");
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.classList.add("is-visible");
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref} className={cn("motion-reveal", className)}>{children}</div>;
}

type Tone = "neutral" | "brand" | "cherry" | "amber";
const TONES: Record<Tone, string> = {
  neutral: "bg-paper text-ink-soft border-line",
  brand: "bg-brand-soft text-brand-deep border-brand/20",
  cherry: "bg-cherry-soft text-cherry border-cherry/20",
  amber: "bg-amber-soft text-amber border-amber/20",
};

export function Badge({ tone = "neutral", className = "", children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Spinner({ className = "size-6" }: { className?: string }) {
  return <LoaderCircle className={`animate-spin text-muted ${className}`} aria-label="Loading" />;
}

/** Thin progress line at the top of the viewport, scaled by scroll position. */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return <div ref={ref} aria-hidden className="scroll-progress" style={{ transform: "scaleX(0)" }} />;
}

/** Gently pulls an element toward the cursor on fine-pointer devices. */
export function Magnetic({ children, strength = 5, className = "" }: { children: React.ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  function onMove(e: React.MouseEvent<HTMLSpanElement>) {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const x = Math.max(-strength, Math.min(strength, nx * strength * 2));
    const y = Math.max(-strength, Math.min(strength, ny * strength * 2));
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
  function onLeave() {
    if (ref.current) ref.current.style.transform = "";
  }
  return (
    <span
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={cn("inline-flex transition-transform duration-200 ease-out will-change-transform", className)}
    >
      {children}
    </span>
  );
}

/** Shimmering placeholder block used while real page content streams in. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton-shimmer rounded-field", className)} />;
}

/**
 * Counts from 0 to `value` on first view (or on mount for `immediate`).
 * Respects prefers-reduced-motion; `format` handles decimals and numerals.
 */
export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toString(),
  duration = 650,
  immediate = false,
  className = "",
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  immediate?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<number | null>(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      const id = window.setTimeout(() => setShown(null), 0);
      return () => window.clearTimeout(id);
    }
    let raf = 0;
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const begin = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - begin) / duration);
        setShown(value * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(step);
        else setShown(null);
      };
      raf = requestAnimationFrame(step);
    };
    if (immediate) {
      run();
      return () => cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration, immediate]);

  return (
    <span ref={ref} className={className}>
      {shown === null ? format(value) : format(shown)}
    </span>
  );
}

export function PageLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50dvh] flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-2/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
      </div>
      <Skeleton className="h-36" />
      <p className="flex items-center justify-center gap-2 text-sm text-muted">
        <Spinner className="size-4" /> {label}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="mx-auto max-w-md p-6 text-center">
      <p className="text-base font-semibold text-ink">Something went wrong</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}

/* ── Form field ─────────────────────────────────────────────────────────────── */

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-soft">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-sm text-cherry">{error}</span> : hint ? <span className="mt-1.5 block text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass = (invalid = false) =>
  `min-h-12 w-full rounded-field border bg-surface px-4 text-base text-ink placeholder:text-muted/70 outline-none transition-[border-color,box-shadow] focus:border-ink focus:ring-2 focus:ring-ink/10 ${
    invalid ? "border-cherry" : "border-line-strong"
  }`;

/* ── Modal (native <dialog>: focus trap + Escape for free) ─────────────────── */

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const restoreFocusTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // Remember what had focus so closing returns the user there.
      restoreFocusTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      // Native <dialog> traps focus and handles Escape; a [data-autofocus]
      // child overrides the default first-control focus.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) {
      dialog.close();
      restoreFocusTo.current?.focus();
      restoreFocusTo.current = null;
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-card border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/55 open:animate-[modal-in_160ms_ease-out]"
    >
      {open && (
        <div className="p-5 sm:p-6">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">{title}</h2>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
