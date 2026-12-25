export const areas = { DL: 'Delhi · NCT of Delhi', MH: 'Mumbai · Maharashtra' };
export const topics = ['Report', 'Pollution', 'Follow-up'];
const djb =
  'https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/universal-tab/sap_2026.pdf';
const bmc = 'Brihanmumbai Municipal Corporation';
const sources = {
  'dl-report': djb + '#page=7',
  'dl-status': djb + '#page=8',
  'dl-pollution': 'https://pgms.delhi.gov.in/',
  'mh-report':
    'https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=307',
  'mh-intake':
    'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
  'mh-status':
    'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
  'mh-pollution': 'https://mpcb.gov.in/en/faq',
};
const authorities = {
  'dl-report': 'Delhi Jal Board',
  'dl-status': 'Delhi Jal Board',
  'dl-pollution': 'Government of NCT of Delhi',
  'mh-report': bmc,
  'mh-intake': bmc,
  'mh-status': bmc,
  'mh-pollution': 'Maharashtra Pollution Control Board',
};
export const records = [
  [
    'dl-report',
    'Report',
    'DJB Summer Action Plan 2026 · complaint registration',
    'Delhi Jal Board accepts sewer complaints on 1800117118.',
    'Report the public sewer overflow to DJB. Give precise details only to the authority.',
    'dl-status',
  ],
  [
    'dl-status',
    'Follow-up',
    'DJB Summer Action Plan 2026 · redressal',
    'DJB describes a complaint reference sent by SMS and routing to field staff.',
    'Keep the reference privately and ask DJB to review a recurrence.',
  ],
  [
    'dl-pollution',
    'Pollution',
    'Public Grievance Redress and Monitoring System',
    'Delhi lists PGMS for departmental service grievances.',
    'Specific discharge intake and portal availability are unverified. Confirm the responsible pollution office before sharing evidence.',
  ],
  [
    'mh-report',
    'Report',
    'Sankalan FAQ · ward maintenance, question 8',
    'BMC assigns road drainage and sewer overflow complaints to the ward Assistant Engineer (Maintenance).',
    'Ask the ward to inspect the affected stretch. Keep any acknowledgement privately.',
    'mh-status',
  ],
  [
    'mh-intake',
    'Report',
    'BMC civic complaint registration',
    'BMC lists 1916 for civic complaints.',
    'Ask for the maintenance team serving the affected ward. Keep the receipt privately.',
    'mh-status',
  ],
  [
    'mh-status',
    'Follow-up',
    'MyBMC · Check status of complaint',
    'BMC describes lookup by complaint reference or ward and complaint date.',
    'Compare the update with a later observation. Request reinspection if overflow continues.',
  ],
  [
    'mh-pollution',
    'Pollution',
    'MPCB · environmental complaints FAQ',
    'MPCB lists regional and head offices for concerns about polluting units.',
    'For suspected industrial discharge ask the regional office to investigate. Report only what you saw.',
  ],
].map(([id, topic, title, fact, tip, next]) => ({
  version: 1,
  id,
  area: id.slice(0, 2).toUpperCase(),
  topic,
  title,
  fact,
  tip,
  ...(next ? { next } : {}),
  url: sources[id],
  authority: authorities[id],
  published: null,
  checked: '2026-12-25',
  days: topic === 'Pollution' ? 45 : 30,
}));
export const precautions = {
  title: 'Safety Guidelines: Floodwater',
  authority: 'US CDC',
  jurisdiction: 'US · general guidance',
  url: 'https://www.cdc.gov/floods/safety/floodwater-after-a-disaster-or-emergency-safety.html',
  published: '2024-05-15',
  checked: '2026-12-25',
  days: 90,
};
export function safetyCitation() {
  const p = precautions;
  return [
    p.title,
    p.authority,
    p.jurisdiction,
    p.url,
    'Published ' + p.published,
    'Checked ' + p.checked,
    status(p, 'approved'),
  ].join(' · ');
}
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
  Report: 'sanitation blocked pipe sewer backup sewage road overflow manhole',
  Pollution: 'pollution discharge industrial wastewater untreated outfall effluent',
  'Follow-up': 'status repeat reopening closure tracking receipt',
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

          'wastewater sewer municipal',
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
  if (row.id === 'dl-pollution' && decision === 'approved') return 'Specific intake unverified';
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
