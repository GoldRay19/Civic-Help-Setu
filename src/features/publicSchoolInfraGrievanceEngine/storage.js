/**
 * Opt-in, consent-gated local persistence for the Public School Infrastructure
 * Grievance and Authority Mapping Engine (#7496).
 *
 * Pre-redacts all text fields before saving, keeps unverified community reports
 * in a dedicated array structurally separated from the official catalog, and
 * falls back cleanly during SSR or restricted storage environments.
 */

import { maskReferenceCode, redactSchoolInfraText } from './privacy.js';

export const STORAGE_KEY = 'chs_public_school_infra_grievance_v1';
export const STORAGE_SCHEMA_VERSION = 1;

let memoryFallback = null;

export function createEmptyState() {
  return {
    version: STORAGE_SCHEMA_VERSION,
    consentToPersist: false,
    updatedAt: null,
    draft: {
      jurisdictionId: 'maharashtra',
      schoolTypeId: 'state_govt_rural',
      issueCategoryId: 'structural_safety',
      severityId: 'service_unavailable',
      observedOn: '',
      zoneLabel: '',
      referenceCode: '',
      summary: '',
    },
    checklistDoneIds: [],
    communityReports: [],
    correctionNotes: [],
  };
}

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

function sanitizeDraft(rawDraft = {}) {
  const base = createEmptyState().draft;
  return {
    jurisdictionId: typeof rawDraft.jurisdictionId === 'string' ? rawDraft.jurisdictionId : base.jurisdictionId,
    schoolTypeId: typeof rawDraft.schoolTypeId === 'string' ? rawDraft.schoolTypeId : base.schoolTypeId,
    issueCategoryId: typeof rawDraft.issueCategoryId === 'string' ? rawDraft.issueCategoryId : base.issueCategoryId,
    severityId: typeof rawDraft.severityId === 'string' ? rawDraft.severityId : base.severityId,
    observedOn: typeof rawDraft.observedOn === 'string' ? rawDraft.observedOn.slice(0, 10) : '',
    zoneLabel: redactSchoolInfraText(rawDraft.zoneLabel || '', { max: 120, multiline: false }),
    referenceCode: maskReferenceCode(rawDraft.referenceCode || ''),
    summary: redactSchoolInfraText(rawDraft.summary || '', { max: 1200, multiline: true }),
  };
}

function sanitizeCommunityReports(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object')
    .slice(0, 30)
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id.slice(0, 48) : `COMM-LOCAL-${idx + 1}`,
      recordKind: 'community_report',
      verificationState: 'unverified_community_report',
      isOfficial: false,
      jurisdictionId: typeof item.jurisdictionId === 'string' ? item.jurisdictionId : 'unlisted',
      issueCategoryId: typeof item.issueCategoryId === 'string' ? item.issueCategoryId : 'structural_safety',
      schoolTypeId: typeof item.schoolTypeId === 'string' ? item.schoolTypeId : 'state_govt_rural',
      observedOn: typeof item.observedOn === 'string' ? item.observedOn.slice(0, 10) : '',
      zoneLabel: redactSchoolInfraText(item.zoneLabel || '', { max: 120, multiline: false }),
      summary: redactSchoolInfraText(item.summary || '', { max: 600, multiline: true }),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt.slice(0, 32) : '',
      isDemoExample: false,
    }));
}

function sanitizeCorrectionNotes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object')
    .slice(0, 20)
    .map((item, idx) => ({
      id: typeof item.id === 'string' ? item.id.slice(0, 48) : `CORR-${idx + 1}`,
      issueType: typeof item.issueType === 'string' ? item.issueType : 'outdated_rule',
      detail: redactSchoolInfraText(item.detail || '', { max: 500, multiline: true }),
      suggestedOfficialUrl: typeof item.suggestedOfficialUrl === 'string' ? item.suggestedOfficialUrl.slice(0, 300) : '',
      savedAt: typeof item.savedAt === 'string' ? item.savedAt.slice(0, 32) : '',
      sentStatus: 'unsent_local_note',
    }));
}

export function loadPersistedState() {
  const storage = getStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallback;
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== STORAGE_SCHEMA_VERSION || parsed.consentToPersist !== true) {
      return createEmptyState();
    }
    return {
      version: STORAGE_SCHEMA_VERSION,
      consentToPersist: true,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      draft: sanitizeDraft(parsed.draft),
      checklistDoneIds: Array.isArray(parsed.checklistDoneIds)
        ? parsed.checklistDoneIds.filter((x) => typeof x === 'string').slice(0, 60)
        : [],
      communityReports: sanitizeCommunityReports(parsed.communityReports),
      correctionNotes: sanitizeCorrectionNotes(parsed.correctionNotes),
    };
  } catch {
    return createEmptyState();
  }
}

export function savePersistedState(state) {
  const storage = getStorage();
  if (!state || state.consentToPersist !== true) {
    purgePersistedState();
    return false;
  }
  const safePayload = {
    version: STORAGE_SCHEMA_VERSION,
    consentToPersist: true,
    updatedAt: new Date().toISOString(),
    draft: sanitizeDraft(state.draft),
    checklistDoneIds: Array.isArray(state.checklistDoneIds)
      ? state.checklistDoneIds.filter((x) => typeof x === 'string').slice(0, 60)
      : [],
    communityReports: sanitizeCommunityReports(state.communityReports),
    correctionNotes: sanitizeCorrectionNotes(state.correctionNotes),
  };
  const serialized = JSON.stringify(safePayload);
  try {
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    } else {
      memoryFallback = serialized;
    }
    return true;
  } catch {
    memoryFallback = serialized;
    return false;
  }
}

export function purgePersistedState() {
  memoryFallback = null;
  const storage = getStorage();
  try {
    if (storage) storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
