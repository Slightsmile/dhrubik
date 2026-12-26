import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * The Dhrubik logo. `full` is the mark with the wordmark (headers, footer);
 * `mark` is the "D" alone, for tight spots and next to a text label.
 */
export function Logo({ variant = "full", className = "" }: { variant?: "full" | "mark"; className?: string }) {
  if (variant === "mark") {
    return <Image src="/logo-mark.png" alt="Dhrubik" width={64} height={64} priority className={cn("h-8 w-8", className)} />;
  }
  return <Image src="/logo.png" alt="Dhrubik" width={591} height={128} priority className={cn("h-7 w-auto", className)} />;
}
