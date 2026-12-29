/**
 * Pure domain engine for Fire Safety Certificate Verification and Building
 * Complaint Navigator (#7324).
 */

import {
  BUILDING_HEIGHT_BANDS,
  CATALOG_REFERENCE_DATE,
  DEFAULT_MAX_STALE_DAYS,
  EMERGENCY_CONTACTS,
  EMERGENCY_SYMPTOMS,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST_ITEMS,
  HAZARD_CATEGORIES,
  JURISDICTIONS,
  OCCUPANCY_TYPES,
  OFFICIAL_SOURCES,
  PATHWAY_STAGES,
  RECORD_STATUSES,
  USER_ROLES,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  detectJudgmentalLanguage,
  detectSensitiveData,
  hasDisallowedUploadKeys,
  redactNavigatorText,
  sanitizeShareableOfficialUrl,
} from './privacy.js';
import { isValidIsoDate, validateSourceUpdateInput } from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((src) => [src.id, src]));

export function getSourceById(sourceId) {
  return SOURCE_MAP.get(sourceId) || null;
}

export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const start = Date.parse(`${fromIso}T00:00:00Z`);
  const end = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((end - start) / 86400000);
}

/**
 * Evaluates source/jurisdiction freshness transparently.
 * Preserves explicit `incomplete`, `conflicting`, and `unavailable` states.
 */
export function evaluateFreshness(
  { lastVerifiedAt = null, declaredState = 'verified' } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
  maxStaleDays = DEFAULT_MAX_STALE_DAYS,
) {
  if (declaredState === 'unavailable') {
    return { state: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, note: 'Official portal record is unavailable in this catalog.' };
  }
  if (declaredState === 'conflicting') {
    return { state: 'conflicting', badge: '[CONFLICT]', ageDays: daysBetweenIsoDates(lastVerifiedAt, referenceDate), note: 'Overlapping or conflicting authority guidance — verify directly.' };
  }
  if (declaredState === 'incomplete') {
    return { state: 'incomplete', badge: '[INCOMPLETE]', ageDays: daysBetweenIsoDates(lastVerifiedAt, referenceDate), note: 'Source linkage or rules are incomplete in this catalog.' };
  }
  if (!isValidIsoDate(lastVerifiedAt)) {
    return { state: 'unavailable', badge: '[UNAVAILABLE]', ageDays: null, note: 'Last-verified date is missing or invalid.' };
  }
  const ageDays = daysBetweenIsoDates(lastVerifiedAt, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { state: 'outdated', badge: '[OUTDATED]', ageDays, note: 'Verification date could not be confirmed against the reference date.' };
  }
  if (ageDays > maxStaleDays) {
    return {
      state: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      note: `Last repository verification was ${ageDays} days ago (exceeds ${maxStaleDays}-day window). Re-verify directly on the official portal.`,
    };
  }
  return {
    state: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    note: `Verified in repository records ${ageDays} days ago (no live crawl performed).`,
  };
}

/**
 * Emergency-first triage: prioritizes 101 / 112 above all routine workflows.
 */
export function evaluateEmergencyTriage(selectedSymptoms = []) {
  const validIds = new Set(EMERGENCY_SYMPTOMS.map((item) => item.id));
  const active = Array.isArray(selectedSymptoms)
    ? selectedSymptoms.filter((id) => validIds.has(id))
    : [];
  const isEmergency = active.length > 0;
  return {
    isEmergency,
    activeSymptomIds: active,
    priorityAction: isEmergency
      ? 'Stop using this online guide and call 101 (Fire Service) or 112 (ERSS) immediately. Move to safety if possible.'
      : 'No active emergency selected. If smoke, flames, gas leak, sparking, or trapped occupants appear, call 101 or 112 immediately.',
    contacts: EMERGENCY_CONTACTS,
  };
}

/**
 * Core jurisdiction-aware branching workflow resolver.
 */
export function resolveApplicabilityAndPathway(input = {}, referenceDate = CATALOG_REFERENCE_DATE) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === input.jurisdictionId) || JURISDICTIONS[0];
  const occupancy =
    OCCUPANCY_TYPES.find((o) => o.id === input.occupancyId) || OCCUPANCY_TYPES[0];
  const heightBand =
    BUILDING_HEIGHT_BANDS.find((h) => h.id === input.heightBandId) || BUILDING_HEIGHT_BANDS[3];
  const goal =
    WORKFLOW_GOALS.find((g) => g.id === input.goalId) || WORKFLOW_GOALS[0];
  const role =
    USER_ROLES.find((r) => r.id === input.roleId) || USER_ROLES[0];
  const recordStatus =
    RECORD_STATUSES.find((s) => s.id === input.recordStatusId) || RECORD_STATUSES[0];

  const freshness = evaluateFreshness(
    {
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
      declaredState: jurisdiction.freshnessState,
    },
    referenceDate,
  );

  const linkedSources = (jurisdiction.sourceIds || [])
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateFreshness(
        { lastVerifiedAt: src.lastVerifiedAt, declaredState: src.freshnessState },
        referenceDate,
      ),
    }));

  // Applicability level without ever declaring a building safe or unsafe
  let applicabilityLevel = 'verify_with_authority';
  let applicabilitySummary = occupancy.applicabilityNote;
  if (heightBand.id === 'unsure') {
    applicabilityLevel = 'unknown_height_confirm';
    applicabilitySummary = `Height is unknown. ${occupancy.applicabilityNote} Confirm sanctioned building height with the municipal authority or Fire Office before assuming exemption.`;
  } else if (heightBand.id === 'low_rise') {
    if (occupancy.id === 'institutional' || occupancy.id === 'assembly') {
      applicabilityLevel = 'likely_covered_even_low_rise';
      applicabilitySummary = occupancy.applicabilityNote;
    } else {
      applicabilityLevel = 'check_local_exemption';
      applicabilitySummary = occupancy.lowRiseNote;
    }
  } else if (heightBand.id === 'high_rise') {
    applicabilityLevel = 'generally_requires_certification';
    applicabilitySummary = `${occupancy.nbcGroup} at high-rise height generally requires plan-stage provisional clearance, final Fire Safety Certificate/FCC, and periodic renewals under state rules. Verify exact thresholds directly with ${jurisdiction.stateAuthority}.`;
  }

  // Validity reference tailored to occupancy class
  const validityKey =
    occupancy.id === 'residential'
      ? 'residential'
      : occupancy.id === 'mercantile_industrial'
        ? 'hazardous'
        : 'commercial';
  const validityEntry = {
    label: jurisdiction.validityReference[validityKey] || 'Unavailable — confirm directly with authority',
    source: getSourceById(jurisdiction.validityReference.sourceId),
    jurisdiction: jurisdiction.name,
    lastVerifiedAt: jurisdiction.lastVerifiedAt,
  };

  // Transparent uncertainty advisories
  const advisories = [];
  if (freshness.state === 'outdated') {
    advisories.push({
      tone: 'warning',
      code: 'OUTDATED_REFERENCE',
      message: `${jurisdiction.name} reference dates (${jurisdiction.lastVerifiedAt}) are older than ${DEFAULT_MAX_STALE_DAYS} days. Confirm current circulars, fees, and timelines directly on the official portal.`,
    });
  }
  if (freshness.state === 'incomplete') {
    advisories.push({
      tone: 'warning',
      code: 'INCOMPLETE_SOURCE',
      message: `Dedicated online Fire NOC lookup links for ${jurisdiction.name} are incomplete in this catalog. Use the District Chief Fire Officer office or listed grievance portal to verify records.`,
    });
  }
  if (freshness.state === 'conflicting') {
    advisories.push({
      tone: 'danger',
      code: 'CONFLICTING_JURISDICTION',
      message: `Overlapping jurisdiction frequently causes conflicting guidance in ${jurisdiction.name}. Request written confirmation of the lead inspecting authority before filing formal escalations.`,
    });
  }
  if (freshness.state === 'unavailable') {
    advisories.push({
      tone: 'info',
      code: 'UNAVAILABLE_LOCAL_RULE',
      message: `Rules, fees, and timelines for ${jurisdiction.name} are unavailable here. Civic Help Setu does not invent local values — locate your official state portal via India.gov.in or visit the District Fire Office.`,
    });
  }
  if (recordStatus.id === 'missing_unavailable') {
    advisories.push({
      tone: 'info',
      code: 'MISSING_ONLINE_RECORD',
      message: 'A missing or unavailable online portal result does NOT prove a building lacks a Fire NOC. Older records may exist offline at the Fire Office.',
    });
  }
  if (recordStatus.id === 'conflicting_records') {
    advisories.push({
      tone: 'danger',
      code: 'CONFLICTING_PORTAL_DATA',
      message: 'Conflicting certificate details across portals/notice boards require written reconciliation between the Fire Office and municipal building wing.',
    });
  }
  if (recordStatus.id === 'expired_lapsed') {
    advisories.push({
      tone: 'warning',
      code: 'PAST_VALIDITY_OBSERVED',
      message: 'If a displayed validity date appears past, report it as an observable discrepancy for official verification — do not declare the building unsafe or assume no renewal was filed offline.',
    });
  }
  if (recordStatus.id === 'provisional_only') {
    advisories.push({
      tone: 'warning',
      code: 'PROVISIONAL_NOT_FINAL',
      message: 'A provisional/plan-stage NOC is not a final post-completion Fire Safety Certificate (FSC/FCC) or Occupancy Certificate (OC).',
    });
  }

  // Authority routing order varies by primaryTier
  const primaryAuthorityLabel =
    jurisdiction.primaryTier === 'local_body'
      ? jurisdiction.localAuthority
      : jurisdiction.primaryTier === 'central'
        ? `${jurisdiction.localAuthority} (coordinated with ${jurisdiction.stateAuthority})`
        : jurisdiction.primaryTier === 'district'
          ? jurisdiction.districtAuthority
          : jurisdiction.stateAuthority;

  const pathwayStages = PATHWAY_STAGES.map((stage) => ({
    ...stage,
    highlighted:
      (goal.id === 'check_applicability' && stage.id === 'stage_applicability') ||
      (goal.id === 'verify_certificate' && (stage.id === 'stage_provisional' || stage.id === 'stage_final')) ||
      (goal.id === 'renewal_inspection' && stage.id === 'stage_renewal') ||
      ((goal.id === 'report_hazard' || goal.id === 'followup_escalation') &&
        stage.id === 'stage_complaint_inspection'),
  }));

  const followUpSteps = ESCALATION_LADDER.map((step) => ({
    ...step,
    source: getSourceById(step.sourceId),
    channelHint:
      step.level === 1
        ? primaryAuthorityLabel
        : step.level === 2
          ? `${jurisdiction.districtAuthority} / ${jurisdiction.localAuthority}`
          : step.level === 3
            ? jurisdiction.stateAuthority
            : 'CPGRAMS (pgportal.gov.in) / Applicable RTI portal',
  }));

  return {
    liveIntegration: false,
    safetyNotice:
      'Informational guidance only: Civic Help Setu never declares a building safe or unsafe and cannot verify live certificate status.',
    jurisdiction,
    occupancy,
    heightBand,
    goal,
    role,
    recordStatus,
    freshness,
    primaryAuthorityLabel,
    applicabilityLevel,
    applicabilitySummary,
    turnaroundInfo: {
      ...jurisdiction.turnaroundRule,
      source: getSourceById(jurisdiction.turnaroundRule.sourceId),
      jurisdiction: jurisdiction.name,
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
    },
    feeInfo: {
      ...jurisdiction.feeSchedule,
      source: getSourceById(jurisdiction.feeSchedule.sourceId),
      jurisdiction: jurisdiction.name,
      lastVerifiedAt: jurisdiction.lastVerifiedAt,
    },
    validityEntry,
    linkedSources,
    advisories,
    pathwayStages,
    followUpSteps,
  };
}

export function buildEvidenceChecklist({ goalId = 'verify_certificate', checkedIds = [] } = {}) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.goals.includes(goalId)).map(
    (item) => ({
      ...item,
      checked: checkedSet.has(item.id),
    }),
  );
  const actionable = items.filter((i) => i.group !== 'avoid');
  const completedCount = actionable.filter((i) => i.checked).length;
  return {
    items,
    totalActionable: actionable.length,
    completedCount,
    completionPercent:
      actionable.length > 0 ? Math.round((completedCount / actionable.length) * 100) : 0,
  };
}

export function validateObservationInput(rawInput = {}) {
  const errors = {};
  if (hasDisallowedUploadKeys(rawInput)) {
    errors.uploads = 'File uploads are not accepted. Keep photos and documents on your device to share directly with official authorities.';
  }

  const buildingLabel = sanitizePlainText(rawInput.buildingLabel || '', { max: 140, multiline: false });
  const hazardCategoryId = sanitizePlainText(rawInput.hazardCategoryId || '', { max: 60, multiline: false });
  const observedDate = sanitizePlainText(rawInput.observedDate || '', { max: 20, multiline: false });
  const observationText = sanitizePlainText(rawInput.observationText || '', { max: 1500, multiline: true });

  if (buildingLabel.length < 3) {
    errors.buildingLabel = 'Enter a general public building name or landmark (at least 3 characters; do not enter private flat numbers).';
  }
  if (!HAZARD_CATEGORIES.some((h) => h.id === hazardCategoryId)) {
    errors.hazardCategoryId = 'Select an observation category.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter a valid calendar date (YYYY-MM-DD) or leave blank.';
  }
  if (observationText.length < 20) {
    errors.observationText = 'Write at least 20 characters describing only observable facts (location, condition, date/time).';
  }

  const sensitiveBuilding = detectSensitiveData(buildingLabel);
  const sensitiveText = detectSensitiveData(observationText);
  const combinedFindings = [...new Set([...sensitiveBuilding.findings, ...sensitiveText.findings])];

  const judgmentalCheck = detectJudgmentalLanguage(`${buildingLabel} ${observationText}`);

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    sensitiveWarning:
      combinedFindings.length > 0
        ? `Possible personal or sensitive data detected (${combinedFindings.join(', ')}). It will be auto-redacted in drafts and exports.`
        : '',
    judgmentalWarning: judgmentalCheck.warning,
    sanitizedDraft: valid
      ? {
          status: 'LOCAL_UNSENT_OBSERVATION_MEMO',
          buildingLabel: redactNavigatorText(buildingLabel),
          hazardCategoryId,
          observedDate: observedDate || 'Not specified',
          observationText: redactNavigatorText(observationText),
          disclaimer:
            'Prepared locally in Civic Help Setu. NOT submitted to any government authority and NOT a declaration that any building is safe or unsafe.',
        }
      : null,
  };
}

export function filterSourcesAndHealth(
  sources = OFFICIAL_SOURCES,
  { tier = 'all', freshness = 'all', query = '' } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const enriched = sources.map((src) => ({
    ...src,
    evaluatedFreshness: evaluateFreshness(
      { lastVerifiedAt: src.lastVerifiedAt, declaredState: src.freshnessState },
      referenceDate,
    ),
  }));

  const health = {
    total: enriched.length,
    verified: enriched.filter((s) => s.evaluatedFreshness.state === 'verified').length,
    outdated: enriched.filter((s) => s.evaluatedFreshness.state === 'outdated').length,
    incomplete: enriched.filter((s) => s.evaluatedFreshness.state === 'incomplete').length,
    conflicting: enriched.filter((s) => s.evaluatedFreshness.state === 'conflicting').length,
    unavailable: enriched.filter((s) => s.evaluatedFreshness.state === 'unavailable').length,
  };

  const normalizedQuery = sanitizePlainText(query || '', { max: 120, multiline: false }).toLowerCase();
  const filtered = enriched.filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all' && src.evaluatedFreshness.state !== freshness) return false;
    if (normalizedQuery) {
      const hay = `${src.title} ${src.authority} ${src.geography} ${src.coverageNote || ''}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  return { filtered, health };
}

export function buildSourceUpdateDraft(payload) {
  const validation = validateSourceUpdateInput(payload);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }
  const { issueType, geography, officialUrl, summary } = validation.sanitized;
  const sensitive = detectSensitiveData(summary);
  return {
    valid: true,
    errors: {},
    sensitiveWarning: sensitive.hasSensitiveData
      ? `Sensitive info detected (${sensitive.findings.join(', ')}) and automatically redacted.`
      : '',
    draft: {
      status: 'LOCAL_UNSENT_DRAFT',
      issueType,
      geography: redactNavigatorText(geography),
      officialUrl: officialUrl ? sanitizeShareableOfficialUrl(officialUrl) : '',
      summary: redactNavigatorText(summary),
      note: 'Review before opening a repository issue or pull request against src/features/fireSafetyBuildingComplaintNavigator/catalog.js.',
    },
  };
}

export function buildExportSummary({ resolution, checklist, observationDraft = null }, format = 'txt') {
  const safeSources = resolution.linkedSources.map((s) => ({
    title: s.title,
    authority: s.authority,
    geography: s.geography,
    url: sanitizeShareableOfficialUrl(s.sourceUrl),
    lastVerifiedAt: s.lastVerifiedAt || 'Unavailable',
    freshness: s.freshness.badge,
  }));

  const payload = {
    tool: 'Civic Help Setu — Fire Safety Certificate Verification & Building Complaint Navigator',
    generatedNote: 'Independent informational summary. Not a government filing, legal determination, or live status check.',
    emergencyReminder: 'For active fire, smoke, gas leak, or trapped people, call 101 or 112 immediately.',
    jurisdiction: resolution.jurisdiction.name,
    freshnessBadge: resolution.freshness.badge,
    lastVerifiedAt: resolution.jurisdiction.lastVerifiedAt || 'Unavailable',
    occupancy: `${resolution.occupancy.label} (${resolution.occupancy.nbcGroup})`,
    heightBand: resolution.heightBand.label,
    goal: resolution.goal.label,
    observedRecordStatus: resolution.recordStatus.badge,
    primaryAuthority: resolution.primaryAuthorityLabel,
    feeScheduleStatus: resolution.feeInfo.value || resolution.feeInfo.label,
    turnaroundStatus: resolution.turnaroundInfo.value || resolution.turnaroundInfo.label,
    checkedChecklistItems: checklist.items
      .filter((i) => i.group !== 'avoid' && i.checked)
      .map((i) => i.label),
    observationMemo: observationDraft
      ? {
          buildingLabel: redactNavigatorText(observationDraft.buildingLabel),
          hazardCategoryId: observationDraft.hazardCategoryId,
          observedDate: observationDraft.observedDate,
          observationText: redactNavigatorText(observationDraft.observationText),
        }
      : null,
    officialSources: safeSources,
  };

  if (format === 'json') {
    return JSON.stringify(payload, null, 2);
  }

  const lines = [
    payload.tool,
    '='.repeat(68),
    payload.generatedNote,
    payload.emergencyReminder,
    '',
    `Jurisdiction: ${payload.jurisdiction} ${payload.freshnessBadge}`,
    `Last Verified Date: ${payload.lastVerifiedAt}`,
    `Occupancy: ${payload.occupancy}`,
    `Height Band: ${payload.heightBand}`,
    `Goal: ${payload.goal}`,
    `Observed Record Status: ${payload.observedRecordStatus}`,
    `Primary Authority: ${payload.primaryAuthority}`,
    `Turnaround Reference: ${payload.turnaroundStatus}`,
    `Fee Schedule: ${payload.feeScheduleStatus}`,
    '',
    'Checked Evidence Items:',
    ...(payload.checkedChecklistItems.length > 0
      ? payload.checkedChecklistItems.map((item) => `  - [x] ${item}`)
      : ['  - (none checked)']),
  ];

  if (payload.observationMemo) {
    lines.push(
      '',
      'Local Unsent Observation Memo (redacted):',
      `  Building/Landmark: ${payload.observationMemo.buildingLabel}`,
      `  Category: ${payload.observationMemo.hazardCategoryId}`,
      `  Observed Date: ${payload.observationMemo.observedDate}`,
      `  Details: ${payload.observationMemo.observationText}`,
    );
  }

  lines.push('', 'Linked Official Sources:');
  safeSources.forEach((s) => {
    lines.push(`  - ${s.title} (${s.authority}) ${s.freshness} | Last verified: ${s.lastVerifiedAt} | ${s.url}`);
  });

  return lines.join('\n');
}
