import { Trans } from '@lingui/macro';

import { Link } from '../primitives/Link';
import { TextWithTooltip } from '../TextWithTooltip';

export const SwapFeeTooltip = ({ provider }: { provider: 'cow' | 'paraswap' }) => {
  return (
    <TextWithTooltip variant="caption" text={<Trans>Interface fee</Trans>}>
      {provider === 'cow' ? (
        <Trans>
          This interface adds no fee to CoW swaps.{' '}
          <Link href="/help#fees" target="_blank" rel="noopener">
            Learn more.
          </Link>
        </Trans>
      ) : (
        <Trans>
          This interface adds a 0.01% fee to ParaSwap swaps, and with it ParaSwap&apos;s contract
          gives you all positive slippage.{' '}
          <Link href="/help#fees" target="_blank" rel="noopener">
            Learn more.
          </Link>
        </Trans>
      )}
    </TextWithTooltip>
  );
};
