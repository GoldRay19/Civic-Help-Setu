export const areas = { DL: 'Delhi · NCT of Delhi', MH: 'Mumbai · Maharashtra' };
export const topics = ['Records', 'Parameters', 'Advisories', 'Report', 'Follow-up'];
const djb = 'Delhi Jal Board',
  bmc = 'Brihanmumbai Municipal Corporation';
const sources = {},
  authorities = {};
export const records = Object.keys(areas).flatMap((area) => {
  const delhi = area === 'DL',
    local = delhi ? djb : bmc;
  const prefix = area.toLowerCase() + '-';
  const rows = [
    delhi
      ? [
          'records',
          'Records',
          local,
          'Daily Drinking Water Quality',
          'https://delhijalboard.delhi.gov.in/daily-drinking-water-quality',
          'DJB lists sample collection reports with separate posting dates.',
          'Open the report for your collection period and check the sampling point.',
          'report',
        ]
      : [
          'records',
          'Records',
          local,
          'Environment Status Report 2024–25 · page 37',
          'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Environment/Docs/Environment%20Status%20Report%20%202024-25%20%28English%29.pdf#page=37',
          'BMC describes distribution sampling and reports aggregate monitoring results.',
          'Historical city totals cannot establish a result for one tap. Ask the ward for the relevant point and date.',
          'report',
        ],
    [
      'parameters',
      'Parameters',
      'Jal Jeevan Mission · India',
      'Drinking Water Quality Monitoring and Surveillance Framework',
      'https://jaljeevanmission.gov.in/sites/default/files/guideline/WQMS-Framework.pdf#page=32',
      'The framework lists parameters and reporting units including pH and nitrate.',
      'Compare the same parameter, unit and sample type. Ask the laboratory about qualifiers.',
    ],
    [
      'advisories',
      'Advisories',
      'US CDC · general guidance',
      'Drinking Water Advisories: An Overview',
      'https://www.cdc.gov/water-emergency/about/drinking-water-advisories-an-overview.html/',
      'Boil water, do not drink and do not use are different instructions.',
      'General terminology only. Check your local public health authority for any active notice.',
    ],
    delhi
      ? [
          'report',
          'Report',
          local,
          'Contact Us · water problems',
          'https://delhijalboard.delhi.gov.in/jalboard/contact-us',
          'DJB lists 1916 for water complaints.',
          'Confirm DJB serves the location and request a complaint reference.',
          'status',
        ]
      : [
          'report',
          'Report',
          local,
          'General procedure for handling complaints',
          'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
          'BMC accepts civic complaints on 1916.',
          'Ask the ward to route the concern to the water supply team.',
          'status',
        ],
    delhi
      ? [
          'status',
          'Follow-up',
          local,
          'DJB Summer Action Plan 2026 · redressal',
          'https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/universal-tab/sap_2026.pdf#page=8',
          'DJB describes an SMS reference and routing to field staff.',
          'Keep the reference privately and ask for the latest test or corrective action.',
        ]
      : [
          'status',
          'Follow-up',
          local,
          'MyBMC · complaint status',
          'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
          'BMC describes lookup by reference or ward and complaint date.',
          'Check the response and request clarification if a later record differs.',
        ],
  ];
  return rows.map(([key, topic, authority, title, url, fact, tip, next]) => {
    const id = prefix + key;
    sources[id] = url;
    authorities[id] = authority;
    return {
      version: 1,
      id,
      area,
      topic,
      authority,
      title,
      url,
      fact,
      tip,
      ...(next ? { next: prefix + next } : {}),
      published: key === 'advisories' ? '2024-09-16' : null,
      checked: '2026-12-25',
      days: key === 'parameters' ? 90 : 30,
    };
  });
});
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
  Records: 'public test sampling locations laboratory drinking water quality results',
  Parameters: 'ph turbidity nitrate fluoride bacteria units',
  Advisories: 'advisory alert boil do not drink use warning',
  Report: 'complaint contamination taste odour dirty tap helpline',
  'Follow-up': 'tracking receipt status repeat correction',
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

          'drinking water quality',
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
