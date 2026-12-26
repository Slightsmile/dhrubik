import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * The Dhrubik logo, as vector art. `full` is the mark with the wordmark
 * (headers, footer); `mark` is the "D" alone. The dark variants are for dark
 * backgrounds — the default ones are navy and disappear there.
 */
export function Logo({ variant = "full", theme = "light", className = "" }: { variant?: "full" | "mark"; theme?: "light" | "dark"; className?: string }) {
  const src = variant === "mark" ? (theme === "dark" ? "/logo-mark-dark.svg" : "/logo-mark.svg") : theme === "dark" ? "/logo-dark.svg" : "/logo.svg";
  const [width, height] = variant === "mark" ? [466, 422] : theme === "dark" ? [2389, 422] : [1952, 423];
  return (
    // SVGs are served as-is: the Next image optimizer does not process them.
    <Image src={src} alt="Dhrubik" width={width} height={height} unoptimized priority className={cn(variant === "mark" ? "h-8 w-auto" : "h-7 w-auto", className)} />
  );
}
