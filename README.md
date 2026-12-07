# Permissionless Aave Interface by cp0x

An open-source, permissionless alternative frontend for the Aave protocol hosted live at [aave.cp0x.com](https://aave.cp0x.com/). It connects directly to Aave smart contracts for supplying, borrowing, repaying and managing positions with no geo-restrictions, no IP screening and no analytics tracking.

## Application Links
- Website: [pi.cp0x.com](https://pi.cp0x.com/)
- Interface: [aave.cp0x.com](https://aave.cp0x.com)
- Twitter: [@cp0xdotcom](https://x.com/cp0xdotcom)
- Telegram: [@cp0xdotcom](https://t.me/cp0xdotcom)

# Aave protocol interface:

Enabling users to:

- Manage and monitor their positions on the Aave Protocol, and the overall status of it
- Manage and monitor their positions on the Aave Safety module
- Participate in the Aave Governance

## How to use

Requires [Node](https://nodejs.org) (see `.nvmrc`) and [pnpm](https://pnpm.io/) **v10+**. The repo pins `pnpm@10.18.0` via the `packageManager` field, so running `corepack enable` will select the correct version automatically.

Install it and run:

```sh
cp .env.example .env.local
pnpm install
pnpm dev
```

## Contribution

For instructions on local development, deployment, configurations & feature proposals, see [Contributing](./CONTRIBUTING.md)

### Testnet Networks Access
The interface now includes a feature toggle for testnet networks. Users can enable test networks by:
1. Opening the Settings menu
2. Toggling the "Testnet mode" switch
3. Once enabled, testnet networks (like Sepolia, Mumbai, etc.) will become available in the network selection menu

## Credits

To all the Ethereum community
