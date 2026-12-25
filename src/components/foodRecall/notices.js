export const fields = ['brand', 'product', 'batch', 'lot', 'manufacture', 'expiry', 'best before'];
const authority = 'UK Food Standards Agency';
const base = 'https://alerts.food.gov.uk/news-alerts/alert/';

// Append full revisions with the same ID. Never overwrite the earlier notice.
export const notices = [
  {
    id: 'FSA-AA-15-2026', authority, url: base + 'FSA-AA-15-2026',
    date: '2026-02-25', checked: '2026-12-24', region: 'England',
    status: 'published', reason: 'Undeclared milk',
    label: { brand: 'Malabar Choice', product: 'Spicy Kerala Mixture', batch: 'ARC 109', 'best before': '2026-12' },
    size: '275 g',
    advice: 'People with an allergy or intolerance to milk or its constituents should avoid eating this product and take it back to the store for a refund.',
  },
  {
    id: 'FSA-AA-06-2026', authority, url: base + 'FSA-AA-06-2026',
    date: '2026-01-19', checked: '2026-12-24', region: 'England, Northern Ireland and Wales',
    status: 'published', reason: 'Undeclared almond, cashew and pistachio',
    label: { brand: 'Praveen Kumar', product: 'Vegetable Korma', batch: '49081225', expiry: '2026-09-08' },
    size: '350 g',
    advice: 'If allergic to any of the listed nuts, avoid eating the product and check the linked return instructions.',
  },
];

export function histories(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.id)) groups.set(row.id, []);
    groups.get(row.id).push(row);
  }
  return [...groups.values()].map(group => group.sort((a, b) => b.date.localeCompare(a.date)));
}

function clean(key, value) {
  const text = value.normalize('NFKC').trim().toLowerCase();
  if (['batch', 'lot'].includes(key)) return text.replace(/\s+/g, '');
  if (['product', 'brand'].includes(key)) return text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return text.replaceAll('/', '-');
}

// A single insertion, deletion or substitution is a review hint for names only.
function near(a, b) {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length < b.length) return near(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(a.length === b.length ? i + 1 : i);
}

export function compare(input, notice) {
  const checks = fields.map(key => {
    const a = clean(key, input[key] || '');
    const b = clean(key, notice.label[key] || '');
    if (!b) return 'Not listed';
    if (!a) return 'Not entered';
    if (a === b) return 'Same';
    if (['product', 'brand'].includes(key) && near(a, b)) return 'One character different';
    return 'Different';
  });
  let result = 'Insufficient information';
  if (!['published', 'amended'].includes(notice.status)) result = 'Archived • excluded from comparison';
  else if (checks.includes('Different')) result = 'Conflicting fields • verify manually';
  else if (checks.some(check => check === 'Same' || check.startsWith('One'))) result = 'Possible overlap • verify manually';
  return { checks, result };
}
