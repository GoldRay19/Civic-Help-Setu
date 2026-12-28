/**
 * Pure domain logic for the Public District Legal Aid Panel Lawyer Availability and Referral Feedback Directory (#5229).
 *
 * Responsibilities:
 * - Safe URL validation (http/https only, no embedded credentials)
 * - Schema & provenance validation
 * - Date-boundary freshness evaluation (current / stale / expired / future_effective / missing / invalid)
 * - Link-health status evaluation
 * - District boundary change & alias resolution (before/on/after effective date)
 * - Facility filtering with strict exclusion of private advertising
 * - Panel roster version history diffing (no personal advocate details)
 * - Referral procedure & feedback route tracking
 * - Private note privacy enforcement (never persisted to public view)
 * - Stale contact reporting & source expiry tracking
 * - Resilient async directory loader supporting loading / ready / empty / stale / error / unavailable
 * - Sensitive input detection (warns without persisting or uploading)
 */

import {
  CAMP_STATUS,
  DEFAULT_REFERENCE_DATE,
  DIRECTORY_STALE_AFTER_DAYS,
  LINK_HEALTH_STATUS,
  LISTING_TYPES,
  ROSTER_STALE_AFTER_DAYS,
} from './data.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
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

export function diffDaysUtc(fromIso, toIso) {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export function safeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function validateDirectoryRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing string id');
  if (!record.name || typeof record.name !== 'string') errors.push('Missing facility name');
  if (!record.stateCode || typeof record.stateCode !== 'string') errors.push('Missing stateCode');
  if (!record.district || typeof record.district !== 'string') errors.push('Missing district');
  if (record.listingType !== LISTING_TYPES.OFFICIAL_PANEL_LISTING) {
    errors.push('Non-official or private advertising record rejected from official directory');
  }
  if (!safeHttpUrl(record.sourceUrl)) {
    errors.push('Invalid or missing safe http(s) sourceUrl');
  }
  if (!parseIsoDate(record.publicationDate)) errors.push('Invalid or missing publicationDate');
  if (!parseIsoDate(record.effectiveDate)) errors.push('Invalid or missing effectiveDate');
  if (!parseIsoDate(record.lastVerifiedDate)) errors.push('Invalid or missing lastVerifiedDate');
  if (record.effectiveTo !== null && record.effectiveTo !== undefined && !parseIsoDate(record.effectiveTo)) {
    errors.push('Invalid effectiveTo date');
  }
  // Referral procedure must be a string if present
  if (record.referralProcedure !== undefined && typeof record.referralProcedure !== 'string') {
    errors.push('referralProcedure must be a string if present');
  }
  // Feedback route must be a string if present
  if (record.feedbackRoute !== undefined && typeof record.feedbackRoute !== 'string') {
    errors.push('feedbackRoute must be a string if present');
  }
  // Private notes must be null, string, or valid object if present
  if (record.privateNotes !== undefined && record.privateNotes !== null && typeof record.privateNotes !== 'object') {
    errors.push('privateNotes must be null, string, or object if present');
  }
  // conflictNotes must be null or string if present
  if (record.conflictNotes !== undefined && record.conflictNotes !== null && typeof record.conflictNotes !== 'string') {
    errors.push('conflictNotes must be null or string if present');
  }
  // supersedes/supersededBy must be null or string (id ref) if present
  if (record.supersedes !== undefined && record.supersedes !== null && typeof record.supersedes !== 'string') {
    errors.push('supersedes must be null or string if present');
  }
  if (record.supersededBy !== undefined && record.supersededBy !== null && typeof record.supersededBy !== 'string') {
    errors.push('supersededBy must be null or string if present');
  }
  // serviceCategories must be array if present
  if (record.serviceCategories !== undefined && !Array.isArray(record.serviceCategories)) {
    errors.push('serviceCategories must be an array if present');
  }
  return { valid: errors.length === 0, errors };
}

export function parseDirectoryRecords(rawList) {
  if (!Array.isArray(rawList)) {
    return { records: [], rejected: [{ index: -1, errors: ['Dataset must be an array'] }] };
  }
  const records = [];
  const rejected = [];
  rawList.forEach((item, index) => {
    const result = validateDirectoryRecord(item);
    if (result.valid) {
      records.push(item);
    } else {
      rejected.push({ index, id: item?.id || null, errors: result.errors });
    }
  });
  return { records, rejected };
}

export function evaluateFreshness(
  { effectiveDate, effectiveTo = null, lastVerifiedDate },
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DIRECTORY_STALE_AFTER_DAYS,
) {
  const ref = parseIsoDate(referenceDate);
  if (!ref) {
    return { state: 'invalid_reference', ageDays: null, label: 'Invalid reference date', isOutdated: true };
  }

  if (!lastVerifiedDate || !effectiveDate) {
    return { state: 'missing_date', ageDays: null, label: 'Verification date missing', isOutdated: true };
  }

  const verifiedDt = parseIsoDate(lastVerifiedDate);
  const effDt = parseIsoDate(effectiveDate);
  const endDt = effectiveTo ? parseIsoDate(effectiveTo) : null;

  if (!verifiedDt || !effDt || (effectiveTo && !endDt)) {
    return { state: 'invalid_date', ageDays: null, label: 'Invalid provenance date', isOutdated: true };
  }

  if (effDt.getTime() > ref.getTime()) {
    return {
      state: 'future_effective',
      ageDays: diffDaysUtc(lastVerifiedDate, referenceDate),
      label: `Upcoming (effective ${effectiveDate})`,
      isOutdated: false,
    };
  }

  if (endDt && endDt.getTime() < ref.getTime()) {
    return {
      state: 'expired',
      ageDays: diffDaysUtc(lastVerifiedDate, referenceDate),
      label: `Expired on ${effectiveTo}`,
      isOutdated: true,
    };
  }

  const ageDays = diffDaysUtc(lastVerifiedDate, referenceDate);
  if (ageDays > staleAfterDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays} days since verification)`,
      isOutdated: true,
    };
  }

  return {
    state: 'current',
    ageDays,
    label: `Verified (${ageDays === 0 ? 'today' : `${ageDays}d ago`})`,
    isOutdated: false,
  };
}

export function evaluateLinkHealth(linkHealth) {
  const status = linkHealth?.status || LINK_HEALTH_STATUS.UNCHECKED;
  const map = {
    [LINK_HEALTH_STATUS.HEALTHY]: { status, flagged: false, label: 'Official link healthy' },
    [LINK_HEALTH_STATUS.REDIRECTED]: { status, flagged: true, label: 'Official link redirects — verify domain' },
    [LINK_HEALTH_STATUS.BROKEN]: { status, flagged: true, label: 'Broken official link (404)' },
    [LINK_HEALTH_STATUS.TIMEOUT]: { status, flagged: true, label: 'Source timed out' },
    [LINK_HEALTH_STATUS.UNAVAILABLE]: { status, flagged: true, label: 'Source unavailable' },
    [LINK_HEALTH_STATUS.UNCHECKED]: { status, flagged: true, label: 'Link health unchecked' },
  };
  return {
    ...(map[status] || map[LINK_HEALTH_STATUS.UNCHECKED]),
    checkedDate: linkHealth?.checkedDate || null,
    httpStatus: linkHealth?.httpStatus ?? null,
    note: linkHealth?.note || '',
  };
}

export function getActiveRosterVersion(facility) {
  const versions = Array.isArray(facility?.rosterVersions) ? facility.rosterVersions : [];
  if (versions.length === 0) return null;
  const active = versions.find((v) => v.status === 'active');
  return active || versions[versions.length - 1];
}

export function evaluateRosterStatus(facility, referenceDate = DEFAULT_REFERENCE_DATE) {
  const active = getActiveRosterVersion(facility);
  if (!active) {
    return { version: null, state: 'missing_roster', isOutdated: true, label: 'No panel roster metadata published' };
  }
  const freshness = evaluateFreshness(active, referenceDate, ROSTER_STALE_AFTER_DAYS);
  return {
    version: active,
    ...freshness,
  };
}

export function diffRosterVersions(previousVersion, nextVersion) {
  const prevCounts = previousVersion?.seatCounts || {};
  const nextCounts = nextVersion?.seatCounts || {};
  const keys = Array.from(new Set([...Object.keys(prevCounts), ...Object.keys(nextCounts)])).sort();

  const changes = [];
  let totalPrevious = 0;
  let totalNext = 0;

  for (const category of keys) {
    const before = Number(prevCounts[category] || 0);
    const after = Number(nextCounts[category] || 0);
    totalPrevious += before;
    totalNext += after;
    const delta = after - before;
    if (delta !== 0 || !(category in prevCounts) || !(category in nextCounts)) {
      changes.push({
        category,
        before,
        after,
        delta,
        changeType:
          !(category in prevCounts) && after > 0
            ? 'added'
            : !(category in nextCounts) && before > 0
              ? 'removed'
              : delta > 0
                ? 'increased'
                : delta < 0
                  ? 'decreased'
                  : 'unchanged',
      });
    }
  }

  return {
    fromVersion: previousVersion?.version || null,
    toVersion: nextVersion?.version || null,
    totalPrevious,
    totalNext,
    totalDelta: totalNext - totalPrevious,
    changes,
    hasChanges: changes.length > 0,
  };
}

export function resolveDistrictBoundary(
  stateCode,
  districtQuery,
  boundaryChanges = [],
  asOfDate = DEFAULT_REFERENCE_DATE,
) {
  const normQuery = String(districtQuery || '').trim().toLowerCase();
  if (!normQuery) return { matched: false, notice: null, resolvedDistrict: '' };

  const ref = parseIsoDate(asOfDate);
  const candidates = boundaryChanges.filter((item) => {
    if (stateCode && stateCode !== 'ALL' && item.stateCode !== stateCode) return false;
    const prevMatch = item.previousDistrict.toLowerCase() === normQuery;
    const aliasMatch = Array.isArray(item.aliases) && item.aliases.some((a) => a.toLowerCase() === normQuery);
    const successorMatch =
      Array.isArray(item.successorDistricts) &&
      item.successorDistricts.some((d) => d.toLowerCase() === normQuery);
    return prevMatch || aliasMatch || successorMatch;
  });

  if (candidates.length === 0) {
    return { matched: false, notice: null, resolvedDistrict: districtQuery };
  }

  const notice = candidates[0];
  const effDt = parseIsoDate(notice.effectiveDate);
  const isEffective = ref && effDt ? ref.getTime() >= effDt.getTime() : true;

  return {
    matched: true,
    isEffective,
    notice,
    resolvedDistrict: isEffective ? notice.redirectTargetDistrict : notice.previousDistrict,
  };
}

export function filterFacilities(
  facilities,
  filters = {},
  boundaryChanges = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const {
    stateCode = 'ALL',
    districtQuery = '',
    serviceCategory = 'ALL',
    language = 'ALL',
    accessibilityFeature = 'ALL',
    outdatedOnly = false,
    flaggedLinksOnly = false,
    searchText = '',
  } = filters;

  const boundary = districtQuery
    ? resolveDistrictBoundary(stateCode, districtQuery, boundaryChanges, referenceDate)
    : { matched: false, notice: null, resolvedDistrict: '' };

  const normQuery = String(searchText || '').trim().toLowerCase();
  const normDistrict = String(districtQuery || '').trim().toLowerCase();
  const resolvedNorm = String(boundary.resolvedDistrict || '').trim().toLowerCase();
  const successorNorms =
    boundary.matched && boundary.isEffective
      ? (boundary.notice.successorDistricts || []).map((d) => d.toLowerCase())
      : [];

  const matched = facilities.filter((facility) => {
    // Hard invariant: never expose private advertising in official panel directory results.
    if (facility.listingType !== LISTING_TYPES.OFFICIAL_PANEL_LISTING) return false;

    if (stateCode !== 'ALL' && facility.stateCode !== stateCode && facility.stateCode !== 'IN') {
      return false;
    }

    if (normDistrict) {
      const fDist = facility.district.toLowerCase();
      const directHit = fDist.includes(normDistrict);
      const resolvedHit = resolvedNorm && fDist.includes(resolvedNorm);
      const successorHit = successorNorms.some((s) => fDist.includes(s));
      if (!directHit && !resolvedHit && !successorHit) return false;
    }

    if (serviceCategory !== 'ALL' && !facility.serviceCategories.includes(serviceCategory)) {
      return false;
    }

    if (language !== 'ALL') {
      const langs = facility.languageSupport?.languages || [];
      const hasLang = langs.some((l) => l.toLowerCase().includes(language.toLowerCase()));
      if (!facility.languageSupport?.published || !hasLang) return false;
    }

    if (accessibilityFeature !== 'ALL') {
      const feats = facility.accessibilitySupport?.features || [];
      if (!facility.accessibilitySupport?.published || !feats.includes(accessibilityFeature)) {
        return false;
      }
    }

    const recFreshness = evaluateFreshness(facility, referenceDate, DIRECTORY_STALE_AFTER_DAYS);
    const rosterFreshness = evaluateRosterStatus(facility, referenceDate);
    if (outdatedOnly && !recFreshness.isOutdated && !rosterFreshness.isOutdated) return false;

    const linkStatus = evaluateLinkHealth(facility.linkHealth);
    if (flaggedLinksOnly && !linkStatus.flagged) return false;

    if (normQuery) {
      const haystack = [
        facility.name,
        facility.state,
        facility.district,
        facility.authorityLevel,
        facility.jurisdictionLabel,
        ...(facility.serviceCategories || []),
        ...(facility.languageSupport?.languages || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normQuery)) return false;
    }

    return true;
  });

  return {
    facilities: matched,
    boundaryResolution: boundary.matched ? boundary : null,
  };
}

export function hasCampChange(camp) {
  if (!camp) return false;
  if (
    camp.status === CAMP_STATUS.VENUE_CHANGED ||
    camp.status === CAMP_STATUS.RESCHEDULED ||
    camp.status === CAMP_STATUS.POSTPONED ||
    camp.status === CAMP_STATUS.CANCELLED
  ) {
    return true;
  }
  return (
    Boolean(camp.originalDate && camp.scheduledDate && camp.originalDate !== camp.scheduledDate) ||
    Boolean(camp.originalVenue && camp.currentVenue && camp.originalVenue !== camp.currentVenue)
  );
}

export function filterMediationCamps(camps, { stateCode = 'ALL', status = 'ALL', changedOnly = false } = {}) {
  return camps.filter((camp) => {
    if (stateCode !== 'ALL' && camp.stateCode !== stateCode) return false;
    if (status !== 'ALL' && camp.status !== status) return false;
    if (changedOnly && !hasCampChange(camp)) return false;
    return true;
  });
}

// SENSITIVE INPUT SCANNING — detect personal identifiers in user search/text
// Patterns mirror the dlsaDirectory but are applied to user‑entered search text only.

const SENSITIVE_PATTERNS = [
  { id: 'aadhaar', label: 'possible Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'possible PAN format', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { id: 'phone', label: 'possible 10-digit phone number', regex: /\b[6-9]\d{9}\b/ },
  { id: 'email', label: 'possible email address', regex: /\b[^\s@]+@[^\s@]+\.[^\s@]+\b/ },
  { id: 'ifsc', label: 'possible bank IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { id: 'secret', label: 'password/OTP/token keyword', regex: /\b(password|otp|bearer\s+[a-z0-9._-]+|api[_-]?key)\b/i },
];

export function scanSensitiveInput(text) {
  const input = String(text || '');
  if (!input.trim()) return { hasSensitiveData: false, findings: [] };
  const findings = SENSITIVE_PATTERNS.filter((p) => p.regex.test(input)).map((p) => ({
    id: p.id,
    label: p.label,
  }));
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// Printable contact card builder — generates plain-text contact card from a facility record
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export function buildPrintableContactCardText(facility, referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshness = evaluateFreshness(facility, referenceDate, DIRECTORY_STALE_AFTER_DAYS);
  const roster = evaluateRosterStatus(facility, referenceDate);
  const link = evaluateLinkHealth(facility.linkHealth);
  const lines = [
    '=== LEGAL AID PANEL OFFICIAL CONTACT CARD ===',
    `Authority: ${facility.name}`,
    `Level: ${facility.authorityLevel} | Jurisdiction: ${facility.state} — ${facility.district}`,
    `Helpline: ${facility.contact?.helpline || '15100 (NALSA Toll-Free)'}`,
    `Local Phone: ${facility.contact?.officePhone || 'Not published — verify on official portal'}`,
    `Address: ${facility.contact?.address || 'Not published in verified snapshot'}`,
    `Office Hours: ${facility.officeHours?.published ? facility.officeHours.summary : 'Not published — verify before visiting'}`,
    `Official Source URL: ${facility.sourceUrl}`,
    `Application Portal: ${facility.applicationUrl || 'https://nalsa.gov.in/lsams/'}`,
    `Complaint Channel: ${facility.complaintUrl || 'https://nalsa.gov.in/'}`,
    `Published Languages: ${facility.languageSupport?.published ? facility.languageSupport.languages.join(', ') : 'Not published'}`,
    `Accessibility Published: ${facility.accessibilitySupport?.published ? facility.accessibilitySupport.features.join(', ') : 'Not published'}`,
    `Publication Date: ${facility.publicationDate} | Effective Date: ${facility.effectiveDate} | Last Verified: ${facility.lastVerifiedDate}`,
    `Freshness Status: ${freshness.label}`,
    `Roster Status: ${roster.version ? `${roster.version.version} — ${roster.label}` : roster.label}`,
    `Link Health: ${link.label}`,
    '',
    'Important Referral Information:',
    '• Panel lawyer assignment is based on workload and expertise match — no guaranteed appointment slot is promised.',
    '• Walk-in requests are accepted; prior appointment is recommended.',
    '• Verify live roster and contact details at the linked official portal before travelling.',
    '',
    'Feedback: Submit written feedback or complaints to the DLSA Member Secretary. recorded privately; moderated summaries may appear in future updates.',
    '',
    'Reminder: Do NOT carry or submit personal originals without a written receipt.',
    'Civic Help Setu is an independent civic information guide — verify live details before travelling.',
  ];
  return lines.join('\n');
}

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// Appointment sheet text builder — generates preparation sheet from a facility record
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export function buildAppointmentSheetText(
  facility,
  checklistItems,
  checkedIds = [],
  matterFocus = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const checkedSet = new Set(checkedIds);
  const relevant = checklistItems.filter(
    (item) => item.category === 'all' || matterFocus === 'all' || item.category === matterFocus,
  );
  const completedCount = relevant.filter((item) => checkedSet.has(item.id)).length;
  const lines = [
    '=== LEGAL AID ENQUIRY APPOINTMENT PREPARATION SHEET ===',
    `Generated Reference Date: ${referenceDate}`,
    `Target Office: ${facility ? `${facility.name} (${facility.district}, ${facility.state})` : 'Select a DLSA / SLSA facility'}`,
    `Helpline: ${facility?.contact?.helpline || '15100 (NALSA Toll-Free)'}`,
    `Official Source: ${facility?.sourceUrl || 'https://nalsa.gov.in/'}`,
    `Progress: ${completedCount} / ${relevant.length} items prepared`,
    '',
    'Checklist:',
    ...relevant.map((item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`),
    '',
    'Privacy Notice: Leave this sheet free of Aadhaar, PAN, bank numbers, FIRs, and confidential case facts.',
    'Fill in any personal case details ONLY in person at the official Legal Services Authority office.',
  ];
  return lines.join('\n');
}

// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —
// Load directory snapshot — maps source loader results into explicit UI states
// — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — — —

export async function loadDirectorySnapshot(fetcher, { fallbackFacilities = [], referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  try {
    const payload = await fetcher();
    if (!payload || payload.unavailable) {
      return {
        status: 'unavailable',
        facilities: fallbackFacilities,
        rejectedCount: 0,
        message: 'Live directory source is currently unavailable. Showing last verified offline snapshot.',
      };
    }
    const { records, rejected } = parseDirectoryRecords(payload.facilities || []);
    if (records.length === 0) {
      return {
        status: 'empty',
        facilities: [],
        rejectedCount: rejected.length,
        message: 'No verified official directory records were returned by the source.',
      };
    }
    const hasStale = records.some(
      (rec) => evaluateFreshness(rec, referenceDate, DIRECTORY_STALE_AFTER_DAYS).isOutdated,
    );
    return {
      status: hasStale ? 'stale' : 'ready',
      facilities: records,
      rejectedCount: rejected.length,
      message: hasStale
        ? 'Some official directory records or panel rosters are stale/expired and visibly flagged.'
        : 'Verified directory snapshot loaded.',
    };
  } catch (err) {
    return {
      status: 'error',
      facilities: fallbackFacilities,
      rejectedCount: 0,
      message: `Failed to retrieve directory source: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}