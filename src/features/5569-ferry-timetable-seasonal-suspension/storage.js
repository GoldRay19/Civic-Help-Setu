/**
 * Safe offline-first local persistence with automatic in-memory fallback.
 * Stores ONLY user-side checklist progress, local drafts, personal notes
 * (redacted), and local reviewer preview state. Never stores credentials,
 * passwords, OTPs, full identity numbers, or bank details.
 */

const STORAGE_KEY = 'chs.ferry-verification.v2';
const memoryFallback = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export const EMPTY_STATE = Object.freeze({
  locale: 'en',
  doneIds: [],
  draft: {
    route: '',
    operator: '',
    travelDate: '',
    noticeStatus: 'No notice checked',
    notes: '',
  },
  userNotes: [],
  reviewerNotes: [],
  customRecords: [],
  auditLog: [],
  savedAt: null,
});

export function loadWorkspaceState() {
  try {
    const store = getStorage();
    const raw = store ? store.getItem(STORAGE_KEY) : memoryFallback.get(STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE, draft: { ...EMPTY_STATE.draft } };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...EMPTY_STATE, draft: { ...EMPTY_STATE.draft } };
    }
    return {
      locale: ['en', 'hi', 'mr'].includes(parsed.locale) ? parsed.locale : 'en',
      doneIds: Array.isArray(parsed.doneIds) ? parsed.doneIds.filter((x) => typeof x === 'string') : [],
      draft: {
        ...EMPTY_STATE.draft,
        ...(parsed.draft && typeof parsed.draft === 'object' ? parsed.draft : {}),
      },
      userNotes: Array.isArray(parsed.userNotes) ? parsed.userNotes : [],
      reviewerNotes: Array.isArray(parsed.reviewerNotes) ? parsed.reviewerNotes : [],
      customRecords: Array.isArray(parsed.customRecords) ? parsed.customRecords : [],
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    };
  } catch {
    return { ...EMPTY_STATE, draft: { ...EMPTY_STATE.draft } };
  }
}

export function saveWorkspaceState(state) {
  try {
    const payload = JSON.stringify({
      ...state,
      savedAt: new Date().toISOString().slice(0, 10),
    });
    const store = getStorage();
    if (store) {
      store.setItem(STORAGE_KEY, payload);
    } else {
      memoryFallback.set(STORAGE_KEY, payload);
    }
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState() {
  try {
    const store = getStorage();
    if (store) {
      store.removeItem(STORAGE_KEY);
    }
    memoryFallback.delete(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
