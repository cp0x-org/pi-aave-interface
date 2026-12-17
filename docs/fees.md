# Fees and positive slippage

What this interface charges, what it sends to the swap providers, and why. The user-facing version is the help page
section "Fees and positive slippage" (`/help#fees`).

## What the interface charges

| Action | Interface fee |
|---|---|
| Supply, borrow, repay, withdraw, staking, Get ABPT | none (network gas only) |
| Swaps through CoW Protocol | none |
| Swaps through ParaSwap | 0.01% (1 basis point): 85% to cp0x, 15% to ParaSwap |

Swaps that use a flash loan (position swaps) also pay Aave's flash-loan premium, which Aave's contracts set.

## What the code sends

### CoW Protocol

No `partnerFee` in quotes, orders or app data (`cow.constants.ts`, `rates.helpers.ts`, `adapters.helpers.ts`, the
`*ViaCoW*` actions). The object is omitted, not sent with a zero: CoW's app-data schema (v1.14.0) requires
`partnerFee.volumeBps` to be at least 1 ("volumeBps must be >= 1"), so an order whose app data carries a zero fee cannot
be created, while app data without the object is a valid order without a partner fee. `COW_PARTNER_FEE` still returns
`volumeBps: 0` for the local cost math. The `appCode` stays as upstream.

### ParaSwap (Augustus v6.2)

Every transaction build (`src/hooks/paraswap/common.ts`, `src/hooks/paraswap/useParaswapRates.ts`,
`src/components/transactions/Swap/helpers/paraswap/order.helpers.ts`) sends:

| Parameter | Value |
|---|---|
| `partner` | `cp0x` |
| `partnerAddress` | `0x4c82cfF7398f3D43b36e41B10fF6F42b14DD9385`, the cp0x treasury (an externally owned account, so the same address on every EVM chain) |
| `partnerFeeBps` | `1` |
| `isDirectFeeTransfer` | `true`: the fee is paid to the partner in the swap transaction, nothing waits in the fee vault |
| `takeSurplus` | not sent |
| `isCapSurplus` | not sent (API default `true`) |

The values live in `src/components/transactions/Swap/constants/paraswapFee.constants.ts`.

Live build check (16.12.2026, `POST /transactions/1` on `api.paraswap.io`, USDC to USDT, both `swapExactAmountIn` and
`swapExactAmountOut`): the `partnerAndFee` word of the calldata decodes to partner
`0x4c82cff7398f3d43b36e41b10ff6f42b14dd9385`, fee `1`, flags `IS_CAP_SURPLUS` (bit 92) and `IS_DIRECT_TRANSFER`
(bit 91), nothing else. The API accepts `isDirectFeeTransfer: true` here because a fee is set; without a fee it refuses
direct transfer unless `takeSurplus` is `true`.

Quotes: the SDK's `getRate` has no fee option, so ParaSwap quotes are before the fee. The swap amounts count the
0.01% the way they count CoW's fee (`useSwapOrderAmounts.ts`): the minimum received of a sell is the output less 0.01%,
the most a buy can spend is the input plus 0.01%. Exact-out builds keep the user's slippage, so the maximum the contract
pulls is the one Aave's adapters fund (repay with collateral, debt swap).

Known limit: the amount fields of the swap window show ParaSwap's quote before the fee, so on a ParaSwap route the
amount to receive can read up to 0.01% higher (and the amount to pay up to 0.01% lower) than what actually moves; the
minimum received, the limits sent to the contracts and the cost details already include the fee.

Known limit: on an exact-out ParaSwap swap Augustus takes the fee from the unused input. A fill that uses all but less
than 0.01% of the slippage allowance leaves too little unused input, and the swap reverts
(`InsufficientBalanceToPayFees`): nothing moves and the user can retry. Raising the API slippage by 1 bp would avoid it
only if the adapters funded the same larger maximum, which they do not today.

## The contract behind it

Augustus v6.2, `0x6A000F20005980200259B80c5102003040001068` on Ethereum (the same address on the other chains ParaSwap
supports). Verified source (Sourcify, exact match): `src/fees/AugustusFees.sol`.

Constants used below:

| Constant | Meaning |
|---|---|
| `PARTNER_SHARE_PERCENT = 8500` | the partner's share of a fixed fee (85%) |
| `PARASWAP_SURPLUS_SHARE = 5000` | ParaSwap's share of a taken surplus (50%) |
| `MAX_FEE_PERCENT = 200` | the largest fixed fee (2%) |
| `SURPLUS_PERCENT = 100` | the surplus cap, 1% of the quoted amount, when `IS_CAP_SURPLUS` is set |
| `FEE_PERCENT_IN_BASIS_POINTS_MASK = 0x3FFF` | the fee is a whole number of basis points, so 1 bp is the smallest fee |

`processSwapExactAmountInFeesAndTransfer` (exact in): the surplus is `receivedAmount - quotedAmount`, capped at
`SURPLUS_PERCENT` of the quote with the cap flag. With a partner address and `feePercent > 0`, the fee branch runs
first: `feeBase = min(receivedAmount, quotedAmount + surplus)`, `fee = feeBase * feePercent / 10000`,
`partnerFeeShare = fee * PARTNER_SHARE_PERCENT / 10000`, the rest of the fee to ParaSwap, and the user receives
`receivedAmount - fee` (less 1 wei of dust). The surplus branches below it (referral, `IS_TAKE_SURPLUS`, no partner)
are not reached, so the surplus stays with the user.

`processSwapExactAmountOutFeesAndTransfer` (exact out): the surplus is the input not used,
`quotedAmount - spentAmount`. In the fee branch `feeBase = min(spentAmount, quotedAmount)`, the fee is taken from the
unused input, and the rest of the unused input goes back to the caller: again the user keeps the surplus and pays only
the fee.

`_distributeFees` with `IS_DIRECT_TRANSFER` sends the partner's share to the partner and ParaSwap's to its fee wallet
in the same transaction; without it both go to the fee vault and the partner claims later.

Without a fee: `IS_TAKE_SURPLUS` splits the (capped) surplus 50% ParaSwap, 50% partner; `IS_USER_SURPLUS` on top of it
gives the partner's half to the user; with no partner address, or no flag, ParaSwap's fee wallet takes the (capped)
surplus. The minimum (`toAmount`) is checked on the amount received before fees.

## The alternatives

| Setting | Flags | Positive slippage | Interface fee |
|---|---|---|---|
| No partner, no fee | none | 100% to ParaSwap | none |
| Partner takes surplus (the original Aave interface) | `IS_TAKE_SURPLUS` | 50% to ParaSwap, 50% to the interface | none |
| Surplus to user | `IS_TAKE_SURPLUS`, `IS_USER_SURPLUS` | 50% to ParaSwap, 50% to the user | none |
| Fixed fee (this interface, the minimum 0.01%) | fee 1 bp, `IS_DIRECT_TRANSFER` | 100% to the user | 0.01%: 85% to cp0x, 15% to ParaSwap |

With the cap (the API default), any positive slippage above 1% of the quote stays with the user in every row.

No setting gives the user all of the positive slippage without a fee: ParaSwap's half is fixed in the contract.

Break-even against "Surplus to user": for a quote `Q` and positive slippage `s` (a share of `Q`), the user receives
`Q (1 + s / 2)` with "Surplus to user" and `Q (1 + s) (1 - 0.0001)` with the fixed fee. The fixed fee leaves more when
`(1 + s) * 0.9999 > 1 + s / 2`, that is `0.4999 s > 0.0001`, `s > 0.0002`: positive slippage above 0.02% of the swap.
Below that the user gets at most 0.01% of the swap less (at `s = 0`).

Against the original setting, where the user receives `Q`, the fixed fee leaves more as soon as `s > 0.0001`
(0.01%).

## Fork check (16.12.2026)

`anvil` fork of Ethereum at block 26646707, live builds from `api.paraswap.io`, Uniswap v3 routes (RFQ quotes do not fill
on a fork). Positive slippage was made on purpose: before the user's swap another account sold 2M USDT for USDC on
the same fork, so the user's route filled about 1.74% better than its quote.

| Swap | Setting | User | cp0x / Aave's treasury | ParaSwap |
|---|---|---|---|---|
| sell 10,000 USDC for USDT (exact in) | this interface | 10,183.642699 USDT: everything received less the fee | 0.859360 USDT (85% of the fee) | 0.151652 USDT |
| same | original | 10,084.553507 USDT: everything received less the capped surplus | 50.050102 USDT to Aave's treasury | 50.050102 USDT |
| buy 10,000 USDT with USDC (exact out) | this interface | paid 9,819.323517 USDC: the input used plus the fee | 0.834558 USDC | 0.147276 USDC |
| same | original | paid 9,918.251569 USDC: the input used plus the capped surplus | 49.954943 USDC to Aave's treasury | 49.954943 USDC |

Each line matched the contract's formula to the wei.

## The original Aave interface

`aave/interface`, branch `main`:

- `src/components/transactions/Swap/constants/cow.constants.ts`, last changed in `e4ced69` (25.11.2026): a CoW partner
  fee of 15 bps between assets of one group and 25 bps across groups, 0 for `DebtSwap`, paid to Aave's `COLLECTOR`.
- `src/hooks/paraswap/common.ts`: `partner: 'aave'`, `partnerAddress` = the market's `COLLECTOR`, `takeSurplus: true`.
  The user receives none of the positive slippage: half goes to Aave's treasury, half to ParaSwap.
