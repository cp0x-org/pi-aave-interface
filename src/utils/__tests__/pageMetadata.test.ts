import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { pageMetadata, reserveMetadata } from '../pageMetadata';

const root = join(__dirname, '../../..');
const sections = readdirSync(join(root, 'pages'))
  .filter((file) => /^[a-z][\w-]*\.page\.tsx$/.test(file) && file !== 'reserve-overview.page.tsx')
  .map((file) => (file === 'index.page.tsx' ? '/' : '/' + file.split('.')[0]));

it('gives every standalone section unique metadata and lists its canonical once', () => {
  const pages = sections.map(pageMetadata);
  const urls = sections.map(
    (path) => new URL(path === '/' ? path : path + '/', 'https://aave.cp0x.com').href
  );
  expect(pages.map((page) => page.canonical)).toEqual(urls);
  for (const field of ['title', 'description'] as const) {
    const values = pages.map((page) => page[field].trim());
    expect(values).not.toContain('');
    expect(new Set(values).size).toBe(sections.length);
  }

  const xml = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  const locations = Array.from(doc.querySelectorAll('loc'), (node) => node.textContent);
  expect(locations.sort()).toEqual(urls.sort());
});

it.each(['/404', '/500', '/_error', '/governance/v3/proposal', '/reserve-overview'])(
  'does not canonicalize %s to the home page',
  (path) => expect(pageMetadata(path).canonical).toBeUndefined()
);

it('distinguishes reserves of the same asset in different markets', () => {
  const asset = '0x' + '1'.repeat(40);
  const path = '/reserve-overview/?underlyingAsset=' + asset + '&marketName=';
  const core = reserveMetadata('WETH', 'Core', path + 'proto_mainnet_v3');
  const prime = reserveMetadata('WETH', 'Prime', path + 'proto_lido_v3');
  expect(core.canonical).toBe('https://aave.cp0x.com' + path + 'proto_mainnet_v3');
  expect(prime.canonical).toBe('https://aave.cp0x.com' + path + 'proto_lido_v3');
  expect(core.title).not.toBe(prime.title);
  expect(core.description).not.toBe(prime.description);
});
