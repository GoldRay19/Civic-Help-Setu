/**
 * Schema migration and rollback helpers for the Local Market Fire Safety
 * Inspection and Corrective Action Transparency Tracker (#4335).
 *
 * Supports deterministic, non-destructive upgrades and rollbacks between
 * schema versions `1.0.0` and `1.1.0`.
 */

import { MARKET_FIRE_SCHEMA_VERSION } from '../constants/marketFireSafety.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export const DRAFT_V100 = '1.0.0';
export const DRAFT_V110 = '1.1.0';

/**
 * Upgrades a v1.0.0 market fire-safety draft record to v1.1.0 while preserving
 * all user checklist ticks, hazard observations, timeline entries, and evidence metadata.
 */
export function migrateMarketFireDraftToV110(draft) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    throw new Error('Draft record must be an object.');
  }

  const version = draft.schemaVersion || DRAFT_V100;
  if (![DRAFT_V100, DRAFT_V110].includes(version)) {
    throw new Error(`Unsupported draft schemaVersion "${version}".`);
  }

  const existingForm = draft.form && typeof draft.form === 'object' ? draft.form : {};
  const migratedForm = {
    state: existingForm.state || 'Delhi',
    marketType: existingForm.marketType || 'not_selected',
    hazardCategory: existingForm.hazardCategory || 'not_selected',
    marketLabel: sanitizePlainText(existingForm.marketLabel || '', { max: 120, multiline: false }),
    localityZone: sanitizePlainText(existingForm.localityZone || '', { max: 120, multiline: false }),
    exitCondition: existingForm.exitCondition || 'Not checked',
    wiringCondition: existingForm.wiringCondition || 'Not checked',
    extinguisherAccess: existingForm.extinguisherAccess || 'Not checked',
    followupStatus: existingForm.followupStatus || 'observed_unverified',
    observationDate: existingForm.observationDate || '',
    followupDate: existingForm.followupDate || '',
    userNotes: sanitizePlainText(existingForm.userNotes || '', { max: 1000 }),
  };

  return {
    ...draft,
    schemaVersion: DRAFT_V110,
    observationOrigin: draft.observationOrigin || 'community_unverified',
    userReviewConfirmed: Boolean(draft.userReviewConfirmed),
    workflowStageFocus: draft.workflowStageFocus || 'hazard_observation',
    form: migratedForm,
    checkedIds: draft.checkedIds && typeof draft.checkedIds === 'object' ? { ...draft.checkedIds } : {},
    timelineEntries: Array.isArray(draft.timelineEntries) ? [...draft.timelineEntries] : [],
    evidenceItems: Array.isArray(draft.evidenceItems) ? [...draft.evidenceItems] : [],
  };
}

/**
 * Safely rolls back a v1.1.0 draft record to v1.0.0 without discarding core
 * checklist states, timeline milestones, or evidence inventory metadata.
 */
export function rollbackMarketFireDraftToV100(draft) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    throw new Error('Draft record must be an object.');
  }

  const clone = { ...draft };
  delete clone.observationOrigin;
  delete clone.userReviewConfirmed;
  delete clone.workflowStageFocus;

  return {
    ...clone,
    schemaVersion: DRAFT_V100,
  };
}

/**
 * Upgrades a catalog source record forward-compatibly (adding workflowStages/recordTier defaults).
 */
export function migrateCatalogRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Catalog record must be an object.');
  }
  return {
    ...record,
    schemaVersion: MARKET_FIRE_SCHEMA_VERSION,
    recordTier: record.recordTier || 'official_guidance',
    workflowStages:
      Array.isArray(record.workflowStages) && record.workflowStages.length > 0
        ? [...record.workflowStages]
        : ['disclosure_lookup'],
    hazardScopes:
      Array.isArray(record.hazardScopes) && record.hazardScopes.length > 0
        ? [...record.hazardScopes]
        : ['blocked_exits'],
  };
}

/**
 * Rolls back an augmented catalog record by removing non-core v1.1 overlay fields.
 */
export function rollbackCatalogRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Catalog record must be an object.');
  }
  const clone = { ...record };
  delete clone.reviewMeta;
  delete clone.freshness;
  delete clone.matchExplanation;
  return clone;
}
