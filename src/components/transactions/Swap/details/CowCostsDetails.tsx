import { normalize, valueToBigNumber } from '@aave/math-utils';
import { t, Trans } from '@lingui/macro';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import { useState } from 'react';
import { EstimatedCostsForLimitSwapTooltip } from 'src/components/infoTooltips/EstimatedCostsForLimitSwap';
import { ExecutionFeeTooltip } from 'src/components/infoTooltips/ExecutionFeeTooltip';
import { NetworkCostTooltip } from 'src/components/infoTooltips/NetworkCostTooltip';
import { SwapFeeTooltip } from 'src/components/infoTooltips/SwapFeeTooltip';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { Row } from 'src/components/primitives/Row';
import { ExternalTokenIcon } from 'src/components/primitives/TokenIcon';

import { calculateFlashLoanAmounts } from '../helpers/cow/adapters.helpers';
import { getAssetGroup } from '../helpers/shared/assetCorrelation.helpers';
import { isCowProtocolRates, OrderType, SwapState, SwapType } from '../types';
import { originalInterfaceFeeBps } from './originalInterfaceFee';

export const CowCostsDetails = ({ state }: { state: SwapState }) => {
  const [costBreakdownExpanded, setCostBreakdownExpanded] = useState(false);

  if (!state.swapRate || !isCowProtocolRates(state.swapRate)) return null;

  // Prefer unified values exported on state; fall back to raw swapRate if missing
  const networkFeeFormatted = state.networkFeeAmountInSellFormatted || '0';

  const networkFeeUsd =
    Number(networkFeeFormatted) *
    (!state.isInvertedSwap ? state.swapRate.srcTokenPriceUsd : state.swapRate.destTokenPriceUsd);
  const networkFeeToken = !state.isInvertedSwap ? state.sourceToken : state.destinationToken;

  // If using flash-loan via CoW we need to account for the flash-loan fee
  const flashloanFeeFormatted = normalize(
    calculateFlashLoanAmounts(state).flashLoanFeeAmount.toString(),
    state.sellAmountToken?.decimals ?? 18
  );
  const flashLoanFeeTokenPriceUnitUsd = valueToBigNumber(state.sellAmountUSD ?? '0')
    .dividedBy(valueToBigNumber(state.sellAmountFormatted ?? '0'))
    .toNumber();
  const flashloanFeeUsd = Number(flashloanFeeFormatted) * flashLoanFeeTokenPriceUnitUsd;
  const flashloanFeeToken = state.sellAmountToken;
  const isFlashloanUsed = state.useFlashloan;

  if (!state.buyAmountToken || !state.sellAmountToken) return null;

  const originalFeeBps = originalInterfaceFeeBps({
    sameAssetGroup:
      getAssetGroup(state.sourceToken.symbol) === getAssetGroup(state.destinationToken.symbol),
    isDebtSwap: state.swapType === SwapType.DebtSwap,
  });
  const originalFeePercent = originalFeeBps / 100;

  const totalCostsInUsd = networkFeeUsd + (isFlashloanUsed ? flashloanFeeUsd ?? 0 : 0);

  return (
    <Accordion
      sx={{
        mb: 4,
        boxShadow: 'none',
        '&:before': { display: 'none' },
        '.MuiAccordionSummary-root': { minHeight: '24px', maxHeight: '24px', margin: 0 },
        backgroundColor: 'transparent',
        mt: '0',
      }}
      onChange={(_, expanded) => {
        setCostBreakdownExpanded(expanded);
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        sx={{
          margin: 0,
          padding: 0,
          minHeight: '24px',
          maxHeight: '24px',
          height: '24px',
          '&.Mui-expanded': {
            minHeight: '24px',
            maxHeight: '24px',
            height: '24px',
          },
          '.MuiAccordionSummary-content': {
            margin: 0,
            alignItems: !costBreakdownExpanded ? 'center' : undefined,
            display: !costBreakdownExpanded ? 'flex' : undefined,
          },
          '& .MuiAccordionSummary-content.Mui-expanded': {
            margin: 0,
          },
        }}
      >
        <Row
          caption={
            state.orderType === OrderType.LIMIT ? (
              <EstimatedCostsForLimitSwapTooltip />
            ) : (
              <Trans>Costs & Fees</Trans>
            )
          }
          captionVariant="description"
          align="flex-start"
          width="100%"
          minHeight="24px"
          maxHeight="24px"
          sx={{
            margin: 0,
            display: 'flex',
            alignItems: !costBreakdownExpanded ? 'center' : undefined, // center only if not expanded
          }}
        >
          {!costBreakdownExpanded && (
            <FormattedNumber
              sx={{ mt: 0.5 }}
              compact={false}
              symbol="usd"
              symbolsVariant="caption"
              roundDown={false}
              variant="caption"
              visibleDecimals={2}
              value={totalCostsInUsd}
            />
          )}
        </Row>
      </AccordionSummary>
      <AccordionDetails sx={{ padding: 0 }}>
        <Row
          mx={2}
          mb={2}
          mt={2}
          caption={<NetworkCostTooltip />}
          captionVariant="caption"
          align="flex-start"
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
                symbol={networkFeeToken.symbol}
                logoURI={networkFeeToken.logoURI}
                height="16px"
                width="16px"
                sx={{ mr: 2, ml: 4, fontSize: '16px' }}
              />
              <FormattedNumber value={networkFeeFormatted} variant="secondary12" compact />
            </Box>
            <FormattedNumber
              value={networkFeeUsd}
              variant="helperText"
              compact
              symbol="USD"
              symbolsColor="text.secondary"
              color="text.secondary"
            />
          </Box>
        </Row>
        {!!(flashloanFeeFormatted && flashloanFeeToken && flashloanFeeUsd && isFlashloanUsed) && (
          <Row
            mx={2}
            mb={2}
            mt={2}
            caption={<ExecutionFeeTooltip />}
            captionVariant="caption"
            align="flex-start"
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
                <FormattedNumber value={flashloanFeeFormatted} variant="secondary12" compact />
              </Box>
              <FormattedNumber
                value={flashloanFeeUsd}
                variant="helperText"
                compact
                symbol="USD"
                symbolsColor="text.secondary"
                color="text.secondary"
              />
            </Box>
          </Row>
        )}
        <Row
          mx={2}
          mb={2}
          caption={<SwapFeeTooltip provider="cow" />}
          captionVariant="caption"
          align="flex-start"
        >
          <Typography variant="secondary12">
            <Trans>None</Trans>
          </Typography>
        </Row>
        {originalFeeBps > 0 && (
          <Typography
            component="div"
            variant="caption"
            color="text.secondary"
            sx={{ mx: 2, mb: 2 }}
          >
            <Trans>The original Aave interface charges {originalFeePercent}% on this swap.</Trans>{' '}
            <Link href="/help#fees" target="_blank" rel="noopener">
              {t`Why?`}
            </Link>
          </Typography>
        )}
      </AccordionDetails>
    </Accordion>
  );
};
