import createEmotionServer from '@emotion/server/create-instance';
import Document, { Head, Html, Main, NextScript } from 'next/document';
import * as React from 'react';

import createEmotionCache from '../src/createEmotionCache';

export default class MyDocument extends Document {
  render() {
    return (
      <Html lang="en">
        <Head>
          <meta name="theme-color" content="#1B2030" />
          <link rel="icon" href="/favicon.ico" sizes="any" />
          <link rel="shortcut icon" href="/favicon.ico" />
          {/* <link rel="apple-touch-icon" sizes="16x16" href="/favicon.png" />
          <link rel="apple-touch-icon" sizes="32x32" href="/favicon32.png" />
          <link rel="shortcut icon" sizes="32x32" href="/favicon32.ico" />
          <link rel="apple-touch-icon" sizes="64x64" href="/favicon64.png" />
          <link rel="apple-touch-icon" sizes="180x180" href="/aave_icon180.png" /> */}

          <link rel="canonical" href="https://aave.cp0x.com/" />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="https://aave.cp0x.com/" />
          <script
            type="application/ld+json"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'WebApplication',
                name: 'Permissionless Aave Interface by cp0x',
                url: 'https://aave.cp0x.com/',
                description:
                  'Open-source, permissionless alternative frontend for the Aave protocol hosted by cp0x. Direct on-chain supply, borrow and position management with no geo-restrictions and no tracking.',
                applicationCategory: 'FinanceApplication',
                operatingSystem: 'Any',
                publisher: {
                  '@type': 'Organization',
                  name: 'cp0x',
                  url: 'https://cp0x.com',
                },
                sameAs: [
                  'https://github.com/cp0x-org/pi-aave-interface',
                  'https://pi.cp0x.com/',
                ],
              }),
            }}
          />
          <link rel="manifest" href="/manifest.json" />
          {
            // Inject MUI styles first to match with the prepend: true configuration.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (this.props as any).emotionStyleTags
          }
        </Head>
        <body>
          <Main />
          <noscript>
            <main style={{ maxWidth: 720, margin: '40px auto', padding: '0 16px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.5 }}>
              <h1>Permissionless Aave Interface by cp0x</h1>
              <p>
                Open-source, permissionless alternative frontend for the Aave protocol hosted at{' '}
                <a href="https://aave.cp0x.com/">aave.cp0x.com</a>. Supply, borrow, repay and manage Aave
                positions directly on-chain with no geo-restrictions, no KYC and no analytics tracking.
              </p>
              <p>
                Part of <a href="https://pi.cp0x.com/">Permissionless Interfaces by cp0x</a>. Source code on{' '}
                <a href="https://github.com/cp0x-org/pi-aave-interface">GitHub</a>.
              </p>
            </main>
          </noscript>
          <NextScript />
        </body>
      </Html>
    );
  }
}

// `getInitialProps` belongs to `_document` (instead of `_app`),
// it's compatible with static-site generation (SSG).
MyDocument.getInitialProps = async (ctx) => {
  // Resolution order
  //
  // On the server:
  // 1. app.getInitialProps
  // 2. page.getInitialProps
  // 3. document.getInitialProps
  // 4. app.render
  // 5. page.render
  // 6. document.render
  //
  // On the server with error:
  // 1. document.getInitialProps
  // 2. app.render
  // 3. page.render
  // 4. document.render
  //
  // On the client
  // 1. app.getInitialProps
  // 2. page.getInitialProps
  // 3. app.render
  // 4. page.render

  const originalRenderPage = ctx.renderPage;

  // You can consider sharing the same emotion cache between all the SSR requests to speed up performance.
  // However, be aware that it can have global side effects.
  const cache = createEmotionCache();
  const { extractCriticalToChunks } = createEmotionServer(cache);

  ctx.renderPage = () =>
    originalRenderPage({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      enhanceApp: (App: any) =>
        function EnhanceApp(props) {
          return <App emotionCache={cache} {...props} />;
        },
    });

  const initialProps = await Document.getInitialProps(ctx);
  // This is important. It prevents emotion to render invalid HTML.
  // See https://github.com/mui-org/material-ui/issues/26561#issuecomment-855286153
  const emotionStyles = extractCriticalToChunks(initialProps.html);
  const emotionStyleTags = emotionStyles.styles.map((style) => (
    <style
      data-emotion={`${style.key} ${style.ids.join(' ')}`}
      key={style.key}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: style.css }}
    />
  ));

  return {
    ...initialProps,
    emotionStyleTags,
  };
};
