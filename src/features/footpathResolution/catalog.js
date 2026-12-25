export const areas = { TN: 'Chennai · Tamil Nadu', MH: 'Mumbai · Maharashtra' };
const hosts = {
  TN: ['erp.chennaicorporation.gov.in'],
  MH: ['portal.mcgm.gov.in'],
};
const authorities = { TN: 'Greater Chennai Corporation', MH: 'Brihanmumbai Municipal Corporation' };
export const topics = ['Report', 'Follow-up'];
export const records = [
  [
    'tn-report',
    'TN',
    'Report',
    'Register Complaint',
    'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
    'The city grievance form provides a complaint number on submission.',
    'Describe the blocked link and its impact on step-free passage as an observation. Give the precise location only to the city. Keep the number outside this tool.',
    'tn-status',
  ],
  [
    'tn-status',
    'TN',
    'Follow-up',
    'Public Grievance Redressal System',
    'https://erp.chennaicorporation.gov.in/pgr/',
    'GCC provides online complaint status and phone registration and follow-up on 1913.',
    'Use your complaint number with GCC. If the issue returns, ask how to link the new observation to the previous request.',
  ],
  [
    'mh-report',
    'MH',
    'Report',
    'General procedure for handling complaints · page 3',
    'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
    'BMC accepts civic complaints through 1916 and its municipal portal for routing to the responsible agency.',
    'Request a ward inspection and an accessible temporary passage. Describe the obstruction without identifying people.',
    'mh-status',
  ],
  [
    'mh-status',
    'MH',
    'Follow-up',
    'MyBMC · Check status of complaint',
    'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
    'BMC describes checking a complaint by reference or by ward and complaint date.',
    'Compare the city response with your latest observation. Ask the ward for a fresh inspection if the path remains blocked.',
  ],
].map(([id, area, topic, title, url, fact, tip, next]) => ({
  id,
  area,
  topic,
  title,
  url,
  fact,
  tip,
  ...(next ? { next } : {}),
  authority: authorities[area],
  version: 1,
  published: null,
  checked: '2026-12-25',
  days: topic === 'Report' ? 30 : 45,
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
      row.authority !== authorities[row.area] ||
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
  Report:
    'encroachment blocked pavement broken link missing ramp obstruction complaint access wheelchair',
  'Follow-up': 'status tracking unresolved closed repeat reopen repair',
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

          'footpath pedestrian walking sidewalk route municipal',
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
      approved: 'Source checked',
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
