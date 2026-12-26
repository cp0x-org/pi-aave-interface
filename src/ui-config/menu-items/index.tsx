import { CreditCardIcon, InformationCircleIcon, LinkIcon } from '@heroicons/react/outline';
import { t } from '@lingui/macro';
import { Telegram } from '@mui/icons-material';
import { ReactNode } from 'react';
import { ROUTES } from 'src/components/primitives/Link';

import { MarketDataType } from '../marketsConfig';

interface Navigation {
  link: string;
  title: string;
  isVisible?: (data: MarketDataType) => boolean | undefined;
  dataCy?: string;
}

export const navigation: Navigation[] = [
  {
    link: ROUTES.dashboard,
    title: t`Dashboard`,
    dataCy: 'menuDashboard',
  },
  {
    link: ROUTES.markets,
    title: t`Markets`,
    dataCy: 'menuMarkets',
  },
];

interface MoreMenuItem extends Navigation {
  icon: ReactNode;
  makeLink?: (walletAddress?: string) => string;
}

const moreMenuItems: MoreMenuItem[] = [
  {
    link: '/help/#about',
    get title() {
      return t`About this interface`;
    },
    icon: <InformationCircleIcon />,
  },
  {
    link: 'https://pi.cp0x.com/',
    title: 'About cp0x',
    icon: <LinkIcon />,
  },
  {
    link: 'https://t.me/cp0xdotcom',
    title: 'Telegram',
    icon: <Telegram />,
  },
];

const fiatEnabled = process.env.NEXT_PUBLIC_FIAT_ON_RAMP;
if (fiatEnabled === 'true') {
  moreMenuItems.push({
    link: 'https://global.transak.com',
    makeLink: (walletAddress) =>
      `${process.env.NEXT_PUBLIC_TRANSAK_APP_URL}/?apiKey=${process.env.NEXT_PUBLIC_TRANSAK_API_KEY}` +
      (walletAddress ? `&walletAddress=${walletAddress}&disableWalletAddressForm=true` : ''),
    title: t`Buy Crypto With Fiat`,
    icon: <CreditCardIcon />,
  });
}
export const moreNavigation: MoreMenuItem[] = [...moreMenuItems];

// prettier-ignore
export const moreItemHref = (item: MoreMenuItem, walletAddress: string, readOnlyMode: boolean) =>
  item.makeLink ? item.makeLink(walletAddress && !readOnlyMode ? walletAddress : undefined) : item.link;
