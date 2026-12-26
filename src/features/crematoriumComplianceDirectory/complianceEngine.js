/**
 * Pure domain logic for the Crematorium and Cemetery Environmental Compliance Notice Directory (#6222).
 *
 * Handles:
 * - Filtering facilities by jurisdiction, local authority, operating body, facility type,
 *   notice category, and notice status/health flags.
 * - Grouping multiple facilities under one local authority.
 * - Evaluating notice link health (live / expired / broken / unavailable) and verification freshness.
 * - Strict inspection-date gating (only shown when published by an authorized body).
 * - Building revision timelines and before/after diffs for amended/superseded conditions.
 * - Neutral authority enquiry routing (municipal vs pollution-control board).
 * - Validating and creating local-only missing-document reports with PII/bereavement redaction.
 * - Printable source references and formula-safe CSV / Markdown / JSON exporters.
 */

import { CPCB_DIRECTORY_SOURCE } from './catalog.js';
import {
  detectAccusatoryLanguage,
  detectPersonalOrBereavementData,
  escapeCsvCell,
  redactSensitiveText,
  stripProhibitedKeys,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  MISSING_DOC_TYPES,
  classifySourceDomain,
  diffIsoDays,
  isSafeHttpsUrl,
  isValidIsoDate,
} from './schemas.js';

/**
 * Assesses source verification freshness against `referenceDate`.
 */
export function assessVerificationFreshness(
  lastVerifiedDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  if (!isValidIsoDate(lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return { state: 'unknown', ageDays: null, isStale: true };
  }
  const ageDays = diffIsoDays(lastVerifiedDate, referenceDate);
  if (ageDays < 0) {
    return { state: 'future_dated', ageDays, isStale: true };
  }
  if (ageDays > staleAfterDays) {
    return { state: 'stale', ageDays, isStale: true };
  }
  return { state: 'current', ageDays, isStale: false };
}

/**
 * Evaluates a notice's link health, expiry, URL safety, domain classification, and freshness.
 * Never silently hides broken, expired, or unavailable documents.
 */
export function assessNoticeLinkHealth(
  notice,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const urlValid = isSafeHttpsUrl(notice?.officialSourceUrl);
  const domainKind = urlValid ? classifySourceDomain(notice.officialSourceUrl) : 'invalid';
  const freshness = assessVerificationFreshness(
    notice?.lastVerifiedDate,
    referenceDate,
    staleAfterDays
  );

  const isDateExpired =
    Boolean(notice?.expiryDate) &&
    isValidIsoDate(notice.expiryDate) &&
    isValidIsoDate(referenceDate) &&
    diffIsoDays(notice.expiryDate, referenceDate) > 0;

  let effectiveLinkState = 'live';
  let recoveryGuidance = 'Open the original official source URL to confirm verbatim wording.';

  if (!urlValid || notice?.linkStatus === 'broken') {
    effectiveLinkState = 'broken';
    recoveryGuidance =
      'Official document link is broken or invalid. Check the issuing authority’s archive or prepare a missing-document report.';
  } else if (notice?.linkStatus === 'expired' || isDateExpired) {
    effectiveLinkState = 'expired';
    recoveryGuidance =
      'Document validity period has passed or the link is marked expired. Check whether a renewal or amended order has been published.';
  } else if (notice?.linkStatus === 'unavailable') {
    effectiveLinkState = 'unavailable';
    recoveryGuidance =
      'Source portal is temporarily unreachable. Retry later or request a copy through the authority’s published public-record channel.';
  } else if (freshness.isStale) {
    recoveryGuidance =
      freshness.state === 'future_dated'
        ? 'Verification date is in the future relative to the review date; editorial review required.'
        : `Last verified ${freshness.ageDays} days ago (over ${staleAfterDays}-day review window). Re-check the official source.`;
  }

  return {
    effectiveLinkState,
    urlValid,
    domainKind,
    isDateExpired,
    isSuperseded: Boolean(notice?.supersededByNoticeId),
    freshness,
    needsAttention:
      effectiveLinkState !== 'live' ||
      freshness.isStale ||
      Boolean(notice?.supersededByNoticeId),
    recoveryGuidance,
  };
}

/**
 * Returns inspection date metadata ONLY when both a valid ISO date and an
 * authorized publishing body are present.
 */
export function getPublishedInspectionInfo(record) {
  const date = record?.inspectionRecord?.date ?? record?.inspectionDate ?? null;
  const publishedBy =
    record?.inspectionRecord?.publishedBy ?? record?.inspectionPublishedBy ?? null;
  const trimmedPublisher = String(publishedBy || '').trim();
  const hasValidDate = isValidIsoDate(date);

  if (!hasValidDate || !trimmedPublisher) {
    return {
      isPublished: false,
      date: null,
      publishedBy: null,
      referenceUrl: null,
      summary: 'No inspection date published by an authorized body.',
    };
  }

  const refUrl = record?.inspectionRecord?.referenceUrl ?? null;
  return {
    isPublished: true,
    date,
    publishedBy: trimmedPublisher,
    referenceUrl: isSafeHttpsUrl(refUrl) ? refUrl : null,
    summary: String(record?.inspectionRecord?.summary || '').trim(),
  };
}

/**
 * Computes summary flags across a facility's notices without inferring legal compliance or violations.
 */
export function evaluateFacilityComplianceSummary(
  facility,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const notices = Array.isArray(facility?.notices) ? facility.notices : [];
  const assessments = notices.map((notice) => ({
    notice,
    health: assessNoticeLinkHealth(notice, referenceDate, staleAfterDays),
  }));

  const brokenCount = assessments.filter((a) => a.health.effectiveLinkState === 'broken').length;
  const expiredCount = assessments.filter((a) => a.health.effectiveLinkState === 'expired').length;
  const unavailableCount = assessments.filter((a) => a.health.effectiveLinkState === 'unavailable').length;
  const staleCount = assessments.filter((a) => a.health.freshness.isStale).length;
  const supersededCount = assessments.filter((a) => a.health.isSuperseded).length;
  const amendedCount = notices.filter((n) => n.eventType === 'amended_condition').length;

  return {
    totalNotices: notices.length,
    brokenCount,
    expiredCount,
    unavailableCount,
    staleCount,
    supersededCount,
    amendedCount,
    hasLinkOrFreshnessAlert: brokenCount > 0 || expiredCount > 0 || unavailableCount > 0 || staleCount > 0,
    inspection: getPublishedInspectionInfo(facility),
    categoriesPresent: [...new Set(notices.map((n) => n.category))],
  };
}

/**
 * Filters facilities across multiple facets.
 */
export function filterFacilities(
  facilities = [],
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const jurisdiction = String(filters.jurisdiction || 'all');
  const localAuthorityId = String(filters.localAuthorityId || 'all');
  const operatingBody = String(filters.operatingBody || 'all');
  const facilityType = String(filters.facilityType || 'all');
  const noticeCategory = String(filters.noticeCategory || 'all');
  const statusFlag = String(filters.statusFlag || 'all');

  return facilities.filter((facility) => {
    if (jurisdiction !== 'all' && facility.jurisdiction !== jurisdiction) return false;
    if (localAuthorityId !== 'all' && facility.localAuthorityId !== localAuthorityId) return false;
    if (operatingBody !== 'all' && facility.operatingBodyName !== operatingBody) return false;
    if (facilityType !== 'all' && facility.facilityType !== facilityType) return false;

    const notices = Array.isArray(facility.notices) ? facility.notices : [];
    if (noticeCategory !== 'all' && !notices.some((n) => n.category === noticeCategory)) {
      return false;
    }

    if (statusFlag !== 'all') {
      const summary = evaluateFacilityComplianceSummary(facility, referenceDate, staleAfterDays);
      if (statusFlag === 'broken_link' && summary.brokenCount === 0) return false;
      if (statusFlag === 'expired_link' && summary.expiredCount === 0) return false;
      if (statusFlag === 'unavailable' && summary.unavailableCount === 0) return false;
      if (statusFlag === 'stale' && summary.staleCount === 0) return false;
      if (statusFlag === 'amended' && summary.amendedCount === 0 && summary.supersededCount === 0) {
        return false;
      }
      if (statusFlag === 'no_inspection' && summary.inspection.isPublished) return false;
    }

    if (query) {
      const haystack = [
        facility.name,
        facility.city,
        facility.ward,
        facility.jurisdiction,
        facility.localAuthorityName,
        facility.operatingBodyName,
        ...notices.flatMap((n) => [n.title, n.summary, n.category, n.issuingAuthority]),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Groups facilities under their Local Authority so multiple facilities under one authority
 * are clearly indexed and navigable together.
 */
export function groupFacilitiesByAuthority(facilities = []) {
  const byAuthority = new Map();
  for (const facility of facilities) {
    const key = facility.localAuthorityId || 'unknown-authority';
    if (!byAuthority.has(key)) {
      byAuthority.set(key, {
        localAuthorityId: key,
        localAuthorityName: facility.localAuthorityName || 'Unspecified Local Authority',
        jurisdiction: facility.jurisdiction || 'Unspecified',
        facilities: [],
      });
    }
    byAuthority.get(key).facilities.push(facility);
  }
  return [...byAuthority.values()]
    .map((group) => ({
      ...group,
      facilities: [...group.facilities].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.localAuthorityName.localeCompare(b.localAuthorityName));
}

/**
 * Extracts a chronological revision timeline of notices across one facility or all facilities.
 */
export function buildRevisionTimeline(
  facilities = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const entries = [];
  for (const facility of facilities) {
    const notices = Array.isArray(facility.notices) ? facility.notices : [];
    const byId = new Map(notices.map((n) => [n.id, n]));

    for (const notice of notices) {
      const sortDate = notice.effectiveDate || notice.publicationDate || notice.lastVerifiedDate;
      const health = assessNoticeLinkHealth(notice, referenceDate, staleAfterDays);
      const supersedesNotice = notice.supersedesNoticeId ? byId.get(notice.supersedesNoticeId) || null : null;
      const supersededByNotice = notice.supersededByNoticeId ? byId.get(notice.supersededByNoticeId) || null : null;

      entries.push({
        facilityId: facility.id,
        facilityName: facility.name,
        localAuthorityName: facility.localAuthorityName,
        jurisdiction: facility.jurisdiction,
        notice,
        sortDate,
        health,
        supersedesTitle: supersedesNotice?.title || null,
        supersededByTitle: supersededByNotice?.title || null,
        diff: diffAmendedCondition(notice, supersedesNotice),
      });
    }
  }

  return entries.sort((a, b) => String(b.sortDate || '').localeCompare(String(a.sortDate || '')));
}

/**
 * Returns a side-by-side condition diff when a notice amends or supersedes a previous condition.
 */
export function diffAmendedCondition(currentNotice, previousNotice = null) {
  const previousText = String(
    currentNotice?.previousConditionText ?? previousNotice?.conditionText ?? ''
  ).trim();
  const revisedText = String(currentNotice?.conditionText ?? '').trim();

  if (!previousText || !revisedText || previousText === revisedText) {
    return null;
  }

  return {
    previousNoticeId: currentNotice?.supersedesNoticeId || previousNotice?.id || null,
    previousText,
    revisedText,
  };
}

/**
 * Routes an enquiry topic to the responsible municipal or pollution-control authority channel
 * without inventing contact numbers/emails or claiming jurisdiction over a specific site.
 */
export function routeComplianceEnquiry(topic, facility = null) {
  const pollutionTopics = new Set([
    'emissions_controls',
    'wastewater',
    'waste_handling',
    'environmental_permission',
  ]);
  const isPollutionTopic = pollutionTopics.has(topic);

  const steps = [];
  if (isPollutionTopic) {
    steps.push({
      role: 'Pollution-Control Authority (SPCB / PCC)',
      action:
        'Use the verified CPCB SPCB/PCC directory to locate your State Pollution Control Board or Pollution Control Committee, then confirm the current public-enquiry channel and jurisdiction on its site.',
      officialUrl: CPCB_DIRECTORY_SOURCE?.canonicalUrl || 'https://cpcb.gov.in/spcbs-pccs',
      sourceTitle: CPCB_DIRECTORY_SOURCE?.title || 'CPCB SPCBs and PCCs directory',
      lastVerifiedDate: CPCB_DIRECTORY_SOURCE?.lastVerifiedAt || null,
    });
  }

  steps.push({
    role: 'Local Authority / Operating Body',
    action: facility
      ? `Confirm published notice availability and maintenance details with ${facility.localAuthorityName} (operating body: ${facility.operatingBodyName}).`
      : 'Confirm published facility notices, operating body, and maintenance records with the relevant municipal corporation or urban local body.',
    officialUrl: null,
    sourceTitle: 'General Facility Discovery Directory',
    internalHref: '/crematorium-directory',
  });

  if (topic === 'broken_link' || topic === 'expired_link' || topic === 'missing_document') {
    steps.push({
      role: 'Issuing Authority Archive / Public Record Desk',
      action:
        'Request the current archive URL or dated copy of the notice from the issuing authority named on the record. Do not treat a missing link alone as a legal violation.',
      officialUrl: null,
      sourceTitle: 'Missing Document Report (local draft builder)',
    });
  }

  return {
    topic,
    jurisdiction: facility?.jurisdiction || 'Confirm jurisdiction',
    neutralityNotice:
      'Routing guidance is for enquiry preparation only. It does not determine legal compliance, allege a violation, or replace the competent authority.',
    steps,
  };
}

/**
 * Validates a missing-document report draft. Enforces privacy/bereavement checks and
 * neutral-language guidance without blocking local drafting unnecessarily.
 */
export function validateMissingDocReport(draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (!String(draft.facilityId || '').trim()) {
    errors.push('Select a facility record.');
  }
  if (!MISSING_DOC_TYPES.includes(draft.missingDocType)) {
    errors.push('Select the type of missing public compliance document.');
  }
  if (!isValidIsoDate(draft.dateChecked)) {
    errors.push('Enter a valid date checked (YYYY-MM-DD).');
  } else if (isValidIsoDate(referenceDate) && diffIsoDays(draft.dateChecked, referenceDate) < 0) {
    errors.push('Date checked cannot be in the future.');
  }
  if (draft.checkedUrl && !isSafeHttpsUrl(draft.checkedUrl)) {
    errors.push('Checked URL must start with https:// and contain no credentials.');
  }
  const notes = String(draft.notes || '');
  if (notes.length > 1000) {
    errors.push('Factual notes must be 1000 characters or fewer.');
  }

  const privacyCheck = detectPersonalOrBereavementData(`${draft.checkedUrl || ''} ${notes}`);
  const accusatoryFlags = detectAccusatoryLanguage(notes);

  return {
    valid: errors.length === 0,
    errors,
    privacyCheck,
    accusatoryFlags,
  };
}

/**
 * Creates a sanitized, local-only unverified missing-document report draft.
 * Never mutates official records and never stores personal details of deceased persons or families.
 */
export function createMissingDocReport(
  draft = {},
  facility = null,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const validation = validateMissingDocReport(draft, referenceDate);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, report: null };
  }

  const redactedNotes = redactSensitiveText(draft.notes || '');
  const safeUrl = draft.checkedUrl ? String(draft.checkedUrl).trim() : null;

  const report = stripProhibitedKeys({
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    layer: 'local_draft',
    submissionStatus: 'local_unsubmitted_draft',
    facilityId: facility?.id || String(draft.facilityId),
    facilityName: facility?.name || String(draft.facilityId),
    localAuthorityName: facility?.localAuthorityName || 'Unspecified',
    jurisdiction: facility?.jurisdiction || 'Unspecified',
    missingDocType: draft.missingDocType,
    dateChecked: draft.dateChecked,
    checkedUrl: safeUrl,
    notes: redactedNotes,
    privacyWarningTriggered: validation.privacyCheck.hasIssues,
    accusatoryLanguageDetected: validation.accusatoryFlags.length > 0,
    disclaimer:
      'Local preparation draft only — not submitted to any government authority and not a finding of non-compliance.',
    createdAt: referenceDate,
  });

  return {
    ok: true,
    errors: [],
    report,
    privacyCheck: validation.privacyCheck,
    accusatoryFlags: validation.accusatoryFlags,
  };
}

/**
 * Flattens visible facility notices into redacted, formula-safe CSV format (CWE-1236 protected).
 */
export function formatDirectoryAsCsv(
  facilities = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const header = [
    'facility_id',
    'facility_name',
    'facility_type',
    'jurisdiction',
    'local_authority',
    'operating_body',
    'record_layer',
    'notice_id',
    'notice_title',
    'category',
    'event_type',
    'issuing_authority',
    'publication_date',
    'effective_date',
    'expiry_date',
    'last_verified_date',
    'link_state',
    'freshness_state',
    'superseded_by',
    'inspection_date',
    'inspection_published_by',
    'official_source_url',
  ];

  const rows = [header.map(escapeCsvCell).join(',')];

  for (const facility of facilities) {
    const cleanFacility = stripProhibitedKeys(facility);
    const inspection = getPublishedInspectionInfo(cleanFacility);
    const notices = Array.isArray(cleanFacility.notices) ? cleanFacility.notices : [];

    for (const notice of notices) {
      const health = assessNoticeLinkHealth(notice, referenceDate, staleAfterDays);
      rows.push(
        [
          cleanFacility.id,
          cleanFacility.name,
          cleanFacility.facilityType,
          cleanFacility.jurisdiction,
          cleanFacility.localAuthorityName,
          cleanFacility.operatingBodyName,
          cleanFacility.layer,
          notice.id,
          notice.title,
          notice.category,
          notice.eventType,
          notice.issuingAuthority,
          notice.publicationDate || 'Not published',
          notice.effectiveDate || 'Not published',
          notice.expiryDate || 'None stated',
          notice.lastVerifiedDate,
          health.effectiveLinkState,
          health.freshness.state,
          notice.supersededByNoticeId || 'No',
          inspection.isPublished ? inspection.date : 'Not published by authorized body',
          inspection.isPublished ? inspection.publishedBy : 'N/A',
          notice.officialSourceUrl || 'Missing',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return rows.join('\n');
}

/**
 * Generates a redacted Markdown reference sheet suitable for community representatives.
 */
export function formatDirectoryAsMarkdown(
  facilities = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const lines = [
    '# Crematorium & Cemetery Environmental Compliance Source References',
    '',
    `Generated reference date: ${referenceDate}`,
    '',
    '> Notice: Illustrative demo entries are explicitly marked and must not be cited as live government records. Confirm current status directly with the issuing authority. No personal details of deceased persons or families are included.',
    '',
  ];

  for (const facility of facilities) {
    const clean = stripProhibitedKeys(facility);
    const inspection = getPublishedInspectionInfo(clean);
    lines.push(`## ${clean.name}`);
    lines.push(`- **Layer:** ${clean.layer === 'illustrative_demo' ? 'Illustrative demo (not official)' : 'Official reference'}`);
    lines.push(`- **Jurisdiction:** ${clean.jurisdiction}`);
    lines.push(`- **Local Authority:** ${clean.localAuthorityName}`);
    lines.push(`- **Operating Body:** ${clean.operatingBodyName}`);
    lines.push(
      `- **Published Inspection Date:** ${
        inspection.isPublished
          ? `${inspection.date} (published by ${inspection.publishedBy})`
          : 'No inspection date published by an authorized body.'
      }`
    );
    lines.push('');
    lines.push('### Statutory Conditions & Notices');

    for (const notice of clean.notices || []) {
      const health = assessNoticeLinkHealth(notice, referenceDate, staleAfterDays);
      lines.push(`- **${notice.title}** (${notice.category}, ${notice.eventType})`);
      lines.push(
        `  - Publication: ${notice.publicationDate || 'Not published'} | Effective: ${notice.effectiveDate || 'Not published'} | Last verified: ${notice.lastVerifiedDate} | Link state: ${health.effectiveLinkState}${health.freshness.isStale ? ` | Verification: ${health.freshness.state}` : ''}${notice.supersededByNoticeId ? ` | Superseded by: ${notice.supersededByNoticeId}` : ''}`
      );
      lines.push(`  - Issuing authority: ${notice.issuingAuthority}`);
      lines.push(`  - Official source URL: ${notice.officialSourceUrl || 'Missing'}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Generates a redacted JSON export bundle.
 */
export function buildExportBundle(
  facilities = [],
  draftReports = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  return stripProhibitedKeys({
    schema: 'civic-setu-crematorium-compliance-directory',
    referenceDate,
    disclaimer:
      'Redacted public reference bundle. Illustrative demo records are clearly labelled and do not represent live official rulings. Local drafts are unsubmitted.',
    facilities,
    localDraftReports: draftReports,
  });
}
