import { areas } from './catalog.js';
import { isIsoDay } from '../../services/recordWorkspaceService.js';

export const cells = ['NW', 'N', 'NE', 'W', 'Centre', 'E', 'SW', 'S', 'SE'];
export const faults = ['Light out', 'Dark stretch', 'Flickering or dim', 'Damaged pole or exposed wiring'];
export const kinds = ['Observed outage', 'Complaint acknowledged', 'Inspection reported', 'Repair reported', 'Lighting observed working'];
export const evidence = ['No record', 'Dated personal observation', 'Complaint receipt', 'Official status response'];
export const blank = { area: '', ward: '', cell: '', fault: '', events: [] };
export const validWard = (value) => typeof value === 'string' && /^[A-Z0-9][A-Z0-9-]{0,7}$/.test(value) && !/[0-9]{5}/.test(value);
export function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(value) || !isIsoDay(value.slice(0, 10))) return null;
  const time = Date.parse(value + ':00+05:30');
  return Number.isFinite(time) ? time : null;
}
export function istTime(now = Date.now()) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 16);
}

const allowedHosts = new Set([
  'www.mcgm.gov.in', 'portal.mcgm.gov.in', 'dm.mcgm.gov.in', 'chennaicorporation.gov.in',
  'erp.chennaicorporation.gov.in', 'kuzhuppillypanchayat.lsgkerala.gov.in',
  'power.delhi.gov.in', 'www.powermin.gov.in',
]);

export function sourceState(source, now = Date.now()) {
  if (!source || source.status === 'unavailable') return 'Unavailable';
  if (['conflicting', 'superseded'].includes(source.status)) return 'Conflicting';
  if (source.status && source.status !== 'checked') return 'Incomplete';
  let url;
  try { url = new URL(source.url); } catch { return 'Incomplete'; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowedHosts.has(url.hostname)) return 'Incomplete';
  if (![source.title, source.version, source.note].every((s) => typeof s === 'string' && s.trim()) || !isIsoDay(source.checked)) return 'Incomplete';
  const age = now - Date.parse(source.checked + 'T00:00:00Z');
  if (age < 0) return 'Conflicting';
  return age > 90 * 86400000 ? 'Outdated' : 'Checked';
}

export function getGuidance(area, now = Date.now(), catalog = areas) {
  if (!Object.hasOwn(catalog, area)) return null;
  const entry = catalog[area];
  if (!entry || !Array.isArray(entry.sources) || !entry.sources.length) return null;
  const issuers = {
    mumbai: 'Brihanmumbai Municipal Corporation',
    chennai: 'Greater Chennai Corporation',
    panchayat: 'Kuzhuppilly Grama Panchayat',
    delhi: 'Delhi Power Department',
    national: 'Ministry of Power',
  };
  const sources = entry.sources.map((source) => ({ ...source, issuer: issuers[area], state: sourceState(source, now) }));
  const ready = sources.every((s) => s.state === 'Checked');
  return { ...entry, sources, ready, hours: ready && ['mumbai', 'delhi'].includes(area) ? sources[0].hours : null };
}

export function validateLocation(draft) {
  if (!Object.hasOwn(areas, draft.area)) return 'Choose the authority area.';
  if (!validWard(draft.ward)) return 'Use the public ward or zone code, up to 8 letters, digits or hyphens.';
  if (!cells.includes(draft.cell) || !faults.includes(draft.fault)) return 'Choose a map cell and fault type.';
  return '';
}
export function validateEvent(event, events, now = Date.now()) {
  if (!kinds.includes(event.kind) || !evidence.includes(event.proof)) return 'Choose an event and evidence type.';
  const time = instant(event.date);
  if (time === null || time > now) return 'Enter a valid date and time in India, no later than now.';
  if (event.kind === kinds[1] && event.proof !== evidence[2]) return 'An acknowledgement needs a complaint receipt.';
  if ([kinds[2], kinds[3]].includes(event.kind) && event.proof !== evidence[3]) return 'Record an official status response for this stage.';
  if ([kinds[2], kinds[3]].includes(event.kind) && !events.some((e) => e.kind === kinds[1] && instant(e.date) <= time)) return 'Record the earlier complaint acknowledgement first.';
  if (event.kind === kinds[4] && event.proof !== evidence[1]) return 'Use a dated personal observation for a light you saw working.';
  if (events.some((e) => e.date === event.date && e.kind === event.kind)) return 'This event is already recorded.';
  return '';
}

export function timeline(draft, now = Date.now(), catalog = areas) {
  const events = [...draft.events].sort((a, b) => instant(a.date) - instant(b.date) || kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
  const complaint = events.filter((e) => e.kind === kinds[1]).at(-1);
  const guidance = getGuidance(draft.area, now, catalog);
  const last = events.at(-1);
  const resolved = last && [kinds[3], kinds[4]].includes(last.kind) && (!complaint || instant(last.date) >= instant(complaint.date));
  // Published targets apply to a single light fault. Other conditions need separate confirmation.
  const hours = draft.fault === faults[0] ? guidance?.hours : null;
  const deadline = complaint && hours ? instant(complaint.date) + hours * 3600000 : null;
  const clock = !complaint ? 'Awaiting complaint acknowledgement' :
    !hours ? 'No verified standing repair target' :
      resolved ? 'Repair reported or light observed working · check the official response' :
        now > deadline ? 'Published target elapsed · follow up with the authority' : 'Within published target window';
  return { events, last: last?.kind || 'No events recorded', clock, deadline };
}
export function plan(draft, now = Date.now()) {
  if (validateLocation(draft)) return '';
  const info = timeline(draft, now);
  const guidance = getGuidance(draft.area, now);
  return [
    'Street lighting follow-up · personal preparation',
    guidance.authority + ' · ' + guidance.scope,
    'Ward or zone ' + draft.ward + ' · schematic cell ' + draft.cell,
    'Observation: ' + draft.fault,
    'Latest recorded stage: ' + info.last, info.clock,
    ...info.events.map((e) => e.date + ' IST · ' + e.kind + ' · ' + e.proof),
    ...guidance.sources.map((s) => s.state === 'Checked' ? s.title + ' · ' + s.version + ' · checked ' + s.checked + ' · ' + s.url : s.title + ' · ' + s.state),
    'Confirm ownership and target with the authority. No complaint has been submitted.',
  ].join('\n');
}
