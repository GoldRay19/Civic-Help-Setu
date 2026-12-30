/**
 * @file schema.js
 * @description Schema constants, URL/date validators, provenance checks, and
 * source-freshness evaluator for the Child Protection Service Referral and
 * Case-Safe Follow-Up Directory (#6899).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 90;

export const GEOGRAPHY_TIERS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL: 'local',
});

export const GEOGRAPHY_TIER_META = Object.freeze({
  [GEOGRAPHY_TIERS.CENTRAL]: {
    id: GEOGRAPHY_TIERS.CENTRAL,
    label: 'Central / National',
    order: 1,
    summary: 'Statutory Acts, national policy frameworks, unified helplines, and central portals.',
  },
  [GEOGRAPHY_TIERS.STATE]: {
    id: GEOGRAPHY_TIERS.STATE,
    label: 'State / UT',
    order: 2,
    summary: 'State Child Protection Society (SCPS), SCPCR, State WCD/Social Welfare, and State rules.',
  },
  [GEOGRAPHY_TIERS.DISTRICT]: {
    id: GEOGRAPHY_TIERS.DISTRICT,
    label: 'District',
    order: 3,
    summary: 'Child Welfare Committee (CWC), DCPU/DCPO, SJPU, DLSA, and district oversight.',
  },
  [GEOGRAPHY_TIERS.LOCAL]: {
    id: GEOGRAPHY_TIERS.LOCAL,
    label: 'Local Body / Field',
    order: 4,
    summary: 'Ward CPC / Gram Panchayat VLCPC / Block BCPC, nearest police station CWPO, and help desks.',
  },
});

export const AREA_TYPES = Object.freeze({
  URBAN: 'urban',
  RURAL: 'rural',
});

export const AREA_TYPE_META = Object.freeze({
  [AREA_TYPES.URBAN]: {
    id: AREA_TYPES.URBAN,
    label: 'Urban (ULB / Municipal Ward)',
    localBodyLabel: 'Ward Child Protection Committee (WCPC) / Urban Local Body nodal desk',
  },
  [AREA_TYPES.RURAL]: {
    id: AREA_TYPES.RURAL,
    label: 'Rural (Block / Gram Panchayat)',
    localBodyLabel: 'Village / Block Level Child Protection Committee (VLCPC / BCPC)',
  },
});

export const FRESHNESS_STATUS = Object.freeze({
  ACTIVE: 'active',
  STALE: 'stale',
  OUTDATED: 'outdated',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
  UNAVAILABLE: 'unavailable',
});

export const FRESHNESS_META = Object.freeze({
  [FRESHNESS_STATUS.ACTIVE]: {
    id: FRESHNESS_STATUS.ACTIVE,
    label: 'Verified & Current',
    shortLabel: 'Current',
    symbol: '✓',
    tone: 'ok',
    description:
      'All required provenance fields are present and the record was verified within the review window.',
    userAction: 'Still confirm active office timings and jurisdiction directly on the official portal.',
  },
  [FRESHNESS_STATUS.STALE]: {
    id: FRESHNESS_STATUS.STALE,
    label: 'Needs Recheck (Stale)',
    shortLabel: 'Stale',
    symbol: '◷',
    tone: 'warn',
    description:
      `Last verification date is more than ${STALE_AFTER_DAYS} days old. Details may have changed.`,
    userAction: 'Cross-check directly with the official portal or district authority before relying on it.',
  },
  [FRESHNESS_STATUS.OUTDATED]: {
    id: FRESHNESS_STATUS.OUTDATED,
    label: 'Outdated / Superseded',
    shortLabel: 'Outdated',
    symbol: '⊘',
    tone: 'danger',
    description:
      'This notice or circular has expired or been replaced by a newer official rule or order.',
    userAction: 'Use the linked superseding notice or ask the responsible authority for the current rule.',
  },
  [FRESHNESS_STATUS.CONFLICTING]: {
    id: FRESHNESS_STATUS.CONFLICTING,
    label: 'Conflicting Official Notices',
    shortLabel: 'Conflict',
    symbol: '⚠',
    tone: 'conflict',
    description:
      'Two official entries for this geography or scope disagree. Both versions are displayed transparently.',
    userAction: 'Do not assume one version overrides the other; verify directly with the issuing authority.',
  },
  [FRESHNESS_STATUS.INCOMPLETE]: {
    id: FRESHNESS_STATUS.INCOMPLETE,
    label: 'Incomplete Metadata',
    shortLabel: 'Incomplete',
    symbol: '?',
    tone: 'warn',
    description:
      'One or more required provenance fields (authority, HTTPS official URL, date, geography, or version) are missing or invalid.',
    userAction: 'Treat this entry as unconfirmed and verify directly with the next higher official tier.',
  },
  [FRESHNESS_STATUS.UNAVAILABLE]: {
    id: FRESHNESS_STATUS.UNAVAILABLE,
    label: 'Directory Entry Unavailable',
    shortLabel: 'Unavailable',
    symbol: '—',
    tone: 'muted',
    description:
      'Published local contact details are not available in this directory. Statutory protection services still exist.',
    userAction: 'Use the State/National fallback authority listed below or dial 1098 / 112 for urgent matters.',
  },
});

export const REQUIREMENT_LEVEL = Object.freeze({
  REQUIRED: 'required',
  CONDITIONAL: 'conditional',
  OPTIONAL: 'optional',
  UNVERIFIED: 'unverified',
});

export const REQUIREMENT_LEVEL_META = Object.freeze({
  [REQUIREMENT_LEVEL.REQUIRED]: {
    id: REQUIREMENT_LEVEL.REQUIRED,
    label: 'Official requirement',
    shortLabel: 'Required',
    symbol: '●',
    doesNotMean: 'Does not guarantee outcome or replace authority verification.',
  },
  [REQUIREMENT_LEVEL.CONDITIONAL]: {
    id: REQUIREMENT_LEVEL.CONDITIONAL,
    label: 'Conditional',
    shortLabel: 'Conditional',
    symbol: '◐',
    doesNotMean: 'Needed only when the stated condition applies to your situation.',
  },
  [REQUIREMENT_LEVEL.OPTIONAL]: {
    id: REQUIREMENT_LEVEL.OPTIONAL,
    label: 'Optional helpful item',
    shortLabel: 'Optional',
    symbol: '○',
    doesNotMean: 'Not mandatory. Lack of this item should not block seeking immediate safety.',
  },
  [REQUIREMENT_LEVEL.UNVERIFIED]: {
    id: REQUIREMENT_LEVEL.UNVERIFIED,
    label: 'Unverified locally',
    shortLabel: 'Unverified',
    symbol: '?',
    doesNotMean: 'Does not mean not required — check directly with the district authority.',
  },
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_contact', label: 'Outdated office or contact route' },
  { id: 'broken_link', label: 'Broken or redirected official link' },
  { id: 'conflicting_notice', label: 'Conflicting official circulars or notices' },
  { id: 'wrong_jurisdiction', label: 'Incorrect geography or authority tier' },
  { id: 'incomplete_metadata', label: 'Missing version, date, or issuing authority' },
  { id: 'other_source_issue', label: 'Other directory metadata issue (no case details)' },
]);

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validate a real YYYY-MM-DD calendar date.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Compute whole UTC days elapsed from `fromIso` to `toIso`.
 * Returns null if either date is invalid.
 * @param {string} fromIso
 * @param {string} toIso
 * @returns {number|null}
 */
export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.trim().split('-').map(Number);
  const [ty, tm, td] = toIso.trim().split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((toMs - fromMs) / 86_400_000);
}

/**
 * Check whether a hostname belongs to an official Indian government domain.
 * @param {string} hostname
 * @returns {boolean}
 */
export function isOfficialIndianGovHost(hostname) {
  if (typeof hostname !== 'string') return false;
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host) return false;
  return (
    host === 'gov.in' ||
    host.endsWith('.gov.in') ||
    host === 'nic.in' ||
    host.endsWith('.nic.in') ||
    host === 'india.gov.in'
  );
}

/**
 * Strictly sanitize an official link URL. Only allows valid HTTPS URLs without
 * embedded whitespace or credentials.
 * @param {unknown} rawUrl
 * @returns {{ ok: boolean, url: string, isOfficialDomain: boolean, reason: string }}
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return { ok: false, url: '', isOfficialDomain: false, reason: 'URL must be a text string.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, url: '', isOfficialDomain: false, reason: 'URL is missing.' };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, url: '', isOfficialDomain: false, reason: 'URL must not contain spaces.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, url: '', isOfficialDomain: false, reason: 'URL format is invalid.' };
  }
  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      url: '',
      isOfficialDomain: false,
      reason: 'Only HTTPS links are accepted for official sources.',
    };
  }
  if (parsed.username || parsed.password) {
    return {
      ok: false,
      url: '',
      isOfficialDomain: false,
      reason: 'Links must not contain embedded credentials.',
    };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return {
      ok: false,
      url: '',
      isOfficialDomain: false,
      reason: 'URL hostname is invalid.',
    };
  }
  return {
    ok: true,
    url: parsed.href,
    isOfficialDomain: isOfficialIndianGovHost(parsed.hostname),
    reason: '',
  };
}

/**
 * Validate required provenance fields on a source or directory record.
 * @param {object} record
 * @returns {{ valid: boolean, missingFields: string[], invalidFields: string[] }}
 */
export function validateProvenanceRecord(record) {
  const missingFields = [];
  const invalidFields = [];

  if (!record || typeof record !== 'object') {
    return {
      valid: false,
      missingFields: [
        'issuingAuthority',
        'sourceUrl',
        'lastVerifiedDate',
        'applicableGeography',
        'ruleVersion',
      ],
      invalidFields: [],
    };
  }

  if (typeof record.issuingAuthority !== 'string' || !record.issuingAuthority.trim()) {
    missingFields.push('issuingAuthority');
  }
  if (typeof record.applicableGeography !== 'string' || !record.applicableGeography.trim()) {
    missingFields.push('applicableGeography');
  }
  if (typeof record.ruleVersion !== 'string' || !record.ruleVersion.trim()) {
    missingFields.push('ruleVersion');
  }

  if (!record.sourceUrl || (typeof record.sourceUrl === 'string' && !record.sourceUrl.trim())) {
    missingFields.push('sourceUrl');
  } else {
    const urlCheck = sanitizeOfficialUrl(record.sourceUrl);
    if (!urlCheck.ok) {
      invalidFields.push('sourceUrl');
    }
  }

  if (
    !record.lastVerifiedDate ||
    (typeof record.lastVerifiedDate === 'string' && !record.lastVerifiedDate.trim())
  ) {
    missingFields.push('lastVerifiedDate');
  } else if (!isValidIsoDate(record.lastVerifiedDate)) {
    invalidFields.push('lastVerifiedDate');
  }

  return {
    valid: missingFields.length === 0 && invalidFields.length === 0,
    missingFields,
    invalidFields,
  };
}

/**
 * Evaluate the transparent freshness status for a source or directory record.
 * @param {object} record
 * @param {{ referenceDate?: string, staleAfterDays?: number, conflictingGroupIds?: Set<string> }} [options]
 * @returns {{
 *   status: string,
 *   meta: object,
 *   ageDays: number|null,
 *   missingFields: string[],
 *   invalidFields: string[],
 *   reasons: string[],
 *   safeUrl: string,
 *   isOfficialDomain: boolean
 * }}
 */
export function evaluateSourceFreshness(record, options = {}) {
  const referenceDate = isValidIsoDate(options.referenceDate)
    ? options.referenceDate
    : DEFAULT_REFERENCE_DATE;
  const staleAfterDays =
    typeof options.staleAfterDays === 'number' && options.staleAfterDays > 0
      ? options.staleAfterDays
      : STALE_AFTER_DAYS;
  const conflictingGroupIds = options.conflictingGroupIds || new Set();

  const urlCheck = sanitizeOfficialUrl(record?.sourceUrl);
  const provenance = validateProvenanceRecord(record);
  const ageDays = daysBetweenIsoDates(record?.lastVerifiedDate, referenceDate);
  const reasons = [];

  if (record?.availability === 'unavailable') {
    reasons.push(
      record.unavailableReason ||
        'No current local directory contact is published; use the fallback official authority.',
    );
    return {
      status: FRESHNESS_STATUS.UNAVAILABLE,
      meta: FRESHNESS_META[FRESHNESS_STATUS.UNAVAILABLE],
      ageDays,
      missingFields: provenance.missingFields,
      invalidFields: provenance.invalidFields,
      reasons,
      safeUrl: urlCheck.ok ? urlCheck.url : '',
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  const isConflict =
    Boolean(record?.isConflicting) ||
    (Boolean(record?.conflictGroupId) && conflictingGroupIds.has(record.conflictGroupId));

  if (isConflict) {
    reasons.push(
      record?.conflictSummary ||
        'Multiple official entries disagree for this geography or scope. Review all versions before acting.',
    );
    if (!provenance.valid) {
      reasons.push(
        `Missing/invalid fields: ${[...provenance.missingFields, ...provenance.invalidFields].join(', ')}.`,
      );
    }
    return {
      status: FRESHNESS_STATUS.CONFLICTING,
      meta: FRESHNESS_META[FRESHNESS_STATUS.CONFLICTING],
      ageDays,
      missingFields: provenance.missingFields,
      invalidFields: provenance.invalidFields,
      reasons,
      safeUrl: urlCheck.ok ? urlCheck.url : '',
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  if (!provenance.valid) {
    if (provenance.missingFields.length > 0) {
      reasons.push(`Missing provenance fields: ${provenance.missingFields.join(', ')}.`);
    }
    if (provenance.invalidFields.length > 0) {
      reasons.push(`Invalid provenance fields: ${provenance.invalidFields.join(', ')}.`);
    }
    return {
      status: FRESHNESS_STATUS.INCOMPLETE,
      meta: FRESHNESS_META[FRESHNESS_STATUS.INCOMPLETE],
      ageDays,
      missingFields: provenance.missingFields,
      invalidFields: provenance.invalidFields,
      reasons,
      safeUrl: urlCheck.ok ? urlCheck.url : '',
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  if (ageDays !== null && ageDays < 0) {
    reasons.push(
      `Verification date (${record.lastVerifiedDate}) is in the future relative to ${referenceDate}.`,
    );
    return {
      status: FRESHNESS_STATUS.INCOMPLETE,
      meta: FRESHNESS_META[FRESHNESS_STATUS.INCOMPLETE],
      ageDays,
      missingFields: provenance.missingFields,
      invalidFields: ['lastVerifiedDate'],
      reasons,
      safeUrl: urlCheck.url,
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  if (record?.supersededBy) {
    reasons.push(`Superseded by official record ${record.supersededBy}.`);
    return {
      status: FRESHNESS_STATUS.OUTDATED,
      meta: FRESHNESS_META[FRESHNESS_STATUS.OUTDATED],
      ageDays,
      missingFields: [],
      invalidFields: [],
      reasons,
      safeUrl: urlCheck.url,
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  if (isValidIsoDate(record?.validUntil) && record.validUntil < referenceDate) {
    reasons.push(`Notice validity ended on ${record.validUntil}.`);
    return {
      status: FRESHNESS_STATUS.OUTDATED,
      meta: FRESHNESS_META[FRESHNESS_STATUS.OUTDATED],
      ageDays,
      missingFields: [],
      invalidFields: [],
      reasons,
      safeUrl: urlCheck.url,
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  if (ageDays !== null && ageDays > staleAfterDays) {
    reasons.push(
      `Last verified ${ageDays} days ago (exceeds the ${staleAfterDays}-day review window).`,
    );
    return {
      status: FRESHNESS_STATUS.STALE,
      meta: FRESHNESS_META[FRESHNESS_STATUS.STALE],
      ageDays,
      missingFields: [],
      invalidFields: [],
      reasons,
      safeUrl: urlCheck.url,
      isOfficialDomain: urlCheck.isOfficialDomain,
    };
  }

  if (!urlCheck.isOfficialDomain) {
    reasons.push('HTTPS link does not use an official .gov.in or .nic.in domain.');
    return {
      status: FRESHNESS_STATUS.INCOMPLETE,
      meta: FRESHNESS_META[FRESHNESS_STATUS.INCOMPLETE],
      ageDays,
      missingFields: [],
      invalidFields: ['sourceUrl'],
      reasons,
      safeUrl: urlCheck.url,
      isOfficialDomain: false,
    };
  }

  reasons.push(
    `Verified ${ageDays === 0 ? 'today' : `${ageDays} day${ageDays === 1 ? '' : 's'} ago`} against an official government domain.`,
  );
  return {
    status: FRESHNESS_STATUS.ACTIVE,
    meta: FRESHNESS_META[FRESHNESS_STATUS.ACTIVE],
    ageDays,
    missingFields: [],
    invalidFields: [],
    reasons,
    safeUrl: urlCheck.url,
    isOfficialDomain: true,
  };
}
