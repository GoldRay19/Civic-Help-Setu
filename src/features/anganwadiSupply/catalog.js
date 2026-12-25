export const areas = { HP: 'Himachal Pradesh', UP: 'Uttar Pradesh' };
export const topics = ['Services', 'Report', 'Follow-up'];
const hp = 'Department of Digital Technologies and Governance · Himachal Pradesh';
const up = 'Government of Uttar Pradesh';
const helpline = 'https://dit.hp.gov.in/cm-helpline/';
const portal = 'https://jansunwai.up.nic.in/';
const definitions = [
  [
    'hp-report',
    'Report',
    hp,
    'Mukhyamantri Seva Sankalp Helpline',
    helpline,
    'The state lists 1100 for public grievances.',
    'Ask for routing to the district office handling the centre or health service.',
    'hp-status',
  ],
  [
    'hp-status',
    'Follow-up',
    hp,
    'Seva Sankalp call centre',
    helpline,
    'The call centre handles citizen and department calls.',
    'Keep your reference privately and ask 1100 about progress.',
  ],
  [
    'up-report',
    'Report',
    up,
    'Jansunwai Samadhan',
    portal,
    'Jansunwai offers grievance registration for state matters.',
    'Check exclusions and confirm the department before registering externally.',
    'up-status',
  ],
  [
    'up-status',
    'Follow-up',
    up,
    'Jansunwai tracking and reminders',
    portal,
    'The portal lists status tracking and reminders.',
    'Use your acknowledgement only on the official portal.',
  ],
  ...['hp', 'up'].map((code) => [
    code + '-services',
    'Services',
    'Ministry of Women and Child Development · India',
    'Mission Saksham Anganwadi and Poshan 2.0 guidelines',
    'https://spniwcd.wcd.gov.in/uploads/pdf/Mission%20Saksham%20Anganwadi%20and%20Poshan%202.0%20scheme%20guidelines.pdf#page=18',
    'The 2021–26 framework describes supplementary nutrition, preschool education, nutrition and health education, immunisation, health checks and referrals. Health services involve the public health system. Current local arrangements need confirmation.',
    'Confirm ration or cooked meal days with the centre. Ask the local health team about clinical sessions.',
    code + '-report',
  ]),
];
const sources = Object.fromEntries(definitions.map(([id, , , , url]) => [id, url]));
const authorities = Object.fromEntries(definitions.map(([id, , authority]) => [id, authority]));
export const records = definitions.map(([id, topic, authority, title, url, fact, tip, next]) => ({
  id,
  area: id.slice(0, 2).toUpperCase(),
  version: 1,
  topic,
  authority,
  title,
  url,
  fact,
  tip,
  ...(next ? { next } : {}),
  published: null,
  checked: '2026-12-25',
  days: topic === 'Services' ? 90 : 30,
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
      typeof row.area !== 'string' ||
      row.authority !== authorities[row.id] ||
      ![row.id, row.authority, row.title, row.fact, row.tip, row.url].every(
        (x) => typeof x === 'string' && x.trim(),
      ) ||
      !/^([a-z]{2})-[a-z-]+$/.test(row.id) ||
      typeof row.area !== 'string' ||
      !Object.hasOwn(areas, row.area) ||
      !row.id.startsWith(row.area.toLowerCase() + '-') ||
      !topics.includes(row.topic) ||
      !Number.isInteger(row.days) ||
      row.days < 1 ||
      !validDate(row.checked) ||
      (row.published !== null && (!validDate(row.published) || row.published > row.checked))
    )
      throw Error('Incomplete source');
    const url = new URL(row.url);
    if (url.protocol !== 'https:' || url.username || url.password || row.url !== sources[row.id])
      throw Error('Invalid destination');
    const prior = map.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) throw Error('Conflicting source');
    map.set(row.id, row);
  }
  for (const row of map.values()) {
    if (
      row.next !== undefined &&
      (row.next === row.id ||
        map.get(row.next)?.area !== row.area ||
        map.get(row.next)?.topic !== (row.topic === 'Report' ? 'Follow-up' : 'Report'))
    )
      throw Error('Invalid hand-off');
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
const aliases = {
  Services: 'ration nutrition supply missing delivery counselling preschool health check',
  Report: 'grievance complaint register escalation issue district state',
  'Follow-up': 'acknowledgement tracking receipt reminder status response',
};
export function search(rows, area, topic, phrase) {
  const words = phrase.toLowerCase().trim().split(/\s+/);
  return rows.filter(
    (r) =>
      (!area || r.area === area) &&
      (!topic || r.topic === topic) &&
      words.every((w) =>
        [
          r.id,
          r.topic,
          r.title,
          r.authority,
          r.tip,
          r.fact,
          r.url,
          aliases[r.topic],
          areas[r.area],
          r.area,

          'anganwadi awc poshan icds',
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
    return ['pending', 'revise'].includes(decision)
      ? 'Stale · disputed · confirm with authority'
      : 'Stale · confirm with authority';
  return (
    {
      approved:
        row.area === 'HP' || row.topic === 'Services'
          ? 'Official listing checked · live access unconfirmed'
          : 'Source checked',
      pending: 'Disputed · review pending',
      revise: 'Correction required',
      retired: 'Retired',
      rejected: 'Dispute rejected · check original',
    }[decision] || 'Review unavailable · unverified'
  );
}
export function citation(r, state) {
  return [
    r.id,
    r.title,
    r.authority,
    areas[r.area],

    r.url,
    'Published ' + (r.published || 'date unavailable'),
    'Checked ' + r.checked,
    state,
  ].join(' · ');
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
