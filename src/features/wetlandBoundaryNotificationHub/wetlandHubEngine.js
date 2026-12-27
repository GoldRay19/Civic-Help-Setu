/**
 * @file wetlandHubEngine.js
 * @description Pure domain engine for indexing, validating, comparing, and
 * auditing public wetland boundary notifications (#6208).
 */

import {
  ALLOWED_AUTHORITY_HOSTS,
  HUB_REFERENCE_DATE,
  MAP_FILE_STATUSES,
  NOTIFICATION_STAGES,
} from './catalog';
import { isSafeOfficialUrl, sanitizePublicBoundaryRecord } from './privacy';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an ISO date string (YYYY-MM-DD) as a UTC midnight timestamp so date
 * boundary arithmetic is timezone-deterministic across machines and SSR.
 */
export function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr.trim())) {
    return null;
  }
  const [year, month, day] = dateStr.trim().split('-').map(Number);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function diffDaysUtc(fromIso, toIso) {
  const fromMs = parseIsoDateUtc(fromIso);
  const toMs = parseIsoDateUtc(toIso);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Parses free-text survey references (e.g., "S.No. 101/1, S.No. 102, R.S. No. 45/B")
 * into normalized unique tokens for comparison and search.
 */
export function parseSurveyReferences(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];
  const lower = rawText.toLowerCase();
  if (
    lower.includes('verify survey references directly') ||
    lower.includes('withdrawn — await fresh')
  ) {
    return [];
  }
  const seen = new Set();
  const parsed = [];
  for (const part of rawText.split(/[,;\n]+/)) {
    const cleaned = part
      .replace(/\(.*?\)/g, '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parsed.push(cleaned);
  }
  return parsed;
}

/**
 * Validates a single notification version entry against required fields,
 * stage values, date validity, and jurisdiction host allowlists.
 */
export function validateVersion(version, stateName = null) {
  const errors = [];
  if (!version || typeof version !== 'object') {
    return { valid: false, errors: ['Version must be an object.'] };
  }
  if (!version.versionId || typeof version.versionId !== 'string') {
    errors.push('Missing versionId.');
  }
  if (!NOTIFICATION_STAGES.includes(version.stage)) {
    errors.push(`Invalid stage "${String(version.stage)}".`);
  }
  if (version.publicationDate && parseIsoDateUtc(version.publicationDate) === null) {
    errors.push(`Invalid publicationDate "${version.publicationDate}".`);
  }
  if (version.effectiveDate && parseIsoDateUtc(version.effectiveDate) === null) {
    errors.push(`Invalid effectiveDate "${version.effectiveDate}".`);
  }
  if (version.lastVerifiedDate && parseIsoDateUtc(version.lastVerifiedDate) === null) {
    errors.push(`Invalid lastVerifiedDate "${version.lastVerifiedDate}".`);
  }
  if (
    version.submissionDeadline?.deadlineDate &&
    parseIsoDateUtc(version.submissionDeadline.deadlineDate) === null
  ) {
    errors.push(`Invalid submission deadline "${version.submissionDeadline.deadlineDate}".`);
  }

  const allowedHosts = stateName ? ALLOWED_AUTHORITY_HOSTS[stateName] || null : null;
  if (!isSafeOfficialUrl(version.sourceUrl, allowedHosts)) {
    errors.push(
      `Unsafe or unapproved sourceUrl for jurisdiction "${stateName || 'unknown'}".`,
    );
  }
  if (version.inventoryUrl && !isSafeOfficialUrl(version.inventoryUrl, ['indianwetlands.in'])) {
    errors.push('inventoryUrl must be a safe https://indianwetlands.in link.');
  }
  if (
    version.mapMetadata?.fileStatus &&
    !MAP_FILE_STATUSES.includes(version.mapMetadata.fileStatus)
  ) {
    errors.push(`Invalid map fileStatus "${version.mapMetadata.fileStatus}".`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates an entire wetland record including jurisdiction metadata,
 * non-empty version list, and safe authority URL.
 */
export function validateWetlandRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Wetland record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.name || typeof record.name !== 'string') errors.push('Missing record name.');
  const state = record.jurisdiction?.state;
  const district = record.jurisdiction?.district;
  const authority = record.jurisdiction?.authority;
  if (!state) errors.push('Missing jurisdiction.state.');
  if (!district) errors.push('Missing jurisdiction.district.');
  if (!authority) errors.push('Missing jurisdiction.authority.');

  const allowedHosts = state ? ALLOWED_AUTHORITY_HOSTS[state] || null : null;
  if (!isSafeOfficialUrl(record.jurisdiction?.authorityPortalUrl, allowedHosts)) {
    errors.push(`Unsafe or unapproved authorityPortalUrl for "${state || 'unknown'}".`);
  }

  if (!Array.isArray(record.versions) || record.versions.length === 0) {
    errors.push('Record must contain at least one notification version.');
  } else {
    const versionIds = new Set();
    for (const version of record.versions) {
      if (versionIds.has(version.versionId)) {
        errors.push(`Duplicate versionId "${version.versionId}".`);
      }
      versionIds.add(version.versionId);
      const result = validateVersion(version, state);
      for (const err of result.errors) {
        errors.push(`[${version.versionId || 'unknown'}] ${err}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Sanitizes a list of records and strips any restricted ecological coordinate fields.
 */
export function sanitizeCatalogRecords(records = []) {
  const removed = [];
  const sanitized = records.map((record) => {
    const res = sanitizePublicBoundaryRecord(record, removed);
    return res.sanitized;
  });
  return { records: sanitized, removedFields: [...new Set(removed)] };
}

/**
 * Detects records sharing the same normalized wetland name across distinct IDs
 * or districts so the UI can flag ambiguity and require exact selection.
 */
export function detectOverlappingWetlandNames(records = []) {
  const byName = new Map();
  for (const record of records) {
    const key = String(record?.name || '').trim().toLowerCase();
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(record);
  }
  const overlappingIds = new Map();
  for (const group of byName.values()) {
    if (group.length > 1) {
      for (const item of group) {
        overlappingIds.set(
          item.id,
          group.filter((other) => other.id !== item.id).map((other) => ({
            id: other.id,
            officialCode: other.officialCode,
            district: other.jurisdiction?.district || 'Unknown district',
            state: other.jurisdiction?.state || 'Unknown state',
          })),
        );
      }
    }
  }
  return overlappingIds;
}

/**
 * Evaluates verification freshness matching the repo's wetland review standard:
 * - unknown: missing or invalid lastVerifiedDate
 * - fresh: 0..90 days old
 * - aging: 91..180 days old
 * - stale: > 180 days old
 */
export function assessVerificationFreshness(lastVerifiedDate, referenceDate = HUB_REFERENCE_DATE) {
  const ageDays = diffDaysUtc(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'unknown',
      ageDays: null,
      guidance:
        'Last verification date is missing or invalid. Confirm current status directly with the State Wetland Authority.',
    };
  }
  if (ageDays < 0) {
    return {
      status: 'unknown',
      ageDays,
      guidance:
        'Verification date appears to be in the future relative to the reference date. Review metadata before relying on it.',
    };
  }
  if (ageDays <= 90) {
    return {
      status: 'fresh',
      ageDays,
      guidance: `Verified ${ageDays} day(s) ago against the recorded source date.`,
    };
  }
  if (ageDays <= 180) {
    return {
      status: 'aging',
      ageDays,
      guidance: `Verified ${ageDays} days ago. Check the authority portal for any newer corrigendum or revised map.`,
    };
  }
  return {
    status: 'stale',
    ageDays,
    guidance: `Verified ${ageDays} days ago (over 180 days). Treat as stale and confirm current notification status with the authority.`,
  };
}

/**
 * Evaluates a version's official submission deadline while always preserving
 * its exact published raw text.
 */
export function evaluateSubmissionDeadline(version, referenceDate = HUB_REFERENCE_DATE) {
  if (!version) {
    return {
      status: 'unavailable',
      rawText: 'No notification version selected.',
      daysRemaining: null,
      isExtended: false,
      previousDeadlineDate: null,
    };
  }
  const deadline = version.submissionDeadline || {};
  const rawText = deadline.rawText || 'Deadline not published.';

  if (version.stage === 'withdrawn' || version.isWithdrawn) {
    return {
      status: 'withdrawn',
      rawText,
      daysRemaining: null,
      isExtended: false,
      previousDeadlineDate: deadline.previousDeadlineDate || null,
    };
  }
  if (!deadline.deadlineDate) {
    return {
      status: 'not-published',
      rawText,
      daysRemaining: null,
      isExtended: Boolean(deadline.isExtended),
      previousDeadlineDate: deadline.previousDeadlineDate || null,
    };
  }
  const daysRemaining = diffDaysUtc(referenceDate, deadline.deadlineDate);
  if (daysRemaining === null) {
    return {
      status: 'not-published',
      rawText,
      daysRemaining: null,
      isExtended: Boolean(deadline.isExtended),
      previousDeadlineDate: deadline.previousDeadlineDate || null,
    };
  }
  if (daysRemaining < 0) {
    return {
      status: 'closed',
      rawText,
      daysRemaining,
      isExtended: Boolean(deadline.isExtended),
      previousDeadlineDate: deadline.previousDeadlineDate || null,
    };
  }
  if (daysRemaining === 0) {
    return {
      status: 'closing-today',
      rawText,
      daysRemaining: 0,
      isExtended: Boolean(deadline.isExtended),
      previousDeadlineDate: deadline.previousDeadlineDate || null,
    };
  }
  if (daysRemaining <= 7) {
    return {
      status: 'closing-soon',
      rawText,
      daysRemaining,
      isExtended: Boolean(deadline.isExtended),
      previousDeadlineDate: deadline.previousDeadlineDate || null,
    };
  }
  return {
    status: 'open',
    rawText,
    daysRemaining,
    isExtended: Boolean(deadline.isExtended),
    previousDeadlineDate: deadline.previousDeadlineDate || null,
  };
}

/**
 * Flags missing, unreadable, or inconsistent map files and provides recovery guidance.
 */
export function assessMapStatus(version) {
  const map = version?.mapMetadata;
  if (!map) {
    return {
      status: 'missing',
      hasIssue: true,
      reasons: ['No map metadata is attached to this notification version.'],
      recoveryGuidance:
        'Request the official boundary map sheet directly from the State Wetland Authority before preparing parcel-level comments.',
    };
  }

  const reasons = [];
  let status = map.fileStatus || 'missing';

  if (map.fileStatus === 'missing') {
    reasons.push(map.fileStatusReason || 'Referenced boundary map file is missing.');
  } else if (map.fileStatus === 'unreadable') {
    reasons.push(
      map.fileStatusReason ||
        'Map scan is flagged unreadable (legend, scale, or survey numbers illegible).',
    );
  } else if (map.fileStatus === 'inconsistent') {
    reasons.push(map.inconsistencyDetails || map.fileStatusReason || 'Map conflicts with the notice text.');
  }

  // Secondary deterministic consistency checks
  if (
    map.publicationDate &&
    version.publicationDate &&
    diffDaysUtc(version.publicationDate, map.publicationDate) > 0
  ) {
    reasons.push(
      `Map publication date (${map.publicationDate}) is later than the notice publication date (${version.publicationDate}). Verify whether a corrigendum issued a revised sheet.`,
    );
    if (status === 'available') status = 'inconsistent';
  }

  if (status === 'available' && !map.scale) {
    return {
      status: 'available',
      hasIssue: false,
      needsScaleCheck: true,
      reasons: [
        map.fileStatusReason || 'Map link available; map scale has not yet been transcribed.',
      ],
      recoveryGuidance:
        'Check the scale bar inside the linked official PDF before comparing parcel edges.',
    };
  }

  const hasIssue = status !== 'available';
  let recoveryGuidance = 'Verify the map legend, north arrow, and scale inside the linked official document.';
  if (status === 'missing') {
    recoveryGuidance =
      'A missing map does not mean the wetland is unnotified or unprotected. Request a certified map sheet citing the notice number and district.';
  } else if (status === 'unreadable') {
    recoveryGuidance =
      'Request a higher-resolution certified copy or physical inspection at the State Wetland Authority / District office citing the sheet ID.';
  } else if (status === 'inconsistent') {
    recoveryGuidance =
      'Do not guess which figure controls. Record both values side by side and ask the authority to publish a corrigendum clarifying the discrepancy.';
  }

  return {
    status,
    hasIssue,
    needsScaleCheck: false,
    reasons: reasons.length > 0 ? reasons : [map.fileStatusReason || 'Map metadata recorded.'],
    recoveryGuidance,
  };
}

/**
 * Computes filter dropdown options (cascading districts when a state is selected).
 */
export function getFilterOptions(records = [], selectedState = 'all') {
  const states = new Set();
  const districts = new Set();
  const authorities = new Set();
  const stages = new Set();

  for (const record of records) {
    const state = record.jurisdiction?.state;
    const district = record.jurisdiction?.district;
    const authority = record.jurisdiction?.authority;
    if (state) states.add(state);
    if (selectedState === 'all' || state === selectedState) {
      if (district) districts.add(district);
    }
    if (authority) authorities.add(authority);
    for (const version of record.versions || []) {
      if (version.stage) stages.add(version.stage);
    }
  }

  return {
    states: [...states].sort(),
    districts: [...districts].sort(),
    authorities: [...authorities].sort(),
    stages: NOTIFICATION_STAGES.filter((stage) => stages.has(stage)),
  };
}

/**
 * Filters wetland records across state, district, authority, notification stage,
 * and free-text query (matching name, code, notice number, gazette ref, or survey ref).
 */
export function filterWetlandRecords(records = [], filters = {}) {
  const {
    state = 'all',
    district = 'all',
    authority = 'all',
    stage = 'all',
    query = '',
  } = filters;
  const q = String(query || '').trim().toLowerCase();

  return records.filter((record) => {
    if (state !== 'all' && record.jurisdiction?.state !== state) return false;
    if (district !== 'all' && record.jurisdiction?.district !== district) return false;
    if (authority !== 'all' && record.jurisdiction?.authority !== authority) return false;
    if (
      stage !== 'all' &&
      !(record.versions || []).some((version) => version.stage === stage)
    ) {
      return false;
    }
    if (q) {
      const haystack = [
        record.id,
        record.name,
        record.officialCode,
        record.jurisdiction?.state,
        record.jurisdiction?.district,
        record.jurisdiction?.authority,
        ...(record.versions || []).flatMap((v) => [
          v.versionId,
          v.label,
          v.noticeNumber || '',
          v.gazetteReference || '',
          v.boundarySchedule?.surveyReferencesRaw || '',
          v.mapMetadata?.sheetId || '',
        ]),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Picks the most useful default pair of versions for comparison (earliest draft vs
 * latest final/amended, otherwise first vs last).
 */
export function getDefaultComparisonPair(record) {
  const versions = record?.versions || [];
  if (versions.length < 2) return null;
  const draft = versions.find((v) => v.stage === 'draft') || versions[0];
  const target =
    [...versions].reverse().find((v) => v.versionId !== draft.versionId && v.stage !== 'draft') ||
    versions[versions.length - 1];
  return { baseVersionId: draft.versionId, compareVersionId: target.versionId };
}

/**
 * Compares two notification versions across area, scale, survey references,
 * cardinal boundaries, zone of influence, and consultation deadlines.
 */
export function compareNotificationVersions(baseVersion, compareVersion) {
  if (!baseVersion || !compareVersion) return null;

  const baseArea = baseVersion.mapMetadata?.areaHectares;
  const nextArea = compareVersion.mapMetadata?.areaHectares;
  const areaDelta =
    typeof baseArea === 'number' && typeof nextArea === 'number'
      ? Number((nextArea - baseArea).toFixed(2))
      : null;

  const baseSurveys = parseSurveyReferences(baseVersion.boundarySchedule?.surveyReferencesRaw);
  const nextSurveys = parseSurveyReferences(compareVersion.boundarySchedule?.surveyReferencesRaw);
  const baseSet = new Set(baseSurveys.map((s) => s.toLowerCase()));
  const nextSet = new Set(nextSurveys.map((s) => s.toLowerCase()));

  const addedSurveys = nextSurveys.filter((s) => !baseSet.has(s.toLowerCase()));
  const removedSurveys = baseSurveys.filter((s) => !nextSet.has(s.toLowerCase()));
  const unchangedSurveys = nextSurveys.filter((s) => baseSet.has(s.toLowerCase()));

  const directions = ['north', 'south', 'east', 'west'];
  const cardinalChanges = directions.map((direction) => {
    const before = baseVersion.boundarySchedule?.cardinalBoundaries?.[direction] || 'Not recorded';
    const after = compareVersion.boundarySchedule?.cardinalBoundaries?.[direction] || 'Not recorded';
    return {
      direction,
      before,
      after,
      changed: before.trim().toLowerCase() !== after.trim().toLowerCase(),
    };
  });

  const baseScale = baseVersion.mapMetadata?.scale || 'Not recorded';
  const nextScale = compareVersion.mapMetadata?.scale || 'Not recorded';
  const scaleChanged = baseScale !== nextScale;

  const baseZone = baseVersion.mapMetadata?.zoneOfInfluence || 'Not recorded';
  const nextZone = compareVersion.mapMetadata?.zoneOfInfluence || 'Not recorded';

  const baseDeadline = baseVersion.submissionDeadline?.rawText || 'Not published';
  const nextDeadline = compareVersion.submissionDeadline?.rawText || 'Not published';

  const warnings = [];
  if (scaleChanged) {
    warnings.push(
      `Map scale changed between versions (${baseScale} → ${nextScale}). Boundary edge differences may reflect higher-resolution mapping rather than solely land-area change.`,
    );
  }
  const baseMapStatus = assessMapStatus(baseVersion);
  const nextMapStatus = assessMapStatus(compareVersion);
  if (baseMapStatus.hasIssue || nextMapStatus.hasIssue) {
    warnings.push(
      'One or both selected versions have a missing, unreadable, or inconsistent map flag. Treat numeric comparisons cautiously.',
    );
  }

  return {
    baseVersion,
    compareVersion,
    area: {
      before: typeof baseArea === 'number' ? baseArea : null,
      after: typeof nextArea === 'number' ? nextArea : null,
      deltaHectares: areaDelta,
    },
    scale: { before: baseScale, after: nextScale, changed: scaleChanged },
    zoneOfInfluence: {
      before: baseZone,
      after: nextZone,
      changed: baseZone !== nextZone,
    },
    surveys: {
      added: addedSurveys,
      removed: removedSurveys,
      unchanged: unchangedSurveys,
    },
    cardinalChanges,
    deadlineChanged: baseDeadline !== nextDeadline,
    deadline: { before: baseDeadline, after: nextDeadline },
    warnings,
  };
}

/**
 * Returns chronological consultation and hearing updates with explicit
 * changed-date flags so rescheduled sittings and extended deadlines stand out.
 */
export function buildConsultationTimeline(record) {
  const events = Array.isArray(record?.consultations) ? [...record.consultations] : [];
  return events
    .map((event) => {
      const hasDateChange =
        Boolean(event.originalDate) &&
        Boolean(event.revisedDate) &&
        event.originalDate !== event.revisedDate;
      const sortDate = event.revisedDate || event.publicationDate || event.originalDate || '';
      return {
        ...event,
        hasDateChange,
        sortDate,
      };
    })
    .sort((a, b) => b.sortDate.localeCompare(a.sortDate));
}

/**
 * Builds the correction, supersession, and withdrawal history ledger for a record.
 */
export function buildRevisionHistory(record) {
  const versions = Array.isArray(record?.versions) ? record.versions : [];
  const supersededBy = new Map();
  for (const version of versions) {
    if (version.supersedesVersionId) {
      supersededBy.set(version.supersedesVersionId, version.versionId);
    }
  }
  return versions
    .map((version) => ({
      versionId: version.versionId,
      stage: version.stage,
      label: version.label,
      noticeNumber: version.noticeNumber,
      gazetteReference: version.gazetteReference,
      publicationDate: version.publicationDate,
      effectiveDate: version.effectiveDate,
      lastVerifiedDate: version.lastVerifiedDate,
      supersedesVersionId: version.supersedesVersionId,
      supersededByVersionId: supersededBy.get(version.versionId) || null,
      isCurrentActive: record.activeVersionId === version.versionId,
      isWithdrawn: Boolean(version.isWithdrawn || version.stage === 'withdrawn'),
      withdrawalReason: version.withdrawalReason || null,
      correctionNote: version.correctionNote || null,
      sourceUrl: version.sourceUrl,
      mapFileStatus: version.mapMetadata?.fileStatus || 'missing',
    }))
    .reverse();
}

/**
 * Generates a print/download-safe plain-text summary for community meetings.
 * Intentionally EXCLUDES private notes and sensitive ecological coordinates.
 */
export function buildPrintableSummaryText({
  record,
  version,
  checkedCount = 0,
  totalChecklist = 0,
  referenceDate = HUB_REFERENCE_DATE,
  languageMeta = null,
}) {
  if (!record || !version) return '';
  const freshness = assessVerificationFreshness(version.lastVerifiedDate, referenceDate);
  const mapStatus = assessMapStatus(version);
  const deadline = evaluateSubmissionDeadline(version, referenceDate);
  const consultations = buildConsultationTimeline(record);

  const lines = [
    'PUBLIC WETLAND BOUNDARY NOTIFICATION — COMMUNITY MEETING SUMMARY',
    '================================================================',
    `Record Type: ${record.isIllustrativeDemo ? 'ILLUSTRATIVE DEMO (not an official government notice)' : 'Verified public authority profile'}`,
    `Wetland: ${record.name} (${record.officialCode || record.id})`,
    `Jurisdiction: ${record.jurisdiction.district}, ${record.jurisdiction.state}`,
    `Authority: ${record.jurisdiction.authority}`,
    `Portal: ${record.jurisdiction.authorityPortalUrl}`,
    '',
    'NOTIFICATION VERSION',
    `Stage: ${version.stage.toUpperCase()} — ${version.label}`,
    `Notice Number: ${version.noticeNumber || 'Not recorded'}`,
    `Gazette Reference: ${version.gazetteReference || 'Not recorded'}`,
    `Publication Date: ${version.publicationDate || 'Not recorded'}`,
    `Effective Date: ${version.effectiveDate || 'Not recorded'}`,
    `Last Verified Date: ${version.lastVerifiedDate || 'Not recorded'} (${freshness.status})`,
    `Source URL: ${version.sourceUrl}`,
    '',
    'SUBMISSION CHANNEL & DEADLINE (AS PUBLISHED)',
    `Channel: ${version.submissionChannel?.rawText || 'Not published'}`,
    `Deadline: ${deadline.rawText} [Status: ${deadline.status}]`,
    '',
    'MAP METADATA & QUALITY STATUS',
    `Title: ${version.mapMetadata?.title || 'Not recorded'}`,
    `Sheet ID: ${version.mapMetadata?.sheetId || 'Not recorded'}`,
    `Scale: ${version.mapMetadata?.scale || 'Not recorded'}`,
    `File Status: ${mapStatus.status.toUpperCase()} — ${mapStatus.reasons.join(' ')}`,
    `Recovery Guidance: ${mapStatus.recoveryGuidance}`,
    '',
    'BOUNDARY SUMMARY (SENSITIVE COORDINATES EXCLUDED)',
    `Summary: ${version.boundarySchedule?.summary || 'Not recorded'}`,
    `Survey References: ${version.boundarySchedule?.surveyReferencesRaw || 'Not recorded'}`,
  ];

  if (consultations.length > 0) {
    lines.push('', 'CONSULTATION & HEARING UPDATES');
    for (const event of consultations) {
      const dateInfo = event.hasDateChange
        ? `${event.originalDate} -> ${event.revisedDate} (DATE CHANGED)`
        : event.revisedDate || event.originalDate || 'Date not recorded';
      lines.push(`- ${event.title} | ${dateInfo} | Source: ${event.sourceUrl}`);
    }
  }

  lines.push(
    '',
    'PREPARATION PROGRESS',
    `Checklist items completed locally: ${checkedCount} of ${totalChecklist}`,
    'Private notes and exact sensitive habitat coordinates are intentionally excluded from this export.',
    languageMeta
      ? `Language view: ${languageMeta.label} (${languageMeta.reviewStatusLabel})`
      : 'Language view: English (Expert reviewed)',
    '',
    'DISCLAIMER: Informational community reference only. Does not constitute legal advice, a boundary determination, or a government filing.',
  );

  return lines.join('\n');
}
