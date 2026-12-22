import { Trans } from '@lingui/macro';

import { TextWithTooltip } from '../TextWithTooltip';

export const SpkAirdropTooltip = () => {
  return (
    <TextWithTooltip
      wrapperProps={{ ml: 2 }}
      color="warning.main"
      iconSize={20}
      icon={<img src="/icons/other/spark.svg" alt="" width={25} height={25} />}
    >
      <Trans>SPK rewards</Trans>
    </TextWithTooltip>
  );
};
