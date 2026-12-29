/**
 * @file engine.js
 * @description Pure deterministic workflow engine for the Rabies Post-Exposure
 * Public Health Referral and Vaccine Availability Guide (#7329).
 *
 * Guarantees:
 * - Zero network requests, zero live vaccine-stock fabrication.
 * - Automatic 180-day staleness promotion for `verified` source records.
 * - Strict clinical boundary (never diagnoses or prescribes regimens).
 * - Non-binding follow-up date prompts only.
 * - Redacted local export and correction draft builders.
 */

import {
  CARE_PATHWAYS,
  DOCUMENT_CHECKLIST_ITEMS,
  EXPOSURE_CONTEXTS,
  FACILITY_TIERS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  REGIMEN_REFERENCES,
  TIER_OPTIONS,
} from './catalog.js';
import { detectSensitiveData, redactDraftObject, redactGuideText } from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const MS_PER_DAY = 86_400_000;

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

export function daysBetweenIsoDates(olderIso, newerIso) {
  if (!isValidIsoDate(olderIso) || !isValidIsoDate(newerIso)) return null;
  const [oy, om, od] = olderIso.split('-').map(Number);
  const [ny, nm, nd] = newerIso.split('-').map(Number);
  const olderMs = Date.UTC(oy, om - 1, od);
  const newerMs = Date.UTC(ny, nm - 1, nd);
  return Math.floor((newerMs - olderMs) / MS_PER_DAY);
}

export function evaluateSourceStatus(
  record,
  {
    referenceDate = GUIDE_META.referenceDate,
    staleThresholdDays = GUIDE_META.staleThresholdDays,
  } = {}
) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      isStale: false,
      reason: 'Source metadata is missing.',
    };
  }

  const baseState = record.freshnessState || 'unavailable';
  const ageDays = daysBetweenIsoDates(record.lastVerifiedAt, referenceDate);

  if (baseState === 'verified' && ageDays !== null && ageDays > staleThresholdDays) {
    return {
      status: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      isStale: true,
      reason: `Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day review threshold). Confirm directly on the official portal.`,
    };
  }

  if (baseState === 'outdated') {
    return {
      status: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      isStale: true,
      reason: 'Source requires periodic re-verification against the live official portal.',
    };
  }

  if (baseState === 'conflicting') {
    return {
      status: 'conflicting',
      badge: '[CONFLICT]',
      ageDays,
      isStale: false,
      reason: 'Conflicting district/state notices reported. Confirm current policy directly at the public facility.',
    };
  }

  if (baseState === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      isStale: false,
      reason: 'Local State/UT circular or district contact details are not yet populated in this static catalog.',
    };
  }

  if (baseState === 'unavailable') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      isStale: false,
      reason: 'Live status or facility stock is unavailable via this informational guide.',
    };
  }

  return {
    status: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    isStale: false,
    reason: 'Verified against official HTTPS .gov.in / .nic.in portal within review window.',
  };
}

export function resolveReferralPathway({
  jurisdictionId = 'national_central',
  tierId = 'district',
  pathwayId = 'urgent_exposure',
  exposureContextId = 'unsure_exposure',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'other_state_ut');
  const tier = TIER_OPTIONS.find((t) => t.id === tierId) || TIER_OPTIONS[2];
  const pathway = CARE_PATHWAYS.find((p) => p.id === pathwayId) || CARE_PATHWAYS[0];
  const exposure =
    EXPOSURE_CONTEXTS.find((e) => e.id === exposureContextId) || EXPOSURE_CONTEXTS[0];

  const primarySource = getSourceById(jurisdiction.primarySourceId) || getSourceById('rab-nat-ncdc-nrcp');
  const facilityDirectorySource = getSourceById(jurisdiction.facilityDirectorySourceId);
  const grievanceSource = getSourceById(jurisdiction.grievanceSourceId);
  const statusEvaluation = evaluateSourceStatus(primarySource, { referenceDate });

  const warnings = [];
  if (exposure.urgencyLevel === 'immediate_emergency') {
    warnings.push({
      severity: 'critical',
      code: 'IMMEDIATE_EMERGENCY',
      text: 'Severe exposure reference selected: go to the nearest emergency hospital immediately (call 112 where active for heavy bleeding or severe trauma) and ask about both ARV and RIG.',
    });
  } else if (exposure.urgencyLevel === 'urgent_assessment' || exposure.urgencyLevel === 'prompt_medical_care') {
    warnings.push({
      severity: 'warning',
      code: 'PROMPT_MEDICAL_ASSESSMENT',
      text: 'Possible exposure requires prompt assessment by a licensed clinician. Do not delay wound washing or Day 0 evaluation.',
    });
  }

  if (statusEvaluation.status === 'outdated') {
    warnings.push({
      severity: 'warning',
      code: 'SOURCE_OUTDATED',
      text: `${statusEvaluation.badge} ${statusEvaluation.reason}`,
    });
  }
  if (statusEvaluation.status === 'conflicting') {
    warnings.push({
      severity: 'warning',
      code: 'SOURCE_CONFLICT',
      text: `${statusEvaluation.badge} ${statusEvaluation.reason}`,
    });
  }
  if (statusEvaluation.status === 'incomplete') {
    warnings.push({
      severity: 'info',
      code: 'SOURCE_INCOMPLETE',
      text: `${statusEvaluation.badge} ${statusEvaluation.reason}`,
    });
  }

  warnings.push({
    severity: 'info',
    code: 'NO_LIVE_STOCK',
    text: `[UNAVAILABLE] ${GUIDE_META.liveStockNotice}`,
  });

  return {
    jurisdiction,
    tier,
    pathway,
    exposure,
    primarySource,
    facilityDirectorySource,
    grievanceSource,
    statusEvaluation,
    warnings,
    liveStockAvailable: false,
    clinicalDecisionAllowed: false,
    provenance: {
      authority: primarySource?.authority || jurisdiction.authority,
      sourceUrl: primarySource?.sourceUrl || 'https://ncdc.mohfw.gov.in/',
      lastVerifiedAt: primarySource?.lastVerifiedAt || jurisdiction.lastVerifiedAt,
      geography: primarySource?.geography || jurisdiction.name,
      ruleVersion: primarySource?.ruleVersion || GUIDE_META.ruleVersion,
      freshnessBadge: statusEvaluation.badge,
      freshnessStatus: statusEvaluation.status,
    },
  };
}

export function buildDocumentChecklist(pathwayId = 'urgent_exposure') {
  const validPathway = CARE_PATHWAYS.some((p) => p.id === pathwayId)
    ? pathwayId
    : 'urgent_exposure';
  return DOCUMENT_CHECKLIST_ITEMS.filter((item) => item.pathways.includes(validPathway));
}

export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate) || typeof days !== 'number' || !Number.isFinite(days)) {
    return null;
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function buildFollowUpPrompts({
  dayZeroDate = '',
  regimenId = 'clinician_decided',
} = {}) {
  const regimen =
    REGIMEN_REFERENCES.find((r) => r.id === regimenId) || REGIMEN_REFERENCES[0];

  if (!dayZeroDate) {
    return {
      valid: true,
      hasDate: false,
      regimen,
      nonBinding: true,
      prompts: [],
      message: 'Enter an optional Day 0 date to preview non-binding educational reminders, or always follow your clinician-issued ARV card.',
    };
  }

  if (!isValidIsoDate(dayZeroDate)) {
    return {
      valid: false,
      hasDate: true,
      regimen,
      nonBinding: true,
      prompts: [],
      message: 'Enter a valid ISO date (YYYY-MM-DD) for Day 0.',
    };
  }

  if (regimen.dayOffsets.length === 0) {
    return {
      valid: true,
      hasDate: true,
      regimen,
      nonBinding: true,
      prompts: [
        {
          label: 'Day 0 — Initial clinician visit',
          dayOffset: 0,
          suggestedDate: dayZeroDate,
          note: 'Confirm your exact next dose dates directly on the hospital ARV card.',
        },
      ],
      message: 'Select a reference regimen only if your doctor wrote that exact schedule on your ARV card.',
    };
  }

  return {
    valid: true,
    hasDate: true,
    regimen,
    nonBinding: true,
    prompts: regimen.dayOffsets.map((offset, idx) => ({
      label: offset === 0 ? 'Day 0 — Visit 1 (initial)' : `Day ${offset} — Visit ${idx + 1} (prompt)`,
      dayOffset: offset,
      suggestedDate: addDaysIso(dayZeroDate, offset),
      note:
        offset === 0
          ? 'Verify wound care, tetanus need, ARV route, and RIG decision directly with your doctor.'
          : 'Non-binding prompt — confirm clinic hours and stock directly, and follow your written ARV card.',
    })),
    message:
      'These dates are non-binding educational reminders only. Never skip or alter doses without speaking to a licensed clinician.',
  };
}

export function filterFacilityTiers(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return FACILITY_TIERS;
  return FACILITY_TIERS.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      f.typicalCapability.toLowerCase().includes(q) ||
      f.preVisitQuestion.toLowerCase().includes(q)
  );
}

export function filterOfficialSources({
  query = '',
  status = 'all',
  dataKind = 'all',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((record) => ({
    ...record,
    evaluation: evaluateSourceStatus(record, { referenceDate }),
  })).filter((record) => {
    if (status !== 'all' && record.evaluation.status !== status) return false;
    if (dataKind !== 'all' && record.dataKind !== dataKind) return false;
    if (!q) return true;
    return (
      record.title.toLowerCase().includes(q) ||
      record.authority.toLowerCase().includes(q) ||
      record.geography.toLowerCase().includes(q) ||
      record.summary.toLowerCase().includes(q)
    );
  });
}

export function summarizeSourceHealth(referenceDate = GUIDE_META.referenceDate) {
  const counts = {
    total: OFFICIAL_SOURCES.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    demoCount: 0,
  };
  for (const record of OFFICIAL_SOURCES) {
    const evalResult = evaluateSourceStatus(record, { referenceDate });
    if (counts[evalResult.status] !== undefined) {
      counts[evalResult.status] += 1;
    }
    if (record.dataKind === 'illustrative_demo') {
      counts.demoCount += 1;
    }
  }
  return counts;
}

export function validateDraftPrivacy(notes = '') {
  return detectSensitiveData(notes);
}

export function buildExportJson(state = {}) {
  const routing = resolveReferralPathway({
    jurisdictionId: state.jurisdictionId,
    tierId: state.tierId,
    pathwayId: state.pathwayId,
    exposureContextId: state.exposureContextId,
  });

  const { draft, redactedFields } = redactDraftObject({
    jurisdictionId: routing.jurisdiction.id,
    jurisdictionName: routing.jurisdiction.name,
    tierId: routing.tier.id,
    pathwayId: routing.pathway.id,
    exposureContextId: routing.exposure.id,
    dayZeroDate: state.dayZeroDate || '',
    regimenId: state.regimenId || 'clinician_decided',
    notes: state.notes || '',
    checkedDocIds: Array.isArray(state.checkedDocIds) ? state.checkedDocIds : [],
  });

  return JSON.stringify(
    {
      schema: 'chs_rabies_post_exposure_guide_export_v1',
      disclaimer: GUIDE_META.disclaimer,
      liveStockIntegrated: false,
      clinicalDecision: false,
      provenance: routing.provenance,
      redactedFields,
      exportedDraft: draft,
    },
    null,
    2
  );
}

export function buildExportText(state = {}) {
  const routing = resolveReferralPathway({
    jurisdictionId: state.jurisdictionId,
    tierId: state.tierId,
    pathwayId: state.pathwayId,
    exposureContextId: state.exposureContextId,
  });

  const checklist = buildDocumentChecklist(routing.pathway.id);
  const checkedSet = new Set(Array.isArray(state.checkedDocIds) ? state.checkedDocIds : []);
  const safeNotes = redactGuideText(state.notes || '');

  const lines = [
    'RABIES POST-EXPOSURE PUBLIC HEALTH REFERRAL GUIDE (LOCAL SUMMARY)',
    '----------------------------------------------------------------',
    `Notice: ${GUIDE_META.disclaimer}`,
    `Emergency: ${GUIDE_META.emergencyNotice}`,
    `Live Stock: [UNAVAILABLE] ${GUIDE_META.liveStockNotice}`,
    '',
    `Jurisdiction: ${routing.jurisdiction.name}`,
    `Authority Level: ${routing.tier.label}`,
    `Care Pathway: ${routing.pathway.label}`,
    `Exposure Context (Reference Only): ${routing.exposure.label}`,
    `Source Status: ${routing.provenance.freshnessBadge}`,
    `Official Source: ${routing.provenance.sourceUrl} (Last verified: ${routing.provenance.lastVerifiedAt})`,
    '',
    'CHECKLIST:',
    ...checklist.map((item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`),
    '',
    'REDACTED PERSONAL NOTES:',
    safeNotes || '(none)',
  ];

  return lines.join('\n');
}

export function buildCorrectionReportDraft(input = {}) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      draft: null,
    };
  }

  return {
    ok: true,
    errors: [],
    draft: {
      schema: 'chs_rabies_guide_correction_draft_v1',
      issueRef: '#7329',
      transmitted: false,
      createdAt: GUIDE_META.referenceDate,
      ...validation.sanitized,
      note: 'Local unsent draft only. Submit verified updates via GitHub issue or pull request editing src/features/rabiesPostExposureGuide/catalog.js.',
    },
  };
}
