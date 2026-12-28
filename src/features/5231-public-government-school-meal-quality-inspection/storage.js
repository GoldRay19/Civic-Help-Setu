/**
 * Storage & lifecycle mutation layer for the Public Government School Meal Quality
 * Inspection and Corrective Action Register (#5231).
 *
 * - Node-ESM compatible (reusable by Vercel serverless handlers & tests).
 * - Browser persistence uses `safeStorageWrite` under allowlisted key
 *   `chs_school_meal_inspection_register_v1` with per-user isolation and
 *   in-memory fallback for SSR / restricted storage contexts.
 * - Never mutates records in place; preserves chronological changeHistory and
 *   previous version snapshots.
 */

import {
  RECORD_TIERS,
  RECORD_TYPES,
  JURISDICTIONS,
  AUTHORITIES,
  INSPECTION_STATUSES,
  DEFAULT_SOURCE_URLS,
  REQUIRED_FIELDS,
  EVENT_TYPES,
  FRESHNESS_WINDOWS_DAYS,
  VALID_STATUS_TRANSITIONS,
  generateStableId,
  validateInspectionDate,
  isAuthorityValidForJurisdiction,
  validateSourceUrl,
  detectSensitiveData,
  sanitizeText,
} from './catalog.js';
import { safeStorageWrite } from '../../services/sensitiveStorageGuardService.js';

export const STORAGE_KEY = 'chs_school_meal_inspection_register_v1';
export const SCHEMA_VERSION = 1;

const memoryFallbackStore = new Map();

export function todayUtc(referenceDate = new Date()) {
  const dt = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(dt.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return dt.toISOString().slice(0, 10);
}

/**
 * Resolves the browser storage envelope key for a user/guest without overwriting sibling users.
 */
function resolveScopeId(userId) {
  const clean = typeof userId === 'string' && userId.trim() ? userId.trim() : 'guest';
  return clean.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'guest';
}

function getBrowserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted storage context
  }
  return null;
}

/**
 * Loads per-user persisted register workspace state (custom drafts, local reminders,
 * private evidence metadata, consent flag) safely with schema checking.
 */
export function loadLocalRegisterWorkspace(userId = 'guest') {
  const scope = resolveScopeId(userId);
  const storage = getBrowserStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallbackStore.get(STORAGE_KEY) || null;
    if (!raw) return { data: null, storageMode: storage ? 'localStorage' : 'memory', versionMismatch: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { data: null, storageMode: storage ? 'localStorage' : 'memory', versionMismatch: false };
    }
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      return { data: null, storageMode: storage ? 'localStorage' : 'memory', versionMismatch: true };
    }
    const scoped = parsed.scopes?.[scope] || null;
    return {
      data: scoped,
      storageMode: storage ? 'localStorage' : 'memory',
      versionMismatch: false,
    };
  } catch {
    return { data: null, storageMode: storage ? 'localStorage' : 'memory', versionMismatch: false };
  }
}

/**
 * Saves per-user register workspace state via `safeStorageWrite` leak guard.
 */
export function saveLocalRegisterWorkspace(userId = 'guest', payload = {}) {
  const scope = resolveScopeId(userId);
  const storage = getBrowserStorage();
  let existingEnvelope = { schemaVersion: SCHEMA_VERSION, scopes: {} };

  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallbackStore.get(STORAGE_KEY) || null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schemaVersion === SCHEMA_VERSION && parsed.scopes && typeof parsed.scopes === 'object') {
        existingEnvelope = parsed;
      }
    }
  } catch {
    // Reset malformed envelope
  }

  // Strip any accidental raw byte fields from private evidence items before saving
  const sanitizedEvidence = Array.isArray(payload.privateEvidence)
    ? payload.privateEvidence.map((item) => {
        const meta = { ...(item || {}) };
        delete meta.previewUrl;
        delete meta.dataUrl;
        delete meta.rawBytes;
        return meta;
      })
    : [];

  const nextScopePayload = {
    updatedAt: new Date().toISOString(),
    customRecords: Array.isArray(payload.customRecords) ? payload.customRecords : [],
    userReminders: Array.isArray(payload.userReminders) ? payload.userReminders : [],
    checklistDone: Array.isArray(payload.checklistDone) ? payload.checklistDone : [],
    privateEvidence: sanitizedEvidence,
  };

  const nextEnvelope = {
    schemaVersion: SCHEMA_VERSION,
    scopes: {
      ...existingEnvelope.scopes,
      [scope]: nextScopePayload,
    },
  };

  if (!storage) {
    memoryFallbackStore.set(STORAGE_KEY, JSON.stringify(nextEnvelope));
    return { ok: true, storageMode: 'memory' };
  }

  const ok = safeStorageWrite(STORAGE_KEY, nextEnvelope, storage);
  if (!ok) {
    return {
      ok: false,
      storageMode: 'localStorage',
      reason: 'Blocked by browser storage leak guard or storage quota.',
    };
  }
  return { ok: true, storageMode: 'localStorage' };
}

/**
 * Clears one user/guest scope from local register storage.
 */
export function clearLocalRegisterWorkspace(userId = 'guest') {
  const scope = resolveScopeId(userId);
  const storage = getBrowserStorage();
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : memoryFallbackStore.get(STORAGE_KEY) || null;
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    if (!parsed?.scopes) return true;
    const nextScopes = { ...parsed.scopes };
    delete nextScopes[scope];
    const nextEnvelope = { schemaVersion: SCHEMA_VERSION, scopes: nextScopes };
    if (storage) {
      return safeStorageWrite(STORAGE_KEY, nextEnvelope, storage);
    }
    memoryFallbackStore.set(STORAGE_KEY, JSON.stringify(nextEnvelope));
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates a baseline empty inspection record with consistent jurisdiction -> source URL defaults.
 */
export function createEmptyRecord(stateOverride = {}) {
  const now = new Date().toISOString();
  const jurisdiction = stateOverride.jurisdiction || 'IN';
  const authority = stateOverride.authority || 'IN_FSSAI';
  const pubRaw = stateOverride.publicationDate;
  const pubCheck = pubRaw ? validateInspectionDate(pubRaw) : { valid: false };
  const safeDate = pubCheck.valid ? pubCheck.normalizedDate : todayUtc();
  const defaultUrl = DEFAULT_SOURCE_URLS[jurisdiction] || DEFAULT_SOURCE_URLS.IN || 'https://pmposhan.education.gov.in/';

  return {
    schemaVersion: SCHEMA_VERSION,
    version: stateOverride.version || 1,
    stableId:
      stateOverride.stableId ||
      generateStableId(jurisdiction, authority, safeDate, stateOverride.sequenceNumber),
    jurisdiction,
    locality: stateOverride.locality || '',
    authority,
    sourceUrl: stateOverride.sourceUrl !== undefined ? stateOverride.sourceUrl : defaultUrl,
    sourceTitle: stateOverride.sourceTitle || '',
    title: stateOverride.title || '',
    publicationDate: stateOverride.publicationDate !== undefined ? stateOverride.publicationDate : safeDate,
    dateSource: stateOverride.dateSource || 'Official publication date',
    lastVerified: stateOverride.lastVerified !== undefined ? stateOverride.lastVerified : now.slice(0, 10),
    lastVerifiedSource: stateOverride.lastVerifiedSource || 'Maintainer verification date',
    freshnessMaxDays: stateOverride.freshnessMaxDays || null,
    status: stateOverride.status || INSPECTION_STATUSES.DRAFT,
    recordTier: stateOverride.recordTier || RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: stateOverride.recordType || RECORD_TYPES.INSPECTION_SUMMARY,
    provenanceKind: stateOverride.provenanceKind || 'local_register_entry',

    inspectionNumber: stateOverride.inspectionNumber || '',
    mealType: stateOverride.mealType || 'mid-day meal',
    schoolLevel: stateOverride.schoolLevel || 'primary',
    numberOfStudents: stateOverride.numberOfStudents || 0,

    observations: Array.isArray(stateOverride.observations) ? stateOverride.observations : [],
    explanatoryGuidance: Array.isArray(stateOverride.explanatoryGuidance) ? stateOverride.explanatoryGuidance : [],
    foodSafetyIssues: Array.isArray(stateOverride.foodSafetyIssues) ? stateOverride.foodSafetyIssues : [],
    correctiveActions: Array.isArray(stateOverride.correctiveActions) ? stateOverride.correctiveActions : [],
    followUpVisits: Array.isArray(stateOverride.followUpVisits) ? stateOverride.followUpVisits : [],

    amendments: Array.isArray(stateOverride.amendments) ? stateOverride.amendments : [],
    supersedingRecordId: stateOverride.supersedingRecordId || null,
    supersedesRecordId: stateOverride.supersedesRecordId || null,
    referredRecords: Array.isArray(stateOverride.referredRecords) ? stateOverride.referredRecords : [],
    parentObservations: Array.isArray(stateOverride.parentObservations) ? stateOverride.parentObservations : [],
    previousVersions: Array.isArray(stateOverride.previousVersions) ? stateOverride.previousVersions : [],
    conflicts: Array.isArray(stateOverride.conflicts) ? stateOverride.conflicts : [],
    missingFields: Array.isArray(stateOverride.missingFields) ? stateOverride.missingFields : [],

    sourceReviewCadence: stateOverride.sourceReviewCadence || 'quarterly',
    moderationNotes: stateOverride.moderationNotes || '',
    changeHistory: Array.isArray(stateOverride.changeHistory) ? stateOverride.changeHistory : [],

    createdAt: stateOverride.createdAt || now,
    updatedAt: stateOverride.updatedAt || now,
    privateNotes: stateOverride.privateNotes || '',
  };
}

/**
 * Computes transparent missing-field warnings on a record.
 */
export function computeMissingFields(record) {
  const missing = [];
  if (!record?.locality || !String(record.locality).trim()) missing.push('locality');
  if (!record?.lastVerified) missing.push('lastVerified');
  if (!record?.sourceTitle) missing.push('sourceTitle');
  if (
    record?.recordTier === RECORD_TIERS.OFFICIAL_PUBLIC &&
    (!Array.isArray(record.observations) || record.observations.length === 0)
  ) {
    missing.push('observations');
  }
  if (
    Array.isArray(record?.correctiveActions) &&
    record.correctiveActions.length > 0 &&
    (!Array.isArray(record.followUpVisits) || record.followUpVisits.length === 0)
  ) {
    missing.push('followUpVisits');
  }
  return missing;
}

/**
 * Validates required fields, strict ISO dates, authority-jurisdiction mapping,
 * HTTPS source URL, corrective action owners/due dates, follow-up visits, and
 * child/personal PII safety across all public fields.
 */
export function validateRecord(record, { enforceAuthorityMapping = true } = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { isValid: false, errors: ['Record must be an object'] };
  }

  for (const field of REQUIRED_FIELDS) {
    if (!record[field] || (typeof record[field] === 'string' && !record[field].trim())) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (record.jurisdiction && !Object.hasOwn(JURISDICTIONS, record.jurisdiction)) {
    errors.push(`Invalid jurisdiction: ${record.jurisdiction}`);
  }

  if (record.authority && !Object.hasOwn(AUTHORITIES, record.authority)) {
    errors.push(`Invalid authority: ${record.authority}`);
  }

  if (
    enforceAuthorityMapping &&
    record.jurisdiction &&
    record.authority &&
    Object.hasOwn(JURISDICTIONS, record.jurisdiction) &&
    Object.hasOwn(AUTHORITIES, record.authority) &&
    !isAuthorityValidForJurisdiction(record.jurisdiction, record.authority)
  ) {
    errors.push(
      `Cross-jurisdiction mismatch: authority ${record.authority} is not mapped to jurisdiction ${record.jurisdiction}`
    );
  }

  if (record.sourceUrl) {
    const urlValidation = validateSourceUrl(record.sourceUrl);
    if (!urlValidation.valid) {
      errors.push(urlValidation.message);
    }
  }

  const pubValidation = validateInspectionDate(record.publicationDate);
  if (!pubValidation.valid) {
    errors.push(pubValidation.message);
  }

  if (record.lastVerified) {
    const verValidation = validateInspectionDate(record.lastVerified);
    if (!verValidation.valid) {
      errors.push(`Invalid last-verified date: ${verValidation.message}`);
    } else if (pubValidation.valid && verValidation.normalizedDate < pubValidation.normalizedDate) {
      errors.push('last-verified date cannot be before publication date');
    }
  }

  const validStatuses = Object.values(INSPECTION_STATUSES);
  if (record.status && !validStatuses.includes(record.status)) {
    errors.push(`Invalid status: ${record.status}`);
  }

  const validTiers = Object.values(RECORD_TIERS);
  if (record.recordTier && !validTiers.includes(record.recordTier)) {
    errors.push(`Invalid record tier: ${record.recordTier}`);
  }

  const validTypes = Object.values(RECORD_TYPES);
  if (record.recordType && !validTypes.includes(record.recordType)) {
    errors.push(`Invalid record type: ${record.recordType}`);
  }

  // Scan public text fields for child identity or personal PII
  const publicStringsToScan = [
    ['title', record.title],
    ['locality', record.locality],
    ['moderationNotes', record.moderationNotes],
  ];

  (record.observations || []).forEach((obs, idx) => {
    const text = typeof obs === 'string' ? obs : obs?.text || '';
    publicStringsToScan.push([`observation ${idx + 1}`, text]);
  });
  (record.parentObservations || []).forEach((obs, idx) => {
    publicStringsToScan.push([`community observation ${idx + 1}`, obs?.text || '']);
  });
  (record.followUpVisits || []).forEach((fu, idx) => {
    publicStringsToScan.push([`follow-up visit ${idx + 1} notes`, fu?.notes || '']);
  });

  for (const [label, value] of publicStringsToScan) {
    if (!value) continue;
    const findings = detectSensitiveData(String(value));
    if (findings.length > 0) {
      errors.push(
        `Sensitive data detected in ${label}: ${findings.map((f) => f.label).join(', ')}`
      );
    }
  }

  // Keep unverified community observations distinct from official records
  if (
    record.recordTier !== RECORD_TIERS.COMMUNITY_OBSERVATION &&
    Array.isArray(record.parentObservations) &&
    record.parentObservations.length > 0 &&
    record.status !== INSPECTION_STATUSES.COMMUNITY_FLAGGED
  ) {
    errors.push('Unverified parent/community observations must remain in COMMUNITY_OBSERVATION tier or COMMUNITY_FLAGGED status');
  }

  if (Array.isArray(record.correctiveActions)) {
    for (let i = 0; i < record.correctiveActions.length; i++) {
      const action = record.correctiveActions[i];
      if (!action?.owner || !String(action.owner).trim()) {
        errors.push(`Corrective action ${i + 1} missing owner`);
      } else {
        const ownerPii = detectSensitiveData(String(action.owner));
        if (ownerPii.length > 0) {
          errors.push(`Sensitive data detected in corrective action ${i + 1} owner: ${ownerPii.map((f) => f.label).join(', ')}`);
        }
      }
      if (!action?.dueDate) {
        errors.push(`Corrective action ${i + 1} missing due date`);
      } else {
        const dueDateValidation = validateInspectionDate(action.dueDate);
        if (!dueDateValidation.valid) {
          errors.push(`Corrective action ${i + 1} has invalid due date: ${dueDateValidation.message}`);
        }
      }
      if (action?.description) {
        const descPii = detectSensitiveData(String(action.description));
        if (descPii.length > 0) {
          errors.push(`Sensitive data detected in corrective action ${i + 1} description: ${descPii.map((f) => f.label).join(', ')}`);
        }
      }
    }
  }

  if (Array.isArray(record.followUpVisits)) {
    for (let i = 0; i < record.followUpVisits.length; i++) {
      const visit = record.followUpVisits[i];
      if (!visit?.date) {
        errors.push(`Follow-up visit ${i + 1} missing date`);
      } else {
        const visitDateCheck = validateInspectionDate(visit.date);
        if (!visitDateCheck.valid) {
          errors.push(`Follow-up visit ${i + 1} has invalid date: ${visitDateCheck.message}`);
        }
      }
      if (!visit?.status) {
        errors.push(`Follow-up visit ${i + 1} missing status`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Checks whether a status transition is allowed.
 */
export function isValidStatusTransition(fromStatus, toStatus) {
  if (!Object.values(INSPECTION_STATUSES).includes(toStatus)) return false;
  if (!fromStatus || fromStatus === toStatus) return true;
  const allowed = VALID_STATUS_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

/**
 * Appends a status change entry and returns `{ updatedRecord, entry }`.
 */
export function addStatusHistoryEntry(
  record,
  newStatus,
  note = '',
  now = new Date().toISOString(),
  actor = 'system'
) {
  if (!Object.values(INSPECTION_STATUSES).includes(newStatus)) {
    throw new Error(`Invalid status: ${newStatus}`);
  }
  if (!isValidStatusTransition(record.status, newStatus)) {
    throw new Error(`Invalid status transition from "${record.status}" to "${newStatus}"`);
  }

  const cleanNote = sanitizeText(note, 280);
  const datePart = now.slice(0, 10);
  const entry = {
    id: `hist-${Date.now()}-${(record.changeHistory || []).length + 1}`,
    at: now,
    date: validateInspectionDate(datePart).valid ? datePart : todayUtc(),
    eventType: EVENT_TYPES.STATUS_CHANGED,
    actor: sanitizeText(actor, 64) || 'system',
    fromStatus: record.status,
    toStatus: newStatus,
    note: cleanNote || `Status updated to "${newStatus}".`,
    recordTier: record.recordTier,
  };

  const updatedRecord = {
    ...record,
    status: newStatus,
    updatedAt: now,
    changeHistory: [...(record.changeHistory || []), entry],
  };

  return {
    updatedRecord,
    entry,
  };
}

/**
 * Adds a corrective action requiring owner and due date.
 */
export function addCorrectiveAction(
  record,
  owner,
  dueDate,
  description,
  now = new Date().toISOString(),
  actor = 'inspector'
) {
  const cleanOwner = sanitizeText(owner || '', 120);
  if (!cleanOwner) {
    throw new Error('Corrective action requires an owner');
  }
  const dueDateValidation = validateInspectionDate(dueDate);
  if (!dueDateValidation.valid) {
    throw new Error(`Invalid due date: ${dueDateValidation.message}`);
  }
  const cleanDescription = sanitizeText(description, 500);

  const action = {
    id: `ca-${Date.now()}-${(record.correctiveActions || []).length + 1}`,
    owner: cleanOwner,
    dueDate: dueDateValidation.normalizedDate,
    description: cleanDescription || 'Corrective action recorded',
    status: 'pending',
    dateSource: 'Authority / register corrective action deadline',
    createdAt: now,
    completedAt: null,
  };

  return {
    ...record,
    correctiveActions: [...(record.correctiveActions || []), action],
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-ca-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.CORRECTIVE_ACTION_ADDED,
        actor: sanitizeText(actor, 64) || 'inspector',
        actionId: action.id,
        newStatus: 'pending',
        note: `Corrective action assigned to ${cleanOwner} (due ${action.dueDate})`,
      },
    ],
  };
}

/**
 * Updates an existing corrective action with audit history.
 */
export function updateCorrectiveAction(
  record,
  actionId,
  updates = {},
  now = new Date().toISOString(),
  actor = 'inspector'
) {
  const list = record.correctiveActions || [];
  const actionIndex = list.findIndex((a) => a.id === actionId);
  if (actionIndex === -1) {
    throw new Error(`Corrective action ${actionId} not found`);
  }

  const nextOwner = updates.owner !== undefined ? sanitizeText(updates.owner, 120) : list[actionIndex].owner;
  if (!nextOwner) {
    throw new Error('Corrective action requires an owner');
  }
  let nextDueDate = list[actionIndex].dueDate;
  if (updates.dueDate !== undefined) {
    const dueCheck = validateInspectionDate(updates.dueDate);
    if (!dueCheck.valid) {
      throw new Error(`Invalid due date: ${dueCheck.message}`);
    }
    nextDueDate = dueCheck.normalizedDate;
  }

  const nextAction = {
    ...list[actionIndex],
    ...updates,
    owner: nextOwner,
    dueDate: nextDueDate,
    description: updates.description !== undefined ? sanitizeText(updates.description, 500) : list[actionIndex].description,
    completedAt: updates.status === 'completed' ? updates.completedAt || now : list[actionIndex].completedAt,
  };

  const updatedActions = [...list];
  updatedActions[actionIndex] = nextAction;

  return {
    ...record,
    correctiveActions: updatedActions,
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-cau-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.CORRECTIVE_ACTION_UPDATED,
        actor: sanitizeText(actor, 64) || 'inspector',
        actionId,
        note: `Corrective action updated (${nextAction.status})`,
      },
    ],
  };
}

/**
 * Deletes a corrective action while recording the removal in audit history.
 */
export function deleteCorrectiveAction(
  record,
  actionId,
  now = new Date().toISOString(),
  actor = 'inspector'
) {
  const list = record.correctiveActions || [];
  const exists = list.some((a) => a.id === actionId);
  if (!exists) {
    throw new Error(`Corrective action ${actionId} not found`);
  }
  return {
    ...record,
    correctiveActions: list.filter((a) => a.id !== actionId),
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-cad-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.CORRECTIVE_ACTION_DELETED,
        actor: sanitizeText(actor, 64) || 'inspector',
        actionId,
        note: `Corrective action ${actionId} removed`,
      },
    ],
  };
}

/**
 * Adds a follow-up visit record with validated date and status.
 */
export function addFollowUpVisit(
  record,
  date,
  status,
  notes = '',
  now = new Date().toISOString(),
  actor = 'inspector'
) {
  const dateCheck = validateInspectionDate(date);
  if (!dateCheck.valid) {
    throw new Error(`Invalid follow-up visit date: ${dateCheck.message}`);
  }
  if (!status || !['pending', 'completed', 'cancelled'].includes(status)) {
    throw new Error(`Invalid follow-up visit status: ${status}`);
  }
  const cleanNotes = sanitizeText(notes, 300);

  const visit = {
    id: `fu-${Date.now()}-${(record.followUpVisits || []).length + 1}`,
    date: dateCheck.normalizedDate,
    status,
    notes: cleanNotes || 'Follow-up visit recorded',
    createdAt: now,
  };

  return {
    ...record,
    followUpVisits: [...(record.followUpVisits || []), visit],
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-fu-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.FOLLOW_UP_ADDED,
        actor: sanitizeText(actor, 64) || 'inspector',
        visitId: visit.id,
        note: `Follow-up visit (${visit.status}) logged for ${visit.date}`,
      },
    ],
  };
}

/**
 * Updates an existing follow-up visit.
 */
export function updateFollowUpVisit(
  record,
  visitId,
  updates = {},
  now = new Date().toISOString(),
  actor = 'inspector'
) {
  const list = record.followUpVisits || [];
  const visitIndex = list.findIndex((v) => v.id === visitId);
  if (visitIndex === -1) {
    throw new Error(`Follow-up visit ${visitId} not found`);
  }

  let nextDate = list[visitIndex].date;
  if (updates.date !== undefined) {
    const check = validateInspectionDate(updates.date);
    if (!check.valid) throw new Error(`Invalid follow-up visit date: ${check.message}`);
    nextDate = check.normalizedDate;
  }

  const visit = {
    ...list[visitIndex],
    ...updates,
    date: nextDate,
    notes: updates.notes !== undefined ? sanitizeText(updates.notes, 300) : list[visitIndex].notes,
  };
  const updatedVisits = [...list];
  updatedVisits[visitIndex] = visit;

  return {
    ...record,
    followUpVisits: updatedVisits,
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-fuu-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.FOLLOW_UP_UPDATED,
        actor: sanitizeText(actor, 64) || 'inspector',
        visitId,
        note: `Follow-up visit updated to ${visit.status}`,
      },
    ],
  };
}

/**
 * Adds a linked amendment without erasing prior record history.
 */
export function addAmendment(
  record,
  amendedRecordId,
  reason,
  now = new Date().toISOString(),
  actor = 'moderator'
) {
  const amendment = {
    id: `am-${Date.now()}-${(record.amendments || []).length + 1}`,
    amendedRecordId: sanitizeText(amendedRecordId, 120),
    reason: sanitizeText(reason, 300),
    createdAt: now,
  };

  return {
    ...record,
    amendments: [...(record.amendments || []), amendment],
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-am-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.AMENDMENT_ADDED,
        actor: sanitizeText(actor, 64) || 'moderator',
        amendmentId: amendment.id,
        note: `Linked amendment to ${amendment.amendedRecordId}: ${amendment.reason}`,
      },
    ],
  };
}

/**
 * Links a referral record cleanly without mutating history.
 */
export function addReferral(
  record,
  referredStableId,
  reason = '',
  now = new Date().toISOString(),
  actor = 'moderator'
) {
  const cleanId = sanitizeText(referredStableId, 120);
  if (!cleanId) throw new Error('Referred record ID is required');
  const existing = record.referredRecords || [];
  if (existing.includes(cleanId)) return record;

  return {
    ...record,
    referredRecords: [...existing, cleanId],
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-ref-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.REFERRAL_ADDED,
        actor: sanitizeText(actor, 64) || 'moderator',
        referredRecordId: cleanId,
        note: sanitizeText(reason, 200) || `Linked related record ${cleanId}`,
      },
    ],
  };
}

/**
 * Resolves the freshness threshold in days for a record.
 */
export function getFreshnessThresholdDays(record) {
  if (Number.isInteger(record?.freshnessMaxDays) && record.freshnessMaxDays > 0) {
    return record.freshnessMaxDays;
  }
  return FRESHNESS_WINDOWS_DAYS[record?.recordType] || FRESHNESS_WINDOWS_DAYS.default;
}

/**
 * Computes age in whole days since `lastVerified` using deterministic referenceDate.
 */
export function daysSinceVerification(record, referenceDate = new Date()) {
  if (!record?.lastVerified) return null;
  const verCheck = validateInspectionDate(record.lastVerified, { allowTimestampPrefix: true });
  if (!verCheck.valid) return null;
  const verDate = new Date(`${verCheck.normalizedDate}T00:00:00.000Z`);
  const refIso = todayUtc(referenceDate);
  const refDate = new Date(`${refIso}T00:00:00.000Z`);
  return Math.floor((refDate.getTime() - verDate.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Returns true if the record should be flagged stale:
 * - missing or invalid `lastVerified` date (unless resolved/archived),
 * - future `lastVerified` date, or
 * - age exceeds freshness threshold (default 90 days) when not resolved/archived.
 */
export function isStale(record, referenceDate = new Date()) {
  if (!record) return false;
  if ([INSPECTION_STATUSES.RESOLVED, INSPECTION_STATUSES.ARCHIVED].includes(record.status)) {
    return false;
  }
  if (!record.lastVerified) return true;
  const days = daysSinceVerification(record, referenceDate);
  if (days === null || days < 0) return true;
  return days > getFreshnessThresholdDays(record);
}

/**
 * Flags a stale record in status & audit history and returns the updated record directly.
 */
export function markStale(record, now = new Date().toISOString(), actor = 'system-freshness') {
  const refDate = new Date(now);
  if (isStale(record, refDate) && record.status !== INSPECTION_STATUSES.STALE) {
    if (isValidStatusTransition(record.status, INSPECTION_STATUSES.STALE)) {
      const { updatedRecord } = addStatusHistoryEntry(
        record,
        INSPECTION_STATUSES.STALE,
        `Marked as stale: verification exceeds ${getFreshnessThresholdDays(record)}-day threshold or is invalid.`,
        now,
        actor
      );
      return updatedRecord;
    }
  }
  return {
    ...record,
    updatedAt: now,
  };
}

/**
 * Human-readable freshness message citing verification age and threshold.
 */
export function getStaleThresholdMessage(record, referenceDate = new Date()) {
  if (!record?.lastVerified) {
    return 'STALE: No last-verified date recorded — independently verify source.';
  }
  const threshold = getFreshnessThresholdDays(record);
  const days = daysSinceVerification(record, referenceDate);
  if (days === null) {
    return 'STALE: Invalid last-verified date — independently verify source.';
  }
  if (days < 0) {
    return `STALE: Last-verified date (${record.lastVerified}) is in the future relative to ${todayUtc(referenceDate)}.`;
  }
  if (days <= threshold) {
    return `Last verified ${days} day(s) ago - within ${threshold}-day threshold`;
  }
  return `Last verified ${days} day(s) ago - STALE: exceeds ${threshold}-day threshold`;
}

export default {
  STORAGE_KEY,
  SCHEMA_VERSION,
  todayUtc,
  loadLocalRegisterWorkspace,
  saveLocalRegisterWorkspace,
  clearLocalRegisterWorkspace,
  createEmptyRecord,
  computeMissingFields,
  validateRecord,
  isValidStatusTransition,
  addStatusHistoryEntry,
  addCorrectiveAction,
  updateCorrectiveAction,
  deleteCorrectiveAction,
  addFollowUpVisit,
  updateFollowUpVisit,
  addAmendment,
  addReferral,
  getFreshnessThresholdDays,
  daysSinceVerification,
  isStale,
  markStale,
  getStaleThresholdMessage,
};
