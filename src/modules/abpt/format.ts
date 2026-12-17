import { BigNumber } from 'ethers';

const TEN = BigNumber.from(10);

// Amount in the smallest unit as people read it: at most `shown` decimals, cut (never rounded up, so a shown minimum is
// never above the real one), trailing zeros dropped, "0" for zero, "<0.000001" for dust, no thousands separators.
export function formatAmountDown(amount: BigNumber, decimals = 18, shown = 6): string {
  if (amount.isZero()) return '0';

  const digits = Math.min(shown, decimals);
  if (digits <= 0) return amount.abs().toString();

  const unit = TEN.pow(decimals);
  const step = TEN.pow(decimals - digits);
  const negative = amount.isNegative();
  const abs = amount.abs();

  if (abs.lt(step)) return `${negative ? '-' : ''}<0.${'0'.repeat(digits - 1)}1`;

  const whole = abs.div(unit);
  const fraction = abs.mod(unit).div(step);

  let text = whole.toString();
  if (!fraction.isZero()) {
    text += `.${fraction.toString().padStart(digits, '0').replace(/0+$/, '')}`;
  }
  return negative ? `-${text}` : text;
}
