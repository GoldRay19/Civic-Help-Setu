import { MUTATION_SOURCES, MUTATION_STAGES, SOURCE_REVIEW_DAYS, PREPARATION_CHECKLIST, LOCAL_AREAS } from './catalog.js';
import { inspectStringForPII } from '../../services/piiLeakageGuardService.js';

export const EMPTY_EVENT = { date: '', stage: 'Application submitted', description: '', reference: '', evidence: 'Not compared', evidenceNote: '' };
export const EMPTY_SOURCE = { title: '', authority: '', jurisdiction: '', url: '', verifiedOn: '', publishedOn: '' };
export const EVENT_STAGES = ['Application submitted', 'Acknowledgement received', 'Notice issued', 'Hearing scheduled', 'Objection filed', 'Field verification', 'Order / entry updated', 'Other'];
export const EVIDENCE_STATES = ['Not compared', 'Matches copy', 'Difference observed', 'Copy unavailable'];
export const JURISDICTIONS = ['India', 'Odisha', 'Uttar Pradesh', 'Other / unlisted'];
const DAY = 86400000;

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function privateTextSafe(value) {
  if (typeof value !== 'string' || /(?:password|otp|aadhaar|bank account)\s*[:=]\s*\S+/i.test(value)) return false;
  // Known public catalog URLs can contain high-entropy path segments.
  const scan = MUTATION_SOURCES.reduce((text, source) => text.split(source.url).join('official-source'), value);
  return inspectStringForPII(scan).clean;
}

export function validateEvent(event, today = new Date().toISOString().slice(0, 10)) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) event = {};
  const errors = [];
  if (!validDate(event.date) || event.date > today) errors.push('Enter a valid event date up to today.');
  if (!EVENT_STAGES.includes(event.stage)) errors.push('Select a known stage.');
  if (typeof event.description !== 'string' || !event.description.trim() || event.description.length > 1200) errors.push('Describe what the record states in 1,200 characters or fewer.');
  if (![event.description || '', event.reference || '', event.evidenceNote || ''].every(privateTextSafe)) errors.push('Remove personal identifiers or credentials.');
  if (event.evidence && !EVIDENCE_STATES.includes(event.evidence)) errors.push('Select a known comparison state.');
  return { valid: !errors.length, errors };
}

export function safeSourceUrl(value, officialOnly = false) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return false;
    return !officialOnly || /\.(gov|nic)\.in$/.test(url.hostname);
  } catch { return false; }
}

export function validateSource(source, today = new Date().toISOString().slice(0, 10)) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) source = {};
  const errors = [];
  if (![source.title, source.authority, source.jurisdiction].every((v) => typeof v === 'string' && v.trim() && v.length <= 160 && privateTextSafe(v))) {
    errors.push('Enter a title, authority and jurisdiction without personal identifiers.');
  }
  if (!safeSourceUrl(source.url, true)) errors.push('Enter an official HTTPS .gov.in or .nic.in URL without query parameters.');
  if (!validDate(source.verifiedOn) || source.verifiedOn > today) errors.push('Enter a valid date checked up to today.');
  if (source.publishedOn && (!validDate(source.publishedOn) || source.publishedOn > source.verifiedOn)) errors.push('Publication must be a valid date on or before verification.');
  return { valid: !errors.length, errors };
}

export function sourceIsStale(source, now = new Date()) {
  if (!source || typeof source !== 'object' || !(now instanceof Date) || !Number.isFinite(+now) || !validDate(source.verifiedOn)) return true;
  const age = Math.floor((Date.parse(now.toISOString().slice(0, 10)) - Date.parse(source.verifiedOn)) / DAY);
  return age < 0 || age >= (SOURCE_REVIEW_DAYS[source.category] || 30);
}

export function sourceState(source, now = new Date()) {
  if (!source || !safeSourceUrl(source.url, true)) return 'Unavailable';
  if (source.reviewReason === 'conflict' && source.status === 'needs_review') return 'Conflicting information — needs review';
  if (source.reviewReason === 'broken_link' && source.status === 'needs_review') return 'Unavailable — needs review';
  if (source.status !== 'approved') return source.status === 'retired' ? 'Retired' : 'Needs review';
  return sourceIsStale(source, now) ? 'Stale' : 'Reviewed navigation reference';
}

export function ingestSources(records) {
  if (!Array.isArray(records)) throw new Error('Source catalog must be an array.');
  const byId = new Map();
  for (const record of records) {
    if (!record || !/^LRM-[A-Z0-9-]+$/.test(record.id || '') || !Number.isSafeInteger(record.version) ||
        record.version < 1 || !JURISDICTIONS.includes(record.jurisdiction) ||
        (record.district && !LOCAL_AREAS[record.jurisdiction]?.includes(record.district)) ||
        !['portal', 'guidance'].includes(record.category) ||
        !['approved', 'needs_review', 'retired'].includes(record.status) ||
        !Array.isArray(record.stages) || !record.stages.length ||
        !record.stages.every((id) => MUTATION_STAGES.some((stage) => stage.id === id)) ||
        !validateSource(record, '9999-12-31').valid) throw new Error('Invalid mutation source record.');
    if (byId.has(record.id) && JSON.stringify(byId.get(record.id)) !== JSON.stringify(record)) throw new Error('Conflicting source identifier.');
    byId.set(record.id, record);
  }
  return [...byId.values()];
}

export function findSources(filters = {}, records = MUTATION_SOURCES) {
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) return [];
  const { jurisdiction = '', district = '', query = '', category = '', stage = '' } = filters;
  if ([jurisdiction, district, query, category, stage].some((value) => typeof value !== 'string')) return [];
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return ingestSources(records).filter((r) =>
    (!jurisdiction || r.jurisdiction === 'India' || r.jurisdiction === jurisdiction) &&
    (!r.district || ((!jurisdiction && !district) || (r.jurisdiction === jurisdiction && r.district === district))) &&
    (!category || r.category === category) && (!stage || r.stages.includes(stage)) &&
    words.every((word) => [r.id, r.title, r.authority, r.jurisdiction, r.category, ...r.stages].join(' ').toLowerCase().includes(word))
  ).sort((a, b) => a.id.localeCompare(b.id));
}

export function mapAuthorities(jurisdiction, stage, catalog = MUTATION_SOURCES, district = '') {
  const step = MUTATION_STAGES.find((s) => s.id === stage);
  if (!step) return { authority: 'Unknown', sources: [], tip: 'Confirm the applicable stage.' };
  const scope = JURISDICTIONS.includes(jurisdiction) ? jurisdiction : 'Other / unlisted';
  return { authority: step.authority, tip: step.tip, sources: findSources({ jurisdiction: scope, district, stage }, catalog) };
}

export function sortEvents(events) {
  return (Array.isArray(events) ? [...events] : []).filter((event) => event && typeof event.date === 'string')
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.id || '').localeCompare(String(b.id || '')));
}

export function compareTimeline(events) {
  return sortEvents(events).map((event, index, ordered) => ({
    ...event,
    gapDays: index ? Math.round((Date.parse(event.date) - Date.parse(ordered[index - 1].date)) / DAY) : null,
    comparison: event.evidence || 'Not compared',
  }));
}

export function buildCaseSummary(input = {}, date = new Date().toISOString().slice(0, 10)) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
  const { parcelLabel, jurisdiction, district, notes, observations = '', checklist = [] } = input;
  const events = Array.isArray(input.events) ? input.events : [];
  const sources = Array.isArray(input.sources) ? input.sources : [];
  const timeline = compareTimeline(events).map((e) =>
    `- ${e.date} | ${e.stage}: ${e.description} | Evidence: ${e.comparison}${e.evidenceNote ? ` — ${e.evidenceNote}` : ''}${e.reference ? ` | Reference: ${e.reference}` : ''}${e.gapDays === null ? '' : ` | ${e.gapDays} days since previous event`}`);
  const refs = sources.map((s) => `- ${s.title} — ${s.authority} (${[s.jurisdiction, s.district].filter(Boolean).join(', ')}); published ${s.publishedOn || 'not provided'}; checked ${s.verifiedOn || 'unknown'}; ${s.url}; ${sourceState(s)}`);
  return [
    'LAND RECORD MUTATION — PREPARATION SUMMARY', `Prepared: ${date}`,
    'Private preparation aid, not a title opinion or government filing.',
    `Record label: ${parcelLabel || 'Not provided'}`, `Jurisdiction: ${jurisdiction || 'Not provided'}`,
    `District: ${district || 'Not provided'}`,
    '', 'RECORDED CHRONOLOGY', ...(timeline.length ? timeline : ['- No events recorded.']),
    '', 'SOURCE REFERENCES (confirm applicability)', ...(refs.length ? refs : ['- No sources recorded.']),
    '', 'RESIDENT OBSERVATIONS (unverified)', observations || 'None recorded.',
    '', 'PREPARATION CHECKLIST', ...PREPARATION_CHECKLIST.map((item, i) => `- [${checklist.includes(i) ? 'x' : ' '}] ${item}`),
    '', 'DRAFT OBJECTION QUESTIONS FOR REVIEW', notes || 'No notes provided.',
    '', 'Do not include identity numbers, passwords, payment details or another person’s private information.',
  ].join('\n');
}
