import {
  SCHEMA_VERSION,
  isValidIsoDate,
  isValidReviewState,
  isValidReviewerRole,
} from './schema.js';
import { sanitizeActorAlias, scrubSensitiveText } from './privacy.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

export const STORAGE_KEY = 'chs_civic_service_data_freshness_audit_v1';

export function createEmptyAuditState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    reviewDecisions: {},
    evidenceSnapshots: [],
    correctionDrafts: [],
    checkedChecklistIds: [],
    auditLog: [],
  };
}

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizePersistedState(raw) {
  const base = createEmptyAuditState();
  if (!raw || typeof raw !== 'object') return base;

  if (raw.reviewDecisions && typeof raw.reviewDecisions === 'object') {
    for (const [id, entry] of Object.entries(raw.reviewDecisions)) {
      if (!entry || typeof entry !== 'object') continue;
      if (!isValidReviewState(entry.status)) continue;
      const safeId = sanitizePlainText(id, { max: 100, multiline: false });
      if (!safeId) continue;
      base.reviewDecisions[safeId] = {
        status: entry.status,
        reviewerRole: isValidReviewerRole(entry.reviewerRole) ? entry.reviewerRole : 'auditor',
        reviewerAlias: sanitizeActorAlias(entry.reviewerAlias),
        rationale: scrubSensitiveText(entry.rationale || '', { max: 800 }).text,
        verifiedSourceUrl: safeHttpUrl(entry.verifiedSourceUrl || ''),
        decidedAt: isValidIsoDate(entry.decidedAt) ? entry.decidedAt : '',
        warningOverridden: Boolean(entry.warningOverridden),
      };
    }
  }

  if (Array.isArray(raw.evidenceSnapshots)) {
    base.evidenceSnapshots = raw.evidenceSnapshots
      .slice(0, 100)
      .filter((s) => s && typeof s === 'object' && s.id && s.itemId)
      .map((s) => ({
        id: sanitizePlainText(s.id, { max: 80, multiline: false }),
        itemId: sanitizePlainText(s.itemId, { max: 100, multiline: false }),
        ruleId: sanitizePlainText(s.ruleId || '', { max: 100, multiline: false }),
        jurisdictionCode: sanitizePlainText(s.jurisdictionCode || '', { max: 20, multiline: false }),
        sourceUrl: safeHttpUrl(s.sourceUrl || ''),
        snapshotDate: isValidIsoDate(s.snapshotDate) ? s.snapshotDate : '',
        checkOutcome: sanitizePlainText(s.checkOutcome || 'not_checked', { max: 30, multiline: false }),
        httpStatus:
          s.httpStatus === null || s.httpStatus === undefined || s.httpStatus === ''
            ? null
            : Number.isFinite(Number(s.httpStatus))
              ? Number(s.httpStatus)
              : null,
        checksumNote: sanitizePlainText(s.checksumNote || '', { max: 120, multiline: false }),
        excerpt: scrubSensitiveText(s.excerpt || '', { max: 1000 }).text,
        capturedByAlias: sanitizeActorAlias(s.capturedByAlias),
        redactedCount: Number.isFinite(Number(s.redactedCount)) ? Number(s.redactedCount) : 0,
      }));
  }

  if (Array.isArray(raw.correctionDrafts)) {
    base.correctionDrafts = raw.correctionDrafts
      .slice(0, 50)
      .filter((d) => d && typeof d === 'object' && d.id)
      .map((d) => ({
        id: sanitizePlainText(d.id, { max: 80, multiline: false }),
        jurisdictionCode: sanitizePlainText(d.jurisdictionCode || '', { max: 20, multiline: false }),
        serviceId: sanitizePlainText(d.serviceId || '', { max: 100, multiline: false }),
        issueType: sanitizePlainText(d.issueType || 'stale', { max: 40, multiline: false }),
        sourceUrl: safeHttpUrl(d.sourceUrl || ''),
        summary: scrubSensitiveText(d.summary || '', { max: 800 }).text,
        createdAt: isValidIsoDate(d.createdAt) ? d.createdAt : '',
      }));
  }

  if (Array.isArray(raw.checkedChecklistIds)) {
    base.checkedChecklistIds = Array.from(
      new Set(
        raw.checkedChecklistIds
          .map((id) => sanitizePlainText(id, { max: 100, multiline: false }))
          .filter(Boolean),
      ),
    ).slice(0, 200);
  }

  if (Array.isArray(raw.auditLog)) {
    base.auditLog = raw.auditLog
      .slice(0, 120)
      .filter((e) => e && typeof e === 'object' && e.id && e.action)
      .map((e) => ({
        id: sanitizePlainText(e.id, { max: 80, multiline: false }),
        action: sanitizePlainText(e.action, { max: 60, multiline: false }),
        targetId: sanitizePlainText(e.targetId || '', { max: 100, multiline: false }),
        summary: scrubSensitiveText(e.summary || '', { max: 300, multiline: false }).text,
        actorAlias: sanitizeActorAlias(e.actorAlias),
        timestamp: sanitizePlainText(e.timestamp || '', { max: 40, multiline: false }),
      }));
  }

  return base;
}

export function loadAuditState(storageOverride = null) {
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { state: createEmptyAuditState(), mode: 'memory', error: '' };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyAuditState(), mode: 'localStorage', error: '' };
    }
    const parsed = JSON.parse(raw);
    return {
      state: normalizePersistedState(parsed),
      mode: 'localStorage',
      error: '',
    };
  } catch {
    return {
      state: createEmptyAuditState(),
      mode: 'memory',
      error: 'Saved local audit data could not be parsed and was safely reset in memory.',
    };
  }
}

export function saveAuditState(nextState, storageOverride = null) {
  const normalized = normalizePersistedState(nextState);
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { state: normalized, mode: 'memory', saved: false, error: '' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { state: normalized, mode: 'localStorage', saved: true, error: '' };
  } catch {
    return {
      state: normalized,
      mode: 'memory',
      saved: false,
      error: 'Browser storage is unavailable or full. Changes remain active in this tab only.',
    };
  }
}

export function clearAuditState(storageOverride = null) {
  const empty = createEmptyAuditState();
  const storage = getSafeStorage(storageOverride);
  if (!storage) {
    return { state: empty, mode: 'memory', cleared: true };
  }
  try {
    storage.removeItem(STORAGE_KEY);
    return { state: empty, mode: 'localStorage', cleared: true };
  } catch {
    return { state: empty, mode: 'memory', cleared: false };
  }
}
