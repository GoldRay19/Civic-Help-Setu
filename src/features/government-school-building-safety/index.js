/**
 * @file index.js
 * @description Main exports for the Government School Building Safety
 * and Essential Facilities Audit (#4290).
 */

export {
  GOV_SCHOOL_AUDIT_SCHEMA_VERSION,
  GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  FRESHNESS_INTERVALS_DAYS,
  AUTHORITY_TIERS,
  AVAILABILITY_STATES,
  CONTENT_LAYER_TYPES,
  INSPECTION_DIMENSIONS,
  DIMENSION_META,
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  AUDIT_STATUSES,
  AUDIT_STATUS_LABELS,
  ALLOWED_STATUS_TRANSITIONS,
  canTransitionAuditStatus,
  NON_LEGAL_FAULT_DISCLAIMER,
  EXTERNAL_SUBMISSION_NOTICE,
  evaluateSourceProvenance,
  validateSourceRecord,
  validateDimensionValue,
  validateDimensionEntry,
  validateComplaintChannel,
  validateObservationEntry,
  evaluateDimensionFreshness,
  generateAuditSummary,
  checkSourceCompatibility,
  migrateAuditRecordToV110,
  rollbackAuditRecordToV100,
} from './schemas/governmentSchoolBuildingSafetySchema.js';

export * from './utils/sourceUtils.js';
export * from './utils/complaintChannelUtils.js';
export * from './data/governmentSchoolBuildingSources.js';

export { default as SchoolDirectoryTable } from './components/SchoolDirectoryTable.jsx';
export { default as AuditForm } from './components/AuditForm.jsx';
export { default as StatusTracker } from './components/StatusTracker.jsx';
export { default as ChecklistExport } from './components/ChecklistExport.jsx';
export { default as GovernmentSchoolBuildingChecklist } from './components/GovernmentSchoolBuildingChecklist.jsx';
