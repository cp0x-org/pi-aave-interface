import { Trans } from '@lingui/macro';
import { Typography } from '@mui/material';

import { Warning } from '../../primitives/Warning';

const WarningMessage = ({ market }: { market: string }) => {
  if (market) {
    return <Trans>Per the community, the {market} has been frozen.</Trans>;
  } else {
    return null;
  }
};

interface MarketWarningProps {
  marketName: string;
}

// NOTE: Deprecated for now as no frozen markets
export const MarketWarning = ({ marketName }: MarketWarningProps) => {
  return (
    <Warning severity="error">
      <Typography variant="caption">
        <WarningMessage market={marketName} />
      </Typography>
    </Warning>
  );
};
