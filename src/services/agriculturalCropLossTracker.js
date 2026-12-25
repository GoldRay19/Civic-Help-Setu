import { isIsoDay } from './recordWorkspaceService.js';
import { SOURCES } from '../data/cropLossSources.js';
export { SOURCES };

export const ROUTES = ['insurance', 'disaster', 'state'];
export const STAGES = ['notification', 'inspection', 'submission', 'appeal', 'response'];
export const EVIDENCE = ['photos', 'cropRecord', 'notice', 'receipt', 'other'];
export const STORAGE_KEY = 'civic-crop-loss-tracker-v1';

export function sourceFor(route, state) {
  if (route === 'insurance') return SOURCES.insurance;
  if (route === 'disaster') return SOURCES.disaster;
  if (route === 'state') return SOURCES[state] || SOURCES.stateHelp;
  return null;
}

export function newCropCase() {
  return { version: 1, state: '', season: '', year: '', crop: '', area: '', unit: 'hectare', eventDate: '', routes: [], evidence: [], notes: '', letter: null, notices: {}, noticeHistory: [], events: [] };
}

export function validateCropCase(c) {
  const errors = {};
  if (!c || typeof c !== 'object' || c.version !== 1) return { form: 'invalid' };
  if (!['maharashtra', 'jharkhand', 'other', ''].includes(c.state)) errors.state = 'invalid';
  if (!['kharif', 'rabi', 'zaid', 'other', ''].includes(c.season)) errors.season = 'invalid';
  if (c.year && (!/^\d{4}$/.test(c.year) || +c.year < 1900 || +c.year > 2200)) errors.year = 'invalid';
  if (c.eventDate && !isIsoDay(c.eventDate)) errors.eventDate = 'invalid';
  if (c.area && (!/^\d+(\.\d+)?$/.test(c.area) || !Number.isFinite(+c.area) || +c.area <= 0)) errors.area = 'invalid';
  if (!['hectare', 'acre'].includes(c.unit)) errors.unit = 'invalid';
  if (typeof c.crop !== 'string' || c.crop.length > 80) errors.crop = 'invalid';
  if (!Array.isArray(c.routes) || c.routes.some((r) => !ROUTES.includes(r)) || new Set(c.routes).size !== c.routes.length) errors.routes = 'invalid';
  if (!Array.isArray(c.evidence) || c.evidence.some((e) => !EVIDENCE.includes(e)) || new Set(c.evidence).size !== c.evidence.length) errors.evidence = 'invalid';
  if (!c.notices || typeof c.notices !== 'object' || Array.isArray(c.notices) || Object.entries(c.notices).some(([r, n]) =>
    !ROUTES.includes(r) || !n || typeof n.reference !== 'string' || n.reference.length > 100 || (n.date && !isIsoDay(n.date)))) errors.notices = 'invalid';
  if (typeof c.notes !== 'string' || c.notes.length > 1000 || (c.letter !== null && (typeof c.letter !== 'string' || c.letter.length > 3000))) errors.notes = 'invalid';
  if (!Array.isArray(c.noticeHistory) || c.noticeHistory.length > 100 || c.noticeHistory.some((n) =>
    !n || !ROUTES.includes(n.route) || !isIsoDay(n.date) || typeof n.reference !== 'string' || !n.reference || n.reference.length > 100
    || !['', 'maharashtra', 'jharkhand', 'other'].includes(n.state) || !['', 'kharif', 'rabi', 'zaid', 'other'].includes(n.season)
    || typeof n.year !== 'string' || !Object.values(SOURCES).some((s) => s.id === n.sourceId))) errors.noticeHistory = 'invalid';
  if (!Array.isArray(c.events) || c.events.length > 100 || c.events.some((e) =>
    !e || !ROUTES.includes(e.route) || !STAGES.includes(e.stage) || !isIsoDay(e.date) || !['', 'maharashtra', 'jharkhand', 'other'].includes(e.state) || !['', 'kharif', 'rabi', 'zaid', 'other'].includes(e.season) || typeof e.year !== 'string' || !Object.values(SOURCES).some((s) => s.id === e.sourceId))) errors.events = 'invalid';
  return errors;
}

export function recordNoticeVersion(c, route) {
  const n = c.notices[route];
  if (!c.routes.includes(route) || !n?.reference?.trim() || !isIsoDay(n.date) || c.noticeHistory.length >= 100) return null;
  const entry = { route, reference: n.reference.trim(), date: n.date, state: c.state, season: c.season, year: c.year, sourceId: sourceFor(route, c.state).id };
  if (c.noticeHistory.some((v) => Object.keys(entry).every((k) => v[k] === entry[k]))) return c;
  return { ...c, noticeHistory: [...c.noticeHistory, entry] };
}

export function addCropEvent(c, event) {
  if (!c.routes.includes(event.route) || !STAGES.includes(event.stage) || !isIsoDay(event.date) || c.events.length >= 100) return null;
  const source = sourceFor(event.route, c.state);
  const notice = c.notices[event.route] || {};
  const versioned = recordNoticeVersion(c, event.route) || c;
  return { ...versioned, events: [...c.events, { route: event.route, stage: event.stage, date: event.date, sourceId: source.id,
    season: c.season, year: c.year, state: c.state, noticeReference: notice.reference || '', noticeDate: notice.date || '' }] };
}

export function routeWarnings(c) {
  const warnings = [];
  if (!c.state || c.state === 'other' || !c.season || !c.year) warnings.push('confirmContext');
  if (!c.eventDate || !c.crop.trim() || !c.area) warnings.push('missingLoss');
  if (!c.routes.length) warnings.push('chooseRoutes');
  if (c.routes.some((r) => !c.notices[r]?.reference || !c.notices[r]?.date)) warnings.push('missingSourceNotice');
  if (c.routes.length > 1) warnings.push('overlap');
  if (c.routes.some((r) => !c.events.some((e) => e.route === r && e.stage === 'notification'))) warnings.push('missingNotification');
  if ([...c.events, ...c.noticeHistory].some((e) => e.state !== c.state || e.season !== c.season || e.year !== c.year || (e.noticeReference || '') !== (c.notices[e.route]?.reference || '') || (e.noticeDate || '') !== (c.notices[e.route]?.date || ''))) warnings.push('changedContext');
  return warnings;
}

export function sourceReviewDue(source, today, days = 90) {
  if (!isIsoDay(source.checkedOn) || !isIsoDay(today)) return true;
  const age = (Date.parse(today) - Date.parse(source.checkedOn)) / 86400000;
  return age < 0 || age > days;
}

export function readCropCase(storage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    return Object.keys(validateCropCase(c)).length ? null : c;
  } catch { return null; }
}

export function saveCropCase(storage, c) {
  try {
    if (!storage || Object.keys(validateCropCase(c)).length) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(c));
    return true;
  } catch { return false; }
}

export function clearCropCase(storage) {
  try { storage?.removeItem(STORAGE_KEY); return Boolean(storage); } catch { return false; }
}

// Text is prepared locally. No uploads, account identifiers or coordinates are needed.
export const routeText = (t, route) => t[route === 'state' ? 'stateRoute' : route];

export function cropReport(c, t, today, includePrivate = false) {
  const lines = [t.title, t.draftWarning, '', t.state + ': ' + t[c.state || 'unknown'],
    t.season + ': ' + t[c.season || 'unknown'] + ' ' + (c.year || ''),
    t.crop + ': ' + (c.crop || t.unknown), t.area + ': ' + (c.area || t.unknown) + ' ' + t[c.unit],
    t.eventDate + ': ' + (c.eventDate || t.unknown), '', t.routes + ':',
    ...c.routes.map((r) => routeText(t, r) + ' · ' + t.noticeRef + ': ' + (c.notices[r]?.reference || t.unknown) + ' · ' + t.noticeDate + ': ' + (c.notices[r]?.date || t.unknown)), '', t.evidence + ':', ...c.evidence.map((e) => '- ' + t[e]), ...(includePrivate ? [t.notes + ': ' + c.notes] : []),
    '', t.timeline + ':', ...[...c.events].sort((a, b) => a.date.localeCompare(b.date)).map((e) =>
      e.date + ' — ' + routeText(t, e.route) + ' — ' + t[e.stage] + ' (' + (e.sourceId || t.unknown) + ', ' + (e.year || t.unknown) + ', ' + (e.noticeReference || t.unknown) + ', ' + (e.noticeDate || t.unknown) + ')'),
    '', t.checks + ':', ...routeWarnings(c).map((w) => '- ' + t[w]),
    '', t.versionHistory + ':', ...c.noticeHistory.map((n) => routeText(t, n.route) + ' · ' + n.reference + ' · ' + n.date + ' · ' + (t[n.state || 'unknown']) + ' · ' + (t[n.season || 'unknown']) + ' ' + n.year + ' · ' + n.sourceId),
    '', t.letter + ':', c.letter ?? t.letterBody, '', t.sources + ':'];
  for (const route of c.routes) {
    const s = sourceFor(route, c.state);
    lines.push(routeText(t, route) + ' — ' + s.label + ' — ' + s.authority + ' — ' + s.edition + ' — ' + s.url + ' (' + t.checked + ' ' + s.checkedOn + ')');
    if (sourceReviewDue(s, today)) lines.push(t.stale);
    if (s.historical) lines.push(t.historicalSource);
  }
  const historical = [...new Set([...c.events, ...c.noticeHistory].map((e) => e.sourceId))];
  for (const id of historical) {
    const s = Object.values(SOURCES).find((item) => item.id === id);
    if (s && !c.routes.some((r) => sourceFor(r, c.state).id === id)) lines.push(s.label + ' — ' + s.url + ' (' + t.checked + ' ' + s.checkedOn + ')');
  }
  lines.push('', t.reviewBeforeShare);
  return lines.join('\n') + '\n';
}
