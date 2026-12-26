"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";

export interface FetchState<T> {
  data: T | null;
  error: ApiError | null;
  /** True only before the first successful or failed response. */
  loading: boolean;
  /** Re-runs the request. Resolves once the state has been updated. */
  reload: () => Promise<void>;
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  return new ApiError(err instanceof Error ? err.message : "Something went wrong", 0, "UNKNOWN");
}

/**
 * Fetches `source()` on mount and whenever `source` changes. State is only set
 * from inside the promise callbacks, so no setState runs synchronously in an
 * effect. Pass a memoised `source` (useCallback) — it is the dependency.
 *
 * Returns the last good `data` while reloading or after an error, so a retry
 * doesn't blank the screen.
 */
export function useFetch<T>(source: () => Promise<T>): FetchState<T> {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null }>({ data: null, error: null });

  const load = useCallback((): Promise<void> => {
    return source().then(
      (data) => {
        setState({ data, error: null });
      },
      (err: unknown) => {
        setState((prev) => ({ data: prev.data, error: toApiError(err) }));
      },
    );
  }, [source]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data: state.data, error: state.error, loading: state.data === null && state.error === null, reload: load };
}
