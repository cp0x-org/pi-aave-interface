import { valueToBigNumber } from '@aave/math-utils';
import { t, Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { ExecutionFeeTooltip } from 'src/components/infoTooltips/ExecutionFeeTooltip';
import { SwapFeeTooltip } from 'src/components/infoTooltips/SwapFeeTooltip';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { Row } from 'src/components/primitives/Row';
import { ExternalTokenIcon } from 'src/components/primitives/TokenIcon';

import { calculateParaswapFlashLoanFee } from '../helpers/paraswap/flashloan.helpers';
import { isParaswapRates, SwapState } from '../types';

export const ParaswapCostsDetails = ({ state }: { state: SwapState }) => {
  if (!state.swapRate || !isParaswapRates(state.swapRate)) return null;

  // Calculate flashloan fee if using flashloan
  const { flashLoanFeeFormatted } = calculateParaswapFlashLoanFee(state);

  // Calculate flashloan fee in USD
  const flashLoanFeeUsd =
    state.sellAmountUSD && state.sellAmountFormatted && Number(flashLoanFeeFormatted) > 0
      ? valueToBigNumber(state.sellAmountUSD)
          .dividedBy(valueToBigNumber(state.sellAmountFormatted))
          .multipliedBy(valueToBigNumber(flashLoanFeeFormatted))
          .toNumber()
      : 0;

  const flashloanFeeToken = state.sellAmountToken;

  return (
    <>
      {flashLoanFeeFormatted && Number(flashLoanFeeFormatted) !== 0 && flashloanFeeToken && (
        <Row
          caption={<ExecutionFeeTooltip />}
          captionVariant="description"
          align="flex-start"
          mb={4}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <ExternalTokenIcon
                symbol={flashloanFeeToken.symbol}
                logoURI={flashloanFeeToken.logoURI}
                height="16px"
                width="16px"
                sx={{ mr: 2, ml: 4, fontSize: '16px' }}
              />
              <FormattedNumber value={flashLoanFeeFormatted} variant="secondary12" compact />
            </Box>
            <FormattedNumber
              value={flashLoanFeeUsd}
              variant="helperText"
              compact
              symbol="USD"
              symbolsColor="text.secondary"
              color="text.secondary"
            />
          </Box>
        </Row>
      )}
      <Box mb={4} role="group" aria-label={t`Interface fee`}>
        <Row
          caption={<SwapFeeTooltip provider="paraswap" />}
          captionVariant="caption"
          align="flex-start"
        >
          <Typography variant="secondary12" sx={{ textAlign: 'right' }}>
            <Trans>0.01%: 85% to cp0x, 15% to ParaSwap</Trans>
          </Typography>
        </Row>
        <Typography component="div" variant="caption" color="text.secondary">
          <Trans>
            All positive slippage stays with you. On this route the original Aave interface takes
            it, up to 1% of the quote, for Aave&apos;s treasury and ParaSwap.
          </Trans>{' '}
          <Link variant="caption" href="/help#fees" target="_blank" rel="noopener">
            {t`Why?`}
          </Link>
        </Typography>
      </Box>
    </>
  );
};
