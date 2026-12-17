import { t, Trans } from '@lingui/macro';
import { useLingui } from '@lingui/react';
import {
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { BigNumber, constants, PopulatedTransaction, utils } from 'ethers';
import { useRouter } from 'next/router';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link, ROUTES } from 'src/components/primitives/Link';
import { Row } from 'src/components/primitives/Row';
import { Warning } from 'src/components/primitives/Warning';
import { StyledTxModalToggleButton } from 'src/components/StyledToggleButton';
import { StyledTxModalToggleGroup } from 'src/components/StyledToggleButtonGroup';
import { AssetInput } from 'src/components/transactions/AssetInput';
import { ConnectWalletButton } from 'src/components/WalletConnection/ConnectWalletButton';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { getNetworkConfig, getProvider } from 'src/utils/marketsAndNetworksConfig';

import {
  ABPT_V2,
  buildApproveTx,
  buildExitTx,
  buildJoinTx,
  priceImpactPercent,
  usdValue,
  withSlippageDown,
} from './abpt';
import { ABPT_V1, buildExitV1Tx, previewExitV1 } from './abptV1';
import { formatAmountDown } from './format';
import { ExitPlan, isFreshPreview, JoinPlan, planExit, planJoin, PoolAmounts } from './plan';
import { confirmOutcomeFromLogs, TransactionOutcome, waitForReceipt } from './tx';
import {
  abptQueryKey,
  chainId,
  readContract,
  readTokenBalance,
  useAbptData,
  useAbptPreviews,
  useAbptV1Prices,
} from './useAbptData';

const TOKEN_SYMBOLS = ['wstETH', 'AAVE'] as const;
const V1_TOKEN_SYMBOLS = ['AAVE', 'WETH'] as const;
const BPT_SYMBOL = 'ABPT V2';
const BPT_V1_SYMBOL = 'ABPT v1';
const TOKEN_DECIMALS = 18;
const MAX_AMOUNT = '-1';
const SLIPPAGE_OPTIONS = [10, 50, 100];

const smartPoolInterface = new utils.Interface([
  'function totalSupply() view returns (uint256)',
  'function bPool() view returns (address)',
]);
const bPoolInterface = new utils.Interface([
  'function getBalance(address token) view returns (uint256)',
]);

type Mode = 'join' | 'exit';
type AbptPool = typeof ABPT_V1.pool | typeof ABPT_V2.pool;
type Submit = (
  outcome: TransactionOutcome,
  buildTx: () => PopulatedTransaction
) => Promise<boolean | undefined>;
type TransactionError = {
  code?: string | number;
  reason?: string;
  message?: string;
  error?: TransactionError;
  cancelled?: boolean;
};

async function readAbptV1Pool() {
  const at = Date.now();
  const blockTag = await getProvider(chainId).getBlockNumber();
  const [totalSupply, bPool] = await Promise.all([
    readContract<BigNumber>(ABPT_V1.pool, smartPoolInterface, 'totalSupply', [], blockTag),
    readContract<string>(ABPT_V1.pool, smartPoolInterface, 'bPool', [], blockTag),
  ]);
  const [aave, weth] = ABPT_V1.tokens;
  const [aaveBalance, wethBalance] = await Promise.all([
    readContract<BigNumber>(bPool, bPoolInterface, 'getBalance', [aave], blockTag),
    readContract<BigNumber>(bPool, bPoolInterface, 'getBalance', [weth], blockTag),
  ]);
  if (aaveBalance.isZero() || wethBalance.isZero()) throw new Error('Empty ABPT v1 pool balance');
  return { totalSupply, balances: [aaveBalance, wethBalance] as const, at };
}

function quoteUsd(amount: BigNumber | undefined, price: BigNumber | undefined) {
  return amount && price ? usdValue(amount, TOKEN_DECIMALS, price) : undefined;
}

function useAmountInput(balance?: BigNumber, initialValue = '') {
  const [typed, setTyped] = useState(initialValue);
  const maxValue = balance && utils.formatEther(balance);
  const isMaxSelected = typed === MAX_AMOUNT;
  const value = isMaxSelected ? maxValue ?? '' : typed;
  const amount = value && value !== '.' ? utils.parseEther(value) : constants.Zero;

  const onChange = (input: string) => {
    const decimalPoint = input.indexOf('.');
    setTyped(decimalPoint === -1 ? input : input.slice(0, decimalPoint + 1 + TOKEN_DECIMALS));
  };

  return { amount, props: { value, onChange, maxValue, isMaxSelected }, reset: () => setTyped('') };
}

function QuoteAmount({
  amount,
  symbol,
  usd,
}: {
  amount?: BigNumber;
  symbol: string;
  usd?: number;
}) {
  return (
    <Stack alignItems="flex-end" sx={{ minWidth: 0, textAlign: 'right', overflowWrap: 'anywhere' }}>
      <Typography variant="secondary14">
        {amount === undefined ? '—' : `${formatAmountDown(amount)} ${symbol}`}
      </Typography>
      {usd !== undefined && (
        <FormattedNumber value={usd} symbol="USD" variant="secondary12" color="text.secondary" />
      )}
    </Stack>
  );
}

function ExitQuotes({
  symbols,
  amountsOut,
  minAmountsOut,
  prices,
}: {
  symbols: readonly [string, string];
  amountsOut?: PoolAmounts;
  minAmountsOut?: PoolAmounts;
  prices?: readonly [BigNumber | undefined, BigNumber | undefined];
}) {
  return (
    <>
      <Row caption={<Trans>You receive</Trans>} align="flex-start" sx={{ gap: 3 }}>
        <Stack spacing={1} sx={{ minWidth: 0 }}>
          {amountsOut
            ? symbols.map((symbol, index) => (
                <QuoteAmount
                  key={symbol}
                  symbol={symbol}
                  amount={amountsOut[index]}
                  usd={quoteUsd(amountsOut[index], prices?.[index])}
                />
              ))
            : '—'}
        </Stack>
      </Row>
      <Row caption={<Trans>Minimum received</Trans>} align="flex-start" sx={{ gap: 3 }}>
        <Stack spacing={1} sx={{ minWidth: 0 }}>
          {minAmountsOut
            ? symbols.map((symbol, index) => (
                <QuoteAmount key={symbol} symbol={symbol} amount={minAmountsOut[index]} />
              ))
            : '—'}
        </Stack>
      </Row>
    </>
  );
}

function actionLabel(
  plan: JoinPlan | ExitPlan,
  mode: Mode,
  bptSymbol: typeof BPT_SYMBOL | typeof BPT_V1_SYMBOL = BPT_SYMBOL
): ReactNode {
  switch (plan.status) {
    case 'empty':
      return <Trans>Enter an amount</Trans>;
    case 'insufficient': {
      const symbol = 'insufficient' in plan ? TOKEN_SYMBOLS[plan.insufficient] : bptSymbol;
      return <Trans>Not enough {symbol}</Trans>;
    }
    case 'loading':
      return <Trans>Loading…</Trans>;
    case 'too-small':
      return <Trans>Amount too small</Trans>;
    case 'approve': {
      const symbol = TOKEN_SYMBOLS[plan.approvals[0].index];
      return <Trans>Approve {symbol}</Trans>;
    }
    case 'ready':
      if (bptSymbol === BPT_V1_SYMBOL) return <Trans>Return ABPT v1</Trans>;
      return mode === 'join' ? <Trans>Get ABPT V2</Trans> : <Trans>Return ABPT V2</Trans>;
  }
}

function transactionErrorMessage(error: TransactionError | undefined): ReactNode {
  const reason = error?.error?.reason || error?.reason || error?.error?.message || error?.message;
  const rejected = [error?.code, error?.error?.code].some(
    (code) => code === 'ACTION_REJECTED' || code === 4001 || code === '4001'
  );
  if (rejected || error?.cancelled || /user (rejected|denied)/i.test(reason ?? '')) {
    return <Trans>Transaction cancelled</Trans>;
  }
  return reason ? reason.split('\n', 1)[0] : <Trans>Transaction failed</Trans>;
}

function ReturnAbptV1({
  account,
  balance,
  now,
  slippageBps,
  waitingPool,
  walletAction,
  submit,
  feedback,
}: {
  account: string;
  balance?: BigNumber;
  now: number;
  slippageBps: number;
  waitingPool?: AbptPool;
  walletAction: ReactNode;
  submit: Submit;
  feedback: ReactNode;
}) {
  const input = useAmountInput(balance, MAX_AMOUNT);
  const bptIn = input.amount;
  const hasBalance = balance?.gt(0) ?? false;
  const pool = useQuery({
    queryKey: [...abptQueryKey, 'v1-pool'],
    queryFn: readAbptV1Pool,
    enabled: hasBalance,
    retry: false,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  const { data: prices } = useAbptV1Prices(hasBalance);
  const snapshot = pool.isError ? undefined : pool.data;

  const planExitV1 = (time: number): ExitPlan & { amountsOut?: PoolAmounts } => {
    if (bptIn.isZero()) return { status: 'empty' };
    if (balance === undefined) return { status: 'loading' };
    if (bptIn.gt(balance)) return { status: 'insufficient' };
    if (!isFreshPreview(snapshot, time)) return { status: 'loading' };

    const amountsOut = previewExitV1({ poolAmountIn: bptIn, ...snapshot });
    const minAmountsOut: PoolAmounts = [
      withSlippageDown(amountsOut[0], slippageBps),
      withSlippageDown(amountsOut[1], slippageBps),
    ];
    return {
      status: minAmountsOut.every((amount) => amount.isZero()) ? 'too-small' : 'ready',
      amountsOut,
      minAmountsOut,
    };
  };

  const plan = planExitV1(now);
  const aaveUsd = quoteUsd(plan.amountsOut?.[0], prices?.[0]);
  const wethUsd = quoteUsd(plan.amountsOut?.[1], prices?.[1]);
  const totalUsd = aaveUsd !== undefined && wethUsd !== undefined ? aaveUsd + wethUsd : undefined;

  const submitExit = async () => {
    const currentPlan = planExitV1(Date.now());
    if (currentPlan.status !== 'ready') return;

    const confirmed = await submit(
      { kind: 'exit', token: ABPT_V1.pool, to: ABPT_V1.pool, expected: bptIn },
      () =>
        buildExitV1Tx({
          sender: account,
          poolAmountIn: bptIn,
          minAmountsOut: currentPlan.minAmountsOut,
        })
    );
    if (confirmed) input.reset();
  };

  return (
    <Stack
      component="section"
      id="return-v1"
      aria-labelledby="return-v1-title"
      spacing={3}
      sx={{
        borderTop: 1,
        borderColor: 'divider',
        pt: 4,
        scrollMarginTop: { xs: '88px', md: '104px' },
      }}
    >
      <Typography id="return-v1-title" variant="h3" component="h2">
        <Trans>Return ABPT v1</Trans>
      </Typography>
      <Typography variant="secondary14" color="text.secondary">
        {hasBalance ? (
          <Trans>
            ABPT v1 is the legacy Aave Balancer pool token (80% AAVE, 20% WETH). Returning it gives
            AAVE and WETH in the pool&apos;s proportion. Staked ABPT v1 must first be unstaked in
            the Safety Module; it has no cooldown.
          </Trans>
        ) : (
          <Trans>
            If you hold stkABPT v1, unstake it in the{' '}
            <Link href={ROUTES.safetyModule}>Safety Module</Link> before returning ABPT v1. There is
            no cooldown.
          </Trans>
        )}
      </Typography>
      <AssetInput
        {...input.props}
        symbol={BPT_V1_SYMBOL}
        assets={[{ symbol: BPT_V1_SYMBOL, iconSymbol: 'bpt', balance: input.props.maxValue }]}
        usdValue={totalUsd?.toString()}
        balanceText={<Trans>Wallet balance</Trans>}
        disabled={waitingPool !== undefined || !hasBalance}
      />
      <ExitQuotes
        symbols={V1_TOKEN_SYMBOLS}
        amountsOut={plan.amountsOut}
        minAmountsOut={plan.minAmountsOut}
        prices={prices}
      />
      {pool.isError && (
        <Warning severity="error" sx={{ mb: 0 }}>
          <Trans>Could not load pool data.</Trans>
        </Warning>
      )}
      {hasBalance && walletAction ? (
        walletAction
      ) : (
        <Button
          variant="contained"
          size="large"
          disabled={waitingPool !== undefined || !hasBalance || plan.status !== 'ready'}
          onClick={submitExit}
        >
          {waitingPool === ABPT_V1.pool ? (
            <Trans>Waiting for the transaction…</Trans>
          ) : hasBalance ? (
            actionLabel(plan, 'exit', BPT_V1_SYMBOL)
          ) : (
            <Trans>Return ABPT v1</Trans>
          )}
        </Button>
      )}
      {feedback}
    </Stack>
  );
}

export function GetAbptContent() {
  const { i18n } = useLingui();
  const { events } = useRouter();
  const {
    currentAccount,
    chainId: walletChainId,
    sendTx,
    switchNetwork,
    readOnlyMode,
  } = useWeb3Context();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('join');
  const [slippageBps, setSlippageBps] = useState(50);
  const [now, setNow] = useState(Date.now);
  const [waitingPool, setWaitingPool] = useState<AbptPool>();
  const waiting = waitingPool !== undefined;
  const [txPool, setTxPool] = useState<AbptPool>();
  const [txHash, setTxHash] = useState<string>();
  const [txNotice, setTxNotice] = useState<{ severity: 'error' | 'warning'; message: ReactNode }>();
  const [receivedAccount, setReceivedAccount] = useState<string>();
  const [returnV1Requested, setReturnV1Requested] = useState(false);
  const [scrollToReturnV1, setScrollToReturnV1] = useState(false);
  const inFlight = useRef(false);
  const receiptController = useRef<AbortController>();

  useEffect(() => {
    const controller = new AbortController();
    receiptController.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  const poolData = useAbptData(currentAccount);
  const data = poolData.isError ? undefined : poolData.data;
  const [v1Balance, stakedV1Balance] = useQueries({
    queries: [ABPT_V1.pool, ABPT_V1.stakedToken].map((token) => ({
      queryKey: [...abptQueryKey, 'v1-balance', token, currentAccount],
      queryFn: () => readTokenBalance(token, currentAccount),
      enabled: mode === 'exit' && !!currentAccount,
      refetchInterval: 30000,
    })),
  });
  const returnV1Balance = v1Balance.isError ? undefined : v1Balance.data;
  const holdsStakedV1 = !stakedV1Balance.isError && stakedV1Balance.data?.gt(0);
  const showReturnV1 =
    mode === 'exit' && (returnV1Requested || returnV1Balance?.gt(0) || holdsStakedV1);

  useEffect(() => {
    const openReturnV1 = () => {
      const match = window.location.hash === '#return-v1';
      if (match) setMode('exit');
      setReturnV1Requested(match);
      setScrollToReturnV1(match);
    };

    openReturnV1();
    window.addEventListener('hashchange', openReturnV1);
    events.on('hashChangeComplete', openReturnV1);
    return () => {
      window.removeEventListener('hashchange', openReturnV1);
      events.off('hashChangeComplete', openReturnV1);
    };
  }, [events]);

  useEffect(() => {
    if (showReturnV1 && scrollToReturnV1) {
      document.getElementById('return-v1')?.scrollIntoView();
      setScrollToReturnV1(false);
    }
  }, [showReturnV1, scrollToReturnV1]);

  const wstEthInput = useAmountInput(data?.balances[0]);
  const aaveInput = useAmountInput(data?.balances[1]);
  const bptInput = useAmountInput(data?.bptBalance);
  const amountsIn: PoolAmounts = [wstEthInput.amount, aaveInput.amount];
  const bptIn = bptInput.amount;

  const previews = useAbptPreviews({
    account: currentAccount,
    mode,
    amountsIn,
    bptIn,
  });
  const joinPlanInput = {
    amountsIn,
    balances: data?.balances,
    allowances: data?.allowances,
    preview: previews.joinPreview,
    slippageBps,
  };
  const exitPlanInput = {
    bptIn,
    balance: data?.bptBalance,
    preview: previews.exitPreview,
    slippageBps,
  };
  const joinPlan = planJoin({ ...joinPlanInput, now });
  const exitPlan = planExit({ ...exitPlanInput, now });
  const plan = mode === 'join' ? joinPlan : exitPlan;

  const joinPreview = isFreshPreview(previews.joinPreview, now) ? previews.joinPreview : undefined;
  const exitPreview = isFreshPreview(previews.exitPreview, now) ? previews.exitPreview : undefined;
  const wstEthUsd = quoteUsd(amountsIn[0], data?.tokenPrices[0]);
  const aaveUsd = quoteUsd(amountsIn[1], data?.tokenPrices[1]);
  const bptInUsd = quoteUsd(bptIn, data?.bptPrice);
  const bptOutUsd = quoteUsd(joinPreview?.bptOut, data?.bptPrice);
  const valueIn =
    wstEthUsd !== undefined && aaveUsd !== undefined ? wstEthUsd + aaveUsd : undefined;
  const impact =
    valueIn !== undefined && bptOutUsd !== undefined
      ? priceImpactPercent(valueIn, bptOutUsd)
      : undefined;
  const warnImpact = impact !== undefined && impact >= 1;

  const submit: Submit = async (outcome, buildTx) => {
    const signal = receiptController.current?.signal;
    if (
      !signal ||
      signal.aborted ||
      inFlight.current ||
      !currentAccount ||
      readOnlyMode ||
      walletChainId !== chainId
    ) {
      return;
    }

    inFlight.current = true;
    const pool =
      outcome.kind === 'exit' && outcome.token === ABPT_V1.pool ? ABPT_V1.pool : ABPT_V2.pool;
    setWaitingPool(pool);
    setTxPool(pool);
    setTxNotice(undefined);
    setTxHash(undefined);
    setReceivedAccount(undefined);

    let submitted = false;
    let replaced = false;
    try {
      const response = await sendTx(buildTx());
      if (signal.aborted) return;
      submitted = true;
      setTxHash(response.hash);
      const receipt = await waitForReceipt(
        response,
        (hash) => getProvider(chainId).getTransactionReceipt(hash),
        {
          getNonce: (address) => getProvider(chainId).getTransactionCount(address, 'latest'),
          signal,
        }
      );
      if (signal.aborted) return;
      setTxHash(receipt.transactionHash);
      if (receipt.status === 0) {
        setTxNotice({ severity: 'error', message: <Trans>Transaction failed</Trans> });
        return;
      }
      if (!confirmOutcomeFromLogs({ ...outcome, account: currentAccount, logs: receipt.logs })) {
        setTxNotice({
          severity: 'warning',
          message: (
            <Trans>
              The transaction was mined, but it did not move the expected tokens. If you use a Safe,
              check the transaction there.
            </Trans>
          ),
        });
        return;
      }

      if (outcome.kind === 'join') {
        wstEthInput.reset();
        aaveInput.reset();
        setReceivedAccount(currentAccount);
      }
      if (outcome.kind === 'exit' && pool === ABPT_V2.pool) bptInput.reset();
      return true;
    } catch (error) {
      if (signal.aborted) return;
      replaced = error?.code === 'TRANSACTION_REPLACED';
      setTxNotice({
        severity: replaced ? 'warning' : 'error',
        message: replaced ? (
          <Trans>The transaction was replaced in your wallet. Check it there.</Trans>
        ) : (
          transactionErrorMessage(error)
        ),
      });
    } finally {
      try {
        if (submitted && !signal.aborted) {
          const refresh = queryClient.invalidateQueries({ queryKey: abptQueryKey });
          if (!replaced) await refresh;
        }
      } finally {
        inFlight.current = false;
        if (!signal.aborted) setWaitingPool(undefined);
      }
    }
  };

  const submitJoin = () => {
    const currentPlan = planJoin({ ...joinPlanInput, now: Date.now() });
    if (currentPlan.status === 'approve') {
      const { index, amount } = currentPlan.approvals[0];
      const token = ABPT_V2.tokens[index];
      return submit({ kind: 'approve', token, spender: ABPT_V2.vault, expected: amount }, () =>
        buildApproveTx({ token, owner: currentAccount, amount })
      );
    }
    if (currentPlan.status === 'ready') {
      const { minBptOut } = currentPlan;
      return submit({ kind: 'join', token: ABPT_V2.pool, expected: minBptOut }, () =>
        buildJoinTx({ sender: currentAccount, amountsIn, minBptOut })
      );
    }
  };

  const submitExit = () => {
    const currentPlan = planExit({ ...exitPlanInput, now: Date.now() });
    if (currentPlan.status === 'ready') {
      return submit(
        { kind: 'exit', token: ABPT_V2.pool, to: constants.AddressZero, expected: bptIn },
        () =>
          buildExitTx({ sender: currentAccount, bptIn, minAmountsOut: currentPlan.minAmountsOut })
      );
    }
  };

  const walletAction =
    !waiting && readOnlyMode ? (
      <Typography color="text.secondary">
        <Trans>Read-only mode: connect a wallet to continue</Trans>
      </Typography>
    ) : !waiting && !currentAccount ? (
      <ConnectWalletButton />
    ) : walletChainId !== chainId && !waiting ? (
      <Button variant="contained" size="large" onClick={() => switchNetwork(chainId)}>
        <Trans>Switch to Ethereum</Trans>
      </Button>
    ) : null;
  const showV1Feedback = showReturnV1 && txPool === ABPT_V1.pool;
  const txWarning = txNotice && (
    <Warning severity={txNotice.severity} sx={{ mb: 0, overflowWrap: 'anywhere' }}>
      {txNotice.message}
    </Warning>
  );
  const txLink = txHash && (
    <Link
      href={getNetworkConfig(chainId).explorerLinkBuilder({ tx: txHash })}
      sx={{ alignSelf: 'center' }}
    >
      <Trans>View transaction</Trans>
    </Link>
  );
  const slippageLabel = t`Slippage tolerance`;

  return (
    <Paper sx={{ maxWidth: 640, p: { xs: 4, md: 6 } }}>
      <Stack spacing={4}>
        <Typography>
          <Trans>
            ABPT V2 is the token of the Balancer pool with 80% AAVE and 20% wstETH. Put in AAVE,
            wstETH or both to get it, then stake it in the Safety Module.
          </Trans>
        </Typography>

        <StyledTxModalToggleGroup
          exclusive
          value={mode}
          disabled={waiting}
          onChange={(_, value: Mode | null) => {
            if (value) setMode(value);
          }}
        >
          <StyledTxModalToggleButton value="join">
            <Typography variant="buttonM">
              <Trans>Get ABPT V2</Trans>
            </Typography>
          </StyledTxModalToggleButton>
          <StyledTxModalToggleButton value="exit">
            <Typography variant="buttonM">
              <Trans>Return ABPT V2</Trans>
            </Typography>
          </StyledTxModalToggleButton>
        </StyledTxModalToggleGroup>

        {data?.inRecoveryMode && (
          <Warning severity="info" sx={{ mb: 0 }}>
            <Trans>
              The Balancer pool behind ABPT V2 is in recovery mode. You can still join it, and the
              proportional exit stays available.
            </Trans>
          </Warning>
        )}

        {mode === 'join' ? (
          <Stack key="join" spacing={3}>
            {[wstEthInput, aaveInput].map(({ props }, index) => (
              <AssetInput
                key={TOKEN_SYMBOLS[index]}
                {...props}
                symbol={TOKEN_SYMBOLS[index]}
                assets={[{ symbol: TOKEN_SYMBOLS[index], balance: props.maxValue }]}
                usdValue={(index === 0 ? wstEthUsd : aaveUsd)?.toString()}
                balanceText={<Trans>Wallet balance</Trans>}
                disabled={waiting}
              />
            ))}

            <Row caption={<Trans>You receive</Trans>} align="flex-start" sx={{ gap: 3 }}>
              <QuoteAmount amount={joinPreview?.bptOut} symbol={BPT_SYMBOL} usd={bptOutUsd} />
            </Row>
            <Row caption={<Trans>Value put in</Trans>} sx={{ gap: 3 }}>
              {valueIn === undefined ? '—' : <FormattedNumber value={valueIn} symbol="USD" />}
            </Row>
            <Row caption={<Trans>Price impact</Trans>} sx={{ gap: 3 }}>
              <Typography
                variant="secondary14"
                color={warnImpact ? 'warning.main' : 'text.primary'}
              >
                {impact === undefined
                  ? '—'
                  : i18n.number(impact / 100, {
                      style: 'percent',
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
              </Typography>
            </Row>
            {warnImpact && (
              <Warning severity="warning" sx={{ mb: 0 }}>
                <Trans>
                  The price impact is above 1%. Putting in both tokens in the pool&apos;s proportion
                  lowers it.
                </Trans>
              </Warning>
            )}
            <Row caption={<Trans>Minimum received</Trans>} align="flex-start" sx={{ gap: 3 }}>
              <QuoteAmount amount={joinPlan.minBptOut} symbol={BPT_SYMBOL} />
            </Row>
          </Stack>
        ) : (
          <Stack key="exit" spacing={3}>
            <AssetInput
              {...bptInput.props}
              symbol={BPT_SYMBOL}
              assets={[{ symbol: BPT_SYMBOL, iconSymbol: 'bpt', balance: bptInput.props.maxValue }]}
              usdValue={bptInUsd?.toString()}
              balanceText={<Trans>Wallet balance</Trans>}
              disabled={waiting}
            />
            <Typography variant="secondary14" color="text.secondary">
              <Trans>
                Staked ABPT V2 must first be unstaked in the{' '}
                <Link href={ROUTES.safetyModule}>Safety Module</Link>.
              </Trans>
            </Typography>
            <ExitQuotes
              symbols={TOKEN_SYMBOLS}
              amountsOut={exitPreview?.amountsOut}
              minAmountsOut={exitPlan.minAmountsOut}
              prices={data?.tokenPrices}
            />
          </Stack>
        )}

        <FormControl
          size="small"
          disabled={waiting}
          sx={{ alignSelf: 'flex-start', minWidth: 200 }}
        >
          <InputLabel id="abpt-slippage-label">{slippageLabel}</InputLabel>
          <Select
            labelId="abpt-slippage-label"
            label={slippageLabel}
            value={slippageBps}
            onChange={(event) => setSlippageBps(Number(event.target.value))}
          >
            {SLIPPAGE_OPTIONS.map((bps) => (
              <MenuItem key={bps} value={bps}>
                {i18n.number(bps / 10000, { style: 'percent', maximumFractionDigits: 1 })}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {poolData.isError && (
          <Warning severity="error" sx={{ mb: 0 }}>
            <Trans>Could not load pool data.</Trans>
          </Warning>
        )}
        {!!data?.failed.length && (
          <Warning severity="warning" sx={{ mb: 0 }}>
            <Trans>Some pool data could not be read. Retrying…</Trans>
          </Warning>
        )}
        {previews.previewError && (
          <Warning severity="error" sx={{ mb: 0 }}>
            <Trans>The pool cannot take this amount</Trans>
          </Warning>
        )}
        {!showV1Feedback && txWarning}
        {currentAccount && receivedAccount === currentAccount && (
          <Warning severity="success" sx={{ mb: 0 }}>
            <Stack spacing={2} alignItems="flex-start">
              <Typography>
                <Trans>You received ABPT V2.</Trans>
              </Typography>
              <Button component={Link} href={ROUTES.safetyModule} variant="outlined" size="small">
                <Trans>Stake in the Safety Module</Trans>
              </Button>
            </Stack>
          </Warning>
        )}

        {walletAction ?? (
          <Button
            variant="contained"
            size="large"
            disabled={waiting || (plan.status !== 'approve' && plan.status !== 'ready')}
            onClick={mode === 'join' ? submitJoin : submitExit}
          >
            {waiting && !showV1Feedback ? (
              <Trans>Waiting for the transaction…</Trans>
            ) : (
              actionLabel(plan, mode)
            )}
          </Button>
        )}
        {!showV1Feedback && txLink}
        {showReturnV1 && (
          <ReturnAbptV1
            key={currentAccount}
            account={currentAccount}
            balance={returnV1Balance}
            now={now}
            slippageBps={slippageBps}
            waitingPool={waitingPool}
            walletAction={walletAction}
            submit={submit}
            feedback={
              showV1Feedback && (
                <>
                  {txWarning}
                  {txLink}
                </>
              )
            }
          />
        )}
      </Stack>
    </Paper>
  );
}
