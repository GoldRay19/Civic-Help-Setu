/**
 * Offline-first local storage for rural water asset repair report drafts (#7812).
 *
 * Strictly redacts personal data, secrets, and raw high-precision coordinates
 * before persisting to `localStorage`, and falls back safely to in-memory
 * storage in SSR, private mode, or storage-quota failures.
 */

import {
  coarsenCoordinates,
  maskDocketId,
  redactReportText,
  safeOfficialUrl,
} from './privacy.js';
import { ALLOWED_TRACKING_MILESTONES } from './schema.js';

export const STORAGE_KEY = 'chs_rural_water_repair_drafts_v1';
const MAX_DRAFTS = 25;

let memoryStore = [];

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

function sanitizeStoredDraft(draft = {}) {
  const safeLoc = coarsenCoordinates({
    lat: draft.location?.approxLat,
    lng: draft.location?.approxLng,
    precision: draft.location?.precision || 'gp_approx_2dp',
  });
  const milestone = ALLOWED_TRACKING_MILESTONES.includes(draft.trackingMilestone)
    ? draft.trackingMilestone
    : 'reported_locally';

  return {
    id: String(draft.id || `rwrt-${Date.now()}`).slice(0, 64),
    createdAt: String(draft.createdAt || new Date().toISOString()).slice(0, 40),
    updatedAt: String(draft.updatedAt || draft.createdAt || new Date().toISOString()).slice(0, 40),
    assetMode: draft.assetMode === 'unlisted' ? 'unlisted' : 'existing',
    assetId: redactReportText(draft.assetId || '', { max: 80, multiline: false }),
    assetName: redactReportText(draft.assetName || '', { max: 160, multiline: false }),
    assetType: redactReportText(draft.assetType || 'handpump_mark_ii', { max: 60, multiline: false }),
    gramPanchayat: redactReportText(draft.gramPanchayat || '', { max: 120, multiline: false }),
    blockName: redactReportText(draft.blockName || '', { max: 120, multiline: false }),
    condition: redactReportText(draft.condition || 'non_functional', { max: 40, multiline: false }),
    observedDate: String(draft.observedDate || '').slice(0, 10),
    affectedHouseholdsBand: redactReportText(draft.affectedHouseholdsBand || 'unspecified', {
      max: 40,
      multiline: false,
    }),
    summary: redactReportText(draft.summary || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(draft.evidenceUrl || ''),
    docketRefMasked: draft.docketRefMasked || maskDocketId(draft.docketRef || ''),
    trackingMilestone: milestone,
    location: safeLoc,
    ownershipCertainty: redactReportText(draft.ownershipCertainty || 'unverified', {
      max: 40,
      multiline: false,
    }),
    primaryDepartmentName: redactReportText(draft.primaryDepartmentName || '', {
      max: 180,
      multiline: false,
    }),
    ownershipWarning: redactReportText(draft.ownershipWarning || '', { max: 500, multiline: true }),
    duplicateWarning: redactReportText(draft.duplicateWarning || '', { max: 500, multiline: true }),
    checksum: String(draft.checksum || '').slice(0, 16),
    provenance: {
      issueNumber: 7812,
      assetDataKind: redactReportText(draft.provenance?.assetDataKind || 'resident_offline_draft', {
        max: 40,
        multiline: false,
      }),
      referenceDate: String(draft.provenance?.referenceDate || '').slice(0, 10),
      sourceIds: Array.isArray(draft.provenance?.sourceIds)
        ? draft.provenance.sourceIds.slice(0, 10).map((s) => String(s).slice(0, 60))
        : [],
    },
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

function writeDrafts(next) {
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return { persistedToDisk: false, drafts: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { persistedToDisk: true, drafts: next };
  } catch {
    memoryStore = next;
    return { persistedToDisk: false, drafts: next };
  }
}

export function loadReportDrafts() {
  const store = getStorage();
  if (!store) return [...memoryStore];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [...memoryStore];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...memoryStore];
    return parsed.map(sanitizeStoredDraft).slice(0, MAX_DRAFTS);
  } catch {
    return [...memoryStore];
  }
}

export function saveReportDraft(packet) {
  const sanitized = sanitizeStoredDraft(packet);
  const existing = loadReportDrafts().filter((d) => d.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_DRAFTS);
  const result = writeDrafts(next);
  return { saved: true, draft: sanitized, ...result };
}

export function updateDraftTrackingMilestone(id, { milestone, docketRef } = {}) {
  const nextMilestone = ALLOWED_TRACKING_MILESTONES.includes(milestone)
    ? milestone
    : 'reported_locally';
  const next = loadReportDrafts().map((draft) => {
    if (draft.id !== id) return draft;
    return sanitizeStoredDraft({
      ...draft,
      trackingMilestone: nextMilestone,
      docketRefMasked:
        docketRef !== undefined && String(docketRef).trim() !== ''
          ? maskDocketId(docketRef)
          : draft.docketRefMasked,
      updatedAt: new Date().toISOString(),
    });
  });
  return writeDrafts(next);
}

export function deleteReportDraft(id) {
  const next = loadReportDrafts().filter((d) => d.id !== id);
  return writeDrafts(next).drafts;
}

export function clearReportDrafts() {
  memoryStore = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts
  }
}

/**
 * SSR-safe helper returning browser connectivity status (defaults true when unknown).
 */
export function isBrowserOnline() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
  } catch {
    return true;
  }
  return true;
}
