const origin = 'https://aave.cp0x.com';

type Metadata = {
  title: string;
  description: string;
  canonical?: string;
};

const sections: Record<string, [string, string]> = {
  '/': [
    'Aave V3 lending and borrowing',
    'Explore Aave V3 markets and manage your positions directly on-chain with the open-source interface by cp0x.',
  ],
  '/dashboard': [
    'Aave V3 dashboard',
    'Review your supplied assets, debt, collateral and health factor. Supply, withdraw, borrow or repay on Aave V3 with cp0x.',
  ],
  '/markets': [
    'Aave V3 markets',
    'Compare supply and borrow rates, available liquidity and asset categories across Aave V3 markets on cp0x.',
  ],
  '/staking': [
    'Aave Umbrella staking',
    'Explore Umbrella staking pools, rewards and cooldowns. Manage your staked assets on Aave with cp0x.',
  ],
  '/safety-module': [
    'Aave Safety Module',
    'Review legacy Safety Module positions, claim rewards and manage cooldowns and withdrawals with cp0x.',
  ],
  '/get-abpt': [
    'Get ABPT V2 for Aave',
    'Join or exit the Balancer pool for ABPT V2 and return legacy ABPT V1 pool tokens using the cp0x interface.',
  ],
  '/help': [
    'Aave V3 help',
    'Find answers about supplying assets, borrowing, collateral, liquidations and staking in the cp0x interface for Aave.',
  ],
};

export function pageMetadata(pathname: string): Metadata {
  if (Object.hasOwn(sections, pathname)) {
    const [title, description] = sections[pathname];
    return { title, description, canonical: origin + (pathname === '/' ? '/' : pathname + '/') };
  }

  // The reserve page supplies its canonical once the app resolves the market and asset.
  if (pathname === '/reserve-overview') {
    return {
      title: 'Aave V3 reserve overview',
      description:
        'Review supply rates, liquidity and risk parameters for an Aave V3 reserve on cp0x.',
    };
  }
  if (pathname === '/500' || pathname === '/_error') {
    return {
      title: 'Aave interface error',
      description: 'The requested page could not be loaded.',
    };
  }
  return {
    title: 'Page not found',
    description: 'This page is unavailable on the cp0x Aave interface.',
  };
}

export function reserveMetadata(symbol: string, market: string, path: string): Metadata {
  return {
    title: `${symbol} on Aave V3 · ${market} market`,
    description: `Review ${symbol} supply rates, liquidity, utilization and risk parameters in the ${market} market on Aave V3 with cp0x.`,
    canonical: origin + path,
  };
}
