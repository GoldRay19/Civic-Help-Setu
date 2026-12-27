const board = 'https://www.indianspices.com/';
const checked = '2026-12-27';
const updated = '2026-12-27T05:47:00Z';
const source = (title, url, published = null, effective = null) => ({
  title,
  url,
  published,
  effective,
  checked,
  authority: 'Spices Board India',
  jurisdiction: 'India · Spices Board cardamom auctions',
});
export const sources = {
  large: source(
    'Large cardamom daily archive',
    board + 'indianspices/marketing/price/domestic/daily-price-large.html',
  ),
  small: source(
    'Small cardamom daily archive',
    'https://indianspices.com/marketing/price/domestic/daily-price-small.html?page=1',
  ),
  weekly: source(
    'Weekly centre report ending 5 December 2026',
    board + 'sites/default/files/05.12.2026%20SPICE%20MARKET.pdf#page=2',
  ),
  auction: source(
    'Electronic auction centres',
    'https://indianspices.com/marketing/e-auction',
  ),
  schedule: source(
    'Auction schedule through 17 December 2026',
    board +
      'indianspices/sites/default/files/CIRCULAR%20-%20E%20AUCTIONS.pdf#page=2',
    null,
    '2026-11-30',
  ),
  terms: source(
    'Auction licence notice · 2026–29 block, p. 14',
    board +
      'indianspices/sites/default/files/public%20notice%20dtd.%2023.10.26-%20NSWS%20-%20Auction%20license%20for%20BP%2026-29_compressed.pdf#page=14',
    '2026-10-23',
  ),
  extension: source(
    'Licence extension circular',
    board +
      'indianspices/sites/default/files/CIRCULAR%20dtd.%2023.10.26%20extension%20of%20validity%20-%20Auction%20license%20%281%29.pdf#page=1',
    '2026-10-23',
  ),
  rules: source(
    'Cardamom licensing rules · archived text',
    'https://indianspices.com/sites/default/files/Cardamom%28LicensingandMarketingRules1987.pdf#page=12',
  ),
};
const sikkim = {
  district: 'Gangtok, Sikkim',
  dataset: 'large',
  commodity: 'Large cardamom',
  contact: 'Board price enquiries · spicesboardpub@gmail.com',
  days: 'Regular trading days unverified. Reports dated 3 and 10 December 2026.',
  links: ['large'],
};
const markets = {
  gangtok: { ...sikkim, name: 'Gangtok' },
  singtam: { ...sikkim, name: 'Singtam' },
  puttady: {
    name: 'Puttady',
    district: 'Idukki, Kerala',
    dataset: 'small',
    commodity: 'Small cardamom',
    contact: 'Board auction centre · 04868-288371',
    days: 'Selected auction days included 1, 3 and 5 December 2026. Check the latest roster before travel.',
    links: ['small', 'weekly', 'auction', 'schedule'],
  },
};
const base = {
  unit: 'INR/kg',
  version: 1,
  status: 'published',
  updated,
  arrived: null,
  sold: null,
};
const rows = [];
for (const [date, market, big, small] of [
  ['2026-12-10', 'singtam', 1475, 1375],
  ['2026-12-10', 'gangtok', 1400, 1250],
  ['2026-12-03', 'singtam', 1450, 1400],
  ['2026-12-03', 'gangtok', 1425, 1250],
]) {
  for (const [grade, price] of [
    ['Badadana', big],
    ['Chotadana', small],
  ]) {
    rows.push({
      ...base,
      date,
      market,
      grade,
      price,
      source: 'large',
      basis: 'Auction reference',
    });
  }
}
rows.push({
  ...base,
  date: '2026-12-01',
  market: 'puttady',
  grade: null,
  price: 2878.51,
  arrived: 75190,
  sold: 69288.5,
  source: 'small',
  basis: 'Header Systems · sale average',
});
rows.push(
  {
    ...base,
    date: '2026-12-03',
    market: 'puttady',
    grade: null,
    price: 2737.56,
    arrived: 103900.5,
    sold: 93967.9,
    source: 'small',
    basis: 'KCPMC · sale average',
  },
  {
    ...base,
    date: '2026-12-05',
    market: 'puttady',
    grade: null,
    price: 2740.85,
    arrived: 71559.2,
    sold: 71038.7,
    source: 'small',
    basis: 'Speciality Indian Food Parks · sale average',
  },
);
export default { markets, rows, sources };
