/**
 * Pure domain logic for Prison Visitor Procedure and Legal Communication
 * Information Guide (#7808).
 *
 * Covers:
 * - Official public HTTPS URL validation (no unofficial / non-HTTPS sources)
 * - Date parsing, freshness checks, and outdated-link detection
 * - Direct-confirmation requirement evaluation (including automatic escalation)
 * - State-specific rule separation from national baseline
 * - Restricted facility detail rejection & sanitization
 * - Visit-approval implication detection (never implies approval)
 * - Filtering & plain-text printable/downloadable summary export
 */

import {
  CATALOG_LAST_REVIEWED,
  DISALLOWED_RESTRICTED_FIELDS,
  EXCLUDED_ITEMS,
  LINK_MAX_AGE_DAYS,
  OFFICIAL_ALLOWLIST_HOSTS,
  STALE_AFTER_DAYS,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const RESTRICTED_FIELD_SET = new Set(
  DISALLOWED_RESTRICTED_FIELDS.map((field) => field.toLowerCase())
);

const OFFICIAL_HOST_ALLOWLIST = new Set(
  OFFICIAL_ALLOWLIST_HOSTS.map((host) => host.toLowerCase())
);

const APPROVAL_IMPLICATION_RULES = Object.freeze([
  {
    id: 'approval-phrase-approved',
    label: 'Implies a visit request is approved',
    pattern: /\b(?:visit|request|slot|appointment|mulakat)\s+(?:is|has\s+been|was|stands)\s+(?:approved|confirmed|granted|cleared)\b/i,
  },
  {
    id: 'approval-phrase-guaranteed',
    label: 'Implies guaranteed entry or pre-approval',
    pattern: /\b(?:guaranteed\s+entry|pre-?approved\s+visit|booking\s+confirmed|entry\s+is\s+guaranteed)\b/i,
  },
  {
    id: 'approval-phrase-you-approved',
    label: 'Addresses visitor as approved',
    pattern: /\byour\s+(?:visit|appointment|mulakat)\s+(?:request\s+)?is\s+(?:approved|confirmed|accepted)\b/i,
  },
]);

const RESTRICTED_TEXT_RULES = Object.freeze([
  {
    id: 'restricted-facility-location',
    label: 'Possible restricted facility location (barrack / cell / ward)',
    pattern: /\b(?:barrack|cell\s*(?:no|number|#)|ward\s*(?:no|number|#))\b/i,
  },
  {
    id: 'restricted-security-ops',
    label: 'Possible restricted security, roster, or movement detail',
    pattern: /\b(?:guard\s+roster|shift\s+roster|escort\s+schedule|movement\s+schedule|headcount\s+time|camera\s+blind\s*spot)\b/i,
  },
  {
    id: 'restricted-id-aadhaar',
    label: 'Possible 12-digit ID / Aadhaar-like number',
    pattern: /\b\d{4}\s?\d{4}\s?\d{4}\b/,
  },
  {
    id: 'restricted-phone',
    label: 'Possible personal mobile number',
    pattern: /(?:\+91[\s-]?)?[6-9]\d{9}\b/,
  },
  {
    id: 'restricted-email',
    label: 'Possible email address',
    pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  },
  {
    id: 'restricted-case-ref',
    label: 'Possible case, FIR, or CNR reference',
    pattern: /\b(?:FIR|CNR|case\s*(?:no|number|#))\b/i,
  },
  {
    id: 'restricted-prisoner-name',
    label: 'Possible prisoner identity reference',
    pattern: /\b(?:prisoner\s+name|inmate\s+name|detainee\s+name)\b/i,
  },
]);

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return null;
  }
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function daysBetween(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return null;
  return Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY);
}

export function isOfficialPublicUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host) return false;
    if (host.endsWith('.gov.in') || host.endsWith('.nic.in')) return true;
    return OFFICIAL_HOST_ALLOWLIST.has(host);
  } catch {
    return false;
  }
}

export function evaluateFreshness(
  record,
  asOfDate = CATALOG_LAST_REVIEWED,
  thresholdDays = STALE_AFTER_DAYS
) {
  if (!record || typeof record !== 'object') {
    return { status: 'unknown', ageDays: null };
  }
  const ageDays = daysBetween(record.lastVerifiedDate, asOfDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unknown', ageDays };
  }
  if (ageDays > thresholdDays) {
    return { status: 'stale', ageDays };
  }
  return { status: 'current', ageDays };
}

export function evaluateLinkStatus(
  record,
  asOfDate = CATALOG_LAST_REVIEWED,
  maxLinkAgeDays = LINK_MAX_AGE_DAYS
) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'invalid-or-unofficial',
      flagged: true,
      ageDays: null,
      reason: 'Missing record metadata; do not rely on unverified links.',
    };
  }

  if (!isOfficialPublicUrl(record.sourceUrl)) {
    return {
      status: 'invalid-or-unofficial',
      flagged: true,
      ageDays: null,
      reason: 'Source URL is not an approved https:// official public domain.',
    };
  }

  if (typeof record.httpStatus === 'number' && record.httpStatus >= 400) {
    return {
      status: 'outdated',
      flagged: true,
      ageDays: daysBetween(record.lastLinkCheckedDate, asOfDate),
      reason: `Official link returned HTTP ${record.httpStatus} during the last check; verify the updated portal URL directly.`,
    };
  }

  if (record.linkStatus === 'outdated' || Boolean(record.supersededBy)) {
    const targetNote = record.supersededBy
      ? ` Superseded by ${record.supersededBy}.`
      : '';
    return {
      status: 'outdated',
      flagged: true,
      ageDays: daysBetween(record.lastLinkCheckedDate, asOfDate),
      reason: `Link is marked outdated and must be re-verified at the official authority before use.${targetNote}`,
    };
  }

  if (record.linkStatus === 'redirected' || Boolean(record.redirectTarget)) {
    return {
      status: 'redirected',
      flagged: true,
      ageDays: daysBetween(record.lastLinkCheckedDate, asOfDate),
      reason: 'Link redirected during the last check; confirm the current canonical official URL.',
    };
  }

  const ageDays = daysBetween(record.lastLinkCheckedDate, asOfDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'outdated',
      flagged: true,
      ageDays,
      reason: 'Link check date is missing or invalid; verify directly before relying on it.',
    };
  }

  if (ageDays > maxLinkAgeDays) {
    return {
      status: 'outdated',
      flagged: true,
      ageDays,
      reason: `Link was last checked ${ageDays} days ago (exceeds ${maxLinkAgeDays}-day review window); verify before opening or sharing.`,
    };
  }

  return {
    status: 'current',
    flagged: false,
    ageDays,
    reason: `Verified official link checked ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

export function evaluateConfirmationRequirement(
  record,
  asOfDate = CATALOG_LAST_REVIEWED
) {
  if (!record || typeof record !== 'object') {
    return {
      required: true,
      status: 'direct-confirmation-required',
      reason: 'Record missing; confirm directly with the official prison authority.',
      channel: 'Concerned State/UT Prison Department',
      escalatedBy: ['missing-record'],
    };
  }

  const freshness = evaluateFreshness(record, asOfDate);
  const link = evaluateLinkStatus(record, asOfDate);
  const escalatedBy = [];

  if (freshness.status !== 'current') {
    escalatedBy.push('stale-record');
  }
  if (link.flagged) {
    escalatedBy.push(`link-${link.status}`);
  }

  const explicitlyRequired = record.confirmationStatus !== 'published-general';
  const required = explicitlyRequired || escalatedBy.length > 0;

  let reason =
    record.confirmationReason ||
    'Always confirm current rules directly with the official authority.';

  if (!explicitlyRequired && escalatedBy.length > 0) {
    reason = `${reason} Direct confirmation is required because source or link checks need refresh (${escalatedBy.join(', ')}).`;
  }

  return {
    required,
    status: required ? 'direct-confirmation-required' : 'published-general',
    reason,
    channel: record.confirmationChannel || record.officialAuthority || 'Official authority portal',
    escalatedBy,
  };
}

export function detectApprovalImplication(input) {
  const findings = [];
  if (typeof input === 'string') {
    if (!input.trim()) return findings;
    for (const rule of APPROVAL_IMPLICATION_RULES) {
      if (rule.pattern.test(input)) {
        findings.push(rule.label);
      }
    }
    return findings;
  }

  if (!input || typeof input !== 'object') return findings;

  for (const key of Object.keys(input)) {
    const lower = key.toLowerCase();
    if (
      lower === 'visitapproved' ||
      lower === 'bookingapproved' ||
      lower === 'approvalconfirmed' ||
      lower === 'slotguaranteed'
    ) {
      findings.push(`Disallowed visit-approval field present: ${key}`);
    }
  }

  const textFields = [input.title, input.summary, input.confirmationReason, input.notes];
  for (const value of textFields) {
    if (typeof value === 'string') {
      for (const rule of APPROVAL_IMPLICATION_RULES) {
        if (rule.pattern.test(value) && !findings.includes(rule.label)) {
          findings.push(rule.label);
        }
      }
    }
  }

  return findings;
}

export function scanTextForSafetyIssues(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];

  for (const rule of RESTRICTED_TEXT_RULES) {
    if (rule.pattern.test(text)) {
      findings.push(rule.label);
    }
  }
  for (const approvalFinding of detectApprovalImplication(text)) {
    findings.push(approvalFinding);
  }
  return findings;
}

export function sanitizeGuideRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const clean = {};
  for (const [key, value] of Object.entries(record)) {
    if (!RESTRICTED_FIELD_SET.has(key.toLowerCase())) {
      clean[key] = value;
    }
  }
  return clean;
}

export function validateGuideRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object'] };
  }

  for (const key of Object.keys(record)) {
    if (RESTRICTED_FIELD_SET.has(key.toLowerCase())) {
      errors.push(`Restricted or disallowed field present: ${key}`);
    }
  }

  if (!record.id || typeof record.id !== 'string') errors.push('Missing string id');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing string title');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction');
  }
  if (!record.topic || typeof record.topic !== 'string') errors.push('Missing topic');
  if (!isOfficialPublicUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an official public https:// URL');
  }

  const published = parseIsoDate(record.publishedDate);
  const effective = parseIsoDate(record.effectiveDate);
  const verified = parseIsoDate(record.lastVerifiedDate);
  const linkChecked = parseIsoDate(record.lastLinkCheckedDate);

  if (!published) errors.push('Invalid publishedDate (expected YYYY-MM-DD)');
  if (!effective) errors.push('Invalid effectiveDate (expected YYYY-MM-DD)');
  if (!verified) errors.push('Invalid lastVerifiedDate (expected YYYY-MM-DD)');
  if (!linkChecked) errors.push('Invalid lastLinkCheckedDate (expected YYYY-MM-DD)');

  if (published && effective && effective.getTime() < published.getTime()) {
    errors.push('effectiveDate cannot precede publishedDate');
  }

  const approvalFindings = detectApprovalImplication(record);
  for (const finding of approvalFindings) {
    if (!errors.includes(finding)) {
      errors.push(finding);
    }
  }

  const textFields = [record.title, record.summary, record.confirmationReason];
  for (const fieldValue of textFields) {
    if (typeof fieldValue === 'string') {
      for (const rule of RESTRICTED_TEXT_RULES) {
        if (rule.pattern.test(fieldValue)) {
          errors.push(`Restricted detail pattern in text: ${rule.label}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function resolveJurisdictionGuide(
  records = [],
  jurisdictionId = 'all',
  asOfDate = CATALOG_LAST_REVIEWED
) {
  const safeRecords = Array.isArray(records) ? records.filter(Boolean) : [];
  if (jurisdictionId === 'all' || jurisdictionId === 'IN-UNION') {
    const stateSpecific = safeRecords.filter(
      (r) => jurisdictionId === 'all' && r.jurisdiction !== 'IN-UNION'
    );
    const nationalBaseline = safeRecords.filter((r) => r.jurisdiction === 'IN-UNION');
    return {
      jurisdictionId,
      stateSpecific,
      nationalBaseline,
      stateRuleCoverage:
        jurisdictionId === 'IN-UNION' ? 'national-only' : 'all-jurisdictions',
      directConfirmationCount: safeRecords.filter(
        (r) => evaluateConfirmationRequirement(r, asOfDate).required
      ).length,
    };
  }

  const stateSpecific = safeRecords.filter((r) => r.jurisdiction === jurisdictionId);
  const nationalBaseline = safeRecords.filter((r) => r.jurisdiction === 'IN-UNION');
  const hasPrisonProcedure = stateSpecific.some(
    (r) => r.topic === 'visitor-procedures'
  );

  let stateRuleCoverage = 'baseline-only';
  if (hasPrisonProcedure) {
    stateRuleCoverage = 'has-state-portal';
  } else if (stateSpecific.length > 0) {
    stateRuleCoverage = 'partial-direct-confirmation';
  }

  return {
    jurisdictionId,
    stateSpecific,
    nationalBaseline,
    stateRuleCoverage,
    directConfirmationCount: [...stateSpecific, ...nationalBaseline].filter(
      (r) => evaluateConfirmationRequirement(r, asOfDate).required
    ).length,
  };
}

export function filterGuideRecords(
  records = [],
  filters = {},
  asOfDate = CATALOG_LAST_REVIEWED
) {
  const {
    jurisdiction = 'all',
    topic = 'all',
    confirmationFilter = 'all',
    linkHealthFilter = 'all',
    onlyStale = false,
    query = '',
  } = filters;

  const q = query.trim().toLowerCase();

  return records.filter((record) => {
    if (!record) return false;
    if (
      jurisdiction !== 'all' &&
      record.jurisdiction !== jurisdiction &&
      record.jurisdiction !== 'IN-UNION'
    ) {
      return false;
    }
    if (topic !== 'all' && record.topic !== topic) {
      return false;
    }
    if (confirmationFilter !== 'all') {
      const confirmation = evaluateConfirmationRequirement(record, asOfDate);
      if (confirmationFilter === 'required' && !confirmation.required) return false;
      if (confirmationFilter === 'general' && confirmation.required) return false;
    }
    if (linkHealthFilter === 'flagged') {
      if (!evaluateLinkStatus(record, asOfDate).flagged) return false;
    }
    if (onlyStale && evaluateFreshness(record, asOfDate).status !== 'stale') {
      return false;
    }
    if (q) {
      const haystack = [
        record.title,
        record.summary,
        record.jurisdiction,
        record.topic,
        record.officialAuthority,
        record.sourceTitle,
        record.confirmationReason,
        ...(Array.isArray(record.tags) ? record.tags : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function normalizeGuidePayload(payload, asOfDate = CATALOG_LAST_REVIEWED) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.records)) {
    return {
      records: [],
      rejectedCount: 0,
      staleCount: 0,
      outdatedLinkCount: 0,
      directConfirmationCount: 0,
      error: 'Invalid source payload: expected an object containing a records array.',
    };
  }

  const validRecords = [];
  let rejectedCount = 0;

  for (const raw of payload.records) {
    const check = validateGuideRecord(raw);
    if (!check.valid) {
      rejectedCount += 1;
      continue;
    }
    validRecords.push(sanitizeGuideRecord(raw));
  }

  const staleCount = validRecords.filter(
    (r) => evaluateFreshness(r, asOfDate).status === 'stale'
  ).length;
  const outdatedLinkCount = validRecords.filter(
    (r) => evaluateLinkStatus(r, asOfDate).flagged
  ).length;
  const directConfirmationCount = validRecords.filter(
    (r) => evaluateConfirmationRequirement(r, asOfDate).required
  ).length;

  return {
    records: validRecords,
    rejectedCount,
    staleCount,
    outdatedLinkCount,
    directConfirmationCount,
    error: null,
  };
}

export function buildGuideSummaryText({
  asOfDate = CATALOG_LAST_REVIEWED,
  jurisdictionLabel = 'All jurisdictions',
  records = [],
  completedChecklistLabels = [],
}) {
  const lines = [
    'Prison Visitor Procedure & Legal Communication Information Guide',
    `Catalog reference date: ${asOfDate}`,
    `Selected jurisdiction: ${jurisdictionLabel}`,
    '',
    'IMPORTANT NON-APPROVAL NOTICE',
    'This guide provides public official reference information only.',
    'It does NOT submit, schedule, confirm, or approve any prison visit request.',
    'No restricted facility details, prisoner identities, or personal ID numbers are included.',
    '',
    'OFFICIAL SOURCES, UPDATE DATES & CONFIRMATION REQUIREMENTS',
    '----------------------------------------------------------',
  ];

  for (const record of records) {
    const freshness = evaluateFreshness(record, asOfDate);
    const link = evaluateLinkStatus(record, asOfDate);
    const confirmation = evaluateConfirmationRequirement(record, asOfDate);

    lines.push(`* ${record.title} [${record.jurisdiction} | ${record.topic}]`);
    lines.push(`  Authority: ${record.officialAuthority}`);
    lines.push(`  Official URL: ${record.sourceUrl}`);
    lines.push(
      `  Published: ${record.publishedDate} | Effective: ${record.effectiveDate} | Last verified: ${record.lastVerifiedDate} (${freshness.status}) | Link checked: ${record.lastLinkCheckedDate} (${link.status})`
    );
    if (link.flagged) {
      lines.push(`  LINK CHECK WARNING: ${link.reason}`);
    }
    if (confirmation.required) {
      lines.push(`  DIRECT CONFIRMATION REQUIRED: ${confirmation.reason}`);
      lines.push(`  Confirm via: ${confirmation.channel}`);
    }
    lines.push('');
  }

  if (completedChecklistLabels.length > 0) {
    lines.push('PRE-VISIT READINESS CHECKLIST');
    lines.push('-----------------------------');
    for (const label of completedChecklistLabels) {
      lines.push(`[x] ${label}`);
    }
    lines.push('');
  }

  lines.push('INTENTIONALLY EXCLUDED INFORMATION');
  lines.push('----------------------------------');
  for (const item of EXCLUDED_ITEMS) {
    lines.push(`- ${item.title}`);
  }

  return lines.join('\n');
}
