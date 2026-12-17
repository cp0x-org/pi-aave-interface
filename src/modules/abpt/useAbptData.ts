import { ChainId } from '@aave/contract-helpers';
import { useQuery } from '@tanstack/react-query';
import { BigNumber, utils } from 'ethers';
import { useDebouncedValue } from 'src/hooks/useDebouncedValue';
import {
  FORK_BASE_CHAIN_ID,
  FORK_CHAIN_ID,
  FORK_ENABLED,
  getProvider,
} from 'src/utils/marketsAndNetworksConfig';

import {
  ABPT_V2,
  decodeQueryExit,
  decodeQueryJoin,
  encodeQueryExit,
  encodeQueryJoin,
} from './abpt';
import { ABPT_V1 } from './abptV1';
import { ExitPreview, JoinPreview, PoolAmounts } from './plan';

export const chainId =
  FORK_ENABLED && FORK_BASE_CHAIN_ID === ChainId.mainnet ? FORK_CHAIN_ID : ChainId.mainnet;
export const abptQueryKey = ['abpt', chainId] as const;

const erc20 = new utils.Interface([
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
]);
const aaveOracle = new utils.Interface([
  'function getAssetPrice(address asset) view returns (uint256)',
]);
const bptOracle = new utils.Interface(['function latestAnswer() view returns (int256)']);
const pool = new utils.Interface(['function inRecoveryMode() view returns (bool)']);

export async function readContract<T>(
  to: string,
  abi: utils.Interface,
  method: string,
  args: string[] = [],
  blockTag?: number
): Promise<T> {
  const provider = getProvider(chainId);
  const data = abi.encodeFunctionData(method, args);
  return abi.decodeFunctionResult(method, await provider.call({ to, data }, blockTag))[0] as T;
}

export function readTokenBalance(token: string, account: string) {
  return readContract<BigNumber>(token, erc20, 'balanceOf', [account]);
}

function readVaultAllowance(token: string, account: string) {
  return readContract<BigNumber>(token, erc20, 'allowance', [account, ABPT_V2.vault]);
}

function readValue<T>(result: PromiseSettledResult<T>): T | undefined {
  return result.status === 'fulfilled' ? result.value : undefined;
}

function readAssetPrice(token: string) {
  return readContract<BigNumber>(ABPT_V2.aaveOracle, aaveOracle, 'getAssetPrice', [token]);
}

async function readAbptData(account: string) {
  const [wstEth, aave] = ABPT_V2.tokens;

  const [
    wstEthPrice,
    aavePrice,
    bptPrice,
    inRecoveryMode,
    wstEthBalance,
    aaveBalance,
    bptBalance,
    wstEthAllowance,
    aaveAllowance,
  ] = await Promise.allSettled([
    readAssetPrice(wstEth),
    readAssetPrice(aave),
    readContract<BigNumber>(ABPT_V2.bptOracle, bptOracle, 'latestAnswer'),
    readContract<boolean>(ABPT_V2.pool, pool, 'inRecoveryMode'),
    account ? readTokenBalance(wstEth, account) : undefined,
    account ? readTokenBalance(aave, account) : undefined,
    account ? readTokenBalance(ABPT_V2.pool, account) : undefined,
    account ? readVaultAllowance(wstEth, account) : undefined,
    account ? readVaultAllowance(aave, account) : undefined,
  ]);

  const failed: string[] = [];
  function value<T>(name: string, result: PromiseSettledResult<T>): T | undefined {
    if (result.status === 'rejected') failed.push(name);
    return readValue(result);
  }

  return {
    tokenPrices: [value('wstEthPrice', wstEthPrice), value('aavePrice', aavePrice)] as const,
    bptPrice: value('bptPrice', bptPrice),
    inRecoveryMode: value('inRecoveryMode', inRecoveryMode),
    balances: [value('wstEthBalance', wstEthBalance), value('aaveBalance', aaveBalance)] as const,
    bptBalance: value('bptBalance', bptBalance),
    allowances: [
      value('wstEthAllowance', wstEthAllowance),
      value('aaveAllowance', aaveAllowance),
    ] as const,
    failed,
  };
}

export function useAbptData(account: string) {
  return useQuery({
    queryKey: [...abptQueryKey, 'data', account],
    queryFn: () => readAbptData(account),
    refetchInterval: ({ state }) => (state.data?.failed.length ? 5000 : 30000),
  });
}

export function useAbptV1Prices(enabled: boolean) {
  return useQuery({
    queryKey: [...abptQueryKey, 'v1-prices'],
    enabled,
    refetchInterval: 30000,
    queryFn: async () => {
      const [aave, weth] = ABPT_V1.tokens;
      const [aavePrice, wethPrice] = await Promise.allSettled([
        readAssetPrice(aave),
        readAssetPrice(weth),
      ]);
      return [readValue(aavePrice), readValue(wethPrice)] as const;
    },
  });
}

export function useAbptPreviews({
  account,
  mode,
  amountsIn,
  bptIn,
}: {
  account: string;
  mode: 'join' | 'exit';
  amountsIn: PoolAmounts;
  bptIn: BigNumber;
}) {
  const sender = account || ABPT_V2.vault;
  const joinAmountKey = amountsIn.join(',');
  const exitAmountKey = bptIn.toString();
  const joinIsCurrent = useDebouncedValue(joinAmountKey) === joinAmountKey;
  const exitIsCurrent = useDebouncedValue(exitAmountKey) === exitAmountKey;

  const join = useQuery({
    queryKey: [...abptQueryKey, 'join', account, joinAmountKey],
    enabled: mode === 'join' && joinIsCurrent && amountsIn.some((amount) => !amount.isZero()),
    retry: false,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<JoinPreview> => {
      const provider = getProvider(chainId);
      const data = encodeQueryJoin({ sender, amountsIn });
      const at = Date.now();
      const { bptOut } = decodeQueryJoin(await provider.call({ to: ABPT_V2.queries, data }));
      return { amountsIn, bptOut, at };
    },
  });

  const exit = useQuery({
    queryKey: [...abptQueryKey, 'exit', account, exitAmountKey],
    enabled: mode === 'exit' && exitIsCurrent && !bptIn.isZero(),
    retry: false,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<ExitPreview> => {
      const provider = getProvider(chainId);
      const data = encodeQueryExit({ sender, bptIn });
      const at = Date.now();
      const { amountsOut } = decodeQueryExit(await provider.call({ to: ABPT_V2.queries, data }));
      if (amountsOut.length !== ABPT_V2.tokens.length) throw new Error('Unexpected exit preview');
      return { bptIn, amountsOut: [amountsOut[0], amountsOut[1]], at };
    },
  });

  return {
    joinPreview: joinIsCurrent && !join.isError ? join.data : undefined,
    exitPreview: exitIsCurrent && !exit.isError ? exit.data : undefined,
    previewError: mode === 'join' ? joinIsCurrent && join.isError : exitIsCurrent && exit.isError,
  };
}
