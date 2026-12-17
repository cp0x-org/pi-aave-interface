import { BigNumber, BigNumberish, PopulatedTransaction, utils } from 'ethers';

const AAVE = '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9';

export const ABPT_V1 = {
  pool: '0x41A08648C3766F9F9d85598fF102a08f4ef84F84',
  stakedToken: '0xa1116930326D21fB917d5A27F1E9943A9595fb47',
  // The smart pool exits in the BPool's token order: AAVE, WETH.
  tokens: [AAVE, '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'],
} as const;

export const ABPT_V2 = {
  pool: '0x3de27EFa2F1AA663Ae5D458857e731c129069F29',
  poolId: '0x3de27efa2f1aa663ae5d458857e731c129069f29000200000000000000000588',
  vault: '0xBA12222222228d8Ba445958a75a0704d566BF2C8',
  queries: '0xE39B5e3B6D74016b2F6A9673D7d7493B6DF549d5',
  stakedToken: '0x9eDA81C21C273a82BE9Bbc19B6A6182212068101',
  bptOracle: '0xADf86b537eF08591c2777E144322E8b0Ca7E82a7',
  aaveOracle: '0x54586bE62E3c3580375aE3723C145253060Ca0C2',
  // All amounts arrays use the pool's order: wstETH, AAVE.
  tokens: ['0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0', AAVE],
} as const;

const joinRequest =
  '(address[] assets, uint256[] maxAmountsIn, bytes userData, bool fromInternalBalance) request';
const exitRequest =
  '(address[] assets, uint256[] minAmountsOut, bytes userData, bool toInternalBalance) request';

const erc20Interface = new utils.Interface([
  'function approve(address spender, uint256 amount) returns (bool)',
]);
const vaultInterface = new utils.Interface([
  `function joinPool(bytes32 poolId, address sender, address recipient, ${joinRequest}) payable`,
  `function exitPool(bytes32 poolId, address sender, address recipient, ${exitRequest})`,
]);
const queriesInterface = new utils.Interface([
  `function queryJoin(bytes32 poolId, address sender, address recipient, ${joinRequest}) returns (uint256 bptOut, uint256[] amountsIn)`,
  `function queryExit(bytes32 poolId, address sender, address recipient, ${exitRequest}) returns (uint256 bptIn, uint256[] amountsOut)`,
]);

type JoinParams = { sender: string; amountsIn: readonly BigNumberish[] };
type ExitParams = { sender: string; bptIn: BigNumberish };

export function encodeJoinUserData(
  amountsIn: readonly BigNumberish[],
  minBptOut: BigNumberish
): string {
  // WeightedPool JoinKind.EXACT_TOKENS_IN_FOR_BPT_OUT
  return utils.defaultAbiCoder.encode(
    ['uint256', 'uint256[]', 'uint256'],
    [1, amountsIn, minBptOut]
  );
}

export function encodeExitUserData(bptIn: BigNumberish): string {
  // WeightedPool ExitKind.EXACT_BPT_IN_FOR_TOKENS_OUT
  return utils.defaultAbiCoder.encode(['uint256', 'uint256'], [1, bptIn]);
}

function joinPoolArgs(sender: string, amountsIn: readonly BigNumberish[], minBptOut: BigNumberish) {
  return [
    ABPT_V2.poolId,
    sender,
    sender,
    {
      assets: ABPT_V2.tokens,
      maxAmountsIn: amountsIn,
      userData: encodeJoinUserData(amountsIn, minBptOut),
      fromInternalBalance: false,
    },
  ];
}

function exitPoolArgs(sender: string, bptIn: BigNumberish, minAmountsOut: readonly BigNumberish[]) {
  return [
    ABPT_V2.poolId,
    sender,
    sender,
    {
      assets: ABPT_V2.tokens,
      minAmountsOut,
      userData: encodeExitUserData(bptIn),
      toInternalBalance: false,
    },
  ];
}

export function requireNonzeroAmounts(
  amounts: readonly BigNumberish[],
  field: string,
  tokenCount: number
): void {
  if (amounts.length !== tokenCount) {
    throw new Error(`${field} must contain one amount per pool token`);
  }
  if (amounts.every((amount) => BigNumber.from(amount).isZero())) {
    throw new Error(`${field} must contain a nonzero amount`);
  }
}

const BPS_DENOMINATOR = 10_000;

export function withSlippageDown(amount: BigNumber, bps: number): BigNumber {
  if (!Number.isInteger(bps) || bps < 0 || bps > 5000) {
    throw new Error('bps must be an integer from 0 to 5000');
  }
  const scaledAmount = amount.mul(BPS_DENOMINATOR - bps);
  // BigNumber division truncates toward zero, so adjust negative inputs to round down.
  const numerator = scaledAmount.isNegative()
    ? scaledAmount.sub(BPS_DENOMINATOR - 1)
    : scaledAmount;
  return numerator.div(BPS_DENOMINATOR);
}

export function buildApproveTx({
  token,
  owner,
  amount,
}: {
  token: string;
  owner: string;
  amount: BigNumberish;
}): PopulatedTransaction {
  return {
    to: token,
    from: owner,
    data: erc20Interface.encodeFunctionData('approve', [ABPT_V2.vault, amount]),
  };
}

export function buildJoinTx({
  sender,
  amountsIn,
  minBptOut,
}: JoinParams & { minBptOut: BigNumberish }): PopulatedTransaction {
  requireNonzeroAmounts(amountsIn, 'amountsIn', ABPT_V2.tokens.length);
  if (BigNumber.from(minBptOut).lte(0)) {
    throw new Error('minBptOut must be positive');
  }
  return {
    to: ABPT_V2.vault,
    from: sender,
    data: vaultInterface.encodeFunctionData('joinPool', joinPoolArgs(sender, amountsIn, minBptOut)),
  };
}

export function buildExitTx({
  sender,
  bptIn,
  minAmountsOut,
}: ExitParams & { minAmountsOut: readonly BigNumberish[] }): PopulatedTransaction {
  if (BigNumber.from(bptIn).lte(0)) {
    throw new Error('bptIn must be positive');
  }
  requireNonzeroAmounts(minAmountsOut, 'minAmountsOut', ABPT_V2.tokens.length);
  return {
    to: ABPT_V2.vault,
    from: sender,
    data: vaultInterface.encodeFunctionData('exitPool', exitPoolArgs(sender, bptIn, minAmountsOut)),
  };
}

export function encodeQueryJoin({ sender, amountsIn }: JoinParams): string {
  return queriesInterface.encodeFunctionData('queryJoin', joinPoolArgs(sender, amountsIn, 0));
}

export function decodeQueryJoin(data: utils.BytesLike): {
  bptOut: BigNumber;
  amountsIn: readonly BigNumber[];
} {
  const [bptOut, amountsIn] = queriesInterface.decodeFunctionResult('queryJoin', data);
  return { bptOut, amountsIn };
}

export function encodeQueryExit({ sender, bptIn }: ExitParams): string {
  return queriesInterface.encodeFunctionData('queryExit', exitPoolArgs(sender, bptIn, [0, 0]));
}

export function decodeQueryExit(data: utils.BytesLike): {
  bptIn: BigNumber;
  amountsOut: readonly BigNumber[];
} {
  const [bptIn, amountsOut] = queriesInterface.decodeFunctionResult('queryExit', data);
  return { bptIn, amountsOut };
}

export function usdValue(amount: BigNumber, decimals: number, price8: BigNumber): number {
  return Number(utils.formatUnits(amount.mul(price8), decimals + 8));
}

export function priceImpactPercent(valueIn: number, valueOut: number): number {
  return valueIn > 0 ? ((valueIn - valueOut) / valueIn) * 100 : 0;
}
