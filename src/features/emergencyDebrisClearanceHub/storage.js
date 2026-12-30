/**
 * Offline-first local browser storage for blockage coordination reports (#8057).
 *
 * Applies mandatory pre-save redaction and operational-route withholding,
 * never stores image blobs/EXIF data, and falls back gracefully to in-memory
 * storage when `localStorage` is unavailable (SSR, private mode, quota limits).
 */

import {
  maskReferenceId,
  redactUserText,
  safeOfficialUrl,
  sanitizeEvidenceFileName,
} from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_debris_clearance_reports_v1';
const MAX_LOCAL_REPORTS = 25;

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

function sanitizeArrayOfIds(list, maxItems = 10) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => redactUserText(String(item || ''), { max: 60, multiline: false }))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sanitizeStoredFileMeta(meta) {
  if (!meta || typeof meta !== 'object') return null;
  return {
    fileNameSanitized: sanitizeEvidenceFileName(meta.fileNameSanitized || meta.name || ''),
    mimeType: redactUserText(meta.mimeType || meta.type || '', { max: 60, multiline: false }),
    sizeBytes: Math.max(0, Math.min(Number(meta.sizeBytes || meta.size || 0) || 0, 50 * 1024 * 1024)),
    storedBlob: false,
    exifWarningAccepted: Boolean(meta.exifWarningAccepted),
  };
}

function sanitizeStoredReport(report = {}) {
  const rawTrackingRef = String(report.trackingRef || '').trim();
  const safeTrackingRef = /^CHS-DEB-[A-Z0-9]{4,8}$/.test(rawTrackingRef)
    ? rawTrackingRef
    : redactUserText(rawTrackingRef || 'CHS-DEB-LOCAL', { max: 32, multiline: false });
  const safeReport = {
    id: redactUserText(report.id || `local-${Date.now()}`, { max: 64, multiline: false }),
    trackingRef: safeTrackingRef,
    dataKind: 'local_user_draft',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    title: redactUserText(report.title || '', { max: 160, multiline: false }),
    summary: redactUserText(report.summary || '', { max: 1200, multiline: true }),
    state: redactUserText(report.state || '', { max: 80, multiline: false }),
    district: redactUserText(report.district || '', { max: 80, multiline: false }),
    wardOrLocality: redactUserText(report.wardOrLocality || '', { max: 120, multiline: false }),
    nearestLandmark: redactUserText(report.nearestLandmark || '', { max: 160, multiline: false }),
    segmentNote: redactUserText(report.segmentNote || '', { max: 160, multiline: false }),
    locationQuality: ['sufficient', 'coarse', 'insufficient'].includes(report.locationQuality)
      ? report.locationQuality
      : 'insufficient',
    assetType: redactUserText(report.assetType || 'public_road', { max: 40, multiline: false }),
    roadClass: redactUserText(report.roadClass || 'unknown_road_class', {
      max: 40,
      multiline: false,
    }),
    incidentTrigger: redactUserText(report.incidentTrigger || 'storm_cyclone', {
      max: 40,
      multiline: false,
    }),
    severity: redactUserText(report.severity || 'partial_blockage', {
      max: 40,
      multiline: false,
    }),
    triageClass: redactUserText(report.triageClass || 'post_incident_access_barrier', {
      max: 40,
      multiline: false,
    }),
    priorityTier: redactUserText(report.priorityTier || 'standard_clearance', {
      max: 40,
      multiline: false,
    }),
    status: redactUserText(report.status || 'local_draft', { max: 40, multiline: false }),
    ownershipMode: ['single_agency', 'multi_agency', 'unverified'].includes(report.ownershipMode)
      ? report.ownershipMode
      : 'unverified',
    primaryAgency: redactUserText(report.primaryAgency || '', { max: 140, multiline: false }),
    primaryAgencyType: redactUserText(report.primaryAgencyType || 'disaster_management', {
      max: 40,
      multiline: false,
    }),
    coordinatingAgencies: sanitizeArrayOfIds(report.coordinatingAgencies, 6),
    routingReason: redactUserText(report.routingReason || '', { max: 400, multiline: true }),
    affectsEmergencyAccess: Boolean(report.affectsEmergencyAccess),
    operationalRouteWithheld: Boolean(report.operationalRouteWithheld),
    accessibleImpacts: sanitizeArrayOfIds(report.accessibleImpacts, 8),
    activeHazards: sanitizeArrayOfIds(report.activeHazards, 8),
    evidenceModality: redactUserText(report.evidenceModality || 'text_description', {
      max: 40,
      multiline: false,
    }),
    evidenceDescription: redactUserText(report.evidenceDescription || '', {
      max: 800,
      multiline: true,
    }),
    evidenceUrl: safeOfficialUrl(report.evidenceUrl || ''),
    evidenceFileMeta: sanitizeStoredFileMeta(report.evidenceFileMeta),
    agencyRefMasked: report.agencyRefMasked || maskReferenceId(report.agencyRef || ''),
    reportedDate: String(report.reportedDate || '').slice(0, 10),
    lastConfirmedAt: report.lastConfirmedAt ? String(report.lastConfirmedAt).slice(0, 10) : null,
    createdAt: String(report.createdAt || new Date().toISOString()).slice(0, 40),
    updatedAt: String(report.updatedAt || report.createdAt || new Date().toISOString()).slice(0, 40),
    sourceIds: sanitizeArrayOfIds(report.sourceIds, 10),
    redactionApplied: Boolean(report.redactionApplied),
    unsafeWordingFlagged: Boolean(report.unsafeWordingFlagged),
    checksum: redactUserText(report.checksum || '', { max: 20, multiline: false }),
    statusHistory: Array.isArray(report.statusHistory)
      ? report.statusHistory.slice(-10).map((entry) => ({
          status: redactUserText(entry.status || '', { max: 40, multiline: false }),
          at: String(entry.at || '').slice(0, 40),
          note: redactUserText(entry.note || '', { max: 240, multiline: false }),
        }))
      : [],
  };
  return safeReport;
}

export function loadLocalReports() {
  const store = getStorage();
  if (!store) return [...memoryStore];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeStoredReport).slice(0, MAX_LOCAL_REPORTS);
  } catch {
    return [];
  }
}

export function saveLocalReport(report) {
  const sanitized = sanitizeStoredReport(report);
  const existing = loadLocalReports().filter((item) => item.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_LOCAL_REPORTS);
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, reports: next, record: sanitized };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, reports: next, record: sanitized };
  } catch {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, reports: next, record: sanitized };
  }
}

export function updateLocalReport(id, patch = {}) {
  const existing = loadLocalReports();
  const target = existing.find((item) => item.id === id);
  if (!target) return { updated: false, reports: existing, record: null };

  const merged = sanitizeStoredReport({
    ...target,
    ...patch,
    id: target.id,
    trackingRef: target.trackingRef,
    updatedAt: new Date().toISOString(),
  });
  const next = existing.map((item) => (item.id === id ? merged : item));
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return { updated: true, persistedToDisk: false, reports: next, record: merged };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { updated: true, persistedToDisk: true, reports: next, record: merged };
  } catch {
    memoryStore = next;
    return { updated: true, persistedToDisk: false, reports: next, record: merged };
  }
}

export function deleteLocalReport(id) {
  const next = loadLocalReports().filter((item) => item.id !== id);
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return next;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    memoryStore = next;
  }
  return next;
}

export function clearLocalReports() {
  memoryStore = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsers
  }
}
