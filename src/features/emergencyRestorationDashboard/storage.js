import { EMPTY_DASHBOARD, DASHBOARD_SCHEMA_VERSION } from './catalog.js';
import { ingestVersions, validateAuditEntry, validateDependency } from './model.js';

const KEY = 'civic-emergency-restoration-dashboard-v1';

export function loadDashboard() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!parsed || parsed.schemaVersion !== DASHBOARD_SCHEMA_VERSION || !Array.isArray(parsed.records) || !Array.isArray(parsed.dependencies)) return { state: EMPTY_DASHBOARD, status: 'empty' };
    const records = ingestVersions([], parsed.records);
    const dependencies = parsed.dependencies.map((item) => validateDependency(item, records.records));
    const audit = (Array.isArray(parsed.audit) ? parsed.audit : []).map(validateAuditEntry);
    const hasInvalid = records.errors.length > 0 || dependencies.some((item) => !item.valid) || audit.some((item) => !item.valid);
    const validDependencies = dependencies.filter((item) => item.valid).map((item) => item.dependency);
    const validAudit = audit.filter((item) => item.valid).map((item) => item.entry);
    return {
      state: { ...EMPTY_DASHBOARD, records: records.records, dependencies: validDependencies, audit: validAudit },
      status: hasInvalid ? 'partial' : 'ready',
    };
  } catch {
    return { state: EMPTY_DASHBOARD, status: 'unavailable' };
  }
}

export function saveDashboard(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, schemaVersion: DASHBOARD_SCHEMA_VERSION }));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Browser storage is unavailable or full. Download an export before closing this page.' };
  }
}

export function clearDashboard() {
  try {
    localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
