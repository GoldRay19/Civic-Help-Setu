/**
 * Core Domain Service for the City Bus Depot Vehicle Fitness and
 * Preventive Maintenance Disclosure Portal (#6232).
 *
 * Responsibilities:
 * - Strict ISO date parsing & exact staleness boundary calculation (>180d default)
 * - Depot indexing & filtering by transport authority, service region, status, and former/renamed names
 * - Depot renaming resolution & fleet-transfer history (with double-count warnings)
 * - Maintenance notice revision & supersession lineage tracking
 * - Strict gating of accessible bus availability (only when current, non-stale, non-conflicting official data supports it)
 * - PII, credential, and vehicle/depot security vulnerability blocking
 * - Jurisdiction-specific routing to official authority grievance channels (zero invented contacts)
 * - Strict separation between official fleet-level disclosures and individual citizen defect reports
 * - Printable plain-text & structured depot contact / complaint summary builder
 * - Resilient source retrieval wrapper returning explicit ready / empty / error / unavailable states
 */

import {
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  DEFECT_CATEGORIES,
  NON_SECURITY_DISCLOSURE_POLICY,
  RECURRING_FREQUENCIES,
  SOURCE_FEED_STATES,
  SOURCE_RECORD_STATUSES,
} from '../data/busDepotFitnessModels.js';
import {
  INITIAL_DEPOT_RECORDS,
  INITIAL_DISRUPTION_NOTICES,
  INITIAL_FLEET_TRANSFERS,
  PORTAL_REFERENCE_DATE_ISO,
} from '../data/busDepotFitnessData.js';
import {
  safeHttpUrl,
  safeMailtoHref,
  safeTelHref,
  sanitizePlainText,
} from '../utils/safeContent.js';

export const MAX_REPORT_DESCRIPTION_LENGTH = 600;
export const MAX_ROUTE_LABEL_LENGTH = 100;

const CREDENTIAL_PATTERNS = [
  { code: 'JWT_TOKEN', label: 'JWT or bearer token', regex: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/i },
  { code: 'CREDENTIAL_SECRET', label: 'password, PIN, OTP, or API secret', regex: /\b(password|passcode|pin\s*code|otp|api[_-]?key|secret[_-]?key|auth[_-]?token|bearer\s+[A-Za-z0-9._-]+)\b/i },
  { code: 'PRIVATE_KEY', label: 'private key material', regex: /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----/i },
];

const PII_PATTERNS = [
  { code: 'EMAIL', label: 'email address', regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { code: 'PHONE', label: 'phone number', regex: /(?:\+?91[\s-]?)?[6-9]\d{9}\b/ },
  { code: 'AADHAAR', label: '12-digit Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { code: 'STAFF_OR_PERSONAL_ID', label: 'personal ID, pass number, or driver/conductor name', regex: /\b(pass\s*no|smart\s*card\s*id|ticket\s*id|aadhaar|voter\s*id|driver\s*name|conductor\s*name|badge\s*no|employee\s*id)\b/i },
  { code: 'HOME_ADDRESS', label: 'home or flat address', regex: /\b(flat\s*no|house\s*no|h\.?\s*no|door\s*no|my\s*home\s*address)\b/i },
];

const SECURITY_VULNERABILITY_PATTERNS = [
  { code: 'SECURITY_BLIND_SPOT', label: 'security camera blind spot or gate bypass detail', regex: /\b(cctv\s*blind\s*spot|camera\s*blind\s*spot|unmonitored\s*gate|fence\s*gap|gate\s*code|padlock\s*code|key\s*cabinet|key\s*location|alarm\s*bypass|immobilizer\s*bypass)\b/i },
  { code: 'LIVE_OPERATIONAL_VULNERABILITY', label: 'live shift handover or unmanned vault schedule', regex: /\b(unmanned\s*depot|no\s*guard\s*at|guard\s*shift\s*change|fuel\s*vault\s*code|charging\s*bay\s*code|master\s*key|live\s*gps\s*ping)\b/i },
  { code: 'VEHICLE_SECURITY_ID', label: 'VIN/chassis number or embedded security tracker identifier', regex: /\b(vin\s*[:#]?\s*[A-HJ-NPR-Z0-9]{11,17}|chassis\s*(?:no|number)\s*[:#]?\s*[A-Z0-9-]{8,}|gps\s*imei|tracker\s*id)\b/i },
  { code: 'EXACT_COORDINATES', label: 'exact GPS coordinates', regex: /\b-?\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b/ },
];

/**
 * Strictly parses YYYY-MM-DD into a UTC Date object. Rejects impossible calendar dates
 * (e.g. 2026-02-30 or 2026-13-01) and returns null for missing/invalid input.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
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
  return date;
}

/**
 * Computes signed whole days from `earlierIso` to `laterIso` (UTC).
 * Returns null if either date is invalid.
 */
export function daysBetweenIso(earlierIso, laterIso = PORTAL_REFERENCE_DATE_ISO) {
  const start = parseIsoDate(earlierIso);
  const end = parseIsoDate(laterIso);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

/**
 * Evaluates record freshness and explicit provenance completeness.
 * Boundary rule: age > thresholdDays is stale; age === thresholdDays is still fresh.
 */
export function evaluateRecordFreshness(record, todayIso = PORTAL_REFERENCE_DATE_ISO) {
  const thresholdDays =
    typeof record?.stalenessThresholdDays === 'number' && record.stalenessThresholdDays > 0
      ? record.stalenessThresholdDays
      : DEFAULT_STALENESS_THRESHOLD_DAYS;

  const officialSourceUrl = safeHttpUrl(record?.officialSourceUrl || '');
  const publishedDate = parseIsoDate(record?.publishedAt);
  const effectiveDate = parseIsoDate(record?.effectiveDate);
  const verifiedDate = parseIsoDate(record?.lastVerifiedAt);
  const ageDays = verifiedDate ? daysBetweenIso(record.lastVerifiedAt, todayIso) : null;

  const isFutureVerified = ageDays !== null && ageDays < 0;
  const isStale = ageDays !== null && ageDays > thresholdDays;
  const isConflicting = record?.dataDisclosureStatus === SOURCE_RECORD_STATUSES.CONFLICTING || record?.status === SOURCE_RECORD_STATUSES.CONFLICTING;
  const isSuperseded = record?.dataDisclosureStatus === SOURCE_RECORD_STATUSES.SUPERSEDED || record?.status === SOURCE_RECORD_STATUSES.SUPERSEDED;
  const isUnavailable =
    record?.dataDisclosureStatus === SOURCE_RECORD_STATUSES.UNAVAILABLE ||
    record?.status === SOURCE_RECORD_STATUSES.UNAVAILABLE ||
    !officialSourceUrl;

  const missingFields = [];
  if (!officialSourceUrl) missingFields.push('officialSourceUrl');
  if (!publishedDate) missingFields.push('publishedAt');
  if (!effectiveDate) missingFields.push('effectiveDate');
  if (!verifiedDate) missingFields.push('lastVerifiedAt');

  let effectiveStatus = record?.dataDisclosureStatus || record?.status || SOURCE_RECORD_STATUSES.CURRENT;
  if (isSuperseded) {
    effectiveStatus = SOURCE_RECORD_STATUSES.SUPERSEDED;
  } else if (isConflicting) {
    effectiveStatus = SOURCE_RECORD_STATUSES.CONFLICTING;
  } else if (isUnavailable) {
    effectiveStatus = SOURCE_RECORD_STATUSES.UNAVAILABLE;
  } else if (isStale || record?.dataDisclosureStatus === SOURCE_RECORD_STATUSES.STALE || record?.status === SOURCE_RECORD_STATUSES.STALE) {
    effectiveStatus = SOURCE_RECORD_STATUSES.STALE;
  } else if (isFutureVerified) {
    effectiveStatus = SOURCE_RECORD_STATUSES.CONFLICTING;
  }

  return {
    effectiveStatus,
    officialSourceUrl: officialSourceUrl || null,
    ageDays,
    thresholdDays,
    isStale: effectiveStatus === SOURCE_RECORD_STATUSES.STALE,
    isConflicting: effectiveStatus === SOURCE_RECORD_STATUSES.CONFLICTING,
    isSuperseded: effectiveStatus === SOURCE_RECORD_STATUSES.SUPERSEDED,
    isUnavailable: effectiveStatus === SOURCE_RECORD_STATUSES.UNAVAILABLE,
    isFutureVerified,
    missingFields,
    hasCompleteProvenance: missingFields.length === 0 && !isFutureVerified,
  };
}

/**
 * Indexes depots cleanly by transport authority and service region.
 */
export function indexDepotsByAuthorityAndRegion(depots = INITIAL_DEPOT_RECORDS) {
  const byAuthority = {};
  const byRegion = {};
  const authorities = new Map();
  const regions = new Set();

  for (const depot of depots) {
    if (!depot?.id) continue;
    if (!byAuthority[depot.authorityId]) byAuthority[depot.authorityId] = [];
    byAuthority[depot.authorityId].push(depot);
    authorities.set(depot.authorityId, {
      id: depot.authorityId,
      name: depot.authorityName,
      shortCode: depot.authorityShortCode,
      jurisdiction: depot.jurisdiction,
    });

    if (!byRegion[depot.serviceRegion]) byRegion[depot.serviceRegion] = [];
    byRegion[depot.serviceRegion].push(depot);
    regions.add(depot.serviceRegion);
  }

  return {
    byAuthority,
    byRegion,
    authorityOptions: [...authorities.values()].sort((a, b) => a.name.localeCompare(b.name)),
    regionOptions: [...regions].sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Resolves a depot by canonical ID, depot code, current name, or former/renamed name.
 */
export function resolveDepotByAliasOrId(query, depots = INITIAL_DEPOT_RECORDS) {
  if (typeof query !== 'string' || !query.trim()) return null;
  const needle = query.trim().toLowerCase();

  for (const depot of depots) {
    if (
      depot.id.toLowerCase() === needle ||
      depot.depotCode.toLowerCase() === needle ||
      depot.name.toLowerCase() === needle
    ) {
      return { depot, matchedViaAlias: false, matchedAlias: null };
    }
    const formerMatch = (depot.formerNames || []).find((alias) => alias.toLowerCase() === needle);
    if (formerMatch) {
      return { depot, matchedViaAlias: true, matchedAlias: formerMatch };
    }
  }
  return null;
}

/**
 * Filters and sorts depot disclosures across authority, region, status, accessible-data gate,
 * and free-text search (including former/renamed names and corridors).
 */
export function filterDepots(
  depots = INITIAL_DEPOT_RECORDS,
  {
    authorityId = 'all',
    serviceRegion = 'all',
    status = 'all',
    searchQuery = '',
    onlyVerifiedAccessible = false,
    sortBy = 'name',
  } = {},
  todayIso = PORTAL_REFERENCE_DATE_ISO
) {
  const needle = sanitizePlainText(searchQuery, { max: 120, multiline: false }).toLowerCase();

  const enriched = depots.map((depot) => {
    const freshness = evaluateRecordFreshness(depot, todayIso);
    const accessible = getVerifiedAccessibleBusAvailability(depot, todayIso);
    const matchedFormerName = needle
      ? (depot.formerNames || []).find((alias) => alias.toLowerCase().includes(needle)) || null
      : null;
    return { depot, freshness, accessible, matchedFormerName };
  });

  const filtered = enriched.filter(({ depot, freshness, accessible, matchedFormerName }) => {
    if (authorityId !== 'all' && depot.authorityId !== authorityId) return false;
    if (serviceRegion !== 'all' && depot.serviceRegion !== serviceRegion) return false;
    if (status !== 'all' && freshness.effectiveStatus !== status) return false;
    if (onlyVerifiedAccessible && !accessible.isSupported) return false;

    if (needle) {
      const haystack = [
        depot.name,
        depot.depotCode,
        depot.authorityName,
        depot.authorityShortCode,
        depot.jurisdiction,
        depot.serviceRegion,
        depot.city,
        ...(depot.corridorsServed || []),
        ...(depot.formerNames || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(needle) && !matchedFormerName) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sortBy === 'recently_verified') {
      const da = parseIsoDate(a.depot.lastVerifiedAt)?.getTime() ?? -1;
      const db = parseIsoDate(b.depot.lastVerifiedAt)?.getTime() ?? -1;
      return db - da;
    }
    if (sortBy === 'region') {
      return a.depot.serviceRegion.localeCompare(b.depot.serviceRegion) || a.depot.name.localeCompare(b.depot.name);
    }
    if (sortBy === 'authority') {
      return a.depot.authorityName.localeCompare(b.depot.authorityName) || a.depot.name.localeCompare(b.depot.name);
    }
    return a.depot.name.localeCompare(b.depot.name);
  });

  return filtered;
}

/**
 * Strict gate: accessible bus availability is shown ONLY when supported by
 * current, valid, non-stale, non-conflicting official source data.
 */
export function getVerifiedAccessibleBusAvailability(depot, todayIso = PORTAL_REFERENCE_DATE_ISO) {
  const info = depot?.accessibleFleet || {};
  const depotFreshness = evaluateRecordFreshness(depot, todayIso);

  if (depotFreshness.isConflicting) {
    return {
      isSupported: false,
      status: 'unavailable',
      label: 'Not confirmed (conflicting official notices)',
      reason: info.unavailableReason || 'Conflicting source notices must be resolved before showing accessible availability.',
      disclosedLowFloorCount: null,
      officialSourceUrl: null,
    };
  }

  const sourceUrl = safeHttpUrl(info.officialSourceUrl || '');
  const verifiedAge = info.lastVerifiedAt ? daysBetweenIso(info.lastVerifiedAt, todayIso) : null;
  const threshold = depot?.stalenessThresholdDays ?? DEFAULT_STALENESS_THRESHOLD_DAYS;

  if (!info.supportedByCurrentOfficialData || !sourceUrl || verifiedAge === null) {
    return {
      isSupported: false,
      status: 'unavailable',
      label: 'Unverified — confirm with transport authority',
      reason: info.unavailableReason || 'Current official depot-level accessible bus availability is not available.',
      disclosedLowFloorCount: null,
      officialSourceUrl: sourceUrl || null,
    };
  }

  if (verifiedAge > threshold || verifiedAge < 0) {
    return {
      isSupported: false,
      status: 'stale',
      label: 'Not shown (source data is stale or future-dated)',
      reason: `Accessible-fleet source was last verified ${verifiedAge} days relative to ${todayIso} (threshold: ${threshold} days).`,
      disclosedLowFloorCount: null,
      officialSourceUrl: sourceUrl,
    };
  }

  return {
    isSupported: true,
    status: 'supported',
    label:
      typeof info.disclosedLowFloorCount === 'number'
        ? `${info.disclosedLowFloorCount} low-floor/accessible buses (per official disclosure)`
        : 'Policy reference linked (exact live depot count not disclosed)',
    reason: info.disclosedAccessibleShareNote || 'Backed by a dated, verified official source link.',
    disclosedLowFloorCount:
      typeof info.disclosedLowFloorCount === 'number' ? info.disclosedLowFloorCount : null,
    officialSourceUrl: sourceUrl,
    publishedAt: info.publishedAt ?? null,
    lastVerifiedAt: info.lastVerifiedAt,
  };
}

/**
 * Resolves the full amendment/supersession lineage for a maintenance notice or disruption notice.
 */
export function getNoticeLineage(noticeId, notices = INITIAL_DISRUPTION_NOTICES) {
  const byId = new Map(notices.map((n) => [n.id, n]));
  const current = byId.get(noticeId);
  if (!current) return { current: null, supersedes: [], replacedBy: null, hasCycle: false };

  const supersedes = [];
  const seen = new Set([current.id]);
  let hasCycle = false;
  let cursorId = current.supersedesNoticeId || current.supersedesId || null;

  while (cursorId) {
    if (seen.has(cursorId)) {
      hasCycle = true;
      break;
    }
    const prev = byId.get(cursorId);
    if (!prev) break;
    seen.add(prev.id);
    supersedes.push(prev);
    cursorId = prev.supersedesNoticeId || prev.supersedesId || null;
  }

  let replacedBy = null;
  const seenForward = new Set([current.id]);
  let forwardId = current.supersededByNoticeId || current.supersededById || null;
  while (forwardId) {
    if (seenForward.has(forwardId)) {
      hasCycle = true;
      break;
    }
    const next = byId.get(forwardId);
    if (!next) break;
    seenForward.add(next.id);
    replacedBy = next;
    forwardId = next.supersededByNoticeId || next.supersededById || null;
  }

  return { current, supersedes, replacedBy, hasCycle };
}

/**
 * Returns fleet transfers linked to a depot (or all transfers) with active/scheduled status
 * and an explicit non-double-counting notice.
 */
export function getFleetTransfersForDepot(
  depotId = null,
  transfers = INITIAL_FLEET_TRANSFERS,
  todayIso = PORTAL_REFERENCE_DATE_ISO
) {
  const today = parseIsoDate(todayIso);
  return transfers
    .filter((t) => !depotId || t.fromDepotId === depotId || t.toDepotId === depotId)
    .map((transfer) => {
      const effective = parseIsoDate(transfer.effectiveDate);
      const direction =
        depotId && transfer.fromDepotId === depotId
          ? 'outgoing'
          : depotId && transfer.toDepotId === depotId
            ? 'incoming'
            : 'inter_depot';
      const timing =
        effective && today && effective.getTime() > today.getTime() ? 'scheduled' : 'effective';
      return { ...transfer, direction, timing };
    });
}

/**
 * Scans free-text input or report objects for credentials, PII, and security/operational vulnerabilities.
 */
export function detectProhibitedDepotPortalData(input) {
  const findings = [];
  const seen = new Set();

  const scanString = (text, fieldName) => {
    if (typeof text !== 'string' || !text.trim()) return;
    const ruleSets = [
      { rules: CREDENTIAL_PATTERNS, category: 'credential' },
      { rules: PII_PATTERNS, category: 'pii' },
      { rules: SECURITY_VULNERABILITY_PATTERNS, category: 'security' },
    ];
    for (const { rules, category } of ruleSets) {
      for (const rule of rules) {
        if (rule.regex.test(text)) {
          const key = `${rule.code}:${fieldName}`;
          if (!seen.has(key)) {
            seen.add(key);
            findings.push({
              code: rule.code,
              category,
              field: fieldName,
              message: `Remove ${rule.label} from "${fieldName}". Do not enter personal identifiers, credentials, or depot/vehicle security vulnerabilities.`,
            });
          }
        }
      }
    }
  };

  const walk = (val, fieldName = 'input', depth = 0) => {
    if (depth > 4 || val === null || val === undefined) return;
    if (typeof val === 'string') {
      scanString(val, fieldName);
      return;
    }
    if (Array.isArray(val)) {
      val.forEach((item, idx) => walk(item, `${fieldName}[${idx}]`, depth + 1));
      return;
    }
    if (typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        if (/^(password|token|secret|otp|aadhaar|pan|email|phone|mobile|fullName|homeAddress|vin|chassisNo)$/i.test(k) && v) {
          findings.push({
            code: 'FORBIDDEN_FIELD',
            category: /^(password|token|secret|otp)$/i.test(k) ? 'credential' : /^(vin|chassisNo)$/i.test(k) ? 'security' : 'pii',
            field: k,
            message: `Field "${k}" is not accepted by this public portal.`,
          });
        } else if (!/^(officialSourceUrl|officialPortalUrl|grievancePortalUrl|sourceUrl|url)$/i.test(k)) {
          walk(v, k, depth + 1);
        }
      }
    }
  };

  walk(input);

  return {
    hasProhibited: findings.length > 0,
    hasCredential: findings.some((f) => f.category === 'credential'),
    hasPii: findings.some((f) => f.category === 'pii'),
    hasSecurityVulnerability: findings.some((f) => f.category === 'security'),
    findings,
    messages: findings.map((f) => f.message),
  };
}

/**
 * Routes a defect report deterministically to the responsible transport authority's
 * verified official grievance channel without inventing missing contacts or SLAs.
 */
export function routeReportToGrievanceChannel(depot) {
  if (!depot) {
    return {
      routed: false,
      channelLabel: 'Authority not selected',
      grievancePortalUrl: null,
      authorityPortalUrl: null,
      helplineHref: null,
      helplineDisplay: null,
      emailHref: null,
      emailDisplay: null,
      fallbackNotice: 'Select a depot or transport authority to identify its official grievance channel.',
      directSubmissionWarning: NON_SECURITY_DISCLOSURE_POLICY.noLiveClaim,
      lastVerifiedAt: null,
    };
  }

  const ch = depot.grievanceChannel || {};
  const grievancePortalUrl = safeHttpUrl(ch.grievancePortalUrl || '');
  const authorityPortalUrl = safeHttpUrl(ch.authorityPortalUrl || depot.officialPortalUrl || '');
  const helplineDisplay = ch.helpline ? sanitizePlainText(ch.helpline, { max: 32, multiline: false }) : null;
  const helplineHref = helplineDisplay ? safeTelHref(helplineDisplay) : '';
  const emailDisplay = ch.email ? sanitizePlainText(ch.email, { max: 120, multiline: false }) : null;
  const emailHref = emailDisplay ? safeMailtoHref(emailDisplay) : '';

  const fallbackNotice = !grievancePortalUrl
    ? authorityPortalUrl
      ? 'No dedicated depot-level grievance URL is recorded. Use the authority main portal, helpline, or email listed below.'
      : 'No verified grievance URL or portal is recorded for this depot. Check your state transport department website.'
    : null;

  return {
    routed: Boolean(grievancePortalUrl || authorityPortalUrl || helplineHref || emailHref),
    authorityName: depot.authorityName,
    jurisdiction: depot.jurisdiction,
    channelLabel: ch.channelLabel || `${depot.authorityShortCode} Official Grievance Channel`,
    grievancePortalUrl: grievancePortalUrl || null,
    authorityPortalUrl: authorityPortalUrl || null,
    helplineDisplay,
    helplineHref: helplineHref || null,
    emailDisplay,
    emailHref: emailHref || null,
    responseTimelineNote:
      ch.responseTimelineNote || 'No resolution SLA is inferred by this portal; verify on the official authority website.',
    fallbackNotice,
    directSubmissionWarning: NON_SECURITY_DISCLOSURE_POLICY.noLiveClaim,
    lastVerifiedAt: ch.lastVerifiedAt || depot.lastVerifiedAt || null,
  };
}

/**
 * Validates and builds an unverified citizen recurring-defect report record.
 * Strictly separated from official fleet-level disclosures.
 */
export function createDefectReportRecord(draft, depots = INITIAL_DEPOT_RECORDS, todayIso = PORTAL_REFERENCE_DATE_ISO) {
  const errors = [];
  const depot = depots.find((d) => d.id === draft?.depotId) || null;
  if (!depot) errors.push('Select a depot and transport authority.');

  const validCategory = DEFECT_CATEGORIES.find((c) => c.id === draft?.categoryId);
  if (!validCategory) errors.push('Select a recurring safety or accessibility defect category.');

  const validFrequency = RECURRING_FREQUENCIES.find((f) => f.id === draft?.frequencyId);
  if (!validFrequency) errors.push('Select how frequently this issue has been observed.');

  const routeLabel = sanitizePlainText(draft?.routeLabel || '', {
    max: MAX_ROUTE_LABEL_LENGTH,
    multiline: false,
  });
  const description = sanitizePlainText(draft?.description || '', {
    max: MAX_REPORT_DESCRIPTION_LENGTH,
    multiline: true,
  });

  if (description.length < 15) {
    errors.push('Describe the recurring issue in at least 15 characters (without personal details or security info).');
  }

  const observedDate = parseIsoDate(draft?.observedDate);
  const today = parseIsoDate(todayIso);
  if (!observedDate) {
    errors.push('Enter a valid observation date (YYYY-MM-DD).');
  } else if (today && observedDate.getTime() > today.getTime()) {
    errors.push('Observation date cannot be in the future.');
  }

  const scan = detectProhibitedDepotPortalData({
    routeLabel,
    description,
    accessibilityNeedNote: draft?.accessibilityNeedNote || '',
  });
  if (scan.hasProhibited) {
    errors.push(...scan.messages);
  }

  if (errors.length > 0) {
    return { ok: false, errors, scan, report: null };
  }

  const routing = routeReportToGrievanceChannel(depot);
  const safeReport = Object.freeze({
    id: `rpt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    recordKind: 'citizen_defect_report_draft',
    verificationStatus: 'unverified_citizen_report',
    disclaimer:
      'Prepared citizen report draft — strictly separate from official fleet-level disclosures and NOT submitted to the transport authority.',
    depotId: depot.id,
    depotName: depot.name,
    depotCode: depot.depotCode,
    authorityId: depot.authorityId,
    authorityName: depot.authorityName,
    jurisdiction: depot.jurisdiction,
    categoryId: validCategory.id,
    categoryLabel: validCategory.label,
    frequencyId: validFrequency.id,
    frequencyLabel: validFrequency.label,
    routeLabel: routeLabel || 'Not specified',
    observedDate: draft.observedDate,
    description,
    createdAt: todayIso,
    routing,
  });

  return { ok: true, errors: [], scan, report: safeReport };
}

/**
 * Builds a clean, printable, PII-free plain-text depot contact and complaint summary.
 */
export function buildPrintableDepotSummary(depot, report = null, todayIso = PORTAL_REFERENCE_DATE_ISO) {
  if (!depot) return 'No depot selected.';
  const freshness = evaluateRecordFreshness(depot, todayIso);
  const accessible = getVerifiedAccessibleBusAvailability(depot, todayIso);
  const routing = routeReportToGrievanceChannel(depot);

  const lines = [
    'CITY BUS DEPOT CONTACT & COMPLAINT PREPARATION SUMMARY',
    '======================================================',
    `Generated on: ${todayIso}`,
    `Notice: Reference preparation sheet only. Not an official authority filing.`,
    '',
    `Depot: ${depot.name} (${depot.depotCode})`,
    depot.formerNames?.length ? `Former name(s): ${depot.formerNames.join('; ')}` : null,
    `Transport Authority: ${depot.authorityName}`,
    `Jurisdiction: ${depot.jurisdiction} | Service Region: ${depot.serviceRegion}`,
    `Source Status: ${freshness.effectiveStatus.toUpperCase()}`,
    `Official Source URL: ${freshness.officialSourceUrl || 'Unavailable'}`,
    `Published Date: ${depot.publishedAt || 'Not disclosed'}`,
    `Effective Date: ${depot.effectiveDate || 'Not disclosed'}`,
    `Last Verified Date: ${depot.lastVerifiedAt || 'Not verified'}`,
    `Accessible Bus Status: ${accessible.label}`,
    '',
    'OFFICIAL GRIEVANCE CHANNEL',
    '--------------------------',
    `Channel: ${routing.channelLabel}`,
    `Grievance Portal: ${routing.grievancePortalUrl || 'Not recorded — check authority portal'}`,
    `Authority Website: ${routing.authorityPortalUrl || 'Unavailable'}`,
    `Helpline: ${routing.helplineDisplay || 'Not recorded'}`,
    `Email: ${routing.emailDisplay || 'Not recorded'}`,
    `Timeline Note: ${routing.responseTimelineNote}`,
  ].filter((line) => line !== null);

  if (report) {
    lines.push(
      '',
      'PREPARED CITIZEN REPORT SUMMARY (UNVERIFIED — DO NOT INCLUDE PII)',
      '-----------------------------------------------------------------',
      `Draft ID: ${report.id}`,
      `Category: ${report.categoryLabel}`,
      `Frequency: ${report.frequencyLabel}`,
      `Route / Corridor: ${report.routeLabel}`,
      `Observation Date: ${report.observedDate}`,
      `Summary: ${report.description}`,
      `Note: ${report.disclaimer}`
    );
  }

  lines.push(
    '',
    'SECURITY & PRIVACY REMINDER',
    '---------------------------',
    NON_SECURITY_DISCLOSURE_POLICY.summary
  );

  return lines.join('\n');
}

/**
 * Simulated / pluggable source loader exposing explicit ready, empty, error, and unavailable states.
 */
export function resolveSourceFeedState({
  mode = SOURCE_FEED_STATES.READY,
  depots = INITIAL_DEPOT_RECORDS,
  disruptions = INITIAL_DISRUPTION_NOTICES,
  transfers = INITIAL_FLEET_TRANSFERS,
} = {}) {
  if (mode === SOURCE_FEED_STATES.LOADING) {
    return {
      state: SOURCE_FEED_STATES.LOADING,
      depots: [],
      disruptions: [],
      transfers: [],
      message: 'Checking published depot fitness and preventive maintenance notices…',
      errorCode: null,
    };
  }
  if (mode === SOURCE_FEED_STATES.ERROR) {
    return {
      state: SOURCE_FEED_STATES.ERROR,
      depots: [],
      disruptions: [],
      transfers: [],
      message:
        'Could not retrieve the disclosure feed. Retry loading, or verify notices directly on the official authority portals below.',
      errorCode: 'SOURCE_RETRIEVAL_FAILED',
    };
  }
  if (mode === SOURCE_FEED_STATES.UNAVAILABLE) {
    return {
      state: SOURCE_FEED_STATES.UNAVAILABLE,
      depots: [],
      disruptions: [],
      transfers: [],
      message:
        'Live depot disclosure feeds are not connected to Civic Help Setu. Use the verified official authority links to check current filings.',
      errorCode: 'LIVE_FEED_UNAVAILABLE',
    };
  }
  if (!depots || depots.length === 0) {
    return {
      state: SOURCE_FEED_STATES.EMPTY,
      depots: [],
      disruptions: [],
      transfers: [],
      message: 'No bus depot disclosures are currently published in this view.',
      errorCode: null,
    };
  }
  return {
    state: SOURCE_FEED_STATES.READY,
    depots,
    disruptions,
    transfers,
    message: '',
    errorCode: null,
  };
}
