import { INDIAN_STATE_UT_OPTIONS } from '../../data/crematoriumEnvironmentalComplianceData.js';

export const STATES = INDIAN_STATE_UT_OPTIONS;
export const BARRIERS = ['Entrance or route', 'Lift or stairs', 'Toilet or washroom', 'Signage or information', 'Service counter', 'Other access barrier'];
export const DOCUMENTS = ['Public building information', 'Accessibility audit or inspection notice', 'Remediation commitment or work notice', 'Acknowledgement or response', 'Follow-up evidence index'];
export const STAGES = ['Prepared', 'Enquiry sent (user reported)', 'Acknowledgement received (user reported)', 'Remediation in progress (user reported)', 'Closure reported (user reported)'];
export const RECORD_TYPES = ['Resident observation', 'Community observation', 'Public record reference'];
export const SOURCE_TYPES = ['Public notice', 'Audit or inspection', 'Remediation update', 'Reporting route', 'Escalation route'];
export const SOURCE_STATUSES = ['Available when checked', 'Unavailable when checked', 'Conflicting information'];
export const AUTHORITY_LEVELS = ['Building operator', 'Municipal or local authority', 'District authority', 'State or UT authority', 'Central authority', 'Not yet confirmed'];
export const SCHEMA_VERSION = 1;
export const NATIONAL_REFERENCE = {
  title: 'Harmonised Guidelines and Space Standard for Universal Accessibility in India-2021',
  authority: 'Department of Empowerment of Persons with Disabilities',
  url: 'https://depwd.gov.in/en/document/harmonised-guidelines-and-space-standard-for-universal-accessibility-in-india-2021/',
  jurisdiction: 'India · reference only',
  publication: '',
  effective: '',
  checked: '2026-12-26',
};
// Discovery links only. The building operator remains responsible for confirming the route.
export const JURISDICTION_REFERENCES = {
  Maharashtra: [
    { title: 'Commissionerate for Persons with Disabilities', authority: 'Department of Empowerment of Persons with Disabilities, Maharashtra',
      url: 'https://depwd.maharashtra.gov.in/en/organization/commissionerate-for-persons-with-disabilities-maharashtra-state-pune/',
      jurisdiction: 'Maharashtra', publication: '', effective: '', checked: '2026-12-26', purpose: 'Authority information' },
    { title: 'Aaple Sarkar Grievance Redressal Portal', authority: 'Chief Minister’s Office, Government of Maharashtra',
      url: 'https://grievances.maharashtra.gov.in/en/', jurisdiction: 'Maharashtra', publication: '', effective: '',
      checked: '2026-12-26', purpose: 'General grievance channel · confirm category and jurisdiction' },
  ],
};

const sensitive = /(?:\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b|\b[6-9]\d{9}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:password|otp|aadhaar|aadhar|bank account|passport)\s*[:=]\s*\S+)/i;
const clean = (value) => typeof value === 'string' ? value.trim() : '';
export const safeText = (value, max = 240) => {
  const text = clean(value);
  return text.length <= max && !sensitive.test(text);
};
export const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function officialUrl(value) {
  try {
    const url = new URL(value);
    return safeText(value, 500) && url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
      && /(?:^|\.)(?:gov|nic)\.in$/i.test(url.hostname);
  } catch { return false; }
}
export function sourceAge(source, today) {
  if (!source || !officialUrl(source.url)) return 'Unavailable or unverified';
  if (source.status === 'Unavailable when checked') return 'Unavailable · recheck source';
  if (source.status === 'Conflicting information') return 'Conflicting · confirm with authority';
  if (!isDate(source.checked) || !isDate(today) || source.checked > today) return 'Verification date needs review';
  return (Date.parse(today) - Date.parse(source.checked)) / 86400000 > 90 ? 'Stale · recheck source' : 'Date recorded · verify independently';
}
export function createWorkspace(state, district, building) {
  if (!STATES.includes(state) || !clean(district) || !clean(building) || !safeText(district, 80) || !safeText(building, 100)) {
    return { error: 'Choose a state and enter a district and public building label without personal details.' };
  }
  return { data: { schemaVersion: SCHEMA_VERSION, state, district: clean(district), building: clean(building), sources: [], observations: [], commitments: [], history: [], checks: [] } };
}
export function validateSource(input, today) {
  if (!clean(input.title) || !clean(input.authority) || !safeText(input.title, 120) || !safeText(input.authority, 100)
    || !SOURCE_TYPES.includes(input.type) || !SOURCE_STATUSES.includes(input.status) || !AUTHORITY_LEVELS.includes(input.level) || !officialUrl(input.url)) return 'Enter a title, authority, authority level, source type, status and a public gov.in or nic.in HTTPS link without query parameters.';
  if (!isDate(input.checked) || input.checked > today || (input.publication && (!isDate(input.publication) || input.publication > today))
    || (input.effective && !isDate(input.effective))) {
    return 'Check source dates. The checked date is required and publication and checked dates cannot be in the future.';
  }
  return '';
}
export function addSource(data, input, today) {
  if (data.sources.length >= 200) return { error: 'The source limit has been reached.' };
  const error = validateSource(input, today);
  if (error) return { error };
  if (data.sources.some((s) => s.url === clean(input.url) && s.checked === input.checked && s.type === input.type)) return { error: 'This source and check date are already recorded.' };
  const source = { title: clean(input.title), authority: clean(input.authority), url: clean(input.url), type: input.type, level: input.level, status: input.status,
    publication: input.publication || '', effective: input.effective || '', checked: input.checked, id: 'source-' + (data.sources.length + 1) };
  return { data: { ...data, sources: [...data.sources, source] } };
}
export function addObservation(data, input, today) {
  if (data.observations.length >= 200) return { error: 'The observation limit has been reached.' };
  if (!RECORD_TYPES.includes(input.type) || !BARRIERS.includes(input.barrier) || !isDate(input.date) || input.date > today
    || !clean(input.note) || !safeText(input.note, 400)) return { error: 'Choose a category and past observation date. Describe the barrier without personal or medical details.' };
  if (input.sourceId && !data.sources.some((s) => s.id === input.sourceId)) return { error: 'The referenced source is missing.' };
  if (input.type === 'Public record reference' && !input.sourceId) return { error: 'A public record reference needs a source.' };
  const observation = { type: input.type, barrier: input.barrier, date: input.date, note: clean(input.note),
    sourceId: input.sourceId || '', id: 'observation-' + (data.observations.length + 1) };
  return { data: { ...data, observations: [...data.observations, observation] } };
}
export function addCommitment(data, input) {
  if (data.commitments.length >= 200) return { error: 'The commitment limit has been reached.' };
  if (!['User proposed', 'Published commitment'].includes(input.reported) || !clean(input.action) || !clean(input.owner) || !safeText(input.action, 240) || !safeText(input.owner, 100)
    || (input.target && !isDate(input.target)) || (input.sourceId && !data.sources.some((s) => s.id === input.sourceId))
    || (input.dependsOn && !data.commitments.some((c) => c.id === input.dependsOn))) {
    return { error: 'Enter a non-sensitive action and responsible office role. Check the source, date and dependency.' };
  }
  if (input.reported === 'Published commitment' && !input.sourceId) return { error: 'A published commitment needs a public source reference.' };
  const commitment = { action: clean(input.action), owner: clean(input.owner), reported: input.reported,
    target: input.target || '', sourceId: input.sourceId || '', dependsOn: input.dependsOn || '',
    id: 'commitment-' + (data.commitments.length + 1), stage: 0 };
  return { data: { ...data, commitments: [...data.commitments, commitment] } };
}
export function advanceCommitment(data, id, date, note, requestedStage) {
  const item = data.commitments.find((c) => c.id === id);
  if (!item || item.stage >= STAGES.length - 1 || !isDate(date) || !clean(note) || !safeText(note, 240)) return { error: 'Check the commitment, date and non-sensitive update.' };
  const stage = requestedStage === undefined ? item.stage + 1 : requestedStage;
  if (!Number.isInteger(stage) || stage <= item.stage || stage >= STAGES.length) return { error: 'Choose a later reported status.' };
  if (item.dependsOn && data.commitments.find((c) => c.id === item.dependsOn)?.stage !== STAGES.length - 1) {
    return { error: 'Record closure of the earlier dependency first.' };
  }
  const previous = data.history.filter((h) => h.commitmentId === id).at(-1);
  if (previous && date < previous.date) return { error: 'The update date cannot precede the previous update.' };
  return { data: { ...data, commitments: data.commitments.map((c) => c.id === id ? { ...c, stage } : c),
    history: [...data.history, { commitmentId: id, stage, date, note: clean(note) }] } };
}
export function exportSummary(data) {
  return [
    'Public building accessibility preparation summary',
    'User-organised information. No official audit, filing or compliance determination.',
    'Location: ' + [data.building, data.district, data.state].join(', '),
    '', 'Official discovery references (confirm applicability)',
    ...(JURISDICTION_REFERENCES[data.state] || []).map((s) => `- ${s.title} | ${s.authority} | ${s.jurisdiction} | ${s.url} | published: ${s.publication || 'unknown'} | effective: ${s.effective || 'unknown'} | checked: ${s.checked}`),
    '', 'Public source references (entered by user)',
    ...data.sources.map((s) => `- ${s.title} | ${s.authority} | ${s.level} | ${s.url} | user status: ${s.status} | publication: ${s.publication || 'unknown'} | effective: ${s.effective || 'unknown'} | checked: ${s.checked}`),
    '', 'Observations',
    ...data.observations.map((o) => `- ${o.date} | ${o.type} | ${o.barrier} | ${o.note} | source: ${o.sourceId || 'none'}`),
    '', 'Commitments and status',
    ...data.commitments.map((c) => `- ${c.action} | office role: ${c.owner} | ${c.reported} | target: ${c.target || 'unknown'} | ${STAGES[c.stage]} | source: ${c.sourceId || 'none'} | dependency: ${c.dependsOn || 'none'}`),
    ...data.history.map((h) => `- ${h.date} | ${h.commitmentId} | ${STAGES[h.stage]} | ${h.note}`),
    '', 'Document checklist',
    ...DOCUMENTS.map((d) => `- [${data.checks.includes(d) ? 'x' : ' '}] ${d}`),
    '', 'User enquiry draft', safeText(data.draft, 1200) && data.draft ? data.draft : 'None',
    '', 'Confirm current procedures with the responsible authority before sharing or following up.',
  ].join('\n');
}
