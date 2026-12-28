const NOTES_KEY = 'chs_heatwave_disruption_worker_notes_v1';
const CHECKLIST_KEY = 'chs_heatwave_disruption_worker_docs_v1';
const CORRECTIONS_KEY = 'chs_heatwave_disruption_worker_corrections_v1';

const MAX_ITEMS = 25;
const memoryFallback = new Map();

function readJson(key, fallback) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
      return fallback;
    }
  } catch {
    // Fall back to in-memory store when storage is restricted or corrupted.
  }
  return memoryFallback.has(key) ? memoryFallback.get(key) : fallback;
}

function writeJson(key, value) {
  memoryFallback.set(key, value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    }
  } catch {
    // Private browsing or quota errors degrade silently to in-memory state.
  }
  return false;
}

export function loadSavedNotes() {
  const data = readJson(NOTES_KEY, []);
  return Array.isArray(data) ? data.slice(0, MAX_ITEMS) : [];
}

export function saveNotes(notes) {
  const bounded = Array.isArray(notes) ? notes.slice(0, MAX_ITEMS) : [];
  return writeJson(NOTES_KEY, bounded);
}

export function clearSavedNotes() {
  memoryFallback.delete(NOTES_KEY);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(NOTES_KEY);
    }
  } catch {
    // Ignore storage removal errors.
  }
}

export function loadCheckedDocs() {
  const data = readJson(CHECKLIST_KEY, []);
  return Array.isArray(data) ? data.filter((v) => typeof v === 'string') : [];
}

export function saveCheckedDocs(ids) {
  const unique = [...new Set((Array.isArray(ids) ? ids : []).filter((v) => typeof v === 'string'))];
  return writeJson(CHECKLIST_KEY, unique.slice(0, 60));
}

export function loadCorrectionDrafts() {
  const data = readJson(CORRECTIONS_KEY, []);
  return Array.isArray(data) ? data.slice(0, MAX_ITEMS) : [];
}

export function saveCorrectionDrafts(drafts) {
  const bounded = Array.isArray(drafts) ? drafts.slice(0, MAX_ITEMS) : [];
  return writeJson(CORRECTIONS_KEY, bounded);
}

export function clearCorrectionDrafts() {
  memoryFallback.delete(CORRECTIONS_KEY);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(CORRECTIONS_KEY);
    }
  } catch {
    // Ignore storage removal errors.
  }
}
