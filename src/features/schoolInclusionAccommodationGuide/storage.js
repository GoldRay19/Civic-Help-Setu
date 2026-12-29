/**
 * Offline-first local browser persistence for #7303 with pre-save redaction
 * and safe in-memory fallback when localStorage is unavailable.
 */

import { redactStudentAndPersonalData, sanitizeText } from './privacy.js';

const STORAGE_KEYS = {
  followUps: 'chs_7303_follow_ups_v1',
  checklist: 'chs_7303_checklist_v1',
  corrections: 'chs_7303_corrections_v1',
  adminOverrides: 'chs_7303_admin_overrides_v1',
  adminAuditLog: 'chs_7303_admin_audit_v1',
};

const memoryStore = new Map();

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__chs_7303_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // Storage disabled or quota exceeded; fall back to memory map.
  }
  return null;
}

function readJson(key, fallback) {
  const store = getStorage();
  try {
    const raw = store ? store.getItem(key) : memoryStore.get(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  const store = getStorage();
  const serialized = JSON.stringify(value);
  try {
    if (store) {
      store.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
    return { ok: true, mode: store ? 'localStorage' : 'memory' };
  } catch {
    memoryStore.set(key, serialized);
    return { ok: true, mode: 'memory', warning: 'Saved in temporary memory only.' };
  }
}

export function loadFollowUps() {
  const items = readJson(STORAGE_KEYS.followUps, []);
  return Array.isArray(items) ? items : [];
}

export function saveFollowUps(entries) {
  const sanitized = (Array.isArray(entries) ? entries : []).map((entry) => ({
    id: sanitizeText(entry.id || '', { max: 80, multiline: false }),
    date: sanitizeText(entry.date || '', { max: 12, multiline: false }),
    stage: sanitizeText(entry.stage || '', { max: 60, multiline: false }),
    officeContacted: redactStudentAndPersonalData(entry.officeContacted || '').slice(0, 120),
    summary: redactStudentAndPersonalData(entry.summary || '').slice(0, 240),
    nextFollowUpDate: sanitizeText(entry.nextFollowUpDate || '', { max: 12, multiline: false }),
    stateCode: sanitizeText(entry.stateCode || '', { max: 12, multiline: false }),
    schoolSystem: sanitizeText(entry.schoolSystem || '', { max: 40, multiline: false }),
    supportDomain: sanitizeText(entry.supportDomain || '', { max: 40, multiline: false }),
  }));
  return writeJson(STORAGE_KEYS.followUps, sanitized);
}

export function loadChecklistState() {
  const raw = readJson(STORAGE_KEYS.checklist, {});
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

export function saveChecklistState(state) {
  const clean = {};
  if (state && typeof state === 'object') {
    for (const [k, v] of Object.entries(state)) {
      if (v) clean[sanitizeText(k, { max: 80, multiline: false })] = true;
    }
  }
  return writeJson(STORAGE_KEYS.checklist, clean);
}

export function loadCorrections() {
  const items = readJson(STORAGE_KEYS.corrections, []);
  return Array.isArray(items) ? items : [];
}

export function saveCorrections(reports) {
  const sanitized = (Array.isArray(reports) ? reports : []).map((r) => ({
    id: sanitizeText(r.id || '', { max: 80, multiline: false }),
    issueType: sanitizeText(r.issueType || '', { max: 60, multiline: false }),
    sourceId: sanitizeText(r.sourceId || '', { max: 80, multiline: false }),
    jurisdiction: redactStudentAndPersonalData(r.jurisdiction || '').slice(0, 100),
    officialUrl: sanitizeText(r.officialUrl || '', { max: 300, multiline: false }),
    description: redactStudentAndPersonalData(r.description || '').slice(0, 800),
    reportedDate: sanitizeText(r.reportedDate || '', { max: 12, multiline: false }),
    status: sanitizeText(r.status || 'open', { max: 30, multiline: false }),
    adminNote: redactStudentAndPersonalData(r.adminNote || '').slice(0, 300),
  }));
  return writeJson(STORAGE_KEYS.corrections, sanitized);
}

export function loadAdminOverrides() {
  const raw = readJson(STORAGE_KEYS.adminOverrides, {});
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

export function saveAdminOverrides(overrides) {
  const clean = {};
  if (overrides && typeof overrides === 'object') {
    for (const [sourceId, patch] of Object.entries(overrides)) {
      if (!patch || typeof patch !== 'object') continue;
      clean[sanitizeText(sourceId, { max: 80, multiline: false })] = {
        dataStatus: sanitizeText(patch.dataStatus || '', { max: 30, multiline: false }),
        lastVerifiedDate: sanitizeText(patch.lastVerifiedDate || '', { max: 12, multiline: false }),
        expiresOn: sanitizeText(patch.expiresOn || '', { max: 12, multiline: false }),
        url: sanitizeText(patch.url || '', { max: 300, multiline: false }),
        verificationNote: redactStudentAndPersonalData(patch.verificationNote || '').slice(0, 300),
        updatedAt: sanitizeText(patch.updatedAt || '', { max: 30, multiline: false }),
      };
    }
  }
  return writeJson(STORAGE_KEYS.adminOverrides, clean);
}

export function loadAdminAuditLog() {
  const items = readJson(STORAGE_KEYS.adminAuditLog, []);
  return Array.isArray(items) ? items : [];
}

export function saveAdminAuditLog(events) {
  const clean = (Array.isArray(events) ? events : []).slice(0, 100).map((e) => ({
    id: sanitizeText(e.id || '', { max: 80, multiline: false }),
    timestamp: sanitizeText(e.timestamp || '', { max: 30, multiline: false }),
    action: sanitizeText(e.action || '', { max: 60, multiline: false }),
    targetId: sanitizeText(e.targetId || '', { max: 80, multiline: false }),
    summary: redactStudentAndPersonalData(e.summary || '').slice(0, 240),
  }));
  return writeJson(STORAGE_KEYS.adminAuditLog, clean);
}

export function clearAllLocalWorkspaceData() {
  const store = getStorage();
  Object.values(STORAGE_KEYS).forEach((key) => {
    memoryStore.delete(key);
    try {
      if (store) store.removeItem(key);
    } catch {
      // Ignore storage errors on clear.
    }
  });
}
