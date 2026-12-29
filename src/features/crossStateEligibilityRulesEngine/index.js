/**
 * @file index.js
 * @description Public reusable exports for the Cross-State Civic Service
 * Eligibility Rules and Jurisdiction Engine (#7339).
 *
 * Other civic workspaces can import either the headless engine API
 * (`createWorkspaceEngine`, `evaluateEligibilityRules`, `validateCatalog`, etc.)
 * or the reusable React workflow (`CrossStateEligibilityEngine`).
 */

export {
  DEFAULT_CATALOG,
  CATALOG_META,
  APPLICANT_CATEGORIES,
  JURISDICTION_DIRECTORY,
  OFFICIAL_SOURCES,
  CIVIC_SERVICES,
  RULE_LAYERS,
} from './catalog.js';

export {
  ENGINE_SCHEMA_VERSION,
  LAYER_SCOPES,
  LAYER_PRECEDENCE,
  LAYER_SCOPE_LABELS,
  DATA_STATUSES,
  OUTCOME_CODES,
  OFFICIAL_HOST_SUFFIXES,
  isValidIsoDate,
  isOfficialUrl,
  validateSourceRecord,
  validatePolicyField,
  validateRuleLayer,
  validateApplicantInput,
} from './schema.js';

export {
  SAFEGUARD_NOTICES,
  detectSensitiveData,
  redactText,
  sanitizeExportPayload,
} from './privacy.js';

export {
  STATUS_LABELS,
  OUTCOME_META,
  daysBetweenIso,
  evaluateSourceFreshness,
  resolveJurisdictionPath,
  layerMatchesContext,
  getLayerTemporalState,
  selectApplicableLayers,
  mergePolicyDetails,
  validateCatalog,
  evaluateEligibilityRules,
  createWorkspaceEngine,
  buildPlainTextSummary,
} from './engine.js';

export { default as CrossStateEligibilityEngine } from './CrossStateEligibilityEngine.jsx';
