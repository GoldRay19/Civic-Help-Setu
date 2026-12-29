/**
 * @file engine.js
 * @description Pure deterministic workflow engine for Public Hostel Safety,
 * Maintenance and Student Complaint Escalation (#6942).
 *
 * Computes:
 * - Effective source freshness (auto-promotes verified records older than 180 days to outdated).
 * - Central / state / district / local-body authority resolution with transparent degraded-data notices.
 * - Issue- and resident-tailored document checklists.
 * - Process stage guidance and status code explanations.
 * - Safe escalation ladder (prioritizing emergency life-safety, anti-ragging, minors, and retaliation risk).
 * - Redacted local exports (.txt / .json).
 * - Validated unsent correction-report drafts (blocks PII without echoing values).
 */

import {
  GUIDE_META,
  AUTHORITY_TIERS,
  HOSTEL_TYPES,
  ISSUE_CATEGORIES,
  STATE_JURISDICTIONS,
  STATUS_EXPLANATIONS,
  PROCESS_STAGES,
  DOCUMENT_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  EMERGENCY_CONTACTS,
} from './catalog.js';
import {
  CORRECTION_ISSUE_TYPES,
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateDecisionInput,
} from './schema.js';
import {
  cleanReferenceUrl,
  detectSensitiveCategories,
  redactSensitiveText,
} from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const FRESHNESS_BADGE_MAP = Object.freeze({
  verified: '[VERIFIED]',
  conflicting: '[CONFLICT]',
  incomplete: '[INCOMPLETE]',
  unavailable: '[UNAVAILABLE]',
  outdated: '[OUTDATED]',
});

/**
 * Computes whole-day age between two valid ISO dates (referenceDate - dateStr).
 */
export function calculateAgeDays(dateStr, referenceDate = GUIDE_META.referenceDate) {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(referenceDate)) return null;
  const start = Date.parse(`${dateStr}T00:00:00Z`);
  const end = Date.parse(`${referenceDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.floor((end - start) / 86400000);
}

/**
 * Evaluates a source record's effective freshness state.
 * Any `verified` source older than staleThresholdDays (180 days) is promoted to `outdated`.
 */
export function evaluateSourceStatus(
  source,
  {
    referenceDate = GUIDE_META.referenceDate,
    staleThresholdDays = GUIDE_META.staleThresholdDays,
  } = {}
) {
  const ageDays = calculateAgeDays(source?.lastVerifiedAt, referenceDate);
  let effectiveState = source?.freshnessState || 'unavailable';
  let staleAutoPromoted = false;

  if (effectiveState === 'verified' && ageDays !== null && ageDays > staleThresholdDays) {
    effectiveState = 'outdated';
    staleAutoPromoted = true;
  }

  return {
    ...source,
    ageDays,
    effectiveState,
    staleAutoPromoted,
    badgeLabel: FRESHNESS_BADGE_MAP[effectiveState] || '[UNAVAILABLE]',
    isDegraded: effectiveState !== 'verified',
    safeUrl: cleanReferenceUrl(source?.sourceUrl || ''),
  };
}

export function getEvaluatedSources(referenceDate = GUIDE_META.referenceDate) {
  return OFFICIAL_SOURCES.map((source) => evaluateSourceStatus(source, { referenceDate }));
}

function pickSourcesByIds(ids, allEvaluated) {
  const byId = new Map(allEvaluated.map((s) => [s.id, s]));
  const seen = new Set();
  const list = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const found = byId.get(id);
    if (found) {
      seen.add(id);
      list.push(found);
    }
  }
  return list;
}

/**
 * Tailors document preparation items for the selected issue category.
 */
export function buildDocumentChecklist(input) {
  return DOCUMENT_CHECKLIST_ITEMS.filter(
    (item) =>
      item.categories.includes('all') || item.categories.includes(input.issueCategoryId)
  ).map((item) => ({
    ...item,
    checked: input.checkedDocIds.includes(item.id),
  }));
}

/**
 * Builds an ordered safe escalation ladder tailored to urgency, resident category,
 * and retaliation/anonymity needs.
 */
export function buildEscalationLadder({
  input,
  state,
  hostelType,
  evaluatedSources,
}) {
  const steps = [];
  const bypassLocal =
    input.isImmediateDanger ||
    input.isRetaliationRisk ||
    input.prefersAnonymousRoute ||
    input.issueCategoryId === 'ragging_harassment_threat';

  if (input.isImmediateDanger || input.issueCategoryId === 'fire_electrical_safety') {
    steps.push({
      order: steps.length + 1,
      level: 'Emergency Life-Safety',
      tier: 'central',
      priority: 'critical',
      title: 'Immediate Emergency Dispatch & Evacuation Safety',
      action:
        'Move to a safe open area first if fire, gas leak, short-circuit sparking, structural collapse, or physical threat is active. Call 112 (Emergency), 101 (Fire), or 108 (Ambulance) immediately. Civic Help Setu is NOT an emergency dispatch system.',
      officialUrl: 'https://112.gov.in/',
      officialLabel: 'Emergency Response Support System (112)',
      anonymousNote: 'Emergency responders prioritize immediate life safety.',
    });
  }

  if (input.residentCategory === 'minor_school' || input.hostelTypeId === 'residential_school_emrs') {
    steps.push({
      order: steps.length + 1,
      level: 'Child Safeguarding',
      tier: 'district',
      priority: 'critical',
      title: 'Minor Resident Protection — Childline 1098 & DCPU',
      action:
        'For residents under 18 facing unsafe conditions, neglect, bullying, or abuse, reach Childline 1098 or the District Child Protection Unit (DCPU) / State Commission for Protection of Child Rights (SCPCR).',
      officialUrl: 'https://wcd.gov.in/',
      officialLabel: 'Ministry of Women & Child Development (1098)',
      anonymousNote: 'A trusted adult, teacher, parent, or guardian can report on a minor’s behalf.',
    });
  }

  if (input.issueCategoryId === 'ragging_harassment_threat' || input.issueCategoryId === 'security_staff_misconduct') {
    steps.push({
      order: steps.length + 1,
      level: 'Anti-Ragging & Women Safety',
      tier: 'central',
      priority: 'high',
      title: 'External Confidential Reporting (Anti-Ragging 1800-180-5522 / Women 181 / NCW)',
      action:
        'You do not have to confront an accused warden, guard, or senior directly. Use the National Anti-Ragging Helpline (1800-180-5522), Women Helpline (181), Internal Complaints Committee (ICC), or NCW Portal.',
      officialUrl:
        input.issueCategoryId === 'ragging_harassment_threat'
          ? 'https://antiragging.in/'
          : 'https://missionshakti.wcd.gov.in/',
      officialLabel:
        input.issueCategoryId === 'ragging_harassment_threat'
          ? 'National Anti-Ragging Portal (1800-180-5522)'
          : 'Mission Shakti Women Helpline (181)',
      anonymousNote: 'Anti-ragging helpline accepts anonymous tips; avoid putting unnecessary room details in public notes.',
    });
  }

  if (!bypassLocal) {
    steps.push({
      order: steps.length + 1,
      level: 'Step 1 — Local / Campus',
      tier: 'local_body',
      priority: 'standard',
      title: `Written Notice to ${hostelType.oversightChain[0]}`,
      action:
        input.areaType === 'rural'
          ? `Submit a dated written complaint at the hostel office and copy ${state.ruralLocalAuthority} if utility or sanitation overlaps.`
          : `Submit a dated written complaint at the hostel office and copy ${state.urbanLocalAuthority} if municipal sanitation or building safety overlaps.`,
      officialUrl: state.grievancePortalUrl,
      officialLabel: state.grievancePortalName,
      anonymousNote: 'Collective resident notices reduce individual exposure for shared maintenance issues.',
    });
  }

  if (input.issueCategoryId === 'mess_food_hygiene') {
    steps.push({
      order: steps.length + 1,
      level: 'Food Safety Channel',
      tier: 'district',
      priority: 'high',
      title: 'District Food Safety Officer / FSSAI Food Safety Connect',
      action:
        'For spoiled food, pests, or suspected food-poisoning clusters, notify the District Food Safety Officer via FSSAI Food Safety Connect and seek immediate medical care (108) if anyone falls ill.',
      officialUrl: 'https://foodsafetyconnect.fssai.gov.in/',
      officialLabel: 'FSSAI Food Safety Connect',
      anonymousNote: 'Record meal date and symptoms without publishing individual student medical files.',
    });
  }

  steps.push({
    order: steps.length + 1,
    level: 'District Oversight',
    tier: 'district',
    priority: 'medium',
    title: `District Escalation (${state.districtAuthority})`,
    action: bypassLocal
      ? 'Bypass the local warden desk and raise the safety or retaliation concern directly with district oversight authorities.'
      : 'If no written action plan is shared or hazards remain unresolved, escalate to the relevant district authority with date of first notice.',
    officialUrl: state.grievancePortalUrl,
    officialLabel: state.grievancePortalName,
    anonymousNote: 'Request written confirmation and interim safety steps during inspection.',
  });

  steps.push({
    order: steps.length + 1,
    level: 'State / UT Portal',
    tier: 'state',
    priority: 'medium',
    title: `${state.name} — ${state.grievancePortalName}`,
    action: state.mapped
      ? `Submit under ${state.departmentName}. ${state.variationNote}`
      : 'This State/UT is not yet specifically mapped. Use the official National Portal directory to locate your State/UT grievance portal.',
    officialUrl: state.grievancePortalUrl,
    officialLabel: state.grievancePortalName,
    anonymousNote: 'Keep your portal acknowledgement number strictly private.',
  });

  const centralUrl =
    input.hostelTypeId === 'university_public_hostel'
      ? 'https://samadhaan.ugc.ac.in/'
      : 'https://pgportal.gov.in/';
  const centralLabel =
    input.hostelTypeId === 'university_public_hostel'
      ? 'UGC e-Samadhaan Portal'
      : 'CPGRAMS (Central Grievance Portal)';

  steps.push({
    order: steps.length + 1,
    level: 'Central / Statutory & Legal Aid',
    tier: 'central',
    priority: 'standard',
    title: `Statutory Regulator (${centralLabel}), NHRC & Free Legal Aid (NALSA/DLSA)`,
    action:
      'For central institutions, systemic neglect, rights violations, or premature closure without resolution, escalate via UGC e-Samadhaan / CPGRAMS / NHRC. Eligible students, women, SC/ST, and minors can seek free legal guidance from DLSA via NALSA.',
    officialUrl: centralUrl,
    officialLabel: centralLabel,
    anonymousNote: 'Civic Help Setu never files complaints on your behalf or guarantees outcomes.',
  });

  // Attach freshness metadata directly to each step using the matching evaluated source if present
  return steps.map((step) => {
    const matchingSource = evaluatedSources.find(
      (s) => cleanReferenceUrl(s.sourceUrl) === cleanReferenceUrl(step.officialUrl)
    );
    return {
      ...step,
      sourceMeta: matchingSource
        ? {
            authority: matchingSource.authority,
            lastVerifiedAt: matchingSource.lastVerifiedAt,
            geography: matchingSource.geography,
            ruleVersion: matchingSource.ruleVersion,
            effectiveState: matchingSource.effectiveState,
            badgeLabel: matchingSource.badgeLabel,
          }
        : null,
    };
  });
}

/**
 * Resolves the complete jurisdiction-aware guidance plan for the active UI state.
 */
export function resolveGuidancePlan(
  rawInput = {},
  { referenceDate = GUIDE_META.referenceDate } = {}
) {
  const validation = validateDecisionInput(rawInput);
  const input = validation.data;
  const evaluatedSources = getEvaluatedSources(referenceDate);

  const state =
    STATE_JURISDICTIONS.find((s) => s.id === input.stateId) ||
    STATE_JURISDICTIONS.find((s) => s.id === 'unmapped_state_ut');
  const tier =
    AUTHORITY_TIERS.find((t) => t.id === input.tierId) || AUTHORITY_TIERS[0];
  const hostelType =
    HOSTEL_TYPES.find((h) => h.id === input.hostelTypeId) || HOSTEL_TYPES[0];
  const issue =
    ISSUE_CATEGORIES.find((i) => i.id === input.issueCategoryId) || ISSUE_CATEGORIES[0];
  const statusInfo =
    STATUS_EXPLANATIONS.find((s) => s.code === input.currentStatusCode) ||
    STATUS_EXPLANATIONS[0];

  const relevantSourceIds = new Set([
    ...state.sourceIds,
    ...issue.sourceIds,
    'src_ugc_samadhaan',
    'src_cpgrams',
    'src_nalsa',
  ]);
  if (input.hostelTypeId === 'residential_school_emrs') relevantSourceIds.add('src_tribal_nests');
  if (input.hostelTypeId === 'womens_working_hostel') relevantSourceIds.add('src_wcd_shakti');
  if (input.hostelTypeId === 'welfare_hostel') relevantSourceIds.add('src_msje_hostels');

  const relevantSources = pickSourcesByIds(Array.from(relevantSourceIds), evaluatedSources);
  const degradedSources = relevantSources.filter((s) => s.isDegraded);

  const warnings = [];
  if (input.isImmediateDanger) {
    warnings.push({
      severity: 'critical',
      code: 'immediate_danger',
      message:
        'Immediate safety risk selected: prioritize physical safety and call 112 (Emergency), 101 (Fire), 108 (Medical), 181 (Women), or 1098 (Minor) right away. Do not wait for routine desk replies.',
    });
  }
  if (input.isRetaliationRisk || input.prefersAnonymousRoute) {
    warnings.push({
      severity: 'high',
      code: 'retaliation_protection',
      message:
        'Retaliation risk or anonymous preference selected: consider bypassing the local warden desk and using external confidential helplines (1800-180-5522, 181, 1098, ICC, or NCW/NHRC) without sharing room/bed identifiers publicly.',
    });
  }
  if (!state.mapped) {
    warnings.push({
      severity: 'warning',
      code: 'unmapped_jurisdiction',
      message:
        'State/UT rules are currently unmapped in Civic Help Setu. Verify your local Welfare, Higher Education, and State Grievance Portal through the National Portal of India directory.',
    });
  }
  for (const ds of degradedSources) {
    warnings.push({
      severity: ds.effectiveState === 'conflicting' ? 'warning' : 'info',
      code: `source_${ds.effectiveState}_${ds.id}`,
      message: `${ds.badgeLabel} ${ds.title}: ${ds.notes}`,
    });
  }
  if (input.daysSinceComplaint !== null && input.daysSinceComplaint >= 15 && !statusInfo.escalationReady && input.currentStatusCode !== 'resolved_documented') {
    warnings.push({
      severity: 'warning',
      code: 'elapsed_follow_up_window',
      message: `You recorded ${input.daysSinceComplaint} days since filing. Actual statutory SLAs vary by state citizen charter — consider checking portal status or preparing a written next-tier escalation.`,
    });
  }

  const authorityMatrix = [
    {
      tierId: 'local_body',
      tierLabel: 'Local-Body / Campus',
      authority:
        input.areaType === 'rural'
          ? `${hostelType.oversightChain[0]} + ${state.ruralLocalAuthority}`
          : `${hostelType.oversightChain[0]} + ${state.urbanLocalAuthority}`,
      role: 'First-instance repair, sanitation, mess inspection, and written acknowledgement.',
      sourceUrl: state.grievancePortalUrl,
    },
    {
      tierId: 'district',
      tierLabel: 'District Oversight',
      authority: state.districtAuthority,
      role: 'District welfare/school oversight, fire & food-safety checks, DCPU (minors), and DLSA legal aid.',
      sourceUrl: state.grievancePortalUrl,
    },
    {
      tierId: 'state',
      tierLabel: 'State / UT Level',
      authority: state.departmentName,
      role: `${state.grievancePortalName} — ${state.variationNote}`,
      sourceUrl: state.grievancePortalUrl,
    },
    {
      tierId: 'central',
      tierLabel: 'Central / Statutory',
      authority:
        input.hostelTypeId === 'university_public_hostel'
          ? 'UGC e-Samadhaan / Anti-Ragging Cell / NHRC / NCW / CPGRAMS'
          : input.hostelTypeId === 'residential_school_emrs'
            ? 'MoTA (NESTS) / NCPCR / Childline 1098 / NHRC / NALSA'
            : input.hostelTypeId === 'womens_working_hostel'
              ? 'MWCD (Mission Shakti 181) / NCW / NHRC / NALSA'
              : 'MoSJE / FSSAI / NDMA / CPGRAMS / NHRC / NALSA',
      role: 'Central regulatory frameworks, human/women/child rights oversight, and legal-aid referrals.',
      sourceUrl:
        input.hostelTypeId === 'university_public_hostel'
          ? 'https://samadhaan.ugc.ac.in/'
          : input.hostelTypeId === 'womens_working_hostel'
            ? 'https://missionshakti.wcd.gov.in/'
            : 'https://pgportal.gov.in/',
    },
  ];

  const checklist = buildDocumentChecklist(input);
  const completedCount = checklist.filter((item) => item.checked).length;

  const escalationLadder = buildEscalationLadder({
    input,
    state,
    hostelType,
    evaluatedSources,
  });

  const stages = PROCESS_STAGES.map((stage) => ({
    ...stage,
    completed: input.completedStageIds.includes(stage.id),
  }));

  const selectedStatusWithEscalation = {
    ...statusInfo,
    escalationSuggested:
      statusInfo.escalationReady ||
      (input.daysSinceComplaint !== null && input.daysSinceComplaint >= 15) ||
      input.isImmediateDanger ||
      input.isRetaliationRisk,
  };

  return {
    meta: GUIDE_META,
    validation,
    input,
    state,
    tier,
    hostelType,
    issue,
    authorityMatrix,
    checklist,
    checklistProgress: {
      completed: completedCount,
      total: checklist.length,
    },
    stages,
    statusInfo: selectedStatusWithEscalation,
    allStatuses: STATUS_EXPLANATIONS,
    escalationLadder,
    emergencyContacts: EMERGENCY_CONTACTS,
    relevantSources,
    allSources: evaluatedSources,
    degradedSourceCount: evaluatedSources.filter((s) => s.isDegraded).length,
    warnings,
    scopeNotice:
      'Information and navigation aid only. Civic Help Setu does not file, process, verify, or approve complaints, is not a government service, legal determination, or emergency dispatch system, and cannot guarantee outcomes.',
  };
}

/**
 * Generates a redacted plain-text or JSON summary for local download only.
 */
export function buildRedactedExport(plan, format = 'txt') {
  const safeNotes = redactSensitiveText(plan.input.notes || '', { max: 1000 });
  const payload = {
    title: 'Public Hostel Safety, Maintenance and Student Complaint Escalation — Local Summary',
    generatedOn: plan.meta.referenceDate,
    ruleSnapshot: plan.meta.ruleSnapshotLabel,
    disclaimer: plan.scopeNotice,
    privacyNotice: 'Generated locally in your browser. Sensitive identifiers and IDs are automatically redacted.',
    selection: {
      state: plan.state.name,
      mapped: plan.state.mapped,
      areaType: plan.input.areaType,
      selectedTier: plan.tier.label,
      hostelType: plan.hostelType.label,
      issueCategory: plan.issue.label,
      residentCategory: plan.input.residentCategory,
      currentStatus: plan.statusInfo.label,
      immediateDanger: plan.input.isImmediateDanger,
      retaliationRisk: plan.input.isRetaliationRisk,
      prefersAnonymousRoute: plan.input.prefersAnonymousRoute,
      daysSinceComplaint: plan.input.daysSinceComplaint,
    },
    authorityMatrix: plan.authorityMatrix.map((row) => ({
      tier: row.tierLabel,
      authority: row.authority,
      officialUrl: cleanReferenceUrl(row.sourceUrl),
    })),
    documentChecklist: plan.checklist.map((item) => ({
      label: item.label,
      required: item.required,
      checked: item.checked,
    })),
    escalationSteps: plan.escalationLadder.map((step) => ({
      order: step.order,
      level: step.level,
      title: step.title,
      officialUrl: cleanReferenceUrl(step.officialUrl),
      sourceBadge: step.sourceMeta?.badgeLabel || null,
      lastVerifiedAt: step.sourceMeta?.lastVerifiedAt || null,
    })),
    warnings: plan.warnings.map((w) => w.message),
    redactedNotes: safeNotes,
  };

  if (format === 'json') {
    return {
      filename: 'hostel-safety-escalation-summary-redacted.json',
      mimeType: 'application/json;charset=utf-8',
      content: JSON.stringify(payload, null, 2),
    };
  }

  const lines = [
    payload.title,
    `Rule Snapshot: ${payload.ruleSnapshot} | Reference Date: ${payload.generatedOn}`,
    `DISCLAIMER: ${payload.disclaimer}`,
    `PRIVACY: ${payload.privacyNotice}`,
    '',
    '--- SELECTION ---',
    `State/UT: ${payload.selection.state} (${payload.selection.mapped ? 'Mapped' : 'Unmapped fallback'})`,
    `Area: ${payload.selection.areaType} | Tier Focus: ${payload.selection.selectedTier}`,
    `Hostel Type: ${payload.selection.hostelType}`,
    `Issue: ${payload.selection.issueCategory}`,
    `Status: ${payload.selection.currentStatus}`,
    `Immediate Danger: ${payload.selection.immediateDanger ? 'YES' : 'No'} | Retaliation Risk: ${payload.selection.retaliationRisk ? 'YES' : 'No'} | Anonymous Preferred: ${payload.selection.prefersAnonymousRoute ? 'YES' : 'No'}`,
    '',
    '--- AUTHORITY MAP ---',
    ...payload.authorityMatrix.map((r) => `- ${r.tier}: ${r.authority} (${r.officialUrl})`),
    '',
    '--- DOCUMENT CHECKLIST ---',
    ...payload.documentChecklist.map(
      (d) => `[${d.checked ? 'x' : ' '}] ${d.label}${d.required ? ' (Recommended/Core)' : ''}`
    ),
    '',
    '--- SAFE ESCALATION ORDER ---',
    ...payload.escalationSteps.map(
      (s) =>
        `${s.order}. ${s.level}: ${s.title} — ${s.officialUrl}${
          s.sourceBadge ? ` ${s.sourceBadge} verified ${s.lastVerifiedAt}` : ''
        }`
    ),
    '',
    '--- DATA QUALITY & SAFETY NOTICES ---',
    ...payload.warnings.map((w) => `! ${w}`),
  ];

  if (safeNotes) {
    lines.push('', '--- REDACTED LOCAL NOTES ---', safeNotes);
  }

  return {
    filename: 'hostel-safety-escalation-summary-redacted.txt',
    mimeType: 'text/plain;charset=utf-8',
    content: lines.join('\n'),
  };
}

/**
 * Validates and builds an unsent local JSON draft for reporting outdated/incorrect source data.
 * Strictly blocks sensitive personal data WITHOUT echoing it back.
 */
export function buildCorrectionReportDraft(raw = {}) {
  const errors = [];
  const issueType = sanitizePlainText(raw.issueType || '', { max: 40, multiline: false });
  const geography = sanitizePlainText(raw.geography || '', { max: 120, multiline: false });
  const officialUrlRaw = typeof raw.officialUrl === 'string' ? raw.officialUrl.trim() : '';
  const summary = sanitizePlainText(raw.summary || '', { max: 600 });

  if (!CORRECTION_ISSUE_TYPES.includes(issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  if (!geography || geography.length < 2) {
    errors.push('Specify the affected State, UT, district, or institution scope.');
  }
  if (officialUrlRaw && !isOfficialHttpsUrl(officialUrlRaw)) {
    errors.push('Official URL must use HTTPS and belong to an official .gov.in, .nic.in, .ac.in, or antiragging.in host.');
  }
  if (!summary || summary.length < 15) {
    errors.push('Provide a short factual summary (at least 15 characters) describing what needs updating.');
  }

  const combinedText = `${geography}\n${summary}\n${officialUrlRaw}`;
  const sensitiveCategories = detectSensitiveCategories(combinedText);
  if (sensitiveCategories.length > 0) {
    errors.push(
      `Sensitive personal data detected (${sensitiveCategories.join(', ')}). Remove personal identifiers, room numbers, reference IDs, or contact details before generating the draft.`
    );
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      draft: null,
      sensitiveCategories,
    };
  }

  return {
    ok: true,
    errors: [],
    sensitiveCategories: [],
    draft: {
      schema: 'chs.correction_report_draft.v1',
      sent: false,
      featureIssue: GUIDE_META.issueNumber,
      catalogVersion: GUIDE_META.catalogVersion,
      createdDate: GUIDE_META.referenceDate,
      issueType,
      geography,
      officialUrl: officialUrlRaw ? cleanReferenceUrl(officialUrlRaw) : null,
      summary,
      submissionInstructions:
        'Unsent local draft only. Review for zero personal data and submit via a GitHub issue or pull request updating src/features/publicHostelSafetyComplaintEscalation/catalog.js.',
    },
  };
}
