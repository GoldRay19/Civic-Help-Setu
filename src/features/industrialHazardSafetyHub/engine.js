import { CHECKLIST, CONCERNS, LOCAL_AREAS, REGIONS, ROUTES, SOURCES, STAGES } from './catalog.js';

export const REFRESH_DAYS = 180;
const HOSTS = new Set(['www.mha.gov.in', 'www.india.gov.in', 'mpcb.gov.in', 'www.tnpcb.gov.in', 'labour.delhi.gov.in', 'sdma.maharashtra.gov.in', 'www.sdma.up.gov.in', 'labour.maharashtra.gov.in', 'dm.mcgm.gov.in', 'cpcb.gov.in', 'mpcz.gov.in', 'kspcb.karnataka.gov.in']);

function dayNumber(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time / 86400000 : NaN;
}

export function sourceState(source, today, conflict = false) {
  if (conflict || source?.conflicting === true) return 'conflicting';
  if (!source) return 'unavailable';
  let url;
  try { url = new URL(source.url); } catch { return 'unverified'; }
  const age = dayNumber(today) - dayNumber(source.verified);
  if (url.protocol !== 'https:' || !HOSTS.has(url.hostname) || url.username || url.password || url.port ||
      !source.title || !source.authority || !source.geography || !source.version ||
      !Number.isFinite(age) || age < 0 ||
      (source.published != null && (!Number.isFinite(dayNumber(source.published)) ||
        dayNumber(source.published) > dayNumber(source.verified)))) return 'unverified';
  return age > REFRESH_DAYS ? 'stale' : 'verified';
}

export function validateChoices(values) {
  const errors = {};
  if (!['Immediate danger', 'No immediate danger', 'Unsure'].includes(values.urgency)) errors.urgency = 'Choose the current safety situation.';
  if (!REGIONS.includes(values.region)) errors.region = 'Choose a state or territory.';
  if (!CONCERNS.includes(values.concern)) errors.concern = 'Choose a concern type.';
  if (!STAGES.includes(values.stage)) errors.stage = 'Choose a follow-up stage.';
  if (values.localArea && !LOCAL_AREAS.includes(values.localArea)) errors.localArea = 'Choose a listed local area.';
  return errors;
}

export function resolveGuide(values, today, sources = SOURCES, conflicts = []) {
  if (['Immediate danger', 'Unsure'].includes(values.urgency)) return { state: 'urgent', sources: [] };
  if (Object.keys(validateChoices(values)).length) return { state: 'incomplete', sources: [] };
  const kind = values.concern === CONCERNS[0] ? 'pollution' :
    values.concern === CONCERNS[1] ? 'workplace' :
      values.concern === CONCERNS[2] ? 'local' : 'district';
  const mapping = ROUTES[values.region] || {};
  const local = kind === 'local' && values.region === 'Maharashtra' && values.localArea === 'Mumbai municipal area';
  const id = local ? 'mumbai' : mapping[kind] || (kind === 'local' ? mapping.district : undefined);
  const entry = id ? sources[id] : null;
  const matches = entry && entry.geography === (local ? 'Mumbai municipal area, Maharashtra' : values.region);
  const status = matches ? sourceState(entry, today, conflicts.includes(id)) : 'unavailable';
  const directory = { ...sources.directory, id: 'directory', status: sourceState(sources.directory, today, conflicts.includes('directory')) };
  const records = matches ? [{ ...entry, id, status }, directory] : [directory];
  return { state: status, sources: records, kind, region: values.region };
}

export function buildChecklist(values, checked, today) {
  const guide = resolveGuide(values, today);
  if (guide.state === 'incomplete' || guide.state === 'urgent') return '';
  const safeSources = guide.sources.filter(s => s.status === 'verified');
  return [
    'Industrial hazard reporting preparation — ' + today,
    'Area: ' + values.region + (values.region === 'Maharashtra' && values.concern === CONCERNS[2] && values.localArea ? ' / ' + values.localArea : '') + ' | Concern: ' + values.concern + ' | Stage: ' + values.stage,
    'Source status: ' + guide.state,
    'This is a personal preparation checklist. No report has been submitted.',
    ...CHECKLIST.map((item, index) => (checked[index] ? '[x] ' : '[ ] ') + item),
    'Official references',
    ...safeSources.map(s => s.title + ' | ' + s.authority + ' | ' + s.geography + ' | ' + s.url + ' | Checked ' + s.verified),
  ].join('\n');
}
