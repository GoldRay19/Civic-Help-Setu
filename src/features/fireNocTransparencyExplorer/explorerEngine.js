/**
 * @file explorerEngine.js
 * @description Deterministic resolution engine for Fire NOC renewal, inspection records,
 * mixed-use rules, conflicting public sources, amended notice lineage, missing-record labeling,
 * citizen hazard reporting checklists, and non-allegation public correction validation (#5475).
 */

import {
  CATALOG_REFERENCE_DATE,
  CITIZEN_HAZARD_CHECKLIST,
  EMERGENCY_CALLOUT,
  FIRE_JURISDICTIONS,
  MISSING_RECORD_LABEL,
  PORTAL_NON_DECLARATION_RULE,
  RECORD_STAGE_DEFINITIONS,
  SAMPLE_BUILDING_RECORDS,
} from './catalog';
import {
  redactSensitiveText,
  sanitizeBuildingForPublicDisplay,
  sanitizeOfficialUrl,
  scanRestrictedSecurityContent,
  scanSensitiveInput,
} from './privacy';

export const RECORD_STATUS_LABELS = {
  active_verified: 'Active on Linked Public Record (Not a Safety Guarantee)',
  expired: 'Expired Clearance on Public Record',
  pending_renewal: 'Pending Renewal Application',
  amended_notice: 'Active with Amended Compliance Notice',
  conflicting_records: 'Conflicting Public Records Across Sources',
  records_unavailable: 'Missing / Unavailable Public Records',
  source_confirmed: 'Source-Confirmed — Public Record Verified',
  user_submitted_unverified: 'User-Submitted / Unverified',
};

const UNVERIFIED_ALLEGATION_REGEX =
  /\b(confirmed\s+unsafe|building\s+is\s+unsafe|building\s+is\s+safe|bribe|corruption|kickback|fraudulent\s+officer|illegal\s+construction\s+proven|owner\s+negligence\s+guilty)\b/i;

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Resolves jurisdiction metadata and official terminology for a given jurisdiction ID.
 * @param {string} jurisdictionId
 * @returns {object}
 */
export function resolveJurisdiction(jurisdictionId) {
  const match = FIRE_JURISDICTIONS.find((j) => j.id === jurisdictionId);
  if (match) return match;
  return FIRE_JURISDICTIONS.find((j) => j.id === 'unlisted_municipality');
}

/**
 * Returns jurisdiction-specific terminology and renewal interval for a stage & category.
 * @param {string} jurisdictionId
 * @param {string} stageKey
 * @param {string} [buildingCategory]
 * @returns {{ officialTerm: string, renewalCycle: string, authorityName: string, verified: boolean }}
 */
export function getJurisdictionTerminology(jurisdictionId, stageKey, buildingCategory = 'business_office') {
  const jurisdiction = resolveJurisdiction(jurisdictionId);
  const stageDef = RECORD_STAGE_DEFINITIONS.find((s) => s.key === stageKey);
  const officialTerm =
    jurisdiction.terminology?.[stageKey] ||
    stageDef?.title ||
    MISSING_RECORD_LABEL;
  const renewalCycle =
    jurisdiction.renewalCycles?.[buildingCategory] ||
    'Unavailable — verify with local Fire Authority';
  return {
    officialTerm,
    renewalCycle,
    authorityName: jurisdiction.authorityName || MISSING_RECORD_LABEL,
    verified: Boolean(jurisdiction.verified),
  };
}

/**
 * Detects discrepancies across multiple public source references or between
 * main docket status and active notices.
 * @param {object} record
 * @returns {{ hasConflict: boolean, conflicts: string[] }}
 */
export function detectRecordConflicts(record) {
  if (!record || typeof record !== 'object') {
    return { hasConflict: false, conflicts: [] };
  }
  const conflicts = [];
  const sources = Array.isArray(record.sourceReferences) ? record.sourceReferences : [];

  if (sources.length > 1) {
    const statuses = new Set(sources.map((s) => s.reportedStatus).filter(Boolean));
    const validityDates = new Set(sources.map((s) => s.validityEndDate).filter(Boolean));
    if (statuses.size > 1) {
      conflicts.push(
        `Public sources report different statuses (${[...statuses].join(' vs ')}).`,
      );
    }
    if (validityDates.size > 1) {
      conflicts.push(
        `Public sources list differing validity dates (${[...validityDates].join(' vs ')}).`,
      );
    }
  }

  const activeNotices = (record.notices || []).filter((n) => n.status === 'active');
  const hasActiveWithheldNotice = activeNotices.some((n) =>
    /withheld|rectification|overdue|lapsed/i.test(`${n.title} ${n.summary}`),
  );
  const hasActiveSourceClaim = sources.some((s) => s.reportedStatus === 'active_verified');
  if (hasActiveWithheldNotice && hasActiveSourceClaim) {
    conflicts.push(
      'One public portal displays an active clearance while an active inspection/rectification notice is recorded.',
    );
  }

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
  };
}

/**
 * Resolves chronological public notices and identifies amended vs superseded lineage.
 * @param {Array<object>} notices
 * @returns {{ orderedNotices: Array<object>, activeCount: number, amendedCount: number, supersededCount: number }}
 */
export function resolveNoticeLineage(notices = []) {
  const list = Array.isArray(notices) ? [...notices] : [];
  const byId = new Map(list.map((n) => [n.id, n]));
  const amendedTargets = new Set(list.map((n) => n.amendsNoticeId).filter(Boolean));

  const orderedNotices = list
    .sort((a, b) => String(b.issuedDate || '').localeCompare(String(a.issuedDate || '')))
    .map((notice) => {
      const safeLink = sanitizeOfficialUrl(notice.sourceUrl);
      const isSuperseded = notice.status === 'superseded' || amendedTargets.has(notice.id);
      const amendsParent = notice.amendsNoticeId ? byId.get(notice.amendsNoticeId) : null;
      return {
        ...notice,
        effectiveStatus: isSuperseded ? 'superseded' : notice.status || 'active',
        amendsReference: amendsParent?.referenceNumber || notice.supersedesReference || null,
        sourceUrlStatus: safeLink.status,
        safeSourceUrl: safeLink.valid ? safeLink.normalizedUrl : '',
      };
    });

  return {
    orderedNotices,
    activeCount: orderedNotices.filter((n) => n.effectiveStatus === 'active').length,
    amendedCount: orderedNotices.filter((n) => n.effectiveStatus === 'amended').length,
    supersededCount: orderedNotices.filter((n) => n.effectiveStatus === 'superseded').length,
  };
}

/**
 * Evaluates mixed-use building occupancy components under strictest-component rules.
 * @param {object} record
 * @param {string} referenceDate
 * @returns {{ isMixedUse: boolean, components: Array<object>, hasComponentDiscrepancy: boolean, compositeSummary: string }}
 */
export function evaluateMixedUseComponents(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const components = Array.isArray(record?.mixedUseComponents) ? record.mixedUseComponents : [];
  if (!record?.isMixedUse && components.length === 0) {
    return {
      isMixedUse: false,
      components: [],
      hasComponentDiscrepancy: false,
      compositeSummary: '',
    };
  }

  let expiredComponents = 0;
  let activeComponents = 0;
  const evaluated = components.map((comp) => {
    const validEnd = isValidIsoDate(comp.validityEndDate) ? comp.validityEndDate : null;
    const isExpiredByDate = Boolean(validEnd && validEnd < referenceDate);
    const derivedStatus = isExpiredByDate ? 'expired' : comp.componentStatus || 'records_unavailable';
    if (derivedStatus === 'expired') expiredComponents += 1;
    if (derivedStatus === 'active_verified') activeComponents += 1;
    return {
      ...comp,
      derivedStatus,
      validityDisplay: validEnd || MISSING_RECORD_LABEL,
    };
  });

  const hasComponentDiscrepancy = expiredComponents > 0 && activeComponents > 0;
  const compositeSummary = hasComponentDiscrepancy
    ? `${expiredComponents} occupancy wing(s) show expired renewal while ${activeComponents} remain within validity; strictest composite rule applies to shared egress and risers.`
    : 'Mixed-use occupancy requires compliance across all constituent use groups.';

  return {
    isMixedUse: true,
    components: evaluated,
    hasComponentDiscrepancy,
    compositeSummary,
  };
}

/**
 * Resolves a public building record with strict non-declaration, explicit missing-field labels,
 * conflict detection, mixed-use analysis, and jurisdiction terminology.
 * @param {object} rawRecord
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveBuildingRecord(rawRecord, referenceDate = CATALOG_REFERENCE_DATE) {
  const { sanitized, strippedFields } = sanitizeBuildingForPublicDisplay(rawRecord);
  if (!sanitized) {
    return { error: 'missing_record' };
  }

  const jurisdiction = resolveJurisdiction(sanitized.jurisdictionId);
  const terminology = getJurisdictionTerminology(
    jurisdiction.id,
    sanitized.documentType,
    sanitized.buildingCategory,
  );

  const authorityDisplay = sanitized.authority?.trim() || jurisdiction.authorityName || MISSING_RECORD_LABEL;
  const documentDateDisplay = isValidIsoDate(sanitized.documentDate)
    ? sanitized.documentDate
    : MISSING_RECORD_LABEL;
  const validityEndDisplay = isValidIsoDate(sanitized.validityEndDate)
    ? sanitized.validityEndDate
    : MISSING_RECORD_LABEL;
  const lastInspectionDisplay = isValidIsoDate(sanitized.lastInspectionDate)
    ? sanitized.lastInspectionDate
    : MISSING_RECORD_LABEL;
  const referenceDisplay = sanitized.referenceNumber?.trim() || MISSING_RECORD_LABEL;

  const missingFields = [];
  if (!sanitized.authority?.trim()) missingFields.push('authority');
  if (!sanitized.referenceNumber?.trim()) missingFields.push('referenceNumber');
  if (!isValidIsoDate(sanitized.documentDate)) missingFields.push('documentDate');
  if (!isValidIsoDate(sanitized.validityEndDate)) missingFields.push('validityEndDate');
  if (!isValidIsoDate(sanitized.lastInspectionDate)) missingFields.push('lastInspectionDate');
  if (!Array.isArray(sanitized.sourceReferences) || sanitized.sourceReferences.length === 0) {
    missingFields.push('sourceReferences');
  }

  const sanitizedSources = (sanitized.sourceReferences || []).map((src) => {
    const checked = sanitizeOfficialUrl(src.url);
    return {
      ...src,
      urlStatus: checked.status,
      safeUrl: checked.valid ? checked.normalizedUrl : '',
      publishedDateDisplay: isValidIsoDate(src.publishedDate) ? src.publishedDate : MISSING_RECORD_LABEL,
    };
  });

  const conflictResult = detectRecordConflicts(sanitized);
  const noticeLineage = resolveNoticeLineage(sanitized.notices);
  const mixedUse = evaluateMixedUseComponents(sanitized, referenceDate);

  const isDateExpired =
    isValidIsoDate(sanitized.validityEndDate) && sanitized.validityEndDate < referenceDate;

  // Duplicate premises detection: if another record in the catalog shares the same
  // premises identifier (buildingName + locality + authority), flag it.
  const premisesIdentifier = `${sanitized.buildingName}|${sanitized.locality}|${sanitized.authority?.trim() || ''}`;
  const duplicatepremises = SAMPLE_BUILDING_RECORDS.some(
    (other) =>
      other.id !== rawRecord.id &&
      other.buildingName === sanitized.buildingName &&
      other.locality === sanitized.locality &&
      other.authority?.trim() === sanitized.authority?.trim()
  );

  let resolvedStatus = 'active_verified';
  if (
    sanitized.renewalStatus === 'records_unavailable' ||
    (missingFields.includes('documentDate') && missingFields.includes('validityEndDate'))
  ) {
    resolvedStatus = 'records_unavailable';
  } else if (conflictResult.hasConflict || sanitized.renewalStatus === 'conflicting_disclosures') {
    resolvedStatus = 'conflicting_records';
  } else if (sanitized.renewalStatus === 'pending_inspection') {
    resolvedStatus = 'pending_renewal';
  } else if (noticeLineage.amendedCount > 0) {
    resolvedStatus = 'amended_notice';
  } else if (isDateExpired || mixedUse.components.some((c) => c.derivedStatus === 'expired')) {
    resolvedStatus = 'expired';
  } else if (duplicatepremises) {
    resolvedStatus = 'conflicting_records';
  } else if (sanitized.sourceConfirmed === true) {
    resolvedStatus = 'source_confirmed';
  } else if (sanitized.userSubmittedUnverified === true) {
    resolvedStatus = 'user_submitted_unverified';
  }

  return {
    ...sanitized,
    strippedFields,
    jurisdiction,
    terminology,
    authorityDisplay,
    documentDateDisplay,
    validityEndDisplay,
    lastInspectionDisplay,
    referenceDisplay,
    missingFields,
    hasMissingData: missingFields.length > 0,
    sourceReferences: sanitizedSources,
    conflictResult,
    noticeLineage,
    mixedUse,
    resolvedStatus,
    resolvedStatusLabel: RECORD_STATUS_LABELS[resolvedStatus] || MISSING_RECORD_LABEL,
    // Invariant: portal records NEVER declare a building safe or unsafe.
    safetyStatus: 'NOT_DETERMINED_BY_PORTAL',
    safetyDeclarationProhibited: true,
    nonDeclarationNotice: PORTAL_NON_DECLARATION_RULE,
    // Additional metadata for navigator features
    duplicatePremises: duplicatepremises,
    sourceConfirmed: sanitized.sourceConfirmed === true,
    userSubmittedUnverified: sanitized.userSubmittedUnverified === true,
  };
}

/**
 * Filters resolved building records by jurisdiction, category, status, and search query.
 * @param {Array<object>} resolvedRecords
 * @param {{ jurisdictionId?: string, category?: string, status?: string, query?: string }} filters
 * @returns {Array<object>}
 */
export function filterBuildingRecords(resolvedRecords = [], filters = {}) {
  const {
    jurisdictionId = 'all',
    category = 'all',
    status = 'all',
    query = '',
  } = filters;
  const q = String(query || '').trim().toLowerCase();

  return resolvedRecords.filter((rec) => {
    if (jurisdictionId !== 'all' && rec.jurisdictionId !== jurisdictionId) return false;
    if (category !== 'all' && rec.buildingCategory !== category) return false;
    if (status !== 'all' && rec.resolvedStatus !== status) return false;
    if (q) {
      const haystack = [
        rec.buildingName,
        rec.locality,
        rec.authorityDisplay,
        rec.referenceDisplay,
        rec.pendingApplicationNumber,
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
 * Compiles a local-only, privacy-redacted citizen observation packet for reporting
 * visibly unsafe conditions to the competent Fire Authority.
 * @param {{ checkedIds: string[], observationNotes: string, record: object }} params
 * @returns {{ blocked: boolean, reasons: string[], packetText: string, selectedLabels: string[], redactionApplied: boolean }}
 */
export function buildCitizenReportChecklist({ checkedIds = [], observationNotes = '', record }) {
  const securityScan = scanRestrictedSecurityContent(observationNotes);
  if (securityScan.blocked) {
    return {
      blocked: true,
      reasons: [
        `Restricted floor plan or security-layout terminology detected (${securityScan.categories.join(', ')}). Remove restricted layout details before generating an authority report.`,
      ],
      packetText: '',
      selectedLabels: [],
      redactionApplied: false,
    };
  }

  const allegationMatch = UNVERIFIED_ALLEGATION_REGEX.test(String(observationNotes || ''));
  if (allegationMatch) {
    return {
      blocked: true,
      reasons: [
        'Describe only observable physical conditions (e.g., locked exit door, obstructed driveway) rather than unverified legal conclusions or personal allegations.',
      ],
      packetText: '',
      selectedLabels: [],
      redactionApplied: false,
    };
  }

  const selectedLabels = CITIZEN_HAZARD_CHECKLIST.filter((item) =>
    checkedIds.includes(item.id),
  ).map((item) => item.label);

  const redactedNotes = redactSensitiveText(observationNotes || '');
  const piiScan = scanSensitiveInput(observationNotes || '');

  const lines = [
    'CITIZEN PUBLIC-AREA FIRE SAFETY OBSERVATION REPORT (FOR COMPETENT AUTHORITY)',
    'DEMONSTRATION WARNING: This workspace currently uses synthetic fixture records. This packet is not evidence about a real building and must not be submitted as a factual public-record extract.',
    `EMERGENCY REMINDER: ${EMERGENCY_CALLOUT.instruction}`,
    '',
    `Building: ${record?.buildingName || 'Unspecified public building'}`,
    `Competent Authority: ${record?.authorityDisplay || MISSING_RECORD_LABEL}`,
    `Public Reference Number: ${record?.referenceDisplay || MISSING_RECORD_LABEL}`,
    `Portal Record Status: ${record?.resolvedStatusLabel || MISSING_RECORD_LABEL}`,
    `Notice: ${PORTAL_NON_DECLARATION_RULE}`,
    '',
    'Visibly Observed Conditions (Publicly Accessible Areas Only):',
    ...(selectedLabels.length > 0
      ? selectedLabels.map((label, idx) => `${idx + 1}. ${label}`)
      : ['(No checklist items selected yet)']),
    '',
    `Factual Citizen Notes (PII Redacted): ${redactedNotes.text.trim() || 'None added'}`,
  ];

  return {
    blocked: false,
    reasons: [],
    packetText: lines.join('\n'),
    selectedLabels,
    redactionApplied: redactedNotes.redactionCount > 0 || piiScan.blocked,
  };
}

/**
 * Validates a public notice / factual record correction log entry.
 * Enforces official source reference, blocks unverified allegations, blocks personal data,
 * and blocks restricted floor plans or security-sensitive layouts.
 * @param {{ title: string, referenceNumber: string, sourceUrl: string, summary: string, noticeType: string }} submission
 * @returns {{ valid: boolean, errors: string[], entry: object | null }}
 */
export function validatePublicCorrectionSubmission(submission) {
  const title = String(submission?.title || '').trim();
  const referenceNumber = String(submission?.referenceNumber || '').trim();
  const sourceUrl = String(submission?.sourceUrl || '').trim();
  const summary = String(submission?.summary || '').trim();
  const noticeType = String(submission?.noticeType || 'correction');

  const errors = [];
  if (title.length < 5) {
    errors.push('Provide a concise official notice or correction title (at least 5 characters).');
  }
  if (!referenceNumber) {
    errors.push('An official notice, docket, or corrigendum reference number is required.');
  }

  const urlCheck = sanitizeOfficialUrl(sourceUrl);
  if (!urlCheck.valid) {
    errors.push('Provide a valid https:// official portal source URL for verification.');
  }

  if (summary.length < 10) {
    errors.push('Provide a factual summary referencing the official notice or discrepancy.');
  }

  if (UNVERIFIED_ALLEGATION_REGEX.test(`${title} ${summary}`)) {
    errors.push(
      'Unverified allegations, defamatory statements, or conclusive safe/unsafe declarations are not permitted in the public notice log.',
    );
  }

  const securityScan = scanRestrictedSecurityContent(`${title} ${summary}`);
  if (securityScan.blocked) {
    errors.push(
      `Restricted floor plans or security-sensitive layouts cannot be logged (${securityScan.categories.join(', ')}).`,
    );
  }

  const piiScan = scanSensitiveInput(`${title} ${summary}`);
  if (piiScan.blocked) {
    errors.push(
      `Personal data or credentials detected (${piiScan.categories.join(', ')}). Remove personal data before logging.`,
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors, entry: null };
  }

  return {
    valid: true,
    errors: [],
    entry: {
      id: `corr-${Date.now()}`,
      type: noticeType,
      title,
      referenceNumber,
      issuedDate: CATALOG_REFERENCE_DATE,
      status: noticeType === 'corrigendum' ? 'amended' : 'active',
      summary,
      sourceUrl: urlCheck.normalizedUrl,
      verificationNote: 'Logged locally with official HTTPS source reference; pending portal sync.',
    },
  };
}
