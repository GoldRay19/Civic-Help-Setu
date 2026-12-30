/**
 * Browser-only persistence helper for the Critical Public-Service Power Outage
 * Dashboard (#8349). Persists sanitized preview state only when opted in.
 */

export const STORAGE_KEY = 'civicbridge_critical_power_outage_v1';

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadOutageWorkspaceState() {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      consentToSave: Boolean(parsed.consentToSave),
      reports: Array.isArray(parsed.reports) ? parsed.reports : null,
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : null,
      updates: Array.isArray(parsed.updates) ? parsed.updates : null,
      escalationRules: parsed.escalationRules || null,
      serviceCategories: Array.isArray(parsed.serviceCategories) ? parsed.serviceCategories : null,
      accessAuditLog: Array.isArray(parsed.accessAuditLog) ? parsed.accessAuditLog : [],
    };
  } catch {
    return null;
  }
}

export function saveOutageWorkspaceState(state) {
  const storage = getStorage();
  if (!storage || !state?.consentToSave) return false;
  try {
    const payload = {
      consentToSave: true,
      reports: state.reports,
      incidents: state.incidents,
      updates: state.updates,
      escalationRules: state.escalationRules,
      serviceCategories: state.serviceCategories,
      accessAuditLog: (state.accessAuditLog || []).slice(-100),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearOutageWorkspaceState() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
