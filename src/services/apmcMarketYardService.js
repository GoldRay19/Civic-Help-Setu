import {
  AUTHORITY_LEVELS,
  APMC_SCHEMA_VERSION,
  APMC_SOURCE_REVIEW_DAYS,
  FEE_HEADS,
  TRADER_LICENCE_CATEGORIES,
  VERIFICATION_MARK_STATUSES,
  SOURCE_REVIEW_STATES,
  OFFICIAL_SOURCES,
} from '../data/apmcMarketYardData.js';
import {
  MISSING_SCHEDULE_GAPS,
  COMMODITY_RULE_DIFFERENCES,
} from '../features/apmcMarketYardDirectory/catalog.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import { roleOf, checkPermission } from '../services/accessControl.js';

const validIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const validHttpsUrl = (value) => {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
};
const nonEmptyString = (value) => typeof value === 'string' && Boolean(value.trim());
const validHistory = (history) => Array.isArray(history) && history.length > 0
  && history.every((item) => Number.isInteger(item?.version) && item.version > 0
    && validIsoDate(item?.changedAt) && nonEmptyString(item?.note));

/**
 * Validates an official source payload for the APMC market-yard directory.
 * Mirrors the structure of validateMarketSource from the market auction transparency service.
 */
export function validateApmcSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) return ['Source record must be an object.'];
  if (source.schemaVersion !== APMC_SCHEMA_VERSION) errors.push('Source schema version is missing or unsupported.');
  if (typeof source.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source.id)) errors.push('Source ID must be a stable lowercase slug.');
  if (!nonEmptyString(source.sourceName)) errors.push('Source name is required.');
  if (!nonEmptyString(source.issuingAuthority)) errors.push('Issuing authority is required.');
  if (!nonEmptyString(source.jurisdiction)) errors.push('Jurisdiction is required.');
  if (!nonEmptyString(source.authorityLevel) || !nonEmptyString(source.settingScope)) errors.push('Authority level and setting scope are required.');
  if (!nonEmptyString(source.recordStatus) || !nonEmptyString(source.bindingStatus) || !nonEmptyString(source.scopeNote)) errors.push('Source status, scope label, and scope note are required.');
  if (!nonEmptyString(source.summary)) errors.push('Source summary is required.');
  if (!validHttpsUrl(source.canonicalUrl)) errors.push('Canonical URL must use HTTPS.');
  if (!validIsoDate(source.publicationDate)) errors.push('Publication date must be YYYY-MM-DD or null.');
  if (source.effectiveDate != null && !validIsoDate(source.effectiveDate)) errors.push('Effective date must be YYYY-MM-DD or null.');
  if (!Number.isInteger(source.version) || source.version < 1) errors.push('Source version must be a positive integer.');
  if (!validHistory(source.changeHistory)) errors.push('Dated source change history is required.');
  if (source.reviewStatus && !SOURCE_REVIEW_STATES.has(source.reviewStatus)) errors.push('Invalid review status.');
  return errors;
}

/**
 * Validates a disclosure/record payload for the APMC market-yard directory.
 */
export function validateApmcDisclosure(record, sources = []) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['Disclosure record must be an object.'];
  if (record.schemaVersion !== APMC_SCHEMA_VERSION) errors.push('Disclosure schema version is missing or unsupported.');
  if (typeof record.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id)) errors.push('Disclosure ID must be a stable lowercase slug.');
  if (!FEE_HEADS.some(({ id }) => id === record.feeHeadId) && record.feeHeadId != null) errors.push('Fee head ID is not supported.');
  if (record.licenceCategoryId && !TRADER_LICENCE_CATEGORIES.some(({ id }) => id === record.licenceCategoryId)) errors.push('Licence category ID is not supported.');
  if (record.settingType && !['mandi_apmc_weighbridge', 'public_weighbridge', 'market_retail_scale', 'market_bulk_platform'].includes(record.settingType)) errors.push('Setting type is not supported.');
  if (record.verificationMarkStatus && !VERIFICATION_MARK_STATUSES.some(({ id }) => id === record.verificationMarkStatus)) errors.push('Verification mark status is not supported.');
  if (!['published', 'unverified', 'expired', 'stale', 'conflicting'].includes(record.status)) errors.push('Disclosure status is not supported.');
  if (!nonEmptyString(record.bindingStatus)) errors.push('Disclosure scope/binding label is required.');
  if (record.sourceId && sources.length > 0 && !sources.some(({ id }) => id === record.sourceId)) errors.push('Disclosure must reference an included source.');
  if (!Number.isInteger(record.version) || record.version < 1) errors.push('Disclosure version must be a positive integer.');
  if (!validHistory(record.changeHistory)) errors.push('Dated disclosure change history is required.');
  if (record.rate != null && (typeof record.rate !== 'number' || record.rate < 0)) errors.push('Rate must be a non-negative number.');
  return errors;
}

/**
 * Assesses the freshness of an APMC source record, mirroring the pattern from
 * assessMarketSourceFreshness. Returns { state: 'current-review'|'stale'|'unknown', ageDays, needsReview }.
 */
export function assessApmcSourceFreshness(source, asOf = new Date()) {
  if (!validIsoDate(source?.lastCheckedAt)) return { state: 'unknown', ageDays: null, needsReview: true };
  const checkedAt = new Date(`${source.lastCheckedAt}T00:00:00Z`);
  const ageDays = Math.floor((asOf.getTime() - checkedAt.getTime()) / 86400000);
  if (ageDays < 0) return { state: 'future-dated', ageDays, needsReview: true };
  if (ageDays > APMC_SOURCE_REVIEW_DAYS) return { state: 'stale', ageDays, needsReview: true };
  return { state: 'current-review', ageDays, needsReview: false };
}

/**
 * Merges existing and incoming source records, keeping the highest version for each ID.
 * Duplicate-ingestion prevention: if incoming has a lower or equal version, it is rejected.
 */
export function mergeApmcSources(existing = [], incoming = []) {
  const records = new Map();
  [...existing, ...incoming].forEach((source) => {
    if (!source?.id || validateApmcSource(source).length) return;
    const current = records.get(source.id);
    if (!current || source.version > current.version) records.set(source.id, source);
  });
  return [...records.values()].sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

/**
 * Searches and filters APMC market-yard records.
 * Supports query, feeHead, licenceCategory, settingType, status, authorityLevel, jurisdiction, date ranges, and sort.
 */
export function searchApmcRecords({
  query = '', feeHeadId = 'all', licenceCategoryId = 'all', settingType = 'all',
  status = 'all', authorityLevel = 'all', jurisdiction = 'all',
  dateFrom, dateTo, sortBy = 'relevance',
  records = [...STATE_MARKET_RECORDS, ...USER_REPORTED_CHARGES],
} = {}) {
  const needle = String(query).trim().toLocaleLowerCase();
  const effectiveRecords = records.filter((record) => {
    // Fee head filter
    if (feeHeadId !== 'all' && record.feeHeadId !== feeHeadId) return false;
    // Licence category filter
    if (licenceCategoryId !== 'all' && record.licenceCategoryId !== licenceCategoryId) return false;
    // Setting type filter
    if (settingType !== 'all' && record.settingType !== settingType) return false;
    // Status filter
    if (status !== 'all' && record.status !== status) return false;
    // Authority level filter
    if (authorityLevel !== 'all' && record.authorityLevel !== authorityLevel) return false;
    // Jurisdiction filter
    if (jurisdiction !== 'all') {
      const jur = String(record.jurisdiction || '').toLowerCase();
      const target = String(jurisdiction).toLowerCase();
      if (jur !== target && jur !== 'all india') return false;
    }
    // Date from filter
    if (dateFrom && validIsoDate(dateFrom)) {
      if (!validIsoDate(record.effectiveDate) || record.effectiveDate < dateFrom) return false;
    }
    // Date to filter
    if (dateTo && validIsoDate(dateTo)) {
      if (!validIsoDate(record.effectiveDate) || record.effectiveDate > dateTo) return false;
    }
    // Query filter
    if (needle) {
      const searchable = [
        record.feeHeadId,
        record.licenceCategoryId,
        record.settingType,
        record.jurisdiction,
        record.authorityLevel,
        record.notes,
        record.sourceId,
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      if (!searchable.includes(needle)) return false;
    }
    return true;
  });

  // Sorting
  let sorted = [...effectiveRecords];
  if (sortBy === 'newest_checked') {
    sorted.sort((a, b) => String(b.lastCheckedAt || '').localeCompare(String(a.lastCheckedAt || '')));
  } else if (sortBy === 'oldest_checked') {
    sorted.sort((a, b) => String(a.lastCheckedAt || '').localeCompare(String(b.lastCheckedAt || '')));
  } else if (sortBy === 'authority_level') {
    sorted.sort((a, b) => {
      const ordA = AUTHORITY_LEVELS.find((l) => l.id === a.authorityLevel)?.order || 99;
      const ordB = AUTHORITY_LEVELS.find((l) => l.id === b.authorityLevel)?.order || 99;
      return ordA - ordB || String(a.title).localeCompare(String(b.title));
    });
  } else if (sortBy === 'staleness_risk') {
    sorted.sort((a, b) => {
      const freshnessA = assessApmcSourceFreshness(a);
      const freshnessB = assessApmcSourceFreshness(b);
      const scoreA = (freshnessA.isStale ? 10 : 0) + (freshnessA.needsReview ? 5 : 0);
      const scoreB = (freshnessB.isStale ? 10 : 0) + (freshnessB.needsReview ? 5 : 0);
      return scoreB - scoreA || String(a.title).localeCompare(String(b.title));
    });
  } else {
    // relevance (default) - sort by effectiveDate desc then title
    sorted.sort((a, b) => {
      const dateCmp = new Date(b.effectiveDate || '1970-01-01') - new Date(a.effectiveDate || '1970-01-01');
      return dateCmp !== 0 ? dateCmp : a.title.localeCompare(b.title);
    });
  }

  return {
    results: sorted,
    orderingExplanation: sortBy !== 'relevance' ? getSortExplanation(sortBy) : 'Sorted by relevance (effective date descending, then title).',
  };
}

/**
 * Returns a human-readable ordering explanation for each sort mode.
 */
function getSortExplanation(sortBy) {
  const explanations = {
    newest_checked: 'Sorted by newest last-checked timestamp descending.',
    oldest_checked: 'Sorted by oldest last-checked timestamp ascending so stale items surface first.',
    authority_level: 'Sorted by authority hierarchy (Central -> State -> District -> Municipal -> APMC).',
    staleness_risk: 'Sorted by governance caution priority (stale, needing review, conflicts first).',
  };
  return explanations[sortBy] || 'Sorted by relevance.';
}

/**
 * Gets the jurisdiction status for a given state/UT, mirroring the pattern from
 * getMarketJurisdictionStatus. Reports how many verified records exist for that jurisdiction.
 */
export function getApmcJurisdictionStatus(stateOrUt, records = [...STATE_MARKET_RECORDS, ...USER_REPORTED_CHARGES]) {
  const allStates = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
    'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
    'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
    'Lakshadweep', 'Puducherry',
  ];
  if (!allStates.includes(stateOrUt)) {
    return { state: 'unsupported', jurisdiction: stateOrUt || null, records: [], explanation: 'Select an Indian State or Union Territory to check the coverage recorded by this hub.' };
  }
  const matching = records.filter((record) => record.jurisdiction === stateOrUt);
  if (!matching.length) {
    return { state: 'unknown', jurisdiction: stateOrUt, records: [], explanation: `No APMC market-yard records have been verified in this hub for ${stateOrUt}. This does not mean no rules or notices exist.` };
  }
  return { state: 'available', jurisdiction: stateOrUt, records: matching, explanation: `Only the linked, dated public records are shown for ${stateOrUt}. Verify the current fee schedule and licence process with the responsible official market authority.` };
}

/**
 * Validates an APMC observation draft (jurisdiction, topic, dates, PII checks).
 * Mirrors validateMarketObservation from the market auction transparency service.
 */
export function validateApmcObservation(draft = {}) {
  const errors = [];
  const validTopics = Object.freeze([
    'fee-heads', 'trader-licence', 'weighbridge-calibration', 'late-renewal',
    'category-change', 'arrears', 'user-reported-charge',
  ]);
  if (!validTopics.some((t) => t === draft.topic)) errors.push('Select a valid APMC directory topic.');
  if (draft.jurisdiction && !['Maharashtra', 'Karnataka', 'Uttar Pradesh', 'Madhya Pradesh', 'Gujarat'].includes(draft.jurisdiction)) errors.push('Select a valid Indian State or UT with recorded APMC records.');
  if (draft.observedAt && !validIsoDate(draft.observedAt)) errors.push('Observation date must be a valid YYYY-MM-DD date.');
  if (draft.observedAt && validIsoDate(draft.observedAt) && Date.parse(`${draft.observedAt}T00:00:00Z`) > new Date().getTime()) errors.push('Observation date cannot be in the future.');
  if (draft.notes != null && typeof draft.notes !== 'string') errors.push('Notes must be plain text.');
  if (draft.notes && String(draft.notes).length > 1000) errors.push('Notes must be 1000 characters or fewer.');
  const sensitiveContentDetected = /\\b(?:otp|password|passcode|pin)\\b/i.test(String(draft.notes || ''));
  if (sensitiveContentDetected) errors.push('Remove personal identifiers, contact details, account information, or credentials.');
  return { valid: errors.length === 0, errors, sensitiveContentDetected };
}

/**
 * Builds a preparation summary for the APMC market-yard directory,
 * mirroring the pattern from buildMarketPreparationSummary.
 */
export function buildApmcPreparationSummary(draft = {}) {
  const validation = validateApmcObservation(draft);
  if (!validation.valid) return { ok: false, errors: validation.errors, text: '' };
  const topic = draft.topic;
  const jurisdictionStatus = getApmcJurisdictionStatus(draft.jurisdiction);
  const notes = draft.notes ? String(draft.notes).replace(/\\b(?:otp|password|passcode|pin)\\b/i, '***REDACTED***') : '';
  const coverageNote = jurisdictionStatus.state === 'available'
    ? `${jurisdictionStatus.records.length} APMC market-yard record(s) are included for ${draft.jurisdiction}. Confirm the current fee schedule and licence process with the issuing authority.`
    : `No APMC market-yard records have been verified in this hub for ${draft.jurisdiction}. This does not mean no rules or notices exist. Confirm current local fee schedules, licence procedures, weighbridge verification rules, and reporting channels with the responsible official market authority.`;
  return {
    ok: true,
    errors: [],
    text: [
      'Civic Help Setu — APMC Market-Yard Fee, Weighbridge and Trader-Licence Information Directory',
      'Status: User-prepared draft. It has not been filed, verified, or sent to an authority.',
      `Jurisdiction selected: ${draft.jurisdiction || 'Not selected'}`,
      `Topic: ${topic || 'Not selected'}`,
      `Observation date: ${draft.observedAt || 'Not supplied'}`,
      `Factual notes: ${notes || 'None supplied'}`,
      '',
      'Coverage note:',
      coverageNote,
      '',
      'Official source references (publication/effective dates are shown where published):',
      // Could include source citations here
      '',
      'No violation, eligibility decision, price guarantee, or legal outcome is asserted.',
    ].join('\n'),
  };
}

/**
 * Exports a printable transaction checklist for a market visit,
 * mirroring the pattern from exportChecklistMarkdown from the weighbridge service.
 */
export function exportTransactionChecklist({
  jurisdiction = 'Not specified',
  marketplace = 'APMC Market Yard',
  settingType = 'mandi_apmc_weighbridge',
  checkedIds = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = new Date(),
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const evaluatedSources = (Array.isArray(sources) ? sources : OFFICIAL_SOURCES).map((s) =>
    assessApmcSourceFreshness(s, referenceDate)
  );
  const safeJurisdiction = String(jurisdiction || 'Not specified');

  const lines = [
    '# APMC Market-Yard Transaction Checklist',
    `- Schema Version: \`${APMC_SCHEMA_VERSION}\``,
    `- Export Date: ${referenceDate.toISOString().slice(0, 10)}`,
    `- Jurisdiction: ${safeJurisdiction}`,
    `- Marketplace: ${marketplace}`,
    '',
    '## Official Fee Heads & Rates',
    ...Object.values(FEE_HEADS).map(
      (item) => `- [${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}: ${item.description}`
    ),
    '',
    '## Weighbridge Verification Checklist',
    `- [${checkedSet.has('certificate_and_seal_visible') ? 'x' : ' '}] Verification Certificate & seal visible within date`,
    `- [${checkedSet.has('expired_or_past_due') ? 'x' : ' '}] Certificate appears current (not past due date)`,
    `- [${checkedSet.has('unclear_or_damaged_mark') ? 'x' : ' '}] Stamp/seal/date legible and not obstructed`,
    `- [${checkedSet.has('not_visible_from_public_area') ? 'x' : ' '}] Certificate visibility from public area confirmed`,
    '',
    '## Trader Licence Checklist',
    `- [${checkedSet.has('renewal_before_due') ? 'x' : ' '}] Licence renewal filed before due date`,
    `- [${checkedSet.has('renewal_within_grace') ? 'x' : ' '}] Renewal filed within grace period (if applicable)`,
    `- [${checkedSet.has('category_change_verified') ? 'x' : ' '}] Category change verified with inspector endorsement (if applicable)`,
    '',
    '## Observed Charges / Fees (User-Reported)',
    ...(checkedIds.length > 0
      ? checkedIds.map((id) => `- [${id}] (user observation)`)
      : ['- No user-reported charges recorded. Please record any observed fees or charges.']),
    '',
    `_${'Informational Guidance Only: Weighment slip math checks and verification-mark checklists are advisory observations. They do not establish instrument defect, tampering, or fraud, and do not guarantee inspection outcomes, penalty orders, or compensation.'}_`,
  ];

  return lines.join('\n');
}

/**
 * Returns the known missing schedule gaps for APMC market-yard fee schedules.
 * Used to surface incomplete published extracts explicitly.
 */
export function getMissingScheduleGaps() {
  return [...MISSING_SCHEDULE_GAPS];
}

/**
 * Returns the known differing commodity rules across states APMCs.
 * Used to surface where the same commodity group attracts different fees.
 */
export function getCommodityRuleDifferences() {
  return [...COMMODITY_RULE_DIFFERENCES];
}

/**
 * Validates an APMC observation draft, extended to also check commodity rule
 * references and fee-source versioning notes.
 * Mirrors validateApmcObservation with additional commodity-awareness.
 */
export function validateApmcObservationWithCommodity(draft = {}) {
  const baseValidation = validateApmcObservation(draft);
  if (!baseValidation.valid) return { valid: false, errors: baseValidation.errors, sensitiveContentDetected: baseValidation.sensitiveContentDetected };

  const commodityTopicMappings = {
    'commodity-rules': ['vegetables', 'fruits', 'flowers', 'foodgrains', 'spices', 'perishables', 'bulk_commodities'],
    'grievance-channels': ['weighment', 'quality', 'deduction', 'payment', 'records'],
    'fee-versioning': ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal', 'category_change_fee', 'late_renewal_penalty', 'prior_period_arrears', 'sample_refund_deposit', 'inspection_fee'],
  };

  const topic = draft.topic;
  if (topic && commodityTopicMappings[topic]) {
    const mentionedCommodities = (draft.notes || '').match(/[a-zA-Z]+/g) || [];
    const hasCommodityRef = commodityTopicMappings[topic].some(cg => mentionedCommodities.some(m => m.toLowerCase().includes(cg)));
    if (!hasCommodityRef && topic === 'commodity-rules') {
      baseValidation.errors.push('Consider mentioning a specific commodity group (e.g., vegetables, fruits, perishables) when discussing commodity-specific rules.');
    }
    if (!hasCommodityRef && topic === 'grievance-channels') {
      baseValidation.errors.push('Consider mentioning the type of grievance (e.g., weighment, quality, deduction, payment, records) when discussing grievance channels.');
    }
    if (!hasCommodityRef && topic === 'fee-versioning') {
      baseValidation.errors.push('Consider mentioning a specific fee head when discussing fee source versioning.');
    }
  }

  return baseValidation;
}

/**
 * Gets fee source versioning information for a given jurisdiction,
 * including the current active schedule version and any known mid-year revisions.
 */
export function getFeeSourceVersioning(jurisdiction) {
  const jurisdictionMap = {
    'Maharashtra': 'maharashtra-2025-fy',
    'Karnataka': 'karnataka-2025-fy',
    'Uttar Pradesh': 'up-2026-fy',
    'Madhya Pradesh': 'mp-2025-fy',
    'Gujarat': 'gujarat-2026-fy',
    'Rajasthan': 'rajasthan-apmc-fee-notification',
    'Himachal Pradesh': 'himachal-apmc-fee-notification',
  };

  const scheduleId = jurisdictionMap[jurisdiction];
  if (!scheduleId) return { state: 'unsupported', jurisdiction, versionInfo: null };

  const schedule = FEE_SCHEDULES.find((s) => s.id === scheduleId);
  if (!schedule) return { state: 'not_found', jurisdiction, versionInfo: null };

  // Check if this schedule is superseded by a newer one
  const supersededBy = schedule.supersedesById ? FEE_SCHEDULES.find((s) => s.id === schedule.supersedesById) : null;

  return {
    state: 'available',
    jurisdiction,
    versionInfo: {
      currentScheduleId: schedule.id,
      currentScheduleVersion: schedule.scheduleVersion,
      effectiveFrom: schedule.effectiveFrom,
      effectiveTo: schedule.effectiveTo,
      isMidYearRevision: schedule.isMidYearRevision,
      supersedesScheduleId: schedule.supersedesScheduleId,
      supersededBy: supersededBy ? { id: supersededBy.id, effectiveFrom: supersededBy.effectiveFrom } : null,
      totalDeclaredPages: schedule.totalDeclaredPages,
      availablePages: schedule.availablePages,
      missingPages: schedule.missingPages,
      scheduleCompleteness: schedule.scheduleCompleteness,
    },
  };
}

// Directory-facing aliases retained for the APMC workspace.
export const MARKET_AUCTION_SOURCES = Object.freeze(OFFICIAL_SOURCES.map((source) => ({ ...source, canonicalUrl: source.url, lastVerifiedAt: source.lastCheckedAt })));
export const MARKET_STATES_UTS = Object.freeze([...new Set(OFFICIAL_SOURCES.map((source) => source.jurisdiction))]);
export const MARKET_TOPICS = Object.freeze(['fee-heads', 'trader-licence', 'weighbridge-calibration', 'late-renewal', 'category-change', 'arrears', 'user-reported-charge']);

// Export the core constants and helpers for use in components and tests
export {
  AUTHORITY_LEVELS,
  FEE_HEADS,
  TRADER_LICENCE_CATEGORIES,
  VERIFICATION_MARK_STATUSES,
  SOURCE_REVIEW_STATES,
  APMC_SCHEMA_VERSION,
  APMC_SOURCE_REVIEW_DAYS,
};