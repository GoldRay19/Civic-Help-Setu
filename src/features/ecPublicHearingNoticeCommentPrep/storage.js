import { maskReferenceCode, redactEcSensitiveText } from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const STORAGE_KEY = 'chs_ec_public_hearing_prep_v1';

let memoryFallback = null;

export function createEmptyState() {
  return {
    version: 1,
    checkedDocIds: [],
    commentDrafts: [],
    correctionReports: [],
    lastPreferences: {
      stateId: 'maharashtra',
      localBodyType: 'gram_panchayat',
      projectCategory: 'unknown',
      trackId: 'written_comment',
    },
  };
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted browser context: fall back to in-memory state.
  }
  return null;
}

function normalizeState(parsed) {
  const empty = createEmptyState();
  if (!parsed || typeof parsed !== 'object') return empty;
  const checkedDocIds = Array.isArray(parsed.checkedDocIds)
    ? [...new Set(parsed.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 100))]
    : [];
  const commentDrafts = Array.isArray(parsed.commentDrafts)
    ? parsed.commentDrafts
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .slice(0, 30)
        .map((item) => ({
          id: sanitizePlainText(item.id, { max: 80, multiline: false }),
          createdAt: sanitizePlainText(item.createdAt, { max: 40, multiline: false }),
          stateId: sanitizePlainText(item.stateId, { max: 60, multiline: false }),
          localBodyType: sanitizePlainText(item.localBodyType, { max: 40, multiline: false }),
          projectCategory: sanitizePlainText(item.projectCategory, { max: 40, multiline: false }),
          topic: sanitizePlainText(item.topic, { max: 60, multiline: false }),
          submissionMode: item.submissionMode === 'collective' ? 'collective' : 'individual_minimized',
          documentRef: redactEcSensitiveText(item.documentRef, { max: 200, multiline: false }),
          pageOrSection: sanitizePlainText(item.pageOrSection, { max: 80, multiline: false }),
          maskedProposalRef: maskReferenceCode(item.maskedProposalRef),
          concern: redactEcSensitiveText(item.concern, { max: 1200, multiline: true }),
          question: redactEcSensitiveText(item.question, { max: 800, multiline: true }),
          evidenceNote: redactEcSensitiveText(item.evidenceNote, { max: 600, multiline: true }),
          redactionApplied: Boolean(item.redactionApplied),
        }))
    : [];
  const correctionReports = Array.isArray(parsed.correctionReports)
    ? parsed.correctionReports
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .slice(0, 30)
        .map((item) => ({
          id: sanitizePlainText(item.id, { max: 80, multiline: false }),
          createdAt: sanitizePlainText(item.createdAt, { max: 40, multiline: false }),
          sourceId: sanitizePlainText(item.sourceId, { max: 80, multiline: false }),
          issueType: sanitizePlainText(item.issueType, { max: 60, multiline: false }),
          description: redactEcSensitiveText(item.description, { max: 600, multiline: true }),
          evidenceUrl: sanitizePlainText(item.evidenceUrl, { max: 500, multiline: false }),
        }))
    : [];
  const prefs = parsed.lastPreferences && typeof parsed.lastPreferences === 'object'
    ? {
        stateId: sanitizePlainText(parsed.lastPreferences.stateId || empty.lastPreferences.stateId, { max: 60, multiline: false }),
        localBodyType: sanitizePlainText(parsed.lastPreferences.localBodyType || empty.lastPreferences.localBodyType, { max: 40, multiline: false }),
        projectCategory: sanitizePlainText(parsed.lastPreferences.projectCategory || empty.lastPreferences.projectCategory, { max: 40, multiline: false }),
        trackId: sanitizePlainText(parsed.lastPreferences.trackId || empty.lastPreferences.trackId, { max: 40, multiline: false }),
      }
    : empty.lastPreferences;

  return {
    version: 1,
    checkedDocIds,
    commentDrafts,
    correctionReports,
    lastPreferences: prefs,
  };
}

export function loadLocalState() {
  const storage = getStorage();
  if (!storage) {
    return memoryFallback ? normalizeState(memoryFallback) : createEmptyState();
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createEmptyState();
  }
}

export function saveLocalState(nextState) {
  const safe = normalizeState(nextState);
  memoryFallback = safe;
  const storage = getStorage();
  if (!storage) {
    return { persisted: false, mode: 'memory', state: safe };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(safe));
    return { persisted: true, mode: 'localStorage', state: safe };
  } catch {
    return { persisted: false, mode: 'memory', state: safe };
  }
}

export function clearLocalState() {
  memoryFallback = createEmptyState();
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage deletion failures.
  }
}
