export const areas = { HP: 'Himachal Pradesh', UP: 'Uttar Pradesh' };
export const topics = ['School', 'Report', 'Follow-up'];
const central = 'Ministry of Education · India';
const hp = 'Department of School Education · Himachal Pradesh';
const up = 'Government of Uttar Pradesh';
const framework =
  'https://pmposhan.education.gov.in/Files/Guidelines/2023/Guidelines%20on%20PM%20POSHAN%20SCHEME.pdf#page=116';
const portal = 'https://jansunwai.up.nic.in/';
const definitions = [
  [
    'hp-report',
    'Report',
    hp,
    'PM POSHAN · grievance registration',
    'https://mdmhp.nic.in/Grievance/Register',
    'The state provides a grievance form for meals served.',
    'Use the official site for any required verification. Keep your reference private.',
    'hp-status',
  ],
  [
    'hp-status',
    'Follow-up',
    hp,
    'PM POSHAN · grievance updates',
    'https://mdmhp.nic.in/Grievanc/Index/TR',
    'The state describes SMS notification when action is taken.',
    'Check for an update before submitting another report.',
  ],
  [
    'up-report',
    'Report',
    up,
    'Jansunwai Samadhan · complaint registration',
    portal,
    'Jansunwai accepts public grievances for state departments.',
    'This is a general portal. Confirm the education department and district before filing.',
    'up-status',
  ],
  [
    'up-status',
    'Follow-up',
    up,
    'Jansunwai Samadhan · status and feedback',
    portal,
    'The portal offers status checks, reminders and feedback.',
    'Keep the acknowledgement private and compare the response with the original concern.',
  ],
  ...['hp', 'up'].map((prefix) => [
    prefix + '-school',
    'School',
    central,
    'PM POSHAN scheme guidelines · monitoring',
    framework,
    'The national framework describes programme monitoring. School management committees have a meal oversight role.',
    'Check the applicable dated school menu. Ask the head teacher or committee about substitutions and the local block or district meal contact.',
    prefix + '-report',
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
  published: topic === 'School' ? '2022-12-21' : null,
  checked: '2026-12-25',
  days: topic === 'School' ? 90 : 30,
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
  School:
    'menu hygiene oversight school management committee food availability quality missing meal delivery',
  Report: 'grievance complaint register escalation issue district school education',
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

          'school midday meal mid day pm poshan',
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
        row.area === 'HP' || row.topic === 'School'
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
