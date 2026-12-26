export const areas = { IN: 'India', DL: 'Delhi', MH: 'Maharashtra' };
const hosts = {
  IN: ['eshram.gov.in', 'nalsa.gov.in'],
  DL: ['labour.delhi.gov.in', 'apps.labour.gov.in'],
  MH: ['labour.maharashtra.gov.in'],
};
export const topics = ['Registration', 'Welfare', 'Legal aid', 'Wages'];
const ministry = 'Ministry of Labour and Employment';
export const records = [
  [
    'in-eshram',
    'IN',
    'Registration',
    'e-Shram',
    ministry,
    'https://eshram.gov.in/',
    'Select a language and look for worker registration. Check the current requirements on the portal.',
  ],
  [
    'in-schemes',
    'IN',
    'Welfare',
    'Social Security Welfare Schemes',
    ministry,
    'https://eshram.gov.in/social-security-welfare-schemes',
    'Compare the listed schemes and check each scheme’s own conditions before applying.',
  ],
  [
    'in-legal',
    'IN',
    'Legal aid',
    'Legal Aid',
    'National Legal Services Authority (NALSA)',
    'https://nalsa.gov.in/legal-aid/',
    'Use Apply for Legal Aid or ask the District Legal Services Authority at district court about confidential advice for unpaid wages.',
  ],
  [
    'dl-wages',
    'DL',
    'Wages',
    'Whom to Contact at District Offices',
    'Delhi Labour Department',
    'https://labour.delhi.gov.in/labour/whom-contact-district-offices',
    'Find the district where you worked. Ask the district labour office which channel handles unpaid wages, deductions or delayed wages for domestic work.',
  ],
  [
    'dl-wages-portal',
    'DL',
    'Wages',
    'SAMADHAN States',
    ministry,
    'https://apps.labour.gov.in/state-samadhan/',
    'The portal lists Delhi and wage claims. Check with the district labour office whether your work and issue are covered before entering personal details.',
  ],
  [
    'mh-wages',
    'MH',
    'Wages',
    'Contact Us',
    'Commissioner of Labour, Maharashtra',
    'https://labour.maharashtra.gov.in/en/contact-us-1',
    'Ask the Commissioner’s office in Mumbai for the labour office serving your work district and the appropriate unpaid wage complaint process.',
  ],
  [
    'dl-minimum-wage-order',
    'DL',
    'Wages',
    'Minimum wage order (general scheduled-employment notice)',
    'Labour Commissioner, Government of NCT of Delhi',
    'https://labour.delhi.gov.in/labour/current-minimum-wage-rate',
    'The department lists an order published 15 April 2025 and effective 1 April 2025 for scheduled employments. This listing does not confirm that a category covers domestic work. Do not use a rate without checking the occupation, area, effective period and current order with the department.',
    {
      occupationScope: 'Scheduled employments; domestic-work coverage is not confirmed by this listing.',
      noticeDate: '2025-04-15',
      effectiveFrom: '2025-04-01',
      effectiveUntil: null,
      applicability: 'unconfirmed',
      documentUrl: 'https://labour.delhi.gov.in/sites/default/files/Labour/generic_multiple_files/da15april2025.pdf',
    },
    '2026-12-25',
  ],
  [
    'mh-domestic-worker-wage-history',
    'MH',
    'Wages',
    'Domestic-worker minimum-wage notice dated 30 December 2011 (historical reference)',
    'Labour Department, Government of Maharashtra',
    'https://labour.maharashtra.gov.in/en/publication/gr?page=15',
    'The department index lists a 30 December 2011 domestic-worker minimum-wage notice. Its present rate, effective period and later amendments are not confirmed here. Treat this as a historical reference and ask the department for the current applicable notification.',
    {
      occupationScope: 'Domestic workers (as titled in the department index).',
      noticeDate: '2011-12-30',
      effectiveFrom: null,
      effectiveUntil: null,
      applicability: 'historical_reference',
      documentUrl: null,
    },
    '2026-12-25',
  ],
  [
    'mh-domestic-worker-board',
    'MH',
    'Welfare',
    'Domestic Workers Welfare Board information',
    'Development Commissioner of Unorganized Labour, Maharashtra Labour Department',
    'https://labour.maharashtra.gov.in/en/node/1195',
    'The department page describes the state-level Domestic Workers Welfare Board. Board registration and scheme information are separate from minimum-wage coverage; this page does not establish an individual worker’s eligibility or current benefit.',
    null,
    '2026-12-25',
  ],
].map(([id, area, topic, title, authority, url, tip, wageDetails = null, sourceCheckedDate = null]) => ({
  id,
  area,
  topic,
  title,
  authority,
  url,
  tip,
  version: 1,
  published: wageDetails?.noticeDate || null,
  checked: sourceCheckedDate || '2026-12-24',
  days: topic === 'Wages' ? 30 : 90,
  wageDetails,
}));

export const today = () => new Date().toISOString().slice(0, 10);
export const validDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
export function indexRecords(rows) {
  const map = new Map();
  for (const row of rows) {
    if (
      !row ||
      row.version !== 1 ||
      ![row.id, row.authority, row.title, row.tip, row.url].every(
        (x) => typeof x === 'string' && x.trim(),
      ) ||
      !/^([a-z]{2})-[a-z-]+$/.test(row.id) ||
      !Object.hasOwn(areas, row.area) ||
      !row.id.startsWith(row.area.toLowerCase() + '-') ||
      !topics.includes(row.topic) ||
      !Number.isInteger(row.days) ||
      row.days < 1 ||
      !validDate(row.checked) ||
      (row.published !== null && (!validDate(row.published) || row.published > row.checked))
    )
      throw Error('Incomplete source');
    if (
      row.wageDetails &&
      (row.topic !== 'Wages' ||
        !['unconfirmed', 'historical_reference'].includes(row.wageDetails.applicability) ||
        !row.wageDetails.occupationScope?.trim() ||
        !validDate(row.wageDetails.noticeDate) ||
        (row.wageDetails.effectiveFrom !== null && !validDate(row.wageDetails.effectiveFrom)) ||
        (row.wageDetails.effectiveUntil !== null && !validDate(row.wageDetails.effectiveUntil)) ||
        (row.wageDetails.documentUrl &&
          new URL(row.wageDetails.documentUrl).host !== hosts[row.area][0]))
    )
      throw Error('Invalid wage notice metadata');
    const url = new URL(row.url);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !hosts[row.area].includes(url.host)
    )
      throw Error('Invalid destination');
    const prior = map.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) throw Error('Conflicting source');
    map.set(row.id, row);
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
const aliases = {
  Wages:
    'I have not been paid my salary missing pay late payment money withheld grievance wage complaint',
  Welfare: 'financial help benefits support social security schemes',
  Registration: 'sign up register e shram card unorganised work',
  'Legal aid': 'lawyer help advice free legal assistance',
};
export function search(rows, area, topic, phrase) {
  const words = phrase.toLowerCase().trim().split(/\s+/);
  return rows.filter(
    (r) =>
      (r.area === 'IN' || r.area === area) &&
      (!topic || r.topic === topic) &&
      words.every((w) =>
        [
          r.id,
          r.topic,
          r.title,
          r.authority,
          r.tip,
          aliases[r.topic],
          areas[r.area],
          r.area,
          'domestic worker',
        ]
          .join(' ')
          .toLowerCase()
          .includes(w),
      ),
  );
}
export function status(row, decision, day = today()) {
  if (decision === 'retired') return 'Retired';
  if (!validDate(row.checked) || !validDate(day) || row.checked > day) return 'Unverified date';
  if (Date.parse(day) - Date.parse(row.checked) >= row.days * 86400000)
    return 'Stale · confirm with authority';
  return (
    {
      approved: 'Source checked',
      pending: 'Disputed · review pending',
      revise: 'Correction required',
      retired: 'Retired',
      rejected: 'Dispute rejected · check original',
    }[decision] || 'Review unavailable · unverified'
  );
}
export function citation(r, state) {
  const fields = [
    r.id,
    r.title,
    r.authority,
    areas[r.area],
    r.url,
    'Published ' + (r.published || 'date unavailable'),
    'Checked ' + r.checked,
    state,
  ];
  if (r.wageDetails) {
    fields.push(
      'Occupation scope ' + r.wageDetails.occupationScope,
      'Effective from ' + (r.wageDetails.effectiveFrom || 'not stated'),
      'Applicability ' + r.wageDetails.applicability.replace('_', ' '),
    );
  }
  return fields.join(' · ');
}
export const reasons = [
  'Broken link',
  'Conflicting information',
  'Wrong jurisdiction',
  'Outdated guidance',
];
export const actions = {
  approve: 'approved',
  reject: 'rejected',
  revise: 'revise',
  retire: 'retired',
};
