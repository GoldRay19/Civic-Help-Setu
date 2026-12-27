import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';

// Portal descriptions are navigation aids, not determinations of jurisdiction.
export const MUTATION_SOURCES = Object.freeze({
  directory: {
    authority: 'Department of Land Resources, Government of India',
    title: 'Digital India Land Records Modernisation Programme overview',
    url: 'https://www.dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa',
    published: null, verified: '2026-07-30',
  },
  title: {
    authority: 'Supreme Court of India',
    title: 'Judgment dated 19 December 2024',
    url: 'https://api.sci.gov.in/supremecourt/2006/12193/12193_2006_9_1506_58088_Judgement_19-Dec-2024.pdf',
    published: '2024-12-19', verified: '2026-07-30',
  },
  upLaw: {
    authority: 'Government of Uttar Pradesh / India Code',
    title: 'Uttar Pradesh Revenue Code, 2006, sections 33–35',
    url: 'https://indiacode.gov.in/server/api/core/bitstreams/f50138e5-b801-4ade-b326-73043132a9e5/content',
    published: '2012-12-12', verified: '2026-07-30',
  },
  upPortal: {
    authority: 'Board of Revenue, Uttar Pradesh',
    title: 'Revenue court online application manuals',
    url: 'https://vaad.up.gov.in/pdf/online_mutation_manual.pdf',
    published: null, verified: '2026-07-30',
  },
  upCourt: {
    authority: 'Revenue Department, Uttar Pradesh',
    title: 'Revenue Court Computerized Management System',
    url: 'https://vaad.up.gov.in/en-in/about_board_eng.aspx',
    published: null, verified: '2026-07-30',
  },
  mhLaw: {
    authority: 'Government of Maharashtra / India Code',
    title: 'Maharashtra Land Revenue Code, 1966, sections 149–150',
    url: 'https://indiacode.gov.in/server/api/core/bitstreams/8af409bb-c7d9-4027-a999-d2c849d73d77/content',
    published: null, verified: '2026-07-30',
  },
  mhPortal: {
    authority: 'Land Records Department, Maharashtra',
    title: 'Mahabhulekh land records and correction information',
    url: 'https://bhulekh.mahabhumi.gov.in/',
    published: null, verified: '2026-07-30',
  },
  mhServices: {
    authority: 'Government of Maharashtra',
    title: 'Mahabhumi land-record services portal',
    url: 'https://mahabhumi.gov.in/Mahabhumilink/',
    published: null, verified: '2026-07-30',
  },
});

export const MUTATION_REGIONS = Object.freeze({
  'Uttar Pradesh': {
    terminology: 'Naamantaran / dakhil-kharij; Khatauni',
    office: 'The Revenue Code describes the Revenue Inspector for succession reports and the Tahsildar for transfer reports and mutation inquiries. Confirm the relevant tehsil and case jurisdiction.',
    sources: ['upLaw', 'upPortal', 'upCourt'],
    review: 'For an order under section 35(1), section 35(2) describes an appeal to the Sub-Divisional Officer. Confirm that the order and route apply before acting.',
  },
  Maharashtra: {
    terminology: 'Ferfar; 7/12 and 8A records',
    office: 'The Land Revenue Code describes the Talathi mutation register and revenue or survey officer handling of disputed entries. Confirm the local office.',
    sources: ['mhLaw', 'mhPortal', 'mhServices'],
  },
});

export const CASE_TYPES = Object.freeze({
  inheritance: { label: 'Inheritance', items: ['Death record, if relevant', 'Available family or succession evidence', 'Existing revenue extract'] },
  sale: { label: 'Sale', items: ['Registered sale deed copy, if available', 'Existing revenue extract', 'Registration acknowledgement, if available'] },
  gift: { label: 'Gift', items: ['Registered gift deed copy, if available', 'Existing revenue extract', 'Registration acknowledgement, if available'] },
  partition: { label: 'Partition', items: ['Current joint record', 'Partition deed or order, if applicable', 'Separate parcel map, if available'] },
  court: { label: 'Court-directed change', items: ['Court order and parcel schedule', 'Confirm which directions are in force with the issuing court', 'Existing revenue extract'] },
  clerical: { label: 'Clerical correction', items: ['Current record showing the entry', 'Earlier record or source document showing the difference', 'Any previous correction acknowledgement'] },
  map: { label: 'Map or boundary correction' },
  title: { label: 'Title or ownership dispute' },
  copy: { label: 'Certified copy request' },
});

export const EVENT_TYPES = Object.freeze({
  receipt: 'Application receipt', notice: 'Notice', objection: 'Objection',
  hearing: 'Hearing', order: 'Order', extract: 'Updated extract compared',
});

export function buildPreparation(state, type) {
  if (!INDIAN_STATES_AND_UTS.includes(state) || !Object.hasOwn(CASE_TYPES, type)) {
    return { status: 'incomplete', items: [], sources: ['title'] };
  }
  const region = MUTATION_REGIONS[state];
  const sources = ['title', ...(region?.sources || ['directory'])];
  if (type === 'title') return { status: 'referral', region, sources, items: [], route: 'A title dispute needs independent legal advice or the competent court. A mutation entry cannot decide ownership.' };
  if (type === 'map') return { status: 'referral', region, sources, items: [], route: 'Ask the local land records or survey office which map-correction process applies. Boundary disputes may need legal advice.' };
  if (type === 'copy') return { status: 'referral', region, sources, items: [], route: 'Ask the record-holding office for its certified-copy process. A copy request does not change the record.' };
  return {
    status: region ? 'scoped' : 'unverified', region, sources,
    route: region?.office || 'Local routing is not verified for this state or territory. Confirm the office and procedure with the state revenue department.',
    review: type !== 'clerical' ? region?.review : undefined,
    items: [...CASE_TYPES[type].items,
      'Compare name spellings across records', 'Check survey and subdivision numbers',
      'Compare boundaries against the parcel map', 'Compare area and units before comparing totals'],

  };
}

export function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function sourceFreshness(source, today = new Date().toISOString().slice(0, 10)) {
  if (!validDay(source?.verified) || !validDay(today)) return 'unknown';
  const age = (Date.parse(today) - Date.parse(source.verified)) / 86400000;
  if (age < 0) return 'unknown';
  return age > 90 ? 'stale' : 'current';
}

export function addPreparationEvent(events, type, date) {
  if (!Object.hasOwn(EVENT_TYPES, type) || !validDay(date)) return { error: 'Choose an event and a valid date.' };
  if (events.length >= 100) return { error: 'This worksheet can hold up to 100 events.' };
  if (events.some((event) => event.type === type && event.date === date)) return { error: 'This event and date are already listed.' };
  return { events: [...events, { type, date }].sort((a, b) => a.date.localeCompare(b.date)) };
}

export function cleanPreparation(value) {
  if (!value || typeof value !== 'object') return null;
  const state = INDIAN_STATES_AND_UTS.includes(value.state) ? value.state : '';
  const type = Object.hasOwn(CASE_TYPES, value.type) ? value.type : '';
  const plan = buildPreparation(state, type);
  const checked = Array.isArray(value.checked) ? [...new Set(value.checked.filter((i) => Number.isInteger(i) && i >= 0 && i < plan.items.length))] : [];
  let events = [];
  for (const event of Array.isArray(value.events) ? value.events.slice(0, 100) : []) {
    const result = addPreparationEvent(events, event?.type, event?.date);
    if (result.events) events = result.events;
  }
  return { state, type, checked, events };
}

export function preparationText(workspace, records = []) {
  const clean = cleanPreparation(workspace);
  if (!clean) return '';
  const plan = buildPreparation(clean.state, clean.type);
  return [
    'Land record preparation summary', `State: ${clean.state || 'Not selected'}`,
    `Request: ${CASE_TYPES[clean.type]?.label || 'Not selected'}`,
    'Mutation is not proof of title. This worksheet does not determine ownership or submit a request.',
    records.length && plan.status === 'unverified' ? 'Check the local scope in the references below.' : plan.route || 'Select a state and request type.',
    ...(plan.region ? [`Local terminology: ${plan.region.terminology}`] : []),
    ...(plan.review ? [`Review route: ${plan.review} Source: ${MUTATION_SOURCES.upLaw.url}`] : []),
    'If a record is missing, ask the office for a certified copy. Compare both versions before requesting correction.',
    'Preparation checklist (suggestions, not mandatory requirements)',
    ...plan.items.map((item, i) => `${clean.checked.includes(i) ? '[x]' : '[ ]'} ${item}`),
    'Keep this summary private. Remove personal details before sharing.',
    ...records.map(r => [r.title, r.citation, r.url, r.guidance].join(' | ')),
    'User-entered events', ...clean.events.map((event) => `${event.date} — ${EVENT_TYPES[event.type]}`),
    'Official sources', ...plan.sources.map((id) => {
      const source = MUTATION_SOURCES[id];
      return `${source.title} | ${source.authority} | checked ${source.verified} (${sourceFreshness(source)}) | ${source.url}`;
    }),
  ].join('\n');
}

const dependencyHosts = {
  Assam: ['basundhara.assam.gov.in', 'dlrs.assam.gov.in'],
  Delhi: ['dmsouth.delhi.gov.in'],
};

export function dependencyRecords(rows, state, type, today) {
  if (!Array.isArray(rows)) throw Error('Missing dependency index');
  const versions = new Map();
  for (const row of rows) {
    const url = new URL(row.url);
    const prior = versions.get(row.id);
    if (!row.id?.trim() || !row.title?.trim() || !row.authority?.trim() || !row.overview?.trim()
      || url.protocol !== 'https:' || url.username || url.password
      || !dependencyHosts[row.jurisdiction]?.includes(url.host)
      || !validDay(row.verified) || ![row.published, row.effective].every(d => d === null || validDay(d))
      || row.version !== (prior?.version ?? 0) + 1
      || (prior && (prior.jurisdiction !== row.jurisdiction || prior.verified > row.verified))
      || !['reviewed', 'corrected', 'conflicting', 'superseded', 'unavailable'].includes(row.status)
      || row.published > row.verified || (row.notice !== undefined && typeof row.notice !== 'string')
      || !row.cases || Array.isArray(row.cases) || typeof row.cases !== 'object'
      || !Object.entries(row.cases).every(([key, text]) => Object.hasOwn(CASE_TYPES, key) && text.trim())
    ) throw Error('Invalid dependency record');
    versions.set(row.id, row);
  }
  return rows.filter(r => r.jurisdiction === state).map(r => {
    const status = versions.get(r.id) === r ? r.status : 'superseded';
    const freshness = sourceFreshness(r, today);
    const usable = ['reviewed', 'corrected'].includes(status) && freshness === 'current'
      && (!r.effective || r.effective <= (today ?? new Date().toISOString().slice(0, 10)));
    const guidance = usable ? [r.overview, r.cases[type],
      r.cases[type] && r.notice].filter(Boolean).join(' ') : 'Needs editorial review. Verify directly with the issuing office.';
    const citation = [r.jurisdiction, r.authority, 'v' + r.version, status, freshness,
      'published ' + (r.published || 'unknown'), 'effective ' + (r.effective || 'unknown'),
      'reviewed ' + r.verified].join(' · ');
    return { ...r, usable, guidance, citation };
  });
}
