import { GitHub, Telegram } from '@mui/icons-material';
import { Box } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

const FOOTER_LINKS = [
  { label: 'Open source', href: 'https://github.com/cp0x-org/pi-aave-interface' },
  { label: 'pi.cp0x.com', href: 'https://pi.cp0x.com' },
];

const DONATION_ADDRESSES = [
  { label: 'ETH', address: '0x4c82cfF7398f3D43b36e41B10fF6F42b14DD9385' },
  { label: 'BTC', address: '3G38fhKSPVfEWQ3GdrfAYjz8VgPfd5LHBm' },
];

const SOCIAL_LINKS = [
  {
    label: 'Telegram',
    href: 'https://t.me/cp0xdotcom',
    icon: <Telegram />,
  },
  {
    label: 'X',
    href: 'https://x.com/cp0xdotcom',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M18.244 2.25H21.552L14.325 10.51L22.827 21.75H16.17L10.956 14.933L4.99 21.75H1.68L9.41 12.915L1.254 2.25H8.08L12.793 8.481L18.244 2.25ZM17.083 19.77H18.916L7.084 4.126H5.117L17.083 19.77Z"
        />
      </svg>
    ),
  },
  {
    label: 'GitHub',
    href: 'https://github.com/cp0x-org',
    icon: <GitHub />,
  },
];

const COPIED_MS = 1500;
const COPY_FAILED_MS = 4000;

const footerItemSx = {
  display: 'inline-flex',
  alignItems: 'baseline',
  gap: '8px',
  whiteSpace: { xs: 'normal', xsm: 'nowrap' },
};

interface DonationAddressProps {
  label: string;
  address: string;
}

function DonationAddress({ label, address }: DonationAddressProps) {
  const [feedback, setFeedback] = useState<{
    status: 'copied' | 'failed';
    expiresAt: number;
  } | null>(null);
  const copyAttempt = useRef(0);

  useEffect(() => {
    if (!feedback) return;

    const timeout = window.setTimeout(() => {
      setFeedback((current) => (current === feedback ? null : current));
    }, feedback.expiresAt - Date.now());

    return () => window.clearTimeout(timeout);
  }, [feedback]);

  const copyAddress = async (button: HTMLButtonElement) => {
    const attempt = ++copyAttempt.current;

    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(address);
    } catch {
      if (attempt !== copyAttempt.current || !button.isConnected) return;
      setFeedback({ status: 'failed', expiresAt: Date.now() + COPY_FAILED_MS });

      const selection = window.getSelection();
      if (!selection) return;

      const range = document.createRange();
      range.selectNodeContents(button);
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }

    if (attempt === copyAttempt.current && button.isConnected) {
      setFeedback({ status: 'copied', expiresAt: Date.now() + COPIED_MS });
    }
  };

  const failed = feedback?.status === 'failed';

  return (
    <Box component="span" sx={{ minWidth: 0, textAlign: 'center' }}>
      {label}{' '}
      <Box
        component="button"
        type="button"
        title={`Copy ${label} address`}
        onClick={(event) => copyAddress(event.currentTarget)}
        sx={{
          padding: 0,
          border: 'none',
          background: 'none',
          color: 'inherit',
          font: 'inherit',
          cursor: 'pointer',
          userSelect: 'all',
          maxWidth: '100%',
          whiteSpace: 'inherit',
          overflowWrap: 'anywhere',
          '&:hover': { color: 'text.primary' },
        }}
      >
        {address}
      </Box>
      <Box
        component="span"
        role="status"
        sx={
          failed
            ? { color: 'error.main', display: 'block', whiteSpace: 'normal' }
            : { color: 'success.main', '&:not(:empty)': { marginLeft: '4px' } }
        }
      >
        {failed ? 'Copy failed: select the address and copy it' : feedback && 'Copied'}
      </Box>
    </Box>
  );
}

export function AppFooter() {
  return (
    <Box
      component="footer"
      sx={{
        fontSize: '12px',
        color: 'text.secondary',
        padding: '24px min(24px, 3.75vw)',
        overflowX: 'auto',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4px 8px',
      }}
    >
      {FOOTER_LINKS.map(({ label, href }) => (
        <Box component="span" key={href} sx={footerItemSx}>
          <Box
            component="a"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ color: 'inherit', textDecoration: 'underline' }}
          >
            {label}
          </Box>
          <span aria-hidden="true">{' · '}</span>
        </Box>
      ))}
      {DONATION_ADDRESSES.map(({ label, address }) => (
        <Box component="span" key={label} sx={footerItemSx}>
          <DonationAddress label={label} address={address} />
          <span aria-hidden="true">{' · '}</span>
        </Box>
      ))}
      <Box
        component="span"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '4px 12px',
        }}
      >
        {SOCIAL_LINKS.map(({ label, href, icon }) => (
          <Box
            component="a"
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            sx={{ display: 'inline-flex', color: 'inherit', textDecoration: 'none' }}
          >
            {icon}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
