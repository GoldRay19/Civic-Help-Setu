/**
 * Offline-first local storage for masked outage reference tracking (#8048).
 *
 * Strictly redacts user text and masks reference codes before writing to
 * `localStorage`, and falls back cleanly to an in-memory array when storage
 * is unavailable (SSR, private mode, quota error).
 */

import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';

export const STORAGE_KEY = 'chs_infra_outage_reports_v1';
const MAX_REPORTS = 30;
const VALID_STATUSES = new Set([
  'draft_local',
  'logged_externally',
  'awaiting_handoff',
  'escalated_externally',
  'resolved_confirmed',
]);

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
  const status = VALID_STATUSES.has(report.status) ? report.status : 'draft_local';
  const rawHours = Number(report.outageHours);
  const outageHours = Number.isFinite(rawHours) && rawHours > 0 ? Math.min(8760, Math.round(rawHours)) : 1;

  return {
    id: String(report.id || `out-${Date.now()}`).slice(0, 64),
    createdAt: String(report.createdAt || new Date().toISOString()).slice(0, 40),
    categoryId: redactUserText(report.categoryId || '', { max: 64, multiline: false }),
    categoryLabel: redactUserText(report.categoryLabel || '', { max: 120, multiline: false }),
    subCauseId: redactUserText(report.subCauseId || '', { max: 64, multiline: false }),
    jurisdictionId: redactUserText(report.jurisdictionId || '', { max: 80, multiline: false }),
    jurisdictionLabel: redactUserText(report.jurisdictionLabel || '', { max: 160, multiline: false }),
    facilityLabel: redactUserText(report.facilityLabel || '', { max: 160, multiline: false }),
    observedDate: String(report.observedDate || '').slice(0, 10),
    outageHours,
    primaryAuthorityLabel: redactUserText(report.primaryAuthorityLabel || '', { max: 180, multiline: false }),
    crossAgency: Boolean(report.crossAgency),
    routingStatus: redactUserText(report.routingStatus || 'resolved', { max: 40, multiline: false }),
    referenceIdMasked: report.referenceIdMasked || maskReferenceId(report.referenceId || ''),
    linkedDuplicateOf: redactUserText(report.linkedDuplicateOf || '', { max: 64, multiline: false }),
    summary: redactUserText(report.summary || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(report.evidenceUrl || ''),
    checkedEvidenceIds: Array.isArray(report.checkedEvidenceIds)
      ? report.checkedEvidenceIds.map((id) => String(id).slice(0, 48)).slice(0, 20)
      : [],
    checksum: String(report.checksum || '').slice(0, 16),
    status,
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

function persist(next) {
  const store = getStorage();
  if (!store) {
    memoryStore = next;
    return false;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    memoryStore = next;
    return false;
  }
}

export function loadOutageReports() {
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

export function saveOutageReport(packet) {
  const sanitized = sanitizeStoredReport(packet);
  const existing = loadOutageReports().filter((item) => item.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_REPORTS);
  const persistedToDisk = persist(next);
  return { saved: true, persistedToDisk, reports: next, report: sanitized };
}

export function updateOutageReportStatus(id, nextStatus) {
  const safeStatus = VALID_STATUSES.has(nextStatus) ? nextStatus : 'draft_local';
  const next = loadOutageReports().map((item) =>
    item.id === id ? { ...item, status: safeStatus } : item,
  );
  persist(next);
  return next;
}

export function deleteOutageReport(id) {
  const next = loadOutageReports().filter((item) => item.id !== id);
  persist(next);
  return next;
}

export function clearOutageReports() {
  memoryStore = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}
