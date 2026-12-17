// The dashboard's Claim button: a reward is what can be claimed now and its USD value, null when no price is known.
export type ClaimableReward = { amount: number; usd: number | null };

// Below a cent at known prices there is nothing worth a claim transaction.
export const MIN_CLAIM_USD = 0.01;

// An incentive reward: its USD value from the token's price; a price of 0, NaN or none means no known price.
export const rewardFromPrice = (amount: number, priceUsd: number): ClaimableReward => ({
  amount,
  usd: Number.isFinite(priceUsd) && priceUsd > 0 ? amount * priceUsd : null,
});

// A merit reward: its USD value as the rewards service gives it; 0, NaN or none means no known price.
export const rewardFromUsd = (amount: number, usd: number): ClaimableReward => ({
  amount,
  usd: Number.isFinite(usd) && usd > 0 ? usd : null,
});

// Disabled when nothing is claimable, or when every claimable reward has a known price and together they are worth
// less than a cent. A claimable reward without a price keeps the button active, so a real reward stays claimable.
export const claimButtonDisabled = (rewards: readonly ClaimableReward[]): boolean => {
  const claimable = rewards.filter((reward) => reward.amount > 0);
  if (claimable.some((reward) => reward.usd === null)) return false;
  const total = claimable.reduce((sum, reward) => sum + (reward.usd ?? 0), 0);
  return total < MIN_CLAIM_USD;
};
