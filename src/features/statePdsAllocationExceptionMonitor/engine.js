/**
 * @file engine.js
 * @description Pure domain logic for State PDS Ration Stock Allocation and
 * Fair Price Shop Exception Monitor (#5801).
 *
 * Reuses:
 * - sourceVerificationService (formatVerificationDate, getVerificationFreshness, inspectOfficialSource)
 * - accessControl (roleOf, getCurrentActor) for role-aware admin review checks
 */

import {
  formatVerificationDate,
  getVerificationFreshness,
  inspectOfficialSource,
} from '../../services/sourceVerificationService.js';
import { getCurrentActor, roleOf } from '../../services/accessControl.js';
import {
  ALLOCATION_RECORDS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
  STATE_AUTHORITIES,
  getSharedPdsShops,
} from './catalog.js';
import {
  containsSensitiveIdentifier,
  escapeCsvCell,
  getSafeHttpsUrl,
  redactSensitiveText,
  sanitizeMaskedCode,
  sanitizeText,
} from './privacy.js';
import {
  ADMIN_SUBMISSION_STATUSES,
  ALLOWED_ADMIN_DECISIONS,
  ALLOWED_EXCEPTION_TRANSITIONS,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_LIFECYCLE,
  EXCEPTION_STATUSES,
  FRESHNESS_STATES,
  FRESHNESS_THRESHOLDS,
  MODULE_SCHEMA_VERSION,
  RECORD_ORIGINS,
  isValidIsoDate,
  isValidYearMonth,
} from './schema.js';

const STATE_NAME_TO_CODE = Object.freeze(
  Object.fromEntries(STATE_AUTHORITIES.map((a) => [a.stateName.toLowerCase(), a.stateCode])),
);

const AUTHORITY_BY_STATE = Object.freeze(
  Object.fromEntries(STATE_AUTHORITIES.map((a) => [a.stateCode, a])),
);

export function getAuthorityByState(stateCode) {
  return AUTHORITY_BY_STATE[stateCode] || null;
}

export function getStateOptions() {
  return STATE_AUTHORITIES.map((a) => ({
    stateCode: a.stateCode,
    stateName: a.stateName,
    authorityId: a.authorityId,
    authorityName: a.authorityName,
  }));
}

export function getDistrictOptions(stateCode, records = []) {
  if (!stateCode) return [];
  const auth = getAuthorityByState(stateCode);
  const set = new Set();
  auth?.locations.forEach((loc) => set.add(loc.district));
  records
    .filter((r) => r.stateCode === stateCode && r.district)
    .forEach((r) => set.add(r.district));
  return [...set].sort();
}

export function getMunicipalityOptions(stateCode, district, records = []) {
  if (!stateCode || !district) return [];
  const auth = getAuthorityByState(stateCode);
  const set = new Set();
  auth?.locations
    .filter((loc) => loc.district === district)
    .forEach((loc) => set.add(loc.municipalityOrBlock));
  records
    .filter((r) => r.stateCode === stateCode && r.district === district && r.municipalityOrBlock)
    .forEach((r) => set.add(r.municipalityOrBlock));
  return [...set].sort();
}

/**
 * Deterministic freshness evaluation combining explicit conflict/unavailable/
 * incomplete flags, lifecycle state, age thresholds, and shared sourceVerificationService.
 */
export function evaluateRecordFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  const lastVerifiedAt = record?.lastVerifiedAt || null;
  const formattedDate = formatVerificationDate(lastVerifiedAt);
  const sharedMeta = getVerificationFreshness(lastVerifiedAt);
  const override = record?.freshnessOverride || null;
  const lifecycleState = record?.lifecycleState || DOCUMENT_LIFECYCLE.ACTIVE;

  const daysSince =
    lastVerifiedAt && isValidIsoDate(lastVerifiedAt) && Number.isFinite(refMs)
      ? Math.floor((refMs - Date.parse(`${lastVerifiedAt}T00:00:00Z`)) / 86400000)
      : null;

  let status = FRESHNESS_STATES.VERIFIED;
  let label;
  let reason = 'Verified within the 30-day freshness window.';

  if (override === FRESHNESS_STATES.CONFLICTING) {
    status = FRESHNESS_STATES.CONFLICTING;
    label = 'Conflicting sources';
    reason = 'Referenced official notices disagree or require confirmation from the responsible authority.';
  } else if (override === FRESHNESS_STATES.UNAVAILABLE) {
    status = FRESHNESS_STATES.UNAVAILABLE;
    label = 'Unavailable';
    reason = 'Official source does not publish this allocation snapshot here.';
  } else if (override === FRESHNESS_STATES.INCOMPLETE) {
    status = FRESHNESS_STATES.INCOMPLETE;
    label = 'Incomplete metadata';
    reason = 'Required publication date, local office timing, or allocation fields are missing.';
  } else if (override === FRESHNESS_STATES.STALE) {
    status = FRESHNESS_STATES.STALE;
    label = 'Stale (>180 days)';
    reason = 'Marked outdated pending fresh verification against the state portal.';
  } else if (daysSince === null) {
    status = FRESHNESS_STATES.UNAVAILABLE;
    label = 'Unverified / no date';
    reason = 'No dated verification timestamp is recorded.';
  } else if (daysSince > FRESHNESS_THRESHOLDS.AGING_DAYS) {
    status = FRESHNESS_STATES.STALE;
    label = `Stale (${daysSince}d ago)`;
    reason = `Last verified ${daysSince} days ago (exceeds 180-day threshold).`;
  } else if (daysSince > FRESHNESS_THRESHOLDS.CURRENT_DAYS || override === FRESHNESS_STATES.AGING) {
    status = FRESHNESS_STATES.AGING;
    label = `Aging (${daysSince}d ago)`;
    reason = `Last verified ${daysSince} days ago; re-check before travelling or escalating.`;
  } else {
    label = `Verified (${daysSince}d ago)`;
  }

  const isWarning = status !== FRESHNESS_STATES.VERIFIED || lifecycleState !== DOCUMENT_LIFECYCLE.ACTIVE;
  const sourceInspection = record?.url ? inspectOfficialSource({ name: record.title, url: record.url }) : null;

  return {
    status,
    label,
    reason,
    daysSince,
    formattedDate: formattedDate || 'Not dated',
    sharedServiceStatus: sharedMeta.status,
    isWarning,
    lifecycleState,
    isGovDomain: Boolean(sourceInspection?.isGovDomain),
  };
}

/**
 * Computes missing/incomplete fields honestly instead of estimating them.
 */
export function assessRecordCompleteness(record) {
  const missingFields = [];
  if (!record?.allocationMonth) missingFields.push('Allocation month');
  if (record?.allocatedQuintals === null || record?.allocatedQuintals === undefined) {
    missingFields.push('Allocated quantity');
  }
  if (record?.distributedQuintals === null || record?.distributedQuintals === undefined) {
    missingFields.push('Distributed quantity');
  }
  if (record?.reportedClosingQuintals === null || record?.reportedClosingQuintals === undefined) {
    missingFields.push('Closing balance');
  }
  if (!record?.publicationDate) missingFields.push('Publication date');
  if (!record?.lastVerifiedAt) missingFields.push('Last verified date');

  return {
    isComplete: missingFields.length === 0,
    missingFields,
    completenessLabel: missingFields.length === 0 ? 'Complete' : `Incomplete (${missingFields.length} unavailable)`,
  };
}

/**
 * Builds the searchable index combining allocation/exception records with
 * read-only snapshots from src/data/pdsShops.js (never duplicating shop data).
 */
export function buildUnifiedIndexRecords({
  allocationRecords = ALLOCATION_RECORDS,
  sharedShops = getSharedPdsShops(),
  documents = SOURCE_DOCUMENTS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const docMap = new Map(documents.map((d) => [d.documentId, d]));

  const mappedAllocations = allocationRecords.map((rec) => {
    const linkedDocs = (rec.sourceDocumentIds || []).map((id) => docMap.get(id)).filter(Boolean);
    const primaryDoc = linkedDocs[0] || null;
    const auth = getAuthorityByState(rec.stateCode);
    const freshness = evaluateRecordFreshness(rec, referenceDate);
    const completeness = assessRecordCompleteness(rec);
    const hasSuperseded = linkedDocs.some((d) => d.lifecycleState === DOCUMENT_LIFECYCLE.SUPERSEDED);
    const hasWithdrawn = linkedDocs.some((d) => d.lifecycleState === DOCUMENT_LIFECYCLE.WITHDRAWN);
    const lifecycleState = hasWithdrawn
      ? DOCUMENT_LIFECYCLE.WITHDRAWN
      : hasSuperseded && linkedDocs.every((d) => d.lifecycleState !== DOCUMENT_LIFECYCLE.ACTIVE)
        ? DOCUMENT_LIFECYCLE.SUPERSEDED
        : DOCUMENT_LIFECYCLE.ACTIVE;

    return {
      ...rec,
      stateName: auth?.stateName || rec.stateCode,
      authorityName: auth?.authorityName || 'Unknown Authority',
      primaryUrl: getSafeHttpsUrl(primaryDoc?.url || auth?.officialPortalUrl || ''),
      lifecycleState,
      linkedDocuments: linkedDocs,
      freshness,
      completeness,
    };
  });

  const mappedShops = sharedShops.map((shop) => {
    const stateCode = STATE_NAME_TO_CODE[String(shop.state || '').toLowerCase()] || 'XX';
    const auth = getAuthorityByState(stateCode);
    const rec = {
      recordId: `shop-${shop.id}`,
      authorityId: auth?.authorityId || `auth-${stateCode.toLowerCase()}`,
      stateCode,
      stateName: shop.state,
      authorityName: shop.managingAuthority || auth?.authorityName || 'State Food Authority',
      district: shop.district,
      municipalityOrBlock: shop.block || 'Unpublished',
      jurisdictionKey: `${stateCode}/${shop.district}/${shop.block || 'Unpublished'}`,
      fpsCode: shop.fpsId,
      title: `${shop.name} (${shop.locality || shop.district})`,
      commodity: 'combined_foodgrain',
      exceptionType: 'allocation_mismatch',
      allocationMonth: null,
      allocatedQuintals: null,
      distributedQuintals: null,
      reportedClosingQuintals: null,
      publicationDate: shop.auditMetadata?.effectiveDate || null,
      lastVerifiedAt: shop.auditMetadata?.lastVerified || null,
      freshnessOverride: stateCode === 'KA' ? FRESHNESS_STATES.CONFLICTING : null,
      recordOrigin: RECORD_ORIGINS.EXISTING_DIRECTORY_SNAPSHOT,
      sourceDocumentIds: [],
      primaryUrl: getSafeHttpsUrl(shop.auditMetadata?.sourceUrl || auth?.officialPortalUrl || ''),
      officeId: null,
      summary: `Shared directory snapshot from /pds-shops (${shop.dealerName}). Hours: ${shop.operatingHours?.regularHours || 'Unavailable'}. Live stock is not available.`,
      missingFieldsNote: 'Monthly quintal stock quantities are not stored in the shop directory snapshot.',
      lifecycleState: DOCUMENT_LIFECYCLE.ACTIVE,
      linkedDocuments: [],
    };
    return {
      ...rec,
      freshness: evaluateRecordFreshness(rec, referenceDate),
      completeness: assessRecordCompleteness(rec),
    };
  });

  return [...mappedAllocations, ...mappedShops];
}

/**
 * Enforces strict jurisdiction filtering without mixing different authorities.
 */
export function filterByJurisdiction(records = [], { stateCode = '', district = '', municipalityOrBlock = '' } = {}) {
  return records.filter((rec) => {
    if (stateCode && rec.stateCode !== stateCode) return false;
    if (district && rec.district !== district) return false;
    if (municipalityOrBlock && rec.municipalityOrBlock !== municipalityOrBlock) return false;
    return true;
  });
}

/**
 * Guards against mixing records belonging to distinct state/UT authorities.
 */
export function validateNoCrossJurisdictionMix(records = []) {
  const authorities = [...new Set(records.map((r) => r?.authorityId).filter(Boolean))];
  const states = [...new Set(records.map((r) => r?.stateCode).filter(Boolean))];
  const isMixed = authorities.length > 1 || states.length > 1;
  return {
    valid: !isMixed,
    authorities,
    states,
    message: isMixed
      ? `Cross-authority mixing blocked: records span multiple authorities (${states.join(', ')}). Filter to a single state authority before comparing or exporting an exception packet.`
      : 'Single authority scope confirmed.',
  };
}

/**
 * Full search, facet filtering, and sorting across indexed records.
 */
export function searchAndSortRecords(records = [], filters = {}) {
  const {
    stateCode = '',
    district = '',
    municipalityOrBlock = '',
    query = '',
    freshness = 'all',
    exceptionType = 'all',
    commodity = 'all',
    completeness = 'all',
    origin = 'all',
    includeArchived = true,
    sortBy = 'freshness_priority',
  } = filters;

  const trimmedQuery = sanitizeText(query, 120).toLowerCase();

  let list = filterByJurisdiction(records, { stateCode, district, municipalityOrBlock });

  if (!includeArchived) {
    list = list.filter((rec) => rec.lifecycleState === DOCUMENT_LIFECYCLE.ACTIVE);
  }
  if (freshness !== 'all') {
    list = list.filter((rec) => rec.freshness?.status === freshness);
  }
  if (exceptionType !== 'all') {
    list = list.filter((rec) => rec.exceptionType === exceptionType);
  }
  if (commodity !== 'all') {
    list = list.filter((rec) => rec.commodity === commodity);
  }
  if (completeness === 'complete') {
    list = list.filter((rec) => rec.completeness?.isComplete === true);
  } else if (completeness === 'incomplete') {
    list = list.filter((rec) => rec.completeness?.isComplete === false);
  }
  if (origin !== 'all') {
    list = list.filter((rec) => rec.recordOrigin === origin);
  }
  if (trimmedQuery) {
    list = list.filter((rec) => {
      const haystack = [
        rec.title,
        rec.fpsCode,
        rec.stateName,
        rec.district,
        rec.municipalityOrBlock,
        rec.authorityName,
        rec.commodity,
        rec.exceptionType,
        rec.summary,
        rec.recordId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmedQuery);
    });
  }

  const priorityRank = {
    [FRESHNESS_STATES.CONFLICTING]: 1,
    [FRESHNESS_STATES.UNAVAILABLE]: 2,
    [FRESHNESS_STATES.STALE]: 3,
    [FRESHNESS_STATES.INCOMPLETE]: 4,
    [FRESHNESS_STATES.AGING]: 5,
    [FRESHNESS_STATES.VERIFIED]: 6,
  };

  return [...list].sort((a, b) => {
    if (sortBy === 'freshness_priority') {
      return (priorityRank[a.freshness?.status] || 9) - (priorityRank[b.freshness?.status] || 9);
    }
    if (sortBy === 'verified_newest') {
      return String(b.lastVerifiedAt || '').localeCompare(String(a.lastVerifiedAt || ''));
    }
    if (sortBy === 'verified_oldest') {
      return String(a.lastVerifiedAt || '9999-99-99').localeCompare(String(b.lastVerifiedAt || '9999-99-99'));
    }
    if (sortBy === 'pub_newest') {
      return String(b.publicationDate || '').localeCompare(String(a.publicationDate || ''));
    }
    if (sortBy === 'title_asc') {
      return String(a.title || '').localeCompare(String(b.title || ''));
    }
    if (sortBy === 'state_asc') {
      return String(a.jurisdictionKey || '').localeCompare(String(b.jurisdictionKey || ''));
    }
    return 0;
  });
}

export function paginateItems(items = [], page = 1, pageSize = 4) {
  const safeSize = Math.max(1, Math.min(25, Number(pageSize) || 4));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const startIndex = (currentPage - 1) * safeSize;
  const endIndex = Math.min(totalItems, startIndex + safeSize);

  return {
    items: items.slice(startIndex, endIndex),
    currentPage,
    pageSize: safeSize,
    totalItems,
    totalPages,
    startDisplay: totalItems === 0 ? 0 : startIndex + 1,
    endDisplay: endIndex,
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}

/**
 * Side-by-side document version comparison with explicit cross-authority guard.
 */
export function compareDocumentVersions(docA, docB) {
  if (!docA || !docB) {
    return { valid: false, error: 'Select two notices to compare.', rows: [], crossAuthorityWarning: null };
  }
  const crossAuthorityWarning =
    docA.authorityId !== docB.authorityId
      ? `Warning: comparing documents from different authorities (${docA.stateCode} vs ${docB.stateCode}). Rules are NOT interchangeable across jurisdictions.`
      : null;

  const fields = [
    { key: 'version', label: 'Version' },
    { key: 'lifecycleState', label: 'Lifecycle State' },
    { key: 'publicationDate', label: 'Publication Date' },
    { key: 'effectiveDate', label: 'Effective Date' },
    { key: 'lastVerifiedAt', label: 'Last Verified' },
    { key: 'allocationPolicy', label: 'Allocation Policy' },
    { key: 'exceptionPolicy', label: 'Exception / Escalation Policy' },
    { key: 'contactOffice', label: 'Responsible Office' },
    { key: 'url', label: 'Official Source URL' },
    { key: 'withdrawnReason', label: 'Withdrawal Reason' },
  ];

  const rows = fields.map(({ key, label }) => {
    const valA = docA[key] || null;
    const valB = docB[key] || null;
    let diff = 'unchanged';
    if (!valA && !valB) diff = 'both_unavailable';
    else if (!valA && valB) diff = 'added';
    else if (valA && !valB) diff = 'removed';
    else if (String(valA) !== String(valB)) diff = 'changed';
    return { key, label, valA: valA || 'Unavailable', valB: valB || 'Unavailable', diff };
  });

  return {
    valid: true,
    error: null,
    crossAuthorityWarning,
    changedCount: rows.filter((r) => r.diff === 'changed' || r.diff === 'added' || r.diff === 'removed').length,
    rows,
  };
}

function parseOptionalNumber(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return Number.NaN;
  return n;
}

/**
 * Computes stock-board reconciliation WITHOUT coercing missing inputs to zero.
 */
export function evaluateStockReconciliation(draft = {}, toleranceKg = 2) {
  const opening = parseOptionalNumber(draft.openingStockKg);
  const received = parseOptionalNumber(draft.receivedStockKg);
  const distributed = parseOptionalNumber(draft.distributedStockKg);
  const displayedClosing = parseOptionalNumber(draft.displayedClosingStockKg);

  if ([opening, received, distributed, displayedClosing].some((n) => Number.isNaN(n))) {
    return {
      status: 'invalid',
      expectedClosingKg: null,
      varianceKg: null,
      message: 'Stock quantities must be non-negative numbers or left blank if unpublished.',
    };
  }

  if (opening === null || received === null || distributed === null) {
    return {
      status: 'indeterminate',
      expectedClosingKg: null,
      varianceKg: null,
      message: 'Incomplete stock board data — leave unpublished figures blank; balance is marked indeterminate rather than estimated.',
    };
  }

  const expectedClosingKg = Number((opening + received - distributed).toFixed(2));
  if (displayedClosing === null) {
    return {
      status: 'indeterminate',
      expectedClosingKg,
      varianceKg: null,
      message: `Expected closing balance is ${expectedClosingKg} kg, but displayed closing stock is unavailable for comparison.`,
    };
  }

  const varianceKg = Number((displayedClosing - expectedClosingKg).toFixed(2));
  if (expectedClosingKg < 0) {
    return {
      status: 'negative_balance_signal',
      expectedClosingKg,
      varianceKg,
      message: 'Distributed quantity exceeds opening + received stock. Recheck the displayed board date and entries.',
    };
  }
  if (Math.abs(varianceKg) > toleranceKg) {
    return {
      status: 'mismatch_signal',
      expectedClosingKg,
      varianceKg,
      message: `Unconfirmed arithmetic difference of ${varianceKg} kg between displayed (${displayedClosing} kg) and expected (${expectedClosingKg} kg) closing balance.`,
    };
  }
  return {
    status: 'balanced',
    expectedClosingKg,
    varianceKg,
    message: `Displayed closing balance matches opening + received - distributed within ±${toleranceKg} kg tolerance.`,
  };
}

export function getEscalationOfficesForState(stateCode) {
  const local = RESPONSIBLE_OFFICES.filter((o) => o.stateCode === stateCode);
  const central = RESPONSIBLE_OFFICES.filter((o) => o.stateCode === 'CENTRAL');
  return [...local, ...central];
}

/**
 * Validates the multi-step citizen exception preparation draft.
 */
export function validateExceptionDraft(
  draft = {},
  existingExceptions = [],
  documents = SOURCE_DOCUMENTS,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const errors = {};
  const warnings = [];

  if (!draft.stateCode) errors.stateCode = 'Select a state or UT authority.';
  if (!draft.district) errors.district = 'Select a district within the chosen state.';
  if (!draft.municipalityOrBlock) errors.municipalityOrBlock = 'Select a municipality, block, or circle.';

  const fpsCode = sanitizeMaskedCode(draft.maskedFpsCode || '');
  if (draft.maskedFpsCode && containsSensitiveIdentifier(draft.maskedFpsCode)) {
    errors.maskedFpsCode = 'Remove Aadhaar, phone, PAN, email, or full ration card numbers from the FPS code field.';
  } else if (!fpsCode) {
    errors.maskedFpsCode = 'Provide a masked FPS code or reference label (no personal IDs).';
  }

  if (!draft.allocationMonth || !isValidYearMonth(draft.allocationMonth, referenceDate.slice(0, 7))) {
    errors.allocationMonth = 'Select a valid allocation month (YYYY-MM) that is not in the future.';
  }

  if (draft.visitDate && (!isValidIsoDate(draft.visitDate) || draft.visitDate > referenceDate)) {
    errors.visitDate = 'Visit date must be a valid past or current YYYY-MM-DD date.';
  }

  const reconciliation = evaluateStockReconciliation(draft);
  if (reconciliation.status === 'invalid') {
    errors.stockNumbers = reconciliation.message;
  } else if (reconciliation.status === 'indeterminate') {
    warnings.push(reconciliation.message);
  } else if (reconciliation.status !== 'balanced') {
    warnings.push(reconciliation.message);
  }

  const auth = getAuthorityByState(draft.stateCode);
  if (auth?.uncertaintyNote) {
    warnings.push(`Jurisdiction note (${auth.stateName}): ${auth.uncertaintyNote}`);
  }

  const linkedDocs = (draft.linkedDocumentIds || [])
    .map((id) => documents.find((d) => d.documentId === id))
    .filter(Boolean);

  linkedDocs.forEach((doc) => {
    if (doc.lifecycleState === DOCUMENT_LIFECYCLE.WITHDRAWN) {
      warnings.push(`Withdrawn notice linked: "${doc.title}" — ${doc.withdrawnReason || 'Do not rely on it.'}`);
    } else if (doc.lifecycleState === DOCUMENT_LIFECYCLE.SUPERSEDED) {
      warnings.push(`Superseded notice linked: "${doc.title}". Compare with its replacement before acting.`);
    }
    const freshness = evaluateRecordFreshness(doc, referenceDate);
    if (freshness.isWarning) {
      warnings.push(`Source caution (${freshness.label}): ${doc.title}`);
    }
  });

  if (draft.printedSlipIssued === 'no') {
    warnings.push('No printed e-PoS slip noted — keep a written record of visit date and shop board values.');
  }

  const noteCheck = redactSensitiveText(draft.notes || '');
  if (noteCheck.redactions.length > 0) {
    warnings.push(`Privacy redaction will mask: ${noteCheck.redactions.join(', ')}.`);
  }

  // Duplicate check against existing saved local drafts
  const duplicateMatches = existingExceptions.filter(
    (rec) =>
      rec.stateCode === draft.stateCode &&
      rec.maskedFpsCode === fpsCode &&
      rec.allocationMonth === draft.allocationMonth &&
      rec.exceptionCategory === draft.exceptionCategory,
  );
  if (duplicateMatches.length > 0) {
    warnings.push(
      `Possible duplicate: ${duplicateMatches.length} saved local record(s) already match ${fpsCode} / ${draft.allocationMonth} / ${draft.exceptionCategory}.`,
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
    reconciliation,
    noteCheck,
    sanitizedFpsCode: fpsCode,
    duplicateCount: duplicateMatches.length,
    escalationOffices: draft.stateCode ? getEscalationOfficesForState(draft.stateCode) : [],
  };
}

export function canTransitionExceptionStatus(fromStatus, toStatus) {
  return Boolean(ALLOWED_EXCEPTION_TRANSITIONS[fromStatus]?.includes(toStatus));
}

export function createExceptionRecordFromDraft(draft, options = {}) {
  const {
    existingExceptions = [],
    documents = SOURCE_DOCUMENTS,
    referenceDate = DEFAULT_REFERENCE_DATE,
    nowIso = new Date().toISOString(),
  } = options;

  const validation = validateExceptionDraft(draft, existingExceptions, documents, referenceDate);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const auth = getAuthorityByState(draft.stateCode);
  const id = `exc-${draft.stateCode.toLowerCase()}-${Date.now().toString(36)}`;
  const linkedSource = documents.find((d) => (draft.linkedDocumentIds || []).includes(d.documentId)) || null;

  const record = {
    id,
    authorityId: auth?.authorityId || `auth-${draft.stateCode.toLowerCase()}`,
    stateCode: draft.stateCode,
    stateName: auth?.stateName || draft.stateCode,
    district: draft.district,
    municipalityOrBlock: draft.municipalityOrBlock,
    jurisdictionKey: `${draft.stateCode}/${draft.district}/${draft.municipalityOrBlock}`,
    maskedFpsCode: validation.sanitizedFpsCode,
    cardCategory: draft.cardCategory || 'UNKNOWN',
    allocationMonth: draft.allocationMonth,
    visitDate: draft.visitDate || null,
    commodity: draft.commodity || 'combined_foodgrain',
    exceptionCategory: draft.exceptionCategory,
    printedSlipIssued: draft.printedSlipIssued || 'unknown',
    stockSnapshot: {
      openingStockKg: parseOptionalNumber(draft.openingStockKg),
      receivedStockKg: parseOptionalNumber(draft.receivedStockKg),
      distributedStockKg: parseOptionalNumber(draft.distributedStockKg),
      displayedClosingStockKg: parseOptionalNumber(draft.displayedClosingStockKg),
    },
    reconciliation: validation.reconciliation,
    notes: validation.noteCheck.sanitized,
    redactionsApplied: validation.noteCheck.redactions,
    linkedDocumentIds: [...(draft.linkedDocumentIds || [])],
    recordOrigin: RECORD_ORIGINS.CITIZEN_LOCAL_DRAFT,
    status: EXCEPTION_STATUSES.LOCAL_VALIDATED,
    createdAt: nowIso,
    updatedAt: nowIso,
    events: [
      {
        eventId: `evt-${id}-1`,
        timestamp: nowIso,
        actorRole: 'citizen_local',
        action: 'created_local_draft',
        fromStatus: EXCEPTION_STATUSES.DRAFT,
        toStatus: EXCEPTION_STATUSES.LOCAL_VALIDATED,
        sourceId: linkedSource?.documentId || null,
        sourceTitle: linkedSource?.title || 'No official notice linked',
        note: 'Validated and saved locally only. Not transmitted to any government portal.',
      },
    ],
  };

  return { ok: true, record, validation };
}

export function transitionExceptionStatus(record, nextStatus, { note = '', source = null, nowIso = new Date().toISOString() } = {}) {
  if (!record || !canTransitionExceptionStatus(record.status, nextStatus)) {
    return {
      ok: false,
      error: `Invalid transition from "${record?.status}" to "${nextStatus}".`,
    };
  }
  const cleanNote = redactSensitiveText(note || `Local status updated to ${nextStatus}.`).sanitized;
  const event = {
    eventId: `evt-${record.id}-${(record.events?.length || 0) + 1}`,
    timestamp: nowIso,
    actorRole: 'citizen_local',
    action: 'status_transition',
    fromStatus: record.status,
    toStatus: nextStatus,
    sourceId: source?.documentId || null,
    sourceTitle: source?.title || 'Citizen self-record (unverified)',
    note: cleanNote,
  };
  return {
    ok: true,
    record: {
      ...record,
      status: nextStatus,
      updatedAt: nowIso,
      events: [...(record.events || []), event],
    },
  };
}

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  );
}

function jaccardSimilarity(textA, textB) {
  const a = tokenize(textA);
  const b = tokenize(textB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  a.forEach((tok) => {
    if (b.has(tok)) intersection += 1;
  });
  return intersection / (a.size + b.size - intersection);
}

/**
 * Detects possible duplicates in queued submissions and existing catalog records.
 */
export function detectSubmissionDuplicates(candidate, existingSubmissions = [], existingCatalogRecords = []) {
  const matches = [];
  const candidateUrl = getSafeHttpsUrl(candidate.officialUrl || '');
  const candidateCode = sanitizeMaskedCode(candidate.targetCode || '');
  const candidateText = `${candidate.title || ''} ${candidate.summary || ''}`;

  existingSubmissions.forEach((sub) => {
    const reasons = [];
    let score = 0;
    if (
      sub.stateCode === candidate.stateCode &&
      candidateCode &&
      sub.targetCode === candidateCode &&
      sub.category === candidate.category
    ) {
      reasons.push('exact_key_match');
      score = Math.max(score, 0.95);
    }
    if (candidateUrl && sub.officialUrl === candidateUrl && sub.stateCode === candidate.stateCode) {
      reasons.push('same_source_url');
      score = Math.max(score, 0.72);
    }
    const sim = jaccardSimilarity(candidateText, `${sub.title || ''} ${sub.summary || ''}`);
    if (sim >= 0.45 && sub.stateCode === candidate.stateCode) {
      reasons.push('high_text_similarity');
      score = Math.max(score, Number(sim.toFixed(2)));
    }
    if (reasons.length > 0) {
      matches.push({
        matchId: sub.submissionId,
        matchType: 'queued_submission',
        title: sub.title,
        score,
        reasons,
      });
    }
  });

  existingCatalogRecords.forEach((rec) => {
    const sim = jaccardSimilarity(candidateText, `${rec.title || ''} ${rec.summary || ''}`);
    if (
      rec.stateCode === candidate.stateCode &&
      ((candidateCode && rec.fpsCode === candidateCode) || sim >= 0.5)
    ) {
      matches.push({
        matchId: rec.recordId,
        matchType: 'catalog_record',
        title: rec.title,
        score: candidateCode && rec.fpsCode === candidateCode ? 0.85 : Number(sim.toFixed(2)),
        reasons: candidateCode && rec.fpsCode === candidateCode ? ['matches_catalog_fps_code'] : ['high_text_similarity'],
      });
    }
  });

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * Validates and creates a non-PII public notice / directory correction proposal.
 */
export function createPublicInfoSubmission(
  raw,
  existingSubmissions = [],
  existingCatalogRecords = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const errors = [];
  const stateCode = sanitizeText(raw?.stateCode || '', 8).toUpperCase();
  const district = sanitizeText(raw?.district || '', 80);
  const title = redactSensitiveText(raw?.title || '', 140);
  const summary = redactSensitiveText(raw?.summary || '', 400);
  const targetCode = sanitizeMaskedCode(raw?.targetCode || '');
  const officialUrl = getSafeHttpsUrl(raw?.officialUrl || '');
  const publicationDate = sanitizeText(raw?.publicationDate || '', 12);
  const category = sanitizeText(raw?.category || 'source_update', 40);

  if (!stateCode || !getAuthorityByState(stateCode)) errors.push('Choose a valid state/UT authority.');
  if (!district) errors.push('District is required.');
  if (!title.sanitized || title.sanitized.length < 8) errors.push('Provide a clear title (at least 8 characters).');
  if (!summary.sanitized || summary.sanitized.length < 15) errors.push('Provide a short plain-language summary (at least 15 characters).');
  if (!officialUrl) errors.push('Provide a valid https:// official government source URL.');
  if (raw?.targetCode && containsSensitiveIdentifier(raw.targetCode)) {
    errors.push('Do not include Aadhaar, PAN, phone, email, or full ration card numbers in targetCode.');
  }
  if (publicationDate && (!isValidIsoDate(publicationDate) || publicationDate > referenceDate)) {
    errors.push('Publication date must be a valid past or current YYYY-MM-DD date.');
  }

  if (errors.length > 0) return { ok: false, errors };

  const duplicateMatches = detectSubmissionDuplicates(
    { stateCode, targetCode, officialUrl, category, title: title.sanitized, summary: summary.sanitized },
    existingSubmissions,
    existingCatalogRecords,
  );

  const nowIso = new Date().toISOString();
  const submissionId = `sub-${stateCode.toLowerCase()}-${Date.now().toString(36)}`;
  const auth = getAuthorityByState(stateCode);

  const submission = {
    submissionId,
    authorityId: auth.authorityId,
    stateCode,
    stateName: auth.stateName,
    district,
    category,
    targetCode: targetCode || 'UNSPECIFIED',
    title: title.sanitized,
    summary: summary.sanitized,
    officialUrl,
    publicationDate: publicationDate || null,
    redactionsApplied: [...new Set([...title.redactions, ...summary.redactions])],
    duplicateMatches,
    hasLikelyDuplicate: duplicateMatches.some((m) => m.score >= 0.85),
    status: ADMIN_SUBMISSION_STATUSES.PENDING_REVIEW,
    submittedAt: nowIso,
    recordOrigin: RECORD_ORIGINS.PUBLIC_INFO_SUBMISSION,
    reviewHistory: [
      {
        eventId: `rev-${submissionId}-0`,
        timestamp: nowIso,
        actorRole: 'citizen',
        decision: ADMIN_SUBMISSION_STATUSES.PENDING_REVIEW,
        note:
          duplicateMatches.length > 0
            ? `Queued with ${duplicateMatches.length} duplicate candidate flag(s).`
            : 'Queued for authorised admin review.',
      },
    ],
  };

  return { ok: true, submission };
}

/**
 * Role-aware administrative review action.
 * Always reads role via accessControl.roleOf(actor) — NEVER trusts a caller-passed role string.
 */
export function reviewPublicInfoSubmission(
  submission,
  decision,
  { note = '', actor = getCurrentActor(), nowIso = new Date().toISOString() } = {},
) {
  if (!actor || typeof actor !== 'object') {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Sign in as an authorised administrator to review submissions.',
    };
  }
  const verifiedRole = roleOf(actor);
  if (verifiedRole !== 'admin') {
    return {
      ok: false,
      status: 403,
      error: 'Role "citizen" is not allowed to approve, reject, or flag public information submissions.',
    };
  }
  if (!ALLOWED_ADMIN_DECISIONS.includes(decision)) {
    return { ok: false, status: 400, error: `Unsupported review decision: ${decision}` };
  }
  if (!submission) {
    return { ok: false, status: 404, error: 'Submission not found.' };
  }

  const cleanNote = redactSensitiveText(note || `Reviewed decision: ${decision}`).sanitized;
  const auditEvent = {
    eventId: `aud-${submission.submissionId}-${Date.now().toString(36)}`,
    submissionId: submission.submissionId,
    timestamp: nowIso,
    actorId: sanitizeText(actor.id || 'admin', 64),
    actorRole: verifiedRole,
    action: 'admin_public_info_review',
    decision,
    fromStatus: submission.status,
    toStatus: decision,
    sourceUrl: submission.officialUrl,
    note: cleanNote,
  };

  return {
    ok: true,
    auditEvent,
    submission: {
      ...submission,
      status: decision,
      reviewedAt: nowIso,
      reviewedBy: auditEvent.actorId,
      reviewHistory: [
        ...(submission.reviewHistory || []),
        {
          eventId: auditEvent.eventId,
          timestamp: nowIso,
          actorRole: verifiedRole,
          decision,
          note: cleanNote,
        },
      ],
    },
  };
}

/**
 * Aggregates visual summary counts for indexed records (NOT live stock levels).
 */
export function computeSummaryMetrics(records = [], documents = SOURCE_DOCUMENTS) {
  const byFreshness = {
    [FRESHNESS_STATES.VERIFIED]: 0,
    [FRESHNESS_STATES.AGING]: 0,
    [FRESHNESS_STATES.STALE]: 0,
    [FRESHNESS_STATES.INCOMPLETE]: 0,
    [FRESHNESS_STATES.CONFLICTING]: 0,
    [FRESHNESS_STATES.UNAVAILABLE]: 0,
  };
  const byStateMap = new Map();
  let incompleteCount = 0;

  records.forEach((rec) => {
    const f = rec.freshness?.status || FRESHNESS_STATES.UNAVAILABLE;
    byFreshness[f] = (byFreshness[f] || 0) + 1;
    if (!rec.completeness?.isComplete) incompleteCount += 1;
    const key = rec.stateName || rec.stateCode || 'Unknown';
    byStateMap.set(key, (byStateMap.get(key) || 0) + 1);
  });

  const byLifecycle = {
    [DOCUMENT_LIFECYCLE.ACTIVE]: 0,
    [DOCUMENT_LIFECYCLE.SUPERSEDED]: 0,
    [DOCUMENT_LIFECYCLE.WITHDRAWN]: 0,
  };
  documents.forEach((doc) => {
    const state = doc.lifecycleState || DOCUMENT_LIFECYCLE.ACTIVE;
    byLifecycle[state] = (byLifecycle[state] || 0) + 1;
  });

  return {
    totalRecords: records.length,
    incompleteCount,
    warningCount:
      byFreshness.conflicting +
      byFreshness.unavailable +
      byFreshness.stale +
      byFreshness.incomplete,
    byFreshness: Object.entries(byFreshness).map(([key, count]) => ({ key, count })),
    byState: [...byStateMap.entries()]
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count),
    byLifecycle: Object.entries(byLifecycle).map(([key, count]) => ({ key, count })),
  };
}

export function exportExceptionsAsJson(exceptions = []) {
  return JSON.stringify(
    {
      schemaVersion: MODULE_SCHEMA_VERSION,
      disclaimer:
        'Local citizen preparation records only. NOT an official government filing, live stock balance, or eligibility ruling.',
      exportedAt: new Date().toISOString(),
      records: exceptions,
    },
    null,
    2,
  );
}

export function exportExceptionsAsCsv(exceptions = []) {
  const headers = [
    'Record ID',
    'State',
    'District',
    'Municipality/Block',
    'FPS Code',
    'Allocation Month',
    'Category',
    'Local Status',
    'Reconciliation',
    'Notes (Redacted)',
    'Updated At',
  ];
  const rows = exceptions.map((r) => [
    r.id,
    r.stateName,
    r.district,
    r.municipalityOrBlock,
    r.maskedFpsCode,
    r.allocationMonth,
    r.exceptionCategory,
    r.status,
    r.reconciliation?.status || 'indeterminate',
    r.notes,
    r.updatedAt,
  ]);
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
}

export function exportExceptionsAsText(exceptions = []) {
  const lines = [
    'CIVIC HELP SETU — STATE PDS ALLOCATION & FPS EXCEPTION SUMMARY (LOCAL ONLY)',
    'Notice: Not a government portal, live stock feed, or official complaint receipt.',
    `Records included: ${exceptions.length}`,
    '',
  ];
  exceptions.forEach((r, idx) => {
    lines.push(`--- Record ${idx + 1}: ${r.id} ---`);
    lines.push(`Jurisdiction: ${r.stateName} / ${r.district} / ${r.municipalityOrBlock}`);
    lines.push(`FPS Code: ${r.maskedFpsCode} | Month: ${r.allocationMonth} | Category: ${r.exceptionCategory}`);
    lines.push(`Local Status (not government status): ${r.status}`);
    lines.push(`Stock Reconciliation: ${r.reconciliation?.status || 'indeterminate'} — ${r.reconciliation?.message || ''}`);
    lines.push(`Notes: ${r.notes || '(none)'}`);
    lines.push(`Events (${(r.events || []).length}):`);
    (r.events || []).forEach((e) => {
      lines.push(`  - [${e.timestamp}] ${e.action}: ${e.fromStatus || '-'} -> ${e.toStatus} (${e.sourceTitle})`);
    });
    lines.push('');
  });
  return lines.join('\n');
}
