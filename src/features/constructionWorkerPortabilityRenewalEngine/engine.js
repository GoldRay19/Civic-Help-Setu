/**
 * @file engine.js
 * @description Pure, deterministic core engine for Construction Worker Welfare
 * Benefit Portability & Renewal governance (#7501).
 *
 * Covers:
 * - Official-source freshness & uncertainty evaluation
 * - Jurisdiction rule resolution & authorized config override validation
 * - Renewal eligibility, grace window, 90-day work proof & lapse analysis
 * - Inter-state portability compatibility & dual-registration conflict checks
 * - Ambiguity auto-detection & reviewer resolution workflow
 * - Role-gated workflow stage transitions & immutable version-history ledger
 * - Informational-guidance vs official-decision boundary enforcement
 * - Privacy-safe export summary builder
 */

import {
  AMBIGUITY_TEMPLATES,
  BENEFIT_CATEGORIES,
  DEFAULT_AS_OF_DATE,
  JURISDICTION_CONFIGS,
  OFFICIAL_SOURCES,
  ROLE_AUTHORITY_MATRIX,
} from './catalog.js';
import { redactSensitiveText, sanitizeCaseRecord, sanitizeUrlForExport } from './privacy.js';
import {
  ALLOWED_STAGE_TRANSITIONS,
  AMBIGUITY_STATUSES,
  DECISION_BOUNDARIES,
  PORTABILITY_STATUSES,
  RENEWAL_STATUSES,
  SEVERITY_LEVELS,
  UNCERTAINTY_LEVELS,
  WORKFLOW_STAGES,
  createVersionEntry,
  validateCaseInput,
  validateDateIso,
  validateJurisdictionConfig,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtcDay(isoDate) {
  const check = validateDateIso(isoDate);
  if (!check.valid) return null;
  const [y, m, d] = check.value.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function diffDaysUtc(fromIso, toIso) {
  const a = parseUtcDay(fromIso);
  const b = parseUtcDay(toIso);
  if (a === null || b === null) return null;
  return Math.round((b - a) / MS_PER_DAY);
}

export function getRoleMeta(roleId) {
  return ROLE_AUTHORITY_MATRIX.find((r) => r.id === roleId) || ROLE_AUTHORITY_MATRIX[0];
}

export function evaluateSourceFreshness(source, asOfDate = DEFAULT_AS_OF_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      sourceId: 'unknown',
      freshnessStatus: 'unverified',
      daysSinceVerified: null,
      uncertainty: UNCERTAINTY_LEVELS.PENDING_VERIFICATION,
      warning: 'Source metadata is missing or invalid.',
    };
  }

  const daysSince = diffDaysUtc(source.lastVerifiedDate, asOfDate);
  const windowDays = Number.isInteger(source.freshnessWindowDays) ? source.freshnessWindowDays : 90;

  let freshnessStatus = 'fresh';
  let warning = '';
  let uncertainty = source.uncertainty || UNCERTAINTY_LEVELS.CONFIRMED_RULE;

  if (daysSince === null || daysSince < 0) {
    freshnessStatus = 'unverified';
    uncertainty = UNCERTAINTY_LEVELS.PENDING_VERIFICATION;
    warning = 'Verification date is missing or in the future relative to the evaluation date.';
  } else if (source.sourceConflict) {
    freshnessStatus = 'conflicting';
    uncertainty =
      source.uncertainty === UNCERTAINTY_LEVELS.AMBIGUOUS_SOURCE
        ? UNCERTAINTY_LEVELS.AMBIGUOUS_SOURCE
        : UNCERTAINTY_LEVELS.CONFLICTING_RULES;
    warning = source.statusNote || 'Source contains conflicting or evolving guidance.';
  } else if (daysSince > windowDays) {
    freshnessStatus = 'stale';
    uncertainty = UNCERTAINTY_LEVELS.STALE_REFERENCE;
    warning = `Last verified ${daysSince} days ago (exceeds ${windowDays}-day freshness window).`;
  } else if (daysSince > Math.floor(windowDays * 0.75)) {
    freshnessStatus = 'aging';
    warning = `Approaching ${windowDays}-day re-verification deadline (${daysSince} days old).`;
  }

  return {
    ...source,
    daysSinceVerified: daysSince,
    freshnessStatus,
    uncertainty,
    warning,
  };
}

export function getSourcesForJurisdiction(jurisdictionId, asOfDate = DEFAULT_AS_OF_DATE) {
  const config = JURISDICTION_CONFIGS[jurisdictionId] || JURISDICTION_CONFIGS.central;
  const idSet = new Set([...(config.sourceIds || []), 'src-bocw-act-1996', 'src-cpgrams']);
  return OFFICIAL_SOURCES.filter((s) => idSet.has(s.id)).map((s) =>
    evaluateSourceFreshness(s, asOfDate),
  );
}

export function resolveEffectiveJurisdictionConfig(jurisdictionId, overridesByJurisdiction = {}) {
  const base = JURISDICTION_CONFIGS[jurisdictionId] || JURISDICTION_CONFIGS.central;
  const fallbackUsed = !JURISDICTION_CONFIGS[jurisdictionId];
  const override = overridesByJurisdiction?.[base.id];

  if (!override || typeof override !== 'object') {
    return {
      config: { ...base },
      hasOverride: false,
      fallbackUsed,
      validationErrors: [],
    };
  }

  const merged = {
    ...base,
    ...override,
    id: base.id,
    boardName: override.boardName || base.boardName,
    sourceIds: Array.isArray(override.sourceIds) ? override.sourceIds : base.sourceIds,
  };
  const check = validateJurisdictionConfig(merged);
  if (!check.valid) {
    return {
      config: { ...base },
      hasOverride: false,
      fallbackUsed,
      validationErrors: check.errors,
    };
  }

  return {
    config: merged,
    hasOverride: true,
    fallbackUsed,
    validationErrors: [],
  };
}

export function applyJurisdictionConfigOverride({
  baseConfig,
  overridePatch,
  actorRole,
  rationale,
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const roleMeta = getRoleMeta(actorRole);
  if (!roleMeta.canOverrideConfig) {
    return {
      ok: false,
      error: `Role "${roleMeta.label}" is not authorized to modify jurisdiction configuration. Requires Policy / Source Steward or State Board Nodal Officer.`,
    };
  }

  const cleanRationale = redactSensitiveText(rationale || '', 400).text.trim();
  if (cleanRationale.length < 10) {
    return {
      ok: false,
      error: 'Provide a concise rationale (at least 10 characters) citing the published official circular or review reason.',
    };
  }

  const candidate = {
    ...baseConfig,
    ...overridePatch,
    id: baseConfig?.id,
    configVersion: `${baseConfig?.configVersion || '2026.1'}+override`,
  };
  const check = validateJurisdictionConfig(candidate);
  if (!check.valid) {
    return {
      ok: false,
      error: `Invalid configuration override: ${check.errors.join(' ')}`,
      validationErrors: check.errors,
    };
  }

  const entry = createVersionEntry({
    entityType: 'jurisdiction_config',
    entityId: candidate.id,
    actorRole,
    action: 'config_override_applied',
    summary: `Updated local rule preview for ${candidate.boardShortName || candidate.id} (${candidate.configVersion}).`,
    before: {
      gracePeriodDays: baseConfig.gracePeriodDays,
      workDaysRequired: baseConfig.workDaysRequired,
      renewalCycleMonths: baseConfig.renewalCycleMonths,
      interStateNocRequired: baseConfig.interStateNocRequired,
    },
    after: {
      gracePeriodDays: candidate.gracePeriodDays,
      workDaysRequired: candidate.workDaysRequired,
      renewalCycleMonths: candidate.renewalCycleMonths,
      interStateNocRequired: candidate.interStateNocRequired,
    },
    rationale: cleanRationale,
    boundary: DECISION_BOUNDARIES.REVIEWER_TRIAGE_NOTE,
    sourceIds: candidate.sourceIds || [],
    timestamp: `${asOfDate}T00:00:00.000Z`,
  });

  return {
    ok: true,
    config: candidate,
    versionEntry: entry,
  };
}

export function evaluateRenewalEligibility(caseInput, config, asOfDate = DEFAULT_AS_OF_DATE) {
  const effectiveConfig = config || JURISDICTION_CONFIGS.central;
  const age = Number(caseInput?.workerAge);
  const workDays = Number(caseInput?.workedDaysLast12Months);
  const notes = [];
  const nextSteps = [];
  let uncertainty = UNCERTAINTY_LEVELS.CONFIRMED_RULE;

  if (effectiveConfig.uncertaintyFlags?.length > 0) {
    uncertainty = effectiveConfig.uncertaintyFlags[0];
  }

  if (!Number.isInteger(age) || Number.isNaN(workDays) || !Number.isInteger(workDays)) {
    return {
      status: RENEWAL_STATUSES.INSUFFICIENT_DATA,
      label: 'Insufficient Case Data',
      daysToExpiry: null,
      daysPastExpiry: null,
      graceDaysRemaining: null,
      meetsWorkDaysThreshold: false,
      ageEligible: false,
      uncertainty: UNCERTAINTY_LEVELS.PENDING_VERIFICATION,
      decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
      notes: ['Enter valid worker age and estimated 12-month construction work days to evaluate renewal status.'],
      nextSteps: ['Complete Case Setup fields before relying on renewal guidance.'],
    };
  }

  const ageEligible = age >= effectiveConfig.ageMin && age <= effectiveConfig.ageMax;
  if (!ageEligible) {
    return {
      status: RENEWAL_STATUSES.INELIGIBLE_AGE_WINDOW,
      label: 'Outside Standard Age Window',
      daysToExpiry: null,
      daysPastExpiry: null,
      graceDaysRemaining: null,
      meetsWorkDaysThreshold: workDays >= effectiveConfig.workDaysRequired,
      ageEligible: false,
      uncertainty: UNCERTAINTY_LEVELS.PENDING_VERIFICATION,
      decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
      notes: [
        `Standard BOCW renewal window in ${effectiveConfig.name} is ${effectiveConfig.ageMin}–${effectiveConfig.ageMax} years. Entered age: ${age}.`,
        age > effectiveConfig.ageMax
          ? 'Workers above the maximum renewal age should check pension / post-retirement continuity with the board directly.'
          : 'Workers below 18 are not eligible for standard BOCW registration.',
      ],
      nextSteps: [
        age > effectiveConfig.ageMax
          ? 'Request official pension transition clarification from the origin State Board.'
          : 'Verify worker age and explore non-BOCW statutory safeguards if applicable.',
      ],
    };
  }

  const meetsWorkDaysThreshold = workDays >= effectiveConfig.workDaysRequired;
  if (!meetsWorkDaysThreshold) {
    notes.push(
      `Entered work days (${workDays}) are below ${effectiveConfig.name}'s ${effectiveConfig.workDaysRequired}-day threshold for the last ${effectiveConfig.workDaysWindowMonths} months.`,
    );
    nextSteps.push('Confirm whether additional documented construction days exist before submitting renewal.');
  } else if (!caseInput.hasWorkCertificate) {
    notes.push(
      `Work-day count meets ${effectiveConfig.workDaysRequired} days, but employer / self-declaration / authority certificate readiness is unchecked.`,
    );
    nextSteps.push('Prepare the accepted 90-day work certificate format listed on the official board portal.');
  }

  if (caseInput.registrationStatus === 'unregistered') {
    return {
      status: RENEWAL_STATUSES.RE_REGISTRATION_LIKELY,
      label: 'Fresh Registration Pathway',
      daysToExpiry: null,
      daysPastExpiry: null,
      graceDaysRemaining: null,
      meetsWorkDaysThreshold,
      ageEligible: true,
      uncertainty,
      decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
      notes: [
        'Worker is marked unregistered — renewal/portability requires an initial active state BOCW board registration.',
        ...notes,
      ],
      nextSteps: [
        `Prepare fresh registration checklist for ${effectiveConfig.boardShortName} via the official portal or CSC.`,
        ...nextSteps,
      ],
    };
  }

  if (!caseInput.expiryDate || !validateDateIso(caseInput.expiryDate).valid) {
    return {
      status: RENEWAL_STATUSES.INSUFFICIENT_DATA,
      label: 'Missing Card Expiry Date',
      daysToExpiry: null,
      daysPastExpiry: null,
      graceDaysRemaining: null,
      meetsWorkDaysThreshold,
      ageEligible: true,
      uncertainty: UNCERTAINTY_LEVELS.PENDING_VERIFICATION,
      decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
      notes: ['Card expiry date is required to calculate exact renewal window and grace period remaining.', ...notes],
      nextSteps: ['Check expiry date printed on card or official portal status view (do not type card number here).', ...nextSteps],
    };
  }

  const daysToExpiry = diffDaysUtc(asOfDate, caseInput.expiryDate);
  const daysPastExpiry = daysToExpiry < 0 ? Math.abs(daysToExpiry) : 0;
  const graceWindow = effectiveConfig.gracePeriodDays;
  const graceDaysRemaining = daysPastExpiry > 0 ? Math.max(0, graceWindow - daysPastExpiry) : graceWindow;

  let status;
  let label;

  if (daysToExpiry > effectiveConfig.renewalWindowDaysBeforeExpiry) {
    status = RENEWAL_STATUSES.ACTIVE_VALID;
    label = 'Active — Within Validity';
    notes.push(`Registration has ${daysToExpiry} day(s) remaining before expiry.`);
    nextSteps.push(
      `Plan renewal starting ${effectiveConfig.renewalWindowDaysBeforeExpiry} days prior to expiry on ${effectiveConfig.boardShortName}.`,
    );
  } else if (daysToExpiry >= 0) {
    status = RENEWAL_STATUSES.RENEWAL_DUE_SOON;
    label = 'Renewal Window Open';
    notes.push(
      daysToExpiry === 0
        ? 'Registration reaches expiry on the evaluation date.'
        : `Registration expires in ${daysToExpiry} day(s), inside the ${effectiveConfig.renewalWindowDaysBeforeExpiry}-day advance renewal window.`,
    );
    nextSteps.push(
      effectiveConfig.onlineRenewalAvailable
        ? `Initiate renewal readiness now for ${effectiveConfig.boardShortName} online portal (or CSC desk).`
        : `Prepare documents for assisted renewal at the District Labour Office / CSC.`,
    );
  } else if (daysPastExpiry <= graceWindow) {
    status = RENEWAL_STATUSES.GRACE_PERIOD_ACTIVE;
    label = 'Expired — Within Reference Grace Window';
    notes.push(
      `Expired ${daysPastExpiry} day(s) ago. Reference grace window is ${graceWindow} days (${graceDaysRemaining} day(s) remaining — verify live circular).`,
    );
    nextSteps.push('Confirm current late-fee/grace rules directly with the official board before paying any amount.');
  } else if (effectiveConfig.condonationPossibleAfterGrace) {
    status = RENEWAL_STATUSES.LAPSED_CONDONATION_CHECK;
    label = 'Lapsed — Condonation Review Needed';
    uncertainty =
      uncertainty === UNCERTAINTY_LEVELS.CONFIRMED_RULE
        ? UNCERTAINTY_LEVELS.PENDING_VERIFICATION
        : uncertainty;
    notes.push(
      `Expired ${daysPastExpiry} day(s) ago, exceeding the ${graceWindow}-day reference grace window. Some boards allow delay condonation upon formal application.`,
    );
    nextSteps.push('Ask the District Labour Office whether condonation of delay or fresh registration applies.');
  } else {
    status = RENEWAL_STATUSES.RE_REGISTRATION_LIKELY;
    label = 'Lapsed — Re-Registration Likely';
    notes.push(`Expired ${daysPastExpiry} day(s) ago and post-grace condonation is not enabled in this board configuration.`);
    nextSteps.push('Prepare for fresh registration while preserving prior membership record references offline.');
  }

  if (age >= effectiveConfig.ageMax - 3) {
    notes.push(
      `Age ${age} is within 3 years of the standard ${effectiveConfig.ageMax}-year ceiling; review pension qualifying years before any registration change.`,
    );
  }

  return {
    status,
    label,
    daysToExpiry,
    daysPastExpiry,
    graceDaysRemaining,
    meetsWorkDaysThreshold,
    ageEligible: true,
    uncertainty,
    decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
    notes,
    nextSteps,
  };
}

export function evaluatePortabilityCompatibility(
  caseInput,
  originConfig,
  destinationConfig,
  renewalResult,
) {
  const origin = originConfig || JURISDICTION_CONFIGS.central;
  const destination = destinationConfig || origin;
  const requestedIds = Array.isArray(caseInput?.requestedBenefitIds)
    ? caseInput.requestedBenefitIds
    : [];
  const selectedBenefits = BENEFIT_CATEGORIES.filter((b) => requestedIds.includes(b.id));

  if (!caseInput?.isInterStateMove || origin.id === destination.id) {
    return {
      isCrossState: false,
      status: PORTABILITY_STATUSES.PORTABLE_WITH_ACTIVE_CARD,
      label: 'Single-State Renewal Journey',
      protocol: 'intra_state_renewal',
      cycleMismatch: false,
      nocRequired: false,
      dualRegistrationRisk: false,
      uncertainty: renewalResult?.uncertainty || UNCERTAINTY_LEVELS.CONFIRMED_RULE,
      decisionBoundary: DECISION_BOUNDARIES.PREPARATION_CHECKLIST,
      summary: `No inter-state board transfer selected. Follow ${origin.boardShortName} renewal and claim procedures.`,
      benefitMatrix: selectedBenefits.map((b) => ({
        ...b,
        assessment: 'Follow current state board claim rules (official portal decision applies).',
        riskLevel: b.continuityRisk === 'high' ? 'medium' : 'low',
      })),
    };
  }

  const cycleMismatch = origin.renewalCycleMonths !== destination.renewalCycleMonths;
  const nocRequired = Boolean(destination.interStateNocRequired || origin.interStateNocRequired);
  const dualRegistrationRisk = Boolean(caseInput.hasActiveDestinationRegistration);
  const hasSourceConflict =
    origin.uncertaintyFlags?.includes(UNCERTAINTY_LEVELS.CONFLICTING_RULES) ||
    origin.uncertaintyFlags?.includes(UNCERTAINTY_LEVELS.AMBIGUOUS_SOURCE) ||
    destination.uncertaintyFlags?.includes(UNCERTAINTY_LEVELS.CONFLICTING_RULES) ||
    destination.uncertaintyFlags?.includes(UNCERTAINTY_LEVELS.AMBIGUOUS_SOURCE);

  let status = PORTABILITY_STATUSES.CONDITIONAL_VERIFICATION;
  let label = 'Conditional Portability — Verify Both Boards';
  let uncertainty = UNCERTAINTY_LEVELS.PENDING_VERIFICATION;
  let summary = `Moving from ${origin.boardShortName} to ${destination.boardShortName} requires verifying active membership, 90-day worksite proof, and non-duplication declarations.`;

  if (dualRegistrationRisk) {
    status = PORTABILITY_STATUSES.DUAL_REGISTRATION_RISK;
    label = 'Dual-Registration Conflict Risk';
    uncertainty = UNCERTAINTY_LEVELS.AMBIGUOUS_SOURCE;
    summary = `Active registrations indicated in both ${origin.boardShortName} and ${destination.boardShortName}. Do NOT file duplicate claims for the same event; request official reconciliation.`;
  } else if (
    renewalResult?.status === RENEWAL_STATUSES.RE_REGISTRATION_LIKELY ||
    caseInput.registrationStatus === 'unregistered'
  ) {
    status = PORTABILITY_STATUSES.RE_REGISTRATION_RECOMMENDED;
    label = 'Fresh Registration in Destination Likely';
    uncertainty = UNCERTAINTY_LEVELS.PENDING_VERIFICATION;
    summary = `Because origin status is unregistered or past renewal viability, explore fresh enrolment with ${destination.boardShortName} while keeping prior records offline.`;
  } else if (
    renewalResult?.status === RENEWAL_STATUSES.GRACE_PERIOD_ACTIVE ||
    renewalResult?.status === RENEWAL_STATUSES.LAPSED_CONDONATION_CHECK
  ) {
    status = PORTABILITY_STATUSES.RENEWAL_REQUIRED_FIRST;
    label = 'Resolve Origin Renewal / Lapse First';
    uncertainty = UNCERTAINTY_LEVELS.PENDING_VERIFICATION;
    summary = `Origin registration (${origin.boardShortName}) appears expired or lapsed. Clarify renewal/condonation status before transferring or closing origin membership.`;
  } else if (hasSourceConflict) {
    status = PORTABILITY_STATUSES.SOURCE_CONFLICT;
    label = 'Source Conflict — Reviewer Check Needed';
    uncertainty = UNCERTAINTY_LEVELS.CONFLICTING_RULES;
    summary = `Published portability circulars between ${origin.name} and ${destination.name} carry active uncertainty flags. Manual verification with the destination District Labour Office is required.`;
  } else if (renewalResult?.status === RENEWAL_STATUSES.ACTIVE_VALID && !nocRequired) {
    status = PORTABILITY_STATUSES.PORTABLE_WITH_ACTIVE_CARD;
    label = 'Guided Portability Readiness';
    uncertainty = UNCERTAINTY_LEVELS.CONFIRMED_RULE;
    summary = `Active status in ${origin.boardShortName} with no NOC flag in ${destination.boardShortName}. Proceed to evidence readiness and verify non-duplication declaration locally.`;
  }

  const benefitMatrix = selectedBenefits.map((benefit) => {
    let assessment = benefit.waitingPeriodNote;
    let riskLevel = benefit.continuityRisk;
    if (dualRegistrationRisk) {
      assessment = 'HOLD: Potential duplicate benefit claim risk across two active state boards.';
      riskLevel = 'high';
    } else if (benefit.id === 'pension' && caseInput.isInterStateMove) {
      assessment =
        'CAUTION: Do not cancel origin board membership before written confirmation on service-year credit for pension.';
      riskLevel = 'high';
    } else if (benefit.id === 'disability_fatal') {
      assessment =
        'URGENT: Use official worksite accident / labour office escalation immediately; do not wait for portability steps.';
      riskLevel = 'high';
    } else if (caseInput.hasPendingClaimInOrigin && benefit.portabilityType === 'conditional_non_duplicate') {
      assessment = 'Check pending origin board claim first to avoid inadvertent hold or rejection.';
      riskLevel = 'high';
    }
    return {
      ...benefit,
      assessment,
      riskLevel,
    };
  });

  return {
    isCrossState: true,
    status,
    label,
    protocol: destination.portabilityProtocol,
    cycleMismatch,
    nocRequired,
    dualRegistrationRisk,
    hasSourceConflict,
    uncertainty,
    decisionBoundary: DECISION_BOUNDARIES.PREPARATION_CHECKLIST,
    summary,
    benefitMatrix,
  };
}

export function detectCaseAmbiguities(
  caseInput,
  originConfig,
  destinationConfig,
  renewalResult,
  portabilityResult,
  sourceAssessments = [],
  existingAmbiguities = [],
) {
  const existingById = new Map(existingAmbiguities.map((a) => [a.id, a]));
  const items = [];

  const pushItem = (id, template, detail, sourceIds = []) => {
    const prev = existingById.get(id);
    items.push({
      id,
      code: template.code,
      title: template.title,
      severity: template.severity,
      recommendedAction: template.recommendedAction,
      detail,
      sourceIds,
      status: prev ? prev.status : AMBIGUITY_STATUSES.OPEN,
      resolutionRationale: prev ? prev.resolutionRationale : '',
      resolvedByRole: prev ? prev.resolvedByRole : '',
      uncertaintyOverride: prev ? prev.uncertaintyOverride : '',
      updatedAt: prev ? prev.updatedAt : DEFAULT_AS_OF_DATE,
    });
  };

  if (caseInput?.moneyDemanded) {
    pushItem(
      'amb-money-demand',
      AMBIGUITY_TEMPLATES.MONEY_DEMAND_ALERT,
      'Case flags a possible unauthorized fee or bribe demand. Official BOCW portals list statutory fees only; report irregularities through official vigilance / grievance channels.',
      ['src-cpgrams'],
    );
  }

  if (portabilityResult?.dualRegistrationRisk) {
    pushItem(
      'amb-dual-registration',
      AMBIGUITY_TEMPLATES.DUAL_REGISTRATION_RISK,
      `Active registration indicated in both ${originConfig?.boardShortName} and ${destinationConfig?.boardShortName}.`,
      [originConfig?.officialPortalSourceId, destinationConfig?.officialPortalSourceId].filter(Boolean),
    );
  }

  if (caseInput?.isInterStateMove && caseInput?.hasPendingClaimInOrigin) {
    pushItem(
      'amb-pending-origin-claim',
      AMBIGUITY_TEMPLATES.PENDING_ORIGIN_CLAIM,
      `A pending claim is flagged in ${originConfig?.boardShortName}. Confirm outcome before changing primary board.`,
      [originConfig?.officialPortalSourceId].filter(Boolean),
    );
  }

  if (portabilityResult?.nocRequired) {
    pushItem(
      'amb-noc-required',
      AMBIGUITY_TEMPLATES.INTER_STATE_NOC_REQUIRED,
      `${destinationConfig?.boardShortName} / ${originConfig?.boardShortName} configuration indicates NOC or manual reconciliation.`,
      [destinationConfig?.officialPortalSourceId].filter(Boolean),
    );
  }

  if (
    caseInput?.isInterStateMove &&
    Array.isArray(caseInput?.requestedBenefitIds) &&
    caseInput.requestedBenefitIds.includes('pension')
  ) {
    pushItem(
      'amb-pension-continuity',
      AMBIGUITY_TEMPLATES.PENSION_CONTINUITY_RISK,
      'Pension qualifying years may depend on continuous membership with the origin board.',
      [originConfig?.officialPortalSourceId, 'src-bocw-act-1996'].filter(Boolean),
    );
  }

  if (renewalResult?.status === RENEWAL_STATUSES.LAPSED_CONDONATION_CHECK) {
    pushItem(
      'amb-post-grace-lapse',
      AMBIGUITY_TEMPLATES.POST_GRACE_LAPSE,
      `Card expired ${renewalResult.daysPastExpiry} day(s) ago, past the ${originConfig?.gracePeriodDays}-day reference window.`,
      [originConfig?.officialPortalSourceId].filter(Boolean),
    );
  }

  if (
    Number.isInteger(Number(caseInput?.workedDaysLast12Months)) &&
    !renewalResult?.meetsWorkDaysThreshold
  ) {
    pushItem(
      'amb-low-work-days',
      AMBIGUITY_TEMPLATES.LOW_WORK_DAYS,
      `Entered ${caseInput.workedDaysLast12Months} day(s) vs ${originConfig?.workDaysRequired}-day threshold.`,
      [originConfig?.officialPortalSourceId, 'src-bocw-act-1996'].filter(Boolean),
    );
  }

  if (portabilityResult?.cycleMismatch) {
    pushItem(
      'amb-cycle-mismatch',
      AMBIGUITY_TEMPLATES.CYCLE_MISMATCH,
      `${originConfig?.boardShortName} uses ${originConfig?.renewalCycleMonths}-month cycle while ${destinationConfig?.boardShortName} uses ${destinationConfig?.renewalCycleMonths}-month cycle.`,
      [originConfig?.officialPortalSourceId, destinationConfig?.officialPortalSourceId].filter(Boolean),
    );
  }

  const staleSources = sourceAssessments.filter((s) => s.freshnessStatus === 'stale');
  if (staleSources.length > 0) {
    pushItem(
      'amb-stale-source',
      AMBIGUITY_TEMPLATES.STALE_SOURCE,
      `Stale reference(s): ${staleSources.map((s) => s.authority).join('; ')}.`,
      staleSources.map((s) => s.id),
    );
  }

  const conflictingSources = sourceAssessments.filter((s) => s.freshnessStatus === 'conflicting');
  if (conflictingSources.length > 0) {
    pushItem(
      'amb-source-conflict',
      AMBIGUITY_TEMPLATES.SOURCE_CONFLICT,
      `Conflicting/ambiguous reference(s): ${conflictingSources.map((s) => s.title).join('; ')}.`,
      conflictingSources.map((s) => s.id),
    );
  }

  return items;
}

export function isAmbiguityBlockingActive(item) {
  return (
    item?.severity === SEVERITY_LEVELS.BLOCKING &&
    (item.status === AMBIGUITY_STATUSES.OPEN || item.status === AMBIGUITY_STATUSES.UNDER_REVIEW)
  );
}

export function canTransitionStage({
  currentStage,
  targetStage,
  actorRole,
  openBlockingAmbiguities = 0,
} = {}) {
  const rule = ALLOWED_STAGE_TRANSITIONS[currentStage];
  if (!rule) {
    return { allowed: false, reason: `Unknown current workflow stage: ${currentStage}.` };
  }
  if (!WORKFLOW_STAGES.some((s) => s.id === targetStage)) {
    return { allowed: false, reason: `Unknown target workflow stage: ${targetStage}.` };
  }
  if (currentStage === targetStage) {
    return { allowed: false, reason: 'Case is already in this workflow stage.' };
  }
  if (!rule.next.includes(targetStage)) {
    return {
      allowed: false,
      reason: `Cannot move directly from "${currentStage}" to "${targetStage}". Follow the governed workflow sequence.`,
    };
  }
  if (!rule.allowedRoles.includes(actorRole)) {
    const roleMeta = getRoleMeta(actorRole);
    return {
      allowed: false,
      reason: `Role "${roleMeta.label}" cannot transition out of "${currentStage}". Switch to an authorized role for this stage.`,
    };
  }
  const advancingBeyondReview =
    targetStage === 'official_handoff' || targetStage === 'post_submission_followup';
  if (advancingBeyondReview && openBlockingAmbiguities > 0) {
    return {
      allowed: false,
      reason: `Blocked by ${openBlockingAmbiguities} unresolved blocking ambiguity item(s). Resolve or escalate them in the Ambiguity Queue first.`,
    };
  }
  return { allowed: true, reason: 'Transition permitted under current role and governance checks.' };
}

export function applyStageTransition({
  caseInput,
  targetStage,
  actorRole,
  rationale = '',
  ambiguities = [],
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const blockingCount = ambiguities.filter(isAmbiguityBlockingActive).length;
  const check = canTransitionStage({
    currentStage: caseInput?.currentStage,
    targetStage,
    actorRole,
    openBlockingAmbiguities: blockingCount,
  });

  if (!check.allowed) {
    return { ok: false, error: check.reason };
  }

  const targetMeta = WORKFLOW_STAGES.find((s) => s.id === targetStage);
  const cleanRationale = redactSensitiveText(rationale || '', 300).text.trim();

  const versionEntry = createVersionEntry({
    entityType: 'workflow_stage',
    entityId: 'active-case',
    actorRole,
    action: 'stage_transition',
    summary: `Moved workflow stage from ${caseInput.currentStage} to ${targetStage}.`,
    before: { stage: caseInput.currentStage },
    after: { stage: targetStage },
    rationale: cleanRationale || `Progressed to ${targetMeta?.label || targetStage}.`,
    boundary:
      targetMeta?.decisionBoundary === DECISION_BOUNDARIES.OFFICIAL_AUTHORITY_DECISION
        ? DECISION_BOUNDARIES.PREPARATION_CHECKLIST
        : targetMeta?.decisionBoundary || DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
    sourceIds: [],
    timestamp: `${asOfDate}T00:00:00.000Z`,
  });

  return {
    ok: true,
    nextCaseInput: {
      ...caseInput,
      currentStage: targetStage,
      actorRole,
    },
    versionEntry,
  };
}

export function resolveAmbiguity({
  ambiguities = [],
  ambiguityId,
  actorRole,
  nextStatus,
  resolutionRationale,
  uncertaintyOverride = '',
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const roleMeta = getRoleMeta(actorRole);
  if (!roleMeta.canResolveAmbiguity) {
    return {
      ok: false,
      error: `Role "${roleMeta.label}" cannot resolve ambiguities. Requires Trained Case Reviewer, Source Steward, or Official Authority role.`,
    };
  }

  if (!Object.values(AMBIGUITY_STATUSES).includes(nextStatus)) {
    return { ok: false, error: `Invalid ambiguity status: ${nextStatus}.` };
  }

  const target = ambiguities.find((a) => a.id === ambiguityId);
  if (!target) {
    return { ok: false, error: `Ambiguity item "${ambiguityId}" not found.` };
  }

  const cleanRationale = redactSensitiveText(resolutionRationale || '', 500).text.trim();
  if (cleanRationale.length < 10) {
    return {
      ok: false,
      error: 'Enter a non-sensitive reviewer rationale (at least 10 characters) before recording a decision note.',
    };
  }

  const updated = ambiguities.map((item) =>
    item.id === ambiguityId
      ? {
          ...item,
          status: nextStatus,
          resolutionRationale: cleanRationale.trim(),
          resolvedByRole: actorRole,
          uncertaintyOverride:
            uncertaintyOverride && Object.values(UNCERTAINTY_LEVELS).includes(uncertaintyOverride)
              ? uncertaintyOverride
              : item.uncertaintyOverride,
          updatedAt: asOfDate,
        }
      : item,
  );

  const versionEntry = createVersionEntry({
    entityType: 'ambiguity_item',
    entityId: ambiguityId,
    actorRole,
    action: 'ambiguity_updated',
    summary: `Updated ${target.code} to "${nextStatus}".`,
    before: { status: target.status },
    after: { status: nextStatus, uncertaintyOverride: uncertaintyOverride || null },
    rationale: cleanRationale.trim(),
    boundary: DECISION_BOUNDARIES.REVIEWER_TRIAGE_NOTE,
    sourceIds: target.sourceIds || [],
    timestamp: `${asOfDate}T00:00:00.000Z`,
  });

  return {
    ok: true,
    ambiguities: updated,
    versionEntry,
  };
}

export function evaluatePortabilityRenewalCase(caseInput, options = {}) {
  const asOfDate = validateDateIso(options.asOfDate).valid
    ? options.asOfDate
    : DEFAULT_AS_OF_DATE;
  const overridesByJurisdiction = options.overridesByJurisdiction || {};
  const existingAmbiguities = Array.isArray(options.existingAmbiguities)
    ? options.existingAmbiguities
    : [];

  const { record: sanitizedInput, redactedFields } = sanitizeCaseRecord(caseInput);
  const validation = validateCaseInput(sanitizedInput);

  const originResolved = resolveEffectiveJurisdictionConfig(
    sanitizedInput.originJurisdictionId,
    overridesByJurisdiction,
  );
  const destId = sanitizedInput.isInterStateMove
    ? sanitizedInput.destinationJurisdictionId || sanitizedInput.originJurisdictionId
    : sanitizedInput.originJurisdictionId;
  const destinationResolved = resolveEffectiveJurisdictionConfig(destId, overridesByJurisdiction);

  const sourceMap = new Map();
  for (const src of [
    ...getSourcesForJurisdiction(originResolved.config.id, asOfDate),
    ...getSourcesForJurisdiction(destinationResolved.config.id, asOfDate),
  ]) {
    sourceMap.set(src.id, src);
  }
  const sources = Array.from(sourceMap.values());

  const renewal = evaluateRenewalEligibility(sanitizedInput, originResolved.config, asOfDate);
  const portability = evaluatePortabilityCompatibility(
    sanitizedInput,
    originResolved.config,
    destinationResolved.config,
    renewal,
  );
  const ambiguities = detectCaseAmbiguities(
    sanitizedInput,
    originResolved.config,
    destinationResolved.config,
    renewal,
    portability,
    sources,
    existingAmbiguities,
  );

  const blockingAmbiguities = ambiguities.filter(isAmbiguityBlockingActive);
  const openAmbiguities = ambiguities.filter(
    (a) => a.status === AMBIGUITY_STATUSES.OPEN || a.status === AMBIGUITY_STATUSES.UNDER_REVIEW,
  );

  const overallUncertainty = (() => {
    if (sources.some((s) => s.freshnessStatus === 'conflicting') || portability.hasSourceConflict) {
      return UNCERTAINTY_LEVELS.CONFLICTING_RULES;
    }
    if (blockingAmbiguities.length > 0) {
      return UNCERTAINTY_LEVELS.AMBIGUOUS_SOURCE;
    }
    if (sources.some((s) => s.freshnessStatus === 'stale')) {
      return UNCERTAINTY_LEVELS.STALE_REFERENCE;
    }
    if (
      renewal.uncertainty === UNCERTAINTY_LEVELS.PENDING_VERIFICATION ||
      portability.uncertainty === UNCERTAINTY_LEVELS.PENDING_VERIFICATION
    ) {
      return UNCERTAINTY_LEVELS.PENDING_VERIFICATION;
    }
    return UNCERTAINTY_LEVELS.CONFIRMED_RULE;
  })();

  const roleMeta = getRoleMeta(sanitizedInput.actorRole);

  return {
    asOfDate,
    sanitizedInput,
    redactedFields,
    validation,
    origin: originResolved,
    destination: destinationResolved,
    sources,
    renewal,
    portability,
    ambiguities,
    blockingAmbiguityCount: blockingAmbiguities.length,
    openAmbiguityCount: openAmbiguities.length,
    overallUncertainty,
    roleMeta,
    officialDecisionNotice:
      'Informational guidance only. Official registration, renewal, condonation, portability approval, and benefit sanction decisions are made exclusively by the statutory State BOCW Welfare Board and District Labour Office.',
    decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
  };
}

export function buildSanitizedExportSummary(evaluation, { versionHistory = [] } = {}) {
  if (!evaluation) return null;
  const safeNotes = redactSensitiveText(evaluation.sanitizedInput?.notes || '', 500).text;
  return {
    generatedAsOf: evaluation.asOfDate,
    boundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
    disclaimer: evaluation.officialDecisionNotice,
    jurisdictions: {
      origin: evaluation.origin.config.boardShortName,
      destination: evaluation.destination.config.boardShortName,
      isInterStateMove: evaluation.sanitizedInput.isInterStateMove,
    },
    workflow: {
      currentStage: evaluation.sanitizedInput.currentStage,
      actorRole: evaluation.sanitizedInput.actorRole,
    },
    renewalSummary: {
      status: evaluation.renewal.status,
      label: evaluation.renewal.label,
      daysToExpiry: evaluation.renewal.daysToExpiry,
      meetsWorkDaysThreshold: evaluation.renewal.meetsWorkDaysThreshold,
      uncertainty: evaluation.renewal.uncertainty,
    },
    portabilitySummary: {
      status: evaluation.portability.status,
      label: evaluation.portability.label,
      cycleMismatch: evaluation.portability.cycleMismatch,
      nocRequired: evaluation.portability.nocRequired,
      dualRegistrationRisk: evaluation.portability.dualRegistrationRisk,
    },
    openAmbiguities: evaluation.ambiguities
      .filter((a) => a.status === AMBIGUITY_STATUSES.OPEN || a.status === AMBIGUITY_STATUSES.UNDER_REVIEW)
      .map((a) => ({
        code: a.code,
        severity: a.severity,
        status: a.status,
      })),
    officialSources: evaluation.sources.map((s) => ({
      id: s.id,
      authority: s.authority,
      url: sanitizeUrlForExport(s.url),
      lastVerifiedDate: s.lastVerifiedDate,
      freshnessStatus: s.freshnessStatus,
    })),
    sanitizedNotePreview: safeNotes,
    versionHistoryCount: Array.isArray(versionHistory) ? versionHistory.length : 0,
    privacyGuarantee: 'No credentials, file uploads, ID numbers, phone numbers, or personal names included.',
  };
}
