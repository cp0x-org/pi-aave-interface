import { BigNumber, BigNumberish, constants, PopulatedTransaction, utils } from 'ethers';

import { ABPT_V1, requireNonzeroAmounts } from './abpt';

export { ABPT_V1 };

const smartPoolInterface = new utils.Interface([
  'function exitPool(uint256 poolAmountIn, uint256[] minAmountsOut)',
]);
const BONE = constants.WeiPerEther;
const HALF_BONE = BONE.div(2);

export function previewExitV1({
  poolAmountIn,
  totalSupply,
  balances,
}: {
  poolAmountIn: BigNumber;
  totalSupply: BigNumber;
  balances: readonly [BigNumber, BigNumber];
}): [BigNumber, BigNumber] {
  // SmartPoolManager applies the supply and balance adjustments before rounding half up.
  const supply = totalSupply.add(1);
  const ratio = poolAmountIn.mul(BONE).add(supply.div(2)).div(supply);
  const amountOut = (balance: BigNumber) => ratio.mul(balance.sub(1)).add(HALF_BONE).div(BONE);
  return [amountOut(balances[0]), amountOut(balances[1])];
}

export function buildExitV1Tx({
  sender,
  poolAmountIn,
  minAmountsOut,
}: {
  sender: string;
  poolAmountIn: BigNumberish;
  minAmountsOut: readonly BigNumberish[];
}): PopulatedTransaction {
  if (BigNumber.from(poolAmountIn).lte(0)) {
    throw new Error('poolAmountIn must be positive');
  }
  requireNonzeroAmounts(minAmountsOut, 'minAmountsOut', ABPT_V1.tokens.length);
  return {
    to: ABPT_V1.pool,
    from: sender,
    data: smartPoolInterface.encodeFunctionData('exitPool', [poolAmountIn, minAmountsOut]),
  };
}
