import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import React, { ReactNode } from 'react';

import { useCoingeckoCategories } from '../useCoinGeckoCategories';

const originalFetch = globalThis.fetch;
const client = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function response(ok: boolean, seconds: number, symbol = 'USD', validFor = 604800) {
  return {
    ok,
    status: ok ? 200 : 503,
    headers: {
      get: (name: string) => {
        if (ok && name === 'X-Categories-Valid-For') return String(validFor);
        return name === (ok ? 'X-Categories-Refresh-After' : 'Retry-After')
          ? String(seconds)
          : null;
      },
    },
    json: async () => ({ uniqueSymbolsStablecoins: [symbol], uniqueSymbolsEth: ['WETH'] }),
  };
}

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn();
});

afterEach(() => {
  client.clear();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  globalThis.fetch = originalFetch;
  jest.useRealTimers();
});

it('waits through remount, reconnect and focus during a long backoff', async () => {
  (fetch as jest.Mock)
    .mockResolvedValueOnce(response(false, 172800))
    .mockResolvedValue(response(true, 86400));
  const first = renderHook(useCoingeckoCategories, { wrapper });
  await advance(2000);
  first.unmount();
  await advance(3600000);
  renderHook(useCoingeckoCategories, { wrapper });
  await advance(10);
  expect(fetch).toHaveBeenCalledTimes(1);
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  await advance(172800000 - 3602011);
  expect(fetch).toHaveBeenCalledTimes(1);
  await advance(10);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('refreshes on focus if a background tab missed the deadline', async () => {
  (fetch as jest.Mock).mockResolvedValue(response(true, 30));
  renderHook(useCoingeckoCategories, { wrapper });
  await advance(100);
  focusManager.setFocused(false);
  jest.setSystemTime(Date.now() + 30000);
  expect(fetch).toHaveBeenCalledTimes(1);
  focusManager.setFocused(true);
  await advance(10);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('shares the latest cooldown between the two dashboard lists', async () => {
  (fetch as jest.Mock)
    .mockResolvedValueOnce(response(true, 30))
    .mockResolvedValue(response(false, 3600));
  renderHook(() => [useCoingeckoCategories(), useCoingeckoCategories()], { wrapper });
  await advance(10);
  expect(fetch).toHaveBeenCalledTimes(1);
  await advance(30000);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('keeps valid categories usable during an offline refresh, then expires them', async () => {
  (fetch as jest.Mock).mockResolvedValue(response(true, 30, 'USD', 60));
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(10);
  onlineManager.setOnline(false);
  await advance(30000);
  expect(result.current.isLoading || !!result.current.error).toBe(false);
  await advance(30000);
  expect(result.current.isLoading || !!result.current.error).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('keeps the unexpired snapshot on a failed refresh, without extending its lifetime', async () => {
  (fetch as jest.Mock)
    .mockResolvedValueOnce(response(true, 30, 'USD', 60))
    .mockResolvedValue(response(false, 300));
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(10);
  await advance(30000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(result.current.isLoading || !!result.current.error).toBe(false);
  expect(result.current.data?.stablecoinSymbols).toEqual(['USD']);
  await advance(30000);
  expect(result.current.isLoading || !!result.current.error).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('does not enable categories that expired during the download', async () => {
  const slow = response(true, 30, 'USD', 30);
  (fetch as jest.Mock).mockResolvedValue({
    ...slow,
    json: async () => {
      await new Promise((resolve) => setTimeout(resolve, 60000));
      return slow.json();
    },
  });
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(60010);
  expect(result.current.isLoading || !!result.current.error).toBe(true);
});

it('uses the advertised retry time when the snapshot is already expired', async () => {
  (fetch as jest.Mock)
    .mockResolvedValueOnce(response(true, 1, 'OLD', 0))
    .mockResolvedValue(response(true, 86400, 'NEW'));
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(999);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(result.current.data).toBeUndefined();
  await advance(11);
  expect(result.current.data?.stablecoinSymbols).toEqual(['NEW']);
});

it('counts body transfer time against both deadlines', async () => {
  const slow = response(true, 25, 'OLD', 30);
  (fetch as jest.Mock)
    .mockResolvedValueOnce({
      ...slow,
      json: async () => {
        await new Promise((resolve) => setTimeout(resolve, 10000));
        return slow.json();
      },
    })
    .mockResolvedValue(response(true, 86400, 'NEW'));
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(10010);
  expect(result.current.data?.stablecoinSymbols).toEqual(['OLD']);
  await advance(14989);
  expect(fetch).toHaveBeenCalledTimes(1);
  await advance(11);
  expect(result.current.data?.stablecoinSymbols).toEqual(['NEW']);
});

it('does not subtract the upstream wait from the advertised lifetime', async () => {
  (fetch as jest.Mock).mockImplementation(async () => {
    await new Promise((resolve) => setTimeout(resolve, 9000));
    return response(true, 5, 'USD', 5);
  });
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(9010);
  expect(result.current.data?.stablecoinSymbols).toEqual(['USD']);
  expect(result.current.isLoading || !!result.current.error).toBe(false);
});

it('rearms an early expiry callback if the clock moves backwards', async () => {
  (fetch as jest.Mock).mockResolvedValue(response(true, 10, 'USD', 10));
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(10);
  focusManager.setFocused(false);
  const originalNow = Date.now;
  const clock = jest.spyOn(Date, 'now').mockImplementation(() => originalNow() - 1);
  try {
    await advance(9990);
    expect(result.current.isLoading).toBe(false);
    await advance(10);
    expect(result.current.isLoading).toBe(true);
  } finally {
    clock.mockRestore();
  }
});

it('keeps expired filters disabled while reconnecting until fresh data arrives', async () => {
  (fetch as jest.Mock).mockResolvedValue(response(true, 86400));
  const first = renderHook(useCoingeckoCategories, { wrapper });
  await advance(10);
  expect(first.result.current.data?.stablecoinSymbols).toEqual(['USD']);
  first.unmount();
  onlineManager.setOnline(false);
  jest.setSystemTime(Date.now() + 8 * 86400000);
  const second = renderHook(useCoingeckoCategories, { wrapper });
  await advance(10);
  expect(second.result.current.isLoading || !!second.result.current.error).toBe(true);
  let finish!: (value: ReturnType<typeof response>) => void;
  (fetch as jest.Mock).mockReturnValueOnce(
    new Promise<ReturnType<typeof response>>((resolve) => {
      finish = resolve;
    })
  );
  onlineManager.setOnline(true);
  await advance(10);
  expect(second.result.current.isLoading || !!second.result.current.error).toBe(true);
  finish(response(true, 86400, 'NEW'));
  await advance(10);
  expect(second.result.current.isLoading || !!second.result.current.error).toBe(false);
  expect(second.result.current.data?.stablecoinSymbols).toEqual(['NEW']);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('recovers on the open page after Retry-After instead of exhausting quick retries', async () => {
  (fetch as jest.Mock)
    .mockResolvedValueOnce(response(false, 300))
    .mockResolvedValue(response(true, 86400));
  const { result } = renderHook(useCoingeckoCategories, { wrapper });
  await advance(299999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await advance(10);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(result.current.data?.stablecoinSymbols).toEqual(['USD']);
  expect(result.current.error).toBeNull();
});

it('keeps the original refresh deadline when moving between pages', async () => {
  (fetch as jest.Mock)
    .mockResolvedValueOnce(response(true, 30))
    .mockResolvedValue(response(true, 86400, 'NEW'));
  const first = renderHook(useCoingeckoCategories, { wrapper });
  await advance(25000);
  expect(first.result.current.data?.stablecoinSymbols).toEqual(['USD']);
  first.unmount();
  const second = renderHook(useCoingeckoCategories, { wrapper });
  await advance(4999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await advance(10);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(second.result.current.data?.stablecoinSymbols).toEqual(['NEW']);
});
