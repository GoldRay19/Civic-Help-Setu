/**
 * Offline-first localStorage persistence for redacted accessibility barrier
 * reports and follow-up tracking logs (#8052).
 *
 * Strictly redacts all user text, enforces approximate-location storage, masks
 * external portal references, and falls back to memory when storage is locked.
 */

import {
  applyApproximateLocation,
  maskReferenceId,
  redactAuditText,
  safeOfficialUrl,
} from './privacy.js';
import { ALLOWED_FOLLOWUP_STATUSES } from './schema.js';

export const STORAGE_KEY = 'chs_shelter_accessibility_barrier_audit_v1';
const MAX_REPORTS = 40;
const MAX_FOLLOWUP_ENTRIES = 25;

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

function sanitizeFollowUpEntry(entry = {}) {
  return {
    id: String(entry.id || `fu-${Date.now()}`).slice(0, 50),
    date: String(entry.date || '').slice(0, 10),
    status: ALLOWED_FOLLOWUP_STATUSES.includes(entry.status) ? entry.status : 'draft_local',
    note: redactAuditText(entry.note || '', { max: 600, multiline: true }),
    externalReferenceMasked:
      entry.externalReferenceMasked || maskReferenceId(entry.externalReference || ''),
  };
}

function sanitizeStoredReport(report = {}) {
  const approx = applyApproximateLocation(
    report.approximateArea || '',
    report.locationPrecision || 'ward_zone',
  );
  const followupLog = Array.isArray(report.followupLog)
    ? report.followupLog.map(sanitizeFollowUpEntry).slice(0, MAX_FOLLOWUP_ENTRIES)
    : [];

  return {
    id: String(report.id || `local-${Date.now()}`).slice(0, 64),
    referenceCode: String(report.referenceCode || 'LOCAL-ESAB-000000').slice(0, 40),
    createdAt: String(report.createdAt || new Date().toISOString()).slice(0, 40),
    shelterId: redactAuditText(report.shelterId || '', { max: 80, multiline: false }),
    shelterName: redactAuditText(report.shelterName || '', { max: 160, multiline: false }),
    barrierCategory: String(report.barrierCategory || 'entrance_access').slice(0, 60),
    claimType: String(report.claimType || 'barrier_present').slice(0, 60),
    severity: String(report.severity || 'unknown').slice(0, 40),
    sourceKind: 'unverified_report',
    reporterRole: redactAuditText(report.reporterRole || 'Community observer', {
      max: 80,
      multiline: false,
    }),
    observedDate: String(report.observedDate || '').slice(0, 10),
    locationPrecision: approx.precision,
    approximateArea: approx.approximateArea,
    summary: redactAuditText(report.summary || '', { max: 1200, multiline: true }),
    evidenceNote: redactAuditText(report.evidenceNote || '', { max: 500, multiline: true }),
    evidenceUrl: safeOfficialUrl(report.evidenceUrl || ''),
    externalReferenceMasked:
      report.externalReferenceMasked || maskReferenceId(report.externalReference || ''),
    duplicateMatchCount: Number.isFinite(Number(report.duplicateMatchCount))
      ? Math.max(0, Number(report.duplicateMatchCount))
      : 0,
    contradictionDetected: Boolean(report.contradictionDetected),
    followupStatus: ALLOWED_FOLLOWUP_STATUSES.includes(report.followupStatus)
      ? report.followupStatus
      : 'draft_local',
    followupLog,
    checksum: String(report.checksum || '').slice(0, 16),
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    certifiedAccessible: false,
    dataKind: 'unverified_report',
  };
}

function writeStore(list) {
  const store = getStorage();
  if (!store) {
    memoryStore = list;
    return false;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    memoryStore = list;
    return false;
  }
}

export function loadLocalReports() {
  const store = getStorage();
  if (!store) return [...memoryStore];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeStoredReport).slice(0, MAX_REPORTS);
  } catch {
    return [];
  }
}

export function saveLocalReport(packet) {
  const sanitized = sanitizeStoredReport(packet);
  const existing = loadLocalReports().filter((r) => r.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_REPORTS);
  const persistedToDisk = writeStore(next);
  return { saved: true, persistedToDisk, report: sanitized, reports: next };
}

export function appendFollowUpUpdate(reportId, update = {}) {
  const existing = loadLocalReports();
  const next = existing.map((item) => {
    if (item.id !== reportId) return item;
    const entry = sanitizeFollowUpEntry({
      id: `fu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: update.updateDate || '',
      status: update.status || item.followupStatus,
      note: update.note || '',
      externalReference: update.externalReference || '',
    });
    return {
      ...item,
      followupStatus: entry.status,
      externalReferenceMasked:
        entry.externalReferenceMasked || item.externalReferenceMasked,
      followupLog: [entry, ...(item.followupLog || [])].slice(0, MAX_FOLLOWUP_ENTRIES),
    };
  });
  const persistedToDisk = writeStore(next);
  return { persistedToDisk, reports: next };
}

export function deleteLocalReport(reportId) {
  const next = loadLocalReports().filter((r) => r.id !== reportId);
  writeStore(next);
  return next;
}

export function clearLocalReports() {
  memoryStore = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}
