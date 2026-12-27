/**
 * @file trackerEngine.js
 * @description Pure domain logic for parsing, validating, date/timezone boundary
 * evaluation, version/phase linking, accessibility checks, conflict detection,
 * filtering, provenance lookup, and printable hearing preparation packs (#6206).
 */

import {
  FRESHNESS_THRESHOLDS,
  JURISDICTION_RULES,
  NOTICE_STATUSES,
  TRACKER_REFERENCE_DATE,
} from './catalog.js';
import {
  escapeCsvCell,
  sanitizeRecordForExport,
  validateOfficialSourceUrl,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Parses an ISO calendar date (`YYYY-MM-DD`) strictly, rejecting impossible dates
 * such as `2026-02-30`.
 */
export function parseIsoDateOnly(value) {
  if (typeof value !== 'string' || !ISO_DATE_ONLY.test(value.trim())) return null;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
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
 * Parses a deadline string preserving whether an explicit timezone was stated.
 * Never fabricates a timezone if missing from the source record.
 */
export function parseDeadlineWithTimezone(deadline, explicitTimezone = null) {
  if (!deadline || typeof deadline !== 'string' || !deadline.trim()) {
    return {
      status: 'unstated',
      date: null,
      hasExplicitTimezone: false,
      timezoneLabel: explicitTimezone || null,
      raw: deadline || null,
    };
  }

  const trimmed = deadline.trim();
  if (ISO_DATETIME_WITH_TZ.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return {
        status: 'invalid',
        date: null,
        hasExplicitTimezone: true,
        timezoneLabel: explicitTimezone || 'UTC offset in timestamp',
        raw: trimmed,
      };
    }
    return {
      status: 'valid',
      date: parsed,
      hasExplicitTimezone: true,
      timezoneLabel: explicitTimezone || (trimmed.endsWith('Z') ? 'UTC' : 'Offset stated in timestamp'),
      raw: trimmed,
    };
  }

  const dateOnly = parseIsoDateOnly(trimmed);
  if (dateOnly) {
    // End of calendar day in UTC strictly as a boundary comparison fallback,
    // while explicitly flagging that no timezone was stated on the date-only string.
    const endOfDayUtc = new Date(dateOnly.getTime() + MS_PER_DAY - 1);
    return {
      status: 'valid_date_only',
      date: endOfDayUtc,
      hasExplicitTimezone: Boolean(explicitTimezone),
      timezoneLabel: explicitTimezone || null,
      raw: trimmed,
    };
  }

  return {
    status: 'invalid',
    date: null,
    hasExplicitTimezone: Boolean(explicitTimezone),
    timezoneLabel: explicitTimezone || null,
    raw: trimmed,
  };
}

/**
 * Evaluates verification freshness relative to a reference ISO date.
 * - 0–90 days: fresh
 * - 91–180 days: aging
 * - >180 days: stale
 * - missing/invalid/future: unknown
 */
export function evaluateFreshness(lastVerifiedDate, referenceDate = TRACKER_REFERENCE_DATE) {
  const verified = parseIsoDateOnly(lastVerifiedDate);
  const reference = parseIsoDateOnly(referenceDate);
  if (!verified || !reference) {
    return { status: 'unknown', daysSinceVerified: null, label: 'Verification date unavailable' };
  }

  const diffDays = Math.floor((reference.getTime() - verified.getTime()) / MS_PER_DAY);
  if (diffDays < 0) {
    return { status: 'unknown', daysSinceVerified: diffDays, label: 'Check verification date (future date)' };
  }
  if (diffDays <= FRESHNESS_THRESHOLDS.freshMaxDays) {
    return { status: 'fresh', daysSinceVerified: diffDays, label: `Verified ${diffDays}d ago` };
  }
  if (diffDays <= FRESHNESS_THRESHOLDS.agingMaxDays) {
    return { status: 'aging', daysSinceVerified: diffDays, label: `Aging (${diffDays}d since check)` };
  }
  return { status: 'stale', daysSinceVerified: diffDays, label: `Stale (${diffDays}d since check)` };
}

/**
 * Evaluates objection submission deadline status without inventing missing dates or timezones.
 */
export function evaluateDeadlineStatus(commentWindow, referenceNow = `${TRACKER_REFERENCE_DATE}T12:00:00+05:30`) {
  if (!commentWindow || !commentWindow.deadline) {
    return {
      status: 'unstated',
      label: 'Deadline not stated in current record',
      daysRemaining: null,
      hasExplicitTimezone: false,
      timezoneLabel: commentWindow?.timezone || null,
      source: commentWindow?.deadlineSource || null,
      raw: commentWindow?.deadlineRaw || null,
    };
  }

  const parsed = parseDeadlineWithTimezone(commentWindow.deadline, commentWindow.timezone);
  const refDate = new Date(referenceNow);

  if (parsed.status === 'invalid' || Number.isNaN(refDate.getTime())) {
    return {
      status: 'invalid',
      label: 'Deadline format needs manual verification',
      daysRemaining: null,
      hasExplicitTimezone: parsed.hasExplicitTimezone,
      timezoneLabel: parsed.timezoneLabel,
      source: commentWindow.deadlineSource || null,
      raw: commentWindow.deadlineRaw || parsed.raw,
    };
  }

  const diffMs = parsed.date.getTime() - refDate.getTime();
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  if (diffMs < 0) {
    return {
      status: 'closed',
      label: 'Deadline passed (verify for any extension notice)',
      daysRemaining,
      hasExplicitTimezone: parsed.hasExplicitTimezone,
      timezoneLabel: parsed.timezoneLabel,
      source: commentWindow.deadlineSource || null,
      raw: commentWindow.deadlineRaw || parsed.raw,
    };
  }

  if (daysRemaining <= 7) {
    return {
      status: 'closing_soon',
      label: `Closing soon (${daysRemaining}d remaining)`,
      daysRemaining,
      hasExplicitTimezone: parsed.hasExplicitTimezone,
      timezoneLabel: parsed.timezoneLabel,
      source: commentWindow.deadlineSource || null,
      raw: commentWindow.deadlineRaw || parsed.raw,
    };
  }

  return {
    status: 'open',
    label: `Open (${daysRemaining}d remaining)`,
    daysRemaining,
    hasExplicitTimezone: parsed.hasExplicitTimezone,
    timezoneLabel: parsed.timezoneLabel,
    source: commentWindow.deadlineSource || null,
    raw: commentWindow.deadlineRaw || parsed.raw,
  };
}

/**
 * Formats an ISO timestamp or date cleanly with its explicitly stated timezone.
 */
export function formatDateWithTimezone(value, explicitTimezone = null) {
  if (!value) return 'Not stated';
  if (ISO_DATE_ONLY.test(value)) {
    return explicitTimezone ? `${value} (${explicitTimezone})` : `${value} (timezone not stated)`;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  const formatted = parsed.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: explicitTimezone && explicitTimezone.includes('IST') ? 'Asia/Kolkata' : 'UTC',
  });
  return explicitTimezone ? `${formatted} ${explicitTimezone}` : `${formatted} UTC`;
}

/**
 * Returns jurisdiction metadata, falling back neutrally if unknown.
 */
export function getJurisdictionContext(jurisdictionCode) {
  return (
    JURISDICTION_RULES[jurisdictionCode] || {
      code: jurisdictionCode || 'UNKNOWN',
      stateName: 'Jurisdiction not listed',
      czmaName: 'Verify relevant coastal zone management authority',
      defaultTimezone: null,
      timezoneAssumptionAllowed: false,
      guidanceNote:
        'Jurisdiction rules are not configured for this code. Confirm procedures directly with the issuing authority notice.',
    }
  );
}

/**
 * Validates that a notice record contains explicit required provenance fields and safe URLs.
 */
export function validateNoticeRecord(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'] };
  }

  for (const field of ['id', 'projectIdentifier', 'title', 'district', 'jurisdiction', 'issuingAuthority']) {
    if (!notice[field] || typeof notice[field] !== 'string' || !notice[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (!Object.prototype.hasOwnProperty.call(notice, 'sourceUrl')) {
    errors.push('Missing explicit field: sourceUrl');
  } else if (notice.sourceUrl !== null) {
    const urlCheck = validateOfficialSourceUrl(notice.sourceUrl, {
      allowDemoExample: Boolean(notice.isIllustrativeDemo),
    });
    if (!urlCheck.valid) {
      errors.push(`Invalid sourceUrl: ${urlCheck.reason}`);
    }
  }

  for (const dateField of ['effectiveDate', 'publicationDate', 'lastVerifiedDate']) {
    if (!Object.prototype.hasOwnProperty.call(notice, dateField)) {
      errors.push(`Missing explicit provenance date field: ${dateField}`);
    } else if (notice[dateField] !== null && !parseIsoDateOnly(notice[dateField])) {
      errors.push(`Invalid ISO date in ${dateField}: ${notice[dateField]}`);
    }
  }

  if (!NOTICE_STATUSES[notice.status]) {
    errors.push(`Unsupported notice status: ${notice.status}`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Summarizes document accessibility compliance, including required map alt text.
 */
export function getDocumentAccessibilitySummary(documents = []) {
  const safeDocs = Array.isArray(documents) ? documents : [];
  let mapsTotal = 0;
  let mapsWithAltText = 0;
  let taggedCount = 0;
  let selectableCount = 0;
  let missingAnnexures = 0;
  let brokenOrTimedOutLinks = 0;
  const gaps = [];

  for (const doc of safeDocs) {
    if (doc.isMissingAnnexure || doc.linkStatus === 'missing') {
      missingAnnexures += 1;
      gaps.push({
        documentId: doc.id,
        title: doc.title,
        type: 'missing_annexure',
        message: 'Referenced annexure is missing from the official notice packet.',
      });
    }
    if (doc.linkStatus === 'broken' || doc.linkStatus === 'timeout') {
      brokenOrTimedOutLinks += 1;
      gaps.push({
        documentId: doc.id,
        title: doc.title,
        type: 'broken_link',
        message:
          doc.linkStatus === 'timeout'
            ? 'Official document link timed out during verification.'
            : 'Official document link appears broken (HTTP 404 or unreachable).',
      });
    }

    const a11y = doc.accessibility || {};
    if (a11y.taggedPdf === true) taggedCount += 1;
    if (a11y.textSelectable === true) selectableCount += 1;
    if (a11y.taggedPdf === false) {
      gaps.push({
        documentId: doc.id,
        title: doc.title,
        type: 'untagged_pdf',
        message: 'PDF lacks structural tags for screen-reader navigation.',
      });
    }
    if (a11y.textSelectable === false) {
      gaps.push({
        documentId: doc.id,
        title: doc.title,
        type: 'scanned_image_pdf',
        message: 'Document appears to be a scanned image without selectable text.',
      });
    }

    if (doc.category === 'map') {
      mapsTotal += 1;
      if (a11y.altText && a11y.altText.trim().length >= 20) {
        mapsWithAltText += 1;
      } else {
        gaps.push({
          documentId: doc.id,
          title: doc.title,
          type: 'missing_map_alt_text',
          message: 'Map document is missing descriptive alternate text for non-visual readers.',
        });
      }
    }
  }

  return {
    totalDocuments: safeDocs.length,
    mapsTotal,
    mapsWithAltText,
    taggedCount,
    selectableCount,
    missingAnnexures,
    brokenOrTimedOutLinks,
    gaps,
  };
}

/**
 * Detects stale verification, unavailable source, conflicts, missing annexures,
 * broken links, accessibility gaps, and cancelled hearings for editorial review.
 */
export function detectConflictsAndDataIssues(notice, allNotices = [], referenceDate = TRACKER_REFERENCE_DATE) {
  const issues = [];
  if (!notice) return issues;

  const freshness = evaluateFreshness(notice.lastVerifiedDate, referenceDate);
  if (freshness.status === 'stale') {
    issues.push({
      code: 'stale_verification',
      severity: 'high',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      message: `Last verified ${freshness.daysSinceVerified} days ago (>180 days threshold). Re-check the official source before relying on details.`,
    });
  } else if (freshness.status === 'unknown') {
    issues.push({
      code: 'unknown_verification_date',
      severity: 'medium',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      message: 'Verification date is missing or invalid.',
    });
  }

  if (notice.sourceAvailability === 'unavailable') {
    issues.push({
      code: 'unavailable_source',
      severity: 'high',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      message: 'Official source portal could not be reached during the last check.',
    });
  }

  if (notice.status === 'cancelled') {
    issues.push({
      code: 'hearing_cancelled',
      severity: 'high',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      message: notice.cancellationInfo?.reasonStated
        ? `Hearing cancelled: ${notice.cancellationInfo.reasonStated}`
        : 'Hearing has been cancelled. Do not assume previous dates still apply.',
    });
  }

  if (notice.status === 'superseded' && notice.supersededById) {
    const newer = allNotices.find((item) => item.id === notice.supersededById);
    issues.push({
      code: 'superseded_version',
      severity: 'medium',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      message: newer
        ? `Superseded by ${newer.versionLabel}. Open the latest linked notice for current dates.`
        : 'Marked superseded, but the linked replacement record is missing from this index.',
    });
  }

  if (notice.commentWindow?.deadline && !notice.commentWindow.timezone) {
    issues.push({
      code: 'unstated_deadline_timezone',
      severity: 'medium',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      message: 'Submission deadline does not explicitly state a timezone in the source extract.',
    });
  }

  if (Array.isArray(notice.conflictFlags)) {
    for (const conflict of notice.conflictFlags) {
      issues.push({
        code: conflict.code || 'source_conflict',
        severity: conflict.severity || 'high',
        noticeId: notice.id,
        projectIdentifier: notice.projectIdentifier,
        message: conflict.message,
      });
    }
  }

  const a11ySummary = getDocumentAccessibilitySummary(notice.documents);
  for (const gap of a11ySummary.gaps) {
    issues.push({
      code: gap.type,
      severity: gap.type === 'missing_annexure' || gap.type === 'broken_link' ? 'high' : 'low',
      noticeId: notice.id,
      projectIdentifier: notice.projectIdentifier,
      documentTitle: gap.title,
      message: `${gap.title}: ${gap.message}`,
    });
  }

  return issues;
}

/**
 * Resolves all linked versions (initial notice, amendments, postponements, cancellations)
 * for a given notice within the same project identifier and phase.
 */
export function getVersionTimeline(notice, allNotices = []) {
  if (!notice) return [];
  const matching = allNotices.filter(
    (item) =>
      item.projectIdentifier === notice.projectIdentifier &&
      item.phase === notice.phase
  );
  if (matching.length === 0) return [notice];
  return matching.slice().sort((a, b) => {
    const versionDiff = (a.versionNumber || 0) - (b.versionNumber || 0);
    if (versionDiff !== 0) return versionDiff;
    return String(a.publicationDate || '').localeCompare(String(b.publicationDate || ''));
  });
}

/**
 * Returns distinct project phases linked under the same project identifier.
 */
export function getProjectPhases(projectIdentifier, allNotices = []) {
  if (!projectIdentifier) return [];
  const phaseMap = new Map();
  for (const item of allNotices) {
    if (item.projectIdentifier !== projectIdentifier) continue;
    const existing = phaseMap.get(item.phase);
    if (!existing || (item.versionNumber || 0) > (existing.versionNumber || 0)) {
      phaseMap.set(item.phase, item);
    }
  }
  return Array.from(phaseMap.values()).sort((a, b) =>
    String(a.phase).localeCompare(String(b.phase))
  );
}

/**
 * Strict editorial review gate: only `approved` explanations with reviewer role
 * and date are publishable beside official source wording.
 */
export function getPublishableExplanation(editorialSummaryId, editorialExplanations = []) {
  if (!editorialSummaryId || !Array.isArray(editorialExplanations)) return null;
  const entry = editorialExplanations.find((item) => item.id === editorialSummaryId);
  if (!entry) return null;
  if (
    entry.reviewStatus !== 'approved' ||
    !entry.reviewerRole ||
    !entry.reviewedDate
  ) {
    return null;
  }
  return entry;
}

/**
 * Returns community concerns strictly separated from factual project records.
 */
export function getCommunitySubmissionsForNotice(noticeId, submissions = []) {
  if (!noticeId || !Array.isArray(submissions)) return [];
  return submissions.filter((item) => item.noticeId === noticeId);
}

/**
 * Returns immutable provenance log entries for a notice's indexed documents.
 */
export function getProvenanceForNotice(notice, provenanceLog = []) {
  if (!notice || !Array.isArray(provenanceLog)) return [];
  const docProvIds = new Set(
    (notice.documents || []).map((doc) => doc.provenanceId).filter(Boolean)
  );
  return provenanceLog.filter(
    (entry) => entry.noticeId === notice.id || docProvIds.has(entry.id)
  );
}

/**
 * Filters and sorts notices by district, jurisdiction/state, project identifier,
 * issuing authority, phase, status, data-quality flag, and free-text query.
 */
export function filterAndSortNotices(notices = [], filters = {}, referenceDate = TRACKER_REFERENCE_DATE) {
  const {
    query = '',
    district = 'all',
    jurisdiction = 'all',
    projectIdentifier = 'all',
    authority = 'all',
    phase = 'all',
    status = 'all',
    dataFlag = 'all',
    sortBy = 'hearing_asc',
  } = filters;

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = notices.filter((notice) => {
    if (district !== 'all' && notice.district !== district) return false;
    if (jurisdiction !== 'all' && notice.jurisdiction !== jurisdiction) return false;
    if (projectIdentifier !== 'all' && notice.projectIdentifier !== projectIdentifier) return false;
    if (authority !== 'all' && notice.issuingAuthority !== authority) return false;
    if (phase !== 'all' && notice.phase !== phase) return false;
    if (status !== 'all' && notice.status !== status) return false;

    if (dataFlag !== 'all') {
      const issues = detectConflictsAndDataIssues(notice, notices, referenceDate);
      if (dataFlag === 'missing_annexures' && !issues.some((i) => i.code === 'missing_annexure')) {
        return false;
      }
      if (dataFlag === 'broken_links' && !issues.some((i) => i.code === 'broken_link')) {
        return false;
      }
      if (
        dataFlag === 'stale_or_conflict' &&
        !issues.some((i) =>
          ['stale_verification', 'unavailable_source', 'deadline_text_mismatch', 'source_conflict'].includes(i.code)
        )
      ) {
        return false;
      }
      if (
        dataFlag === 'accessibility_gaps' &&
        !issues.some((i) => ['untagged_pdf', 'scanned_image_pdf', 'missing_map_alt_text'].includes(i.code))
      ) {
        return false;
      }
    }

    if (normalizedQuery) {
      const haystack = [
        notice.title,
        notice.projectIdentifier,
        notice.district,
        notice.state,
        notice.issuingAuthority,
        notice.phase,
        notice.crzCategoryStated,
        notice.venue,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });

  const sorted = filtered.slice().sort((a, b) => {
    if (sortBy === 'publication_desc') {
      return String(b.publicationDate || '').localeCompare(String(a.publicationDate || ''));
    }
    if (sortBy === 'district_asc') {
      return String(a.district || '').localeCompare(String(b.district || ''));
    }
    if (sortBy === 'deadline_asc') {
      const da = a.commentWindow?.deadline || '9999-12-31';
      const db = b.commentWindow?.deadline || '9999-12-31';
      return String(da).localeCompare(String(db));
    }
    // Default: upcoming/stated hearing date first, reference entries without dates last.
    const ha = a.hearingDate || '9999-12-31';
    const hb = b.hearingDate || '9999-12-31';
    return String(ha).localeCompare(String(hb));
  });

  return sorted;
}

/**
 * Generates a structured plain-text printable hearing preparation pack while
 * clearly separating official facts, community concerns, and non-legal personal notes.
 */
export function buildHearingPreparationPack({
  notice,
  allNotices = [],
  editorialExplanation = null,
  communitySubmissions = [],
  provenanceEntries = [],
  checkedChecklistIds = [],
  checklistPrompts = [],
  personalNote = null,
  includePersonalNote = false,
  includeContactDetails = false,
  referenceDate = TRACKER_REFERENCE_DATE,
}) {
  const safeNotice = sanitizeRecordForExport(notice);
  const freshness = evaluateFreshness(safeNotice.lastVerifiedDate, referenceDate);
  const deadline = evaluateDeadlineStatus(safeNotice.commentWindow);
  const versions = getVersionTimeline(safeNotice, allNotices);
  const issues = detectConflictsAndDataIssues(safeNotice, allNotices, referenceDate);

  const lines = [
    '========================================================================',
    'CRZ PUBLIC HEARING PREPARATION PACK (NOT A LEGAL FILING OR SUBMISSION)',
    '========================================================================',
    safeNotice.isIllustrativeDemo
      ? 'SOURCE TYPE: ILLUSTRATIVE WORKFLOW DEMO (fictional .example URLs — not an official government notice).'
      : 'SOURCE TYPE: Official portal reference record — verify latest status directly with issuing authority.',
    '',
    '1. OFFICIAL PROJECT & HEARING FACTS',
    `Title: ${safeNotice.title}`,
    `Project ID: ${safeNotice.projectIdentifier} | Phase: ${safeNotice.phase}`,
    `District / State: ${safeNotice.district}, ${safeNotice.state} (${safeNotice.jurisdiction})`,
    `Issuing Authority: ${safeNotice.issuingAuthority}`,
    `Version: ${safeNotice.versionLabel} | Status: ${NOTICE_STATUSES[safeNotice.status]?.label || safeNotice.status}`,
    `Publication Date: ${safeNotice.publicationDate || 'Not stated'}`,
    `Effective Date: ${safeNotice.effectiveDate || 'Not stated'}`,
    `Last Verified Date: ${safeNotice.lastVerifiedDate || 'Not stated'} (${freshness.label})`,
    `Official Source URL: ${safeNotice.sourceUrl || 'Not stated'}`,
    `Hearing Date: ${safeNotice.hearingDate ? formatDateWithTimezone(safeNotice.hearingDate, safeNotice.hearingTimezone) : 'Not stated'}`,
    `Venue: ${safeNotice.venue || 'Not stated'}`,
    `Submission Deadline: ${deadline.raw || 'Not stated'} (${deadline.label})`,
    `Deadline Timezone: ${deadline.timezoneLabel || 'Not stated in source'}`,
    `Deadline Source: ${deadline.source || 'Not stated'}`,
    `Official Channel Guidance: ${safeNotice.commentWindow?.officialChannelInstructions || 'Verify on official notice.'}`,
  ];

  if (safeNotice.cancellationInfo) {
    lines.push(
      `Cancellation Info: ${safeNotice.cancellationInfo.reasonStated} (${safeNotice.cancellationInfo.sourceCitation})`
    );
  }

  if (editorialExplanation) {
    lines.push(
      '',
      '2. APPROVED EDITORIAL PLAIN-LANGUAGE EXPLANATION (NOT OFFICIAL TEXT)',
      `${editorialExplanation.plainLanguageText}`,
      `Reviewed by: ${editorialExplanation.reviewerRole} on ${editorialExplanation.reviewedDate}`
    );
  }

  if (versions.length > 1) {
    lines.push('', '3. LINKED VERSION TIMELINE');
    for (const version of versions) {
      lines.push(`- ${version.versionLabel} | Published: ${version.publicationDate || 'N/A'} | Status: ${version.status}`);
    }
  }

  lines.push('', '4. DOCUMENT READING CHECKLIST');
  for (const prompt of checklistPrompts) {
    const done = checkedChecklistIds.includes(prompt.id);
    lines.push(`[${done ? 'x' : ' '}] ${prompt.label}`);
  }

  lines.push('', '5. INDEXED DOCUMENTS, ACCESSIBILITY & MAP ALT TEXT');
  for (const doc of safeNotice.documents || []) {
    lines.push(`- ${doc.title} (${doc.category}) | Link status: ${doc.linkStatus} | URL: ${doc.url || 'Missing'}`);
    if (doc.accessibility?.altText) {
      lines.push(`  Map alternate text: ${doc.accessibility.altText}`);
    }
    if (doc.accessibility?.notes) {
      lines.push(`  Accessibility note: ${doc.accessibility.notes}`);
    }
  }

  if (issues.length > 0) {
    lines.push('', '6. DATA QUALITY, STALENESS, CONFLICT & MISSING ANNEXURE FLAGS');
    for (const issue of issues) {
      lines.push(`- [${issue.severity.toUpperCase()}] ${issue.message}`);
    }
  }

  lines.push('', '7. COMMUNITY CONCERNS & OPINIONS (STRICTLY NON-OFFICIAL)');
  if (communitySubmissions.length === 0) {
    lines.push('- No recorded community concerns linked to this notice version.');
  } else {
    for (const item of communitySubmissions) {
      lines.push(`- [${item.category}] ${item.summary} (${item.sourceLabel})`);
    }
  }

  if (includePersonalNote && personalNote) {
    lines.push(
      '',
      '8. PERSONAL PREPARATION NOTES (PRIVATE DRAFT — NOT A LEGAL FILING)',
      `Key Concern: ${personalNote.keyConcern || '—'}`,
      `Document / Page Reference: ${personalNote.documentReference || '—'}`,
      `Map Sheet / Landmark: ${personalNote.mapReference || '—'}`,
      `Questions for Hearing: ${personalNote.questionsForHearing || '—'}`,
      `Requested Clarification: ${personalNote.requestedClarification || '—'}`
    );
    if (includeContactDetails && personalNote.optionalContact) {
      lines.push(`Personal Contact (user-added): ${personalNote.optionalContact}`);
    } else {
      lines.push('Personal Contact: Omitted from exported pack.');
    }
  }

  lines.push('', '9. PROVENANCE LOG');
  for (const prov of provenanceEntries) {
    lines.push(
      `- ${prov.documentTitle} | Captured: ${prov.capturedDate} | Checked: ${prov.lastCheckedDate} | Status: ${prov.verificationStatus} | Ref: ${prov.checksumOrRef}`
    );
  }

  return lines.join('\n');
}

/**
 * Exports editorial review issues as formula-injection-safe CSV text.
 */
export function buildEditorialIssuesCsv(issues = []) {
  const headers = ['Severity', 'Code', 'Project ID', 'Notice ID', 'Document', 'Message'];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const issue of issues) {
    rows.push(
      [
        issue.severity || '',
        issue.code || '',
        issue.projectIdentifier || '',
        issue.noticeId || '',
        issue.documentTitle || '',
        issue.message || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

/**
 * Simulated async loader exercising loading, ready, empty, error, stale-data,
 * and unavailable-source states cleanly without external network calls.
 */
export async function loadTrackerCatalog({ mode = 'ready', notices = [] } = {}) {
  await Promise.resolve();
  if (mode === 'error') {
    return {
      status: 'error',
      notices: [],
      errorMessage: 'The CRZ notice catalog could not be retrieved. Retry loading or switch to the verified offline snapshot.',
    };
  }
  if (mode === 'unavailable') {
    return {
      status: 'unavailable',
      notices: [],
      errorMessage: 'The upstream public hearing source is temporarily unavailable (HTTP 503 simulation). Try again later or use cached local notes.',
    };
  }
  if (mode === 'empty') {
    return {
      status: 'empty',
      notices: [],
      errorMessage: null,
    };
  }
  if (mode === 'stale') {
    return {
      status: 'stale',
      notices: notices.filter((item) => item.status === 'active' && item.lastVerifiedDate < '2026-06-01'),
      errorMessage: 'Showing stale snapshot records (>180 days since last verification). Cross-check directly with official portals before acting.',
    };
  }
  return {
    status: 'ready',
    notices,
    errorMessage: null,
  };
}
