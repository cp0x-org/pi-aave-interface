import { Trans } from '@lingui/macro';

import { TextWithTooltip } from '../TextWithTooltip';

export const SuperFestTooltip = () => {
  return (
    <TextWithTooltip
      wrapperProps={{ ml: 2 }}
      color="warning.main"
      iconSize={20}
      icon={<img src="/icons/other/superfest.svg" alt="" width={25} height={25} />}
    >
      <Trans>Optimism SuperFest</Trans>
    </TextWithTooltip>
  );
};
