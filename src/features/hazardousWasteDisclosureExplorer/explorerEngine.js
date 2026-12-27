/**
 * @file explorerEngine.js
 * @description Pure domain logic for locating industrial hazardous-waste authorizations,
 * Form 4 annual returns, and SPCB/CPCB contacts; evaluating source freshness and disclosure
 * discrepancies; maintaining strict paper-vs-compliance separation; and validating neutral
 * broken-link or inconsistent-record reports (#3315).
 */

import {
  AUTHORIZATION_CATEGORIES,
  CATALOG_REFERENCE_DATE,
  CORRECTION_ISSUE_TYPES,
  CORRECTION_RECIPIENTS,
  DISCLOSURE_VS_COMPLIANCE_RULE,
  FRESHNESS_THRESHOLDS,
  JURISDICTION_CONTACTS,
  MISSING_RECORD_LABEL,
  VERIFICATION_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  isSafeRegulatoryUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  sanitizePublicRecord,
  scanSensitiveInput,
} from './privacy.js';

export const DISCLOSURE_STATUS_LABELS = Object.freeze({
  active_on_record: 'Published Active on Official Record (Not On-Site Proof)',
  pending_renewal: 'Renewal Application Pending on Public Record',
  expired_on_record: 'Expired Validity on Linked Public Record',
  conflicting_disclosure: 'Inconsistent Disclosure Across Record Fields / Sources',
  superseded_amended: 'Amended / Superseded Authorization Lineage',
  missing_or_unavailable: 'Missing / Unpublished on Public Portal Index',
});

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check portal)',
  unverified: 'Unverified / Missing verification date',
});

const UNVERIFIED_ACCUSATION_RE =
  /\b(confirmed\s+illegal\s+dumping|bribe|corruption|kickback|corrupt\s+officer|criminal\s+factory|proven\s+toxic\s+crime)\b/i;

/**
 * Checks whether a value is a strict YYYY-MM-DD calendar date.
 * @param {string} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Computes day difference between two ISO dates (end - start).
 * @param {string} startDate
 * @param {string} endDate
 * @returns {number | null}
 */
export function diffDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const a = new Date(`${startDate}T00:00:00Z`).getTime();
  const b = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Resolves official regulatory contact details for a jurisdiction, falling back cleanly
 * to the national CPCB / SPCB directory entry for unknown IDs.
 * @param {string} jurisdictionId
 * @returns {object}
 */
export function resolveJurisdictionContact(jurisdictionId) {
  const match = JURISDICTION_CONTACTS.find((item) => item.id === jurisdictionId);
  if (match) return match;
  return JURISDICTION_CONTACTS.find((item) => item.id === 'other_unlisted_spcb');
}

/**
 * Evaluates source verification freshness relative to the reference date.
 * @param {string | null} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', label: FRESHNESS_LABELS.unverified, ageDays: null };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingDays) {
    return { status: 'fresh', label: FRESHNESS_LABELS.fresh, ageDays };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleDays) {
    return { status: 'aging', label: FRESHNESS_LABELS.aging, ageDays };
  }
  return { status: 'stale', label: FRESHNESS_LABELS.stale, ageDays };
}

/**
 * Detects discrepancies across Form 2 vs Form 4 quantities, multi-source statuses, and link health.
 * @param {object} record
 * @returns {{ hasDiscrepancy: boolean, items: string[] }}
 */
export function detectDisclosureDiscrepancies(record) {
  if (!record || typeof record !== 'object') {
    return { hasDiscrepancy: false, items: [] };
  }
  const items = [];
  const sources = Array.isArray(record.sourceReferences) ? record.sourceReferences : [];

  if (sources.length > 1) {
    const statuses = new Set(sources.map((s) => s.reportedStatus).filter(Boolean));
    if (statuses.size > 1) {
      items.push(`Multiple public source entries report differing statuses (${[...statuses].join(' vs ')}).`);
    }
  }

  if (record.linkStatus === 'broken' || sources.some((s) => s.linkStatus === 'broken')) {
    items.push('One or more linked official PDF/portal URLs returned broken status; archived metadata retained.');
  }

  if (
    typeof record.authorizedQuantityTpa === 'number' &&
    typeof record.reportedAnnualReturnTpa === 'number' &&
    record.reportedAnnualReturnTpa > record.authorizedQuantityTpa
  ) {
    items.push(
      `Form 4 annual return total (${record.reportedAnnualReturnTpa} TPA) exceeds Form 2 authorized ceiling (${record.authorizedQuantityTpa} TPA) — verify unit/amendment status with SPCB.`,
    );
  }

  return {
    hasDiscrepancy: items.length > 0,
    items,
  };
}

/**
 * Normalizes and sanitizes a raw disclosure record with explicit missing-value labels,
 * HTTPS link checks, freshness classification, and compliance boundary disclaimer.
 * @param {object} rawRecord
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveDisclosureRecord(rawRecord, referenceDate = CATALOG_REFERENCE_DATE) {
  const { sanitized, strippedFields } = sanitizePublicRecord(rawRecord);
  if (!sanitized) {
    return { error: 'missing_record' };
  }

  const jurisdiction = resolveJurisdictionContact(sanitized.jurisdictionId);
  const categoryInfo = AUTHORIZATION_CATEGORIES.find((c) => c.id === sanitized.category) || null;
  const freshness = evaluateSourceFreshness(sanitized.lastVerifiedDate, referenceDate);
  const discrepancies = detectDisclosureDiscrepancies(sanitized);
  const mainUrlCheck = isSafeRegulatoryUrl(sanitized.sourceUrl);

  const sanitizedSources = (Array.isArray(sanitized.sourceReferences) ? sanitized.sourceReferences : []).map(
    (src) => {
      const linkCheck = isSafeRegulatoryUrl(src.url);
      const srcFreshness = evaluateSourceFreshness(src.lastVerifiedDate, referenceDate);
      return {
        ...src,
        urlValid: linkCheck.valid,
        urlStatus: linkCheck.status,
        safeUrl: linkCheck.valid ? linkCheck.normalizedUrl : '',
        publishedDateDisplay: isValidIsoDate(src.publishedDate)
          ? src.publishedDate
          : MISSING_RECORD_LABEL,
        lastVerifiedDisplay: isValidIsoDate(src.lastVerifiedDate)
          ? src.lastVerifiedDate
          : MISSING_RECORD_LABEL,
        freshnessStatus: srcFreshness.status,
      };
    },
  );

  return {
    ...sanitized,
    strippedFields,
    jurisdictionName: jurisdiction.name,
    authorityName: jurisdiction.authorityName,
    categoryTitle: categoryInfo?.title || MISSING_RECORD_LABEL,
    ruleCitation: categoryInfo?.ruleCitation || 'HOWM Rules, 2016',
    statusLabel: DISCLOSURE_STATUS_LABELS[sanitized.disclosureStatus] || MISSING_RECORD_LABEL,
    docketDisplay: sanitized.docketNumber?.trim() || MISSING_RECORD_LABEL,
    publishedDateDisplay: isValidIsoDate(sanitized.publishedDate)
      ? sanitized.publishedDate
      : MISSING_RECORD_LABEL,
    effectiveFromDisplay: isValidIsoDate(sanitized.effectiveFrom)
      ? sanitized.effectiveFrom
      : MISSING_RECORD_LABEL,
    validUntilDisplay: isValidIsoDate(sanitized.validUntil)
      ? sanitized.validUntil
      : MISSING_RECORD_LABEL,
    annualReturnYearDisplay: sanitized.annualReturnYear?.trim() || MISSING_RECORD_LABEL,
    annualReturnFiledDisplay: isValidIsoDate(sanitized.annualReturnFiledDate)
      ? sanitized.annualReturnFiledDate
      : MISSING_RECORD_LABEL,
    lastVerifiedDisplay: isValidIsoDate(sanitized.lastVerifiedDate)
      ? sanitized.lastVerifiedDate
      : MISSING_RECORD_LABEL,
    tsdfDestinationDisplay: sanitized.tsdfDestinationLabel?.trim() || MISSING_RECORD_LABEL,
    safeSourceUrl: mainUrlCheck.valid ? mainUrlCheck.normalizedUrl : '',
    sourceUrlStatus: mainUrlCheck.status,
    freshness,
    discrepancies,
    sanitizedSources,
    complianceBoundaryNotice: DISCLOSURE_VS_COMPLIANCE_RULE,
  };
}

/**
 * Filters resolved disclosure records by jurisdiction, category, status, freshness, origin, and query.
 * @param {Array<object>} resolvedRecords
 * @param {object} filters
 * @returns {Array<object>}
 */
export function filterDisclosureRecords(resolvedRecords, filters = {}) {
  const {
    jurisdictionId = 'all',
    category = 'all',
    status = 'all',
    freshness = 'all',
    provenanceType = 'all',
    query = '',
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return (Array.isArray(resolvedRecords) ? resolvedRecords : []).filter((rec) => {
    if (jurisdictionId !== 'all' && rec.jurisdictionId !== jurisdictionId) return false;
    if (category !== 'all' && rec.category !== category) return false;
    if (status !== 'all' && rec.disclosureStatus !== status) return false;
    if (freshness !== 'all' && rec.freshness?.status !== freshness) return false;
    if (provenanceType !== 'all' && rec.provenanceType !== provenanceType) return false;

    if (q) {
      const haystack = [
        rec.id,
        rec.facilityName,
        rec.docketNumber,
        rec.industrialArea,
        rec.jurisdictionName,
        rec.authorityName,
        rec.recordType,
        rec.summary,
        ...(rec.scheduleCodes || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Validates and sanitizes a citizen/researcher broken-link or inconsistent-record report.
 * Rejects PII/restricted facility security text, unsafe URLs, and unverified allegations.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: string[], sanitizedReport: object | null, routingInfo: object }}
 */
export function validateCorrectionReport(draft = {}) {
  const errors = [];
  const issueType = String(draft.issueType || '').trim();
  const jurisdictionId = String(draft.jurisdictionId || 'central_cpcb').trim();
  const targetRecordRef = String(draft.targetRecordRef || '').trim();
  const summary = String(draft.summary || '').trim();
  const sourceUrl = String(draft.sourceUrl || '').trim();
  const recipientId = String(draft.recipientId || 'spcb_hw_cell').trim();

  const validIssue = CORRECTION_ISSUE_TYPES.find((item) => item.id === issueType);
  if (!validIssue) {
    errors.push('Select a valid public-record discrepancy or broken-link category.');
  }
  if (!targetRecordRef) {
    errors.push('Provide the public facility name, docket ID, or portal reference being corrected.');
  }
  if (summary.length < 15) {
    errors.push('Describe the factual inconsistency or broken-link symptom in at least 15 characters.');
  }

  const combinedText = `${targetRecordRef} ${summary}`;
  const sensitiveScan = scanSensitiveInput(combinedText);
  if (sensitiveScan.blocked) {
    errors.push(
      `Remove personal contact details, IDs, or restricted facility security details (${sensitiveScan.categories.join(', ')}) before creating a report.`,
    );
  }

  if (UNVERIFIED_ACCUSATION_RE.test(combinedText)) {
    errors.push(
      'Keep the correction note factual and neutral; do not include unverified criminal, bribery, or guilt accusations.',
    );
  }

  let safeUrl = '';
  if (sourceUrl) {
    const urlCheck = isSafeRegulatoryUrl(sourceUrl);
    if (!urlCheck.valid) {
      errors.push(
        `Source URL must be an HTTPS link on an allowlisted official regulatory host (${urlCheck.status}).`,
      );
    } else {
      safeUrl = urlCheck.normalizedUrl;
    }
  }

  const jurisdiction = resolveJurisdictionContact(jurisdictionId);
  const recipient =
    CORRECTION_RECIPIENTS.find((r) => r.id === recipientId) || CORRECTION_RECIPIENTS[0];

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      sanitizedReport: null,
      routingInfo: { jurisdiction, recipient },
    };
  }

  const redactedTarget = redactSensitiveText(targetRecordRef).text;
  const redactedSummary = redactSensitiveText(summary).text;

  return {
    valid: true,
    errors: [],
    routingInfo: { jurisdiction, recipient },
    sanitizedReport: {
      id: `CORR-${Date.now()}`,
      issueType: validIssue.id,
      issueLabel: validIssue.label,
      jurisdictionId: jurisdiction.id,
      jurisdictionName: jurisdiction.name,
      targetRecordRef: redactedTarget,
      summary: redactedSummary,
      sourceUrl: safeUrl,
      recipientId: recipient.id,
      recipientLabel: recipient.label,
      dataLayer: 'community_draft_local_only',
      isOfficialFinding: false,
      createdAt: CATALOG_REFERENCE_DATE,
    },
  };
}

/**
 * Generates a plain-text neutral SPCB/RTI enquiry note for the selected record and checklist.
 * @param {object} record
 * @param {string[]} checkedIds
 * @param {string} notes
 * @returns {string}
 */
export function buildVerificationEnquiryText(record, checkedIds = [], notes = '') {
  const checkedLabels = VERIFICATION_CHECKLIST_ITEMS.filter((item) =>
    checkedIds.includes(item.id),
  ).map((item) => `- [x] ${item.label}`);
  const safeNotes = redactSensitiveText(notes || 'None entered').text;

  return [
    'INDUSTRIAL HAZARDOUS-WASTE DISCLOSURE VERIFICATION NOTE (NEUTRAL — NON-OFFICIAL)',
    `Generated Reference Date: ${CATALOG_REFERENCE_DATE}`,
    `Record ID: ${record?.id || MISSING_RECORD_LABEL}`,
    `Facility / Entry: ${record?.facilityName || MISSING_RECORD_LABEL}`,
    `Jurisdiction / Authority: ${record?.authorityName || MISSING_RECORD_LABEL}`,
    `Docket / Form 2 Reference: ${record?.docketDisplay || MISSING_RECORD_LABEL}`,
    `Form 2 Validity Window: ${record?.effectiveFromDisplay || MISSING_RECORD_LABEL} to ${record?.validUntilDisplay || MISSING_RECORD_LABEL}`,
    `Form 4 Annual Return Period: ${record?.annualReturnYearDisplay || MISSING_RECORD_LABEL} (Filed: ${record?.annualReturnFiledDisplay || MISSING_RECORD_LABEL})`,
    `Last Source Verification Date: ${record?.lastVerifiedDisplay || MISSING_RECORD_LABEL}`,
    '',
    'CHECKLIST ITEMS REVIEWED:',
    ...(checkedLabels.length ? checkedLabels : ['- [ ] No checklist items marked yet']),
    '',
    `OBSERVATION NOTES (REDACTED): ${safeNotes}`,
    '',
    `BOUNDARY NOTICE: ${DISCLOSURE_VS_COMPLIANCE_RULE}`,
  ].join('\n');
}

/**
 * Generates a downloadable plain-text public-record correction / broken-link request.
 * @param {object} report
 * @param {object} jurisdiction
 * @returns {string}
 */
export function buildCorrectionReportText(report, jurisdiction) {
  return [
    'PUBLIC RECORD CORRECTION / BROKEN-LINK REQUEST (LOCAL DRAFT)',
    `Recipient Route: ${report.recipientLabel} — ${jurisdiction?.authorityName || report.jurisdictionName}`,
    `Portal Reference: ${jurisdiction?.portalUrl || MISSING_RECORD_LABEL}`,
    `Issue Category: ${report.issueLabel}`,
    `Target Record / Facility Reference: ${report.targetRecordRef}`,
    `Observed Discrepancy: ${report.summary}`,
    `Supporting Official HTTPS URL: ${report.sourceUrl || 'Not provided'}`,
    '',
    'REQUESTED ACTION:',
    'Please review the linked public hazardous-waste authorization (Form 2) or Form 4 annual-return entry, confirm whether an amended or renewed record exists, and update or restore the broken public link.',
    '',
    `RTI / GRIEVANCE GUIDANCE: ${jurisdiction?.rtiGuidance || 'Contact the jurisdictional SPCB Public Information Officer.'}`,
  ].join('\n');
}

/**
 * Exports filtered catalog entries to formula-safe CSV (CWE-1236 protected).
 * @param {Array<object>} records
 * @returns {string}
 */
export function exportRecordsToCsv(records = []) {
  const headers = [
    'Record ID',
    'Origin',
    'Facility / Portal Entry',
    'Jurisdiction',
    'Docket Number',
    'Category',
    'Disclosure Status',
    'Published Date',
    'Valid Until',
    'Annual Return Year',
    'Last Verified Date',
    'Freshness',
    'Official URL',
  ];
  const rows = (Array.isArray(records) ? records : []).map((rec) =>
    [
      rec.id,
      rec.isIllustrativeDemo ? 'Illustrative Workflow Demo' : 'Official Portal Reference',
      rec.facilityName,
      rec.jurisdictionName,
      rec.docketDisplay,
      rec.categoryTitle,
      rec.statusLabel,
      rec.publishedDateDisplay,
      rec.validUntilDisplay,
      rec.annualReturnYearDisplay,
      rec.lastVerifiedDisplay,
      rec.freshness?.status || 'unverified',
      rec.safeSourceUrl || MISSING_RECORD_LABEL,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}
