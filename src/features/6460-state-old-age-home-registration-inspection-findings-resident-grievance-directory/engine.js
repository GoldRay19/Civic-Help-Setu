/**
 * Pure domain logic for the State Old Age Home Registration,
 * Inspection Findings and Resident Grievance Directory (#6460).
 *
 * Covers:
 * - Date parsing & deterministic staleness / window boundary calculations
 * - Source lookup, verification auditing, broken/superseded link detection
 * - Multi-facet home filtering & sorting
 * - State oversight framework freshness & amended-record detection
 * - Client-side PII / resident-record leakage detection & redaction
 * - Checklist progress computation & audit-trail summary building
 * - Localized UI copy resolution with English fallback
 */

/* ============================================================
 * Imports
 * ========================================================== */

import {
  DEFAULT_REFERENCE_DATE,
  STALE_THRESHOLD_DAYS,
  SOURCES,
  OFFICIAL_STATE_OVERSIGHT_FRAMEWORKS,
  FACILITY_CATEGORIES,
  FACILITY_CATEGORY_PROFILES,
  RULE_REVISION_TIMELINE,
} from './data.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/* ============================================================
 * Strictly parse a YYYY-MM-DD date string into a UTC timestamp at midnight.
 * Rejects impossible calendar dates like 2026-02-31.
 * ========================================================== */

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const ts = Date.UTC(y, m - 1, d);
  const check = new Date(ts);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ts;
}

/* ============================================================
 * Whole days elapsed from `fromDate` to `referenceDate`.
 * Returns null if either date is invalid/missing.
 * ========================================================== */

export function daysBetweenIso(fromDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  const fromTs = parseIsoDate(fromDate);
  const refTs = parseIsoDate(referenceDate);
  if (fromTs === null || refTs === null) return null;
  return Math.floor((refTs - fromTs) / MS_PER_DAY);
}

/* ============================================================
 * Evaluate freshness & health of a source record deterministically.
 * ========================================================== */

export function evaluateSourceHealth(source, { referenceDate = DEFAULT_REFERENCE_DATE, staleThresholdDays = STALE_THRESHOLD_DAYS } = {}) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      isStale: false,
      isBroken: false,
      isSuperseded: false,
      isUnavailable: true,
      hasValidUrl: false,
      safeUrl: '',
      daysSinceVerified: null,
      badgeLabel: 'Unavailable Source',
    };
  }

  const cleanUrl = safeHttpUrl(source.url);
  const hasValidUrl = Boolean(cleanUrl);
  const daysSinceVerified = daysBetweenIso(source.lastVerifiedDate, referenceDate);
  const isSuperseded = source.status === 'superseded' || Boolean(source.supersededBy);
  const isBroken = source.linkHealth === 'broken' || (Boolean(source.url) && !hasValidUrl);
  const isUnavailable =
    source.status === 'unavailable' || source.linkHealth === 'missing' || !hasValidUrl;
  const isOverdue =
    daysSinceVerified === null ? true : daysSinceVerified > staleThresholdDays;
  const isStale = source.status === 'stale' || (isOverdue && !isUnavailable && !isBroken);

  let status = 'verified';
  let badgeLabel = 'Verified';

  if (isSuperseded) {
    status = 'superseded';
    badgeLabel = 'Superseded';
  } else if (isBroken) {
    status = 'broken';
    badgeLabel = 'Broken Link';
  } else if (isUnavailable) {
    status = 'unavailable';
    badgeLabel = 'Unavailable Source';
  } else if (isStale) {
    status = 'stale';
    badgeLabel = `Stale (>${staleThresholdDays} days)`;
  }

  return {
    status,
    isStale,
    isBroken,
    isSuperseded,
    isUnavailable,
    hasValidUrl,
    safeUrl: cleanUrl,
    daysSinceVerified,
    badgeLabel,
  };
}

/* ============================================================
 * Evaluate an application window against a reference date (inclusive boundaries).
 * ========================================================== */

export function evaluateApplicationWindow(windowInfo, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!windowInfo || typeof windowInfo !== 'object') {
    return { state: 'not_disclosed', label: 'Not Centrally Disclosed', isOpen: false };
  }

  if (windowInfo.status === 'stale_notice' || windowInfo.applicationLinkHealth === 'stale') {
    return {
      state: 'stale_notice',
      label: 'Stale Notice — Re-verify',
      isOpen: false,
    };
  }

  if (windowInfo.applicationLinkHealth === 'broken') {
    return {
      state: 'broken_link',
      label: 'Application Link Broken',
      isOpen: false,
    };
  }

  const openTs = parseIsoDate(windowInfo.opensOn);
  const closeTs = parseIsoDate(windowInfo.closesOn);
  const refTs = parseIsoDate(referenceDate);

  if (openTs !== null && closeTs !== null && refTs !== null) {
    if (closeTs < openTs) {
      return {
        state: 'invalid_dates',
        label: 'Date Conflict — Verify Official Notice',
        isOpen: false,
      };
    }
    if (refTs < openTs) {
      return { state: 'upcoming', label: 'Upcoming Window', isOpen: false };
    }
    if (refTs > closeTs) {
      return { state: 'closed', label: 'Window Closed', isOpen: false };
    }
    return { state: 'open', label: 'Window Open', isOpen: true };
  }

  if (windowInfo.status === 'open') {
    return { state: 'open', label: 'Rolling / Open', isOpen: true };
  }
  if (windowInfo.status === 'upcoming') {
    return { state: 'upcoming', label: 'Upcoming Window', isOpen: false };
  }
  if (windowInfo.status === 'closed') {
    return { state: 'closed', label: 'Window Closed', isOpen: false };
  }
  return { state: 'not_disclosed', label: 'Not Centrally Disclosed', isOpen: false };
}

/* ============================================================
 * Evaluate warden/contact freshness & warning flags.
 * ========================================================== */

export function evaluateContactHealth(contact, { referenceDate = DEFAULT_REFERENCE_DATE, staleThresholdDays = STALE_THRESHOLD_DAYS } = {}) {
  if (!contact || typeof contact !== 'object') {
    return {
      status: 'missing',
      isFlagged: true,
      label: 'Contact Not Disclosed',
      safeDirectoryUrl: '',
    };
  }

  const safeDirectoryUrl = safeHttpUrl(contact.publicDirectoryUrl);
  const days = daysBetweenIso(contact.lastVerifiedDate, referenceDate);

  if (contact.contactStatus === 'broken_link_flagged') {
    return {
      status: 'broken_link_flagged',
      isFlagged: true,
      label: 'Legacy Link Flagged — Use Official Portal',
      safeDirectoryUrl,
    };
  }

  if (
    contact.contactStatus === 'outdated' ||
    (days !== null && days > staleThresholdDays) ||
    days === null
  ) {
    return {
      status: 'outdated',
      isFlagged: true,
      label: 'Outdated Contact Verification (>90 days)',
      safeDirectoryUrl,
    };
  }

  if (!safeDirectoryUrl) {
    return {
      status: 'missing',
      isFlagged: true,
      label: 'Directory URL Unavailable',
      safeDirectoryUrl: '',
    };
  }

  return {
    status: 'directory_only',
    isFlagged: false,
    label: 'Official Directory Verified',
    safeDirectoryUrl,
  };
}

/* ============================================================
 * Build source map by ID for O(1) lookup.
 * ========================================================== */

export function buildSourceMap(sources = SOURCES) {
  const map = new Map();
  for (const src of sources) {
    if (src && src.id) {
      map.set(src.id, src);
    }
  }
  return map;
}

/* ============================================================
 * Collect unique sorted filter options from home records.
 * ========================================================== */

export function getFilterOptions(records = []) {
  const jurisdictions = new Set();
  const departments = new Set();
  const categories = new Set();
  const districts = new Set();

  for (const r of records) {
    if (r.jurisdiction) jurisdictions.add(r.jurisdiction);
    if (r.department) departments.add(r.department);
    if (r.category) categories.add(r.category);
    if (r.district) districts.add(r.district);
  }

  return {
    jurisdictions: Array.from(jurisdictions).sort(),
    departments: Array.from(departments).sort(),
    categories: Array.from(categories).sort(),
    districts: Array.from(districts).sort(),
  };
}

/* ============================================================
 * Enrich a home record with evaluated health, window status, and
 * linked source objects.
 * ========================================================== */

export function enrichHomeRecord(record, sourceMap = buildSourceMap(), referenceDate = DEFAULT_REFERENCE_DATE) {
  const primarySource = sourceMap.get(record.sourceId) || null;
  const primaryHealth = evaluateSourceHealth(primarySource, { referenceDate });
  const secondarySources = (record.secondarySourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({ ...src, health: evaluateSourceHealth(src, { referenceDate }) }));
  const inspectionSource = sourceMap.get(record.inspectionSourceId) || null;
  const inspectionHealth = evaluateSourceHealth(inspectionSource, { referenceDate });
  const applicationWindowHealth = evaluateApplicationWindow(record.applicationWindow, referenceDate);
  const contactHealth = evaluateContactHealth(record.wardenContact, { referenceDate });

  const hasBrokenOrSupersededRef = secondarySources.some(
    (s) => s.health.isBroken || s.health.isSuperseded
  );

  const overallQuality =
    primaryHealth.isBroken || primaryHealth.isUnavailable
      ? 'unavailable'
      : primaryHealth.isStale || contactHealth.status === 'outdated'
      ? 'stale'
      : record.conflictFlag?.hasConflict || hasBrokenOrSupersededRef
      ? 'conflict'
      : 'verified';

  return {
    ...record,
    primarySource,
    primaryHealth,
    secondarySources,
    inspectionSource,
    inspectionHealth,
    applicationWindowHealth,
    contactHealth,
    hasBrokenOrSupersededRef,
    overallQuality,
  };
}

/* ============================================================
 * Filter & sort enriched home records.
 * ========================================================== */

export function filterHomeRecords(records, {
  query = '',
  jurisdiction = 'all',
  department = 'all',
  category = 'all',
  district = 'all',
  dataStatus = 'all',
  sortBy = 'name',
  sortDir = 'asc',
} = {}) {
  const q = sanitizePlainText(query, { max: 200, multiline: false }).toLowerCase();

  const filtered = records.filter((rec) => {
    if (jurisdiction !== 'all' && rec.jurisdiction !== jurisdiction) return false;
    if (department !== 'all' && rec.department !== department) return false;
    if (category !== 'all' && rec.category !== category) return false;
    if (district !== 'all' && rec.district !== district) return false;
    if (dataStatus !== 'all') {
      if (dataStatus === 'flagged') {
        if (rec.overallQuality === 'verified' && !rec.contactHealth?.isFlagged) return false;
      } else if (rec.overallQuality !== dataStatus) {
        return false;
      }
    }
    if (q) {
      const haystack = [
        rec.name,
        rec.jurisdiction,
        rec.department,
        rec.category,
        rec.district,
        ...(rec.facilityCategories || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const dir = sortDir === 'desc' ? -1 : 1;
  return [...filtered].sort((a, b) => {
    if (sortBy === 'lastVerifiedDate') {
      const aVal = parseIsoDate(a.lastVerifiedDate) ?? 0;
      const bVal = parseIsoDate(b.lastVerifiedDate) ?? 0;
      return (aVal - bVal) * dir;
    }
    if (sortBy === 'jurisdiction') {
      return a.jurisdiction.localeCompare(b.jurisdiction) * dir;
    }
    if (sortBy === 'department') {
      return a.department.localeCompare(b.department) * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });
}

/* ============================================================
 * Filter & sort the rule revision timeline (newest first by default).
 * ========================================================== */

export function filterTimelineEvents(events = RULE_REVISION_TIMELINE, {
  jurisdiction = 'all',
  changeType = 'all',
  query = '',
} = {}) {
  const q = sanitizePlainText(query, { max: 200, multiline: false }).toLowerCase();
  return [...events]
    .filter((evt) => {
      if (jurisdiction !== 'all' && evt.jurisdiction !== jurisdiction) return false;
      if (changeType !== 'all' && evt.changeType !== changeType) return false;
      if (q) {
        const hay = `${evt.title} ${evt.summary} ${evt.department} ${evt.supersedes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (parseIsoDate(b.date) ?? 0) - (parseIsoDate(a.date) ?? 0));
}

/* ============================================================
 * Aggregate data-health metrics across all records and sources.
 * ========================================================== */

export function computeDataHealthSummary(sources = SOURCES, enrichedRecords = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  let verifiedSources = 0;
  let staleSources = 0;
  let brokenSources = 0;
  let supersededSources = 0;
  let unavailableSources = 0;

  for (const src of sources) {
    const h = evaluateSourceHealth(src, { referenceDate });
    if (h.status === 'verified') verifiedSources += 1;
    else if (h.status === 'stale') staleSources += 1;
    else if (h.status === 'broken') brokenSources += 1;
    else if (h.status === 'superseded') supersededSources += 1;
    else unavailableSources += 1;
  }

  const flaggedContacts = enrichedRecords.filter((r) => r.contactHealth?.isFlagged).length;
  const conflictingRecords = enrichedRecords.filter((r) => r.conflictFlag?.hasConflict).length;

  return {
    totalSources: sources.length,
    verifiedSources,
    staleSources,
    brokenSources,
    supersededSources,
    unavailableSources,
    totalHomeCategories: enrichedRecords.length,
    flaggedContacts,
    conflictingRecords,
  };
}

/* ============================================================
 * Detect potential personal/resident data in user-typed checklist notes
 * so resident names, room numbers, phone numbers, emails, ID numbers,
 * and personal schedules are never accidentally exported or printed.
 * ========================================================== */

const SENSITIVE_PATTERNS = [
  { key: 'room_number', label: 'Room/bed number', regex: /\b(?:room|rm|bed|bunk|block)\s*(?:no\.?|number|#|:)?\s*[A-Za-z]?\d+[A-Za-z]?\b/gi },
  { key: 'phone', label: 'Phone number', regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g },
  { key: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { key: 'aadhaar_like', label: '12-digit ID / Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { key: 'pan_like', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  {
    key: 'personal_schedule',
    label: 'Personal schedule detail',
    regex:
      /\b(?:returns?\s+(?:at|by)|curfew\s+(?:at\s+)?exemption|leaves?\s+hostel\s+at)\s+(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/gi,
  },
  { key: 'named_resident', label: 'Named resident reference', regex: /\b(?:[Rr]esident|[Ss]tudent|[Ii]nmate)\s+(?:[Nn]ame(?:d)?\s*(?:is|:)?\s*)[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g },
];

export function detectSensitiveResidentData(text) {
  const safe = sanitizePlainText(text, { max: 4000, multiline: true });
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    const matches = safe.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({
        key: rule.key,
        label: rule.label,
        count: matches.length,
      });
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

export function redactSensitiveResidentData(text) {
  let output = sanitizePlainText(text, { max: 4000, multiline: true });
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    output = output.replace(rule.regex, `[REDACTED ${rule.label.toUpperCase()}]`);
  }
  return output;
}

/* ============================================================
 * Compute checklist completion stats.
 * ========================================================== */

export function computeChecklistProgress(items = [], checkedIds = {}) {
  const total = Array.isArray(items) ? items.length : 0;
  if (total === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const completed = items.filter((item) => Boolean(checkedIds[item.id])).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

/* ============================================================
 * Validate dataset records strictly to guard against accidentally
 * publishing forbidden private resident fields or malformed provenance entries.
 * ========================================================== */

const FORBIDDEN_RECORD_KEYS = new Set([
  'residentName',
  'residentNames',
  'roomNumber',
  'roomNumbers',
  'bedNumber',
  'personalSchedule',
  'mobileNumber',
  'personalEmail',
  'aadhaar',
]);

const DISALLOWED_RESIDENT_OR_RATING_KEYS = Object.freeze([
  'residentName',
  'residentNames',
  'residents',
  'residentList',
  'residentRoster',
  'residentPhoto',
  'residentPhotos',
  'residentImages',
  'residentMedicalRecord',
  'medicalHistory',
  'diagnosis',
  'medicationList',
  'pensionAccount',
  'bankAccount',
  'aadhaar',
  'pan',
  'uhid',
  'mrn',
  'facilityRating',
  'starRating',
  'stars',
  'rating',
  'score',
  'facilityScore',
  'ranking',
  'rank',
  'userReviews',
]);

const RESIDENT_PII_PATTERNS = Object.freeze([
  { id: 'aadhaar_number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan_number', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { id: 'indian_mobile', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { id: 'email_address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/g },
  {
    id: 'resident_roster_phrase',
    regex: /\b(?:resident\s+(?:list|roster|names?|directory|photos?)|inmate\s+(?:list|names?)|room\s+\d+\s+occupied\s+by)\b/gi,
  },
]);

const RESIDENT_PUBLISH_PATTERNS = Object.freeze([
  /\b(?:publish|display|list|export|share)\s+(?:all\s+)?(?:resident|inmate|occupant)(?:s)?\s*(?:names?|details?|photos?|profiles?|records?|roster)?\b/i,
]);

const RATING_REQUEST_PATTERNS = Object.freeze([
  /\b(?:rate|rating|stars?|star\s+rating|rank|ranking|score|leaderboard|top\s+\d+|best\s+old[\s-]?age\s+home)\b/i,
  /\b(?:create\s+(?:a\s+)?rating|unverified\s+rating|review\s+score|grade\s+(?:the\s+)?home)\b/i,
]);

const NO_RESIDENT_INFO_OR_RATINGS_NOTICE =
  'Resident Privacy & Non-Rating Guarantee: This guide NEVER publishes resident names, photographs, room occupancy rosters, medical histories, or personal identifiers, and NEVER creates, computes, or displays unverified facility star ratings, numeric scores, or rankings.';

export function validatePublicHomeDataset(records = [], sources = SOURCES) {
  const sourceIds = new Set(sources.map((s) => s.id));
  const errors = [];

  for (const rec of records) {
    for (const key of Object.keys(rec)) {
      if (FORBIDDEN_RECORD_KEYS.has(key)) {
        errors.push(`Record "${rec.id}" contains forbidden private field "${key}".`);
      }
    }
    if (!rec.jurisdiction) errors.push(`Record "${rec.id}" missing jurisdiction.`);
    if (!rec.sourceId || !sourceIds.has(rec.sourceId)) {
      errors.push(`Record "${rec.id}" references unknown sourceId "${rec.sourceId}".`);
    }
    if (!rec.publicationDate || parseIsoDate(rec.publicationDate) === null) {
      errors.push(`Record "${rec.id}" has invalid publicationDate.`);
    }
    if (!rec.effectiveDate || parseIsoDate(rec.effectiveDate) === null) {
      errors.push(`Record "${rec.id}" has invalid effectiveDate.`);
    }
    if (!rec.lastVerifiedDate || parseIsoDate(rec.lastVerifiedDate) === null) {
      errors.push(`Record "${rec.id}" has invalid lastVerifiedDate.`);
    }
    // Ensure no accidental resident phone/email/room leaks in text fields
    const textBlob = [
      rec.name,
      ...(rec.eligibilityRules || []),
      ...(rec.facilityCategories || []),
      rec.wardenContact?.note || '',
    ].join(' ');
    const check = detectSensitiveResidentData(textBlob);
    if (check.hasSensitiveData) {
      errors.push(
        `Record "${rec.id}" matched sensitive pattern(s): ${check.findings
          .map((f) => f.label)
          .join(', ')}.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/* ============================================================
 * UI string translations for English, Hindi, Bengali, and Tamil.
 * ========================================================== */

export const UI_STRINGS = {
  en: {
    kicker: 'Public Disclosure Reference • Informational Only',
    title: 'State Old Age Home Registration, Inspection Findings and Resident Grievance Directory',
    subtitle:
      'Compare official old-age home registration rules, published inspection disclosure routes, facility category separation, inspection freshness, and printable grievance checklists. Mark unverified registration claims as unverified, not available.',
    privacyNotice:
      'Privacy Boundary: This public explorer never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
    staleBanner: 'Data Health Alert:',
    tabs: {
      directory: 'Home Directory',
      inspections: 'Inspection Findings',
      escalation: 'Grievance & Complaint Routes',
      checklist: 'Checklists (Print)',
    },
    filters: {
      search: 'Search homes, rules, facilities',
      jurisdiction: 'Jurisdiction / State',
      department: 'Department',
      category: 'Facility Category',
      district: 'District Scope',
      status: 'Data Health',
      all: 'All',
      reset: 'Reset filters',
    },
    states: {
      loading: 'Loading old-age home disclosure records…',
      errorTitle: 'Unable to load old-age home source records',
      errorHint: 'Check your connection or retry. You can also verify notices directly on socialjustice.gov.in.',
      retry: 'Retry loading',
      emptyTitle: 'No home records match your current filters',
      emptyHint: 'Try clearing search terms or switching Jurisdiction / Department filters back to All.',
    },
    print: {
      admissionBtn: 'Print Grievance Checklist',
      grievanceBtn: 'Print Grievance & Visit Checklist',
      sheetNotice: 'Prepared offline for personal reference. Do NOT write resident names, room numbers, or IDs on shared copies.',
    },
    languageLabel: 'Language',
  },

  hi: {
    kicker: 'सार्वजनिक प्रकटीकरण संदर्भ • केवल जानकारी हेतु',
    title: 'राज्य वृद्धाश्रम पंजीकरण, निरीक्षण परिणाम और निवासी शिकायत निर्देशिका',
    subtitle:
      'सरकारी वृद्धाश्रम पंजीकरण नियमों, प्रकाशित निरीक्षण प्रकटीकरण मार्ग, सुविधा श्रेणी अलगाव, निरीक्षण नवीनता, और प्रिंट करने योग्य शिकायत चेकलिस्ट की तुलना करें। पंजीकृत न होने के दावों को अविश्वसनीय, उपलब्ध नहीं के रूप में चिह्नित करें।',
    privacyNotice:
      'गोपनीयता सीमा: यह सार्वजनिक अन्वेषक कभी भी निवासियों के नाम, कमरे के नंबर, व्यक्तिगत समय-सारणी या लाइव सीट उपलब्धता प्रकाशित नहीं करता।',
    staleBanner: 'डेटा स्वास्थ्य चेतावनी:',
    tabs: {
      directory: 'घर निर्देशिका',
      inspections: 'निरीक्षण परिणाम',
      escalation: 'शिकायत व गोपनीयता',
      checklist: 'चेकलिस्ट (प्रिंट)',
    },
    filters: {
      search: 'नियम, घर या सुविधा खोजें',
      jurisdiction: 'क्षेत्राधिकार / राज्य',
      department: 'विभाग',
      category: ' सुविधा श्रेणी',
      district: 'जिला दायरा',
      status: 'डेटा स्थिति',
      all: 'सभी',
      reset: 'फ़िल्टर रीसेट करें',
    },
    states: {
      loading: 'आधिकारिक वृद्धाश्रम रिकॉर्ड लोड हो रहे हैं…',
      errorTitle: ' वृद्धाश्रम स्रोत रिकॉर्ड लोड नहीं हो सके',
      errorHint: 'कृपया पुनः प्रयास करें या सीधे socialjustice.gov.in पर जांचें।',
      retry: 'पुनः प्रयास करें',
      emptyTitle: 'इन फ़िल्टर से कोई रिकॉर्ड नहीं मिला',
      emptyHint: 'खोज शब्द हटाएँ या सभी फ़िल्टर रीसेट करें।',
    },
    print: {
      admissionBtn: 'शिकायत चेकलिस्ट प्रिंट करें',
      grievanceBtn: 'शिकायत व विज़िट चेकलिस्ट प्रिंट करें',
      sheetNotice: 'व्यक्तिगत संदर्भ हेतु तैयार। साझा प्रतियों पर निवासी का नाम, कमरा नंबर या आईडी न लिखें।',
    },
    languageLabel: 'भाषा',
  },

  bn: {
    kicker: 'সরকারী তথ্য নির্দেশিকা • কেবল তথ্যের জন্য',
    title: 'রাষ্ট্রীয় বৃদ্ধাশ্রম পনিক Bangladesh directory strings',
    subtitle:
      'সরকারী বড়হাশ্রম প notification path, nirikkhon path, suvidha bhedol, nirikkha tatttva, and chalk grievance checklist comparison. Mark unverified registration claims as unverified, not available.',
    privacyNotice:
      'গোপনীয়তার সীমা: এই públic Indicay kôbonôbasider nam, room number, ownigi timosoni or live shune availability prakashito na koro.',
    staleBanner: 'তথ্যের মান সতর্কতা:',
    tabs: {
      directory: 'ঘর বই',
      inspections: 'পরিদর্শন ও লিংক',
      escalation: 'অভিযোগ ও গোপনীয়তা',
      checklist: 'চেকলিস্ট (প্রিন্ট)',
    },
    filters: {
      search: 'বাড়ি, বিধি, সুবিধা খুঁজুন',
      jurisdiction: 'রাজ্য / এখতিয়',
      department: 'দপ্তর',
      category: ' সুবিধার্থী শ্রেণি',
      district: 'জেলা',
      status: 'তথ্যস্থান',
      all: 'সব',
      reset: 'ফিল্টার রিসেট করুন',
    },
    states: {
      loading: 'সরকারি বৃদ্ধाश্রম তথ্য লোড হচ্ছে…',
      errorTitle: 'বৃদ্ধাশর্ম তথ্য লোড করা যায়নি',
      errorHint: ' আবার চেষ্টা করুন অথবা সরাসরি socialjustice.gov.in দেখুন।',
      retry: ' আবার চেষ্টা করুন',
      emptyTitle: 'বর্তমান ফিল্টারে কোনো তথ্য পাওয়া যায়নি',
      emptyHint: 'অনুসন্ধান শব্দ মুছুন বা ফিল্টারে রিসেট করুন।',
    },
    print: {
      admissionBtn: 'গ্রেফতার চেকলিস্ট প্রিন্ট করুন',
      grievanceBtn: 'গ্রেফতা ও পরিদর্শন চেকলिस्ट প্রিন্ট করুন',
      sheetNotice: 'ব্যক্তিগত রেফারেন্সের জন্য তৈরি। শেয়ার করা কপিতে নাম, রুম নম্বর বা আইডি লেখবেন না।',
    },
    languageLabel: 'ভাষা',
  },

  ta: {
    kicker: 'பொது தகவல் வழிகாட்டி • மட்டும் தகவலுக்காக',
    title: 'நூற்றிரு உடை انتخاب Sri Lanka old-age home registration inspection findings grievance directory',
    subtitle:
      'Compare official old-age home registration rules, published inspection disclosure routes, facility category separation, inspection freshness, and printable grievance checklists. Mark unverified registration claims as unverified, not available.',
    privacyNotice:
      'தனியுரிமை எல்லை: குடியிருப்போர் பெயர்கள், அறை எண்கள், தனிப்பட்ட கால அட்டவணைகள் அல்லது நேர directoikal இடங்கள் இorga Opposite publishing not done.',
    staleBanner: 'தரவு நிலை எச்சரிக்கை:',
    tabs: {
      directory: 'விடுமுறை பட்டியல்',
      inspections: 'ஆய்வு மற்றும் இணைப்புகள்',
      escalation: 'புகார் மற்றும் தனியுரிமை',
      checklist: 'சரிபார்ப்பு பட்டியல்',
    },
    filters: {
      search: 'விதிகள், விடுதி, வசதிகள் தேடுக',
      jurisdiction: 'மாநிலம் / அதிகார வரம்பு',
      department: 'துறை',
      category: 'பயனாளி வகை',
      district: 'மாவட்டம்',
      status: 'தரவு நிலை',
      all: 'அனைத்தும்',
      reset: 'வடிகட்டியை மீட்டமை',
    },
    states: {
      loading: 'அரசு விடுதி பதிவுகள் ஏற்றப்படятся…',
      errorTitle: 'விடுதி மூலப் பதிவுகள் ஏற்க முடியவில்லை',
      errorHint: 'மீண்டும் முயற்சikkk or directly india.gov.in illegally inspect.',
      retry: 'மீண்டும் முயாவிக்க',
      emptyTitle: 'இந்த வடிகட்டிகளுக்குத் தகவல் இல்லை',
      emptyHint: 'தேடல் சொல்லை நீக்கவும் அல்லது வடிகட்டிகளை மீட்டமைக்கவும்.',
    },
    print: {
      admissionBtn: 'சார்வாயீச்சூர்கள் சட்ட மதிப்புத்தேரி ',
      grievanceBtn: 'புகார் & வருகapel',
      sheetNotice: ' தனிப்பட்ட குறிப்புக்காக மட்டுமே. பகிரmalarில் பெயர், அறை எண், ஐडी எழுத வேண்டாம்.',
    },
    languageLabel: 'மொழி',
  },
};

/* ============================================================
 * Helper: get UI strings for a given language code.
 * ========================================================== */

export function getUiStrings(langCode = 'en') {
  return UI_STRINGS[langCode] || UI_STRINGS.en;
}

/* ============================================================
 * Utility: validates that a URL uses HTTPS and belongs strictly to an
 * official Indian government domain (.gov.in or .nic.in).
 * ========================================================== */

export function isOfficialGovUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return /(?:^|\.)(?:gov|nic)\.in$/.test(host);
  } catch {
    return false;
  }
}

/* ============================================================
 * Utility: validates an ISO-8601 calendar date (YYYY-MM-DD).
 * ========================================================== */

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/* ============================================================
 * Utility: normalizes a state code to uppercase.
 * ========================================================== */

export function normalizeStateCode(code) {
  if (typeof code !== 'string') return '';
  return code.trim().toUpperCase();
}

/* ============================================================
 * Utility: inspects payload for privacy violations and rating patterns.
 * ========================================================== */

export function inspectPrivacyAndRatingBoundaries(payload = {}) {
  const safePayload = payload && typeof payload === 'object' ? payload : {};
  const queryText = sanitizePlainText(safePayload.queryText || '', {
    max: 600,
    multiline: false,
  });

  if (RATING_REQUEST_PATTERNS.some((re) => re.test(queryText))) {
    return {
      allowed: false,
      refusalCode: 'UNVERIFIED_RATING_PROHIBITED',
      refusalReason:
        'Unverified facility ratings, star scores, and rankings are strictly prohibited by Issue #3334. Verify official registration status and inspect standards directly using the visit checklist.',
      notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
    };
  }

  if (RESIDENT_PUBLISH_PATTERNS.some((re) => re.test(queryText))) {
    return {
      allowed: false,
      refusalCode: 'RESIDENT_PRIVACY_VIOLATION',
      refusalReason:
        'Publishing or exporting resident names, photographs, room rosters, or personal details is strictly prohibited.',
      notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
    };
  }

  for (const key of DISALLOWED_RESIDENT_OR_RATING_KEYS) {
    const val = safePayload[key];
    if (val !== undefined && val !== null && val !== '' && (!Array.isArray(val) || val.length > 0)) {
      const isRatingKey = /rating|star|score|rank|review/i.test(key);
      return {
        allowed: false,
        refusalCode: isRatingKey ? 'UNVERIFIED_RATING_PROHIBITED' : 'RESIDENT_PRIVACY_VIOLATION',
        refusalReason: isRatingKey
          ? `Disallowed rating/ranking field "${key}" rejected. Unverified facility ratings or scores cannot be created or stored.`
          : `Disallowed resident/PII field "${key}" rejected. Resident information must never be collected or published.`,
        notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
      };
    }
  }

  const noteCheck = containsResidentInfoOrPII(safePayload.notes || '');
  return {
    allowed: true,
    refusalCode: null,
    refusalReason: null,
    notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
    sensitiveDetectedInNotes: noteCheck,
  };
}

/* ============================================================
 * Utility: detects whether free text contains PII or resident-identifying
 * phrases.
 * ========================================================== */

export function containsResidentInfoOrPII(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasSensitiveData: false, matches: [] };
  }
  const matches = [];
  for (const pattern of RESIDENT_PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(value)) {
      matches.push(pattern.id);
    }
  }
  return {
    hasSensitiveData: matches.length > 0,
    matches,
  };
}

/* ============================================================
 * Utility: sanitizes plain text by stripping HTML tags and limiting length.
 * (Re-export from safeContent utility)
 * ========================================================== */

export { sanitizePlainText };