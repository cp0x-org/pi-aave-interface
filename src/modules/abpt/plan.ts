import { BigNumber } from 'ethers';

import { withSlippageDown } from './abpt';

const tokenIndices = [0, 1] as const;
const PREVIEW_MAX_AGE_MS = 30_000;
type TokenIndex = (typeof tokenIndices)[number];
type Approval = { index: TokenIndex; amount: BigNumber };

export type PoolAmounts = readonly [BigNumber, BigNumber];
type PoolReads = readonly [BigNumber | undefined, BigNumber | undefined];
export type JoinPreview = { amountsIn: PoolAmounts; bptOut: BigNumber; at?: number };
export type ExitPreview = { bptIn: BigNumber; amountsOut: PoolAmounts; at?: number };

export function isFreshPreview<T extends { at?: number }>(
  preview: T | undefined,
  now: number,
  maxAgeMs = PREVIEW_MAX_AGE_MS
): preview is T {
  return preview?.at !== undefined && now - preview.at <= maxAgeMs;
}

export type JoinPlan = {
  approvals: Approval[];
  insufficient?: TokenIndex;
  minBptOut?: BigNumber;
} & (
  | { status: 'empty' | 'loading' }
  | { status: 'insufficient'; insufficient: TokenIndex }
  | { status: 'too-small' | 'ready'; minBptOut: BigNumber }
  | { status: 'approve'; approvals: [Approval, ...Approval[]]; minBptOut: BigNumber }
);

export type ExitPlan = { minAmountsOut?: PoolAmounts } & (
  | { status: 'empty' | 'loading' | 'insufficient' }
  | { status: 'too-small' | 'ready'; minAmountsOut: PoolAmounts }
);

export function planJoin({
  amountsIn,
  balances,
  allowances,
  preview,
  slippageBps,
  now,
  maxAgeMs = PREVIEW_MAX_AGE_MS,
}: {
  amountsIn: PoolAmounts;
  balances?: PoolReads;
  allowances?: PoolReads;
  preview?: JoinPreview;
  slippageBps: number;
  now: number;
  maxAgeMs?: number;
}): JoinPlan {
  if (amountsIn.every((amount) => amount.isZero())) {
    return { status: 'empty', approvals: [] };
  }

  const insufficient = tokenIndices.find((index) => {
    const balance = balances?.[index];
    return balance !== undefined && amountsIn[index].gt(balance);
  });
  if (insufficient !== undefined) {
    return { status: 'insufficient', approvals: [], insufficient };
  }

  const [wstEthAllowance, aaveAllowance] = allowances ?? [];
  if (
    balances?.[0] === undefined ||
    balances[1] === undefined ||
    wstEthAllowance === undefined ||
    aaveAllowance === undefined ||
    !isFreshPreview(preview, now, maxAgeMs) ||
    tokenIndices.some((index) => !amountsIn[index].eq(preview.amountsIn[index]))
  ) {
    return { status: 'loading', approvals: [] };
  }

  const minBptOut = withSlippageDown(preview.bptOut, slippageBps);
  if (minBptOut.isZero()) {
    return { status: 'too-small', approvals: [], minBptOut };
  }

  const readAllowances = [wstEthAllowance, aaveAllowance];
  const [first, ...rest] = tokenIndices
    .filter((index) => !amountsIn[index].isZero() && readAllowances[index].lt(amountsIn[index]))
    .map((index) => ({ index, amount: amountsIn[index] }));
  if (first) {
    return { status: 'approve', approvals: [first, ...rest], minBptOut };
  }
  return { status: 'ready', approvals: [], minBptOut };
}

export function planExit({
  bptIn,
  balance,
  preview,
  slippageBps,
  now,
  maxAgeMs = PREVIEW_MAX_AGE_MS,
}: {
  bptIn: BigNumber;
  balance?: BigNumber;
  preview?: ExitPreview;
  slippageBps: number;
  now: number;
  maxAgeMs?: number;
}): ExitPlan {
  if (bptIn.isZero()) return { status: 'empty' };
  if (!balance) return { status: 'loading' };
  if (bptIn.gt(balance)) return { status: 'insufficient' };
  if (!isFreshPreview(preview, now, maxAgeMs) || !bptIn.eq(preview.bptIn)) {
    return { status: 'loading' };
  }

  const minAmountsOut: PoolAmounts = [
    withSlippageDown(preview.amountsOut[0], slippageBps),
    withSlippageDown(preview.amountsOut[1], slippageBps),
  ];
  if (minAmountsOut.every((amount) => amount.isZero())) {
    return { status: 'too-small', minAmountsOut };
  }
  return { status: 'ready', minAmountsOut };
}
