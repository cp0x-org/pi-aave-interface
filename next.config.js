// eslint-disable-next-line @typescript-eslint/no-var-requires
const path = require('path');

// eslint-disable-next-line
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const pageExtensions = ['page.tsx', 'ts'];
if (process.env.NEXT_PUBLIC_ENABLE_STAKING === 'true') pageExtensions.push('staking.tsx');

/** @type {import('next').NextConfig} */
module.exports = withBundleAnalyzer({
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: [
        {
          loader: '@svgr/webpack',
          options: {
            svgoConfig: {
              plugins: ['prefixIds'],
            },
          },
        },
      ],
    });
    config.experiments = {
      topLevelAwait: true,
      layers: true, // added for next api routes rpc proxy
    };
    config.resolve.fallback = { fs: false, net: false, tls: false };
    // ConnectKit imports the Aave Account connector. The interface never enables it
    // (enableAaveAccount: false), so alias the package to a stub and keep it out of the bundle.
    config.resolve.alias = {
      ...config.resolve.alias,
      '@aave/account': path.resolve(__dirname, 'src/libs/aave-account-stub.ts'),
    };
    return config;
  },
  reactStrictMode: true,
  // assetPrefix: "./",
  // Next.js 15 static export: `next build` emits the `out/` directory.
  // Gated behind STATIC_EXPORT so the default build remains a regular build.
  ...(process.env.STATIC_EXPORT === 'true' ? { output: 'export' } : {}),
  trailingSlash: true,
  pageExtensions,
  // NOTE: Needed for SAFE testing locally
  // async headers() {
  //   return [
  //     {
  //       source: '/manifest.json',
  //       headers: [
  //         {
  //           key: 'Access-Control-Allow-Origin',
  //           value: '*',
  //         },
  //         {
  //           key: 'Access-Control-Allow-Methods',
  //           value: 'GET',
  //         },
  //         {
  //           key: 'Access-Control-Allow-Headers',
  //           value: 'X-Requested-With, content-type, Authorization',
  //         },
  //       ],
  //     },
  //   ];
  // },
});
