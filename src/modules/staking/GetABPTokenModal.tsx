import { Trans } from '@lingui/macro';
import { Box, Button, Typography } from '@mui/material';
import { BasicModal } from 'src/components/primitives/BasicModal';
import { Link, ROUTES } from 'src/components/primitives/Link';
import { TokenIcon } from 'src/components/primitives/TokenIcon';

type GetABPTokenModalProps = {
  open: boolean;
  close: () => void;
};

export const GetABPTokenModal = ({ open, close }: GetABPTokenModalProps) => {
  return (
    <>
      <BasicModal open={open} setOpen={close}>
        <Typography variant="h2">
          <Trans>Get ABP v2 Token</Trans>
        </Typography>
        <Typography sx={{ my: 6 }}>
          <Trans>
            The Aave Balancer Pool Token (ABPT) is a liquidity pool token. You can receive ABPT by
            depositing a combination of AAVE + wstETH in the Balancer liquidity pool. You can then
            stake your BPT in the Safety Module to secure the protocol and earn Safety Incentives.
          </Trans>
        </Typography>
        <Button
          component={Link}
          variant="outlined"
          size="large"
          fullWidth
          sx={{ px: 4 }}
          href={ROUTES.getAbpt}
          onClick={close}
        >
          <Box sx={{ display: 'flex', flexGrow: 1 }}>
            <TokenIcon symbol="BAL" sx={{ mr: 2 }} />
            <Trans>Get ABPT V2</Trans>
          </Box>
        </Button>
      </BasicModal>
    </>
  );
};
