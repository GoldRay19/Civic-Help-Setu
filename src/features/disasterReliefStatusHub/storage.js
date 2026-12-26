import { sanitizePlainText } from '../../utils/safeContent';
import {
  DOCUMENT_CATALOG,
  DOCUMENT_STATUS_OPTIONS,
  DRAFT_SCHEMA_VERSION,
  createBlankDraft,
  hasSensitiveDraftContent,
  validateDraft,
} from './engine';

export const STORAGE_KEY = 'civic.disasterReliefStatusHub.v1';

const VALID_DOC_STATUSES = new Set(DOCUMENT_STATUS_OPTIONS.map((o) => o.id));
const VALID_INSPECTION_STATUSES = new Set(['requested', 'scheduled', 'completed']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const memoryFallback = {
  drafts: [],
  activeId: null,
};

function safeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function cleanText(value, max, multiline = false) {
  return sanitizePlainText(typeof value === 'string' ? value : '', { max, multiline });
}

function sanitizeDocuments(rawDocs) {
  const out = {};
  if (!rawDocs || typeof rawDocs !== 'object' || Array.isArray(rawDocs)) return out;
  for (const key of Object.keys(rawDocs)) {
    if (!Object.prototype.hasOwnProperty.call(DOCUMENT_CATALOG, key)) continue;
    const val = rawDocs[key];
    if (typeof val === 'string' && VALID_DOC_STATUSES.has(val)) {
      out[key] = val;
    }
  }
  return out;
}

function sanitizeLogEntries(rawList, kind) {
  if (!Array.isArray(rawList)) return [];
  const prefix = kind === 'upd' ? 'upd' : kind === 'ins' ? 'ins' : 'not';
  return rawList
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .slice(0, 100)
    .map((item, idx) => {
      const id = cleanText(item.id, 64) || `${prefix}-${idx + 1}`;
      const date = cleanText(item.date, 16);
      const reference = cleanText(item.reference, 60);
      if (kind === 'upd') {
        return {
          id,
          date,
          reference,
          summary: cleanText(item.summary, 240),
          writtenCopy: Boolean(item.writtenCopy),
        };
      }
      if (kind === 'ins') {
        const status = VALID_INSPECTION_STATUSES.has(item.status) ? item.status : 'requested';
        return {
          id,
          date,
          office: cleanText(item.office, 100),
          reference,
          status,
        };
      }
      return {
        id,
        date,
        dueDate: cleanText(item.dueDate, 16),
        reference,
        summary: cleanText(item.summary, 240),
        resolved: Boolean(item.resolved),
      };
    });
}

export function sanitizeDraft(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const base = createBlankDraft({
    districtId: typeof raw.districtId === 'string' ? raw.districtId : undefined,
    pathway: typeof raw.pathway === 'string' ? raw.pathway : undefined,
    channelType: typeof raw.channelType === 'string' ? raw.channelType : undefined,
  });

  return {
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : base.schemaVersion,
    id: cleanText(raw.id, 80) || base.id,
    title: cleanText(raw.title, 120),
    districtId: cleanText(raw.districtId, 40) || base.districtId,
    pathway: cleanText(raw.pathway, 40) || base.pathway,
    channelType: cleanText(raw.channelType, 40) || base.channelType,
    applicationRef: cleanText(raw.applicationRef, 60),
    applicationStatus: cleanText(raw.applicationStatus, 40) || base.applicationStatus,
    incidentDate: cleanText(raw.incidentDate, 16),
    applicationDate: cleanText(raw.applicationDate, 16),
    citedSchemeOrderRef: cleanText(raw.citedSchemeOrderRef, 80),
    applicantMode: raw.applicantMode === 'joint' ? 'joint' : 'single',
    jointApplicantCount:
      Number.isInteger(Number(raw.jointApplicantCount)) && Number(raw.jointApplicantCount) >= 1
        ? Math.min(20, Number(raw.jointApplicantCount))
        : 1,
    jointConsentStatus: cleanText(raw.jointConsentStatus, 40) || base.jointConsentStatus,
    ownershipShareStatus: cleanText(raw.ownershipShareStatus, 40) || base.ownershipShareStatus,
    hasDuplicateIndividualRef: Boolean(raw.hasDuplicateIndividualRef),
    hasDeceasedCoOwner: Boolean(raw.hasDeceasedCoOwner),
    surveyStage: cleanText(raw.surveyStage, 40) || base.surveyStage,
    surveyDate: cleanText(raw.surveyDate, 16),
    surveyRef: cleanText(raw.surveyRef, 60),
    surveyPathwayRecorded: cleanText(raw.surveyPathwayRecorded, 40),
    reportedSeverity: cleanText(raw.reportedSeverity, 32) || base.reportedSeverity,
    surveySeverity: cleanText(raw.surveySeverity, 32) || base.surveySeverity,
    reportedUnitCount:
      Number.isFinite(Number(raw.reportedUnitCount)) && Number(raw.reportedUnitCount) >= 1
        ? Math.min(100, Math.floor(Number(raw.reportedUnitCount)))
        : 1,
    surveyUnitCount:
      raw.surveyUnitCount === '' || raw.surveyUnitCount === null || raw.surveyUnitCount === undefined
        ? ''
        : cleanText(String(raw.surveyUnitCount), 12),
    documents: sanitizeDocuments(raw.documents),
    statusUpdates: sanitizeLogEntries(raw.statusUpdates, 'upd'),
    inspectionRequests: sanitizeLogEntries(raw.inspectionRequests, 'ins'),
    correctionNotices: sanitizeLogEntries(raw.correctionNotices, 'not'),
    privateNotes: cleanText(raw.privateNotes, 1000, true),
    updatedAt: cleanText(raw.updatedAt, 40) || new Date().toISOString(),
  };
}

export function loadDraftStore() {
  const store = safeStorage();
  if (!store) {
    return {
      drafts: [...memoryFallback.drafts],
      activeId: memoryFallback.activeId,
      storageAvailable: false,
      warning: 'Offline browser storage is unavailable on this device.',
    };
  }
  const raw = store.getItem(STORAGE_KEY);
  if (!raw) {
    return { drafts: [], activeId: null, storageAvailable: true, warning: '' };
  }
  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      parsed.schemaVersion !== DRAFT_SCHEMA_VERSION ||
      !Array.isArray(parsed.drafts)
    ) {
      return {
        drafts: [],
        activeId: null,
        storageAvailable: true,
        warning: 'Saved offline data used an outdated format and was ignored. Your other browser data was not changed.',
      };
    }
    const validDrafts = parsed.drafts
      .map((item) => sanitizeDraft(item))
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          !hasSensitiveDraftContent(item) &&
          validateDraft(item).length === 0,
      );
    const activeId = validDrafts.some((d) => d.id === parsed.activeId)
      ? parsed.activeId
      : validDrafts[0]?.id || null;
    const droppedCount = parsed.drafts.length - validDrafts.length;
    memoryFallback.drafts = validDrafts;
    memoryFallback.activeId = activeId;
    return {
      drafts: validDrafts,
      activeId,
      storageAvailable: true,
      warning:
        droppedCount > 0
          ? `${droppedCount} unreadable or invalid draft(s) were skipped during offline load.`
          : '',
    };
  } catch {
    return {
      drafts: [],
      activeId: null,
      storageAvailable: true,
      warning: 'Could not read saved offline drafts. Starting with a fresh workspace.',
    };
  }
}

export function saveDraftStore(drafts, activeId) {
  const safeList = Array.isArray(drafts) ? drafts.map((d) => sanitizeDraft(d)).filter(Boolean) : [];
  if (safeList.some((d) => hasSensitiveDraftContent(d))) {
    return {
      ok: false,
      blockedSensitive: true,
      storageAvailable: Boolean(safeStorage()),
      message: 'Offline save paused: remove bank credentials, OTPs, or personal identifiers first.',
    };
  }

  memoryFallback.drafts = safeList;
  memoryFallback.activeId = activeId;

  const store = safeStorage();
  if (!store) {
    return {
      ok: false,
      blockedSensitive: false,
      storageAvailable: false,
      message: 'Offline browser storage is unavailable.',
    };
  }
  try {
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: DRAFT_SCHEMA_VERSION,
        activeId,
        savedAt: new Date().toISOString(),
        drafts: safeList,
      }),
    );
    return {
      ok: true,
      blockedSensitive: false,
      storageAvailable: true,
      message: 'Saved offline on this device.',
    };
  } catch {
    return {
      ok: false,
      blockedSensitive: false,
      storageAvailable: true,
      message: 'Device storage is full or blocked. Download a JSON backup instead.',
    };
  }
}

export function clearDraftStore() {
  memoryFallback.drafts = [];
  memoryFallback.activeId = null;
  const store = safeStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}

export function parseImportedDraft(jsonText) {
  if (typeof jsonText !== 'string' || jsonText.length === 0 || jsonText.length > 65536) {
    return { ok: false, error: 'Backup file is empty or exceeds the 64 KB safety limit.' };
  }
  if (/"(?:__proto__|constructor|prototype)"\s*:/.test(jsonText)) {
    return { ok: false, error: 'Unsupported prototype key in backup.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Backup file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file must contain a single draft object.' };
  }

  const allowedKeys = Object.keys(createBlankDraft());
  const keys = Object.getOwnPropertyNames(parsed);
  if (keys.some((k) => FORBIDDEN_KEYS.has(k))) {
    return { ok: false, error: 'Unsupported prototype key in backup.' };
  }
  const unknownKeys = keys.filter((k) => !allowedKeys.includes(k));
  if (unknownKeys.length > 0) {
    return { ok: false, error: `Unsupported fields in backup: ${unknownKeys.join(', ')}.` };
  }

  const candidate = sanitizeDraft({
    ...createBlankDraft(),
    ...parsed,
    updatedAt: new Date().toISOString(),
  });
  if (!candidate) {
    return { ok: false, error: 'Backup file could not be normalized.' };
  }
  const errors = validateDraft(candidate);
  if (errors.length > 0) {
    return { ok: false, error: errors[0] };
  }
  return { ok: true, draft: candidate };
}

export function downloadTextFile(content, filename, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
