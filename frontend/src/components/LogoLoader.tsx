"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";

const MARK = { src: "/logo-mark.svg", width: 466, height: 422 };
const FULL = { src: "/logo.svg", width: 1952, height: 423 };

/**
 * The Dhrubik logo wipes in diagonally from the bottom-left corner to the
 * top-right, then a soft sheen keeps travelling the same way while work is
 * still in progress. Used as the first-load splash and the auth-gate loader.
 */
export function LogoLoader({ variant = "inline", label = "Loading…" }: { variant?: "inline" | "overlay"; label?: string }) {
  if (variant === "overlay") return <Preloader />;

  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center" role="status" aria-live="polite">
      <LogoArt asset={MARK} size="md" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

function LogoArt({ asset, size }: { asset: { src: string; width: number; height: number }; size: "md" | "lg" }) {
  return (
    <span
      className={cn("logo-loader", size === "lg" ? "logo-loader-lg" : "logo-loader-md")}
      style={{ "--logo-asset": `url("${asset.src}")` } as React.CSSProperties}
      aria-hidden
    >
      <Image
        src={asset.src}
        alt=""
        width={asset.width}
        height={asset.height}
        unoptimized
        priority
        draggable={false}
        className="logo-loader-mark"
      />
      <span className="logo-loader-sheen" />
    </span>
  );
}

/** Full-screen first-load splash: plays once, then fades away. */
function Preloader() {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    // Reduced-motion users never see the splash — CSS hides `.logo-preloader`.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const leave = window.setTimeout(() => setLeaving(true), 1100);
    const remove = window.setTimeout(() => setGone(true), 1500);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(remove);
    };
  }, []);

  if (gone) return null;

  return (
    <div className={cn("logo-preloader", leaving && "is-leaving")} role="status" aria-live="polite">
      <LogoArt asset={FULL} size="lg" />
      <span className="sr-only">Loading Dhrubik…</span>
    </div>
  );
}
