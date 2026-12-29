import { checklistItems, jurisdictions, guidanceHistory } from './catalog.js';

const approvedHosts = ['gmc.assam.gov.in', 'chdpr.gov.in', 'fssai.gov.in'];
export function safeOfficialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && approvedHosts.includes(url.hostname)
      && !url.username && !url.password && !url.port && !url.search && !url.hash;
  } catch { return false; }
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function sourceHealth(source, all = [], today = new Date().toISOString().slice(0, 10)) {
  if (!source || typeof source.id !== 'string' || typeof source.seriesId !== 'string'
    || typeof source.title !== 'string' || !safeOfficialUrl(source.url) || !validDate(source.verifiedOn)
    || !['national', ...jurisdictions.map((j) => j.id)].includes(source.jurisdiction)
    || !Number.isSafeInteger(source.version) || source.version < 1
    || (source.publishedOn != null && !validDate(source.publishedOn))
    || (source.effectiveOn != null && !validDate(source.effectiveOn))) return 'missing';
  const hosts = { guwahati: 'gmc.assam.gov.in', chandigarh: 'chdpr.gov.in', national: 'fssai.gov.in' };
  if (new URL(source.url).hostname !== hosts[source.jurisdiction]) return 'missing';
  if (source.status === 'conflicting' || all.some((other) => other.id !== source.id
    && other.seriesId === source.seriesId && other.version === source.version
    && (other.url !== source.url || other.title !== source.title || other.summary !== source.summary
      || other.effectiveOn !== source.effectiveOn))) return 'conflicting';
  if (source.status === 'unavailable') return 'unavailable';
  if (!['available', 'indexed'].includes(source.status)) return 'missing';
  const age = (Date.parse(today) - Date.parse(source.verifiedOn)) / 86400000;
  if (!Number.isFinite(age) || age < 0 || age > 180) return 'stale';
  return 'reviewed';
}

export function guidanceState(jurisdiction, history = guidanceHistory) {
  const entries = history.filter((item) => item.jurisdiction === jurisdiction && Number.isSafeInteger(item.version) && item.version > 0);
  if (!entries.length) return { status: 'missing', entries: [] };
  const version = Math.max(...entries.map((item) => item.version));
  const latest = entries.filter((item) => item.version === version);
  if (new Set(latest.map((item) => item.guidance)).size > 1) return { status: 'conflicting', entries };
  return { status: 'reviewed', current: latest[0], entries };
}

export function filterSources(all, jurisdiction, query = '', category = '') {
  const term = query.trim().toLowerCase();
  return all.filter((s) => (s.jurisdiction === jurisdiction || s.jurisdiction === 'national')
    && (!category || s.category === category)
    && (!term || [s.title, s.scope, s.summary].some((value) => value?.toLowerCase().includes(term))));
}

// Private text is kept in memory. Reject common credentials and identifiers.
export function safeNote(value) {
  if (typeof value !== 'string' || value.length > 300) return false;
  return !(/\b(?:password|passcode|otp|pin|secret|cvv|account\s*(?:number|no)|bank\s*account)\s*[:=]?\s*\S+/i.test(value)
    || /\b[A-Z]{5}\d{4}[A-Z]\b/i.test(value)
    || /(?:\d[ -]?){8,}/.test(value)
    || /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(value)
    || /\b[a-z0-9._-]+@(?:upi|ybl|paytm|okaxis|oksbi|okhdfcbank)\b/i.test(value)
    || /[<>]/.test(value));
}

export function createWorkspace() {
  return { jurisdiction: '', step: 0, selected: [], checked: [], observation: '', note: '',
    followup: 'preparing', responseDate: '', history: [] };
}

export function moveStep(state, step) {
  if (!Number.isInteger(step) || step < 0 || step > 4) return state;
  if (step > 0 && !jurisdictions.some((j) => j.id === state.jurisdiction)) return state;
  return { ...state, step };
}

export function chooseJurisdiction(state, jurisdiction) {
  if (!jurisdictions.some((j) => j.id === jurisdiction)) return state;
  if (state.jurisdiction === jurisdiction) return state;
  return { ...createWorkspace(), jurisdiction };
}

export function updateFollowup(state, next, responseDate = '', today = new Date().toISOString().slice(0, 10)) {
  const allowed = {
    preparing: ['sent_externally'],
    sent_externally: ['response_recorded', 'followup_needed'],
    response_recorded: ['followup_needed'],
    followup_needed: ['sent_externally', 'response_recorded'],
  };
  if (!allowed[state.followup]?.includes(next)) return state;
  if (next === 'response_recorded' && (!validDate(responseDate) || responseDate > today)) return state;
  return { ...state, followup: next, responseDate: next === 'response_recorded' ? responseDate : state.responseDate,
    history: [...(state.history ?? []), { status: next, date: next === 'response_recorded' ? responseDate : today }] };
}

export function checklistExport(state, all = []) {
  const jurisdiction = jurisdictions.find((j) => j.id === state.jurisdiction);
  const chosen = filterSources(all, state.jurisdiction).filter((s) => state.selected.includes(s.id));
  return {
    title: 'Municipal market sanitation enquiry checklist',
    jurisdiction: jurisdiction?.name ?? 'Not selected',
    guidanceVersion: jurisdiction?.version ?? null,
    checklist: checklistItems.map((item) => ({ label: item.label, checked: state.checked.includes(item.id) })),
    sources: chosen.filter((s) => safeOfficialUrl(s.url)).map((s) => ({
      title: s.title, url: s.url, version: s.version, verifiedOn: s.verifiedOn, state: sourceHealth(s, all),
    })),
    followup: state.followup, responseDate: state.responseDate || null, history: state.history ?? [],
    notice: 'Private preparation checklist. Progress is self-reported and no administrative decision is made.',
  };
}

export function enquiryText(state, all = []) {
  const jurisdiction = jurisdictions.find((j) => j.id === state.jurisdiction);
  if (!jurisdiction) return '';
  const chosen = filterSources(all, state.jurisdiction).filter((s) => state.selected.includes(s.id) && safeOfficialUrl(s.url));
  return [
    'Subject: Request for public market sanitation information',
    'To: ' + jurisdiction.authority,
    'Please advise where I can find the latest published sanitation inspection records, any corrective notices and available follow-up information for the relevant public market.',
    'Please confirm the responsible office and the published route for requesting corrections or further information.',
    ...chosen.map((s) => 'Reference (' + sourceHealth(s, all) + '): ' + s.title + ' — ' + s.url),
  ].join('\n\n');
}
