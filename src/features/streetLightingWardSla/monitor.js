import { areas } from './catalog.js';
import { isIsoDay } from '../../services/recordWorkspaceService.js';

export const cells = ['NW', 'N', 'NE', 'W', 'Centre', 'E', 'SW', 'S', 'SE'];
export const faults = ['Light out', 'Dark stretch', 'Flickering or dim', 'Damaged pole or exposed wiring'];
export const kinds = ['Observed outage', 'Complaint acknowledged', 'Inspection reported', 'Repair reported', 'Lighting observed working'];
export const evidence = ['No record', 'Dated personal observation', 'Complaint receipt', 'Official status response'];
export const blank = { area: '', ward: '', cell: '', fault: '', ownership: 'confirmed', events: [], preparedDocs: [] };

export const statusExplanations = {
  'Observed outage': 'Initial personal observation noting when the lighting fault was seen. It does not start any published repair target clock.',
  'Complaint acknowledged': 'Official registration timestamp shown on a complaint receipt. Where a standing target is verified for a single light fault, elapsed hours are counted from this time.',
  'Inspection reported': 'Authority status response stating the site or feeder was inspected. Confirm any follow-up timeline directly with the office.',
  'Repair reported': 'Authority status response stating repair work was completed. Check the streetlight safely before closing your own follow-up note.',
  'Lighting observed working': 'Dated personal observation that the light appeared on. This does not certify electrical safety or officially close a complaint.',
};

export const freshnessExplanations = {
  Checked: 'HTTPS official-host source with complete metadata checked within the last 90 days.',
  Outdated: 'Last verification date is older than 90 days. Confirm current rules and targets with the authority.',
  Incomplete: 'Missing required metadata, invalid date, non-HTTPS URL, or host outside the trusted allowlist.',
  Conflicting: 'Source is marked conflicting/superseded or has a future verification date. Target comparisons are suppressed.',
  Unavailable: 'Source is marked unavailable. Target comparisons and outbound links are withheld.',
};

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

const defaultIssuers = {
  mumbai: 'Brihanmumbai Municipal Corporation',
  chennai: 'Greater Chennai Corporation',
  panchayat: 'Kuzhuppilly Grama Panchayat',
  delhi: 'Delhi Power Department',
  national: 'Ministry of Power',
};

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

export function safeSourceUrl(source, now = Date.now()) {
  if (sourceState(source, now) !== 'Checked') return '';
  try {
    return new URL(source.url).href;
  } catch {
    return '';
  }
}

export function getGuidance(area, now = Date.now(), catalog = areas) {
  if (!catalog || typeof catalog !== 'object' || !Object.hasOwn(catalog, area)) return null;
  const entry = catalog[area];
  if (!entry || !Array.isArray(entry.sources) || !entry.sources.length) return null;
  const sources = entry.sources.map((source) => {
    const state = sourceState(source, now);
    return {
      ...source,
      issuer: source.issuer || defaultIssuers[area] || entry.authority,
      state,
      stateDetail: freshnessExplanations[state],
      verifiedUrl: state === 'Checked' ? safeSourceUrl(source, now) : '',
    };
  });
  const ready = sources.every((s) => s.state === 'Checked');
  return {
    ...entry,
    geography: entry.geography || entry.scope,
    sources,
    ready,
    hours: ready && ['mumbai', 'delhi'].includes(area) ? sources[0].hours ?? null : null,
  };
}

export function getDocumentChecklist(area, fault, catalog = areas) {
  const entry = catalog && Object.hasOwn(catalog, area) ? catalog[area] : null;
  const base = Array.isArray(entry?.documentChecklist) && entry.documentChecklist.length
    ? entry.documentChecklist
    : [
      'Public ward or zone code (no exact GPS or home address)',
      'Dated personal observation note',
      'Official complaint receipt or reference number (kept privately)',
      'Any written or portal status response from the authority',
    ];
  if (fault === faults[3]) {
    return [
      'Safety check: stay clear of damaged poles or exposed wires and call local emergency services for immediate danger',
      ...base,
    ];
  }
  return base;
}

export function getJurisdictionLevels(catalog = areas) {
  const levels = ['Central guidance', 'State / regulated utility', 'District / local', 'Local body'];
  return levels.map((level) => ({
    level,
    areas: Object.entries(catalog || {})
      .filter(([, entry]) => entry?.level === level)
      .map(([id, entry]) => ({ id, label: entry.label, authority: entry.authority, geography: entry.geography || entry.scope })),
  }));
}

export function validateLocation(draft, catalog = areas) {
  if (!catalog || !Object.hasOwn(catalog, draft.area)) return 'Choose the authority area.';
  if (!validWard(draft.ward)) return 'Use the public ward or zone code, up to 8 letters, digits or hyphens (no 5+ digit numbers or personal details).';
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

export function plan(draft, now = Date.now(), catalog = areas) {
  if (validateLocation(draft, catalog)) return '';
  const info = timeline(draft, now, catalog);
  const guidance = getGuidance(draft.area, now, catalog);
  if (!guidance) return '';
  const allowedDocs = new Set(getDocumentChecklist(draft.area, draft.fault, catalog));
  const checkedDocs = Array.isArray(draft.preparedDocs)
    ? draft.preparedDocs.filter((item) => allowedDocs.has(item))
    : [];
  return [
    'Street lighting follow-up · personal preparation',
    guidance.level + ' · ' + guidance.authority + ' · ' + guidance.geography,
    'Scope: ' + guidance.scope,
    'Ward or zone ' + draft.ward + ' · schematic cell ' + draft.cell,
    'Observation: ' + draft.fault,
    ...(draft.ownership === 'unsure' ? ['Asset ownership: Unconfirmed — confirm maintaining agency before filing.'] : []),
    'Latest recorded stage: ' + info.last,
    info.clock,
    ...info.events.map((e) => e.date + ' IST · ' + e.kind + ' · ' + e.proof),
    ...(checkedDocs.length ? ['Prepared items (no files or personal data stored):', ...checkedDocs.map((item) => '[x] ' + item)] : []),
    ...guidance.sources.map((s) => s.state === 'Checked'
      ? s.title + ' · ' + s.version + ' · checked ' + s.checked + ' · ' + s.verifiedUrl
      : s.title + ' · ' + s.state + ' · link and target withheld until re-verified'),
    'Information and navigation aid only. Confirm ownership and target with the authority. No complaint has been submitted.',
  ].join('\n');
}
