import { areas, isDay, validateJurisdictionConfig } from './directory.js';
import { createCase, detectSensitiveInput, kinds, offices, requirements, steps, actions } from './case.js';

export const STORAGE_KEY = 'civic_help_setu_social_pension_delay_v1';

function safeStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isValidEvent(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (typeof ev.id !== 'string' || !ev.id) return false;
  if (!Object.hasOwn(steps, ev.step) || !Object.hasOwn(actions, ev.type)) return false;
  if (!offices.includes(ev.office) || !isDay(ev.date)) return false;
  if (ev.destination && !offices.includes(ev.destination)) return false;
  if (ev.requirement && !requirements.includes(ev.requirement)) return false;
  return true;
}

function isValidNote(note) {
  if (!note || typeof note !== 'object') return false;
  if (!kinds.includes(note.kind) || !isDay(note.day)) return false;
  if (typeof note.text !== 'string' || !note.text.trim() || note.text.length > 240) return false;
  return !detectSensitiveInput(note.text, { strictNoDigits: true }).blocked;
}

export function loadWorkspaceState(today, storage = safeStorage()) {
  if (!storage) {
    return {
      caseData: null,
      activeStep: 'application',
      storageStatus: typeof window !== 'undefined' ? 'unavailable' : 'ok',
      errorMessage:
        typeof window !== 'undefined'
          ? 'Browser storage is unavailable in this session. Your notes stay in memory only until you close the page.'
          : '',
    };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      caseData: null,
      activeStep: 'application',
      storageStatus: 'unavailable',
      errorMessage: 'Browser storage could not be read. You can continue using the workspace in memory.',
    };
  }

  if (!raw) {
    return { caseData: null, activeStep: 'application', storageStatus: 'ok', errorMessage: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid workspace payload');
    }
    const rawCase = parsed.caseData;
    if (!rawCase || typeof rawCase !== 'object' || !Object.hasOwn(areas, rawCase.area)) {
      throw new Error('Invalid saved jurisdiction');
    }

    const base = createCase(rawCase.area);
    const history = Array.isArray(rawCase.history) ? rawCase.history.filter(isValidEvent) : [];
    const notes = Array.isArray(rawCase.notes) ? rawCase.notes.filter(isValidNote) : [];
    const checks = Array.isArray(rawCase.checks)
      ? [...new Set(rawCase.checks.filter((c) => typeof c === 'string' && c.trim() && !detectSensitiveInput(c).blocked))]
      : [];
    const flagged = Array.isArray(rawCase.flagged)
      ? [...new Set(rawCase.flagged.filter((id) => typeof id === 'string' && id.trim()))]
      : [];

    const sourceReports = {};
    if (rawCase.sourceReports && typeof rawCase.sourceReports === 'object' && !Array.isArray(rawCase.sourceReports)) {
      for (const [id, info] of Object.entries(rawCase.sourceReports)) {
        if (!info || typeof info !== 'object') continue;
        const reason = typeof info.reason === 'string' ? info.reason.trim() : '';
        if (reason && !detectSensitiveInput(reason).blocked) {
          sourceReports[id] = {
            reason: reason.slice(0, 200),
            day: info.day && isDay(info.day) ? info.day : null,
          };
        }
      }
    }

    let customRules = null;
    if (rawCase.customRules) {
      customRules = validateJurisdictionConfig(rawCase.customRules, today);
    }

    const activeStep = Object.hasOwn(steps, parsed.activeStep) ? parsed.activeStep : 'application';

    return {
      caseData: {
        ...base,
        history,
        notes,
        checks,
        flagged,
        sourceReports,
        customRules,
      },
      activeStep,
      storageStatus: 'ok',
      errorMessage: '',
    };
  } catch {
    return {
      caseData: null,
      activeStep: 'application',
      storageStatus: 'malformed',
      errorMessage:
        'Previously saved pension workspace data in this browser was unreadable and safely ignored. Clear unreadable data or continue fresh.',
    };
  }
}

export function saveWorkspaceState(payload, storage = safeStorage()) {
  if (!storage) {
    return { ok: false, error: 'Browser storage unavailable.' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Could not save changes to browser storage. Use download export to keep a copy.' };
  }
}

export function clearWorkspaceState(storage = safeStorage()) {
  if (!storage) return { ok: false };
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
