/**
 * @file navigatorEngine.js
 * @description Pure validation, date-boundary, overlap detection, filtering,
 * version-chain, officer-change, authority separation, PII redaction, and
 * printable preparation-note helpers for Issue #6220.
 */

import { CATALOG_REFERENCE_DATE, STALE_VERIFICATION_DAYS } from './catalog.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Only permit http/https URLs in links to prevent javascript:, data:, or ftp: injection.
 */
export function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Strictly parse YYYY-MM-DD as a UTC midnight timestamp; rejects impossible calendar dates.
 */
export function parseIsoDate(rawDate) {
  if (typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const verify = new Date(utc);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Signed integer day difference: (toIso - fromIso). Returns null if either date is invalid.
 */
export function diffDays(fromIso, toIso) {
  const fromMs = parseIsoDate(fromIso);
  const toMs = parseIsoDate(toIso);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Evaluates verification freshness strictly at STALE_VERIFICATION_DAYS boundary.
 * Exactly 180 days is still 'current'; 181+ days is 'stale'.
 */
export function evaluateFreshness(
  lastVerifiedDate,
  referenceDate = CATALOG_REFERENCE_DATE,
  staleAfterDays = STALE_VERIFICATION_DAYS,
) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return { status: 'unverified', ageDays: null, label: 'Verification date missing' };
  }
  if (ageDays > staleAfterDays) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays} days since last check — re-verify official source)`,
    };
  }
  if (ageDays < 0) {
    return {
      status: 'future_dated',
      ageDays,
      label: 'Verification date is ahead of reference date — confirm source date',
    };
  }
  return {
    status: 'current',
    ageDays,
    label: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago`,
  };
}

/**
 * Evaluates the notified objection window with inclusive start and end boundaries.
 */
export function evaluateObjectionWindow(objectionWindow, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!objectionWindow || !objectionWindow.startDate || !objectionWindow.endDate) {
    return {
      status: 'not_notified',
      daysRemaining: null,
      daysUntilOpen: null,
      label: 'Objection window not notified',
    };
  }

  const startMs = parseIsoDate(objectionWindow.startDate);
  const endMs = parseIsoDate(objectionWindow.endDate);
  const refMs = parseIsoDate(referenceDate);

  if (startMs === null || endMs === null || refMs === null || endMs < startMs) {
    return {
      status: 'invalid',
      daysRemaining: null,
      daysUntilOpen: null,
      label: 'Invalid objection window dates — verify printed notice',
    };
  }

  if (refMs < startMs) {
    const daysUntilOpen = Math.round((startMs - refMs) / MS_PER_DAY);
    return {
      status: 'upcoming',
      daysRemaining: null,
      daysUntilOpen,
      label: `Opens in ${daysUntilOpen} day${daysUntilOpen === 1 ? '' : 's'} (${objectionWindow.startDate})`,
    };
  }

  if (refMs > endMs) {
    const daysClosed = Math.round((refMs - endMs) / MS_PER_DAY);
    return {
      status: 'closed',
      daysRemaining: 0,
      daysUntilOpen: null,
      label: `Closed ${daysClosed} day${daysClosed === 1 ? '' : 's'} ago (${objectionWindow.endDate})`,
    };
  }

  const daysRemaining = Math.round((endMs - refMs) / MS_PER_DAY);
  if (objectionWindow.isExtended) {
    return {
      status: 'extended_by_amendment',
      daysRemaining,
      daysUntilOpen: 0,
      label:
        daysRemaining === 0
          ? 'Open — final day (extended by amendment)'
          : `Open — ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left (extended by amendment)`,
    };
  }

  if (daysRemaining <= 2) {
    return {
      status: 'closing_soon',
      daysRemaining,
      daysUntilOpen: 0,
      label:
        daysRemaining === 0
          ? 'Closing today (final day of notified window)'
          : `Closing soon — ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left`,
    };
  }

  return {
    status: 'open',
    daysRemaining,
    daysUntilOpen: 0,
    label: `Open — ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left`,
  };
}

/**
 * Normalizes a society name to catch overlapping names across jurisdictions/registrations.
 */
export function normalizeSocietyName(name) {
  if (typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(/\blimited\b|\bltd\.?\b/g, ' ')
    .replace(/\bco-?operative\b|\bcoop\.?\b/g, 'cooperative')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detects distinct societies (different noticeGroupId / registrationNumber) that share
 * the same normalized society name so users are warned to check registration codes.
 */
export function findOverlappingSocietyNames(notices = []) {
  const byName = new Map();

  for (const notice of notices) {
    if (!notice || !notice.societyName) continue;
    const key = normalizeSocietyName(notice.societyName);
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, new Map());
    const identityKey = notice.noticeGroupId || notice.registrationNumber || notice.id;
    if (!byName.get(key).has(identityKey)) {
      byName.get(key).set(identityKey, {
        noticeGroupId: notice.noticeGroupId || notice.id,
        societyName: notice.societyName,
        registrationNumber: notice.registrationNumber,
        jurisdictionLabel: notice.jurisdictionLabel,
        districtOrWard: notice.districtOrWard,
      });
    }
  }

  const overlaps = {};
  for (const [key, societiesMap] of byName.entries()) {
    if (societiesMap.size > 1) {
      overlaps[key] = Array.from(societiesMap.values());
    }
  }
  return overlaps;
}

/**
 * Returns overlapping peer entries (excluding the given notice's own group).
 */
export function getOverlappingPeersForNotice(notice, overlapMap) {
  if (!notice || !overlapMap) return [];
  const key = normalizeSocietyName(notice.societyName);
  const group = overlapMap[key];
  if (!group || group.length <= 1) return [];
  const selfGroupId = notice.noticeGroupId || notice.id;
  return group.filter((entry) => entry.noticeGroupId !== selfGroupId);
}

/**
 * Filters notices by jurisdiction, society type, search query, attachment flag, and
 * whether superseded versions are included.
 */
export function filterNotices(notices = [], filters = {}) {
  const {
    jurisdictionId = 'all',
    societyType = 'all',
    query = '',
    onlyAttachmentIssues = false,
    includeSuperseded = false,
    statusFilter = 'all',
    referenceDate = CATALOG_REFERENCE_DATE,
  } = filters;

  const q = query.trim().toLowerCase();

  return notices.filter((notice) => {
    if (!includeSuperseded && notice.revisionStatus === 'superseded') return false;
    if (jurisdictionId !== 'all' && notice.jurisdictionId !== jurisdictionId) return false;
    if (societyType !== 'all' && notice.societyType !== societyType) return false;

    if (onlyAttachmentIssues && notice.attachmentStatus === 'available') return false;

    if (statusFilter !== 'all') {
      const freshness = evaluateFreshness(notice.lastVerifiedDate, referenceDate);
      if (statusFilter === 'stale' && freshness.status !== 'stale') return false;
      if (statusFilter === 'unavailable' && notice.sourceStatus !== 'unavailable') return false;
      if (statusFilter === 'revised' && notice.revisionStatus !== 'revised') return false;
      if (
        statusFilter === 'officer_changed' &&
        !detectOfficerChange(notice).hasChanged
      ) {
        return false;
      }
      if (
        statusFilter === 'open_objections' &&
        !['open', 'closing_soon', 'extended_by_amendment'].includes(
          evaluateObjectionWindow(notice.objectionWindow, referenceDate).status,
        )
      ) {
        return false;
      }
    }

    if (q) {
      const haystack = [
        notice.id,
        notice.societyName,
        notice.registrationNumber,
        notice.jurisdictionLabel,
        notice.districtOrWard,
        notice.sourceReferenceCode,
        notice.changeSummary,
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
 * Builds chronological version history for a notice group (oldest version first).
 */
export function buildVersionChain(notice, allNotices = []) {
  if (!notice) return [];
  const groupId = notice.noticeGroupId || notice.id;
  const members = allNotices.filter((n) => (n.noticeGroupId || n.id) === groupId);
  return members.sort((a, b) => {
    const versionDiff = (a.version || 1) - (b.version || 1);
    if (versionDiff !== 0) return versionDiff;
    const dateA = parseIsoDate(a.publicationDate) ?? 0;
    const dateB = parseIsoDate(b.publicationDate) ?? 0;
    return dateA - dateB;
  });
}

/**
 * Detects whether an election notice records a changed / replaced Election Officer.
 */
export function detectOfficerChange(notice) {
  const officer = notice?.electionOfficer;
  if (!officer || (!officer.previousDesignation && !officer.changedFromOrderRef)) {
    return {
      hasChanged: false,
      previousDesignation: null,
      changedFromOrderRef: null,
      currentDesignation: officer?.designation || 'Not notified',
      currentOrderRef: officer?.orderRef || null,
    };
  }
  return {
    hasChanged: true,
    previousDesignation: officer.previousDesignation || 'Previous officer order recorded',
    changedFromOrderRef: officer.changedFromOrderRef || null,
    currentDesignation: officer.designation || 'Replacement officer designation not notified',
    currentOrderRef: officer.orderRef || null,
  };
}

/**
 * Separates statutory rules from society-specific bylaws.
 */
export function splitRulesByAuthority(rules = []) {
  const statutory = [];
  const bylaw = [];
  for (const rule of rules) {
    const layer = rule?.layer || rule?.ruleLayer;
    if (layer === 'bylaw') {
      bylaw.push(rule);
    } else {
      statutory.push(rule);
    }
  }
  return { statutory, bylaw };
}

/**
 * Returns whether an attachment status needs user caution/recovery action.
 */
export function hasAttachmentIssue(attachmentStatus) {
  return attachmentStatus && attachmentStatus !== 'available';
}

export function describeAttachmentStatus(attachmentStatus) {
  switch (attachmentStatus) {
    case 'available':
      return { severity: 'ok', label: 'Attachment listed' };
    case 'missing_attachment':
      return { severity: 'warning', label: 'Missing voter list attachment' };
    case 'unreadable_scan':
      return { severity: 'warning', label: 'Unreadable / low-resolution scan' };
    case 'broken_link':
      return { severity: 'error', label: 'Broken or unavailable source link' };
    case 'pending_upload':
      return { severity: 'info', label: 'Pending official upload' };
    default:
      return { severity: 'warning', label: 'Attachment status unverified' };
  }
}

/**
 * Summarizes checklist completion state.
 */
export function validateChecklistSelection(items = [], checkedIds = []) {
  const checkedSet = new Set(checkedIds);
  const completedItems = items.filter((item) => checkedSet.has(item.id));
  const missingRequired = items.filter((item) => item.required && !checkedSet.has(item.id));
  const percent = items.length === 0 ? 0 : Math.round((completedItems.length / items.length) * 100);
  return {
    total: items.length,
    completedCount: completedItems.length,
    missingRequired,
    isReady: missingRequired.length === 0 && items.length > 0,
    percent,
  };
}

/**
 * Redacts personal/confidential identifiers from free-text preparation notes so
 * exported/printable notes stay privacy-safe by default.
 */
export function redactPrivateText(rawText) {
  if (typeof rawText !== 'string' || !rawText) return '';
  return rawText
    // Email addresses
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    // PAN-like identifiers (5 letters, 4 digits, 1 letter)
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED_PAN]')
    // 12-digit ID numbers (with optional spaces/hyphens)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]')
    // 10-digit Indian mobile numbers (with optional +91 prefix)
    .replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    // Membership / folio / share certificate numbers
    .replace(
      /\b(folio|member(?:ship)?\s*(?:no\.?|id|#)|share\s*cert(?:ificate)?\s*(?:no\.?|#))\s*[:#-]?\s*[A-Z0-9/-]{3,}\b/gi,
      '$1 [REDACTED_REF]',
    )
    // Flat / house / unit numbers
    .replace(/\b(flat|apt|unit|house|h\.?\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{1,10}\b/gi, '$1 [REDACTED_UNIT]');
}

/**
 * Builds plain-text printable preparation notes (redacted by default).
 */
export function buildPrintableNotes({
  notice,
  mode = 'omission',
  checklistItems = [],
  checkedIds = [],
  privateNotes = '',
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const checkedSet = new Set(checkedIds);
  const progress = validateChecklistSelection(checklistItems, checkedIds);
  const freshness = evaluateFreshness(notice?.lastVerifiedDate, referenceDate);
  const objWindow = evaluateObjectionWindow(notice?.objectionWindow, referenceDate);
  const officerChange = detectOfficerChange(notice);
  const safeNotes = redactPrivateText(privateNotes.trim());

  const lines = [
    'COOPERATIVE SOCIETY VOTER ROLL CORRECTION — PREPARATION NOTES',
    'DISCLAIMER: Personal preparation notes only. NOT an official filing, NOT legal advice.',
    'Do NOT include sensitive identity numbers or unredacted membership records in shared copies.',
    '----------------------------------------------------------------',
    `Prepared on (reference date): ${referenceDate}`,
    `Correction type: ${mode === 'omission' ? 'Omission from voter list' : 'Inaccurate entry / clerical error'}`,
  ];

  if (notice) {
    lines.push(
      `Society: ${notice.societyName}`,
      `Registration number: ${notice.registrationNumber}`,
      `Jurisdiction: ${notice.jurisdictionLabel}`,
      `District / Ward: ${notice.districtOrWard}`,
      `Notice ID & Version: ${notice.id} (v${notice.version}, ${notice.revisionStatus})`,
      `Data kind: ${notice.dataKind === 'illustrative_demo' ? 'ILLUSTRATIVE DEMO RECORD' : 'Official Reference'}`,
      `Source URL: ${notice.officialSourceUrl || 'Not available'}`,
      `Publication date: ${notice.publicationDate || 'Not notified'}`,
      `Effective date: ${notice.effectiveDate || 'Not notified'}`,
      `Last verified: ${notice.lastVerifiedDate || 'Unknown'} (${freshness.label})`,
      `Draft voter list date: ${notice.draftVoterList?.date || 'Not notified'} [${notice.draftVoterList?.status || 'unknown'}]`,
      `Final voter list date: ${notice.finalVoterList?.date || 'Not notified'} [${notice.finalVoterList?.status || 'unknown'}]`,
      `Objection window: ${notice.objectionWindow?.notifiedText || 'Not notified'} (${objWindow.label})`,
      `Submission channel: ${notice.submissionChannel?.mode || 'Not notified'}`,
      `Election Officer: ${officerChange.currentDesignation}${officerChange.hasChanged ? ' [CHANGED FROM PREVIOUS ORDER]' : ''}`,
      `Attachment status: ${describeAttachmentStatus(notice.attachmentStatus).label}`,
    );
  }

  lines.push(
    '----------------------------------------------------------------',
    `CHECKLIST PROGRESS: ${progress.completedCount}/${progress.total} items completed (${progress.percent}%)`,
  );

  for (const item of checklistItems) {
    const mark = checkedSet.has(item.id) ? '[x]' : '[ ]';
    const layerTag = item.ruleLayer === 'bylaw' ? 'SOCIETY BYLAW' : 'STATUTORY';
    const reqTag = item.required ? 'REQUIRED' : 'OPTIONAL';
    lines.push(`${mark} [${layerTag} | ${reqTag}] ${item.label}`);
  }

  if (progress.missingRequired.length > 0) {
    lines.push(
      '',
      `MISSING REQUIRED ITEMS (${progress.missingRequired.length}):`,
      ...progress.missingRequired.map((item) => `- ${item.label}`),
    );
  }

  if (safeNotes) {
    lines.push('', 'LOCAL NOTES (AUTO-REDACTED):', safeNotes);
  }

  lines.push(
    '----------------------------------------------------------------',
    'REMINDER: Always verify dates, officer order numbers, and submission channels on the official Registrar/SCEA notice board before filing.',
  );

  return lines.join('\n');
}

/**
 * Computes summary counts across the latest (non-superseded) notices.
 */
export function buildElectionNoticeSummary(notices = [], referenceDate = CATALOG_REFERENCE_DATE) {
  const overlapMap = findOverlappingSocietyNames(notices);
  const currentNotices = notices.filter((n) => n.revisionStatus !== 'superseded');
  const staleCount = currentNotices.filter(
    (n) => evaluateFreshness(n.lastVerifiedDate, referenceDate).status === 'stale',
  ).length;
  const unavailableCount = currentNotices.filter((n) => n.sourceStatus === 'unavailable').length;
  const attachmentIssueCount = currentNotices.filter((n) =>
    hasAttachmentIssue(n.attachmentStatus),
  ).length;
  const officerChangedCount = currentNotices.filter(
    (n) => detectOfficerChange(n).hasChanged,
  ).length;
  const revisedOrPostponedCount = currentNotices.filter(
    (n) => n.revisionStatus === 'revised' || n.changeType === 'postponement',
  ).length;
  const overlappingNameGroups = Object.keys(overlapMap).length;

  return {
    totalRecords: notices.length,
    activeNotices: currentNotices.length,
    staleCount,
    unavailableCount,
    attachmentIssueCount,
    officerChangedCount,
    revisedOrPostponedCount,
    overlappingNameGroups,
    overlapMap,
  };
}
