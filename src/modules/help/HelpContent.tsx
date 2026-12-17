import { Trans } from '@lingui/macro';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useEffect } from 'react';
import { Link } from 'src/components/primitives/Link';

const sectionSx = {
  p: { xs: 4, md: 6 },
  mb: 4,
  scrollMarginTop: { xs: '88px', md: '104px' },
};

export const HelpContent = () => {
  useEffect(() => {
    const scrollToHash = () => {
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (!id) {
        return;
      }
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView();
      }
    };

    scrollToHash();
    window.addEventListener('hashchange', scrollToHash);
    return () => window.removeEventListener('hashchange', scrollToHash);
  }, []);

  return (
    <Box sx={{ pb: 12 }}>
      <Paper id="about" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>About this interface</Trans>
        </Typography>
        <Typography variant="description" component="p" sx={{ mb: 3 }}>
          <Trans>
            cp0x Aave is an independent interface to the Aave protocol, built by cp0x as a public
            good. Not affiliated with Aave Labs.
          </Trans>
        </Typography>
        <Box component="ul" sx={{ pl: 5, m: 0, mb: 3 }}>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>It works with Aave’s own smart contracts; this interface is ours.</Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              Fees: none on supply, borrow, repay, withdraw, staking and CoW swaps. ParaSwap swaps
              carry a 0.01% fee to cp0x, which makes ParaSwap&apos;s contract give you all positive
              slippage. The original Aave interface adds 0.15% or 0.25% to CoW swaps and on ParaSwap
              routes takes the positive slippage, up to 1% of the quote.{' '}
              <Link href="#fees" underline="always">
                Fees and positive slippage
              </Link>
            </Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              No restrictions: the interface does not block countries or screen addresses.
            </Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>No tracking.</Trans>
          </Typography>
          <Typography component="li" variant="description">
            <Trans>Open source:</Trans>{' '}
            <Link
              href="https://github.com/cp0x-org/pi-aave-interface"
              target="_blank"
              rel="noopener"
              underline="always"
            >
              <Trans>github.com/cp0x-org/pi-aave-interface</Trans>
            </Link>
          </Typography>
        </Box>
        <Typography variant="description" component="p">
          <Trans>
            We build it to support cypherpunk values: more people should have access to free, open
            finance, and nobody should restrict how they use it.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="caps" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Supply and borrow caps</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            Supply caps limit the amount of an asset that can be supplied, to reduce protocol
            exposure to the asset and help manage risks involved. Borrow caps limit the amount of an
            asset that can be borrowed, to minimize liquidity pool insolvency. When a cap is at 100%
            for an asset, further supply or borrowing of that asset is unavailable.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="debt-ceiling" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Debt ceiling</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            Debt ceiling limits the amount possible to borrow against this asset by protocol users.
            Debt ceiling is specific to assets in isolation mode and is denoted in USD.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="isolation-mode" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Isolation mode</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            In isolation mode, you cannot supply other assets as collateral. A global debt ceiling
            limits the borrowing power of the isolated asset. To exit isolation mode, disable the
            isolated asset as collateral before borrowing another asset.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="e-mode" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>E-Mode</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            E-Mode increases your LTV for a selected category of assets. Enabling E-Mode allows you
            to maximize your borrowing power, however, borrowing is restricted to assets within the
            selected category. You can enter E-Mode from your dashboard.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="liquidation" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Liquidation risk</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            Your health factor measures how well your deposited collateral covers your borrowed
            assets. If your loan-to-value ratio goes above the liquidation threshold, your health
            factor falls below 1 and your collateral may be liquidated. You can reduce the risk of
            liquidation by supplying more collateral or repaying part of your debt.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="cooldown" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Staking cooldown</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            The cooldown period is the time required prior to unstaking your tokens. It starts when
            you request to unstake, and you can only withdraw your assets after the cooldown period
            and within the unstake window.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="fees" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Fees and positive slippage</Trans>
        </Typography>
        <Typography variant="subheader1" component="h3" sx={{ mb: 2 }}>
          <Trans>What you pay on this interface</Trans>
        </Typography>
        <Box component="ul" sx={{ pl: 5, m: 0, mb: 3 }}>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              Supply, borrow, repay, withdraw and staking: no interface fee, only network gas.
            </Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>Swaps through CoW Protocol: no interface fee.</Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              Swaps through ParaSwap: a 0.01% fee (85% of it to cp0x, 15% to ParaSwap). With it,
              ParaSwap&apos;s contract gives you all of the positive slippage.
            </Trans>
          </Typography>
          <Typography component="li" variant="description">
            <Trans>
              Swaps that use a flash loan also pay Aave&apos;s flash-loan premium. Aave&apos;s
              contracts set it, this interface does not.
            </Trans>
          </Typography>
        </Box>
        <Typography variant="subheader1" component="h3" sx={{ mb: 2 }}>
          <Trans>What positive slippage is</Trans>
        </Typography>
        <Typography variant="description" component="p" sx={{ mb: 3 }}>
          <Trans>
            A swap is quoted before it runs. When it fills better than the quote, the difference is
            positive slippage. On ParaSwap routes, ParaSwap&apos;s swap contract (Augustus v6.2)
            decides who receives it, from these options:
          </Trans>
        </Typography>
        <TableContainer sx={{ mb: 3 }}>
          <Table size="small" sx={{ minWidth: 520 }}>
            <TableHead>
              <TableRow>
                <TableCell>
                  <Trans>Setting</Trans>
                </TableCell>
                <TableCell>
                  <Trans>Positive slippage</Trans>
                </TableCell>
                <TableCell>
                  <Trans>Interface fee</Trans>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell component="th" scope="row">
                  <Trans>No partner, no fee</Trans>
                </TableCell>
                <TableCell>
                  <Trans>100% to ParaSwap</Trans>
                </TableCell>
                <TableCell>
                  <Trans>none</Trans>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th" scope="row">
                  <Trans>Partner takes surplus (the original Aave interface)</Trans>
                </TableCell>
                <TableCell>
                  <Trans>50% to ParaSwap, 50% to the interface</Trans>
                </TableCell>
                <TableCell>
                  <Trans>none</Trans>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th" scope="row">
                  <Trans>Surplus to user</Trans>
                </TableCell>
                <TableCell>
                  <Trans>50% to ParaSwap, 50% to you</Trans>
                </TableCell>
                <TableCell>
                  <Trans>none</Trans>
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell component="th" scope="row">
                  <Trans>Fixed fee (this interface, the minimum 0.01%)</Trans>
                </TableCell>
                <TableCell>
                  <Trans>100% to you</Trans>
                </TableCell>
                <TableCell>
                  <Trans>0.01%: 85% to cp0x, 15% to ParaSwap</Trans>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="description" component="p" sx={{ mb: 3 }}>
          <Trans>
            With ParaSwap&apos;s default settings, positive slippage is taken only up to 1% of the
            quote; anything above that stays with you.
          </Trans>
        </Typography>
        <Typography variant="description" component="p" sx={{ mb: 3 }}>
          <Trans>
            No option gives you all of the positive slippage without a fee: ParaSwap&apos;s half is
            fixed in its contract. We chose the fixed fee because it leaves you more whenever
            positive slippage is above 0.02% of the swap; below that, you get at most 0.01% less
            than with the 50% option.
          </Trans>
        </Typography>
        <Typography variant="subheader1" component="h3" sx={{ mb: 2 }}>
          <Trans>Compared with the original Aave interface</Trans>
        </Typography>
        <Box component="ul" sx={{ pl: 5, m: 0, mb: 3 }}>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              CoW swaps: the original adds 0.15% between assets of one group (for example,
              stablecoin to stablecoin) and 0.25% across groups; debt swaps carry none.
            </Trans>
          </Typography>
          <Typography component="li" variant="description">
            <Trans>
              ParaSwap swaps: the original sends half of the positive slippage, up to 1% of the
              quote, to Aave&apos;s treasury and ParaSwap keeps the other half; you keep only what
              is above that.
            </Trans>
          </Typography>
        </Box>
        <Typography variant="subheader1" component="h3" sx={{ mb: 2 }}>
          <Trans>Where the fee goes</Trans>
        </Typography>
        <Typography variant="description" component="p" sx={{ overflowWrap: 'anywhere' }}>
          <Trans>
            The cp0x treasury, 0x4c82cfF7398f3D43b36e41B10fF6F42b14DD9385, the same address shown
            for donations at the bottom of every page. Details and contract references:{' '}
            <Link
              href="https://github.com/cp0x-org/pi-aave-interface/blob/main/docs/fees.md"
              target="_blank"
              rel="noopener"
              underline="always"
            >
              docs/fees.md
            </Link>{' '}
            in github.com/cp0x-org/pi-aave-interface.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="differences" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Why some parts of the original are missing</Trans>
        </Typography>
        <Typography variant="description" component="p" sx={{ mb: 3 }}>
          <Trans>
            This interface works with Aave&apos;s smart contracts and does not send you to
            Aave&apos;s own sites or services. So:
          </Trans>
        </Typography>
        <Box component="ul" sx={{ pl: 5, m: 0 }}>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              Sections that only work through Aave&apos;s servers are not here: Governance, sGHO
              savings, Merit reward rates, rate history and transaction history.
            </Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>
              Buttons that move you to other Aave products or versions are not here: Migrate to V3,
              Aave V4, Aave Pro, the V2 markets and Aptos.
            </Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>Testnet mode and its faucet are not here.</Trans>
          </Typography>
          <Typography component="li" variant="description" sx={{ mb: 2 }}>
            <Trans>Help links lead to this page instead of Aave&apos;s documentation.</Trans>
          </Typography>
          <Typography component="li" variant="description">
            <Trans>Market lists currently load from Aave&apos;s public API.</Trans>
          </Typography>
        </Box>
      </Paper>

      <Paper id="umbrella" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Umbrella staking</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            Umbrella is the upgraded version of the Safety Module. Stake your Aave aTokens or
            underlying assets to earn rewards. In case of a shortfall event, your stake may be
            slashed to cover the deficit.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="gho" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>GHO borrow rate</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            The GHO borrow rate is determined by Aave Governance. This rate may be changed over time
            depending on the need for the GHO supply to contract or expand.
          </Trans>
        </Typography>
      </Paper>

      <Paper id="ampl" component="section" sx={sectionSx}>
        <Typography variant="h3" component="h2" sx={{ mb: 3 }}>
          <Trans>Ampleforth (AMPL)</Trans>
        </Typography>
        <Typography variant="description" component="p">
          <Trans>
            Ampleforth (AMPL) is a rebasing asset. Your AMPL balance is adjusted automatically, so
            the number of tokens you hold changes over time.
          </Trans>
        </Typography>
      </Paper>
    </Box>
  );
};
