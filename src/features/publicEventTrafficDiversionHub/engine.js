/**
 * Pure domain engine for Public Event Permission and Temporary Traffic Diversion
 * Information Hub (#6959).
 */

import {
  CORRECTION_ISSUE_TYPES,
  DOCUMENT_CHECKLIST_TEMPLATES,
  ESCALATION_PATHS,
  GEOGRAPHY_PROFILES,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
} from './catalog.js';
import {
  cleanShareableUrl,
  detectDisallowedUploadKeys,
  redactSensitiveContent,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionReportInput,
  validateSourceRecord,
} from './schema.js';

export const DEFAULT_INTAKE = Object.freeze({
  geographyProfile: 'general-india',
  eventType: 'neighbourhood-cultural',
  crowdScale: 'small',
  roadImpact: 'none',
  roadOwner: 'municipal',
  usesAmplifiedSound: false,
  hasTempStructures: false,
  eventDate: '',
});

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates source freshness relative to `nowMs`.
 * Preserves explicit `conflicting`, `unavailable`, and `incomplete` states;
 * escalates `verified` records past `maxAgeDays` to `outdated`.
 */
export function evaluateSourceFreshness(source, nowMs = Date.now()) {
  const validation = validateSourceRecord(source);
  if (!validation.valid) {
    return {
      effectiveState: 'incomplete',
      ageDays: null,
      withholdOperationalReliance: true,
      reasons: validation.errors,
    };
  }

  const verifiedMs = Date.parse(`${source.lastVerifiedAt}T00:00:00Z`);
  const ageDays = Math.max(0, Math.floor((nowMs - verifiedMs) / MS_PER_DAY));
  const maxAgeDays = source.maxAgeDays ?? 90;

  let effectiveState = source.freshnessState;
  const reasons = [];

  if (source.freshnessState === 'conflicting') {
    reasons.push(source.conflictNote || 'Sources contain conflicting instructions.');
  } else if (source.freshnessState === 'unavailable') {
    reasons.push(source.availabilityNote || 'Official source document could not be retrieved.');
  } else if (source.freshnessState === 'incomplete') {
    reasons.push(source.availabilityNote || 'Source metadata or required fields are incomplete.');
  }

  if (verifiedMs > nowMs) {
    effectiveState = 'conflicting';
    reasons.push('Verification date appears in the future relative to current clock.');
  } else if (ageDays > maxAgeDays && effectiveState === 'verified') {
    effectiveState = 'outdated';
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review threshold).`);
  } else if (source.freshnessState === 'outdated') {
    reasons.push(`Source is marked outdated/historical (last verified ${source.lastVerifiedAt}).`);
  }

  const withholdOperationalReliance = effectiveState !== 'verified';
  return {
    effectiveState,
    ageDays,
    withholdOperationalReliance,
    reasons,
  };
}

export function enrichSources(sources = OFFICIAL_SOURCES, nowMs = Date.now()) {
  return sources.map((source) => ({
    ...source,
    cleanUrl: cleanShareableUrl(source.sourceUrl),
    freshness: evaluateSourceFreshness(source, nowMs),
  }));
}

export function filterSources(
  enrichedSources,
  { tier = 'all', geographyProfile = 'all', freshness = 'all', query = '', scenario = 'normal' } = {},
) {
  if (scenario === 'empty_state') return [];

  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';

  return enrichedSources.filter((src) => {
    if (scenario === 'conflict_focus' && src.freshness.effectiveState !== 'conflicting') {
      return false;
    }
    if (
      scenario === 'outdated_unavailable' &&
      !['outdated', 'unavailable', 'incomplete'].includes(src.freshness.effectiveState)
    ) {
      return false;
    }
    if (tier !== 'all' && src.tier !== tier) return false;
    if (
      geographyProfile !== 'all' &&
      geographyProfile !== 'general-india' &&
      src.geographyProfile !== geographyProfile &&
      src.geographyProfile !== 'general-india'
    ) {
      return false;
    }
    if (freshness !== 'all' && src.freshness.effectiveState !== freshness) return false;
    if (q) {
      const hay = `${src.title} ${src.authority} ${src.geography} ${src.ruleVersion} ${src.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function resolveJurisdictionPlan(intake = DEFAULT_INTAKE) {
  const profile =
    GEOGRAPHY_PROFILES.find((g) => g.id === intake.geographyProfile) || GEOGRAPHY_PROFILES[0];

  const activeTierIds = new Set(['local']);

  if (intake.roadImpact !== 'none' || intake.crowdScale !== 'small' || intake.usesAmplifiedSound || intake.hasTempStructures) {
    activeTierIds.add('state');
  }

  if (
    profile.governanceModel === 'district_magistrate' ||
    profile.governanceModel === 'varies' ||
    intake.crowdScale === 'large' ||
    intake.roadImpact === 'full'
  ) {
    activeTierIds.add('district');
  }

  if (
    intake.roadOwner === 'national_highway' ||
    intake.usesAmplifiedSound ||
    intake.crowdScale === 'large'
  ) {
    activeTierIds.add('central');
  }

  const applicableTiers = JURISDICTION_TIERS.map((tier) => ({
    ...tier,
    applicable: activeTierIds.has(tier.id),
    primaryFocus: buildTierFocusNote(tier.id, intake, profile),
  }));

  const warnings = summarizeIntakeWarnings(intake, profile);

  return {
    profile,
    applicableTiers,
    applicableTierIds: Array.from(activeTierIds),
    warnings,
  };
}

function buildTierFocusNote(tierId, intake, profile) {
  switch (tierId) {
    case 'central':
      if (intake.roadOwner === 'national_highway') {
        return 'National Highway stretch involved: coordinate right-of-way and barricading safety with the highway authority (MoRTH/NHAI) alongside police.';
      }
      if (intake.usesAmplifiedSound) {
        return 'Noise Pollution (Regulation and Control) Rules provide the baseline framework enforced locally by State PCBs and police.';
      }
      return 'Constitutional baseline (Article 19(1)(b)/(3)) and NDMA mass-gathering safety reference; not a direct local permit counter.';
    case 'state':
      if (intake.roadImpact === 'full') {
        return 'Competent State/City Traffic Police order is essential for full closures or multi-junction diversions.';
      }
      if (intake.roadImpact === 'partial') {
        return 'Check local police / Traffic Police for lane restriction, no-parking, and pedestrian-safety conditions.';
      }
      return profile.commissionerateNote;
    case 'district':
      if (profile.governanceModel === 'district_magistrate') {
        return 'District Magistrate & SP coordinate road-closure, public-order, and multi-agency permissions in this jurisdiction.';
      }
      if (intake.crowdScale === 'large') {
        return 'Large gatherings may trigger District Disaster Management Authority (DDMA) crowd-safety review even in Commissionerate cities.';
      }
      return 'Check whether district-level prohibitory, exam-period, or festival orders affect your chosen date.';
    case 'local':
      return 'Municipal / Panchayat body controls civic parks, grounds, temporary stalls, waste disposal, and restoration conditions—separate from police clearance.';
    default:
      return '';
  }
}

export function summarizeIntakeWarnings(intake, profile, nowMs = Date.now()) {
  const warnings = [];
  if (intake.roadOwner === 'national_highway') {
    warnings.push({
      id: 'warn-nh',
      severity: 'high',
      text: 'Events affecting a National Highway require separate highway-authority coordination in addition to local police and district orders.',
    });
  }
  if (intake.roadOwner === 'unknown') {
    warnings.push({
      id: 'warn-unknown-owner',
      severity: 'medium',
      text: 'Road/land ownership is marked unknown. Confirm whether the stretch belongs to the local body, PWD, or NH authority before filing.',
    });
  }
  if (intake.roadImpact === 'full') {
    warnings.push({
      id: 'warn-full-closure',
      severity: 'high',
      text: 'Full road closures require unobstructed ambulance and fire-vehicle access. Never circulate draft routes as approved diversions.',
    });
  }
  if (intake.usesAmplifiedSound) {
    warnings.push({
      id: 'warn-sound',
      severity: 'medium',
      text: 'Amplified sound is subject to silence-zone restrictions (hospitals, courts, schools) and local night-time cutoff orders.',
    });
  }
  if (intake.eventDate && isValidIsoDate(intake.eventDate)) {
    const todayIso = new Date(nowMs).toISOString().slice(0, 10);
    const diffDays = Math.floor((Date.parse(`${intake.eventDate}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / MS_PER_DAY);
    if (diffDays < 0) {
      warnings.push({
        id: 'warn-past-date',
        severity: 'info',
        text: 'Selected event date is in the past. Treat this workflow as historical review or preparation for a future event.',
      });
    } else if (diffDays <= 7) {
      warnings.push({
        id: 'warn-short-lead',
        severity: 'high',
        text: 'Selected event date is within 7 days. Multi-agency police, traffic, and municipal reviews may require longer lead times—confirm immediately with the official office.',
      });
    }
  }
  if (profile?.governanceModel === 'varies') {
    warnings.push({
      id: 'warn-general-geo',
      severity: 'info',
      text: 'Using General India overview. Select your city/state profile (or check local circulars) because Police Commissionerate and District Magistrate procedures differ.',
    });
  }
  return warnings;
}

export function buildDocumentChecklist(intake = DEFAULT_INTAKE) {
  return DOCUMENT_CHECKLIST_TEMPLATES.filter((item) => item.when(intake));
}

export function buildProcessStages(intake = DEFAULT_INTAKE) {
  return PROCESS_STAGES.map((stage) => {
    const notes = [];
    if (stage.id === 'stage-multi-agency' && intake.roadImpact !== 'none') {
      notes.push('Traffic-police diversion review applies because public road access is affected.');
    }
    if (stage.id === 'stage-multi-agency' && intake.hasTempStructures) {
      notes.push('Fire & electrical safety check applies for temporary stages, tents, or generators.');
    }
    if (stage.id === 'stage-order-issued' && intake.roadImpact === 'full') {
      notes.push('Verify emergency-vehicle exemptions and end-condition wording (do not guess reopening time).');
    }
    return { ...stage, tailoredNotes: notes };
  });
}

export function buildEscalationOptions(intake = DEFAULT_INTAKE) {
  return ESCALATION_PATHS.map((opt) => ({
    ...opt,
    highlighted:
      (opt.id === 'esc-emergency' && intake.roadImpact === 'full') ||
      (opt.id === 'esc-senior-officer' && intake.crowdScale === 'large'),
  }));
}

/**
 * Validates, upload-blocks, and redacts a local-only correction report draft.
 * Returns a preview string suitable for copying—never performs network submission.
 */
export function buildCorrectionReportPreview(rawInput = {}) {
  const disallowedKeys = detectDisallowedUploadKeys(rawInput);
  if (disallowedKeys.length > 0) {
    return {
      ok: false,
      errors: {
        uploads: `File or attachment fields are blocked for privacy (${disallowedKeys.join(', ')}). Submit text facts only.`,
      },
      preview: '',
      findings: [],
    };
  }

  const validation = validateCorrectionReportInput(rawInput);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      preview: '',
      findings: [],
    };
  }

  const geoClean = redactSensitiveContent(rawInput.geography);
  const summaryClean = redactSensitiveContent(rawInput.summary);
  const safeUrl = rawInput.officialUrl ? cleanShareableUrl(rawInput.officialUrl) : 'Not provided';
  const issueObj = CORRECTION_ISSUE_TYPES.find((t) => t.id === rawInput.issueType);
  const findings = Array.from(new Set([...geoClean.findings, ...summaryClean.findings]));

  const lines = [
    'Public Event & Traffic Diversion Hub — Local Correction Report Draft',
    'NOTICE: Draft generated locally in browser. Not submitted automatically.',
    `Issue Category: ${issueObj ? issueObj.label : rawInput.issueType}`,
    `Jurisdiction Tier: ${rawInput.tier}`,
    `Geography: ${geoClean.text}`,
    `Official Source URL: ${safeUrl}`,
    `Factual Summary (redacted): ${summaryClean.text}`,
    findings.length
      ? `Privacy Redactions Applied: ${findings.join(', ')}`
      : 'Privacy Redactions Applied: none triggered',
  ];

  return {
    ok: true,
    errors: {},
    preview: lines.join('\n'),
    findings,
  };
}
