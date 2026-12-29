/**
 * @file engine.js
 * @description Pure business logic for jurisdiction-aware routing, freshness
 * evaluation, non-binding Section 19(3) 90-day timeline estimation, adaptive
 * document bundles, hearing readiness, source health summaries, privacy-checked
 * exports, and local correction report drafts (#6948).
 */

import {
  DOCUMENT_BUNDLE_ITEMS,
  ESCALATION_LADDER,
  GUIDE_META,
  HEARING_DAY_CHECKLIST,
  HEARING_MODE_OPTIONS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  detectSensitiveFindings,
  hasDisallowedUpload,
  redactGuideText,
  safeHttpUrl,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const MS_PER_DAY = 86_400_000;

function parseUtcDate(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`);
}

function daysBetween(fromIso, toIso) {
  return Math.floor((parseUtcDate(toIso).getTime() - parseUtcDate(fromIso).getTime()) / MS_PER_DAY);
}

function addCalendarDays(isoDate, days) {
  const dt = parseUtcDate(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays,
) {
  if (!source) {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays: null,
      isStale: false,
      isDemo: false,
    };
  }

  const isDemo = source.dataKind === 'illustrative_demo';
  const validRef = isValidIsoDate(referenceDate);
  const validVerified = isValidIsoDate(source.lastVerifiedAt);
  const ageDays = validRef && validVerified ? daysBetween(source.lastVerifiedAt, referenceDate) : null;
  const isStale = ageDays !== null && ageDays > staleThresholdDays;

  let status = source.freshnessState || 'incomplete';
  if (status === 'verified' && isStale) {
    status = 'outdated';
  }

  const badgeMap = {
    verified: '[VERIFIED]',
    outdated: '[OUTDATED]',
    conflicting: '[CONFLICT]',
    unavailable: '[UNAVAILABLE]',
    incomplete: '[INCOMPLETE]',
  };

  return {
    status,
    badge: badgeMap[status] || '[INCOMPLETE]',
    ageDays,
    isStale,
    isDemo,
  };
}

export function resolveAppealPathway({
  jurisdictionId = 'central_cic',
  tierId = 'central',
  pathwayId = 'faa_order_received',
  hearingMode = 'video_conference',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other_state_ut');
  const tier = TIER_OPTIONS.find((item) => item.id === tierId) || TIER_OPTIONS[0];
  const pathway = PATHWAY_OPTIONS.find((item) => item.id === pathwayId) || PATHWAY_OPTIONS[0];
  const mode =
    HEARING_MODE_OPTIONS.find((item) => item.id === hearingMode) || HEARING_MODE_OPTIONS[0];

  // Central authorities always route to CIC regardless of selected state.
  const routesToCic =
    tier.id === 'central' || jurisdiction.isUnionTerritory || jurisdiction.commissionType === 'CIC';

  const effectiveCommission = routesToCic
    ? 'Central Information Commission (CIC)'
    : jurisdiction.commissionName;

  const primarySourceId = routesToCic
    ? 'src_cic_online'
    : jurisdiction.sourceIds?.[0] || tier.primarySourceId || 'src_india_portal';
  const primarySource = getSourceById(primarySourceId) || getSourceById('src_cic_home');
  const sourceEvaluation = evaluateSourceStatus(primarySource, referenceDate);

  const uncertaintyNotices = [];
  if (sourceEvaluation.status === 'outdated') {
    uncertaintyNotices.push(
      '[OUTDATED] Primary source metadata is more than 180 days old. Re-verify URL, filing format, and rules directly on the live .gov.in / .nic.in portal.',
    );
  }
  if (jurisdiction.uncertaintyFlag === 'conflicting' || sourceEvaluation.status === 'conflicting') {
    uncertaintyNotices.push(
      '[CONFLICT] Conflicting fee, affidavit, or copy-count references exist between older FAQs and rule amendments. Confirm against the current official Gazette.',
    );
  }
  if (tier.id === 'local_body') {
    uncertaintyNotices.push(
      '[UNAVAILABLE RISK] Municipal/Panchayat RTI directories are often incomplete or offline. Confirm PIO/FAA details at the district office and keep stamped postal proof.',
    );
  }
  if (jurisdiction.uncertaintyFlag === 'incomplete' || sourceEvaluation.status === 'incomplete') {
    uncertaintyNotices.push(
      '[INCOMPLETE] Exact state-specific appeal forms and fees are not pre-filled for this selection to avoid inaccurate guidance. Verify directly on the official SIC/CIC website.',
    );
  }
  if (tier.id === 'central' && jurisdiction.id !== 'central_cic' && !jurisdiction.isUnionTerritory) {
    uncertaintyNotices.push(
      '[ROUTING NOTE] Because you selected a Central Government / PSU public authority, the Central Information Commission (CIC) normally applies instead of the State Information Commission.',
    );
  }
  if (!pathway.eligibleForCommission) {
    uncertaintyNotices.push(
      '[PREREQUISITE] Exhaust the First Appeal (Section 19(1)) first unless a direct Section 18 complaint ground applies, otherwise a Second Appeal is frequently remanded as premature.',
    );
  }

  return {
    jurisdiction,
    tier,
    pathway,
    hearingMode: mode,
    routesToCic,
    effectiveCommission,
    authorityChain: routesToCic
      ? 'CPIO -> Central/UT First Appellate Authority (FAA) -> Central Information Commission (CIC)'
      : tier.authorityPattern,
    primarySource,
    sourceEvaluation,
    uncertaintyNotices,
    disclaimer:
      'Navigation aid only. Final jurisdiction, maintainability, condonation, and hearing mode are decided exclusively by the competent Information Commission.',
  };
}

export function estimateTimelineWindow(anchorDate, referenceDate = GUIDE_META.referenceDate) {
  if (!anchorDate || !String(anchorDate).trim()) {
    return { status: 'empty', message: 'Enter an optional date to calculate a non-binding 90-day calendar reference.' };
  }
  if (!isValidIsoDate(anchorDate)) {
    return {
      status: 'invalid',
      message: 'Please enter a valid date in YYYY-MM-DD format (no future or invalid calendar dates).',
    };
  }
  if (!isValidIsoDate(referenceDate)) {
    return { status: 'invalid', message: 'Reference date configuration is invalid.' };
  }

  const diffFromToday = daysBetween(anchorDate, referenceDate);
  if (diffFromToday < 0) {
    return {
      status: 'future',
      message:
        'The entered date is after the guide reference date. Check your FAA order receipt date or 45-day deemed refusal date.',
    };
  }

  const refDeadlineDate = addCalendarDays(anchorDate, 90);
  const daysRemaining = daysBetween(referenceDate, refDeadlineDate);

  return {
    status: 'calculated',
    anchorDate,
    referenceWindowDays: 90,
    referenceDeadlineDate: refDeadlineDate,
    daysElapsed: diffFromToday,
    daysRemaining,
    isPastReferenceWindow: daysRemaining < 0,
    guidanceNote:
      daysRemaining < 0
        ? `Approximately ${Math.abs(daysRemaining)} calendar day(s) past the 90-day Section 19(3) reference period. If you proceed, include a factual condonation-of-delay request and supporting dates; acceptance is at the Commission's discretion.`
        : `Approximately ${daysRemaining} calendar day(s) remain in the plain 90-day Section 19(3) calendar reference window. Confirm exact filing receipt dates and Commission rules.`,
    nonBindingWarning:
      'Non-binding calendar calculation only — excludes holidays, postal transit, official receipt-date interpretation, and Commission-specific rules.',
  };
}

export function buildDocumentChecklist(pathwayId = 'faa_order_received', hearingMode = 'video_conference') {
  const baseItems = DOCUMENT_BUNDLE_ITEMS.filter((item) => item.pathways.includes(pathwayId));
  const modeSpecific = [];

  if (hearingMode === 'video_conference') {
    modeSpecific.push({
      id: 'doc_vc_sheet',
      label: '1-page VC quick-reference sheet (studio address, link, date/time kept offline)',
      detail: 'Do not paste live meeting passcodes or links into third-party trackers.',
      pathways: [pathwayId],
      required: false,
      privacyHint: 'Store VC login credentials offline only.',
    });
  } else if (hearingMode === 'in_person') {
    modeSpecific.push({
      id: 'doc_in_person_id',
      label: 'Government photo ID & extra hard copy set (as requested on hearing notice)',
      detail: 'Verify building entry rules and bench room copy requirements directly on the official notice.',
      pathways: [pathwayId],
      required: false,
      privacyHint: 'Do not type or upload photo ID numbers into this browser tool.',
    });
  } else if (hearingMode === 'written_only') {
    modeSpecific.push({
      id: 'doc_written_request',
      label: 'Cover note requesting disposal on written merits (link paper)',
      detail: 'State clearly if you are unable to attend orally and cite exact enclosure page numbers.',
      pathways: [pathwayId],
      required: true,
      privacyHint: 'Submit only via the official Commission portal or postal registry.',
    });
  }

  return [...baseItems, ...modeSpecific];
}

export function buildHearingReadiness(checkedHearingIds = []) {
  const checkedSet = new Set(Array.isArray(checkedHearingIds) ? checkedHearingIds : []);
  const total = HEARING_DAY_CHECKLIST.length;
  const completed = HEARING_DAY_CHECKLIST.filter((item) => checkedSet.has(item.id)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  let statusLabel = 'Getting started';
  if (percent === 100) statusLabel = 'Ready for hearing day';
  else if (percent >= 50) statusLabel = 'Good progress';

  return {
    total,
    completed,
    percent,
    statusLabel,
    items: HEARING_DAY_CHECKLIST.map((item) => ({
      ...item,
      checked: checkedSet.has(item.id),
    })),
  };
}

export function getOrderedEscalationSteps(referenceDate = GUIDE_META.referenceDate) {
  return ESCALATION_LADDER.map((entry) => {
    const source = getSourceById(entry.sourceId);
    const evaluation = evaluateSourceStatus(source, referenceDate);
    return {
      ...entry,
      source,
      sourceEvaluation: evaluation,
    };
  });
}

export function filterSources({
  query = '',
  statusFilter = 'all',
  tierFilter = 'all',
  includeDemo = true,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = String(query || '').trim().toLowerCase();

  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluation: evaluateSourceStatus(source, referenceDate),
  })).filter((source) => {
    if (!includeDemo && source.dataKind === 'illustrative_demo') return false;
    if (tierFilter !== 'all' && source.tier !== tierFilter) return false;
    if (statusFilter !== 'all' && source.evaluation.status !== statusFilter) return false;
    if (!q) return true;
    return (
      source.title.toLowerCase().includes(q) ||
      source.authority.toLowerCase().includes(q) ||
      source.geography.toLowerCase().includes(q) ||
      source.note.toLowerCase().includes(q)
    );
  });
}

export function summarizeSourceHealth(referenceDate = GUIDE_META.referenceDate) {
  const summary = {
    total: OFFICIAL_SOURCES.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
    demoCount: 0,
  };

  for (const source of OFFICIAL_SOURCES) {
    const ev = evaluateSourceStatus(source, referenceDate);
    if (summary[ev.status] !== undefined) {
      summary[ev.status] += 1;
    }
    if (ev.isDemo) {
      summary.demoCount += 1;
    }
  }
  return summary;
}

export function validateDraftPrivacy(draft = {}) {
  if (hasDisallowedUpload(draft)) {
    return {
      ok: false,
      findings: ['disallowed_upload'],
      message: 'File uploads are not accepted in this privacy-minimized workspace.',
    };
  }
  const combined = [draft?.notes || '', draft?.publicAuthorityNote || ''].join('\n');
  const findings = detectSensitiveFindings(combined);
  return {
    ok: findings.length === 0,
    findings,
    message:
      findings.length > 0
        ? 'Potential personal data, secret, or live RTI/appeal reference detected. It will be redacted automatically before local save or export.'
        : 'No sensitive identifiers detected in draft notes.',
  };
}

export function buildExportText({ resolution, checklist, checkedDocIds = [], timeline, notes = '' }) {
  const checkedSet = new Set(checkedDocIds);
  const safeNotes = redactGuideText(notes, { max: 2000, multiline: true });

  const lines = [
    'RTI Information Commission Second Appeal & Hearing Preparation (LOCAL DRAFT)',
    'Scope: Information and navigation aid only — NOT submitted to any government body.',
    `Generated Reference Date: ${GUIDE_META.referenceDate}`,
    `Rule Version: ${GUIDE_META.ruleVersion}`,
    '',
    `Competent Commission: ${resolution?.effectiveCommission || 'Verify official portal'}`,
    `Authority Tier: ${resolution?.tier?.label || ''}`,
    `Pathway: ${resolution?.pathway?.statutoryRoute || ''}`,
    `Hearing Mode: ${resolution?.hearingMode?.label || ''}`,
    `Source URL: ${safeHttpUrl(resolution?.primarySource?.sourceUrl) || ''}`,
    `Source Last Verified: ${resolution?.primarySource?.lastVerifiedAt || ''}`,
    `Source Freshness: ${resolution?.sourceEvaluation?.badge || ''}`,
    '',
  ];

  if (timeline?.status === 'calculated') {
    lines.push(
      'Non-Binding 90-Day Reference Window:',
      `  Anchor Date: ${timeline.anchorDate}`,
      `  90-Day Calendar Reference: ${timeline.referenceDeadlineDate}`,
      `  Warning: ${timeline.nonBindingWarning}`,
      '',
    );
  }

  lines.push('Document Bundle Checklist:');
  for (const item of checklist || []) {
    lines.push(`  [${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`);
  }

  if (safeNotes) {
    lines.push('', 'Private Notes (Redacted):', safeNotes);
  }

  return lines.join('\n');
}

export function buildExportJson({ resolution, checklist, checkedDocIds = [], timeline, notes = '' }) {
  const checkedSet = new Set(checkedDocIds);
  return {
    exportKind: 'civic_help_setu_rti_second_appeal_local_draft',
    officialStatus: 'local_draft_not_submitted',
    ruleVersion: GUIDE_META.ruleVersion,
    referenceDate: GUIDE_META.referenceDate,
    jurisdiction: resolution?.jurisdiction?.id || '',
    effectiveCommission: resolution?.effectiveCommission || '',
    tier: resolution?.tier?.id || '',
    pathway: resolution?.pathway?.id || '',
    hearingMode: resolution?.hearingMode?.id || '',
    source: {
      authority: resolution?.primarySource?.authority || '',
      sourceUrl: safeHttpUrl(resolution?.primarySource?.sourceUrl) || '',
      lastVerifiedAt: resolution?.primarySource?.lastVerifiedAt || '',
      geography: resolution?.primarySource?.geography || '',
      ruleVersion: resolution?.primarySource?.ruleVersion || '',
      freshnessBadge: resolution?.sourceEvaluation?.badge || '',
    },
    timeline:
      timeline?.status === 'calculated'
        ? {
            anchorDate: timeline.anchorDate,
            referenceDeadlineDate: timeline.referenceDeadlineDate,
            isPastReferenceWindow: timeline.isPastReferenceWindow,
            nonBinding: true,
          }
        : null,
    checklist: (checklist || []).map((item) => ({
      id: item.id,
      label: item.label,
      checked: checkedSet.has(item.id),
    })),
    notesRedacted: redactGuideText(notes, { max: 2000, multiline: true }),
  };
}

export function buildCorrectionReportDraft(rawReport = {}) {
  const validation = validateCorrectionReport(rawReport);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draft: null };
  }

  const sensitiveInSummary = detectSensitiveFindings(rawReport.summary || '');
  const sensitiveInGeo = detectSensitiveFindings(rawReport.geography || '');
  if (sensitiveInSummary.length > 0 || sensitiveInGeo.length > 0) {
    return {
      ok: false,
      errors: {
        summary:
          'Sensitive personal data, credentials, or live RTI reference numbers were detected and blocked. Remove them and describe only the public rule/link issue.',
      },
      draft: null,
    };
  }

  const cleanUrl = rawReport.officialUrl ? safeHttpUrl(rawReport.officialUrl) : '';
  return {
    ok: true,
    errors: {},
    draft: {
      reportKind: 'civic_help_setu_source_correction_draft',
      issueNumber: GUIDE_META.issueNumber,
      status: 'local_unsent_draft',
      createdAt: GUIDE_META.referenceDate,
      issueType: String(rawReport.issueType),
      geography: redactGuideText(rawReport.geography, { max: 200, multiline: false }),
      officialUrl: cleanUrl || '',
      summary: redactGuideText(rawReport.summary, { max: 1000, multiline: true }),
    },
  };
}
