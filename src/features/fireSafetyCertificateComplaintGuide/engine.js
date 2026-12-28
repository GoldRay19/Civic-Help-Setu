/**
 * Pure domain logic for Fire Safety Certificate Verification and Building
 * Inspection Complaint Guide (#6960).
 */

import {
  BUILDING_CATEGORIES,
  CATALOG_REFERENCE_DATE,
  CATALOG_RULE_VERSION,
  DEFAULT_MAX_STALE_DAYS,
  DOCUMENT_PREP_ITEMS,
  ESCALATION_LADDER,
  JURISDICTIONS,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  PORTAL_RECORD_STATES,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  cleanShareableUrl,
  detectSensitiveData,
  redactFireGuideText,
  stripUploadsAndRedactDraft,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReportInput } from './schema.js';

export const STATUS_BADGES = Object.freeze({
  verified: { code: '[VERIFIED]', label: 'Verified reference', cssClass: 'fsc-badge--verified' },
  outdated: { code: '[OUTDATED]', label: 'Outdated — re-verify (>180 days)', cssClass: 'fsc-badge--outdated' },
  conflicting: { code: '[CONFLICT]', label: 'Conflicting guidance', cssClass: 'fsc-badge--conflicting' },
  incomplete: { code: '[INCOMPLETE]', label: 'Incomplete catalog entry', cssClass: 'fsc-badge--incomplete' },
  unavailable: { code: '[UNAVAILABLE]', label: 'Unavailable online', cssClass: 'fsc-badge--unavailable' },
});

function daysBetweenIso(fromIso, toIso) {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.floor((to - from) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates source freshness against a reference ISO date.
 * Automatically flags records older than `maxStaleDays` (default 180) as `outdated`.
 */
export function evaluateSourceFreshness(
  record = {},
  referenceDate = CATALOG_REFERENCE_DATE,
  maxStaleDays = DEFAULT_MAX_STALE_DAYS,
) {
  const explicitState = record.freshnessState || 'verified';
  const safeRef = isValidIsoDate(referenceDate) ? referenceDate : CATALOG_REFERENCE_DATE;

  if (!record.lastVerifiedAt || !isValidIsoDate(record.lastVerifiedAt)) {
    return {
      state: explicitState === 'conflicting' || explicitState === 'incomplete' ? explicitState : 'unavailable',
      ageDays: null,
      isStale: true,
      badge: STATUS_BADGES[explicitState === 'conflicting' || explicitState === 'incomplete' ? explicitState : 'unavailable'],
      reason: 'Last-verified date is missing or invalid; treat this record as unverified and check the official authority directly.',
    };
  }

  const ageDays = Math.max(0, daysBetweenIso(record.lastVerifiedAt, safeRef));
  const exceedsLimit = ageDays > maxStaleDays;

  if (explicitState === 'conflicting' || explicitState === 'incomplete' || explicitState === 'unavailable') {
    return {
      state: explicitState,
      ageDays,
      isStale: exceedsLimit,
      badge: STATUS_BADGES[explicitState],
      reason: exceedsLimit
        ? `Flagged as ${explicitState} and last reviewed ${ageDays} days ago (exceeds ${maxStaleDays}-day limit).`
        : `Flagged as ${explicitState}; verify directly with the competent authority.`,
    };
  }

  if (exceedsLimit || explicitState === 'outdated') {
    return {
      state: 'outdated',
      ageDays,
      isStale: true,
      badge: STATUS_BADGES.outdated,
      reason: `Last verified ${ageDays} days ago (exceeds the ${maxStaleDays}-day freshness threshold). Confirm live rules on the official portal.`,
    };
  }

  return {
    state: 'verified',
    ageDays,
    isStale: false,
    badge: STATUS_BADGES.verified,
    reason: `Last verified ${ageDays} days ago (within ${maxStaleDays}-day review window).`,
  };
}

/**
 * Resolves the four-tier authority routing, point-of-use provenance, uncertainty
 * advisories, and tailored status explanation for the user's decision-point inputs.
 */
export function resolveAuthorityPathway(
  {
    jurisdictionId = 'delhi_nct',
    goalId = 'verify_certificate',
    buildingCategoryId = 'residential_high_rise',
    recordStateId = 'unknown',
  } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'unlisted_state_district');
  const goal = WORKFLOW_GOALS.find((g) => g.id === goalId) || WORKFLOW_GOALS[0];
  const buildingCategory =
    BUILDING_CATEGORIES.find((c) => c.id === buildingCategoryId) || BUILDING_CATEGORIES[0];
  const recordState =
    PORTAL_RECORD_STATES.find((r) => r.id === recordStateId) || PORTAL_RECORD_STATES[4];
  const tierMeta =
    JURISDICTION_TIERS.find((t) => t.id === jurisdiction.primaryTier) || JURISDICTION_TIERS[1];

  const freshness = evaluateSourceFreshness(
    {
      freshnessState: jurisdiction.freshnessState || 'verified',
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
    },
    referenceDate,
  );

  const advisories = [];
  if (freshness.state !== 'verified') {
    advisories.push({
      severity: freshness.state === 'conflicting' ? 'warning' : 'caution',
      badge: freshness.badge.code,
      text: jurisdiction.freshnessNote || freshness.reason,
    });
  }
  if (buildingCategory.id === 'mixed_use') {
    advisories.push({
      severity: 'info',
      badge: '[MIXED-USE]',
      text: 'Mixed-use buildings frequently have separate commercial and residential clearances. Strictest applicable occupancy norms typically apply unless compartmentalised — confirm with the Fire Prevention Officer.',
    });
  }
  if (recordState.id === 'not_found_online') {
    advisories.push({
      severity: 'caution',
      badge: '[NOT FOUND]',
      text: 'A missing online listing does NOT prove the building lacks a valid Fire Safety Certificate or is unsafe. Offline registers, spelling variations, or delayed uploads are common.',
    });
  }
  if (recordState.id === 'conflicting_records') {
    advisories.push({
      severity: 'warning',
      badge: '[CONFLICT]',
      text: 'Conflicting municipal and fire-portal entries must be reconciled in writing by the competent Chief/District Fire Officer. Do not rely solely on whichever entry appears newer.',
    });
  }
  if (recordState.id === 'listed_expired_or_pending') {
    advisories.push({
      severity: 'caution',
      badge: '[RENEWAL]',
      text: 'An expired or pending renewal entry does NOT automatically mean a certificate was cancelled or that an emergency exists. Verify current inspection status officially.',
    });
  }

  let primaryAuthorityName = jurisdiction.stateAuthority;
  let primaryUrl = jurisdiction.portalUrl;
  if (jurisdiction.primaryTier === 'local_body' || jurisdiction.primaryTier === 'central') {
    primaryAuthorityName = jurisdiction.localBodyAuthority;
  } else if (jurisdiction.primaryTier === 'district') {
    primaryAuthorityName = jurisdiction.districtAuthority;
  }
  if (goal.id === 'followup_stalled_complaint') {
    primaryUrl = jurisdiction.grievanceUrl || jurisdiction.portalUrl;
  }

  const matchedStatus =
    recordState.id === 'listed_active'
      ? STATUS_EXPLANATIONS.find((s) => s.id === 'final_active')
      : recordState.id === 'listed_expired_or_pending'
        ? STATUS_EXPLANATIONS.find((s) => s.id === 'renewal_pending')
        : recordState.id === 'not_found_online'
          ? STATUS_EXPLANATIONS.find((s) => s.id === 'not_found_online')
          : recordState.id === 'conflicting_records'
            ? STATUS_EXPLANATIONS.find((s) => s.id === 'conflicting_records')
            : STATUS_EXPLANATIONS.find((s) => s.id === 'provisional_only');

  return {
    jurisdiction,
    tierMeta,
    goal,
    buildingCategory,
    recordState,
    primaryAuthorityName,
    recommendedAction:
      goal.id === 'verify_certificate'
        ? `Check ${jurisdiction.certificateLabel} via ${primaryAuthorityName}.`
        : goal.id === 'file_inspection_complaint'
          ? `Submit a factual inspection complaint through ${jurisdiction.complaintChannelLabel}.`
          : `Escalate stalled complaints via ${jurisdiction.grievanceEscalationLabel}.`,
    provenance: {
      authority: primaryAuthorityName,
      sourceUrl: cleanShareableUrl(primaryUrl),
      lastVerifiedAt: jurisdiction.lastVerifiedAt || 'Not recorded',
      geography: jurisdiction.name,
      ruleVersion: jurisdiction.ruleVersion || CATALOG_RULE_VERSION,
      freshness,
    },
    fourTierBreakdown: [
      {
        tier: 'local_body',
        label: 'Local Body / Special Area',
        authority: jurisdiction.localBodyAuthority,
        url: cleanShareableUrl(jurisdiction.localPortalUrl),
      },
      {
        tier: 'district',
        label: 'District Fire Office',
        authority: jurisdiction.districtAuthority,
        url: cleanShareableUrl(jurisdiction.portalUrl),
      },
      {
        tier: 'state',
        label: 'State / UT Fire Directorate',
        authority: jurisdiction.stateAuthority,
        url: cleanShareableUrl(jurisdiction.portalUrl),
      },
      {
        tier: 'central',
        label: 'Central Escalation / Statutory Law',
        authority: 'CPGRAMS (DARPG), RTI Online (DoPT) & India Code',
        url: cleanShareableUrl(jurisdiction.grievanceUrl || 'https://pgportal.gov.in/'),
      },
    ],
    advisories,
    matchedStatus,
  };
}

/**
 * Tailors document preparation checklist items to goal, tier, and jurisdiction.
 */
export function buildDocumentChecklist({
  goalId = 'verify_certificate',
  jurisdictionId = 'delhi_nct',
} = {}) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'unlisted_state_district');

  return DOCUMENT_PREP_ITEMS.filter((item) => {
    const matchesGoal = item.goals.includes(goalId);
    const matchesTier = item.tiers.includes(jurisdiction.primaryTier);
    const matchesJurisdiction =
      !item.jurisdictions || item.jurisdictions.includes(jurisdiction.id);
    return matchesGoal && matchesTier && matchesJurisdiction;
  });
}

/**
 * Returns process stages annotated with the active jurisdiction's provenance context.
 */
export function resolveProcessStages(jurisdictionId = 'delhi_nct') {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'unlisted_state_district');
  return PROCESS_STAGES.map((stage) => ({
    ...stage,
    jurisdictionContext:
      stage.id === 'stage_1_identify'
        ? `Primary tier for ${jurisdiction.name}: ${jurisdiction.primaryTier.replace('_', ' ')}.`
        : stage.id === 'stage_2_check_record'
          ? `Document name: ${jurisdiction.certificateLabel}.`
          : stage.id === 'stage_4_submit_official'
            ? `Channel: ${jurisdiction.complaintChannelLabel}.`
            : stage.id === 'stage_5_track_escalate'
              ? `Escalation path: ${jurisdiction.grievanceEscalationLabel}.`
              : jurisdiction.separationNote,
  }));
}

/**
 * Returns escalation steps tailored to the selected jurisdiction.
 */
export function buildEscalationLadder(jurisdictionId = 'delhi_nct') {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'unlisted_state_district');

  return ESCALATION_LADDER.map((step) => {
    let authorityHint = jurisdiction.stateAuthority;
    let portalUrl = jurisdiction.portalUrl;
    if (step.tier === 'local_body') {
      authorityHint = jurisdiction.localBodyAuthority;
      portalUrl = jurisdiction.localPortalUrl || jurisdiction.portalUrl;
    } else if (step.tier === 'district') {
      authorityHint = jurisdiction.districtAuthority;
      portalUrl = jurisdiction.portalUrl;
    } else if (step.tier === 'central') {
      authorityHint = 'CPGRAMS (DARPG) / Central RTI Online (DoPT)';
      portalUrl = 'https://pgportal.gov.in/';
    }
    return {
      ...step,
      authorityHint,
      portalUrl: cleanShareableUrl(portalUrl),
    };
  });
}

/**
 * Filters the official source catalog by tier, freshness state, data kind, and search query.
 */
export function filterSources(
  {
    tier = 'all',
    freshness = 'all',
    dataKind = 'all',
    query = '',
  } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluatedFreshness: evaluateSourceFreshness(source, referenceDate),
  })).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (freshness !== 'all' && item.evaluatedFreshness.state !== freshness) return false;
    if (dataKind !== 'all' && item.dataKind !== dataKind) return false;
    if (q) {
      const haystack = `${item.title} ${item.authority} ${item.geography} ${item.summary} ${item.ruleVersion}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Summarizes source health across the catalog.
 */
export function summarizeSourceHealth(referenceDate = CATALOG_REFERENCE_DATE) {
  const counts = {
    total: OFFICIAL_SOURCES.length,
    officialReference: 0,
    illustrativeDemo: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
  };

  for (const source of OFFICIAL_SOURCES) {
    if (source.dataKind === 'illustrative_demo') counts.illustrativeDemo += 1;
    else counts.officialReference += 1;
    const status = evaluateSourceFreshness(source, referenceDate).state;
    counts[status] = (counts[status] || 0) + 1;
  }

  return counts;
}

/**
 * Validates optional user observation notes for PII/sensitive data.
 */
export function validateObservationNotes(notes = '') {
  const text = typeof notes === 'string' ? notes : '';
  const detection = detectSensitiveData(text);
  const redacted = redactFireGuideText(text, { max: 2000 });
  return {
    hasSensitive: detection.hasSensitive,
    findings: detection.findings,
    redactedText: redacted,
  };
}

/**
 * Builds a redacted, non-personal `.txt` or `.json` summary export.
 */
export function buildRedactedSummaryExport(state = {}, format = 'txt') {
  const safeState = stripUploadsAndRedactDraft(state);
  const pathway = resolveAuthorityPathway({
    jurisdictionId: safeState.jurisdictionId,
    goalId: safeState.goalId,
    buildingCategoryId: safeState.buildingCategoryId,
    recordStateId: safeState.recordStateId,
  });
  const checklist = buildDocumentChecklist({
    goalId: safeState.goalId,
    jurisdictionId: safeState.jurisdictionId,
  });
  const checkedSet = new Set(Array.isArray(safeState.checkedIds) ? safeState.checkedIds : []);

  const payload = {
    tool: 'Civic Help Setu — Fire Safety Certificate Verification & Building Inspection Complaint Guide (#6960)',
    disclaimer:
      'Information and navigation aid only. NOT a government filing, certificate, legal determination, or emergency dispatch.',
    emergencyReminder: 'Dial 101 (Fire) or 112 (Emergency) for active danger.',
    ruleVersion: pathway.provenance.ruleVersion,
    lastVerifiedAt: pathway.provenance.lastVerifiedAt,
    freshnessStatus: pathway.provenance.freshness.badge.code,
    geography: pathway.jurisdiction.name,
    primaryTier: pathway.tierMeta.label,
    competentAuthority: pathway.primaryAuthorityName,
    officialPortalUrl: pathway.provenance.sourceUrl,
    goal: pathway.goal.label,
    buildingCategory: pathway.buildingCategory.label,
    portalRecordState: pathway.recordState.label,
    checklistProgress: checklist.map((item) => ({
      id: item.id,
      label: item.label,
      completed: checkedSet.has(item.id),
    })),
    redactedNotes: safeState.notes || '',
  };

  if (format === 'json') {
    return JSON.stringify(payload, null, 2);
  }

  const lines = [
    payload.tool,
    '='.repeat(72),
    `Disclaimer: ${payload.disclaimer}`,
    `Emergency: ${payload.emergencyReminder}`,
    '',
    `Geography: ${payload.geography}`,
    `Primary Tier: ${payload.primaryTier}`,
    `Competent Authority: ${payload.competentAuthority}`,
    `Official Portal: ${payload.officialPortalUrl || 'Unavailable — verify locally'}`,
    `Last Verified: ${payload.lastVerifiedAt} ${payload.freshnessStatus}`,
    `Rule Version: ${payload.ruleVersion}`,
    '',
    `Goal: ${payload.goal}`,
    `Building Category: ${payload.buildingCategory}`,
    `Portal Record State: ${payload.portalRecordState}`,
    '',
    'Preparation Checklist:',
    ...payload.checklistProgress.map((c) => `  [${c.completed ? 'x' : ' '}] ${c.label}`),
    '',
    'Redacted Observation Notes (no personal identifiers):',
    payload.redactedNotes || '(none)',
  ];
  return lines.join('\n');
}

/**
 * Builds a local, unsent correction report draft after strict validation and redaction.
 */
export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReportInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      sensitiveFindings: [],
      draft: null,
    };
  }

  const rawCombined = `${input.geography || ''}\n${input.summary || ''}`;
  const detection = detectSensitiveData(rawCombined);

  return {
    ok: true,
    errors: {},
    sensitiveFindings: detection.findings,
    draft: {
      schemaVersion: '1.0',
      issueReference: '#6960',
      status: 'LOCAL_UNSENT_DRAFT',
      createdAt: CATALOG_REFERENCE_DATE,
      issueType: input.issueType.trim(),
      geography: redactFireGuideText(input.geography, { max: 160 }),
      officialUrl: input.officialUrl ? cleanShareableUrl(input.officialUrl) : null,
      summary: redactFireGuideText(input.summary, { max: 1500 }),
      redactionApplied: detection.hasSensitive,
      privacyNote: 'Review this local JSON draft before submitting as a GitHub issue or PR. No data has been sent.',
    },
  };
}
