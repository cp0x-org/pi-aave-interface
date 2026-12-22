import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { TopInfoPanel } from 'src/components/TopInfoPanel/TopInfoPanel';

// PageTitle sets the title beside a full-width row that shrinks it; nowrap keeps the three words on one line.
export const AbptTopPanel = () => (
  <TopInfoPanel
    pageTitle={
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
        <Trans>Get ABPT V2</Trans>
      </Box>
    }
  />
);
