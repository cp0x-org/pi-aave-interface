import { NextApiRequest, NextApiResponse } from 'next';

const DAY = 24 * 60 * 60 * 1000;
const RETRY_DELAY = 5 * 60 * 1000;
const MAX_AGE = 7 * DAY;

interface Categories {
  uniqueSymbolsStablecoins: string[];
  uniqueSymbolsEth: string[];
}

// One refresh per server process, shared by Markets and both Dashboard lists.
let cached: { data: Categories; fetchedAt: number } | undefined;
let refresh: Promise<void> | undefined;
let retryAt = 0;

function cooldownUntil(value: string | null) {
  if (!value) return 0;
  const date = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
  return Number.isSafeInteger(date) ? date : 0;
}

async function fetchCategories(): Promise<Categories> {
  const key = process.env.COINGECKO_API_KEY?.trim();
  const host = key ? 'pro-api.coingecko.com' : 'api.coingecko.com';
  const headers: Record<string, string> = { accept: 'application/json' };
  if (key) headers['x-cg-pro-api-key'] = key;
  const signal = AbortSignal.timeout(10000);

  async function symbols(category: string, page = 1): Promise<string[]> {
    const url = `https://${host}/api/v3/coins/markets?vs_currency=usd&category=${category}&per_page=250&page=${page}`;
    const response = await fetch(url, { headers, signal, redirect: 'error' });
    if (!response.ok) {
      const until = cooldownUntil(response.headers.get('Retry-After'));
      retryAt = Math.max(retryAt, until);
      throw new Error(`${category} page ${page}: HTTP ${response.status}, retry at ${until}`);
    }
    const coins: unknown = await response.json();
    if (!Array.isArray(coins) || (page === 1 && coins.length === 0)) {
      throw new Error(`Invalid response for ${category} page ${page}`);
    }
    return coins.map((coin) => {
      if (typeof coin?.symbol !== 'string' || !coin.symbol.trim()) {
        throw new Error(`Missing symbol in ${category} page ${page}`);
      }
      return coin.symbol.trim().toUpperCase();
    });
  }

  // Let every page report its rate limit before computing the retry deadline.
  const results = await Promise.allSettled([
    symbols('stablecoins'),
    symbols('stablecoins', 2),
    symbols('liquid-staked-eth'),
    symbols('ether-fi-ecosystem'),
    symbols('liquid-staking-tokens'),
  ]);
  const [first, second, stakedEth, etherFi, staking] = results.map((result) => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  });

  return {
    uniqueSymbolsStablecoins: [...new Set([...first, ...second])],
    uniqueSymbolsEth: [
      ...new Set([...stakedEth, ...etherFi, ...staking.filter((s) => s.includes('ETH')), 'WETH']),
    ],
  };
}

async function getCategories() {
  const now = Date.now();
  if (!refresh && (!cached || now - cached.fetchedAt >= DAY) && now >= retryAt) {
    refresh = fetchCategories()
      .then((data) => {
        cached = { data, fetchedAt: Date.now() };
      })
      .catch((error) => {
        console.error('CoinGecko category refresh failed', error);
        retryAt = Math.max(retryAt, Date.now() + RETRY_DELAY);
      })
      .finally(() => {
        refresh = undefined;
      });
  }
  // All callers must see the final cooldown, including those arriving after the first 429.
  if (refresh) await refresh;
  // Never renew a stale snapshot's timestamp after a failed refresh.
  return cached && Date.now() - cached.fetchedAt < MAX_AGE ? cached : undefined;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const allowedOrigins = ['https://aave.cp0x.com'];
  const origin = req.headers.origin;

  const isOriginAllowed = (origin: string | undefined): boolean => {
    if (!origin) return false;

    if (allowedOrigins.includes(origin)) return true;

    return false;
  };

  if (process.env.CORS_DOMAINS_ALLOWED === 'true') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-Categories-Refresh-After, X-Categories-Valid-For, Retry-After'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');
  const categories = await getCategories();
  if (!categories) {
    res.setHeader('Retry-After', Math.max(1, Math.ceil((retryAt - Date.now()) / 1000)));
    return res.status(503).json({ error: 'CoinGecko categories temporarily unavailable' });
  }
  const refreshAt = Math.min(
    categories.fetchedAt + MAX_AGE,
    Math.max(categories.fetchedAt + DAY, retryAt)
  );
  const now = Date.now();
  const seconds = Math.ceil((refreshAt - now) / 1000);
  const remaining = Math.floor((categories.fetchedAt + MAX_AGE - now) / 1000);
  res.setHeader('X-Categories-Refresh-After', Math.max(1, Math.min(seconds, remaining)));
  res.setHeader('X-Categories-Valid-For', Math.max(0, remaining));
  return res.status(200).json(categories.data);
}
