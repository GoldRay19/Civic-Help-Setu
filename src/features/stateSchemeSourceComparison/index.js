/**
 * @file index.js
 * @description Public reusable exports for the State Scheme Eligibility Source
 * Comparison and Change Log (#7898).
 */

export {
  CATALOG_METADATA,
  SCHEME_CATALOG,
} from './catalog.js';

export {
  SCHEMA_VERSION,
  MIN_SELECTED_SCHEMES,
  MAX_SELECTED_SCHEMES,
  DEFAULT_STALE_THRESHOLD_DAYS,
  DEFAULT_REFERENCE_DATE,
  CHECKLIST_STORAGE_KEY,
  CRITERION_DIMENSIONS,
  PLAIN_LANGUAGE_STEPS,
  SAFEGUARD_NOTICES,
  SOURCE_STATUSES,
  OFFICIAL_HOST_SUFFIXES,
  isValidIsoDate,
  isOfficialGovUrl,
  detectSensitiveData,
  redactSensitiveText,
  validateSourceRecord,
  validateDraftUpdate,
} from './schema.js';

export {
  STATUS_META,
  daysBetweenIso,
  evaluateSourceRecord,
  validateCatalog,
  buildSchemeChangeLog,
  buildComparisonMatrix,
  buildPlainTextComparisonSummary,
} from './engine.js';

export { default as StateSchemeSourceComparison } from './StateSchemeSourceComparison.jsx';
