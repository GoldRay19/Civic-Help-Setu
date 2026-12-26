import {
  CATEGORY_BY_ID,
  CERTIFICATE_TYPE_LABELS,
  CERTIFICATE_TYPES,
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_RULES,
  PHYSICAL_COMPLETION_STATUS,
  PHYSICAL_STATUS_LABELS,
  PUBLICATION_STATUS,
  QUERY_MISSING_RECORD_OPTIONS,
  SOURCE_AVAILABILITY,
  STALE_AFTER_DAYS,
  WORK_CATEGORIES,
} from './constants.js';
import { GRANT_DATASET_METADATA, INITIAL_GRANT_WORKS } from './dataset.js';
import {
  escapeCsvCell,
  isSafeHttpsUrl,
  redactSensitiveText,
  sanitizeOfficialUrl,
} from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Strictly parses a YYYY-MM-DD calendar date in UTC, rejecting impossible dates
 * such as 2026-02-29 or 2026-04-31.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Computes signed whole days between an earlier date and a reference date.
 * Positive values mean `targetDate` is in the past relative to `referenceDate`.
 */
export function daysBetweenIsoDates(targetDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  const target = parseIsoDate(targetDate);
  const reference = parseIsoDate(referenceDate);
  if (!target || !reference) {
    return null;
  }
  return Math.round((reference.getTime() - target.getTime()) / MS_PER_DAY);
}

/**
 * Returns Indian Financial Year (April 1 to March 31) for a valid ISO date string.
 * Supports optional jurisdiction-specific start month.
 */
export function getFinancialYearForDate(dateString, startMonth = 4) {
  const parsed = parseIsoDate(dateString);
  if (!parsed) {
    return null;
  }
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth() + 1;
  const fyStart = month >= startMonth ? year : year - 1;
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0');
  return `${fyStart}-${fyEndShort}`;
}

/**
 * Validates and parses a financial year label like "2024-25".
 */
export function parseFinancialYear(fy) {
  if (typeof fy !== 'string') {
    return null;
  }
  const match = FY_RE.exec(fy.trim());
  if (!match) {
    return null;
  }
  const startYear = Number(match[1]);
  const endShort = Number(match[2]);
  const expectedEndShort = (startYear + 1) % 100;
  if (endShort !== expectedEndShort) {
    return null;
  }
  return { startYear, endYear: startYear + 1, label: fy.trim() };
}

/**
 * Normalizes a school code (e.g. UDISE+) for resilient exact/partial matching.
 */
export function normalizeSchoolCode(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).replace(/[\s\-_/]+/g, '').toUpperCase();
}

/**
 * Normalizes free-text tokens for case- and punctuation-insensitive matching.
 */
export function normalizeSearchText(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Safely parses an official published rupee amount. Returns null when unpublished.
 */
export function parsePublishedAmount(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[₹,\s]/g, '');
    if (!cleaned) {
      return null;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
}

/**
 * Formats an amount in INR. Explicitly never turns null/unpublished into ₹0.
 */
export function formatInrAmount(amount, { compact = false } = {}) {
  const numeric = parsePublishedAmount(amount);
  if (numeric === null) {
    return 'Not officially published';
  }
  if (compact) {
    if (numeric >= 10_000_000) {
      return `₹${(numeric / 10_000_000).toFixed(2)} Cr`;
    }
    if (numeric >= 100_000) {
      return `₹${(numeric / 100_000).toFixed(2)} L`;
    }
    if (numeric >= 1_000) {
      return `₹${(numeric / 1_000).toFixed(1)}K`;
    }
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(numeric);
}

/**
 * Parses and validates an external or imported grant work record into canonical shape.
 */
export function parseGrantRecord(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { record: null, errors: ['Grant record must be an object.'] };
  }
  if (!raw.id || typeof raw.id !== 'string') {
    errors.push('Missing string id.');
  }
  if (!raw.schoolCode || normalizeSchoolCode(raw.schoolCode).length < 4) {
    errors.push('Missing or invalid schoolCode.');
  }
  if (!raw.schoolName || typeof raw.schoolName !== 'string') {
    errors.push('Missing schoolName.');
  }
  if (!CATEGORY_BY_ID[raw.category]) {
    errors.push(`Unsupported category "${raw.category}".`);
  }
  if (!parseFinancialYear(raw.financialYear)) {
    errors.push(`Invalid financialYear "${raw.financialYear}". Expected YYYY-YY.`);
  }
  const stateCode = raw.jurisdiction?.stateCode;
  if (!stateCode || !JURISDICTION_RULES[stateCode]) {
    errors.push(`Missing or unsupported jurisdiction stateCode "${stateCode}".`);
  }
  const lastVerified = raw.sourceMetadata?.lastVerifiedDate;
  if (lastVerified && !parseIsoDate(lastVerified)) {
    errors.push(`Invalid lastVerifiedDate "${lastVerified}".`);
  }
  const officialUrl = raw.sourceMetadata?.officialSourceUrl;
  if (officialUrl && !isSafeHttpsUrl(officialUrl)) {
    errors.push(`officialSourceUrl must use HTTPS: "${officialUrl}".`);
  }

  if (errors.length > 0) {
    return { record: null, errors };
  }

  const normalized = {
    ...raw,
    schoolCode: String(raw.schoolCode).trim(),
    alternateNames: Array.isArray(raw.alternateNames)
      ? raw.alternateNames.filter((n) => typeof n === 'string' && n.trim().length > 0)
      : [],
    fundingSources: Array.isArray(raw.fundingSources) ? raw.fundingSources : [],
    reportingPeriods: Array.isArray(raw.reportingPeriods) ? raw.reportingPeriods : [],
    documents: Array.isArray(raw.documents) ? raw.documents : [],
    sourceMetadata: {
      ...raw.sourceMetadata,
      officialSourceUrl: sanitizeOfficialUrl(raw.sourceMetadata?.officialSourceUrl),
    },
    sanction: {
      publicationStatus: raw.sanction?.publicationStatus || PUBLICATION_STATUS.NOT_PUBLISHED,
      orderNumber: raw.sanction?.orderNumber || null,
      orderDate: raw.sanction?.orderDate || null,
      effectiveDate: raw.sanction?.effectiveDate || null,
      sourceUrl: sanitizeOfficialUrl(raw.sanction?.sourceUrl),
      originalAmount: parsePublishedAmount(raw.sanction?.originalAmount),
      currentAmount: parsePublishedAmount(raw.sanction?.currentAmount),
      isRevised: Boolean(raw.sanction?.isRevised),
      revisions: Array.isArray(raw.sanction?.revisions) ? raw.sanction.revisions : [],
    },
    releases: {
      publicationStatus: raw.releases?.publicationStatus || PUBLICATION_STATUS.NOT_PUBLISHED,
      totalReleased: parsePublishedAmount(raw.releases?.totalReleased),
      stages: Array.isArray(raw.releases?.stages) ? raw.releases.stages : [],
    },
    expenditure: {
      publicationStatus: raw.expenditure?.publicationStatus || PUBLICATION_STATUS.NOT_PUBLISHED,
      reportedAmount: parsePublishedAmount(raw.expenditure?.reportedAmount),
      reportedDate: raw.expenditure?.reportedDate || null,
      sourceRef: raw.expenditure?.sourceRef || null,
      revisions: Array.isArray(raw.expenditure?.revisions) ? raw.expenditure.revisions : [],
    },
  };

  return { record: normalized, errors: [] };
}

/**
 * Evaluates freshness for a grant record relative to `referenceDate`.
 * Boundary rule: exactly `staleAfterDays` (e.g. 90) is NOT stale; >90 is stale.
 */
export function assessFreshness(
  record,
  { referenceDate = DEFAULT_REFERENCE_DATE, staleAfterDays = STALE_AFTER_DAYS } = {}
) {
  const lastVerifiedDate = record?.sourceMetadata?.lastVerifiedDate || null;
  const ageDays = daysBetweenIsoDates(lastVerifiedDate, referenceDate);

  if (!lastVerifiedDate || ageDays === null) {
    return {
      status: 'unverified',
      label: 'Verification date missing or invalid',
      ageDays: null,
      isStale: true,
      isFutureDate: false,
    };
  }
  if (ageDays < 0) {
    return {
      status: 'future_date',
      label: `Verification date is ${Math.abs(ageDays)} day(s) in the future`,
      ageDays,
      isStale: false,
      isFutureDate: true,
    };
  }
  if (ageDays > staleAfterDays) {
    return {
      status: 'stale',
      label: `Stale (${ageDays} days since last verified; threshold ${staleAfterDays} days)`,
      ageDays,
      isStale: true,
      isFutureDate: false,
    };
  }
  return {
    status: 'current',
    label: `Verified ${ageDays} day(s) ago`,
    ageDays,
    isStale: false,
    isFutureDate: false,
  };
}

/**
 * Computes revision summary for a work item's sanction order and reported expenditure.
 */
export function getRevisionSummary(record) {
  const sanctionRevs = Array.isArray(record?.sanction?.revisions) ? record.sanction.revisions : [];
  const expRevs = Array.isArray(record?.expenditure?.revisions) ? record.expenditure.revisions : [];
  const originalSanction = parsePublishedAmount(record?.sanction?.originalAmount);
  const currentSanction = parsePublishedAmount(record?.sanction?.currentAmount);
  const sanctionDelta =
    originalSanction !== null && currentSanction !== null
      ? currentSanction - originalSanction
      : null;

  const hasSupersededExpenditure = expRevs.some(
    (rev) => rev.status === 'superseded' || rev.status === 'amended'
  );
  const sortedExpRevs = [...expRevs].sort((a, b) => (b.version || 0) - (a.version || 0));

  return {
    hasRevisedSanction: Boolean(record?.sanction?.isRevised) || sanctionRevs.length > 0,
    sanctionRevisionCount: sanctionRevs.length,
    sanctionDelta,
    expenditureRevisionCount: expRevs.length,
    hasCorrectedExpenditure: hasSupersededExpenditure,
    latestExpenditureRevision: sortedExpRevs[0] || null,
    expenditureHistory: sortedExpRevs,
  };
}

/**
 * Detects duplicate sanction order numbers across the dataset.
 */
export function findDuplicateSanctionOrders(records = []) {
  const map = new Map();
  for (const record of records) {
    const orderNum = record?.sanction?.orderNumber;
    if (!orderNum) continue;
    const key = normalizeSearchText(orderNum);
    if (!map.has(key)) {
      map.set(key, []);
    }
    map.get(key).push(record.id);
  }
  const duplicates = new Set();
  for (const [key, ids] of map.entries()) {
    if (ids.length > 1) {
      duplicates.add(key);
    }
  }
  return duplicates;
}

/**
 * Produces deterministic, non-accusatory human-verification flags for a single work item.
 */
export function validateGrantRecord(
  record,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    staleAfterDays = STALE_AFTER_DAYS,
    duplicateOrders = new Set(),
  } = {}
) {
  const flags = [];
  const addFlag = (code, severity, title, detail) => {
    flags.push({
      id: `${record.id}:${code}`,
      workId: record.id,
      schoolName: record.schoolName,
      code,
      severity, // 'high' | 'warning' | 'info'
      title,
      detail,
      label: 'Flagged for human verification',
    });
  };

  // Source availability & URL validity
  if (record.sourceMetadata?.availability === SOURCE_AVAILABILITY.UNAVAILABLE) {
    addFlag(
      'unavailable_source',
      'high',
      'Official source temporarily unavailable',
      record.sourceMetadata?.availabilityNote ||
        'The upstream source portal could not be retrieved; cached summary shown for review.'
    );
  }
  if (!isSafeHttpsUrl(record.sourceMetadata?.officialSourceUrl)) {
    addFlag(
      'invalid_source_url',
      'high',
      'Missing or non-HTTPS official source link',
      'Every substantive claim requires a valid HTTPS official portal URL.'
    );
  }

  // Freshness / date boundaries
  const freshness = assessFreshness(record, { referenceDate, staleAfterDays });
  if (freshness.status === 'stale') {
    addFlag(
      'stale_verification',
      'warning',
      'Verification date is stale',
      freshness.label
    );
  } else if (freshness.status === 'future_date') {
    addFlag(
      'future_document_date',
      'high',
      'Future verification date detected',
      freshness.label
    );
  } else if (freshness.status === 'unverified') {
    addFlag(
      'missing_verification_date',
      'warning',
      'Last-verified date missing or invalid',
      'Add a valid YYYY-MM-DD last-verified date before treating this record as current.'
    );
  }

  // Sanction & duplicate checks
  if (!record.sanction?.orderNumber) {
    addFlag(
      'missing_sanction_order',
      'high',
      'Missing sanction order reference',
      'No official sanction order number is linked to this work item.'
    );
  } else if (duplicateOrders.has(normalizeSearchText(record.sanction.orderNumber))) {
    addFlag(
      'duplicate_sanction_order',
      'warning',
      'Duplicate sanction order reference',
      `Order "${record.sanction.orderNumber}" appears on more than one work item; verify whether this is a multi-component sanction or duplicate entry.`
    );
  }

  const sanctionAmount =
    record.sanction?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
      ? parsePublishedAmount(record.sanction?.currentAmount)
      : null;

  if (record.sanction?.publicationStatus !== PUBLICATION_STATUS.PUBLISHED || sanctionAmount === null) {
    addFlag(
      'unpublished_financials',
      'info',
      'Sanctioned amount not officially published',
      'Amounts and release stages remain hidden rather than inferred until officially disclosed.'
    );
  }

  // Procurement linkage
  if (!record.procurement?.linked || !record.procurement?.noticeNumber) {
    addFlag(
      'missing_procurement_notice',
      'warning',
      'Procurement notice not linked',
      'No tender or procurement notice reference is linked in the disclosed record.'
    );
  }

  // Release stage reconciliation
  const totalReleased =
    record.releases?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
      ? parsePublishedAmount(record.releases?.totalReleased)
      : null;
  const stages = Array.isArray(record.releases?.stages) ? record.releases.stages : [];
  if (totalReleased !== null && stages.length > 0) {
    const stageSum = stages.reduce((acc, s) => acc + (parsePublishedAmount(s.amount) || 0), 0);
    if (Math.abs(stageSum - totalReleased) > 1) {
      addFlag(
        'tranche_total_mismatch',
        'high',
        'Release tranche sum does not match published total',
        `Published release stages add up to ${formatInrAmount(stageSum)} but the disclosed total released is ${formatInrAmount(totalReleased)}.`
      );
    }
  }
  if (sanctionAmount !== null && totalReleased !== null && totalReleased > sanctionAmount) {
    addFlag(
      'released_exceeds_sanction',
      'high',
      'Released amount exceeds current sanction',
      `Total released (${formatInrAmount(totalReleased)}) is higher than the current sanctioned amount (${formatInrAmount(sanctionAmount)}). Check whether a revised sanction order is missing.`
    );
  }

  // Expenditure vs released reconciliation
  const reportedExpenditure =
    record.expenditure?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
      ? parsePublishedAmount(record.expenditure?.reportedAmount)
      : null;
  if (totalReleased !== null && reportedExpenditure !== null && reportedExpenditure > totalReleased) {
    addFlag(
      'expenditure_exceeds_released',
      'high',
      'Reported expenditure exceeds released funds',
      `Reported expenditure (${formatInrAmount(reportedExpenditure)}) exceeds total released funds (${formatInrAmount(totalReleased)}). Check for pending tranche updates or booking corrections.`
    );
  }

  // Split funding reconciliation
  const fundingSources = Array.isArray(record.fundingSources) ? record.fundingSources : [];
  if (fundingSources.length > 0 && sanctionAmount !== null) {
    const fundingSum = fundingSources.reduce(
      (acc, src) => acc + (parsePublishedAmount(src.amount) || 0),
      0
    );
    if (Math.abs(fundingSum - sanctionAmount) > 1) {
      addFlag(
        'split_funding_mismatch',
        'warning',
        'Split funding shares do not reconcile to sanction total',
        `Disclosed funding sources sum to ${formatInrAmount(fundingSum)} versus sanctioned amount ${formatInrAmount(sanctionAmount)} (difference: ${formatInrAmount(Math.abs(sanctionAmount - fundingSum))}).`
      );
    }
  }

  // Multi-year missing periods (explicit missing status OR gaps between start and end FY)
  const periods = Array.isArray(record.reportingPeriods) ? record.reportingPeriods : [];
  const explicitlyMissing = periods.filter((p) => p.status === 'missing').map((p) => p.fy);
  const parsedYears = periods
    .map((p) => parseFinancialYear(p.fy))
    .filter(Boolean)
    .sort((a, b) => a.startYear - b.startYear);
  const gapYears = [];
  if (parsedYears.length >= 2) {
    for (let i = 0; i < parsedYears.length - 1; i += 1) {
      let y = parsedYears[i].startYear + 1;
      while (y < parsedYears[i + 1].startYear) {
        gapYears.push(`${y}-${String((y + 1) % 100).padStart(2, '0')}`);
        y += 1;
      }
    }
  }
  const allMissingPeriods = [...new Set([...explicitlyMissing, ...gapYears])];
  if (allMissingPeriods.length > 0) {
    addFlag(
      'missing_reporting_period',
      'warning',
      'Missing financial-year reporting period',
      `Multi-year work is missing disclosed progress data for FY ${allMissingPeriods.join(', ')}.`
    );
  }

  // Separate financial expenditure vs verified physical completion
  const percentVerified =
    typeof record.physicalVerification?.percentVerified === 'number'
      ? record.physicalVerification.percentVerified
      : null;
  const docs = Array.isArray(record.documents) ? record.documents : [];
  const hasAnyCc = docs.some(
    (d) =>
      d.type === CERTIFICATE_TYPES.FINAL_CC ||
      d.type === CERTIFICATE_TYPES.PROVISIONAL_CC
  );
  const hasFinalCc = docs.some((d) => d.type === CERTIFICATE_TYPES.FINAL_CC);

  const denominator = sanctionAmount || totalReleased;
  if (reportedExpenditure !== null && denominator && denominator > 0) {
    const spendRatio = reportedExpenditure / denominator;
    if (
      spendRatio >= 0.75 &&
      (percentVerified === null || percentVerified < 75 || (!hasAnyCc && record.physicalVerification?.status !== PHYSICAL_COMPLETION_STATUS.VERIFIED_COMPLETE))
    ) {
      addFlag(
        'spend_completion_gap',
        'high',
        'High reported expenditure without matching verified completion',
        `Reported expenditure is ${Math.round(spendRatio * 100)}% of the published base (${formatInrAmount(denominator)}), while independently verified physical completion is ${percentVerified === null ? 'not disclosed' : `${percentVerified}%`} and ${hasFinalCc ? 'final CC exists' : 'no final completion certificate is linked'}.`
      );
    }
  }

  if (reportedExpenditure !== null && !hasAnyCc && docs.length === 0) {
    addFlag(
      'missing_completion_certificate',
      'warning',
      'No inspection record or completion certificate linked',
      'Expenditure is reported, but neither a dated inspection record nor a completion certificate is attached.'
    );
  }

  // Document date checks
  for (const doc of docs) {
    const docAge = daysBetweenIsoDates(doc.documentDate, referenceDate);
    if (docAge === null) {
      addFlag(
        `invalid_doc_date_${doc.id}`,
        'warning',
        `Invalid document date on ${doc.referenceNumber || doc.title}`,
        `Document date "${doc.documentDate || ''}" could not be parsed as YYYY-MM-DD.`
      );
    } else if (docAge < 0) {
      addFlag(
        `future_doc_date_${doc.id}`,
        'high',
        `Future document date on ${doc.referenceNumber || doc.title}`,
        `Document date ${doc.documentDate} is after reference date ${referenceDate}.`
      );
    }
  }

  return flags;
}

/**
 * Enriches every record with freshness, revision summary, and validation flags.
 */
export function indexGrantWorks(
  records = INITIAL_GRANT_WORKS,
  { referenceDate = DEFAULT_REFERENCE_DATE, staleAfterDays = STALE_AFTER_DAYS } = {}
) {
  const duplicateOrders = findDuplicateSanctionOrders(records);
  return records.map((record) => {
    const freshness = assessFreshness(record, { referenceDate, staleAfterDays });
    const revisions = getRevisionSummary(record);
    const flags = validateGrantRecord(record, {
      referenceDate,
      staleAfterDays,
      duplicateOrders,
    });
    return {
      ...record,
      _freshness: freshness,
      _revisions: revisions,
      _flags: flags,
      _hasHighFlag: flags.some((f) => f.severity === 'high'),
    };
  });
}

/**
 * Matches a single record against a free-text query with explicit match reason metadata.
 * Supports school code (normalized), school name, alternate names, district, scheme, orders.
 */
export function matchGrantQuery(record, rawQuery) {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) {
    return { matched: true, reasons: [] };
  }
  const qNorm = normalizeSearchText(trimmed);
  const qCode = normalizeSchoolCode(trimmed);
  const reasons = [];

  if (qCode.length >= 3 && normalizeSchoolCode(record.schoolCode).includes(qCode)) {
    reasons.push({
      field: 'school_code',
      label: `Matched school code (${record.schoolCode})`,
    });
  }
  if (qNorm && normalizeSearchText(record.schoolName).includes(qNorm)) {
    reasons.push({
      field: 'school_name',
      label: 'Matched school name',
    });
  }
  const matchedAlt = (record.alternateNames || []).find((alt) =>
    normalizeSearchText(alt).includes(qNorm)
  );
  if (qNorm && matchedAlt) {
    reasons.push({
      field: 'alternate_name',
      label: `Matched alternate name "${matchedAlt}"`,
    });
  }
  if (qNorm && normalizeSearchText(record.id).includes(qNorm)) {
    reasons.push({ field: 'work_id', label: `Matched work ID (${record.id})` });
  }
  if (qNorm && normalizeSearchText(record.workTitle).includes(qNorm)) {
    reasons.push({ field: 'work_title', label: 'Matched work title' });
  }
  if (
    qNorm &&
    (normalizeSearchText(record.jurisdiction?.district).includes(qNorm) ||
      normalizeSearchText(record.jurisdiction?.block).includes(qNorm) ||
      normalizeSearchText(record.jurisdiction?.stateName).includes(qNorm))
  ) {
    reasons.push({ field: 'jurisdiction', label: 'Matched district/jurisdiction' });
  }
  if (qNorm && normalizeSearchText(record.scheme).includes(qNorm)) {
    reasons.push({ field: 'scheme', label: `Matched scheme (${record.scheme})` });
  }
  if (
    qCode.length >= 3 &&
    record.sanction?.orderNumber &&
    normalizeSchoolCode(record.sanction.orderNumber).includes(qCode)
  ) {
    reasons.push({ field: 'sanction_order', label: 'Matched sanction order' });
  }
  if (
    qCode.length >= 3 &&
    record.procurement?.noticeNumber &&
    normalizeSchoolCode(record.procurement.noticeNumber).includes(qCode)
  ) {
    reasons.push({ field: 'procurement_notice', label: 'Matched procurement notice' });
  }

  return { matched: reasons.length > 0, reasons };
}

/**
 * Applies multi-facet filtering (search, state, district, scheme, FY, category, status, flags).
 */
export function filterGrantWorks(indexedRecords, filters = {}) {
  const {
    query = '',
    stateCode = 'all',
    district = 'all',
    scheme = 'all',
    financialYear = 'all',
    category = 'all',
    specialFilter = 'all',
  } = filters;

  const results = [];
  for (const record of indexedRecords) {
    if (stateCode !== 'all' && record.jurisdiction?.stateCode !== stateCode) continue;
    if (district !== 'all' && record.jurisdiction?.district !== district) continue;
    if (scheme !== 'all' && record.scheme !== scheme) continue;
    if (category !== 'all' && record.category !== category) continue;

    if (financialYear !== 'all') {
      const periodMatch = (record.reportingPeriods || []).some((p) => p.fy === financialYear);
      if (record.financialYear !== financialYear && !periodMatch) continue;
    }

    if (specialFilter === 'flagged' && (record._flags || []).length === 0) continue;
    if (specialFilter === 'multi_year' && !record.isMultiYear) continue;
    if (specialFilter === 'revised_sanction' && !record._revisions?.hasRevisedSanction) continue;
    if (
      specialFilter === 'split_funding' &&
      (record.fundingSources || []).length < 2
    ) {
      continue;
    }
    if (
      specialFilter === 'expenditure_revised' &&
      !record._revisions?.hasCorrectedExpenditure
    ) {
      continue;
    }
    if (
      specialFilter === 'unpublished' &&
      record.sanction?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
    ) {
      continue;
    }
    if (specialFilter === 'stale_or_unavailable') {
      const isStale = record._freshness?.isStale;
      const isUnavailable =
        record.sourceMetadata?.availability === SOURCE_AVAILABILITY.UNAVAILABLE;
      if (!isStale && !isUnavailable) continue;
    }

    const match = matchGrantQuery(record, query);
    if (!match.matched) continue;

    results.push({ ...record, _matchReasons: match.reasons });
  }

  return results;
}

/**
 * Extracts unique sorted filter option lists from the indexed records.
 */
export function buildFilterOptions(indexedRecords = []) {
  const statesMap = new Map();
  const districts = new Set();
  const schemes = new Set();
  const financialYears = new Set();

  for (const record of indexedRecords) {
    if (record.jurisdiction?.stateCode) {
      statesMap.set(record.jurisdiction.stateCode, record.jurisdiction.stateName);
    }
    if (record.jurisdiction?.district) districts.add(record.jurisdiction.district);
    if (record.scheme) schemes.add(record.scheme);
    if (record.financialYear) financialYears.add(record.financialYear);
    for (const p of record.reportingPeriods || []) {
      if (p.fy) financialYears.add(p.fy);
    }
  }

  return {
    states: [...statesMap.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    districts: [...districts].sort((a, b) => a.localeCompare(b)),
    schemes: [...schemes].sort((a, b) => a.localeCompare(b)),
    financialYears: [...financialYears].sort((a, b) => b.localeCompare(a)),
  };
}

/**
 * Flattens completion certificates and inspection records across works, sorted by documentDate.
 */
export function buildDocumentTimeline(
  indexedRecords = [],
  { sortOrder = 'desc', docType = 'all', category = 'all' } = {}
) {
  const rows = [];
  for (const record of indexedRecords) {
    if (category !== 'all' && record.category !== category) continue;
    for (const doc of record.documents || []) {
      if (docType !== 'all' && doc.type !== docType) continue;
      rows.push({
        ...doc,
        typeLabel: CERTIFICATE_TYPE_LABELS[doc.type] || doc.type,
        workId: record.id,
        schoolCode: record.schoolCode,
        schoolName: record.schoolName,
        district: record.jurisdiction?.district || '',
        stateName: record.jurisdiction?.stateName || '',
        category: record.category,
        categoryLabel: CATEGORY_BY_ID[record.category]?.label || record.category,
        scheme: record.scheme,
      });
    }
  }

  rows.sort((a, b) => {
    const da = parseIsoDate(a.documentDate)?.getTime() ?? 0;
    const db = parseIsoDate(b.documentDate)?.getTime() ?? 0;
    return sortOrder === 'asc' ? da - db : db - da;
  });

  return rows;
}

/**
 * Computes neutral, publication-aware KPI totals and category summaries for charts.
 * Never sums unpublished amounts as zero; explicitly reports unpublished counts.
 */
export function buildAnalyticsSummary(indexedRecords = []) {
  let publishedSanctionedTotal = 0;
  let publishedSanctionedCount = 0;
  let unpublishedSanctionedCount = 0;
  let publishedReleasedTotal = 0;
  let publishedExpenditureTotal = 0;
  let verifiedCompleteCount = 0;
  let flaggedWorksCount = 0;
  let totalFlagsCount = 0;
  let staleOrUnavailableCount = 0;

  const categoryMap = new Map(
    WORK_CATEGORIES.map((cat) => [
      cat.id,
      {
        id: cat.id,
        label: cat.label,
        shortLabel: cat.shortLabel,
        workCount: 0,
        verifiedCompleteCount: 0,
        flaggedCount: 0,
        sanctionedTotal: 0,
        releasedTotal: 0,
        reportedExpenditureTotal: 0,
        unpublishedCount: 0,
      },
    ])
  );

  for (const record of indexedRecords) {
    const catBucket = categoryMap.get(record.category);
    if (catBucket) {
      catBucket.workCount += 1;
    }

    const sanctionAmt =
      record.sanction?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
        ? parsePublishedAmount(record.sanction?.currentAmount)
        : null;
    if (sanctionAmt !== null) {
      publishedSanctionedTotal += sanctionAmt;
      publishedSanctionedCount += 1;
      if (catBucket) catBucket.sanctionedTotal += sanctionAmt;
    } else {
      unpublishedSanctionedCount += 1;
      if (catBucket) catBucket.unpublishedCount += 1;
    }

    const releasedAmt =
      record.releases?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
        ? parsePublishedAmount(record.releases?.totalReleased)
        : null;
    if (releasedAmt !== null) {
      publishedReleasedTotal += releasedAmt;
      if (catBucket) catBucket.releasedTotal += releasedAmt;
    }

    const expAmt =
      record.expenditure?.publicationStatus === PUBLICATION_STATUS.PUBLISHED
        ? parsePublishedAmount(record.expenditure?.reportedAmount)
        : null;
    if (expAmt !== null) {
      publishedExpenditureTotal += expAmt;
      if (catBucket) catBucket.reportedExpenditureTotal += expAmt;
    }

    if (record.physicalVerification?.status === PHYSICAL_COMPLETION_STATUS.VERIFIED_COMPLETE) {
      verifiedCompleteCount += 1;
      if (catBucket) catBucket.verifiedCompleteCount += 1;
    }

    const flagCount = (record._flags || []).length;
    totalFlagsCount += flagCount;
    if (flagCount > 0) {
      flaggedWorksCount += 1;
      if (catBucket) catBucket.flaggedCount += 1;
    }

    if (
      record._freshness?.isStale ||
      record.sourceMetadata?.availability === SOURCE_AVAILABILITY.UNAVAILABLE
    ) {
      staleOrUnavailableCount += 1;
    }
  }

  return {
    totalWorks: indexedRecords.length,
    publishedSanctionedTotal,
    publishedSanctionedCount,
    unpublishedSanctionedCount,
    publishedReleasedTotal,
    publishedExpenditureTotal,
    verifiedCompleteCount,
    flaggedWorksCount,
    totalFlagsCount,
    staleOrUnavailableCount,
    byCategory: [...categoryMap.values()],
  };
}

/**
 * Generates a neutral, factual, PII-scrubbed public records query draft (never transmitted).
 */
export function buildFactualQueryDraft({
  work = null,
  stateCode = 'MH',
  customSchoolName = '',
  customSchoolCode = '',
  customDistrict = '',
  requestedRecords = [],
  additionalNotes = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const effectiveStateCode = work?.jurisdiction?.stateCode || stateCode || 'MH';
  const jurisdictionRule = JURISDICTION_RULES[effectiveStateCode] || JURISDICTION_RULES.MH;
  const schoolNameScan = redactSensitiveText(work?.schoolName || customSchoolName || '');
  const districtScan = redactSensitiveText(work?.jurisdiction?.district || customDistrict || '');
  const notesScan = redactSensitiveText(additionalNotes || '');

  const redactionFindings = [
    ...schoolNameScan.findings,
    ...districtScan.findings,
    ...notesScan.findings,
  ];

  const schoolName = schoolNameScan.sanitizedText.trim() || '[School Name]';
  const schoolCode = normalizeSchoolCode(work?.schoolCode || customSchoolCode) || '[UDISE+ Code]';
  const district = districtScan.sanitizedText.trim() || '[District]';
  const authorityName =
    work?.jurisdiction?.authorityName || jurisdictionRule.authorityHierarchy[1];

  const selectedItems = QUERY_MISSING_RECORD_OPTIONS.filter((opt) =>
    requestedRecords.includes(opt.id)
  );
  const bulletList =
    selectedItems.length > 0
      ? selectedItems.map((item, idx) => `${idx + 1}. ${item.label}`).join('\n')
      : '1. Copy of the applicable sanction order, release stage disclosure, procurement notice, and dated inspection or completion certificate.';

  const lines = [
    'FACTUAL PUBLIC RECORDS QUERY DRAFT (Prepared locally — NOT submitted)',
    `Date prepared: ${referenceDate}`,
    `Jurisdiction: ${jurisdictionRule.stateName} (${district})`,
    `Addressed to (role only): Public Information Officer / Records Desk, ${authorityName}`,
    '',
    'Subject: Request for copies of public infrastructure grant and completion records',
    '',
    'Reference work details:',
    `- School Name: ${schoolName}`,
    `- Public School Code: ${schoolCode}`,
    ...(work
      ? [
          `- Work Reference ID: ${work.id}`,
          `- Scheme / Category: ${work.scheme} / ${CATEGORY_BY_ID[work.category]?.label || work.category}`,
          `- Financial Year: ${work.financialYear}${work.isMultiYear ? ' (multi-year work)' : ''}`,
          `- Sanction Order Ref: ${work.sanction?.orderNumber || 'Not published in disclosed record'}`,
        ]
      : []),
    '',
    'Please provide copies or official portal links for the following public records (excluding any student or staff personal information):',
    bulletList,
    '',
    'Context / clarification requested:',
    notesScan.sanitizedText.trim() ||
      'Requesting verification of the current official record status, publication date, and document date so community members can review public infrastructure disclosures accurately.',
    '',
    `Note on channel: ${jurisdictionRule.recordsRequestNote}`,
    `Reference official portal: ${jurisdictionRule.portalUrl}`,
    '',
    'Privacy reminder: Do not include student names, staff names, Aadhaar, PAN, phone numbers, email addresses, or bank details when sending a public records request.',
  ];

  return {
    text: lines.join('\n'),
    wasRedacted: redactionFindings.length > 0,
    redactionFindings,
    authorityName,
    portalUrl: jurisdictionRule.portalUrl,
  };
}

/**
 * Exports filtered works as formula-injection-safe CSV.
 */
export function exportWorksToCsv(indexedRecords = []) {
  const headers = [
    'Work ID',
    'Provenance',
    'UDISE+ School Code',
    'School Name',
    'Alternate Names',
    'State',
    'District',
    'Block',
    'Scheme',
    'Category',
    'Financial Year',
    'Multi-Year',
    'Sanction Order Ref',
    'Sanction Publication Status',
    'Original Sanctioned (INR)',
    'Current Sanctioned (INR)',
    'Revised Sanction',
    'Procurement Notice',
    'Procurement Portal URL',
    'Split Funding Sources',
    'Total Released (INR)',
    'Reported Expenditure (INR)',
    'Expenditure Revisions Count',
    'Physical Verification Status',
    'Verified Completion (%)',
    'Completion Certificate / Inspection Count',
    'Official Source URL',
    'Publication Date',
    'Effective Date',
    'Last Verified Date',
    'Source Availability',
    'Human Verification Flags',
  ];

  const rows = indexedRecords.map((r) => [
    r.id,
    r.provenance,
    r.schoolCode,
    r.schoolName,
    (r.alternateNames || []).join(' | '),
    r.jurisdiction?.stateName || '',
    r.jurisdiction?.district || '',
    r.jurisdiction?.block || '',
    r.scheme,
    CATEGORY_BY_ID[r.category]?.label || r.category,
    r.financialYear,
    r.isMultiYear ? 'Yes' : 'No',
    r.sanction?.orderNumber || 'Not published',
    r.sanction?.publicationStatus || 'not_published',
    r.sanction?.originalAmount ?? 'Not published',
    r.sanction?.currentAmount ?? 'Not published',
    r.sanction?.isRevised ? 'Yes' : 'No',
    r.procurement?.noticeNumber || 'Not linked',
    r.procurement?.portalUrl || '',
    (r.fundingSources || []).map((f) => `${f.sourceName}: ${f.amount}`).join(' | '),
    r.releases?.totalReleased ?? 'Not published',
    r.expenditure?.reportedAmount ?? 'Not published',
    (r.expenditure?.revisions || []).length,
    PHYSICAL_STATUS_LABELS[r.physicalVerification?.status] || 'Not disclosed',
    r.physicalVerification?.percentVerified ?? 'Not disclosed',
    (r.documents || []).length,
    r.sourceMetadata?.officialSourceUrl || '',
    r.sourceMetadata?.publicationDate || '',
    r.sourceMetadata?.effectiveDate || '',
    r.sourceMetadata?.lastVerifiedDate || '',
    r.sourceMetadata?.availability || 'unknown',
    (r._flags || []).map((f) => f.title).join(' | '),
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\n');
}

/**
 * Exports filtered works + metadata + verification flags as structured JSON.
 */
export function exportWorksToJson(
  indexedRecords = [],
  { referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  return JSON.stringify(
    {
      metadata: {
        ...GRANT_DATASET_METADATA,
        exportedAtDate: referenceDate,
        recordCount: indexedRecords.length,
      },
      records: indexedRecords.map((r) => ({
        id: r.id,
        provenance: r.provenance,
        schoolCode: r.schoolCode,
        schoolName: r.schoolName,
        alternateNames: r.alternateNames,
        jurisdiction: r.jurisdiction,
        scheme: r.scheme,
        category: r.category,
        workTitle: r.workTitle,
        financialYear: r.financialYear,
        isMultiYear: r.isMultiYear,
        reportingPeriods: r.reportingPeriods,
        sourceMetadata: r.sourceMetadata,
        sanction: r.sanction,
        procurement: r.procurement,
        fundingSources: r.fundingSources,
        releases: r.releases,
        expenditure: r.expenditure,
        physicalVerification: r.physicalVerification,
        documents: r.documents,
        freshness: r._freshness,
        humanVerificationFlags: r._flags,
      })),
    },
    null,
    2
  );
}

/**
 * Async dataset loader supporting deterministic state simulation and custom loader injection
 * for unit/integration tests and error-recovery workflows.
 */
export async function loadGrantDataset({
  mode = 'ready',
  loader = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  if (typeof loader === 'function') {
    const response = await loader();
    const records = Array.isArray(response) ? response : response?.records || [];
    const metadata = response?.metadata || GRANT_DATASET_METADATA;
    return {
      metadata,
      records: indexGrantWorks(records, { referenceDate }),
    };
  }

  if (mode === 'error') {
    throw new Error(
      'Unable to retrieve grant disclosures from the source index. Please retry or check the official education portals listed below.'
    );
  }
  if (mode === 'unavailable') {
    const err = new Error(
      'The upstream school infrastructure disclosure source is temporarily unavailable (HTTP 503 simulation).'
    );
    err.code = 'SOURCE_UNAVAILABLE';
    throw err;
  }
  if (mode === 'empty') {
    return {
      metadata: GRANT_DATASET_METADATA,
      records: [],
    };
  }
  return {
    metadata: GRANT_DATASET_METADATA,
    records: indexGrantWorks(INITIAL_GRANT_WORKS, { referenceDate }),
  };
}

/**
 * Triggers a client-side file download safely when running in the browser.
 */
export function triggerFileDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
