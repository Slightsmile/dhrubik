import { twMerge } from "tailwind-merge";

/** Merges class names so a later utility overrides an earlier conflicting one. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return twMerge(classes.filter(Boolean).join(" "));
}
