/**
 * Pure domain logic for the Public Geospatial Data Licence & Reuse Permission Decision Guide.
 *
 * Reuses existing repository safety helpers:
 *   - safeHttpUrl / sanitizePlainText from src/utils/safeContent.js
 *   - minimizeForExternal / redactPersonalData from src/utils/dataMinimization.js
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { minimizeForExternal, redactPersonalData } from '../../utils/dataMinimization.js';
import {
  ACCESS_TIERS,
  PERMISSION_VALUES,
  SOURCE_RECORDS,
  VERIFICATION_POLICY,
} from './catalog.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86400000;

/**
 * Returns today's date in UTC as YYYY-MM-DD.
 */
export function getTodayIsoUtc() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Strict UTC calendar date parser. Rejects invalid calendar dates like 2025-02-29 or 2026-13-01.
 * Returns UTC midnight timestamp in ms, or null if invalid.
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

/**
 * Days elapsed from `fromIso` to `toIso` (positive if `toIso` is later).
 * Returns null if either date is invalid.
 */
export function diffDaysUtc(fromIso, toIso) {
  const fromMs = parseIsoDateUtc(fromIso);
  const toMs = parseIsoDateUtc(toIso);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Validates and normalises an https-only official URL (rejects http, javascript:, credentials, data:).
 */
export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Checks whether a dataset's verification date is fresh, approaching expiry, stale, or invalid/future.
 */
export function evaluateVerificationFreshness(
  lastVerifiedDate,
  referenceDate = getTodayIsoUtc(),
  staleThresholdDays = VERIFICATION_POLICY.staleThresholdDays,
  warningThresholdDays = VERIFICATION_POLICY.warningThresholdDays
) {
  if (!lastVerifiedDate || typeof lastVerifiedDate !== 'string' || !lastVerifiedDate.trim()) {
    return { status: 'missing', ageDays: null, message: 'Last-verified date is missing.' };
  }
  const verifiedMs = parseIsoDateUtc(lastVerifiedDate);
  const refMs = parseIsoDateUtc(referenceDate);
  if (verifiedMs === null) {
    return { status: 'invalid', ageDays: null, message: 'Last-verified date is not a valid YYYY-MM-DD calendar date.' };
  }
  if (refMs === null) {
    return { status: 'invalid_reference', ageDays: null, message: 'Reference date is invalid.' };
  }
  const ageDays = Math.round((refMs - verifiedMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: 'future',
      ageDays,
      message: `Last-verified date (${lastVerifiedDate}) is ${Math.abs(ageDays)} day(s) in the future relative to ${referenceDate}.`,
    };
  }
  if (ageDays > staleThresholdDays) {
    return {
      status: 'stale',
      ageDays,
      message: `Stale metadata: verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day threshold).`,
    };
  }
  if (ageDays >= warningThresholdDays) {
    return {
      status: 'due_soon',
      ageDays,
      message: `Re-verification due soon: verified ${ageDays} days ago.`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    message: `Verified ${ageDays} day(s) ago.`,
  };
}

/**
 * Tracks licence version/dates independently from dataset publication dates.
 * Flags if the licence was published/revised AFTER the dataset was published.
 */
export function analyzeVersionTimeline(record) {
  if (!record || typeof record !== 'object') {
    return {
      licenceRevisedAfterDataset: false,
      dateOrderAnomalies: ['invalid_record'],
      datasetAgeSummary: 'Unknown',
    };
  }
  const dateOrderAnomalies = [];
  const dsPub = parseIsoDateUtc(record.datasetPublicationDate);
  const dsEff = parseIsoDateUtc(record.datasetEffectiveDate);
  const licPub = parseIsoDateUtc(record.licencePublishedDate);
  const licEff = parseIsoDateUtc(record.licenceEffectiveDate);
  const verified = parseIsoDateUtc(record.lastVerifiedDate);

  if (record.datasetPublicationDate && dsPub === null) {
    dateOrderAnomalies.push('invalid_dataset_publication_date');
  }
  if (record.datasetEffectiveDate && dsEff === null) {
    dateOrderAnomalies.push('invalid_dataset_effective_date');
  }
  if (record.licencePublishedDate && licPub === null) {
    dateOrderAnomalies.push('invalid_licence_published_date');
  }
  if (record.licenceEffectiveDate && licEff === null) {
    dateOrderAnomalies.push('invalid_licence_effective_date');
  }
  if (dsPub !== null && dsEff !== null && dsEff < dsPub) {
    dateOrderAnomalies.push('dataset_effective_before_publication');
  }
  if (licPub !== null && licEff !== null && licEff < licPub) {
    dateOrderAnomalies.push('licence_effective_before_publication');
  }
  if (dsPub !== null && verified !== null && verified < dsPub) {
    dateOrderAnomalies.push('verified_before_dataset_publication');
  }

  const licenceRevisedAfterDataset =
    dsPub !== null &&
    ((licEff !== null && licEff > dsPub) || (licPub !== null && licPub > dsPub));

  return {
    licenceRevisedAfterDataset,
    dateOrderAnomalies,
    datasetPublicationDate: record.datasetPublicationDate || '',
    datasetEffectiveDate: record.datasetEffectiveDate || '',
    licencePublishedDate: record.licencePublishedDate || '',
    licenceEffectiveDate: record.licenceEffectiveDate || '',
    datasetVersion: record.datasetVersion || '',
    licenceVersion: record.licenceVersion || '',
  };
}

/**
 * Detects multi-custodian conflicts when custodians declare differing access tiers or licences.
 */
export function detectCustodianConflicts(record) {
  const custodians = Array.isArray(record?.custodians) ? record.custodians : [];
  if (custodians.length <= 1) {
    return { hasMultipleCustodians: false, hasConflict: false, tiers: [], licences: [], summary: '' };
  }
  const tiers = [...new Set(custodians.map((c) => String(c.declaredAccessTier || '').trim()).filter(Boolean))];
  const licences = [...new Set(custodians.map((c) => String(c.declaredLicence || '').trim()).filter(Boolean))];
  const hasTierConflict = tiers.length > 1;
  const hasLicenceConflict =
    licences.length > 1 &&
    (tiers.includes(ACCESS_TIERS.OPEN) ||
      tiers.includes(ACCESS_TIERS.WRITTEN_PERMISSION) ||
      tiers.includes(ACCESS_TIERS.RESTRICTED));

  const hasConflict = hasTierConflict || hasLicenceConflict;
  let summary = '';
  if (hasTierConflict) {
    summary = `Multiple custodians declare different access tiers: ${tiers.join(' vs ')}.`;
  } else if (hasLicenceConflict) {
    summary = `Multiple custodians cite different licence instruments: ${licences.join(' vs ')}.`;
  }

  return {
    hasMultipleCustodians: true,
    hasConflict,
    hasTierConflict,
    hasLicenceConflict,
    tiers,
    licences,
    summary,
  };
}

/**
 * Parses and normalizes an arbitrary input record without mutating it.
 */
export function parseDatasetRecord(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Dataset record must be an object.', record: null };
  }
  const id = sanitizePlainText(raw.id || '', { max: 120, multiline: false });
  const title = sanitizePlainText(raw.title || '', { max: 240, multiline: false });
  if (!id || !title) {
    return { ok: false, error: 'Dataset record requires non-empty id and title.', record: null };
  }
  const perms = raw.reusePermissions || {};
  const attr = raw.attributionRules || {};
  const record = {
    id,
    title,
    publishingAuthority: sanitizePlainText(raw.publishingAuthority || '', { max: 200, multiline: false }),
    custodians: Array.isArray(raw.custodians)
      ? raw.custodians.map((c) => ({
          name: sanitizePlainText(c?.name || '', { max: 200, multiline: false }),
          role: sanitizePlainText(c?.role || '', { max: 120, multiline: false }),
          declaredAccessTier: sanitizePlainText(c?.declaredAccessTier || 'unknown', { max: 60, multiline: false }),
          declaredLicence: sanitizePlainText(c?.declaredLicence || '', { max: 160, multiline: false }),
          jurisdiction: sanitizePlainText(c?.jurisdiction || '', { max: 120, multiline: false }),
          sourceUrl: safeHttpsUrl(c?.sourceUrl || ''),
        }))
      : [],
    theme: sanitizePlainText(raw.theme || 'Unspecified', { max: 120, multiline: false }),
    geographicCoverage: sanitizePlainText(raw.geographicCoverage || 'Unspecified', { max: 120, multiline: false }),
    coverageDetail: sanitizePlainText(raw.coverageDetail || '', { max: 600 }),
    jurisdiction: sanitizePlainText(raw.jurisdiction || '', { max: 120, multiline: false }),
    jurisdictionCode: sanitizePlainText(raw.jurisdictionCode || '', { max: 40, multiline: false }),
    dataKind: raw.dataKind === 'official_reference' ? 'official_reference' : 'illustrative_demo',
    accessTier: Object.values(ACCESS_TIERS).includes(raw.accessTier) ? raw.accessTier : ACCESS_TIERS.UNKNOWN,
    licenceName: sanitizePlainText(raw.licenceName || '', { max: 240, multiline: false }),
    licenceVersion: sanitizePlainText(raw.licenceVersion || '', { max: 120, multiline: false }),
    licenceTextExcerpt: sanitizePlainText(raw.licenceTextExcerpt || '', { max: 1200 }),
    textOrigin: sanitizePlainText(raw.textOrigin || 'unspecified', { max: 80, multiline: false }),
    attributionRules: {
      required: Boolean(attr.required),
      mustIncludeSourceUrlOrDoi: Boolean(attr.mustIncludeSourceUrlOrDoi),
      mustListMultipleSources: Boolean(attr.mustListMultipleSources),
      mustNotImplyEndorsement: attr.mustNotImplyEndorsement !== false,
      summary: sanitizePlainText(attr.summary || '', { max: 600 }),
    },
    reusePermissions: {
      commercialReuse: Object.values(PERMISSION_VALUES).includes(perms.commercialReuse)
        ? perms.commercialReuse
        : PERMISSION_VALUES.UNSPECIFIED,
      redistribution: Object.values(PERMISSION_VALUES).includes(perms.redistribution)
        ? perms.redistribution
        : PERMISSION_VALUES.UNSPECIFIED,
      derivativeMaps: Object.values(PERMISSION_VALUES).includes(perms.derivativeMaps)
        ? perms.derivativeMaps
        : PERMISSION_VALUES.UNSPECIFIED,
      bulkDownload: Object.values(PERMISSION_VALUES).includes(perms.bulkDownload)
        ? perms.bulkDownload
        : PERMISSION_VALUES.UNSPECIFIED,
      offlineCaching: Object.values(PERMISSION_VALUES).includes(perms.offlineCaching)
        ? perms.offlineCaching
        : PERMISSION_VALUES.UNSPECIFIED,
    },
    restrictions: Array.isArray(raw.restrictions)
      ? raw.restrictions.map((r) => sanitizePlainText(r, { max: 400 })).filter(Boolean)
      : [],
    sourceUrl: safeHttpsUrl(raw.sourceUrl || ''),
    licenceUrl: safeHttpsUrl(raw.licenceUrl || ''),
    metadataUrl: safeHttpsUrl(raw.metadataUrl || ''),
    datasetVersion: sanitizePlainText(raw.datasetVersion || '', { max: 120, multiline: false }),
    datasetPublicationDate: sanitizePlainText(raw.datasetPublicationDate || '', { max: 20, multiline: false }),
    datasetEffectiveDate: sanitizePlainText(raw.datasetEffectiveDate || '', { max: 20, multiline: false }),
    licencePublishedDate: sanitizePlainText(raw.licencePublishedDate || '', { max: 20, multiline: false }),
    licenceEffectiveDate: sanitizePlainText(raw.licenceEffectiveDate || '', { max: 20, multiline: false }),
    lastVerifiedDate: sanitizePlainText(raw.lastVerifiedDate || '', { max: 20, multiline: false }),
    revisionStatus: sanitizePlainText(raw.revisionStatus || 'current', { max: 40, multiline: false }),
    supersededById: raw.supersededById ? sanitizePlainText(raw.supersededById, { max: 120, multiline: false }) : null,
    supersedesId: raw.supersedesId ? sanitizePlainText(raw.supersedesId, { max: 120, multiline: false }) : null,
    linkStatus: sanitizePlainText(raw.linkStatus || 'active', { max: 40, multiline: false }),
    availabilityStatus: sanitizePlainText(raw.availabilityStatus || 'available', { max: 40, multiline: false }),
    locationPrivacyRisk: {
      level: sanitizePlainText(raw.locationPrivacyRisk?.level || 'moderate', { max: 30, multiline: false }),
      containsPersonalCoordinates: Boolean(raw.locationPrivacyRisk?.containsPersonalCoordinates),
      sensitiveInfrastructureRisk: Boolean(raw.locationPrivacyRisk?.sensitiveInfrastructureRisk),
      caution: sanitizePlainText(raw.locationPrivacyRisk?.caution || '', { max: 600 }),
    },
  };
  return { ok: true, error: null, record };
}

/**
 * Audits a single dataset record for missing metadata, contradictions, stale verification,
 * expired links, date-order anomalies, and multi-custodian conflicts.
 */
export function auditDatasetMetadata(record, options = {}) {
  const referenceDate = options.referenceDate || getTodayIsoUtc();
  const staleThresholdDays = options.staleThresholdDays ?? VERIFICATION_POLICY.staleThresholdDays;
  const issues = [];

  if (!record || typeof record !== 'object') {
    return {
      isComplete: false,
      hasContradictions: false,
      hasFlaggedIssues: true,
      severity: 'error',
      freshness: { status: 'missing', ageDays: null, message: 'Record missing.' },
      timeline: analyzeVersionTimeline(null),
      custodianConflict: detectCustodianConflicts(null),
      issues: [{ code: 'invalid_record', severity: 'error', message: 'Dataset record is missing or invalid.' }],
    };
  }

  // Missing required metadata checks
  if (!record.jurisdiction?.trim()) {
    issues.push({ code: 'missing_jurisdiction', severity: 'error', message: 'Jurisdiction is missing.' });
  }
  if (!safeHttpsUrl(record.sourceUrl)) {
    issues.push({ code: 'missing_source_url', severity: 'error', message: 'Valid https:// source URL is missing.' });
  }
  if (!record.licenceName?.trim()) {
    issues.push({ code: 'missing_licence_name', severity: 'error', message: 'Licence name is missing.' });
  }
  if (!record.licenceVersion?.trim() || record.licenceVersion.toLowerCase() === 'unknown') {
    issues.push({ code: 'missing_licence_version', severity: 'warning', message: 'Licence version is missing or unknown.' });
  }
  if (!record.licenceUrl || !safeHttpsUrl(record.licenceUrl)) {
    issues.push({ code: 'missing_licence_url', severity: 'warning', message: 'Direct licence text URL is missing.' });
  }
  if (!record.attributionRules?.summary?.trim()) {
    issues.push({ code: 'missing_attribution_rule', severity: 'warning', message: 'Attribution instructions are missing.' });
  }
  if (!record.datasetPublicationDate?.trim()) {
    issues.push({ code: 'missing_publication_date', severity: 'warning', message: 'Dataset publication date is missing.' });
  }
  if (!record.datasetEffectiveDate?.trim()) {
    issues.push({ code: 'missing_effective_date', severity: 'warning', message: 'Dataset effective date is missing.' });
  }

  // Freshness & date-boundary checks
  const freshness = evaluateVerificationFreshness(
    record.lastVerifiedDate,
    referenceDate,
    staleThresholdDays
  );
  if (freshness.status === 'missing') {
    issues.push({ code: 'missing_last_verified_date', severity: 'error', message: freshness.message });
  } else if (freshness.status === 'invalid' || freshness.status === 'future') {
    issues.push({ code: 'invalid_last_verified_date', severity: 'error', message: freshness.message });
  } else if (freshness.status === 'stale') {
    issues.push({ code: 'stale_verification', severity: 'warning', message: freshness.message });
  }

  const timeline = analyzeVersionTimeline(record);
  for (const anomaly of timeline.dateOrderAnomalies) {
    issues.push({
      code: anomaly,
      severity: 'error',
      message: `Date order anomaly detected: ${anomaly.replaceAll('_', ' ')}.`,
    });
  }
  if (timeline.licenceRevisedAfterDataset) {
    issues.push({
      code: 'licence_revised_after_dataset',
      severity: 'info',
      message: `Licence metadata (${record.licenceEffectiveDate || record.licencePublishedDate}) is newer than the dataset publication date (${record.datasetPublicationDate}). Re-check applicable terms.`,
    });
  }

  // Contradiction checks
  const perms = record.reusePermissions || {};
  let hasContradictions = false;
  if (record.accessTier === ACCESS_TIERS.OPEN && perms.commercialReuse === PERMISSION_VALUES.PROHIBITED) {
    hasContradictions = true;
    issues.push({
      code: 'contradictory_open_and_no_commercial',
      severity: 'error',
      message: 'Contradiction: record is labelled "open" but commercial reuse is marked "prohibited".',
    });
  }
  if (
    record.accessTier === ACCESS_TIERS.OPEN &&
    (perms.redistribution === PERMISSION_VALUES.WRITTEN_PERMISSION_REQUIRED ||
      perms.commercialReuse === PERMISSION_VALUES.WRITTEN_PERMISSION_REQUIRED)
  ) {
    hasContradictions = true;
    issues.push({
      code: 'contradictory_open_and_permission_required',
      severity: 'error',
      message: 'Contradiction: record is labelled "open" but requires written permission for reuse or redistribution.',
    });
  }
  if (
    record.accessTier === ACCESS_TIERS.WRITTEN_PERMISSION &&
    perms.redistribution === PERMISSION_VALUES.PERMITTED
  ) {
    hasContradictions = true;
    issues.push({
      code: 'contradictory_restricted_and_open_redistribution',
      severity: 'error',
      message: 'Contradiction: record requires written permission yet marks redistribution as unconditionally permitted.',
    });
  }
  if (record.revisionStatus === 'superseded' && !record.supersededById) {
    issues.push({
      code: 'superseded_without_successor',
      severity: 'warning',
      message: 'Record is marked superseded without specifying a successor record ID.',
    });
  }

  // Link & availability status
  if (record.linkStatus === 'expired' || record.linkStatus === 'broken') {
    issues.push({
      code: 'expired_or_broken_link',
      severity: 'error',
      message: `Source link status is "${record.linkStatus}". Verify directly with the publishing authority.`,
    });
  }
  if (record.availabilityStatus === 'unavailable') {
    issues.push({
      code: 'unavailable_source',
      severity: 'error',
      message: 'Dataset source is currently marked unavailable.',
    });
  }

  // Multi-custodian conflict check
  const custodianConflict = detectCustodianConflicts(record);
  if (custodianConflict.hasConflict) {
    hasContradictions = true;
    issues.push({
      code: 'multi_custodian_conflict',
      severity: 'error',
      message: custodianConflict.summary,
    });
  }

  // Unspecified core permissions
  const unspecifiedKeys = Object.entries(perms)
    .filter(([, val]) => val === PERMISSION_VALUES.UNSPECIFIED)
    .map(([key]) => key);
  if (unspecifiedKeys.length > 0) {
    issues.push({
      code: 'unspecified_permissions',
      severity: 'info',
      message: `Unspecified permission fields requiring owner verification: ${unspecifiedKeys.join(', ')}.`,
    });
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  const hasWarnings = issues.some((i) => i.severity === 'warning');
  const severity = hasErrors ? 'error' : hasWarnings ? 'warning' : issues.length > 0 ? 'info' : 'ok';

  return {
    isComplete: !hasErrors && !hasWarnings,
    hasContradictions,
    hasFlaggedIssues: issues.some((i) => i.severity === 'error' || i.severity === 'warning'),
    severity,
    freshness,
    timeline,
    custodianConflict,
    issues,
  };
}

/**
 * Follows supersededById pointers safely (guards against cycles) to find the current successor.
 */
export function resolveEffectiveRecord(recordId, records = SOURCE_RECORDS) {
  const byId = new Map(records.map((r) => [r.id, r]));
  let current = byId.get(recordId) || null;
  if (!current) return { effective: null, chain: [], cycleDetected: false };
  const chain = [current];
  const visited = new Set([current.id]);
  let cycleDetected = false;
  while (current.supersededById) {
    const next = byId.get(current.supersededById);
    if (!next) break;
    if (visited.has(next.id)) {
      cycleDetected = true;
      break;
    }
    visited.add(next.id);
    chain.push(next);
    current = next;
  }
  return { effective: current, chain, cycleDetected };
}

/**
 * Filters catalogue records by search text, authority, theme, coverage, jurisdiction,
 * access tier, metadata flags, and superseded/demo visibility.
 */
export function filterCatalogue(records, filters = {}, options = {}) {
  const {
    query = '',
    authority = 'all',
    theme = 'all',
    coverage = 'all',
    jurisdiction = 'all',
    accessTier = 'all',
    dataKind = 'all',
    onlyFlagged = false,
    onlyMultiCustodian = false,
    includeSuperseded = true,
  } = filters;

  const q = String(query || '').trim().toLowerCase();
  const auditOptions = {
    referenceDate: options.referenceDate || getTodayIsoUtc(),
    staleThresholdDays: options.staleThresholdDays ?? VERIFICATION_POLICY.staleThresholdDays,
  };

  return records.filter((record) => {
    if (!includeSuperseded && record.revisionStatus === 'superseded') return false;
    if (authority !== 'all' && record.publishingAuthority !== authority) return false;
    if (theme !== 'all' && record.theme !== theme) return false;
    if (coverage !== 'all' && record.geographicCoverage !== coverage) return false;
    if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction) return false;
    if (accessTier !== 'all' && record.accessTier !== accessTier) return false;
    if (dataKind !== 'all' && record.dataKind !== dataKind) return false;

    if (onlyMultiCustodian && (record.custodians || []).length < 2) return false;
    if (onlyFlagged) {
      const audit = auditDatasetMetadata(record, auditOptions);
      if (!audit.hasFlaggedIssues) return false;
    }

    if (q) {
      const haystack = [
        record.id,
        record.title,
        record.publishingAuthority,
        record.theme,
        record.geographicCoverage,
        record.coverageDetail,
        record.jurisdiction,
        record.licenceName,
        record.licenceVersion,
        ...(record.custodians || []).map((c) => c.name),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Evaluates a user's planned reuse scenario against a dataset record.
 * Never grants blanket legal approval; always surfaces conservative outcomes when ambiguous.
 */
export function classifyReuseDecision(record, intent = {}, options = {}) {
  const {
    commercial = false,
    redistributeRaw = false,
    derivativeMap = false,
    bulkDownload = false,
    includesPersonalLocations = false,
  } = intent;

  const audit = auditDatasetMetadata(record, options);
  const reasons = [];
  let outcome = 'proceed_with_attribution'; // 'proceed_with_attribution' | 'clarification_required' | 'written_permission_required' | 'do_not_reuse_as_planned'

  const escalate = (next) => {
    const rank = {
      proceed_with_attribution: 0,
      clarification_required: 1,
      written_permission_required: 2,
      do_not_reuse_as_planned: 3,
    };
    if (rank[next] > rank[outcome]) outcome = next;
  };

  if (record.revisionStatus === 'superseded') {
    escalate('clarification_required');
    reasons.push(`This record is superseded${record.supersededById ? ` by ${record.supersededById}` : ''}. Switch to the current version first.`);
  }
  if (record.linkStatus === 'expired' || record.availabilityStatus === 'unavailable') {
    escalate('clarification_required');
    reasons.push('The recorded source link is expired or unavailable; locate the authoritative live source before reusing.');
  }
  if (audit.hasContradictions) {
    escalate('clarification_required');
    reasons.push('Metadata contains contradictions (including possible multi-custodian conflicts). Default to the stricter condition until clarified.');
  }
  if (audit.freshness.status === 'stale') {
    escalate('clarification_required');
    reasons.push(audit.freshness.message);
  }

  const checkPerm = (key, label) => {
    const val = record.reusePermissions?.[key] || PERMISSION_VALUES.UNSPECIFIED;
    if (val === PERMISSION_VALUES.PROHIBITED) {
      escalate('do_not_reuse_as_planned');
      reasons.push(`${label} is marked prohibited in the recorded metadata.`);
    } else if (val === PERMISSION_VALUES.WRITTEN_PERMISSION_REQUIRED) {
      escalate('written_permission_required');
      reasons.push(`${label} requires written permission or a commercial agreement from the custodian.`);
    } else if (val === PERMISSION_VALUES.UNSPECIFIED) {
      escalate('clarification_required');
      reasons.push(`${label} is unspecified in the recorded metadata — request owner clarification.`);
    } else if (val === PERMISSION_VALUES.CONDITIONAL) {
      escalate('clarification_required');
      reasons.push(`${label} is conditional — verify product-specific terms on the source portal.`);
    }
  };

  if (commercial) checkPerm('commercialReuse', 'Commercial reuse');
  if (redistributeRaw) checkPerm('redistribution', 'Redistribution of raw data');
  if (derivativeMap) checkPerm('derivativeMaps', 'Publishing derivative maps');
  if (bulkDownload) checkPerm('bulkDownload', 'Bulk / automated downloading');

  if (includesPersonalLocations || record.locationPrivacyRisk?.containsPersonalCoordinates) {
    escalate('clarification_required');
    reasons.push(
      'Location-linked personal data requires aggregation, stripping identifiers, and privacy review before publishing.'
    );
  }

  if (reasons.length === 0) {
    reasons.push('All selected reuse dimensions are permitted in the recorded metadata, subject to attribution and non-endorsement conditions.');
  }

  return {
    outcome,
    jurisdiction: record.jurisdiction,
    requiresHumanReview: true,
    reasons,
    auditSeverity: audit.severity,
    sourceUrl: safeHttpsUrl(record.sourceUrl),
    licenceUrl: safeHttpsUrl(record.licenceUrl),
  };
}

/**
 * Generates compliant TEXT-ONLY attribution examples without reproducing protected map content.
 */
export function buildAttributionExample(record, context = {}) {
  const {
    format = 'web_map',
    accessDate = getTodayIsoUtc(),
    modified = false,
    additionalSources = '',
  } = context;

  const title = record?.title || 'Dataset Title';
  const authority = record?.publishingAuthority || 'Publishing Authority';
  const licence = [record?.licenceName, record?.licenceVersion].filter(Boolean).join(' — ') || 'Licence unspecified (verify source)';
  const url = safeHttpsUrl(record?.sourceUrl) || safeHttpsUrl(record?.licenceUrl) || '[INSERT VERIFIED OFFICIAL SOURCE URL]';
  const modNote = modified ? ' Adapted/modified from the original source; derived layers are not official agency outputs.' : '';
  const multiNote = additionalSources.trim()
    ? ` Combined with: ${sanitizePlainText(additionalSources, { max: 300, multiline: false })}.`
    : '';
  const endorsementGuard = ' No official endorsement implied.';

  if (format === 'academic_citation') {
    return `${authority}. "${title}" (${record?.datasetVersion || 'version check required'}). Published ${record?.datasetPublicationDate || 'date unspecified'}. Licence: ${licence}. Retrieved ${accessDate} from ${url}.${modNote}${multiNote}${endorsementGuard}`;
  }
  if (format === 'static_report') {
    return `Source: ${title}, ${authority}. Licence: ${licence}. Official URL: ${url}. Accessed: ${accessDate}.${modNote}${multiNote}${endorsementGuard}`;
  }
  // default: web_map footer
  return `Data: ©/Source ${authority} — ${title} (${licence}). ${url} (accessed ${accessDate}).${modNote}${multiNote}${endorsementGuard}`;
}

/**
 * Builds a source-linked owner clarification checklist tailored to the dataset's actual gaps/conflicts.
 */
export function buildClarificationChecklist(record, options = {}) {
  const audit = auditDatasetMetadata(record, options);
  const items = [];
  const primaryUrl = safeHttpsUrl(record.sourceUrl) || safeHttpsUrl(record.metadataUrl);
  const licenceUrl = safeHttpsUrl(record.licenceUrl) || primaryUrl;

  items.push({
    id: 'chk-confirm-licence-version',
    priority: 'high',
    category: 'Licence Version',
    question: `Confirm the exact current licence name, version number, and effective date applicable to "${record.title}" (${record.datasetVersion || 'edition unspecified'}).`,
    why: 'Dataset publication dates and licence revisions evolve independently.',
    sourceUrl: licenceUrl,
    checked: false,
  });

  if (record.accessTier !== ACCESS_TIERS.OPEN || record.reusePermissions?.commercialReuse !== PERMISSION_VALUES.PERMITTED) {
    items.push({
      id: 'chk-commercial-reuse',
      priority: 'high',
      category: 'Commercial & Civic Reuse',
      question: 'State explicitly in writing whether commercial reuse, non-commercial civic apps, and research publication are permitted, and if separate written approval or fees apply.',
      why: `Recorded commercial reuse status is "${record.reusePermissions?.commercialReuse || 'unspecified'}".`,
      sourceUrl: licenceUrl,
      checked: false,
    });
  }

  if (record.reusePermissions?.redistribution !== PERMISSION_VALUES.PERMITTED || record.reusePermissions?.derivativeMaps !== PERMISSION_VALUES.PERMITTED) {
    items.push({
      id: 'chk-derivatives-vs-raw',
      priority: 'high',
      category: 'Derivatives vs Raw Redistribution',
      question: 'Clarify the boundary between redistributing original raw data/tiles and publishing derived vector maps, summary statistics, or web map layers.',
      why: `Redistribution is "${record.reusePermissions?.redistribution}" and derivative maps are "${record.reusePermissions?.derivativeMaps}".`,
      sourceUrl: primaryUrl,
      checked: false,
    });
  }

  if (audit.custodianConflict.hasMultipleCustodians) {
    items.push({
      id: 'chk-custodian-authority',
      priority: audit.custodianConflict.hasConflict ? 'critical' : 'medium',
      category: 'Multiple Custodians',
      question: `Confirm which custodian has final authority to grant reuse permission (${record.custodians.map((c) => c.name).join(' / ')}) and resolve any conflicting licence labels.`,
      why: audit.custodianConflict.hasConflict ? audit.custodianConflict.summary : 'Dataset lists more than one custodian.',
      sourceUrl: primaryUrl,
      checked: false,
    });
  }

  if (!record.attributionRules?.summary || record.attributionRules?.mustIncludeSourceUrlOrDoi) {
    items.push({
      id: 'chk-attribution-text',
      priority: 'medium',
      category: 'Attribution Format',
      question: 'Provide the exact mandatory attribution string, required DOI/URL/URI, and whether version/access date must appear in web map footers and downloadable outputs.',
      why: 'Avoids accidental omission of required provenance notices.',
      sourceUrl: licenceUrl,
      checked: false,
    });
  }

  if (record.locationPrivacyRisk?.level !== 'low') {
    items.push({
      id: 'chk-privacy-security',
      priority: 'high',
      category: 'Privacy & Security Exclusions',
      question: 'Identify any sensitive attributes, critical infrastructure exclusions, boundary-depiction guidelines, or minimum spatial aggregation thresholds before public display.',
      why: record.locationPrivacyRisk?.caution || 'Location-linked datasets can raise re-identification or security concerns.',
      sourceUrl: primaryUrl,
      checked: false,
    });
  }

  if (audit.freshness.status === 'stale' || record.linkStatus === 'expired' || record.availabilityStatus === 'unavailable') {
    items.push({
      id: 'chk-current-url',
      priority: 'critical',
      category: 'Link & Current Availability',
      question: 'Provide the current active download/metadata URL and confirm whether this dataset has been superseded, archived, or migrated to another portal.',
      why: record.linkStatus === 'expired' ? 'Recorded link is flagged expired.' : audit.freshness.message,
      sourceUrl: primaryUrl,
      checked: false,
    });
  }

  return items;
}

/**
 * Generates a PII-redacted plain-text clarification request letter/checklist draft.
 * Never invents emails, phone numbers, officer names, or response deadlines.
 */
export function formatClarificationDraft(record, checkedItems = [], userContext = {}) {
  const safePurpose = minimizeForExternal(sanitizePlainText(userContext.purpose || '', { max: 500 }));
  const safeOrg = minimizeForExternal(sanitizePlainText(userContext.organisationType || 'Citizen / Researcher / Civic Developer', { max: 160, multiline: false }));
  const safeDate = getTodayIsoUtc();
  const lines = [
    `SUBJECT: Request for Licence & Reuse Clarification — ${record.title}`,
    `DATE PREPARED: ${safeDate}`,
    `JURISDICTION: ${record.jurisdiction}`,
    `PUBLISHING AUTHORITY: ${record.publishingAuthority}`,
    `REFERENCE URL: ${safeHttpsUrl(record.sourceUrl) || '[Verify official portal URL]'}`,
    `LICENCE RECORDED: ${record.licenceName || 'Unspecified'} (${record.licenceVersion || 'version unspecified'})`,
    `DATASET VERSION / PUBLISHED: ${record.datasetVersion || 'Unspecified'} / ${record.datasetPublicationDate || 'Unspecified'}`,
    `TO: [Insert verified official contact from the publishing portal — this tool does not fabricate contact details]`,
    '',
    `Requester Category: ${safeOrg}`,
    `Intended Use Summary (PII-minimised): ${safePurpose || '[Describe intended civic, research, or commercial use without personal identifiers]'}`,
    '',
    'Clarification Items:',
  ];

  const items = checkedItems.length > 0 ? checkedItems : buildClarificationChecklist(record);
  items.forEach((item, idx) => {
    lines.push(`${idx + 1}. [${item.category}] ${item.question}`);
    if (item.sourceUrl) lines.push(`   Reference: ${item.sourceUrl}`);
  });

  lines.push('');
  lines.push('Note: Prepared locally with Civic Help Setu. This draft is not an official government form and sends nothing automatically.');
  return lines.join('\n');
}

/**
 * Analyses a user-pasted text or coordinate snippet locally for potential personal/sensitive location data.
 * Reuses repository redactPersonalData helper.
 */
export function assessLocationPrivacyRisk(sampleText = '') {
  const raw = String(sampleText || '');
  if (!raw.trim()) {
    return {
      hasFindings: false,
      coordinatePairsFound: 0,
      hasPersonalDataPattern: false,
      redactedPreview: '',
      recommendations: ['Paste sample attribute headers or text notes to scan locally before sharing externally.'],
    };
  }
  const coordMatches = raw.match(/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g) || [];
  const redacted = redactPersonalData(minimizeForExternal(raw));
  const hasPersonalDataPattern = redacted !== raw;
  const recommendations = [];

  if (coordMatches.length > 0) {
    recommendations.push(`Detected ${coordMatches.length} high-precision coordinate pair(s). Round or aggregate to ward/grid level if records relate to households or vulnerable individuals.`);
  }
  if (redacted.includes('[REDACTED_EMAIL]') || redacted.includes('[REDACTED_PHONE]') || redacted.includes('[REDACTED_AADHAAR]') || redacted.includes('[REDACTED_PAN]')) {
    recommendations.push('Detected personal identifier patterns (email, phone, Aadhaar, or PAN). Strip personal columns before publishing or submitting clarification requests.');
  }
  if (/\b(owner_name|beneficiary|house_no|flat_no|door_no|mobile|aadhaar|survey_owner|patient)\b/i.test(raw)) {
    recommendations.push('Detected potentially identifying column names (owner, beneficiary, household address, or patient). Aggregate spatially and obtain privacy review.');
  }
  if (recommendations.length === 0) {
    recommendations.push('No obvious coordinate-pair or personal-identifier patterns matched our client-side heuristics. Manual privacy review is still recommended.');
  }

  return {
    hasFindings: coordMatches.length > 0 || hasPersonalDataPattern || recommendations.length > 1 || /\b(owner_name|beneficiary|house_no|flat_no|door_no|mobile|aadhaar|survey_owner|patient)\b/i.test(raw),
    coordinatePairsFound: coordMatches.length,
    hasPersonalDataPattern,
    redactedPreview: redacted,
    recommendations,
  };
}

/**
 * Checks whether combining multiple datasets in one derivative map introduces conflicts.
 */
export function analyzeMashupCompatibility(records = [], options = {}) {
  if (!Array.isArray(records) || records.length === 0) {
    return { compatible: false, status: 'empty', warnings: ['Select at least one dataset to compare.'] };
  }
  if (records.length === 1) {
    const audit = auditDatasetMetadata(records[0], options);
    return {
      compatible: !audit.hasContradictions && records[0].accessTier === ACCESS_TIERS.OPEN,
      status: audit.hasContradictions ? 'conflict' : 'single',
      warnings: audit.hasContradictions ? ['Selected dataset itself contains contradictory or conflicting metadata.'] : [],
    };
  }

  const warnings = [];
  const tiers = new Set(records.map((r) => r.accessTier));
  const jurisdictions = new Set(records.map((r) => r.jurisdictionCode || r.jurisdiction));

  if (jurisdictions.size > 1) {
    warnings.push(`Cross-jurisdiction combination detected (${[...jurisdictions].join(', ')}). Confirm that attribution and legal terms do not conflict across jurisdictions.`);
  }
  if (tiers.has(ACCESS_TIERS.OPEN) && (tiers.has(ACCESS_TIERS.WRITTEN_PERMISSION) || tiers.has(ACCESS_TIERS.RESTRICTED))) {
    warnings.push('Mixing open datasets with restricted or written-permission datasets can restrict how the combined derivative map is redistributed.');
  }
  if (records.some((r) => r.reusePermissions?.commercialReuse === PERMISSION_VALUES.PROHIBITED)) {
    warnings.push('At least one dataset prohibits commercial reuse — the combined output cannot be treated as freely commercially reusable without separating layers.');
  }
  if (records.some((r) => r.reusePermissions?.redistribution === PERMISSION_VALUES.PROHIBITED || r.reusePermissions?.redistribution === PERMISSION_VALUES.WRITTEN_PERMISSION_REQUIRED)) {
    warnings.push('At least one dataset restricts or requires written permission for redistribution — review before publishing raw combined downloads.');
  }
  if (records.some((r) => r.revisionStatus === 'superseded')) {
    warnings.push('Selection includes a superseded record. Replace with its successor record before building a production map.');
  }
  if (records.some((r) => auditDatasetMetadata(r, options).hasContradictions)) {
    warnings.push('At least one selected dataset has contradictory or multi-custodian conflicting metadata.');
  }
  if (records.some((r) => r.linkStatus === 'expired' || r.availabilityStatus === 'unavailable')) {
    warnings.push('At least one selected dataset has an expired link or unavailable source.');
  }

  return {
    compatible: warnings.length === 0,
    status: warnings.length === 0 ? 'compatible' : 'review_required',
    warnings,
    attributionCountRequired: records.filter((r) => r.attributionRules?.required).length,
  };
}

/**
 * Evaluates the mandatory human-review gate for editorial plain-language explanations.
 */
export function evaluateHumanReviewGate(explanation, localReview = null) {
  if (!explanation) {
    return {
      status: 'pending_review',
      requiresGate: true,
      bannerLabel: 'No editorial summary available — human review required.',
      reviewerLabel: 'Unreviewed',
      reviewedDate: null,
    };
  }
  if (localReview && localReview.status === 'local_acknowledged') {
    return {
      status: 'local_acknowledged',
      requiresGate: false,
      bannerLabel: 'Locally acknowledged as informational only (not legal advice; stored in this browser only).',
      reviewerLabel: localReview.reviewerRole || 'Local Reviewer',
      reviewedDate: localReview.reviewedDate || null,
    };
  }
  const status = explanation.humanReview?.status || 'pending_review';
  if (status === 'reviewed_current') {
    return {
      status: 'reviewed_current',
      requiresGate: false,
      bannerLabel: 'Human-reviewed informational summary (still not formal legal advice).',
      reviewerLabel: explanation.humanReview.reviewedByRole || 'Reviewed',
      reviewedDate: explanation.humanReview.reviewedDate || null,
    };
  }
  if (status === 'needs_re_review') {
    return {
      status: 'needs_re_review',
      requiresGate: true,
      bannerLabel: 'Needs human re-review: prior summary may be outdated or source changed.',
      reviewerLabel: explanation.humanReview.reviewedByRole || 'Previous Review (Outdated)',
      reviewedDate: explanation.humanReview.reviewedDate || null,
    };
  }
  return {
    status: 'pending_review',
    requiresGate: true,
    bannerLabel: 'Human review required before relying on this plain-language interpretation.',
    reviewerLabel: 'Pending human review',
    reviewedDate: null,
  };
}

/**
 * Neutralizes spreadsheet formula injection for CSV cells.
 */
export function sanitizeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Computes a deterministic digest for downloaded summaries (FNV-1a 64-bit-ish hex string fallback;
 * works synchronously in every browser and SSR/Node test environment).
 */
export function computeMetadataDigest(text) {
  const str = String(text || '');
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Exports dataset metadata summaries as structured JSON with provenance and digest.
 */
export function formatMetadataSummaryJson(records, options = {}) {
  const referenceDate = options.referenceDate || getTodayIsoUtc();
  const payload = {
    schemaVersion: VERIFICATION_POLICY.schemaVersion,
    generatedDate: referenceDate,
    disclaimer: VERIFICATION_POLICY.legalNotice,
    records: records.map((r) => {
      const audit = auditDatasetMetadata(r, { referenceDate });
      return {
        id: r.id,
        title: r.title,
        dataKind: r.dataKind,
        jurisdiction: r.jurisdiction,
        publishingAuthority: r.publishingAuthority,
        custodians: r.custodians,
        theme: r.theme,
        geographicCoverage: r.geographicCoverage,
        accessTier: r.accessTier,
        licenceName: r.licenceName,
        licenceVersion: r.licenceVersion,
        datasetVersion: r.datasetVersion,
        datasetPublicationDate: r.datasetPublicationDate,
        datasetEffectiveDate: r.datasetEffectiveDate,
        licencePublishedDate: r.licencePublishedDate,
        licenceEffectiveDate: r.licenceEffectiveDate,
        lastVerifiedDate: r.lastVerifiedDate,
        revisionStatus: r.revisionStatus,
        supersededById: r.supersededById,
        linkStatus: r.linkStatus,
        availabilityStatus: r.availabilityStatus,
        sourceUrl: safeHttpsUrl(r.sourceUrl),
        licenceUrl: safeHttpsUrl(r.licenceUrl),
        reusePermissions: r.reusePermissions,
        attributionSummary: r.attributionRules?.summary || '',
        privacyRiskLevel: r.locationPrivacyRisk?.level || 'unknown',
        auditSeverity: audit.severity,
        auditIssues: audit.issues.map((i) => ({ code: i.code, severity: i.severity, message: i.message })),
      };
    }),
  };
  const body = JSON.stringify(payload, null, 2);
  return JSON.stringify({ ...payload, digestFnv1a: computeMetadataDigest(body) }, null, 2);
}

/**
 * Exports dataset metadata summaries as formula-injection-safe CSV.
 */
export function formatMetadataSummaryCsv(records, options = {}) {
  const referenceDate = options.referenceDate || getTodayIsoUtc();
  const headers = [
    'id',
    'title',
    'dataKind',
    'jurisdiction',
    'publishingAuthority',
    'theme',
    'geographicCoverage',
    'accessTier',
    'licenceName',
    'licenceVersion',
    'datasetVersion',
    'datasetPublicationDate',
    'datasetEffectiveDate',
    'licenceEffectiveDate',
    'lastVerifiedDate',
    'revisionStatus',
    'supersededById',
    'linkStatus',
    'commercialReuse',
    'redistribution',
    'derivativeMaps',
    'privacyRiskLevel',
    'auditSeverity',
    'issueCodes',
    'sourceUrl',
  ];
  const rows = records.map((r) => {
    const audit = auditDatasetMetadata(r, { referenceDate });
    return [
      r.id,
      r.title,
      r.dataKind,
      r.jurisdiction,
      r.publishingAuthority,
      r.theme,
      r.geographicCoverage,
      r.accessTier,
      r.licenceName,
      r.licenceVersion,
      r.datasetVersion,
      r.datasetPublicationDate,
      r.datasetEffectiveDate,
      r.licenceEffectiveDate,
      r.lastVerifiedDate,
      r.revisionStatus,
      r.supersededById || '',
      r.linkStatus,
      r.reusePermissions?.commercialReuse || '',
      r.reusePermissions?.redistribution || '',
      r.reusePermissions?.derivativeMaps || '',
      r.locationPrivacyRisk?.level || '',
      audit.severity,
      audit.issues.map((i) => i.code).join(';'),
      safeHttpsUrl(r.sourceUrl),
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });
  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Creates a validated local audit entry for proposed corrections (never mutates SOURCE_RECORDS).
 */
export function createLocalAuditEntry(input = {}) {
  const datasetId = sanitizePlainText(input.datasetId || '', { max: 120, multiline: false });
  const reason = minimizeForExternal(sanitizePlainText(input.reason || '', { max: 600 }));
  const actorRole = sanitizePlainText(input.actorRole || 'Local Maintainer Draft', { max: 120, multiline: false });
  const fieldName = sanitizePlainText(input.fieldName || 'metadata', { max: 80, multiline: false });
  const proposedValue = minimizeForExternal(sanitizePlainText(input.proposedValue || '', { max: 300 }));
  const sourceUrl = safeHttpsUrl(input.sourceUrl || '');
  const changeType = sanitizePlainText(input.changeType || 'correction', { max: 60, multiline: false });

  if (!datasetId) return { ok: false, error: 'Select a dataset record for the audit entry.', entry: null };
  if (reason.length < 10) return { ok: false, error: 'Provide a factual reason of at least 10 characters.', entry: null };
  if (input.sourceUrl && !sourceUrl) {
    return { ok: false, error: 'Source URL must be a valid https:// address.', entry: null };
  }

  return {
    ok: true,
    error: null,
    entry: {
      entryId: `local-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      datasetId,
      timestamp: new Date().toISOString(),
      changeType,
      actorRole,
      reason,
      previousSnapshot: { field: fieldName, note: 'See frozen source record' },
      newSnapshot: { field: fieldName, proposedValue: proposedValue || 'Reviewed / flagged' },
      sourceUrl,
      origin: 'local_draft',
    },
  };
}

/**
 * Async loader used by the UI and integration tests to simulate normal retrieval,
 * transient errors, empty catalogues, and unavailable sources cleanly.
 */
export async function fetchGeospatialCatalogue(options = {}) {
  const { mode = 'ready', fetcher = null, delayMs = 0 } = options;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  if (mode === 'error') {
    throw new Error('Could not retrieve geospatial licence catalogue. Check connection or retry using the cached snapshot.');
  }
  if (mode === 'unavailable') {
    return { status: 'unavailable', records: [], message: 'Upstream geospatial metadata source is currently unavailable.' };
  }
  if (mode === 'empty') {
    return { status: 'empty', records: [], message: 'No dataset licence records were returned by the active source.' };
  }
  if (typeof fetcher === 'function') {
    const response = await fetcher();
    const rawList = Array.isArray(response) ? response : response?.records;
    if (!Array.isArray(rawList)) {
      throw new Error('Source returned an unexpected catalogue payload.');
    }
    const parsed = rawList.map(parseDatasetRecord).filter((res) => res.ok).map((res) => res.record);
    return {
      status: parsed.length === 0 ? 'empty' : 'ready',
      records: parsed,
      message: parsed.length === 0 ? 'No valid records found in source response.' : '',
    };
  }
  return { status: 'ready', records: [...SOURCE_RECORDS], message: '' };
}
