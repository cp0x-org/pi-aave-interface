import { focusManager, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

const DEFAULT_RETRY = 5 * 60 * 1000;
const categoryKey = ['coingecko-categories'] as const;

function delay(value: string | null, fallback: number) {
  const ms = Number(value) * 1000;
  return Number.isSafeInteger(ms) && ms >= 1000 ? ms : fallback;
}

class CategoriesUnavailable extends Error {
  constructor(readonly retryAt: number) {
    super('Failed to fetch CoinGecko categories');
  }
}

interface Schedule {
  data?: { refreshAt: number };
  error: Error | null;
  errorUpdatedAt: number;
}

function deadline(state: Schedule) {
  if (state.error instanceof CategoriesUnavailable) return state.error.retryAt;
  if (state.error) return state.errorUpdatedAt + DEFAULT_RETRY;
  return state.data?.refreshAt ?? 0;
}

const due = ({ state }: { state: Schedule }) => Date.now() >= deadline(state);
const refreshIfDue = (query: { state: Schedule }) => (due(query) ? 'always' : false);

// Check the clock again after long waits or a clock adjustment.
function scheduleAt(at: number, run: () => void) {
  let timer: number;
  const check = () => {
    const remaining = at - Date.now();
    if (remaining > 0) timer = window.setTimeout(check, Math.min(remaining, 2147483647));
    else run();
  };
  check();
  return () => window.clearTimeout(timer);
}

// A failed refetch invalidates the query, but the last complete snapshot can still be usable.
function useSnapshotValid(expiresAt: number) {
  const subscribe = useCallback((notify: () => void) => scheduleAt(expiresAt, notify), [expiresAt]);
  return useSyncExternalStore(
    subscribe,
    () => Date.now() < expiresAt,
    () => false
  );
}

export function useCoingeckoCategories() {
  const client = useQueryClient();
  const query = useQuery({
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/coingecko-categories', { signal });
      // Both durations describe the snapshot when the response headers were produced.
      const receivedAt = Date.now();
      if (!response.ok) {
        const retryAt = receivedAt + delay(response.headers.get('Retry-After'), DEFAULT_RETRY);
        throw new CategoriesUnavailable(retryAt);
      }
      const refreshIn = delay(response.headers.get('X-Categories-Refresh-After'), DEFAULT_RETRY);
      const refreshAt = receivedAt + refreshIn;
      const validFor = response.headers.get('X-Categories-Valid-For');
      const lifetime = validFor === '0' ? 0 : delay(validFor, refreshIn);
      const expiresAt = receivedAt + Math.min(lifetime, 7 * 86400000);
      const data = await response.json();
      if (expiresAt <= Date.now()) throw new CategoriesUnavailable(refreshAt);
      return { data, refreshAt, expiresAt };
    },
    queryKey: categoryKey,
    // This single, account-independent entry also holds the cooldown between pages.
    gcTime: Infinity,
    retry: false,
    retryOnMount: due,
    refetchOnMount: refreshIfDue,
    refetchOnWindowFocus: refreshIfDue,
    refetchOnReconnect: refreshIfDue,
    select: ({ data, refreshAt, expiresAt }) => {
      return {
        refreshAt,
        expiresAt,
        stablecoinSymbols: data.uniqueSymbolsStablecoins || [],
        ethCorrelatedSymbols: data.uniqueSymbolsEth || [],
      };
    },
  });

  const next = deadline(query);
  const { fetchStatus, refetch } = query;
  useEffect(() => {
    if (!next || fetchStatus !== 'idle') return;
    return scheduleAt(next, () => {
      // A sibling list may already have completed the refresh since this timer was set.
      const current = client.getQueryState<{ refreshAt: number }>(categoryKey);
      if (!current || current.fetchStatus !== 'idle' || deadline(current) !== next) return;
      if (focusManager.isFocused()) void refetch({ cancelRefetch: false });
    });
  }, [client, next, fetchStatus, refetch]);

  const valid = useSnapshotValid(query.data?.expiresAt ?? 0);
  return {
    data: query.data,
    error: valid ? null : query.error,
    isLoading: !valid && !query.error,
  };
}
