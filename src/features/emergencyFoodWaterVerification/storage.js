/**
 * Offline-first local storage for unverified review-queue reports and local
 * triage status overrides (#8040).
 *
 * Applies mandatory PII/reference redaction before saving and falls back to
 * in-memory storage when `localStorage` is unavailable or restricted.
 */

import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { ALLOWED_QUEUE_STATUSES, ALLOWED_REPORT_TYPES } from './schema.js';

export const REPORTS_STORAGE_KEY = 'chs_emergency_food_water_review_reports_v1';
export const TRIAGE_STORAGE_KEY = 'chs_emergency_food_water_triage_overrides_v1';
const MAX_LOCAL_REPORTS = 40;

let memoryReports = [];
let memoryTriage = {};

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

function sanitizeStoredReport(report = {}) {
  const reportType = ALLOWED_REPORT_TYPES.includes(report.reportType)
    ? report.reportType
    : 'closed';
  const queueStatus = ALLOWED_QUEUE_STATUSES.includes(report.queueStatus)
    ? report.queueStatus
    : 'pending_review';

  return {
    id: String(report.id || `rev-local-${Date.now()}`).slice(0, 64),
    pointId: redactUserText(report.pointId || '', { max: 80, multiline: false }),
    pointName: redactUserText(report.pointName || '', { max: 160, multiline: false }),
    reportType,
    queueStatus,
    observedAt: String(report.observedAt || '').slice(0, 32),
    summary: redactUserText(report.summary || '', { max: 1000, multiline: true }),
    accessibilityImpact: redactUserText(report.accessibilityImpact || '', {
      max: 400,
      multiline: true,
    }),
    evidenceUrl: safeOfficialUrl(report.evidenceUrl || ''),
    referenceIdMasked: report.referenceIdMasked || maskReferenceId(report.referenceId || ''),
    checksum: String(report.checksum || '').slice(0, 16),
    dataKind: 'illustrative_demo',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    // Hard invariant: user reports stored locally can never claim official verification.
    verifiedByAuthority: false,
  };
}

export function loadLocalReports() {
  const store = getStorage();
  if (!store) return [...memoryReports];
  try {
    const raw = store.getItem(REPORTS_STORAGE_KEY);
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
  const existing = loadLocalReports().filter((r) => r.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_LOCAL_REPORTS);

  const store = getStorage();
  if (!store) {
    memoryReports = next;
    return { saved: true, persistedToDisk: false, reports: next };
  }
  try {
    store.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, reports: next };
  } catch {
    memoryReports = next;
    return { saved: true, persistedToDisk: false, reports: next };
  }
}

export function deleteLocalReport(reportId) {
  const next = loadLocalReports().filter((r) => r.id !== reportId);
  const store = getStorage();
  if (!store) {
    memoryReports = next;
    return next;
  }
  try {
    store.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    memoryReports = next;
  }
  return next;
}

export function loadTriageOverrides() {
  const store = getStorage();
  if (!store) return { ...memoryTriage };
  try {
    const raw = store.getItem(TRIAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (ALLOWED_QUEUE_STATUSES.includes(v)) {
        clean[String(k).slice(0, 64)] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveTriageOverride(reportId, nextStatus) {
  if (!ALLOWED_QUEUE_STATUSES.includes(nextStatus)) {
    return { saved: false, overrides: loadTriageOverrides() };
  }
  const current = loadTriageOverrides();
  const next = { ...current, [String(reportId).slice(0, 64)]: nextStatus };
  const store = getStorage();
  if (!store) {
    memoryTriage = next;
    return { saved: true, persistedToDisk: false, overrides: next };
  }
  try {
    store.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, overrides: next };
  } catch {
    memoryTriage = next;
    return { saved: true, persistedToDisk: false, overrides: next };
  }
}

export function clearLocalReviewData() {
  memoryReports = [];
  memoryTriage = {};
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(REPORTS_STORAGE_KEY);
    store.removeItem(TRIAGE_STORAGE_KEY);
  } catch {
    // Ignore locked-down browser storage errors
  }
}
