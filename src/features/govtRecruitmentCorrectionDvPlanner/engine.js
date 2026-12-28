/**
 * @file engine.js
 * @description Pure deterministic workflow engine for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 *
 * Computes source freshness, 4-tier authority matrices, tailored offline
 * document checklists, process stages, status explanations, safe escalation
 * ladders, redacted local exports, and unsent correction report drafts.
 */

import {
  GUIDE_META,
  PATHWAYS,
  ISSUE_TYPES,
  WINDOW_STATES,
  STATUS_EXPLANATIONS,
  PROCESS_STAGES,
  DOCUMENT_ITEMS,
  STATE_PROFILES,
  ESCALATION_STEPS,
  URGENT_HELPLINES,
  OFFICIAL_SOURCES,
  SOURCE_INDEX,
} from './catalog.js';
import { isValidIsoDate, validateGuideState, validateCorrectionInput } from './schema.js';
import {
  containsSensitiveData,
  redactSensitiveText,
  sanitizeExportUrl,
  csvSafeCell,
} from './privacy.js';

function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / 86400000);
}

/**
 * Evaluates source freshness strictly relative to referenceDate.
 * Automatically promotes `verified` records older than 180 days to `outdated`
 * and 91–180 days to `aging`, while preserving degraded/demo badges distinctly.
 */
export function evaluateSourceStatus(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source) {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays: null,
      warning: 'Source record is missing or unavailable.',
    };
  }
  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);

  if (source.dataKind === 'illustrative_demo') {
    return {
      status: 'illustrative_demo',
      badge: '[ILLUSTRATIVE DEMO]',
      ageDays,
      warning: 'Illustrative walkthrough only — never treat as an official commission rule.',
    };
  }
  if (source.freshnessState === 'conflict') {
    return {
      status: 'conflict',
      badge: '[CONFLICT]',
      ageDays,
      warning: 'Official rules differ across notices — confirm your exact advertisement clause.',
    };
  }
  if (source.freshnessState === 'incomplete') {
    return {
      status: 'incomplete',
      badge: '[INCOMPLETE]',
      ageDays,
      warning: 'Local mapping is incomplete — confirm live portal dates and local desk SLAs.',
    };
  }
  if (source.freshnessState === 'unavailable') {
    return {
      status: 'unavailable',
      badge: '[UNAVAILABLE]',
      ageDays,
      warning: 'Direct local link is unavailable — use the verified central directory fallback.',
    };
  }
  if (ageDays !== null && ageDays > GUIDE_META.outdatedThresholdDays) {
    return {
      status: 'outdated',
      badge: '[OUTDATED]',
      ageDays,
      warning: `Last verified ${ageDays} days ago (> ${GUIDE_META.outdatedThresholdDays} days) — re-verify on the live official portal.`,
    };
  }
  if (ageDays !== null && ageDays > GUIDE_META.agingThresholdDays) {
    return {
      status: 'aging',
      badge: '[AGING]',
      ageDays,
      warning: `Last verified ${ageDays} days ago (> ${GUIDE_META.agingThresholdDays} days) — check for newer corrigenda.`,
    };
  }
  return {
    status: 'verified',
    badge: '[VERIFIED]',
    ageDays,
    warning: null,
  };
}

function hydrateSources(ids = [], referenceDate = GUIDE_META.referenceDate) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  return uniqueIds
    .map((id) => SOURCE_INDEX[id])
    .filter(Boolean)
    .map((source) => ({
      ...source,
      evaluation: evaluateSourceStatus(source, referenceDate),
    }));
}

export function evaluateCorrectionWindow(windowStateId) {
  return (
    WINDOW_STATES.find((w) => w.id === windowStateId) ||
    WINDOW_STATES.find((w) => w.id === 'unknown_window')
  );
}

export function buildFourTierMatrix(stateProfile, pathway, areaType = 'urban', referenceDate = GUIDE_META.referenceDate) {
  const localDeskLabel = areaType === 'rural' ? stateProfile.ruralLocalDesk : stateProfile.urbanLocalDesk;
  const localBadge =
    stateProfile.mappingStatus === 'unavailable'
      ? '[UNAVAILABLE]'
      : stateProfile.mappingStatus === 'incomplete'
        ? '[INCOMPLETE]'
        : '[VERIFIED]';

  const centralSourceIds = pathway.defaultTier === 'central'
    ? pathway.sourceIds
    : ['src_services_india_directory', 'src_dopt_self_attestation', 'src_cpgrams_portal'];

  return [
    {
      tier: 'central',
      tierLabel: 'Central Government',
      authority:
        pathway.defaultTier === 'central'
          ? pathway.authorityName
          : 'DoPT / Central Recruiting Directory & CPGRAMS',
      role:
        pathway.defaultTier === 'central'
          ? 'Sets examination notice, edit window, scrutiny objections, and DV schedule.'
          : 'Provides overarching self-attestation guidance and central grievance fallback for Union posts.',
      url: pathway.defaultTier === 'central' ? pathway.officialUrl : 'https://services.india.gov.in/',
      geography: 'All India',
      mappingBadge: '[VERIFIED]',
      sources: hydrateSources(centralSourceIds, referenceDate),
    },
    {
      tier: 'state',
      tierLabel: 'State / UT Government',
      authority: stateProfile.stateCommission,
      role: 'Publishes State/UT recruitment notices, OTR rules, corrigenda, and state-level DV / rejection lists.',
      url: stateProfile.stateCommissionUrl,
      geography: stateProfile.label,
      mappingBadge: localBadge,
      sources: hydrateSources(
        stateProfile.sourceIds.length ? stateProfile.sourceIds : ['src_services_india_directory'],
        referenceDate
      ),
    },
    {
      tier: 'district',
      tierLabel: 'District Administration',
      authority: stateProfile.districtAuthority,
      role: 'Issues/reissues caste, OBC-NCL, EWS, domicile, and income certificates; hosts CMO medical boards and district DV desks.',
      url: stateProfile.districtUrl,
      geography: `${stateProfile.label} — District / Tehsil`,
      mappingBadge: localBadge,
      sources: hydrateSources(
        [
          ...stateProfile.sourceIds.filter((id) => id.includes('aaplesarkar') || id.includes('esevai') || id.includes('sevasindhu') || id.includes('edistrict')),
          'src_incomplete_state_dv_slas',
        ],
        referenceDate
      ),
    },
    {
      tier: 'local_body',
      tierLabel: areaType === 'rural' ? 'Local Body (Rural)' : 'Local Body (Urban)',
      authority: localDeskLabel,
      role:
        areaType === 'rural'
          ? 'Supports birth/residence attestations, Panchayat/Block recruitment desks, and CSC document printing/scanning.'
          : 'Supports birth/residence attestations, Municipal recruitment cells, and citizen facilitation centres.',
      url: stateProfile.districtUrl || 'https://services.india.gov.in/',
      geography: `${stateProfile.label} — ${areaType === 'rural' ? 'Rural / Block / Gram Panchayat' : 'Urban / Municipal Ward'}`,
      mappingBadge:
        stateProfile.mappingStatus === 'mapped'
          ? '[INCOMPLETE]'
          : localBadge,
      sources: hydrateSources(['src_services_india_directory', 'src_old_recruitment_notice_snapshot'], referenceDate),
    },
  ];
}

export function resolveGuidancePlan(rawState = {}, referenceDate = GUIDE_META.referenceDate) {
  const state = validateGuideState(rawState);
  const stateProfile = STATE_PROFILES.find((s) => s.id === state.stateId) || STATE_PROFILES[0];
  const pathway = PATHWAYS.find((p) => p.id === state.pathwayId) || PATHWAYS[0];
  const issueType = ISSUE_TYPES.find((i) => i.id === state.issueTypeId) || ISSUE_TYPES[0];
  const windowInfo = evaluateCorrectionWindow(state.windowStateId);
  const statusInfo = STATUS_EXPLANATIONS.find((s) => s.id === state.currentStatusId) || STATUS_EXPLANATIONS[0];

  const authorityMatrix = buildFourTierMatrix(stateProfile, pathway, state.areaType, referenceDate);

  const selectedTierIndex = ['central', 'state', 'district', 'local_body'].indexOf(state.tierId);
  const primaryAuthority = authorityMatrix[selectedTierIndex >= 0 ? selectedTierIndex : 0];

  const documentChecklist = DOCUMENT_ITEMS.filter(
    (doc) =>
      doc.requirement === 'mandatory' ||
      doc.tags.some((tag) => issueType.docTags.includes(tag))
  ).map((doc) => ({
    ...doc,
    checked: state.checkedDocIds.includes(doc.id),
    sources: hydrateSources(doc.sourceIds, referenceDate),
  }));

  const processStages = PROCESS_STAGES.map((stage) => ({
    ...stage,
    sources: hydrateSources(stage.sourceIds, referenceDate),
  }));

  const skipLocalDesk = state.suspectedFraudOrBribery || state.needsAnonymousOrRetaliationSafe;
  const escalationLadder = ESCALATION_STEPS.map((step) => {
    const bypassed = Boolean(skipLocalDesk && step.bypassOnRisk);
    return {
      ...step,
      bypassed,
      bypassReason: bypassed
        ? 'Bypassed for safety: suspected fraud, bribery, or retaliation risk reported — go directly to higher authority or 1930/15100.'
        : null,
      source: hydrateSources([step.sourceId], referenceDate)[0] || null,
    };
  });

  const relevantSourceIds = new Set([
    ...pathway.sourceIds,
    ...stateProfile.sourceIds,
    ...documentChecklist.flatMap((d) => d.sourceIds),
    'src_cpgrams_portal',
    'src_rti_online',
    'src_nalsa_portal',
    'src_cybercrime_portal',
  ]);
  const pointOfUseSources = hydrateSources(Array.from(relevantSourceIds), referenceDate);

  const degradedAlerts = [];
  if (stateProfile.mappingStatus === 'unavailable') {
    degradedAlerts.push({
      id: 'alert_unmapped_state',
      level: 'unavailable',
      badge: '[UNAVAILABLE]',
      message:
        'Direct State/UT links are unavailable in this local snapshot. Use verified central directories (services.india.gov.in and pgportal.gov.in) to locate your commission.',
    });
  } else if (stateProfile.mappingStatus === 'incomplete') {
    degradedAlerts.push({
      id: 'alert_incomplete_state',
      level: 'incomplete',
      badge: '[INCOMPLETE]',
      message: `${stateProfile.label} has partial local mapping — post-specific correction windows and district DV SLAs must be confirmed on the live advertisement.`,
    });
  }

  for (const source of pointOfUseSources) {
    if (
      source.evaluation.status === 'conflict' ||
      source.evaluation.status === 'outdated' ||
      source.evaluation.status === 'aging' ||
      source.evaluation.status === 'illustrative_demo'
    ) {
      degradedAlerts.push({
        id: `alert_${source.id}`,
        level: source.evaluation.status,
        badge: source.evaluation.badge,
        message: `${source.title}: ${source.evaluation.warning}`,
      });
    }
  }

  const priorityHelplines = URGENT_HELPLINES.map((hl) => ({
    ...hl,
    highlighted:
      (hl.id === 'hl_1930' && state.suspectedFraudOrBribery) ||
      (hl.id === 'hl_15100' && state.needsAnonymousOrRetaliationSafe),
    source: hydrateSources([hl.sourceId], referenceDate)[0] || null,
  }));

  return {
    meta: { ...GUIDE_META, referenceDate },
    state,
    stateProfile,
    pathway,
    issueType,
    windowInfo,
    statusInfo,
    primaryAuthority,
    authorityMatrix,
    documentChecklist,
    processStages,
    escalationLadder,
    priorityHelplines,
    pointOfUseSources,
    degradedAlerts,
    crossLinkPhotoGuide: Boolean(issueType.crossLinkPhotoGuide),
  };
}

export function getAllCatalogSources(referenceDate = GUIDE_META.referenceDate) {
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluation: evaluateSourceStatus(source, referenceDate),
  }));
}

export function buildRedactedExport(rawState = {}, format = 'txt', referenceDate = GUIDE_META.referenceDate) {
  const plan = resolveGuidancePlan(rawState, referenceDate);
  const completedCount = plan.documentChecklist.filter((d) => d.checked).length;

  if (format === 'csv') {
    const header = [
      'Tier',
      'Authority',
      'Role',
      'Geography',
      'StatusBadge',
      'OfficialURL',
      'LastVerifiedAt',
      'RuleVersion',
    ].map(csvSafeCell);
    const rows = plan.authorityMatrix.map((row) => {
      const firstSource = row.sources[0] || {};
      return [
        row.tierLabel,
        row.authority,
        row.role,
        row.geography,
        row.mappingBadge,
        sanitizeExportUrl(row.url),
        firstSource.lastVerifiedAt || '',
        firstSource.ruleVersion || '',
      ].map(csvSafeCell);
    });
    return {
      filename: 'recruitment-correction-dv-authorities.csv',
      mimeType: 'text/csv;charset=utf-8',
      content: [header.join(','), ...rows.map((r) => r.join(','))].join('\n'),
    };
  }

  if (format === 'json') {
    const payload = {
      schemaVersion: GUIDE_META.schemaVersion,
      issue: `#${GUIDE_META.issueNumber}`,
      disclaimer: GUIDE_META.disclaimer,
      referenceDate,
      selections: {
        state: plan.stateProfile.label,
        areaType: plan.state.areaType,
        pathway: plan.pathway.label,
        issueType: plan.issueType.label,
        windowState: plan.windowInfo.label,
        currentStatus: plan.statusInfo.label,
      },
      primaryAuthority: {
        tier: plan.primaryAuthority.tierLabel,
        authority: redactSensitiveText(plan.primaryAuthority.authority),
        url: sanitizeExportUrl(plan.primaryAuthority.url),
        badge: plan.primaryAuthority.mappingBadge,
      },
      authorities: plan.authorityMatrix.map((row) => ({
        tier: row.tierLabel,
        authority: redactSensitiveText(row.authority),
        geography: row.geography,
        badge: row.mappingBadge,
        url: sanitizeExportUrl(row.url),
      })),
      checklistProgress: `${completedCount}/${plan.documentChecklist.length}`,
      documents: plan.documentChecklist.map((d) => ({
        title: d.title,
        requirement: d.requirement,
        checked: d.checked,
      })),
      alerts: plan.degradedAlerts.map((a) => ({ badge: a.badge, message: redactSensitiveText(a.message) })),
    };
    return {
      filename: 'recruitment-correction-dv-plan.json',
      mimeType: 'application/json;charset=utf-8',
      content: JSON.stringify(payload, null, 2),
    };
  }

  const lines = [
    'Civic Help Setu — Government Recruitment Application Correction & DV Planner (#6940)',
    `Reference Date: ${referenceDate}`,
    `DISCLAIMER: ${GUIDE_META.disclaimer}`,
    '',
    `State / UT: ${plan.stateProfile.label} (${plan.state.areaType})`,
    `Pathway: ${plan.pathway.label}`,
    `Issue Type: ${plan.issueType.label}`,
    `Window State: ${plan.windowInfo.label}`,
    `Current Status: ${plan.statusInfo.label}`,
    `Checklist Progress: ${completedCount}/${plan.documentChecklist.length}`,
    '',
    'PRIMARY AUTHORITY:',
    `- ${plan.primaryAuthority.tierLabel}: ${redactSensitiveText(plan.primaryAuthority.authority)} ${plan.primaryAuthority.mappingBadge}`,
    `- Official URL: ${sanitizeExportUrl(plan.primaryAuthority.url)}`,
    '',
    'FOUR-TIER AUTHORITY MATRIX:',
    ...plan.authorityMatrix.map(
      (row) => `- [${row.tierLabel}] ${redactSensitiveText(row.authority)} ${row.mappingBadge} | ${sanitizeExportUrl(row.url)}`
    ),
    '',
    'DOCUMENT CHECKLIST (OFFLINE PREPARATION):',
    ...plan.documentChecklist.map(
      (doc) => `- [${doc.checked ? 'x' : ' '}] (${doc.requirement.toUpperCase()}) ${doc.title}`
    ),
    '',
    'URGENT HELPLINES:',
    ...URGENT_HELPLINES.map((h) => `- ${h.number}: ${h.label} (${h.whenToUse})`),
    '',
    'DATA ALERTS:',
    ...(plan.degradedAlerts.length
      ? plan.degradedAlerts.map((a) => `- ${a.badge} ${redactSensitiveText(a.message)}`)
      : ['- None']),
  ];
  return {
    filename: 'recruitment-correction-dv-plan.txt',
    mimeType: 'text/plain;charset=utf-8',
    content: lines.join('\n'),
  };
}

/**
 * Validates and prepares an UNSENT local JSON correction report draft.
 * Blocks personal/sensitive strings WITHOUT echoing raw user input.
 */
export function buildCorrectionReportDraft(rawInput = {}) {
  const validation = validateCorrectionInput(rawInput);
  if (!validation.valid) {
    return {
      ok: false,
      blockedForPrivacy: false,
      errors: validation.errors,
      draft: null,
    };
  }

  const fieldsToScan = [
    rawInput.affectedScope || '',
    rawInput.sourceUrl || '',
    rawInput.summary || '',
  ];
  if (fieldsToScan.some((value) => containsSensitiveData(value))) {
    return {
      ok: false,
      blockedForPrivacy: true,
      errors: [
        'Personal data or sensitive identifiers were detected and blocked. Remove roll/application/OTR numbers, Aadhaar/PAN, phone numbers, emails, DOBs, bank details, OTPs, or personal names before generating a draft.',
      ],
      draft: null,
    };
  }

  const cleanUrl = rawInput.sourceUrl ? sanitizeExportUrl(rawInput.sourceUrl) : null;
  const draft = {
    schemaVersion: GUIDE_META.schemaVersion,
    issueNumber: GUIDE_META.issueNumber,
    status: 'unsent_local_draft',
    createdDate: GUIDE_META.referenceDate,
    issueType: rawInput.issueType.trim(),
    affectedScope: redactSensitiveText(rawInput.affectedScope.trim()),
    officialSourceUrl: cleanUrl,
    summary: redactSensitiveText(rawInput.summary.trim()),
    targetFile: 'src/features/govtRecruitmentCorrectionDvPlanner/catalog.js',
    note: 'Civic Help Setu does not transmit this draft. Submit manually as a GitHub issue or pull request after checking it contains zero personal data.',
  };

  return {
    ok: true,
    blockedForPrivacy: false,
    errors: [],
    draft,
  };
}
