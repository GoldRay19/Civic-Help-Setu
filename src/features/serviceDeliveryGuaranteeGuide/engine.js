/**
 * @file engine.js
 * @description Pure domain logic for the Government Service Delivery Guarantee
 * Deadline and Compensation Guide (#6949): freshness evaluation, jurisdiction
 * pathway resolution, calendar-day estimate helper (non-binding!), document
 * checklist tailoring, safe escalation ladder, source filtering, data-health
 * summaries, redacted exports, and correction-report draft builder.
 */

import {
  APPLICATION_STAGES,
  DOCUMENT_CHECKLIST_ITEMS,
  GUIDE_META,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES_GUIDE,
  SERVICE_CATEGORIES,
  STATE_PROFILES,
} from './catalog.js';
import {
  cleanLine,
  cleanParagraph,
  findSensitiveDataIssues,
  redactGuideText,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Compute effective freshness state and non-color-only badge label.
 * Automatically promotes records older than 180 days to `outdated`.
 */
export function evaluateSourceStatus(record, referenceDate = GUIDE_META.referenceDate) {
  if (!record || typeof record !== 'object') {
    return {
      effectiveState: 'unavailable',
      badgeLabel: '[UNAVAILABLE]',
      ageDays: null,
      isStale: true,
    };
  }

  const ageDays = daysBetweenIso(record.lastVerifiedAt, referenceDate);
  const isStale = ageDays === null || ageDays > GUIDE_META.freshnessThresholdDays;
  const baseState = record.freshnessState || 'incomplete';

  let effectiveState = baseState;
  if (baseState === 'verified' && isStale) {
    effectiveState = 'outdated';
  }

  let badgeLabel;
  switch (effectiveState) {
    case 'verified':
      badgeLabel = '[VERIFIED]';
      break;
    case 'outdated':
      badgeLabel = '[OUTDATED]';
      break;
    case 'conflicting':
      badgeLabel = '[CONFLICT]';
      break;
    case 'unavailable':
      badgeLabel = '[UNAVAILABLE]';
      break;
    default:
      badgeLabel = '[INCOMPLETE]';
      break;
  }

  return {
    effectiveState,
    badgeLabel,
    ageDays,
    isStale,
  };
}

/**
 * Resolve authority pathway, enforceable vs. administrative distinction,
 * compensation summary, and point-of-use provenance for user decision inputs.
 */
export function resolveAuthorityPathway({
  stateId = 'national_generic',
  tierId = 'state',
  serviceCategory = 'revenue_certificates',
  applicationStage = 'overdue_no_order',
} = {}, referenceDate = GUIDE_META.referenceDate) {
  const profile =
    STATE_PROFILES.find((item) => item.id === stateId) || STATE_PROFILES.at(0);
  const tier =
    JURISDICTION_TIERS.find((item) => item.id === tierId) || JURISDICTION_TIERS.at(1);
  const category =
    SERVICE_CATEGORIES.find((item) => item.id === serviceCategory) ||
    SERVICE_CATEGORIES.at(0);
  const stage =
    APPLICATION_STAGES.find((item) => item.id === applicationStage) ||
    APPLICATION_STAGES.at(2);

  const freshness = evaluateSourceStatus(profile, referenceDate);
  const uncertaintyFlags = [];

  if (profile.uncertaintyFlag) {
    uncertaintyFlags.push(profile.uncertaintyFlag);
  }
  if (tier.id === 'central' && profile.id !== 'national_generic') {
    uncertaintyFlags.push(
      'You selected a Central/Union tier alongside a state profile. Central ministry services usually follow Citizen Charters & CPGRAMS rather than state RTPS Acts.',
    );
  }
  if (tier.id === 'local_body') {
    uncertaintyFlags.push(
      'Local-body services (municipal/panchayat/cantonment) are covered by statutory RTPS penalties only where explicitly notified by your state government.',
    );
  }
  if (category.id === 'central_ministry_service' && profile.hasStatutoryRtps) {
    uncertaintyFlags.push(
      'Central ministry services are normally outside state RTPS jurisdiction; verify the Union ministry Citizen Charter or CPGRAMS route.',
    );
  }
  if (category.id === 'unverified_or_other') {
    uncertaintyFlags.push(
      'Service coverage is unverified. Confirm the exact service name on the official notified schedule before assuming statutory deadline or compensation rights.',
    );
  }
  if (freshness.effectiveState !== 'verified') {
    uncertaintyFlags.push(
      `Source freshness is ${freshness.badgeLabel} (last verified ${profile.lastVerifiedAt}). Confirm current rules on the official government portal.`,
    );
  }

  const isStatutoryLikely =
    tier.id !== 'central' &&
    category.id !== 'central_ministry_service' &&
    category.id !== 'unverified_or_other' &&
    profile.hasStatutoryRtps;

  const guaranteeStatusLabel = isStatutoryLikely
    ? '[STATUTORY — VERIFY NOTIFICATION]'
    : '[ADMINISTRATIVE / UNVERIFIED]';

  const primaryPortalUrl =
    tier.id === 'central' || category.id === 'central_ministry_service'
      ? 'https://pgportal.gov.in/'
      : profile.portalUrl;

  const primaryAuthority =
    tier.id === 'central' || category.id === 'central_ministry_service'
      ? 'DARPG (CPGRAMS) / Respective Union Ministry'
      : profile.authority;

  return {
    profile,
    tier,
    category,
    stage,
    freshness,
    isStatutoryLikely,
    guaranteeStatusLabel,
    compensationNotice:
      tier.id === 'central' || category.id === 'central_ministry_service'
        ? 'No uniform statutory delay compensation across central ministries. Citizen Charters are administrative goals; verify sector-specific laws separately.'
        : profile.compensationModel,
    uncertaintyFlags: Array.from(new Set(uncertaintyFlags)),
    provenance: {
      authority: primaryAuthority,
      sourceUrl: primaryPortalUrl,
      secondaryUrl: profile.secondaryUrl,
      lastVerifiedAt: profile.lastVerifiedAt,
      geography: tier.id === 'central' ? 'India (Union Government ministries)' : profile.geography,
      ruleVersion: profile.ruleVersion,
      freshnessState: freshness.effectiveState,
      badgeLabel: freshness.badgeLabel,
      dataKind: profile.id === 'delhi' ? 'illustrative_demo' : 'official_reference',
    },
  };
}

/**
 * Non-binding calendar-day deadline estimator. Explicitly flags that working-day
 * schedules and public holidays vary by state and cannot be legally calculated here.
 */
export function estimateNonBindingDeadline({
  submissionDate = '',
  notifiedDays = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  if (!submissionDate && !notifiedDays) {
    return { status: 'empty', message: 'Enter a submission date and notified day count to see a non-binding calendar estimate.' };
  }
  if (!isValidIsoDate(submissionDate)) {
    return { status: 'invalid', message: 'Enter a valid submission date in YYYY-MM-DD format.' };
  }
  const parsedDays = Number(notifiedDays);
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
    return {
      status: 'invalid',
      message: 'Enter a whole number of notified days between 1 and 365.',
    };
  }
  if (!isValidIsoDate(referenceDate)) {
    return { status: 'invalid', message: 'Reference date is invalid.' };
  }

  const startMs = Date.parse(`${submissionDate}T00:00:00Z`);
  const estimatedMs = startMs + parsedDays * MS_PER_DAY;
  const estimatedDate = new Date(estimatedMs).toISOString().slice(0, 10);
  const daysElapsed = daysBetweenIso(submissionDate, referenceDate);
  const daysPastEstimate = daysBetweenIso(estimatedDate, referenceDate);

  let phase = 'before_submission';
  if (daysElapsed !== null && daysElapsed >= 0) {
    phase = daysPastEstimate !== null && daysPastEstimate > 0 ? 'past_calendar_estimate' : 'within_calendar_estimate';
  }

  return {
    status: 'estimated',
    submissionDate,
    notifiedDays: parsedDays,
    estimatedCalendarDate: estimatedDate,
    daysElapsed,
    daysPastEstimate: daysPastEstimate !== null && daysPastEstimate > 0 ? daysPastEstimate : 0,
    phase,
    disclaimer:
      'Non-binding calendar-day estimate only. Working days, public holidays, deficiency pauses, and state Gazette notification dates govern official legal deadlines.',
  };
}

export function buildDocumentChecklist(applicationStage = 'overdue_no_order') {
  return DOCUMENT_CHECKLIST_ITEMS.filter((item) =>
    item.appliesToStages.includes(applicationStage),
  );
}

export function getProcessStagesWithProvenance(pathway) {
  return PROCESS_STAGES_GUIDE.map((stage) => ({
    ...stage,
    authority: pathway?.provenance?.authority || 'Check official portal',
    ruleVersion: pathway?.provenance?.ruleVersion || 'unknown',
    lastVerifiedAt: pathway?.provenance?.lastVerifiedAt || GUIDE_META.referenceDate,
    badgeLabel: pathway?.provenance?.badgeLabel || '[INCOMPLETE]',
  }));
}

export function getEscalationRoutes(pathway) {
  const tierId = pathway?.tier?.id || 'state';
  const profile = pathway?.profile || STATE_PROFILES.at(0);

  if (tierId === 'central' || pathway?.category?.id === 'central_ministry_service') {
    return [
      {
        step: 1,
        level: 'Ministry Service Desk',
        action: 'Check the published Citizen Charter for the specific Union ministry or autonomous office.',
        officialUrl: 'https://services.india.gov.in/',
        note: 'Administrative target only unless backed by a specific central statute.',
      },
      {
        step: 2,
        level: 'CPGRAMS Grievance Portal',
        action: 'File a structured grievance with your Ministry / Department if the published turnaround window has passed.',
        officialUrl: 'https://pgportal.gov.in/',
        note: 'CPGRAMS does not award state RTPS officer penalties.',
      },
      {
        step: 3,
        level: 'RTI File-Movement Check (Separate Law)',
        action: 'Where appropriate, request status/notings under the RTI Act 2005 (note: RTI Section 20 penalty goes to the government, not the applicant).',
        officialUrl: 'https://rtionline.gov.in/',
        note: 'Information access tool, not a service-delivery appeal.',
      },
    ];
  }

  return profile.appealLadder.map((label, index) => ({
    step: index + 1,
    level: `Step ${index + 1}`,
    action: label,
    officialUrl:
      index >= 1 && profile.id === 'bihar'
        ? 'https://rtpsappeal.bihar.gov.in/'
        : profile.portalUrl,
    note:
      index === 0
        ? 'Preserve the dated acknowledgement receipt before the delivery window closes.'
        : 'Confirm statutory appeal filing window (commonly 30 days) on the official state portal.',
  }));
}

export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', stateFilter = 'all', query = '' } = {},
  referenceDate = GUIDE_META.referenceDate,
) {
  const q = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => ({
      ...source,
      status: evaluateSourceStatus(source, referenceDate),
    }))
    .filter((source) => {
      if (tier !== 'all' && source.tier !== tier) return false;
      if (stateFilter !== 'all' && source.status.effectiveState !== stateFilter) return false;
      if (!q) return true;
      const haystack = `${source.title} ${source.authority} ${source.geography} ${source.summary} ${source.ruleVersion}`.toLowerCase();
      return haystack.includes(q);
    });
}

export function summarizeDataHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.referenceDate,
) {
  const counts = {
    total: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
    illustrativeDemo: 0,
  };

  for (const source of sources) {
    counts.total += 1;
    if (source.dataKind === 'illustrative_demo') {
      counts.illustrativeDemo += 1;
    }
    const status = evaluateSourceStatus(source, referenceDate);
    switch (status.effectiveState) {
      case 'verified':
        counts.verified += 1;
        break;
      case 'outdated':
        counts.outdated += 1;
        break;
      case 'conflicting':
        counts.conflicting += 1;
        break;
      case 'unavailable':
        counts.unavailable += 1;
        break;
      default:
        counts.incomplete += 1;
        break;
    }
  }
  return counts;
}

export function validateEnquiryDraft({ serviceNote = '', notes = '' } = {}) {
  const issues = [
    ...findSensitiveDataIssues(serviceNote),
    ...findSensitiveDataIssues(notes),
  ];
  return {
    valid: issues.length === 0,
    issues: Array.from(new Set(issues)),
  };
}

export function buildRedactedSummary({
  pathway,
  checklist = [],
  checkedDocIds = [],
  deadlineEstimate = null,
  notes = '',
  serviceNote = '',
} = {}) {
  const safeNotes = redactGuideText(notes, 500);
  const safeServiceNote = redactGuideText(serviceNote, 200);
  const checkedSet = new Set(checkedDocIds);

  const jsonPayload = {
    guide: 'Government Service Delivery Guarantee Deadline and Compensation Guide (#6949)',
    officialStatus: 'local_draft_not_submitted',
    scopeNotice:
      'Information and navigation aid only — not a government application, legal deadline determination, or compensation approval.',
    generatedDate: GUIDE_META.referenceDate,
    jurisdiction: {
      state: pathway?.profile?.name || '',
      tier: pathway?.tier?.label || '',
      serviceCategory: pathway?.category?.label || '',
      applicationStage: pathway?.stage?.label || '',
      guaranteeStatus: pathway?.guaranteeStatusLabel || '',
    },
    provenance: pathway?.provenance || {},
    nonBindingCalendarEstimate:
      deadlineEstimate?.status === 'estimated'
        ? {
            submissionDate: deadlineEstimate.submissionDate,
            notifiedDays: deadlineEstimate.notifiedDays,
            estimatedCalendarDate: deadlineEstimate.estimatedCalendarDate,
            phase: deadlineEstimate.phase,
            disclaimer: deadlineEstimate.disclaimer,
          }
        : null,
    checklist: checklist.map((item) => ({
      id: item.id,
      label: item.label,
      prepared: checkedSet.has(item.id),
    })),
    serviceNote: safeServiceNote,
    notes: safeNotes,
  };

  const lines = [
    'Civic Help Setu — Government Service Delivery Guarantee Guide (#6949)',
    'Status: LOCAL DRAFT — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY',
    'Scope: Information/navigation aid only; not a legal determination or guarantee of outcome.',
    '',
    `State / UT: ${jsonPayload.jurisdiction.state}`,
    `Tier: ${jsonPayload.jurisdiction.tier}`,
    `Service Category: ${jsonPayload.jurisdiction.serviceCategory}`,
    `Current Stage: ${jsonPayload.jurisdiction.applicationStage}`,
    `Coverage Flag: ${jsonPayload.jurisdiction.guaranteeStatus}`,
    '',
    `Authority: ${pathway?.provenance?.authority || 'Check official portal'}`,
    `Official URL: ${pathway?.provenance?.sourceUrl || ''}`,
    `Last Verified: ${pathway?.provenance?.lastVerifiedAt || ''} ${pathway?.provenance?.badgeLabel || ''}`,
    `Rule Version: ${pathway?.provenance?.ruleVersion || ''}`,
    `Geography: ${pathway?.provenance?.geography || ''}`,
  ];

  if (deadlineEstimate?.status === 'estimated') {
    lines.push(
      '',
      `Non-binding calendar estimate: ${deadlineEstimate.estimatedCalendarDate} (${deadlineEstimate.notifiedDays} days from ${deadlineEstimate.submissionDate})`,
      `Note: ${deadlineEstimate.disclaimer}`,
    );
  }

  lines.push('', 'Document Checklist:');
  for (const item of checklist) {
    lines.push(`- [${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`);
  }

  if (safeServiceNote) {
    lines.push('', `Service Label (redacted): ${safeServiceNote}`);
  }
  if (safeNotes) {
    lines.push('', `Preparation Notes (redacted): ${safeNotes}`);
  }

  return {
    text: lines.join('\n'),
    json: JSON.stringify(jsonPayload, null, 2),
    payload: jsonPayload,
  };
}

export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReport(input);
  const sensitiveIssues = [
    ...findSensitiveDataIssues(input.geography || ''),
    ...findSensitiveDataIssues(input.summary || ''),
  ];

  if (!validation.valid || sensitiveIssues.length > 0) {
    return {
      ok: false,
      errors: validation.errors,
      sensitiveIssues: Array.from(new Set(sensitiveIssues)),
      draft: null,
    };
  }

  const draft = {
    issueNumber: GUIDE_META.issueNumber,
    status: 'local_unsent_draft',
    createdAt: GUIDE_META.referenceDate,
    issueType: cleanLine(input.issueType, 60),
    geography: redactGuideText(cleanLine(input.geography, 150), 150),
    officialUrl: cleanLine(input.officialUrl || '', 300),
    summary: redactGuideText(cleanParagraph(input.summary, 600), 600),
    submissionNote:
      'Review this local JSON draft and file a GitHub issue or pull request against src/features/serviceDeliveryGuaranteeGuide/catalog.js without personal data.',
  };

  return {
    ok: true,
    errors: {},
    sensitiveIssues: [],
    draft,
  };
}
