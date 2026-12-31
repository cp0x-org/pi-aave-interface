import Head from 'next/head';
import React from 'react';

type MetaProps = {
  title: string;
  description: string;
  canonical?: string;
  imageUrl?: string;
  timestamp?: string;
};

export function Meta({ title, description, canonical, imageUrl, timestamp }: MetaProps) {
  const formattedTitle = `${title} | cp0x`;
  return (
    <Head>
      <title>{formattedTitle}</title>
      <meta name="description" content={description} key="description" />
      {canonical && <link rel="canonical" href={canonical} key="canonical" />}
      {canonical && <meta property="og:url" content={canonical} key="ogurl" />}
      <meta property="og:title" content={formattedTitle} key="title" />
      <meta property="og:description" content={description} key="ogdescription" />
      {imageUrl && <meta property="og:image" content={imageUrl} key="ogimage" />}
      {imageUrl && <meta name="twitter:image" content={imageUrl} key="twitterimage" />}
      {imageUrl && <meta name="twitter:image:alt" content={`cp0x Aave`} key="twitteralt" />}
      <meta name="twitter:site" content="@AaveAave" key="twittersite" />
      <meta
        property="twitter:card"
        content={imageUrl ? 'summary_large_image' : 'summary'}
        key="twittercard"
      />
      <meta name="twitter:title" content={formattedTitle} key="twittertitle" />
      <meta name="twitter:description" content={description} key="twitterdescription" />
      {timestamp && <meta name="revised" content={timestamp} key="timestamp" />}
      <meta
        name="keywords"
        key="keywords"
        content="Decentralized Finance, DeFi, lending, borrowing, stablecoins, Ethereum, assets, erc-20, smart contracts, open finance, trustless"
      />
      <link rel="apple-touch-icon" href="/cp0x_180.png" key="touchicon" />
      <meta name="apple-mobile-web-app-title" content={`cp0x Aave`} />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    </Head>
  );
}
