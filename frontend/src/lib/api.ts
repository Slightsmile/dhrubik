import type { ConfigMode, ExamMode } from "./types";

// Same-origin "/api" is proxied to the Express backend by next.config.ts.
const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      credentials: "include",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0, "NETWORK_ERROR");
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const body = (data ?? {}) as { error?: string; code?: string; details?: unknown };
    throw new ApiError(body.error || `Request failed (${res.status})`, res.status, body.code, body.details);
  }
  return data as T;
}

function withBody(method: string, body: unknown): RequestInit {
  return body === undefined ? { method } : { method, body: JSON.stringify(body) };
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, withBody("POST", body)),
  put: <T>(path: string, body?: unknown) => request<T>(path, withBody("PUT", body)),
  patch: <T>(path: string, body?: unknown) => request<T>(path, withBody("PATCH", body)),
  delete: <T>(path: string, body?: unknown) => request<T>(path, body === undefined ? { method: "DELETE" } : { method: "DELETE", body: JSON.stringify(body) }),
};

export const MODE_LABEL: Record<ExamMode, string> = {
  FULL_MOCK: "Full Mock Exam",
  QUICK_RUN: "Quick Commute Run",
  MISTAKE_VAULT: "Mistake Vault Retry",
};

export const CONFIG_MODES: ConfigMode[] = ["FULL_MOCK", "QUICK_RUN"];

/** True when the text contains Bengali script (used to pick the Bangla font). */
export function hasBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDuration(minutes: number): string {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

const SHORT_SUBJECT: Record<string, string> = {
  "Bangla Language & Literature": "Bangla",
  "English Language & Literature": "English",
  "Geography, Environment & Disaster": "Geography",
  "International Affairs": "International",
  "Bangladesh Affairs": "Bangladesh",
  "General Science": "Science",
  "Computer & ICT": "Computer",
  "Mathematical Reasoning": "Maths",
  "Mental Ability": "Mental",
  "Ethics & Good Governance": "Ethics",
};

/** Compact label for chart axes. */
export function shortName(name: string): string {
  return SHORT_SUBJECT[name] ?? (name.length > 16 ? `${name.slice(0, 15)}…` : name);
}
