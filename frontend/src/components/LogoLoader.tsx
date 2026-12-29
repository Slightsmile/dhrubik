"use client";

import Image from "next/image";
import { cn } from "@/lib/cn";

const MARK = { src: "/logo-mark.svg", width: 466, height: 422 };

/**
 * The Dhrubik logo wipes in diagonally from the bottom-left corner to the
 * top-right, then a soft sheen keeps travelling the same way while an
 * auth-gated view loads. Never gates the landing page.
 */
export function LogoLoader({ label = "Loading…" }: { label?: string }) {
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
