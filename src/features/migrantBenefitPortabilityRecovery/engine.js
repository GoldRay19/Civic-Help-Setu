/**
 * @file engine.js
 * @description Pure, deterministic workflow engine for Migrant Worker
 * Inter-State Benefit Portability and Document Recovery (#6943).
 *
 * Performs:
 * - Automatic 180-day source staleness detection ([OUTDATED])
 * - Origin vs. Destination jurisdiction authority routing across all 4 tiers
 * - Benefit portability vs. re-registration matrix
 * - Document recovery pathways tailored to issue type
 * - Tailored preparation checklist, process stages, and status explanation
 * - Safe escalation ladder + emergency/fraud/withholding guardrails
 * - Validated unsent local JSON correction report builder (never echoes secrets)
 * - Redacted local .txt / .json export builder
 */

import {
  GUIDE_META,
  AUTHORITY_TIERS,
  STATE_PROFILES,
  BENEFIT_PROGRAMS,
  RECOVERY_DOCUMENTS,
  DOCUMENT_CHECKLIST_ITEMS,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  ESCALATION_LADDER,
  SAFETY_GUARDRAILS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { CORRECTION_ISSUE_TYPES, isOfficialHttpsUrl, isValidIsoDate } from './schema.js';
import { detectSensitiveData, redactSensitiveText, sanitizeExportUrl } from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Evaluates a source record's effective freshness state relative to referenceDate.
 * Any `verified` source older than GUIDE_META.staleAfterDays (180 days) is
 * automatically promoted to `outdated` ([OUTDATED]).
 */
export function evaluateSourceStatus(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source) {
    return {
      effectiveState: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      isStale: true,
      warning: 'No official source record is attached.',
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  const isStale = ageDays !== null && ageDays > GUIDE_META.staleAfterDays;
  let effectiveState = source.freshnessState || 'unavailable';
  if (effectiveState === 'verified' && isStale) {
    effectiveState = 'outdated';
  }

  const badgeMap = {
    verified: '[VERIFIED]',
    conflicting: '[CONFLICT]',
    incomplete: '[INCOMPLETE]',
    unavailable: '[UNAVAILABLE]',
    outdated: '[OUTDATED]',
  };

  let warning = '';
  if (effectiveState === 'outdated') {
    warning = `Snapshot last verified ${ageDays ?? '?'} days ago (older than ${GUIDE_META.staleAfterDays}-day threshold). Verify live official portal before acting.`;
  } else if (effectiveState === 'conflicting') {
    warning = source.note || 'Conflicting published rules exist across official portals; confirm directly with the competent authority.';
  } else if (effectiveState === 'incomplete') {
    warning = source.note || 'Operational details are incomplete; verify schedules and fees with the issuing office.';
  } else if (effectiveState === 'unavailable') {
    warning = source.note || 'Local state-specific rules are unavailable in this guide; use official central directories.';
  }

  return {
    effectiveState,
    badge: badgeMap[effectiveState] || '[UNAVAILABLE]',
    ageDays,
    isStale: effectiveState === 'outdated',
    warning,
  };
}

export function getSourceById(sourceId, referenceDate = GUIDE_META.referenceDate) {
  const source = OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
  if (!source) return null;
  return {
    ...source,
    status: evaluateSourceStatus(source, referenceDate),
  };
}

export function getEvaluatedSources(referenceDate = GUIDE_META.referenceDate) {
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    status: evaluateSourceStatus(source, referenceDate),
  }));
}

export function getStateProfile(stateId) {
  return (
    STATE_PROFILES.find((s) => s.id === stateId) ||
    STATE_PROFILES.find((s) => s.id === 'other_unmapped')
  );
}

/**
 * Resolves the complete jurisdiction-aware plan from user decision inputs.
 */
export function resolveGuidancePlan(input = {}, referenceDate = GUIDE_META.referenceDate) {
  const originState = getStateProfile(input.originStateId || 'bihar');
  const destinationState = getStateProfile(input.destinationStateId || 'maharashtra');
  const sameState = originState.id === destinationState.id && originState.id !== 'other_unmapped';
  const tierId = input.tierId || 'state';
  const areaType = input.areaType === 'rural' ? 'rural' : 'urban';
  const workflowGoalId = input.workflowGoalId || 'both';
  const selectedBenefitIds = Array.isArray(input.selectedBenefitIds) && input.selectedBenefitIds.length > 0
    ? input.selectedBenefitIds
    : ['onorc_ration', 'eshram'];
  const selectedRecoveryDocIds = Array.isArray(input.selectedRecoveryDocIds) && input.selectedRecoveryDocIds.length > 0
    ? input.selectedRecoveryDocIds
    : ['aadhaar'];
  const docIssueType = input.docIssueType || 'lost';

  const originSource = getSourceById(originState.sourceId, referenceDate);
  const destinationSource = getSourceById(destinationState.sourceId, referenceDate);

  const benefitPlans = BENEFIT_PROGRAMS.filter((b) => selectedBenefitIds.includes(b.id)).map((benefit) => {
    const source = getSourceById(benefit.sourceId, referenceDate);
    let routeSummary = benefit.summary;
    if (benefit.portabilityType === 'requires_reregistration' && !sameState) {
      routeSummary = `Moving from ${originState.name} to ${destinationState.name}: ${benefit.summary}`;
    } else if (benefit.portabilityType === 'origin_only' && !sameState) {
      routeSummary = `Administered in ${originState.name} (origin state) even while working in ${destinationState.name}. ${benefit.summary}`;
    } else if (benefit.portabilityType === 'portable_direct' && !sameState) {
      routeSummary = `Inter-state (${originState.name} -> ${destinationState.name}): ${benefit.summary}`;
    }
    return {
      ...benefit,
      routeSummary,
      source,
    };
  });

  const recoveryPlans = RECOVERY_DOCUMENTS.filter((d) => selectedRecoveryDocIds.includes(d.id)).map((doc) => {
    const source = getSourceById(doc.sourceId, referenceDate);
    let issueSpecificTip = '';
    if (docIssueType === 'lost') {
      issueSpecificTip = 'Start with DigiLocker/digital fetch before paying for a physical duplicate. Verify whether a lost-document report is required by the issuing state.';
    } else if (docIssueType === 'damaged') {
      issueSpecificTip = 'Preserve readable reference fragments privately and request an official reprint/duplicate rather than laminating altered copies.';
    } else if (docIssueType === 'mismatch') {
      issueSpecificTip = 'Correct the foundational identity record first (spelling/DOB) so downstream welfare updates do not get rejected repeatedly.';
    } else if (docIssueType === 'withheld') {
      issueSpecificTip = 'Withholding original identity documents is a serious concern. Retrieve digital copies via DigiLocker/UIDAI and seek free legal aid via DLSA/NALSA or District Labour Office.';
    }
    return {
      ...doc,
      issueSpecificTip,
      source,
    };
  });

  const checklist = DOCUMENT_CHECKLIST_ITEMS.filter((item) => item.goals.includes(workflowGoalId));

  const tierDetails = AUTHORITY_TIERS.map((tier) => {
    let localNote = tier.role;
    if (tier.id === 'state') {
      localNote = `Origin: ${originState.name} (${originState.pdsPortalName} / ${originState.labourPortalName}). Destination: ${destinationState.name} (${destinationState.pdsPortalName} / ${destinationState.labourPortalName}).`;
    } else if (tier.id === 'district') {
      localNote = `Origin district: ${originState.districtOffice}. Destination district: ${destinationState.districtOffice}.`;
    } else if (tier.id === 'local_body') {
      localNote = areaType === 'rural'
        ? `Rural frontline (${destinationState.name}): Gram Panchayat Secretary, Fair Price Shop (FPS), and nearest CSC / ${destinationState.localPoint}.`
        : `Urban frontline (${destinationState.name}): ULB Ward Facilitation Centre, Fair Price Shop (FPS), and nearest CSC / ${destinationState.localPoint}.`;
    }
    return {
      ...tier,
      isSelected: tier.id === tierId,
      localNote,
    };
  });

  const activeStatus =
    STATUS_EXPLANATIONS.find((s) => s.code === input.currentStatusCode) ||
    STATUS_EXPLANATIONS[0];

  const escalations = ESCALATION_LADDER.map((step) => ({
    ...step,
    source: getSourceById(step.sourceId, referenceDate),
  }));

  const dataWarnings = [];
  if (originState.id === 'other_unmapped' || destinationState.id === 'other_unmapped') {
    dataWarnings.push('One or both selected States/UTs are unmapped in this guide. Use official central directories to verify state-specific rules.');
  }
  if (originSource && originSource.status.effectiveState !== 'verified') {
    dataWarnings.push(`Origin (${originState.name}) ${originSource.status.badge}: ${originSource.status.warning}`);
  }
  if (destinationSource && destinationSource.id !== originSource?.id && destinationSource.status.effectiveState !== 'verified') {
    dataWarnings.push(`Destination (${destinationState.name}) ${destinationSource.status.badge}: ${destinationSource.status.warning}`);
  }
  for (const b of benefitPlans) {
    if (b.source && b.source.status.effectiveState !== 'verified') {
      dataWarnings.push(`${b.title} ${b.source.status.badge}: ${b.source.status.warning}`);
    }
  }
  for (const r of recoveryPlans) {
    if (r.source && r.source.status.effectiveState !== 'verified') {
      dataWarnings.push(`${r.title} ${r.source.status.badge}: ${r.source.status.warning}`);
    }
  }

  const safetyAlerts = [];
  if (input.emergencyIncident) safetyAlerts.push({ id: 'emergency', ...SAFETY_GUARDRAILS.emergency });
  if (input.documentWithheld || docIssueType === 'withheld') {
    safetyAlerts.push({ id: 'withheldDocs', ...SAFETY_GUARDRAILS.withheldDocs });
  }
  if (input.agentFeeDemanded) safetyAlerts.push({ id: 'agentFraud', ...SAFETY_GUARDRAILS.agentFraud });

  const grievanceAgeDays = input.grievanceSubmittedDate
    ? daysBetweenIso(input.grievanceSubmittedDate, referenceDate)
    : null;

  return {
    meta: GUIDE_META,
    originState,
    destinationState,
    originSource,
    destinationSource,
    sameState,
    areaType,
    tierId,
    workflowGoalId,
    docIssueType,
    tierDetails,
    benefitPlans,
    recoveryPlans,
    checklist,
    stages: PROCESS_STAGES,
    activeStatus,
    escalations,
    dataWarnings,
    safetyAlerts,
    grievanceAgeDays,
  };
}

/**
 * Validates and creates an unsent local JSON correction report draft.
 * Blocks sensitive data WITHOUT echoing the matched secret value.
 */
export function buildCorrectionReportDraft(input = {}) {
  const errors = [];
  const issueType = typeof input.issueType === 'string' ? input.issueType.trim() : '';
  const geography = typeof input.geography === 'string' ? input.geography.trim() : '';
  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';

  if (!CORRECTION_ISSUE_TYPES.includes(issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  if (geography.length < 2) {
    errors.push('Specify the affected geography (State, UT, District, or All India).');
  }
  if (sourceUrl && !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('Optional source URL must be a valid HTTPS URL on an allow-listed official domain.');
  }
  if (summary.length < 15) {
    errors.push('Provide at least 15 characters describing the issue without personal data.');
  }

  const sensitivityCheck = detectSensitiveData(`${geography} ${summary} ${sourceUrl}`);
  if (sensitivityCheck.hasSensitive) {
    errors.push(
      `Personal or sensitive data detected (${sensitivityCheck.categories.join(', ')}). Remove sensitive details before generating the draft.`,
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors, draft: null };
  }

  return {
    valid: true,
    errors: [],
    draft: {
      status: 'LOCAL_DRAFT_NOT_SUBMITTED',
      module: GUIDE_META.slug,
      issueNumber: GUIDE_META.issueNumber,
      ruleVersion: GUIDE_META.ruleVersion,
      issueType,
      geography: redactSensitiveText(geography, { max: 120, multiline: false }),
      sourceUrl: sourceUrl ? sanitizeExportUrl(sourceUrl) : null,
      summary: redactSensitiveText(summary, { max: 800, multiline: true }),
      personalDataConfirmedAbsent: true,
      note: 'Review locally and submit via GitHub issue or pull request. Nothing was transmitted from your browser.',
    },
  };
}

/**
 * Generates a redacted plain-text or JSON summary export for local safekeeping.
 */
export function buildRedactedExport(state = {}, format = 'txt', referenceDate = GUIDE_META.referenceDate) {
  const plan = resolveGuidancePlan(state, referenceDate);
  const checkedSet = new Set(Array.isArray(state.checkedDocIds) ? state.checkedDocIds : []);
  const completedSet = new Set(Array.isArray(state.completedStageIds) ? state.completedStageIds : []);
  const safeNotes = redactSensitiveText(state.notes || '', { max: 1000 });
  const safeFollowUp = redactSensitiveText(state.followUpNote || '', { max: 600 });

  const payload = {
    title: 'Migrant Worker Inter-State Benefit Portability & Document Recovery Summary',
    disclaimer: GUIDE_META.disclaimer,
    ruleVersion: GUIDE_META.ruleVersion,
    generatedAgainstDate: referenceDate,
    originState: plan.originState.name,
    destinationState: plan.destinationState.name,
    authorityTier: plan.tierId,
    areaType: plan.areaType,
    workflowGoal: plan.workflowGoalId,
    benefits: plan.benefitPlans.map((b) => ({
      title: b.title,
      portability: b.portabilityBadge,
      sourceUrl: b.source ? sanitizeExportUrl(b.source.sourceUrl) : null,
      freshness: b.source ? b.source.status.badge : '[UNAVAILABLE]',
    })),
    documentRecovery: plan.recoveryPlans.map((r) => ({
      title: r.title,
      issueType: plan.docIssueType,
      sourceUrl: r.source ? sanitizeExportUrl(r.source.sourceUrl) : null,
      freshness: r.source ? r.source.status.badge : '[UNAVAILABLE]',
    })),
    checklistProgress: `${plan.checklist.filter((c) => checkedSet.has(c.id)).length}/${plan.checklist.length}`,
    stagesCompleted: `${plan.stages.filter((s) => completedSet.has(s.id)).length}/${plan.stages.length}`,
    currentStatus: plan.activeStatus.label,
    dataWarnings: plan.dataWarnings,
    redactedNotes: safeNotes,
    redactedFollowUp: safeFollowUp,
  };

  if (format === 'json') {
    return {
      filename: 'migrant-portability-recovery-summary.json',
      mimeType: 'application/json',
      content: JSON.stringify(payload, null, 2),
    };
  }

  const lines = [
    payload.title,
    `Rule Version: ${payload.ruleVersion} | Reference Date: ${payload.generatedAgainstDate}`,
    `DISCLAIMER: ${payload.disclaimer}`,
    '',
    `Corridor: ${payload.originState} -> ${payload.destinationState} (${payload.areaType}, tier: ${payload.authorityTier})`,
    `Current Status: ${payload.currentStatus}`,
    `Checklist Completed: ${payload.checklistProgress} | Stages Completed: ${payload.stagesCompleted}`,
    '',
    'Selected Benefits:',
    ...payload.benefits.map((b) => `- ${b.title} [${b.portability}] ${b.freshness} ${b.sourceUrl || ''}`),
    '',
    'Document Recovery:',
    ...payload.documentRecovery.map((r) => `- ${r.title} (${r.issueType}) ${r.freshness} ${r.sourceUrl || ''}`),
  ];
  if (payload.dataWarnings.length > 0) {
    lines.push('', 'Data Freshness & Conflict Warnings:', ...payload.dataWarnings.map((w) => `! ${w}`));
  }
  if (safeNotes) lines.push('', 'Redacted Notes:', safeNotes);
  if (safeFollowUp) lines.push('', 'Redacted Follow-up:', safeFollowUp);

  return {
    filename: 'migrant-portability-recovery-summary.txt',
    mimeType: 'text/plain;charset=utf-8',
    content: lines.join('\n'),
  };
}
