/**
 * Offline-first local storage for privacy-redacted location issue reports (#8044).
 *
 * Always redacts text before storing and falls back cleanly to in-memory storage
 * when `localStorage` is unavailable (SSR, private mode, storage quota limits).
 */

import { maskReferenceId, redactReportText, safeOfficialUrl } from './privacy.js';

export const STORAGE_KEY = 'chs_homeless_displaced_support_reports_v1';
const MAX_REPORTS = 20;

let memoryReports = [];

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

function sanitizeStoredReport(packet = {}) {
  return {
    id: String(packet.id || `report-${Date.now()}`).slice(0, 60),
    createdAt: String(packet.createdAt || new Date().toISOString()).slice(0, 40),
    serviceId: redactReportText(packet.serviceId || '', { max: 80, multiline: false }),
    serviceName: redactReportText(packet.serviceName || '', { max: 160, multiline: false }),
    districtId: redactReportText(packet.districtId || '', { max: 60, multiline: false }),
    issueType: redactReportText(packet.issueType || '', { max: 60, multiline: false }),
    observedDate: String(packet.observedDate || '').slice(0, 10),
    referenceIdMasked: packet.referenceIdMasked || maskReferenceId(packet.referenceId || ''),
    description: redactReportText(packet.description || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(packet.evidenceUrl || ''),
    checksum: String(packet.checksum || '').slice(0, 16),
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

export function loadIssueReports() {
  const store = getStorage();
  if (!store) return [...memoryReports];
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

export function saveIssueReport(packet) {
  const sanitized = sanitizeStoredReport(packet);
  const existing = loadIssueReports().filter((r) => r.id !== sanitized.id);
  const next = [sanitized, ...existing].slice(0, MAX_REPORTS);

  const store = getStorage();
  if (!store) {
    memoryReports = next;
    return { saved: true, persistedToDisk: false, reports: next };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, persistedToDisk: true, reports: next };
  } catch {
    memoryReports = next;
    return { saved: true, persistedToDisk: false, reports: next };
  }
}

export function deleteIssueReport(id) {
  const next = loadIssueReports().filter((r) => r.id !== id);
  const store = getStorage();
  if (!store) {
    memoryReports = next;
    return next;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    memoryReports = next;
  }
  return next;
}

export function clearIssueReports() {
  memoryReports = [];
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsers
  }
}
