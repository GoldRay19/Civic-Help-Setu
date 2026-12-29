/**
 * Pure domain logic engine for the School Inclusion and Reasonable
 * Accommodation Request Guide (#7303).
 *
 * Zero React imports, zero DOM side effects, deterministic date math.
 */

import {
  GUIDE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  SCHOOL_SYSTEMS,
  SUPPORT_DOMAINS,
  ESCALATION_LADDER,
} from './catalog.js';
import {
  buildSafeCsv,
  getSafeHttpsUrl,
  redactStudentAndPersonalData,
  sanitizeText,
} from './privacy.js';
import { isValidIsoDate, validateRoutingInput } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Calculates calendar days between two valid YYYY-MM-DD dates (reference - target).
 */
export function daysSinceDate(targetDate, referenceDate = GUIDE_META.referenceDate) {
  if (!isValidIsoDate(targetDate) || !isValidIsoDate(referenceDate)) return null;
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  return Math.floor((Date.UTC(ry, rm - 1, rd) - Date.UTC(ty, tm - 1, td)) / MS_PER_DAY);
}

/**
 * Merges baseline OFFICIAL_SOURCES with local administrator overrides.
 */
export function mergeSourcesWithOverrides(baseSources = OFFICIAL_SOURCES, overrides = {}) {
  return baseSources.map((src) => {
    const patch = overrides && overrides[src.id];
    if (!patch || typeof patch !== 'object') return src;
    return {
      ...src,
      dataStatus: patch.dataStatus || src.dataStatus,
      lastVerifiedDate: patch.lastVerifiedDate || src.lastVerifiedDate,
      expiresOn: patch.expiresOn !== undefined ? patch.expiresOn : src.expiresOn,
      url: patch.url !== undefined ? patch.url : src.url,
      verificationNote: patch.verificationNote || src.verificationNote || '',
      hasLocalAdminOverride: true,
      overrideUpdatedAt: patch.updatedAt || '',
    };
  });
}

/**
 * Evaluates transparency / freshness status for any source record without hiding warnings.
 */
export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'missing',
      badgeLabel: 'Missing metadata',
      isActionable: false,
      daysOld: null,
      warning: 'Source metadata is unavailable.',
    };
  }

  const safeUrl = getSafeHttpsUrl(source.url || '');
  const daysOld = daysSinceDate(source.lastVerifiedDate, referenceDate);
  const isExpiredByDate =
    Boolean(source.expiresOn) &&
    isValidIsoDate(source.expiresOn) &&
    isValidIsoDate(referenceDate) &&
    source.expiresOn < referenceDate;

  if (source.dataStatus === 'conflicting') {
    return {
      effectiveStatus: 'conflicting',
      badgeLabel: 'Conflicting guidance',
      isActionable: false,
      daysOld,
      warning: 'Conflicting local or circular rules reported — verify the governing circular in writing.',
    };
  }
  if (source.dataStatus === 'expired' || isExpiredByDate) {
    return {
      effectiveStatus: 'expired',
      badgeLabel: 'Expired',
      isActionable: false,
      daysOld,
      warning: source.expiresOn
        ? `Expired after ${source.expiresOn}. Check for the active academic-session circular.`
        : 'Circular or guidance is marked expired.',
    };
  }
  if (source.dataStatus === 'unavailable') {
    return {
      effectiveStatus: 'unavailable',
      badgeLabel: 'Unavailable',
      isActionable: false,
      daysOld,
      warning: 'Official portal/directory is currently unavailable or unlisted — verify offline.',
    };
  }
  if (source.dataStatus === 'missing') {
    return {
      effectiveStatus: 'missing',
      badgeLabel: 'Missing / unindexed',
      isActionable: false,
      daysOld,
      warning: 'Direct rule or circular link is missing in this guide — request it from the authority.',
    };
  }
  if (!safeUrl && source.dataKind === 'official_reference') {
    return {
      effectiveStatus: 'missing',
      badgeLabel: 'Missing HTTPS link',
      isActionable: false,
      daysOld,
      warning: 'No valid HTTPS official portal URL is recorded for this source.',
    };
  }
  if (
    source.dataStatus === 'stale' ||
    daysOld === null ||
    daysOld > GUIDE_META.staleThresholdDays
  ) {
    return {
      effectiveStatus: 'stale',
      badgeLabel: 'Stale (>180 days)',
      isActionable: false,
      daysOld,
      warning:
        daysOld !== null
          ? `Last verified ${daysOld} days ago (exceeds ${GUIDE_META.staleThresholdDays}-day threshold). Re-verify before relying on details.`
          : 'Last-verified date is missing or invalid. Treat details as unverified.',
    };
  }

  return {
    effectiveStatus: 'verified',
    badgeLabel: 'Verified reference',
    isActionable: true,
    daysOld,
    warning: '',
  };
}

/**
 * Computes jurisdiction-aware routing, separating statutory policy from local implementation.
 */
export function buildRoutingPlan(rawInput, sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateRoutingInput(rawInput);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const state =
    STATE_PROFILES.find((s) => s.code === rawInput.stateCode) ||
    STATE_PROFILES.find((s) => s.code === 'OTHER');
  const schoolSystem =
    SCHOOL_SYSTEMS.find((s) => s.id === rawInput.schoolSystem) || SCHOOL_SYSTEMS[0];
  const domain =
    SUPPORT_DOMAINS.find((d) => d.id === rawInput.supportDomain) || SUPPORT_DOMAINS[0];

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const referencedIds = new Set([
    ...state.sourceIds,
    schoolSystem.boardSourceId,
    ...domain.sourceIds,
  ]);
  const relevantSources = Array.from(referencedIds)
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const warnings = [];
  if (state.code === 'OTHER') {
    warnings.push(
      'State/UT-specific portal details are not yet verified in this catalog. General national RPwD Act 2016 protections still apply.',
    );
  }
  if (state.dataStatus === 'stale') {
    warnings.push(
      `${state.name} state portal metadata was last verified on ${state.lastVerifiedDate} (>180 days ago). Confirm current local officer contacts before filing.`,
    );
  }
  if (rawInput.schoolSystem === 'cisce') {
    warnings.push(
      'CISCE latest CWSN circular link is marked MISSING — request the active circular directly from the school’s CISCE coordinator.',
    );
  }
  if (
    rawInput.studentStage === 'secondary' ||
    rawInput.studentStage === 'senior_secondary'
  ) {
    if (rawInput.supportDomain === 'classroom_exam' || rawInput.urgency === 'upcoming_assessment') {
      warnings.push(
        'Board exam classes (Classes 9–12) follow strict annual board portal windows (e.g., LOC / CWSN filing). Verify the active academic-session circular early.',
      );
    }
  }
  if (rawInput.urgency === 'admission_denial_or_exclusion') {
    warnings.push(
      'Admission denial or exclusion may engage statutory duties under RPwD Act 2016 Section 16. Document dated written refusal/correspondence and prepare escalation to the DEO, SCPD, or e-Baal Nidan.',
    );
  }
  if (rawInput.urgency === 'safety_or_harassment_risk') {
    warnings.push(
      'SAFETY NOTICE: This guide cannot handle live emergencies. If a child faces immediate danger, contact local emergency/child-protection services directly (e.g., Childline / emergency services) and preserve written records confidentially.',
    );
  }

  const unverifiedSources = relevantSources.filter((s) => !s.freshness.isActionable);
  if (unverifiedSources.length > 0) {
    warnings.push(
      `${unverifiedSources.length} related reference(s) carry stale, missing, conflicting, expired, or unavailable disclosures — review the status badges below.`,
    );
  }

  return {
    ok: true,
    isUrgent:
      rawInput.urgency === 'safety_or_harassment_risk' ||
      rawInput.urgency === 'admission_denial_or_exclusion',
    isSafetyRisk: rawInput.urgency === 'safety_or_harassment_risk',
    state,
    schoolSystem,
    domain,
    primaryContact: schoolSystem.primaryContact,
    statutoryPolicySummary: domain.policyRule,
    localImplementationSummary: `${domain.localReality} ${state.localNote}`,
    checklist: domain.checklist,
    relevantSources,
    escalationSteps: ESCALATION_LADDER.map((step) => ({
      ...step,
      source: sourceMap.get(step.sourceId) || null,
    })),
    warnings,
    feeNotice:
      'No invented fees: statutory rights require no platform fee; confirm any board, medical-board, or commission requirements on official portals.',
    slaNotice:
      'No invented timelines: citizen-charter and board deadlines vary by jurisdiction and academic session.',
  };
}

/**
 * Generates a privacy-safe, plain-language request draft without collecting student PII.
 */
export function buildPrivacySafeDraft({
  stateCode,
  schoolSystem,
  supportDomain,
  studentStage,
  urgency,
  requestedAdjustments = '',
  preferredFormat = '',
  officeRole = 'Principal / Inclusion Coordinator',
  referenceDate = GUIDE_META.referenceDate,
}) {
  const state = STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const system = SCHOOL_SYSTEMS.find((s) => s.id === schoolSystem) || SCHOOL_SYSTEMS[0];
  const domain = SUPPORT_DOMAINS.find((d) => d.id === supportDomain) || SUPPORT_DOMAINS[0];

  const cleanAdjustments = redactStudentAndPersonalData(
    requestedAdjustments || 'Specify functional classroom/exam adjustments here (do NOT enter diagnosis or student name).',
  );
  const cleanOffice = redactStudentAndPersonalData(officeRole || 'Principal / Inclusion Coordinator');
  const cleanFormat = sanitizeText(preferredFormat || 'Not specified', { max: 120, multiline: false });

  return [
    '--- PRIVACY-SAFE DRAFT (NOT SENT BY CIVIC HELP SETU) ---',
    `Date prepared: ${referenceDate}`,
    `To: ${cleanOffice}`,
    `Jurisdiction: ${state.name} | System: ${system.label}`,
    `Stage: ${studentStage || 'Not specified'} | Category: ${domain.label}`,
    `Urgency: ${urgency || 'routine_planning'}`,
    '',
    'Subject: Request for Reasonable Accommodation / Inclusive Education Support',
    '',
    'Respected Sir/Madam,',
    '',
    'Under the Rights of Persons with Disabilities (RPwD) Act, 2016 (Sections 16 & 17) and applicable education-board / department guidelines, I am writing to request discussion and written confirmation regarding the following functional support needs (personal student identifiers and confidential documents will be shared separately through the school’s official confidential process):',
    '',
    `• Requested support / adjustment: ${cleanAdjustments}`,
    `• Preferred accessible format (if applicable): ${cleanFormat}`,
    '',
    'Could your office please confirm in writing:',
    '1. The designated inclusion/CWSN coordinator for this request.',
    '2. Which active board or state circular governs the eligibility, deadline, and supporting document requirement.',
    '3. What interim classroom or material adjustments can begin immediately while formal processing proceeds.',
    '4. A dated acknowledgement receipt and tentative review date.',
    '',
    'Thank you.',
    'Parent / Guardian (fill name & official contact ONLY in your private offline copy)',
    '-------------------------------------------------------',
  ].join('\n');
}

/**
 * Summarizes source-verification freshness metrics for the local admin console.
 */
export function summarizeFreshness(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const counts = {
    total: 0,
    verified: 0,
    stale: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    missing: 0,
    overriddenCount: 0,
  };
  for (const src of sources) {
    counts.total += 1;
    if (src.hasLocalAdminOverride) counts.overriddenCount += 1;
    const { effectiveStatus } = evaluateSourceFreshness(src, referenceDate);
    if (counts[effectiveStatus] !== undefined) {
      counts[effectiveStatus] += 1;
    }
  }
  return counts;
}

/**
 * Produces formula-safe CSV for local follow-up logs.
 */
export function exportFollowUpsCsv(entries = []) {
  return buildSafeCsv(
    ['Date', 'Stage', 'Office Role', 'Summary (Redacted)', 'Next Follow-Up', 'State', 'School System', 'Domain'],
    entries.map((e) => [
      e.date || '',
      e.stage || '',
      redactStudentAndPersonalData(e.officeContacted || ''),
      redactStudentAndPersonalData(e.summary || ''),
      e.nextFollowUpDate || '',
      e.stateCode || '',
      e.schoolSystem || '',
      e.supportDomain || '',
    ]),
  );
}

/**
 * Produces formula-safe CSV for the administrator source freshness audit register.
 */
export function exportSourceAuditCsv(sources = [], referenceDate = GUIDE_META.referenceDate) {
  return buildSafeCsv(
    ['ID', 'Title', 'Jurisdiction', 'Guidance Layer', 'Effective Status', 'Last Verified', 'Expires On', 'URL', 'Local Override'],
    sources.map((src) => {
      const f = evaluateSourceFreshness(src, referenceDate);
      return [
        src.id,
        src.title,
        src.jurisdiction,
        src.guidanceLayer,
        f.effectiveStatus,
        src.lastVerifiedDate || '',
        src.expiresOn || '',
        getSafeHttpsUrl(src.url || '') || 'UNLISTED',
        src.hasLocalAdminOverride ? 'yes' : 'no',
      ];
    }),
  );
}

/**
 * Builds a sanitized correction-report summary suitable for a GitHub issue draft.
 */
export function formatCorrectionIssueDraft(report) {
  return [
    `[Data Update][#7303] ${sanitizeText(report.issueType || 'update', { max: 80, multiline: false })}`,
    `Source ID: ${sanitizeText(report.sourceId || 'unspecified', { max: 80, multiline: false })}`,
    `Jurisdiction: ${redactStudentAndPersonalData(report.jurisdiction || 'unspecified')}`,
    `Official URL (if any): ${getSafeHttpsUrl(report.officialUrl || '') || 'none provided'}`,
    `Reported Date: ${sanitizeText(report.reportedDate || GUIDE_META.referenceDate, { max: 12, multiline: false })}`,
    '',
    'Description (redacted):',
    redactStudentAndPersonalData(report.description || ''),
    '',
    'Note: Verify against official government/board portals before updating catalog.js.',
  ].join('\n');
}
