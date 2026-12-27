import { redactSensitiveText } from './privacy.js';

export const WORKSPACE_STORAGE_KEY = 'chs_bus_route_permit_consultation_v1';
export const DRAFT_STORAGE_KEY = 'chs_bus_route_permit_draft_v1';

const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = `${WORKSPACE_STORAGE_KEY}__probe`;
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readKey(key) {
  const storage = getStorage();
  try {
    return storage ? storage.getItem(key) : memoryStore.get(key) || null;
  } catch {
    return null;
  }
}

function writeKey(key, value) {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(key, value);
      return true;
    } catch {
      memoryStore.set(key, value);
      return false;
    }
  }
  memoryStore.set(key, value);
  return true;
}

function removeKey(key) {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
  memoryStore.delete(key);
}

export function loadWorkspaceState(fallback) {
  const raw = readKey(WORKSPACE_STORAGE_KEY);
  if (!raw) return { ...fallback, recovered: false };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...fallback, recovered: false };
    }
    return {
      records: Array.isArray(parsed.records) ? parsed.records : fallback.records,
      reviewerNotes: Array.isArray(parsed.reviewerNotes)
        ? parsed.reviewerNotes
        : fallback.reviewerNotes,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallback.auditLog,
      recovered: true,
    };
  } catch {
    return { ...fallback, recovered: false };
  }
}

export function saveWorkspaceState(state) {
  const payload = JSON.stringify({
    savedAt: new Date().toISOString(),
    records: Array.isArray(state?.records) ? state.records : [],
    reviewerNotes: Array.isArray(state?.reviewerNotes) ? state.reviewerNotes : [],
    auditLog: Array.isArray(state?.auditLog) ? state.auditLog : [],
  });
  return writeKey(WORKSPACE_STORAGE_KEY, payload);
}

export function clearWorkspaceState() {
  removeKey(WORKSPACE_STORAGE_KEY);
}

export function loadCitizenDraft() {
  const raw = readKey(DRAFT_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const hasContent =
      (Array.isArray(parsed.completedSteps) && parsed.completedSteps.length > 0) ||
      (Array.isArray(parsed.checkedEvidence) && parsed.checkedEvidence.length > 0) ||
      (typeof parsed.userNotes === 'string' && parsed.userNotes.trim().length > 0) ||
      (typeof parsed.selectedNoticeId === 'string' && parsed.selectedNoticeId.length > 0);
    if (!hasContent) return null;
    return {
      selectedNoticeId:
        typeof parsed.selectedNoticeId === 'string' ? parsed.selectedNoticeId : '',
      completedSteps: Array.isArray(parsed.completedSteps) ? parsed.completedSteps : [],
      checkedEvidence: Array.isArray(parsed.checkedEvidence) ? parsed.checkedEvidence : [],
      userNotes:
        typeof parsed.userNotes === 'string'
          ? redactSensitiveText(parsed.userNotes, { max: 1200 }).text
          : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveCitizenDraft(draft) {
  const redactedNotes = redactSensitiveText(draft?.userNotes || '', { max: 1200 });
  const payload = JSON.stringify({
    savedAt: new Date().toISOString(),
    selectedNoticeId: typeof draft?.selectedNoticeId === 'string' ? draft.selectedNoticeId : '',
    completedSteps: Array.isArray(draft?.completedSteps) ? draft.completedSteps : [],
    checkedEvidence: Array.isArray(draft?.checkedEvidence) ? draft.checkedEvidence : [],
    userNotes: redactedNotes.text,
  });
  const saved = writeKey(DRAFT_STORAGE_KEY, payload);
  return { saved, wasRedacted: redactedNotes.wasRedacted, cleanNotes: redactedNotes.text };
}

export function clearCitizenDraft() {
  removeKey(DRAFT_STORAGE_KEY);
}
