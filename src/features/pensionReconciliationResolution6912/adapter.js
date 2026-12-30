/**
 * @file adapter.js
 * @description Issue #6912 domain adapter reusing the vetted pension source catalog,
 * privacy guardrails, freshness evaluator, and routing engine from
 * `pensionReconciliationGuide6892` while enforcing strict #6912 identity,
 * isolated storage key (`chs_pension_reconciliation_6912_v1`), and a 4-tier
 * Central/State/District/Local-Body comparison matrix.
 */

import {
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  CORRECTION_CATEGORIES,
  CORRECTION_CATEGORY_IDS,
  CYCLE_STATUSES,
  CYCLE_STATUS_IDS,
  DEFAULT_SELECTION,
  FRESHNESS_THRESHOLDS_DAYS,
  getTodayIsoDate,
  GRIEVANCE_PROGRESS_OPTIONS,
  isValidIsoDate,
  isValidMonth,
  ISSUE_SCENARIOS,
  JURISDICTION_LEVELS,
  PENSION_TRACKS,
  SCHEMA_VERSION,
  SETTING_TYPES,
  SOCIAL_SUB_SCHEMES,
  validateSelection,
} from '../pensionReconciliationGuide6892/schema.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  detectSensitiveData,
  maskReferenceLast4,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizeOfficialUrl,
  toPublicCatalogRecord,
} from '../pensionReconciliationGuide6892/privacy.js';
import {
  NON_GOVERNMENT_NOTICE,
  OFFICIAL_SOURCES,
  PRIVACY_NOTICE,
  SOURCE_MAP,
  STATE_PROFILES,
  STATUS_EXPLAINERS,
  SYNTHETIC_SAMPLE_CYCLES,
} from '../pensionReconciliationGuide6892/sources.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildEscalationPacketDraft,
  evaluateSourceFreshness,
  exportPublicSourcesCsv,
  filterStatusExplainers,
  getStateProfile,
  listPublicSources,
  resolvePensionRoute,
  summarizeReconciliation,
  validateReconciliationCycle,
} from '../pensionReconciliationGuide6892/workflowEngine.js';

export const FEATURE_ID = 'pension-disbursement-reconciliation-resolution-6912';
export const ISSUE_NUMBER = 6912;
export const STORAGE_KEY = 'chs_pension_reconciliation_6912_v1';
export const RULE_VERSION = `${CATALOG_VERSION}-6912`;
export const VALID_STATE_CODES = Object.freeze(STATE_PROFILES.map((profile) => profile.code));

export const DEFAULT_SESSION_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  consentToStoreLocally: false,
  selection: DEFAULT_SELECTION,
  entries: Object.freeze([]),
  checkedDocIds: Object.freeze([]),
  privateNotes: '',
  isPublicView: false,
});

export {
  ALLOWED_OFFICIAL_HOSTS,
  buildDocumentChecklist,
  CATALOG_AS_OF_DATE,
  CATALOG_VERSION,
  CORRECTION_CATEGORIES,
  CORRECTION_CATEGORY_IDS,
  CYCLE_STATUSES,
  CYCLE_STATUS_IDS,
  DEFAULT_SELECTION,
  detectSensitiveData,
  evaluateSourceFreshness,
  exportPublicSourcesCsv,
  filterStatusExplainers,
  FRESHNESS_THRESHOLDS_DAYS,
  getStateProfile,
  getTodayIsoDate,
  GRIEVANCE_PROGRESS_OPTIONS,
  isValidIsoDate,
  isValidMonth,
  ISSUE_SCENARIOS,
  JURISDICTION_LEVELS,
  listPublicSources,
  maskReferenceLast4,
  neutralizeCsvCell,
  NON_GOVERNMENT_NOTICE,
  OFFICIAL_SOURCES,
  PENSION_TRACKS,
  PRIVACY_NOTICE,
  redactSensitiveText,
  resolvePensionRoute,
  sanitizeOfficialUrl,
  SCHEMA_VERSION,
  SETTING_TYPES,
  SOCIAL_SUB_SCHEMES,
  SOURCE_MAP,
  STATE_PROFILES,
  STATUS_EXPLAINERS,
  summarizeReconciliation,
  SYNTHETIC_SAMPLE_CYCLES,
  toPublicCatalogRecord,
  validateReconciliationCycle,
  validateSelection,
};

function resolveStorage(adapter) {
  if (adapter) return adapter;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isValidMonth(raw.month)) return null;
  const expected = Number(raw.expectedRupees);
  const received = Number(raw.receivedRupees);
  if (!Number.isFinite(expected) || expected < 0 || !Number.isFinite(received) || received < 0) {
    return null;
  }
  const status = CYCLE_STATUS_IDS.includes(raw.status) ? raw.status : 'missing';
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `cycle-${raw.month}`;
  return {
    id,
    month: raw.month,
    expectedRupees: Math.round(expected * 100) / 100,
    receivedRupees: Math.round(received * 100) / 100,
    status,
    referenceHint: maskReferenceLast4(raw.referenceHint || ''),
    isSynthetic: raw.isSynthetic === true,
    isPublicView: false,
  };
}

export function sanitizeStateForSave(rawState) {
  const input = rawState && typeof rawState === 'object' ? rawState : {};
  const entries = Array.isArray(input.entries)
    ? input.entries.map(sanitizeEntry).filter(Boolean).slice(0, 60)
    : [];
  const checkedDocIds = Array.isArray(input.checkedDocIds)
    ? [...new Set(input.checkedDocIds.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.slice(0, 64)))]
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: input.consentToStoreLocally === true,
    selection: validateSelection(input.selection || DEFAULT_SELECTION, VALID_STATE_CODES),
    entries,
    checkedDocIds,
    privateNotes: redactSensitiveText(typeof input.privateNotes === 'string' ? input.privateNotes : '', 600),
    isPublicView: false,
  };
}

export function loadStoredState(storageAdapter) {
  const store = resolveStorage(storageAdapter);
  if (!store) {
    return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
  }

  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Browser storage is unavailable. Continuing in memory-only mode.',
    };
  }

  if (!raw) {
    return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      try {
        store.removeItem(STORAGE_KEY);
      } catch {
        // Ignore cleanup failure in restricted browsing contexts.
      }
      return {
        state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
        warning: 'Saved local data used an outdated schema and was cleared back to memory-only mode.',
      };
    }
    if (parsed.consentToStoreLocally !== true) {
      return { state: sanitizeStateForSave(DEFAULT_SESSION_STATE), warning: '' };
    }
    return {
      state: sanitizeStateForSave({ ...parsed, consentToStoreLocally: true }),
      warning: '',
    };
  } catch {
    try {
      store.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup failure in restricted browsing contexts.
    }
    return {
      state: sanitizeStateForSave(DEFAULT_SESSION_STATE),
      warning: 'Saved local data was corrupted and cleared. Continuing in memory-only mode.',
    };
  }
}

export function saveStoredState(nextState, storageAdapter) {
  const clean = sanitizeStateForSave(nextState);
  if (!clean.consentToStoreLocally) {
    return { saved: false, error: '' };
  }
  const store = resolveStorage(storageAdapter);
  if (!store) {
    return {
      saved: false,
      error: 'Browser storage is unavailable. Changes stay in memory until this tab closes.',
    };
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(clean));
    return { saved: true, error: '' };
  } catch {
    return {
      saved: false,
      error: 'Could not save to browser storage (quota or privacy restriction). Continuing in memory-only mode.',
    };
  }
}

export function clearStoredState(storageAdapter) {
  const store = resolveStorage(storageAdapter);
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsing contexts.
  }
}

/**
 * Build an explicit 4-tier matrix contrasting Central, State/UT, District, and Local-Body
 * responsibilities and representative official-source freshness for the active selection.
 */
export function buildJurisdictionMatrix(rawSelection, asOfDate = CATALOG_AS_OF_DATE) {
  const route = resolvePensionRoute(rawSelection, asOfDate);
  const allRelevant = [...route.primarySources, ...route.secondarySources];

  const tierDefinitions = [
    {
      level: 'central',
      label: 'Central Government',
      responsibility:
        'National policy, statutory pension rules, central civil/defence/railway/EPFO/NPS schemes, PFMS rail, Jeevan Pramaan DLC, RBI CMS banking ombudsman, and NSAP central share.',
    },
    {
      level: 'state',
      label: 'State / UT Government',
      responsibility: `State pension sanction rules, treasury/AG A&E scrolls, top-up shares, and State grievance portals for ${route.stateProfile.name}. ${route.stateProfile.cycleNote}`,
    },
    {
      level: 'district',
      label: 'District Administration & Treasury',
      responsibility: `${route.stateProfile.districtOffice} — scroll reconciliation, failed-credit logs, physical verification oversight, and counter acknowledgements.`,
    },
    {
      level: 'local_body',
      label: 'Local Body (Municipal / Gram Panchayat)',
      responsibility: route.stateProfile.localBodyNote,
    },
  ];

  return tierDefinitions.map((tier) => {
    const matching = allRelevant.filter((src) => src.jurisdictionLevel === tier.level);
    const rep = matching[0] || null;
    return {
      level: tier.level,
      label: tier.label,
      responsibility: tier.responsibility,
      sourceCount: matching.length,
      representative: rep,
      geography: rep ? rep.applicableGeography : route.stateProfile.name,
      ruleVersion: rep ? rep.ruleOrNoticeVersion : 'Not pinned locally — confirm at office desk',
      freshness: rep ? rep.freshness : null,
      status: rep ? rep.verificationStatus : 'unavailable',
    };
  });
}

export function buildEscalationPacketDraft6912(
  rawSelection,
  entries,
  checkedDocIds,
  privateNotes = '',
  asOfDate = CATALOG_AS_OF_DATE,
) {
  const draft = buildEscalationPacketDraft(rawSelection, entries, checkedDocIds, privateNotes, asOfDate);
  return {
    ...draft,
    text: draft.text.replace('ISSUE #6892', `ISSUE #${ISSUE_NUMBER}`),
  };
}

export function buildCorrectionReportDraft6912(rawInput, asOfDate = CATALOG_AS_OF_DATE) {
  const result = buildCorrectionReportDraft(rawInput, asOfDate);
  if (!result.draft) return result;
  return {
    ...result,
    draft: {
      ...result.draft,
      text: result.draft.text.replace('Issue #6892', `Issue #${ISSUE_NUMBER}`),
    },
  };
}

export function exportPrivateSummaryJson6912(state, asOfDate = CATALOG_AS_OF_DATE) {
  const selection = validateSelection(state?.selection, VALID_STATE_CODES);
  const entries = Array.isArray(state?.entries) ? state.entries : [];
  const summary = summarizeReconciliation(entries);
  const effectiveAsOf = isValidIsoDate(asOfDate) ? asOfDate : CATALOG_AS_OF_DATE;

  return JSON.stringify(
    {
      feature: FEATURE_ID,
      issueNumber: ISSUE_NUMBER,
      catalogVersion: CATALOG_VERSION,
      ruleVersion: RULE_VERSION,
      asOfDate: effectiveAsOf,
      isPublicView: false,
      notice: NON_GOVERNMENT_NOTICE,
      selection,
      summary,
      entries: entries.map((row) => ({
        month: row.month,
        expectedRupees: row.expectedRupees,
        receivedRupees: row.receivedRupees,
        status: row.status,
        referenceHint: maskReferenceLast4(row.referenceHint || ''),
        isSynthetic: row.isSynthetic === true,
        isPublicView: false,
      })),
      checkedDocIds: Array.isArray(state?.checkedDocIds) ? state.checkedDocIds : [],
      privateNotes: redactSensitiveText(state?.privateNotes || '', 600),
    },
    null,
    2,
  );
}
