/**
 * @file engine.js
 * @description Pure, deterministic logic for jurisdiction-aware routing,
 * administrative eligibility pre-checks (strictly separated from clinical
 * assessment), source freshness/expiry audits, repair routing, maintenance
 * draft export, and privacy-safe CSV/JSON/TXT generation (#7294).
 */

import {
  AUTHORISED_CHANNELS,
  DEVICE_CATEGORIES,
  ESCALATION_LADDER,
  GUIDE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactCivicText,
  safeHttpsUrl,
  sanitizeFollowUpForStorage,
  sanitizeMaintenanceDraftForStorage,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  validateAssessmentInput,
} from './schema.js';

/**
 * Resolves a source record's live verification badge relative to `referenceDate`.
 * Transparently exposes expired, stale (>180 days), conflicting, unavailable,
 * and incomplete entries without silently hiding caveats.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS
) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'incomplete',
      badgeSymbol: '?',
      badgeLabel: 'Incomplete / Missing',
      ageDays: null,
      needsReview: true,
      reasons: ['Source record is missing or malformed.'],
    };
  }

  const reasons = [];
  const hasHttps = Boolean(safeHttpsUrl(source.url));
  const ageDays = source.lastVerifiedDate
    ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
    : null;
  const pastPeriodEnd = Boolean(
    source.effectivePeriodEnd &&
      daysBetweenIsoDates(source.effectivePeriodEnd, referenceDate) !== null &&
      daysBetweenIsoDates(source.effectivePeriodEnd, referenceDate) > 0
  );

  let effectiveStatus = source.dataStatus || 'incomplete';

  if (effectiveStatus === 'unavailable') {
    reasons.push('Link flagged broken, redirected, or unavailable.');
  } else if (effectiveStatus === 'conflicting') {
    reasons.push('Conflicting guidance observed across official or local notices.');
  } else if (effectiveStatus === 'incomplete' || !hasHttps || !source.lastVerifiedDate) {
    effectiveStatus = 'incomplete';
    if (!hasHttps) reasons.push('Verified HTTPS official URL is missing.');
    if (!source.lastVerifiedDate) reasons.push('Last-verified date is missing.');
  } else if (effectiveStatus === 'expired' || pastPeriodEnd) {
    effectiveStatus = 'expired';
    reasons.push(
      source.effectivePeriodEnd
        ? `Published period ended on ${source.effectivePeriodEnd}; confirm current continuation circular.`
        : 'Funding cycle or notice period expired; confirm renewal.'
    );
  } else if (ageDays !== null && ageDays > staleAfterDays) {
    effectiveStatus = 'stale';
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day review threshold).`);
  } else if (ageDays !== null && ageDays < 0) {
    effectiveStatus = 'incomplete';
    reasons.push('Last-verified date is in the future relative to reference date.');
  }

  const badgeMap = {
    verified: { badgeSymbol: '✓', badgeLabel: 'Verified reference' },
    expired: { badgeSymbol: '!', badgeLabel: 'Expired / Continuation review due' },
    stale: { badgeSymbol: '◷', badgeLabel: 'Stale (>180 days)' },
    conflicting: { badgeSymbol: '≠', badgeLabel: 'Conflicting' },
    unavailable: { badgeSymbol: '×', badgeLabel: 'Unavailable' },
    incomplete: { badgeSymbol: '?', badgeLabel: 'Incomplete' },
  };

  const badge = badgeMap[effectiveStatus] || badgeMap.incomplete;
  return {
    effectiveStatus,
    badgeSymbol: badge.badgeSymbol,
    badgeLabel: badge.badgeLabel,
    ageDays,
    needsReview: effectiveStatus !== 'verified',
    reasons,
  };
}

/**
 * Returns source map keyed by ID.
 */
export function getSourceById(id, sources = OFFICIAL_SOURCES) {
  return sources.find((src) => src.id === id) || null;
}

/**
 * Resolves jurisdiction-aware scheme discovery route for a state/UT and stage.
 */
export function resolveJurisdictionRoute(
  stateId,
  stage = 'discovery',
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const profile =
    STATE_PROFILES.find((item) => item.id === stateId) ||
    STATE_PROFILES.find((item) => item.id === 'other_in');

  const resolvedSources = profile.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const warnings = [];
  if (profile.regionType === 'outside') {
    warnings.push(
      'Indian domestic schemes (ADIP, RVY, state portals) may not apply outside India. Verify local jurisdiction rules.'
    );
  } else if (profile.regionType === 'fallback') {
    warnings.push(
      'State-specific assistive device portal is not yet verified in this catalog. Use central ADIP/ARJUN, DDRC, and myScheme without assuming state subsidies.'
    );
  }
  if (resolvedSources.some((s) => s.freshness.effectiveStatus === 'expired')) {
    warnings.push(
      'One or more linked scheme references list a published continuation period ending 31 March 2026. Confirm active FY 2026–27 circulars before applying.'
    );
  }
  if (resolvedSources.some((s) => s.freshness.effectiveStatus === 'stale')) {
    warnings.push(
      'A state source linked here is flagged stale (>180 days since verification). Cross-check directly with the official department.'
    );
  }

  const stageGuidanceMap = {
    discovery:
      'Compare central ADIP (benchmark disability ≥40%), RVY (eligible senior citizens 60+), and your state welfare portal before visiting an office.',
    assessment:
      'Separate administrative eligibility (documents/income/age) from clinical assessment (functional fitting by a qualified specialist at an authorised centre).',
    eligibility:
      'Use the administrative pre-check to see likely ADIP/RVY/state pathways; final approval always rests with the issuing authority.',
    authorised_channel:
      'Apply only through authorised government channels (ARJUN, ALIMCO/PMD-VK, DDRC, National Institute/CRC, or state portal). Private retail purchases are not reimbursed under ADIP.',
    distribution:
      'Keep your written acknowledgement, camp date slip, and distribution receipt. Civic Help Setu does not show live camp calendars or stock status.',
    repair_support:
      'Check original warranty terms first, then contact the issuing centre (e.g., ALIMCO or DDRC). Never attempt unsafe DIY repairs on powered or mobility devices.',
  };

  return {
    profile,
    stage,
    stageGuidance: stageGuidanceMap[stage] || stageGuidanceMap.discovery,
    sources: resolvedSources,
    channels: profile.regionType === 'outside' ? [] : AUTHORISED_CHANNELS,
    escalationSteps: profile.regionType === 'outside' ? [] : ESCALATION_LADDER,
    warnings,
    liveStatusConnected: false,
  };
}

/**
 * Pure administrative eligibility pre-check (STRICTLY non-medical).
 * Never recommends specific device models, prescriptions, or diagnoses.
 */
export function evaluateAdministrativeEligibility(
  input,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const effectiveInput = { ...input, referenceDate };
  const validation = validateAssessmentInput(effectiveInput);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      outcomeCode: 'invalid_input',
      headline: 'Please fix the highlighted fields',
      administrativeSummary: 'Complete all required administrative pre-check fields to see applicable scheme pathways.',
      clinicalBoundaryNote:
        'Civic Help Setu never makes medical assessments or device prescriptions. Only qualified professionals at authorised centres can perform functional fitting.',
      nextSteps: [],
      warnings: [],
      sourceIds: [],
    };
  }

  const profile =
    STATE_PROFILES.find((item) => item.id === input.stateId) ||
    STATE_PROFILES.find((item) => item.id === 'other_in');
  const category =
    DEVICE_CATEGORIES.find((item) => item.id === input.deviceCategory) ||
    DEVICE_CATEGORIES[DEVICE_CATEGORIES.length - 1];

  const warnings = [
    'ADIP published continuation period ended 31 March 2026 — verify active FY 2026–27 circular before submitting.',
    'Final eligibility, subsidy cap, and repeat-issue approval are determined exclusively by the authorised issuing authority.',
  ];
  const nextSteps = [];
  const sourceIds = ['src-depwd-adip', 'src-arjun-portal', 'src-adip-guidelines-2024', 'src-depwd-ddrc'];

  // Outside India guard
  if (input.stateId === 'outside_in') {
    return {
      valid: true,
      errors: {},
      outcomeCode: 'outside_india_confirm',
      headline: 'Indian domestic schemes may not apply',
      administrativeSummary:
        'ADIP, RVY, and state disability assistive-device programmes apply within India to eligible residents with notified documentation.',
      clinicalBoundaryNote: category.clinicalNotice,
      nextSteps: [
        'Confirm your country/state of residence and consult its national disability or health-services authority.',
        'If travelling or returning to India, contact your district DDRC or state disability office for current residency rules.',
      ],
      warnings: ['No foreign scheme rules are included or estimated in this guide.'],
      sourceIds: ['src-depwd-adip'],
      categoryLabel: category.label,
      profileName: profile.name,
      subsidyBand: 'Not applicable',
      repeatIntervalRule: 'Not applicable',
    };
  }

  // Determine repeat/cooling interval administratively (April 2024 guidelines)
  const repeatIntervalYears = input.ageBand === 'under_12' ? 1 : 3;
  const repeatIntervalRule =
    input.ageBand === 'under_12'
      ? 'Children under 12: 1-year repeat-issue interval in April 2024 ADIP guidelines (verify current circular).'
      : 'Standard aids: 3-year repeat-issue interval in April 2024 ADIP guidelines; high-end/motorised devices have separate sub-category intervals (verify current circular).';

  let coolingBlocked = false;
  if (input.receivedSameDeviceBefore === 'yes' && input.lastIssueDate) {
    const elapsedDays = daysBetweenIsoDates(input.lastIssueDate, referenceDate);
    const requiredDays = repeatIntervalYears * 365;
    if (elapsedDays !== null && elapsedDays < requiredDays) {
      coolingBlocked = true;
    }
  }

  // 1. Certification missing / pending / under 40%
  if (
    input.disabilityBenchmark === 'assessment_pending' ||
    input.disabilityBenchmark === 'unsure'
  ) {
    nextSteps.push(
      'Check disability certification and UDID application status via Swavlamban (swavlambancard.gov.in) or your district medical board.',
      'Visit a DDRC or government hospital rehabilitation desk to understand documentation required for assessment.'
    );
    if (input.ageBand === '60_plus') {
      nextSteps.push(
        'If age-related difficulties apply without a benchmark disability certificate, also ask about Rashtriya Vayoshri Yojana (RVY) criteria.'
      );
      sourceIds.push('src-rvy-info');
    }
    sourceIds.push('src-udid-swavlamban');
    return {
      valid: true,
      errors: {},
      outcomeCode: 'certification_or_assessment_needed',
      headline: 'Check certification status first (separate from clinical device fitting)',
      administrativeSummary:
        'ADIP requires ≥40% certified benchmark disability and a UDID card or enrolment number. Without confirmed certification, eligibility cannot be pre-checked.',
      clinicalBoundaryNote: category.clinicalNotice,
      nextSteps,
      warnings,
      sourceIds: Array.from(new Set(sourceIds)),
      categoryLabel: category.label,
      profileName: profile.name,
      subsidyBand: 'Cannot determine yet',
      repeatIntervalRule,
    };
  }

  if (input.disabilityBenchmark === 'under_40') {
    if (input.ageBand === '60_plus') {
      sourceIds.push('src-rvy-info');
      return {
        valid: true,
        errors: {},
        outcomeCode: 'rvy_senior_pathway',
        headline: 'May not meet ADIP ≥40% threshold — check Rashtriya Vayoshri Yojana (RVY)',
        administrativeSummary:
          'Standard ADIP requires ≥40% benchmark disability. For senior citizens (60+) with age-related functional needs, check RVY eligibility (historically BPL or up to ₹15,000/month income; confirm active circular).',
        clinicalBoundaryNote: category.clinicalNotice,
        nextSteps: [
          'Verify active RVY continuation rules and camp coverage on the ARJUN portal (adip.depwd.gov.in).',
          `Check ${profile.name} state senior-citizen or welfare options with ${profile.localOffice}.`,
          'Ask an authorised centre about non-scheme options or warranty/repair pathways if applicable.',
        ],
        warnings,
        sourceIds: Array.from(new Set(sourceIds)),
        categoryLabel: category.label,
        profileName: profile.name,
        subsidyBand: 'RVY check required (verify current rules)',
        repeatIntervalRule: 'Verify RVY repeat-issue interval on ARJUN portal.',
      };
    }
    return {
      valid: true,
      errors: {},
      outcomeCode: 'below_adip_benchmark',
      headline: 'Below ADIP ≥40% benchmark threshold — check state or non-ADIP channels',
      administrativeSummary:
        'Under published ADIP rules, central assistance requires ≥40% certified benchmark disability. Some state programmes, education departments, or health schemes may use different criteria.',
      clinicalBoundaryNote: category.clinicalNotice,
      nextSteps: [
        `Ask ${profile.localOffice} whether any state-specific or municipal assistance applies.`,
        'Explore myScheme (myscheme.gov.in) for alternative support categories.',
        'If seeking repair of an existing device, use the Repair & Support tab regardless of ADIP threshold.',
      ],
      warnings,
      sourceIds: Array.from(new Set([...sourceIds, 'src-myscheme'])),
      categoryLabel: category.label,
      profileName: profile.name,
      subsidyBand: 'Not eligible under standard ADIP benchmark rule',
      repeatIntervalRule,
    };
  }

  // 2. Cooling period flag
  if (coolingBlocked) {
    return {
      valid: true,
      errors: {},
      outcomeCode: 'cooling_period_review',
      headline: 'Possible repeat-issue interval restriction — check repair or exception rules',
      administrativeSummary: `Your previous issue date falls within the typical ${repeatIntervalYears}-year repeat-issue interval cited in April 2024 ADIP guidelines (${input.ageBand === 'under_12' ? 'child under 12' : 'standard adult/teen'}).`,
      clinicalBoundaryNote: category.clinicalNotice,
      nextSteps: [
        'If the current device is damaged or malfunctioning, explore warranty or authorised repair first (ALIMCO / DDRC / original supplier).',
        'Ask the implementing agency in writing whether any growth/clinical-change exception or state scheme applies.',
        'Bring your previous distribution slip or service ticket privately to the centre.',
      ],
      warnings: [
        ...warnings,
        'Do not assume automatic repeat approval or attempt unsafe self-repair on mobility/powered devices.',
      ],
      sourceIds: Array.from(new Set([...sourceIds, 'src-alimco-centres'])),
      categoryLabel: category.label,
      profileName: profile.name,
      subsidyBand: 'Repair / exception review recommended',
      repeatIntervalRule,
    };
  }

  // 3. Income slab check (ADIP April 2024 guidelines)
  if (input.incomeSlab === 'above_30000') {
    return {
      valid: true,
      errors: {},
      outcomeCode: 'income_above_adip_limit',
      headline: 'Above published ADIP ₹30,000/month income limit — check alternatives',
      administrativeSummary:
        'Published April 2024 ADIP guidelines cap monthly family income at ₹30,000/month for ADIP subsidy. State schemes, employer/insurance plans, or public-hospital clinics may follow different criteria.',
      clinicalBoundaryNote: category.clinicalNotice,
      nextSteps: [
        `Check ${profile.name} state schemes (${profile.stateSchemeName}) with ${profile.localOffice}.`,
        'Check whether workplace/ESIC/CGHS/PM-JAY or educational-institution support covers functional aids.',
        'You can still use National Institutes/CRCs/DDRCs for authorised functional assessment (confirm fees directly).',
      ],
      warnings,
      sourceIds: Array.from(new Set([...sourceIds, 'src-myscheme', ...profile.sourceIds.slice(0, 1)])),
      categoryLabel: category.label,
      profileName: profile.name,
      subsidyBand: 'Above published ADIP ceiling',
      repeatIntervalRule,
    };
  }

  if (input.incomeSlab === 'unsure') {
    return {
      valid: true,
      errors: {},
      outcomeCode: 'income_confirmation_needed',
      headline: 'Confirm family income slab before submitting',
      administrativeSummary:
        'ADIP subsidy tiers depend on total monthly family income from all sources (up to ₹22,500 = 100%; ₹22,501–₹30,000 = 50% in April 2024 guidelines).',
      clinicalBoundaryNote: category.clinicalNotice,
      nextSteps: [
        'Obtain or verify a current income certificate / BPL card from the local revenue authority.',
        `Confirm acceptable income-proof formats with ${profile.localOffice} or on the ARJUN portal.`,
        ...(input.udidStatus !== 'has_udid_or_enrolment'
          ? ['Complete UDID registration/enrolment on swavlambancard.gov.in alongside income documentation.']
          : []),
      ],
      warnings,
      sourceIds: Array.from(new Set([...sourceIds, 'src-udid-swavlamban'])),
      categoryLabel: category.label,
      profileName: profile.name,
      subsidyBand: 'Income verification pending',
      repeatIntervalRule,
    };
  }

  // 4. Indicative 100% or 50% ADIP pathway
  const isFullSubsidy =
    input.incomeSlab === 'up_to_15000' ||
    input.incomeSlab === '15001_to_22500' ||
    input.incomeSlab === 'bpl_card_holder';

  if (input.udidStatus !== 'has_udid_or_enrolment') {
    nextSteps.push(
      'Obtain a UDID card or UDID enrolment number on swavlambancard.gov.in before applying via ARJUN.'
    );
    sourceIds.push('src-udid-swavlamban');
  }

  nextSteps.push(
    `Confirm active FY 2026–27 ADIP continuation status and authorised assessment channel (${category.channelHint}).`,
    `Review ${profile.name} state-level options (${profile.stateSchemeName}) at ${profile.localOffice} — do NOT buy privately first expecting ADIP reimbursement.`,
    'Prepare documents from the Checklist tab and ask about accessible appointment support before travelling.'
  );

  if (input.ageBand === '60_plus') {
    sourceIds.push('src-rvy-info');
  }

  return {
    valid: true,
    errors: {},
    outcomeCode: isFullSubsidy ? 'eligible_100_indicative' : 'eligible_50_indicative',
    headline: isFullSubsidy
      ? 'Indicative 100% ADIP subsidy bracket (verify current circular & clinical assessment)'
      : 'Indicative 50% ADIP subsidy bracket (verify current circular & clinical assessment)',
    administrativeSummary: isFullSubsidy
      ? 'Based on April 2024 published guidelines, ≥40% certified disability with monthly family income up to ₹22,500/month (or notified BPL rule) falls in the 100% subsidy tier. This is NOT an approval or outcome guarantee.'
      : 'Based on April 2024 published guidelines, ≥40% certified disability with monthly family income between ₹22,501 and ₹30,000/month falls in the 50% subsidy tier. Confirm co-pay and cost caps officially.',
    clinicalBoundaryNote: category.clinicalNotice,
    nextSteps,
    warnings,
    sourceIds: Array.from(new Set([...sourceIds, ...profile.sourceIds.slice(0, 1)])),
    categoryLabel: category.label,
    profileName: profile.name,
    subsidyBand: isFullSubsidy ? 'Indicative 100% tier (subject to active rules)' : 'Indicative 50% tier (subject to active rules)',
    repeatIntervalRule,
  };
}

/**
 * Computes audit summary counts for the Administrator / Content Maintenance tab.
 */
export function computeSourceAuditSummary(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const counts = {
    total: sources.length,
    verified: 0,
    expired: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
    needsReview: 0,
    officialReference: 0,
    illustrativeEdgeCase: 0,
  };

  const audited = sources.map((source) => {
    const freshness = evaluateSourceFreshness(source, referenceDate);
    counts[freshness.effectiveStatus] = (counts[freshness.effectiveStatus] || 0) + 1;
    if (freshness.needsReview) counts.needsReview += 1;
    if (source.dataKind === 'illustrative_edge_case') {
      counts.illustrativeEdgeCase += 1;
    } else {
      counts.officialReference += 1;
    }
    return { ...source, freshness };
  });

  return { counts, audited };
}

/**
 * Filters audited sources by status and free-text query.
 */
export function filterAuditedSources(auditedSources, { statusFilter = 'all', query = '' } = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return auditedSources.filter((src) => {
    if (statusFilter !== 'all') {
      if (statusFilter === 'needs_review') {
        if (!src.freshness?.needsReview) return false;
      } else if (src.freshness?.effectiveStatus !== statusFilter) {
        return false;
      }
    }
    if (!normalizedQuery) return true;
    const haystack = [
      src.id,
      src.title,
      src.authority,
      src.jurisdiction,
      src.notes,
      src.effectivePeriod,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Builds privacy-safe CSV export of local follow-up entries (formula-injection safe).
 */
export function buildFollowUpCsv(entries = []) {
  const header = [
    'ID',
    'Label',
    'State/UT',
    'Device Category',
    'Stage',
    'Channel',
    'Event Date',
    'Next Follow-Up Date',
    'Accessibility Note',
    'Functional Note',
    'Data Kind',
  ].map(escapeCsvCell);

  const rows = entries.map((raw) => {
    const entry = sanitizeFollowUpForStorage(raw);
    return [
      entry.id,
      entry.shortLabel,
      entry.stateId,
      entry.deviceCategory,
      entry.stage,
      entry.channelType,
      entry.eventDate,
      entry.nextFollowUpDate,
      entry.accessibilityNote,
      entry.functionalNote,
      entry.dataKind,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header.join(','), ...rows].join('\n');
}

/**
 * Builds privacy-safe JSON export of local follow-up entries.
 */
export function buildFollowUpJson(entries = []) {
  const payload = {
    schema: GUIDE_META.id,
    ruleVersion: GUIDE_META.ruleVersion,
    exportedAt: new Date().toISOString().slice(0, 19),
    privacyNotice:
      'Local-only privacy-safe export. Do not attach Aadhaar, UDID numbers, or medical records.',
    entries: entries.map(sanitizeFollowUpForStorage),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Builds a plain-text appointment preparation summary (no sensitive data).
 */
export function buildAppointmentSummaryText({
  stateId = 'other_in',
  deviceCategory = 'unsure',
  checkedItemLabels = [],
  communicationPreference = 'Plain text',
  caregiverAssisted = false,
} = {}) {
  const profile =
    STATE_PROFILES.find((item) => item.id === stateId) ||
    STATE_PROFILES.find((item) => item.id === 'other_in');
  const category =
    DEVICE_CATEGORIES.find((item) => item.id === deviceCategory) ||
    DEVICE_CATEGORIES[DEVICE_CATEGORIES.length - 1];

  const lines = [
    'Disability Assistive Device — Appointment Preparation Summary',
    'Generated by Civic Help Setu (Independent informational tool — NOT a government application)',
    `Rule version: ${GUIDE_META.ruleVersion}`,
    '',
    `Jurisdiction: ${profile.name}`,
    `Local Office: ${profile.localOffice}`,
    `Functional Category (Non-Medical): ${category.label}`,
    `Communication Preference: ${redactCivicText(communicationPreference, { max: 80, multiline: false })}`,
    `Caregiver / Support Person Joining: ${caregiverAssisted ? 'Yes' : 'No / Undecided'}`,
    '',
    'Documents / Prep Items Checked:',
    ...(checkedItemLabels.length > 0
      ? checkedItemLabels.map((item) => `- [x] ${redactCivicText(item, { max: 180, multiline: false })}`)
      : ['- [ ] None checked yet']),
    '',
    'Safeguard Reminder:',
    '- Bring original documents privately only to an authorised office/camp.',
    '- Clinical assessment and device fitting must be performed by qualified professionals.',
    '- Confirm active FY 2026-27 scheme rules, fees, and repeat-issue intervals before applying.',
  ];
  return lines.join('\n');
}

/**
 * Builds a sanitized Markdown issue/PR patch report for maintainers.
 */
export function buildMaintenancePatchMarkdown(draft) {
  const clean = sanitizeMaintenanceDraftForStorage(draft);
  return [
    `### Source / Rule Maintenance Draft (#${GUIDE_META.issueNumber})`,
    '- **Data kind:** Local unverified draft (requires official verification & PR review)',
    `- **Target Source ID:** \`${clean.targetSourceId}\``,
    `- **Issue Type:** \`${clean.issueType}\``,
    `- **Jurisdiction:** ${clean.jurisdiction}`,
    `- **Issuing Authority:** ${clean.authority}`,
    `- **Proposed Status:** \`${clean.proposedStatus}\``,
    `- **Proposed Official HTTPS URL:** ${clean.proposedUrl || 'Not provided / missing'}`,
    `- **Verified Date:** ${clean.verifiedDate || 'Not provided'}`,
    `- **Effective Period End:** ${clean.proposedPeriodEnd || 'Not stated'}`,
    '',
    '#### Summary of Change / Discrepancy',
    clean.summary,
  ].join('\n');
}
