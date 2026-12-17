// What the original Aave interface adds to a swap as its partner fee, in basis points (this interface adds none).
export const originalInterfaceFeeBps = ({
  sameAssetGroup,
  isDebtSwap,
}: {
  sameAssetGroup: boolean;
  isDebtSwap: boolean;
}): number => (isDebtSwap ? 0 : sameAssetGroup ? 15 : 25);
