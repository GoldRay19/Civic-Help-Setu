/**
 * @file engine.js
 * @description Pure deterministic routing, entitlement-vs-availability evaluation,
 * freshness checks, adaptive checklists, non-binding follow-up milestones,
 * redacted exports, and local correction report builders (#7331).
 */

import {
  BENEFICIARY_CATEGORIES,
  EVIDENCE_CHECKLIST,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactGuideText,
  sanitizePlainText,
} from './privacy.js';
import { isValidIsoDate, validateCorrectionReport } from './schema.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

export function diffDaysIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((ms2 - ms1) / 86_400_000);
}

export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(days)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays
) {
  if (!source) {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      isIllustrative: false,
      note: 'Source record not available in local catalog.',
    };
  }

  const ageDays = diffDaysIso(source.lastVerifiedAt, referenceDate);
  let effective = source.freshnessState;
  if (effective === 'verified' && ageDays !== null && ageDays > staleThresholdDays) {
    effective = 'outdated';
  }
  if (ageDays !== null && ageDays < 0) {
    effective = 'conflicting';
  }

  const badgeMap = {
    verified: '[VERIFIED]',
    outdated: '[OUTDATED]',
    conflicting: '[CONFLICT]',
    incomplete: '[INCOMPLETE]',
    unavailable: '[UNAVAILABLE]',
  };

  return {
    status: effective,
    badge: badgeMap[effective] || '[UNAVAILABLE]',
    ageDays,
    isIllustrative: source.dataKind === 'illustrative_demo',
    note: source.summary || '',
  };
}

export function resolveAnganwadiPathway({
  jurisdictionId = 'national_central',
  tierId = 'local_body',
  pathwayId = 'service_eligibility',
  beneficiaryId = 'child_1y_3y',
  aspirationalDistrict = 'unknown',
} = {}) {
  const warnings = [];

  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0];
  if (jurisdiction.id !== jurisdictionId) {
    warnings.push('Selected jurisdiction was not found; defaulted to All India / Central framework.');
  }

  const tier =
    TIER_OPTIONS.find((t) => t.id === tierId) ||
    TIER_OPTIONS[0];

  const pathway =
    PATHWAY_OPTIONS.find((p) => p.id === pathwayId) ||
    PATHWAY_OPTIONS[1];

  const beneficiary =
    BENEFICIARY_CATEGORIES.find((b) => b.id === beneficiaryId) ||
    BENEFICIARY_CATEGORIES[1];

  const primarySource = SOURCE_BY_ID.get(jurisdiction.primarySourceId) || OFFICIAL_SOURCES[0];
  const beneficiarySource = SOURCE_BY_ID.get(beneficiary.sourceId) || primarySource;

  const sourceEval = evaluateSourceStatus(primarySource);
  const effectiveFreshness = jurisdiction.freshnessOverride || sourceEval.status;
  const badgeMap = {
    verified: '[VERIFIED]',
    outdated: '[OUTDATED]',
    conflicting: '[CONFLICT]',
    incomplete: '[INCOMPLETE]',
    unavailable: '[UNAVAILABLE]',
  };

  if (effectiveFreshness === 'outdated') {
    warnings.push(
      '[OUTDATED] State/UT source verification exceeds 180 days. Re-confirm current circulars directly on the official portal.'
    );
  } else if (effectiveFreshness === 'conflicting') {
    warnings.push(
      '[CONFLICT] Statewide portal guidance and district-level circulars may differ. Confirm the active THR/HCM schedule directly with the block CDPO.'
    );
  } else if (effectiveFreshness === 'incomplete') {
    warnings.push(
      '[INCOMPLETE] Individual State/UT HTTPS portal details or local grievance deadlines are not verified here. Do not guess local timelines or phone numbers.'
    );
  }

  let aspirationalNote = '';
  let scopeLimited = false;
  if (beneficiary.aspirationalOnly) {
    if (aspirationalDistrict === 'no') {
      scopeLimited = true;
      aspirationalNote =
        'Under Poshan 2.0, targeted nutrition support for adolescent girls (14–18) applies specifically to Aspirational Districts and the North-Eastern Region (NER). Outside notified districts, verify directly with the State WCD / CDPO whether any separate state scheme applies.';
      warnings.push(aspirationalNote);
    } else if (aspirationalDistrict === 'yes') {
      aspirationalNote =
        'Confirm your block’s active Adolescent Girl (14–18) scheme menu, packet schedule, and eligibility with the local CDPO office.';
    } else {
      aspirationalNote =
        'Adolescent Girl (14–18) Poshan 2.0 nutrition support is limited to Aspirational Districts and NER — confirm whether your district is notified before relying on the entitlement.';
      warnings.push(aspirationalNote);
    }
  }

  const foodAllowanceNotice = pathway.triggersFoodAllowanceCheck
    ? 'NFSA Section 8 check: When entitled meals/THR are not supplied, affected beneficiaries have a statutory right to claim a Food Security Allowance as prescribed by State Government rules. Do NOT invent an allowance amount here — confirm your State NFSA Rules with the DGRO.'
    : '';

  const relatedSources = [
    primarySource,
    beneficiarySource,
    ...(jurisdiction.secondarySourceIds || []).map((id) => SOURCE_BY_ID.get(id)).filter(Boolean),
  ].filter((src, idx, arr) => arr.findIndex((other) => other.id === src.id) === idx);

  return {
    jurisdiction,
    tier,
    pathway,
    beneficiary,
    competentAuthority:
      jurisdiction.tierCoverage[tier.id] || jurisdiction.tierCoverage.local_body,
    feeNote: pathway.feeNote || 'Free of charge (₹0)',
    deadlineNote: pathway.deadlineNote,
    entitlement: {
      feedingType: beneficiary.feedingType,
      caloriesKcal: beneficiary.caloriesKcal,
      proteinGrams: beneficiary.proteinGrams,
      benchmarkDays: beneficiary.benchmarkDays,
      additionalEntitlement: beneficiary.additionalEntitlement,
      statutoryBasis: beneficiary.statutoryBasis,
      specialNote: beneficiary.specialNote,
      maternityLink: beneficiary.maternityLink,
      scopeLimited,
      aspirationalNote,
      sourceUrl: beneficiarySource.sourceUrl,
      lastVerifiedAt: beneficiarySource.lastVerifiedAt,
    },
    availability: {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      liveIntegrated: false,
      message: GUIDE_META.availabilityDisclaimer,
    },
    foodAllowanceNotice,
    warnings,
    provenance: {
      authority: primarySource.authority,
      sourceTitle: primarySource.title,
      sourceUrl: primarySource.sourceUrl,
      lastVerifiedAt: primarySource.lastVerifiedAt,
      geography: primarySource.geography,
      ruleVersion: primarySource.ruleVersion,
      freshnessStatus: effectiveFreshness,
      freshnessBadge: badgeMap[effectiveFreshness] || '[UNAVAILABLE]',
    },
    relatedSources,
  };
}

export function buildEvidenceChecklist(pathwayId = 'service_eligibility') {
  return EVIDENCE_CHECKLIST.filter((item) => item.pathways.includes(pathwayId));
}

export function estimateFollowUpMilestones(eventDateIso = '', pathwayId = 'missed_services') {
  if (!eventDateIso || !String(eventDateIso).trim()) {
    return { status: 'empty', message: 'Enter an optional date to generate non-binding follow-up prompts.', milestones: [] };
  }
  const trimmed = String(eventDateIso).trim();
  if (!isValidIsoDate(trimmed)) {
    return {
      status: 'invalid',
      message: 'Please enter a valid calendar date in YYYY-MM-DD format.',
      milestones: [],
    };
  }

  const isTechnical = pathwayId === 'record_correction';
  const prompts = isTechnical
    ? [
        {
          offsetDays: 2,
          label: 'Check with AWW / Supervisor whether record update synced on Poshan Tracker',
        },
        {
          offsetDays: 7,
          label: 'If unresolved, log a technical helpdesk ticket on support.poshantracker.in (or ask CDPO)',
        },
        {
          offsetDays: 14,
          label: 'Follow up with CDPO office using your offline reference note if sync/transfer stays pending',
        },
      ]
    : [
        {
          offsetDays: 3,
          label: 'Confirm factual note with AWW / Mukhya Sevika (Sector Supervisor)',
        },
        {
          offsetDays: 7,
          label: 'If service remains interrupted, submit written representation to block CDPO (retain dated acknowledgement offline)',
        },
        {
          offsetDays: 15,
          label: 'Review escalation to DPO / statutory NFSA Section 15 DGRO under your State NFSA Rules (non-binding prompt)',
        },
      ];

  return {
    status: 'ok',
    disclaimer:
      'Non-binding preparation prompts only — NOT statutory deadlines. Always follow timelines notified under your State/UT NFSA Grievance Redressal Rules.',
    baseDate: trimmed,
    milestones: prompts.map((p) => ({
      ...p,
      suggestedDate: addDaysIso(trimmed, p.offsetDays),
    })),
  };
}

export function filterOfficialSources({
  query = '',
  status = 'all',
  tier = 'all',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const q = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();

  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluation: evaluateSourceStatus(source, referenceDate),
  })).filter((src) => {
    if (status !== 'all' && src.evaluation.status !== status) return false;
    if (tier !== 'all' && src.tier !== tier) return false;
    if (!q) return true;
    return (
      src.title.toLowerCase().includes(q) ||
      src.authority.toLowerCase().includes(q) ||
      src.geography.toLowerCase().includes(q) ||
      src.ruleVersion.toLowerCase().includes(q) ||
      src.summary.toLowerCase().includes(q)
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
    illustrativeDemo: 0,
  };

  for (const src of OFFICIAL_SOURCES) {
    const ev = evaluateSourceStatus(src, referenceDate);
    if (ev.status in counts) {
      counts[ev.status] += 1;
    }
    if (ev.isIllustrative) {
      counts.illustrativeDemo += 1;
    }
  }
  return counts;
}

export function validateDraftPrivacy(fields = {}) {
  const flaggedFields = [];
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === 'string' && value.trim()) {
      const check = detectSensitiveData(value);
      if (check.hasSensitive) {
        flaggedFields.push({ field: key, categories: check.categories });
      }
    }
  }
  return {
    safe: flaggedFields.length === 0,
    flaggedFields,
  };
}

export function buildExportText({
  routing,
  checklist = [],
  checkedDocIds = [],
  milestones = [],
  notes = '',
  authorityNote = '',
} = {}) {
  const checkedSet = new Set(checkedDocIds);
  const { draft } = redactDraftObject({ notes, authorityNote });

  const lines = [
    'Civic Help Setu — Anganwadi Service Access & Nutrition Entitlement Guide (#7331)',
    'DISCLAIMER: Independent informational guide only. NOT a government portal, live stock feed, or legal/medical determination.',
    `Reference Date: ${GUIDE_META.referenceDate}`,
    '',
    `Jurisdiction: ${routing?.jurisdiction?.name || 'All India / Central'}`,
    `Authority Tier: ${routing?.tier?.labelEn || 'Local / Centre & Sector'}`,
    `Competent Authority: ${routing?.competentAuthority || 'Verify locally'}`,
    `Pathway: ${routing?.pathway?.labelEn || 'Service Eligibility'}`,
    `Fee: ${routing?.feeNote || 'Free of charge (₹0)'}`,
    `Source Status: ${routing?.provenance?.freshnessBadge || '[UNAVAILABLE]'} (${routing?.provenance?.sourceUrl || ''})`,
    `Last Verified: ${routing?.provenance?.lastVerifiedAt || 'Unknown'}`,
    '',
    'ENTITLEMENT VS. AVAILABILITY:',
    `- Beneficiary Category: ${routing?.beneficiary?.labelEn || ''}`,
    `- Statutory Feeding Type: ${routing?.entitlement?.feedingType || ''}`,
    `- Calories: ${routing?.entitlement?.caloriesKcal || ''}`,
    `- Protein: ${routing?.entitlement?.proteinGrams || ''}`,
    `- Live Local Availability: NOT VERIFIED LIVE — confirm directly at the centre.`,
    '',
    'EVIDENCE CHECKLIST (PRIVACY-SAFE):',
    ...checklist.map((item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`),
  ];

  if (milestones.length > 0) {
    lines.push('', 'NON-BINDING FOLLOW-UP PROMPTS:');
    for (const m of milestones) {
      lines.push(`- ${m.suggestedDate}: ${m.label}`);
    }
  }

  if (draft.authorityNote) {
    lines.push('', `Local Office Note (redacted): ${draft.authorityNote}`);
  }
  if (draft.notes) {
    lines.push('', `Preparation Notes (redacted): ${draft.notes}`);
  }

  lines.push(
    '',
    'Privacy reminder: Never attach child names, DOBs, Aadhaar, RCH/MCTS IDs, medical measurements, OTPs, or photos.'
  );

  return redactGuideText(lines.join('\n'));
}

export function buildExportJson({
  routing,
  checkedDocIds = [],
  milestones = [],
  notes = '',
  authorityNote = '',
} = {}) {
  const { draft, redactedFields } = redactDraftObject({ notes, authorityNote });
  const payload = {
    guideId: GUIDE_META.id,
    issueNumber: GUIDE_META.issueNumber,
    schemaVersion: GUIDE_META.schemaVersion,
    referenceDate: GUIDE_META.referenceDate,
    independentGuideNotice:
      'Informational aid only — NOT affiliated with government, no live availability feed, no child/family PII.',
    routing: {
      jurisdictionId: routing?.jurisdiction?.id || 'national_central',
      tierId: routing?.tier?.id || 'local_body',
      pathwayId: routing?.pathway?.id || 'service_eligibility',
      beneficiaryId: routing?.beneficiary?.id || 'child_1y_3y',
      competentAuthority: routing?.competentAuthority || '',
      feeNote: routing?.feeNote || 'Free of charge (₹0)',
      freshnessBadge: routing?.provenance?.freshnessBadge || '[UNAVAILABLE]',
      sourceUrl: routing?.provenance?.sourceUrl || '',
      lastVerifiedAt: routing?.provenance?.lastVerifiedAt || '',
    },
    entitlement: routing?.entitlement || null,
    availability: routing?.availability || null,
    checkedDocIds: checkedDocIds.filter((id) => typeof id === 'string'),
    nonBindingMilestones: milestones,
    redactedLocalNotes: {
      authorityNote: draft.authorityNote || '',
      notes: draft.notes || '',
      redactedFields,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function buildCorrectionReportDraft(input = {}) {
  const result = validateCorrectionReport(input);
  if (!result.valid) {
    return {
      ok: false,
      errors: result.errors,
      draft: null,
    };
  }

  return {
    ok: true,
    errors: [],
    draft: {
      reportType: 'local_unsent_source_correction',
      guideId: GUIDE_META.id,
      issueNumber: GUIDE_META.issueNumber,
      createdAt: GUIDE_META.referenceDate,
      sent: false,
      issueType: result.cleaned.issueType,
      geography: result.cleaned.geography,
      referenceUrl: result.cleaned.sourceUrl || null,
      summary: redactGuideText(result.cleaned.summary),
      submissionNote:
        'Local unsent draft only. Submit verified updates via GitHub issue or pull request against src/features/anganwadiServiceNutritionGuide/catalog.js.',
    },
  };
}
