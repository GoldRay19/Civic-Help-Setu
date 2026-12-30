/**
 * Offline-first local storage for unverified review-queue reports (#8040).
 *
 * Enforces pre-save PII redaction and falls back cleanly to in-memory storage
 * when `localStorage` is unavailable (SSR, private mode, storage quota errors).
 */

import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { ALLOWED_REVIEW_STATES } from './schema.js';

export const STORAGE_KEY = 'chs_emergency_food_water_reports_v1';
const MAX_LOCAL_REPORTS = 30;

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

function sanitizeStoredReport(report = {}) {
  const reviewState = ALLOWED_REVIEW_STATES.includes(report.reviewState)
    ? report.reviewState
    : 'pending_review';
  return {
    id: String(report.id || `local-rpt-${Date.now()}`).slice(0, 64),
    pointId: redactUserText(report.pointId || '', { max: 80, multiline: false }),
    pointName: redactUserText(report.pointName || '', { max: 160, multiline: false }),
    reportType: redactUserText(report.reportType || '', { max: 40, multiline: false }),
    reporterRole: redactUserText(report.reporterRole || '', { max: 60, multiline: false }),
    observedAt: String(report.observedAt || new Date().toISOString()).slice(0, 32),
    observedWindow: redactUserText(report.observedWindow || '', { max: 120, multiline: false }),
    summary: redactUserText(report.summary || '', { max: 900, multiline: true }),
    referenceIdMasked: report.referenceIdMasked || maskReferenceId(report.referenceId || ''),
    evidenceUrl: safeOfficialUrl(report.evidenceUrl || ''),
    checksum: String(report.checksum || '').slice(0, 16),
    reviewState,
    reviewerNote: redactUserText(report.reviewerNote || '', { max: 400, multiline: true }),
    origin: 'local_user_submission',
    dataKind: 'unverified_report',
    confirmedAvailability: false,
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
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
    return { saved: true, persistedToDisk: false, reports: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, reports: next };
  } catch {
    memoryStore = next;
    return { saved: true, persistedToDisk: false, reports: next };
  }
}

export function updateLocalReportReviewState(id, nextState, reviewerNote = '') {
  const safeState = ALLOWED_REVIEW_STATES.includes(nextState)
    ? nextState
    : 'pending_review';
  const next = loadLocalReports().map((item) =>
    item.id === id
      ? sanitizeStoredReport({
          ...item,
          reviewState: safeState,
          reviewerNote,
        })
      : item,
  );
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
