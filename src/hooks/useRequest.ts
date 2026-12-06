"use client";

import { useCallback, useRef, useState } from "react";
import type { ApiClientError, ApiResult } from "@/lib/client/api";

/** State and controls for one typed API call made on user demand. */
export interface RequestState<TArgs, TData> {
  data: TData | null;
  error: ApiClientError | null;
  loading: boolean;
  run: (args: TArgs) => Promise<void>;
  retry: () => Promise<void>;
}

/** Run a typed api.ts helper on demand, keeping loading, error and the last args for retry. */
export function useRequest<TArgs, TData>(
  call: (args: TArgs) => Promise<ApiResult<TData>>,
): RequestState<TArgs, TData> {
  const [data, setData] = useState<TData | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loading, setLoading] = useState(false);
  const lastArgs = useRef<{ args: TArgs } | null>(null);
  // A counter drops answers from earlier calls that resolve after a newer one.
  const requestId = useRef(0);

  const run = useCallback(
    async (args: TArgs) => {
      lastArgs.current = { args };
      requestId.current += 1;
      const id = requestId.current;
      setLoading(true);
      setError(null);
      const result = await call(args);
      if (id !== requestId.current) return;
      setLoading(false);
      if (result.ok) {
        setData(result.data);
      } else {
        setError(result.error);
      }
    },
    [call],
  );

  const retry = useCallback(async () => {
    if (lastArgs.current !== null) await run(lastArgs.current.args);
  }, [run]);

  return { data, error, loading, run, retry };
}
