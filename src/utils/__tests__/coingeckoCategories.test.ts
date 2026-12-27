/** @jest-environment node */
import type { NextApiRequest, NextApiResponse } from 'next';

const DAY = 24 * 60 * 60 * 1000;
const pages: Record<string, string[]> = {
  'stablecoins:1': ['usd', 'USD'],
  'stablecoins:2': ['second'],
  'liquid-staked-eth:1': ['steth'],
  'ether-fi-ecosystem:1': ['eeth'],
  'liquid-staking-tokens:1': ['wstEth', 'not-included', 'steth'],
};
const expected = {
  uniqueSymbolsStablecoins: ['USD', 'SECOND'],
  uniqueSymbolsEth: ['STETH', 'EETH', 'WSTETH', 'WETH'],
};
const originalKey = process.env.COINGECKO_API_KEY;
let handler: typeof import('pages/api/coingecko-categories').default;
let now: number;

function pageResponse(input: RequestInfo | URL) {
  const url = new URL(String(input));
  const key = url.searchParams.get('category') + ':' + url.searchParams.get('page');
  return Promise.resolve(Response.json(pages[key].map((symbol) => ({ id: symbol, symbol }))));
}

async function request(method = 'GET') {
  const req = { method, headers: { origin: 'https://aave.cp0x.com' } } as NextApiRequest;
  const res = {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    json: jest.fn(),
    end: jest.fn(),
  };
  await handler(req, res as unknown as NextApiResponse);
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0]?.[0], res };
}

beforeEach(async () => {
  jest.resetModules();
  delete process.env.COINGECKO_API_KEY;
  now = Date.now();
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.spyOn(globalThis, 'fetch').mockImplementation(pageResponse);
  handler = (await import('pages/api/coingecko-categories')).default;
});

afterEach(() => {
  if (originalKey === undefined) delete process.env.COINGECKO_API_KEY;
  else process.env.COINGECKO_API_KEY = originalKey;
  jest.restoreAllMocks();
});

it('shares a single public refresh and preserves both category lists without a key', async () => {
  const results = await Promise.all([request(), request()]);
  for (const result of results) {
    expect(result.status).toBe(200);
    expect(result.body).toEqual(expected);
  }
  now += DAY - 1;
  expect((await request()).body).toEqual(expected);
  expect(fetch).toHaveBeenCalledTimes(5);
  for (const [input, options] of jest.mocked(fetch).mock.calls) {
    const url = new URL(String(input));
    expect(url.origin + url.pathname).toBe('https://api.coingecko.com/api/v3/coins/markets');
    expect(url.searchParams.get('per_page')).toBe('250');
    expect(url.searchParams.get('vs_currency')).toBe('usd');
    expect(new Headers(options?.headers).has('x-cg-pro-api-key')).toBe(false);
    expect(options?.signal).toBeDefined();
  }
});

it('keeps the configured key on the Pro endpoint', async () => {
  process.env.COINGECKO_API_KEY = 'unit-test-only';
  expect((await request()).body).toEqual(expected);
  expect(fetch).toHaveBeenCalledTimes(5);
  for (const [input, options] of jest.mocked(fetch).mock.calls) {
    expect(new URL(String(input)).origin).toBe('https://pro-api.coingecko.com');
    expect(new Headers(options?.headers).get('x-cg-pro-api-key')).toBe('unit-test-only');
    expect(options?.redirect).toBe('error');
  }
});

it('backs off after a cold failure, then retries without a process restart', async () => {
  jest.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 429 }));
  const failed = await request();
  expect(failed.status).toBe(503);
  expect(failed.body).not.toHaveProperty('uniqueSymbolsStablecoins');
  const calls = jest.mocked(fetch).mock.calls.length;
  expect((await request()).status).toBe(503);
  expect(fetch).toHaveBeenCalledTimes(calls);
  now += 5 * 60 * 1000;
  expect((await request()).body).toEqual(expected);
});

it('rejects incomplete refreshes and never extends the age of the last good response', async () => {
  expect((await request()).body).toEqual(expected);
  now += DAY;
  jest.mocked(fetch).mockResolvedValueOnce(Response.json([{ symbol: 123 }]));
  expect((await request()).body).toEqual(expected);
  expect(fetch).toHaveBeenCalledTimes(10);
  now += 6 * DAY;
  jest.mocked(fetch).mockRejectedValueOnce(new Error('upstream timeout'));
  expect((await request()).status).toBe(503);
});

it('respects the upstream cooldown but caps client freshness at the snapshot expiry', async () => {
  const first = await request();
  expect(first.res.setHeader).toHaveBeenCalledWith('X-Categories-Refresh-After', 86400);
  expect(first.res.setHeader).toHaveBeenCalledWith('X-Categories-Valid-For', 604800);
  now += 7 * DAY - 30000;
  jest
    .mocked(fetch)
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '600' } }));
  const stale = await request();
  expect(stale.body).toEqual(expected);
  expect(stale.res.setHeader).toHaveBeenCalledWith('X-Categories-Refresh-After', 30);
  expect(stale.res.setHeader).toHaveBeenCalledWith('X-Categories-Valid-For', 30);
  now += 30000;
  const expired = await request();
  expect(expired.status).toBe(503);
  expect(expired.res.setHeader).toHaveBeenCalledWith('Retry-After', 570);
  now += 300000;
  expect((await request()).status).toBe(503);
  expect(fetch).toHaveBeenCalledTimes(10);
  now += 270000;
  expect((await request()).status).toBe(200);
});

it('allows an empty last page but rejects an empty first page', async () => {
  jest
    .mocked(fetch)
    .mockImplementation(async (input) =>
      new URL(String(input)).searchParams.get('page') === '2'
        ? Response.json([])
        : pageResponse(input)
    );
  expect((await request()).body).toEqual({ ...expected, uniqueSymbolsStablecoins: ['USD'] });
  now += 8 * DAY;
  jest.mocked(fetch).mockResolvedValueOnce(Response.json([]));
  expect((await request()).status).toBe(503);
});

it('handles preflight and unsupported methods without contacting CoinGecko', async () => {
  const preflight = await request('OPTIONS');
  expect(preflight.status).toBe(200);
  expect(preflight.res.end).toHaveBeenCalled();
  expect((await request('POST')).status).toBe(405);
  expect(fetch).not.toHaveBeenCalled();
});

it('waits for the longest server cooldown and exposes scheduling headers to the client', async () => {
  jest
    .mocked(fetch)
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '1' } }));
  let finish!: (response: Response) => void;
  jest.mocked(fetch).mockReturnValueOnce(
    new Promise<Response>((resolve) => {
      finish = resolve;
    })
  );
  const first = request();
  await new Promise((resolve) => setImmediate(resolve));
  const second = request();
  finish(new Response(null, { status: 429, headers: { 'Retry-After': '900' } }));
  const [result, concurrent] = await Promise.all([first, second]);
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(concurrent.res.setHeader).toHaveBeenCalledWith('Retry-After', 900);
  expect(result.res.setHeader).toHaveBeenCalledWith('Retry-After', 900);
  expect(result.res.setHeader).toHaveBeenCalledWith(
    'Access-Control-Expose-Headers',
    'X-Categories-Refresh-After, X-Categories-Valid-For, Retry-After'
  );
});
