import { EWASTE_SCHEMA_VERSION } from './ewasteTakebackDomain';

export const EWASTE_STORAGE_KEY = 'civic-help-setu.ewaste-takeback.v1';
export const EWASTE_STORAGE_LIMIT = 2 * 1024 * 1024;

export function createEmptyWorkspace() {
  return {
    schemaVersion: EWASTE_SCHEMA_VERSION,
    facilities: [],
    receipts: [],
    corrections: [],
    brandAliases: [],
    updatedAt: null,
  };
}

function normalizeWorkspace(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return createEmptyWorkspace();
  return {
    schemaVersion: EWASTE_SCHEMA_VERSION,
    facilities: Array.isArray(value.facilities) ? value.facilities.filter(isFacilityRecord) : [],
    receipts: Array.isArray(value.receipts) ? value.receipts.filter(isReceiptRecord) : [],
    corrections: Array.isArray(value.corrections) ? value.corrections.filter(isCorrectionRecord) : [],
    brandAliases: Array.isArray(value.brandAliases) ? value.brandAliases.filter(isAliasRecord) : [],
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : null,
  };
}

function isFacilityRecord(record) {
  return Boolean(record && typeof record.id === 'string' && typeof record.name === 'string' && typeof record.role === 'string' && record.recordOrigin === 'community-candidate');
}

function isReceiptRecord(record) {
  return Boolean(record && typeof record.id === 'string' && typeof record.facilityId === 'string' && typeof record.handoverDate === 'string' && record.storageScope === 'private-local');
}

function isCorrectionRecord(record) {
  return Boolean(record && typeof record.id === 'string' && typeof record.facilityId === 'string' && record.status === 'pending-review');
}

function isAliasRecord(record) {
  return Boolean(record && typeof record.canonicalBrand === 'string' && Array.isArray(record.aliases));
}

export function migrateWorkspace(value) {
  if (!value || typeof value !== 'object') return createEmptyWorkspace();
  if (value.schemaVersion === EWASTE_SCHEMA_VERSION) return normalizeWorkspace(value);
  if (!value.schemaVersion || value.schemaVersion === 0) {
    return normalizeWorkspace({
      schemaVersion: EWASTE_SCHEMA_VERSION,
      facilities: value.facilities || [],
      receipts: value.receipts || [],
      corrections: value.corrections || [],
      brandAliases: value.brandAliases || [],
      updatedAt: value.updatedAt || null,
    });
  }
  return createEmptyWorkspace();
}

export function readWorkspace(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(EWASTE_STORAGE_KEY);
    if (!raw) return { ok: true, workspace: createEmptyWorkspace(), recovered: false };
    const parsed = JSON.parse(raw);
    const workspace = migrateWorkspace(parsed);
    return { ok: true, workspace, recovered: workspace.schemaVersion !== parsed.schemaVersion };
  } catch (error) {
    return {
      ok: false,
      workspace: createEmptyWorkspace(),
      recovered: true,
      message: error?.name === 'QuotaExceededError'
        ? 'Browser storage quota was exceeded. Export your local records and remove older entries.'
        : 'Saved data could not be read. A clean workspace is available; the unreadable data has not been overwritten.',
    };
  }
}

export function writeWorkspace(workspace, storage = globalThis.localStorage) {
  const normalized = normalizeWorkspace({
    ...workspace,
    updatedAt: new Date().toISOString(),
  });
  const serialized = JSON.stringify(normalized);
  if (serialized.length > EWASTE_STORAGE_LIMIT) {
    return { ok: false, message: 'The local workspace is too large. Export records and remove older entries.' };
  }
  try {
    storage?.setItem(EWASTE_STORAGE_KEY, serialized);
    return { ok: true, workspace: normalized };
  } catch (error) {
    return {
      ok: false,
      message: error?.name === 'QuotaExceededError'
        ? 'Browser storage is full. Export records before deleting older entries.'
        : 'Browser storage is unavailable. Your current screen data has not been saved.',
    };
  }
}

export function addFacility(workspace, record) {
  const facilities = [...workspace.facilities.filter((item) => item.id !== record.id), record];
  return { ...workspace, facilities };
}

export function addReceipt(workspace, receipt) {
  return { ...workspace, receipts: [receipt, ...workspace.receipts.filter((item) => item.id !== receipt.id)] };
}

export function addCorrection(workspace, correction) {
  return { ...workspace, corrections: [correction, ...workspace.corrections.filter((item) => item.id !== correction.id)] };
}

export function addBrandAlias(workspace, record) {
  const aliases = [...workspace.brandAliases.filter((item) => item.canonicalBrand !== record.canonicalBrand), record];
  return { ...workspace, brandAliases: aliases };
}

export function removeLocalRecord(workspace, collection, id) {
  if (!['facilities', 'receipts', 'corrections', 'brandAliases'].includes(collection)) {
    return { ...workspace };
  }
  return {
    ...workspace,
    [collection]: workspace[collection].filter((record) => record.id !== id && record.canonicalBrand !== id),
  };
}

export function exportWorkspace(workspace) {
  return {
    exportedAt: new Date().toISOString(),
    warning: 'Contains private locally stored receipt references and notes. Keep this export secure.',
    workspace: normalizeWorkspace(workspace),
  };
}

export function importWorkspace(current, incoming) {
  const source = incoming?.workspace || incoming;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return { ok: false, message: 'The selected file is not a supported e-waste workspace export.' };
  }
  const normalized = migrateWorkspace(source);
  if (normalized.schemaVersion !== EWASTE_SCHEMA_VERSION) {
    return { ok: false, message: 'The workspace version is not supported.' };
  }
  return {
    ok: true,
    workspace: {
      ...normalized,
      facilities: mergeById(current.facilities, normalized.facilities),
      receipts: mergeById(current.receipts, normalized.receipts),
      corrections: mergeById(current.corrections, normalized.corrections),
      brandAliases: mergeByKey(current.brandAliases, normalized.brandAliases, 'canonicalBrand'),
    },
  };
}

function mergeById(current, incoming) {
  const map = new Map((current || []).map((item) => [item.id, item]));
  for (const item of incoming || []) map.set(item.id, item);
  return [...map.values()];
}

function mergeByKey(current, incoming, key) {
  const map = new Map((current || []).map((item) => [item[key], item]));
  for (const item of incoming || []) map.set(item[key], item);
  return [...map.values()];
}

export function workspaceCounts(workspace) {
  return {
    facilities: workspace.facilities.length,
    receipts: workspace.receipts.length,
    corrections: workspace.corrections.length,
    aliases: workspace.brandAliases.length,
    pendingFacilities: workspace.facilities.filter((item) => item.submissionStatus === 'pending-review').length,
    pendingCorrections: workspace.corrections.filter((item) => item.status === 'pending-review').length,
  };
}
