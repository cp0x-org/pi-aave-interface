import { Trans } from '@lingui/macro';
import { CustomMarket } from 'src/ui-config/marketsConfig';

export const AssetsBeingOffboarded: { [market: string]: { [symbol: string]: boolean } } = {
  [CustomMarket.proto_mainnet]: {
    BUSD: true,
    TUSD: true,
  },
};

export const OffboardingWarning = () => {
  return (
    <Trans>
      This asset is planned to be offboarded due to an Aave Protocol Governance decision.
    </Trans>
  );
};
