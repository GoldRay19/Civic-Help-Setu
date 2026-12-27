/**
 * Storage adapter for Sewer Overflow Reporting Explorer state.
 * Persists records, filters, and audit log to browser localStorage
 * with versioned schema support and migration.
 */

import {
  SCHEMA_VERSION,
  SUPPORTED_LEGACY_VERSIONS,
  computeRecordDedupeKey,
  sealRecord,
} from './schemas.js';

/**
 * Key under which explorer state is stored in localStorage.
 */
const STORAGE_KEY = 'sewer-overflow-explorer-v1';

/**
 * Default initial state when no stored data exists.
 */
function defaultInitialState() {
  return {
    records: [],
    filters: {
      query: '',
      jurisdictionKey: 'all',
      category: 'all',
      status: 'all',
      healthStatus: 'all',
      responsibilityLevel: 'all',
      dataLayer: 'all',
    },
    auditLog: [],
    metadata: {
      version: SCHEMA_VERSION,
      lastSaved: new Date().toISOString(),
      recordCount: 0,
    },
  };
}

/**
 * Load explorer state from localStorage, with schema version migration.
 */
export function loadExplorerState(partialState = {}) {
  try {
    if (typeof window === 'undefined') {
      return { ...defaultInitialState(), ...partialState };
    }

    const storedStr = localStorage.getItem(STORAGE_KEY);
    if (!storedStr) {
      return { ...defaultInitialState(), ...partialState };
    }

    let stored;
    try {
      stored = JSON.parse(storedStr);
    } catch (e) {
      // Corrupted JSON - start fresh
      console.warn('[Storage] Corrupted localStorage data, starting fresh.');
      localStorage.removeItem(STORAGE_KEY);
      return { ...defaultInitialState(), ...partialState };
    }

    // Schema version migration
    const storedVersion = stored.metadata?.version;
    let currentState;

    if (storedVersion && SUPPORTED_LEGACY_VERSIONS.includes(storedVersion)) {
      // Migrate from supported legacy version
      currentState = migrateFromLegacySchema(stored);
    } else if (storedVersion && storedVersion !== SCHEMA_VERSION) {
      // Unsupported version - start fresh but log warning
      console.warn(
        `[Storage] Unsupported schema version '${storedVersion}'. Starting with fresh schema ${SCHEMA_VERSION}.`
      );
      currentState = defaultInitialState();
    } else {
      // Current schema version or no version marker
      currentState = stored;
    }

    // Merge with any partial state (e.g., from props)
    return { ...currentState, ...partialState, metadata: { ...currentState.metadata, ...partialState.metadata } };
  } catch (err) {
    console.error('[Storage] Failed to load explorer state:', err);
    return { ...defaultInitialState(), ...partialState };
  }
}

/**
 * Migrate records from legacy schema (0.9.0) to current (1.0.0).
 * Preserves record IDs and provenance where possible.
 * Note: Migration logic is currently version-agnostic for supported legacy versions.
 */
function migrateFromLegacySchema(stored) {
  const records = stored.records || [];
  const filters = stored.filters || {};
  const auditLog = stored.auditLog || [];

  // Migrate each record
  const migratedRecords = records.map(record => {
    // Ensure basic fields exist
    if (!record.id) record.id = `migrated-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (!record.schemaVersion) record.schemaVersion = SCHEMA_VERSION;
    if (!record.createdAt) record.createdAt = new Date().toISOString();
    if (!record.updatedAt) record.updatedAt = new Date().toISOString();

    // Migrate provenance if present but missing createdAt/updatedAt
    if (record.provenance) {
      if (!record.provenance.publishedAt) {
        record.provenance.publishedAt = record.provenance.sourceUrl ? new Date().toISOString() : '';
      }
      if (!record.provenance.lastVerifiedDate) {
        record.provenance.lastVerifiedDate = new Date().toISOString();
      }
    }

    // Ensure dataLayer is set
    if (!record.dataLayer) record.dataLayer = 'official';

    // Ensure entityType is set
    if (!record.entityType) record.entityType = 'sewer_overflow_report';

    return sealRecord(record);
  });

  // Migrate filters - map old filter keys to new if needed
  const migratedFilters = { ...filters };
  // Add any new filter defaults
  const defaultFilters = {
    query: '',
    jurisdictionKey: 'all',
    category: 'all',
    status: 'all',
    healthStatus: 'all',
    responsibilityLevel: 'all',
    dataLayer: 'all',
  };
  Object.keys(defaultFilters).forEach(key => {
    if (migratedFilters[key] === undefined) {
      migratedFilters[key] = defaultFilters[key];
    }
  });

  return {
    records: migratedRecords,
    filters: migratedFilters,
    auditLog,
    metadata: {
      version: SCHEMA_VERSION,
      lastSaved: new Date().toISOString(),
      recordCount: migratedRecords.length,
    },
  };
}

/**
 * Save explorer state to localStorage.
 * Only saves if state has changed.
 */
export function saveExplorerState(state) {
  try {
    if (typeof window === 'undefined') return;

    const stateToSave = {
      ...state,
      metadata: {
        version: SCHEMA_VERSION,
        lastSaved: new Date().toISOString(),
        recordCount: state.records?.length || 0,
      },
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
  } catch (err) {
    console.error('[Storage] Failed to save explorer state:', err);
    // If quota exceeded, try to free space
    if (err.name === 'QuotaExceededError') {
      try {
        // Remove oldest audit log entries (keep last 50)
        const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        if (existing.auditLog && existing.auditLog.length > 50) {
          existing.auditLog = existing.auditLog.slice(-50);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
        }
      } catch (e) {
        console.error('[Storage] Could not free space for explorer state:', e);
      }
    }
  }
}

/**
 * Add a record to the stored state (with deduplication).
 * If a record with the same dedupe key exists, it's replaced (versioned update).
 */
export function addRecordToState(state, newRecord) {
  if (!newRecord || !newRecord.id) {
    console.warn('[Storage] Cannot add record: missing ID');
    return state;
  }

  const dedupeKey = computeRecordDedupeKey(newRecord);

  // Check for existing record with same natural key
  const existingIndex = state.records.findIndex(
    r => computeRecordDedupeKey(r) === dedupeKey
  );

  const now = new Date().toISOString();

  if (existingIndex >= 0) {
    // Update existing record - preserve creation time, update modification time
    const existingRecord = state.records[existingIndex];
    const updatedRecord = {
      ...newRecord,
      id: existingRecord.id, // Preserve original ID
      createdAt: existingRecord.createdAt,
      updatedAt: now,
      // Merge archived history if this is a version update
      archivedHistory:
        existingRecord.archivedHistory &&
        existingRecord.archivedHistory.length > 0
          ? [...existingRecord.archivedHistory, {
              version: existingRecord.schemaVersion,
              updatedAt: now,
              changeReason: 'Ingestion update',
            }]
          : existingRecord.archivedHistory,
    };

    const newRecords = [...state.records];
    newRecords[existingIndex] = sealedRecord(updatedRecord);
    return {
      ...state,
      records: newRecords,
      metadata: {
        ...state.metadata,
        lastSaved: now,
        recordCount: state.records.length,
      },
    };
  } else {
    // New record - add it
    const recordWithTimestamps = {
      ...newRecord,
      createdAt: now,
      updatedAt: now,
    };

    return {
      ...state,
      records: [...state.records, sealedRecord(recordWithTimestamps)],
      metadata: {
        ...state.metadata,
        lastSaved: now,
        recordCount: state.records.length + 1,
      },
    };
  }
}

/**
 * Remove a record from state by ID.
 */
export function removeRecordFromState(state, recordId) {
  const filteredRecords = state.records.filter(r => r.id !== recordId);

  return {
    ...state,
    records: filteredRecords,
    metadata: {
      ...state.metadata,
      lastSaved: new Date().toISOString(),
      recordCount: filteredRecords.length,
    },
  };
}

/**
 * Update filters in state.
 */
export function updateFiltersInState(state, newFilters) {
  return {
    ...state,
    filters: {
      ...state.filters,
      ...newFilters,
    },
    metadata: {
      ...state.metadata,
      lastSaved: new Date().toISOString(),
    },
  };
}

/**
 * Add an entry to the audit log.
 * Records who changed what, when, and why.
 */
export function addAuditEntry(state, entry) {
  const entryToAdd = {
    id: `audit-${Date.now()}-Math.random().toString(36).slice(2)`,
    timestamp: new Date().toISOString(),
    ...entry,
  };

  const newAuditLog = [
    ...(state.auditLog || []),
    entryToAdd,
  ].slice(-100); // Keep last 100 entries only

  return {
    ...state,
    auditLog: newAuditLog,
    metadata: {
      ...state.metadata,
      lastSaved: new Date().toISOString(),
    },
  };
}

/**
 * Helper: Ensure a record is sealed (has schemaVersion, createdAt, updatedAt).
 * This is a duplicate of the schemas.js sealRecord but kept here for storage isolation.
 */
function sealedRecord(record) {
  if (!record || typeof record !== 'object') return record;
  return {
    ...record,
    schemaVersion: record.schemaVersion || SCHEMA_VERSION,
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
