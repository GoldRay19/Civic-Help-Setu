/**
 * @file engine.js
 * @description Pure jurisdiction-aware workflow engine for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 *
 * Responsibilities:
 * - Source freshness evaluation (`verified` >180 days auto-promoted to `outdated`).
 * - Four-tier authority resolution (central, state, district, local_body) covering
 *   urban/rural differences, statutory pathway differences, and unmapped State/UT fallbacks.
 * - Stipend floor reference check (Rule 11 / G.S.R. 610(E)) with explicit conflict/transition notice.
 * - Document checklist tailoring, process stages, status explanation, and safe escalation ladder.
 * - Transparent degraded-data alerts (`incomplete`, `conflicting`, `unavailable`, `outdated`).
 * - Privacy-safe redacted `.txt` / `.json` / `.csv` exports and unsent correction-report drafts.
 */

import {
  GUIDE_META,
  JURISDICTION_TIERS,
  STATES,
  PATHWAYS,
  ISSUE_CATEGORIES,
  STIPEND_BANDS,
  DOCUMENT_CHECKLIST_ITEMS,
  STATUS_EXPLANATIONS,
  PROCESS_STAGES,
  OFFICIAL_SOURCES,
  ESCALATION_ACTIONS,
  URGENT_HELPLINES,
} from './catalog.js';
import {
  daysBetweenIsoDates,
  isAllowedOfficialUrl,
  toSafeOfficialUrl,
  validateGuideState,
  validateCorrectionInput,
} from './schema.js';
import {
  redactSensitiveText,
  containsSensitiveData,
  stripSensitiveUrlParts,
  neutralizeCsvCell,
} from './privacy.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const ESCALATION_BY_ID = new Map(ESCALATION_ACTIONS.map((e) => [e.id, e]));
const DOC_BY_ID = new Map(DOCUMENT_CHECKLIST_ITEMS.map((d) => [d.id, d]));

const FRESHNESS_BADGE = Object.freeze({
  verified: '[VERIFIED]',
  aging: '[AGING]',
  outdated: '[OUTDATED]',
  conflicting: '[CONFLICT]',
  incomplete: '[INCOMPLETE]',
  unavailable: '[UNAVAILABLE]',
  illustrative_demo: '[ILLUSTRATIVE DEMO]',
});

/**
 * Evaluates effective freshness state for a source record relative to referenceDate.
 * Any `verified` official record older than staleThresholdDays (180d) is promoted
 * to `outdated`. Illustrative demos are always tagged clearly.
 */
export function evaluateSourceStatus(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'unavailable',
      badgeLabel: FRESHNESS_BADGE.unavailable,
      ageDays: null,
      isStale: true,
      urlValid: false,
      safeUrl: '',
    };
  }
  const ageDays = daysBetweenIsoDates(source.lastVerifiedAt, referenceDate);
  const safeUrl = toSafeOfficialUrl(source.sourceUrl);
  const urlValid = isAllowedOfficialUrl(source.sourceUrl);

  if (source.dataKind === 'illustrative_demo') {
    return {
      effectiveStatus: 'illustrative_demo',
      badgeLabel: FRESHNESS_BADGE.illustrative_demo,
      ageDays,
      isStale: false,
      urlValid,
      safeUrl,
    };
  }

  let effectiveStatus = source.freshnessState || 'unavailable';
  if (effectiveStatus === 'verified') {
    if (ageDays === null || ageDays > GUIDE_META.staleThresholdDays) {
      effectiveStatus = 'outdated';
    } else if (ageDays > GUIDE_META.agingThresholdDays) {
      effectiveStatus = 'aging';
    }
  }

  const isStale =
    effectiveStatus === 'outdated' ||
    effectiveStatus === 'unavailable' ||
    (ageDays !== null && ageDays > GUIDE_META.staleThresholdDays);

  return {
    effectiveStatus,
    badgeLabel: FRESHNESS_BADGE[effectiveStatus] || '[UNAVAILABLE]',
    ageDays,
    isStale,
    urlValid,
    safeUrl,
  };
}

/**
 * Returns all catalog sources enriched with computed freshness metadata.
 */
export function getEvaluatedSources(referenceDate = GUIDE_META.referenceDate) {
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluation: evaluateSourceStatus(source, referenceDate),
  }));
}

/**
 * Compares reported monthly stipend against Rule 11 / G.S.R. 610(E) band WITHOUT
 * issuing a legal determination or payout calculation.
 */
export function evaluateStipendBenchmark({
  pathwayId,
  stipendBandId,
  reportedStipendInr,
}) {
  const band = STIPEND_BANDS.find((b) => b.id === stipendBandId) || STIPEND_BANDS[3];
  const pathway = PATHWAYS.find((p) => p.id === pathwayId) || PATHWAYS[0];

  if (pathway.legallyStatutoryApprentice === false) {
    return {
      applicable: false,
      status: 'not_applicable_unregistered',
      band,
      summary:
        'Rule 11 / G.S.R. 610(E) apprenticeship stipend floors do NOT automatically apply to unregistered trainees, interns, or regular employees. Verify minimum-wage coverage under labour laws instead.',
      conflictNotice:
        'Do not claim statutory apprentice status solely from a company "trainee" label.',
      isBindingCalculation: false,
    };
  }

  const hasAmount =
    reportedStipendInr !== '' &&
    reportedStipendInr !== null &&
    reportedStipendInr !== undefined &&
    Number.isFinite(Number(reportedStipendInr));

  if (!hasAmount) {
    return {
      applicable: true,
      status: 'reference_only',
      band,
      summary: `Reference band (${band.label}): pre-revision floor ₹${band.previousFloorInr.toLocaleString('en-IN')}/mo; G.S.R. 610(E) revised floor ₹${band.revisedFloorInr.toLocaleString('en-IN')}/mo (effective 11 Sep 2025). Enter a monthly figure to compare.`,
      conflictNotice:
        'Older contracts or secondary summaries may reference 2019 rates or state-specific supplements. Always confirm the notification date applicable to your contract on egazette.gov.in / NAPS / NATS.',
      isBindingCalculation: false,
    };
  }

  const amount = Math.round(Number(reportedStipendInr));
  let status = 'at_or_above_revised';
  let summary = `₹${amount.toLocaleString('en-IN')}/mo meets or exceeds the G.S.R. 610(E) reference floor (₹${band.revisedFloorInr.toLocaleString('en-IN')}/mo) for ${band.label}. Verify whether your signed contract promises a higher amount.`;

  if (amount === 0) {
    status = 'non_payment';
    summary = `₹0 reported for a completed training month — potential stipend non-payment relative to the G.S.R. 610(E) reference floor (₹${band.revisedFloorInr.toLocaleString('en-IN')}/mo). Verify attendance approval and DBT status offline.`;
  } else if (amount < band.previousFloorInr) {
    status = 'below_previous_and_revised';
    summary = `₹${amount.toLocaleString('en-IN')}/mo is below BOTH the pre-revision floor (₹${band.previousFloorInr.toLocaleString('en-IN')}/mo) and the G.S.R. 610(E) revised floor (₹${band.revisedFloorInr.toLocaleString('en-IN')}/mo) for ${band.label}.`;
  } else if (amount < band.revisedFloorInr) {
    status = 'between_previous_and_revised';
    summary = `₹${amount.toLocaleString('en-IN')}/mo sits between the pre-revision floor (₹${band.previousFloorInr.toLocaleString('en-IN')}/mo) and the G.S.R. 610(E) revised floor (₹${band.revisedFloorInr.toLocaleString('en-IN')}/mo). Confirm your contract start date and transitional applicability officially.`;
  }

  return {
    applicable: true,
    status,
    reportedAmountInr: amount,
    band,
    summary,
    conflictNotice:
      'Informational comparison only — NOT a binding wage calculation. Conflicting circulars/transitional dates must be verified on egazette.gov.in and your portal contract.',
    isBindingCalculation: false,
  };
}

/**
 * Builds the complete jurisdiction-aware guidance plan for the current form state.
 */
export function resolveGuidancePlan(rawState = {}, { referenceDate = GUIDE_META.referenceDate } = {}) {
  const validation = validateGuideState(rawState);
  const state = validation.normalized;

  const selectedState = STATES.find((s) => s.id === state.stateId) || STATES[0];
  const selectedTier = JURISDICTION_TIERS.find((t) => t.id === state.tierId) || JURISDICTION_TIERS[0];
  const selectedPathway = PATHWAYS.find((p) => p.id === state.pathwayId) || PATHWAYS[0];
  const selectedIssue = ISSUE_CATEGORIES.find((i) => i.id === state.issueCategoryId) || ISSUE_CATEGORIES[0];
  const selectedStatus = STATUS_EXPLANATIONS.find((s) => s.id === state.currentStatusId) || STATUS_EXPLANATIONS[0];

  const isUnregistered = selectedPathway.legallyStatutoryApprentice === false;
  const isStateLinkedUncertain = selectedPathway.legallyStatutoryApprentice === null;
  const bypassLocalDesk = Boolean(state.isRetaliationRisk || state.prefersAnonymousRoute || state.isImmediateSafetyRisk);

  const authorityMatrix = [
    {
      tierId: 'central',
      tierLabel: 'Central (Union / Statutory)',
      authorityName: isUnregistered
        ? 'Ministry of Labour & Employment — SAMADHAN / CLC(C) (Not Apprentices Act)'
        : selectedPathway.id === 'nats_graduate_diploma'
          ? 'Ministry of Education — NATS 2.0 / Central Apprenticeship Adviser & CPGRAMS'
          : 'MSDE / DGT — Apprenticeship India (NAPS) & CPGRAMS',
      roleSummary: isUnregistered
        ? 'Handles wage and workplace disputes for regular/contract employees or misclassified trainees without a statutory apprenticeship contract.'
        : 'Sets statutory rules (Apprentices Act, 1961; Rule 11–13; G.S.R. 610(E)), operates NAPS/NATS 2.0 DBT portals, and hosts central escalation via CPGRAMS.',
      primaryUrl: toSafeOfficialUrl(
        isUnregistered ? 'https://samadhan.labour.gov.in/' : selectedPathway.portalUrl
      ),
      secondaryUrl: toSafeOfficialUrl('https://pgportal.gov.in/'),
      secondaryLabel: 'CPGRAMS (pgportal.gov.in)',
      coverageStatus: 'verified',
      sourceId: isUnregistered
        ? 'src_samadhan'
        : selectedPathway.id === 'nats_graduate_diploma'
          ? 'src_nats'
          : 'src_naps',
    },
    {
      tierId: 'state',
      tierLabel: 'State / UT Directorate',
      authorityName:
        selectedPathway.id === 'nats_graduate_diploma'
          ? selectedState.regionalBoat
          : `${selectedState.rdsdeName} & ${selectedState.stateDeskName}`,
      roleSummary: selectedState.stateNotes,
      primaryUrl: toSafeOfficialUrl(
        selectedPathway.id === 'nats_graduate_diploma'
          ? SOURCE_BY_ID.get(selectedState.sourceIds.find((id) => id.includes('boat') || id.includes('bopt')) || 'src_nats')?.sourceUrl || 'https://nats.education.gov.in/'
          : selectedState.stateDeskUrl
      ),
      secondaryUrl: toSafeOfficialUrl(selectedState.rdsdeUrl),
      secondaryLabel: selectedState.rdsdeName,
      coverageStatus: selectedState.coverageStatus,
      sourceId: selectedState.sourceIds[0] || 'src_dgt',
    },
    {
      tierId: 'district',
      tierLabel: 'District Office / Legal Aid',
      authorityName:
        state.areaType === 'rural'
          ? selectedState.districtRuralDesk
          : selectedState.districtUrbanDesk,
      roleSummary: isUnregistered
        ? 'Consult Assistant Labour Commissioner (if performing regular worker duties) and District Legal Services Authority (DLSA / NALSA 15100) for free legal aid.'
        : 'Provides local apprenticeship facilitation, ITI nodal coordination, and free legal aid via DLSA (15100) for complex or retaliatory disputes.',
      primaryUrl: toSafeOfficialUrl('https://nalsa.gov.in/'),
      secondaryUrl: toSafeOfficialUrl(
        selectedState.coverageStatus === 'unavailable'
          ? 'https://services.india.gov.in/'
          : selectedState.secondaryStateUrl
      ),
      secondaryLabel:
        selectedState.coverageStatus === 'unavailable'
          ? 'National Services Directory'
          : 'State / Central Portal Directory',
      coverageStatus:
        selectedState.coverageStatus === 'unavailable' ? 'unavailable' : 'incomplete',
      sourceId: 'src_nalsa',
    },
    {
      tierId: 'local_body',
      tierLabel: 'Local Body / Establishment / ITI Desk',
      authorityName: bypassLocalDesk
        ? 'Bypass direct employer desk — use ITI Nodal Officer / DLSA (15100) / Official Portal'
        : 'Establishment HR / Apprenticeship Coordinator, TPA (if engaged), & Municipal/Block Facilitation Cell',
      roleSummary: bypassLocalDesk
        ? 'Retaliation risk, anonymity preference, or safety concern selected: avoid direct confrontation at the workplace desk and route through safer external authorities.'
        : state.areaType === 'rural'
          ? 'Coordinate with your establishment mentor/TPA and, where needed, the local Block Development / nearest Government ITI facilitation desk for documentation guidance.'
          : 'Start with a polite, dated written request to HR/TPA/Coordinator (or municipal/ITI facilitation centre) before escalating formally.',
      primaryUrl: toSafeOfficialUrl(selectedPathway.portalUrl),
      secondaryUrl: toSafeOfficialUrl('https://cybercrime.gov.in/'),
      secondaryLabel: 'Cyber Crime Portal (1930)',
      coverageStatus: bypassLocalDesk ? 'verified' : 'incomplete',
      sourceId: 'src_naps',
    },
  ];

  // Point-of-use sources enriched with evaluation
  const sourceIdSet = new Set([
    'src_naps',
    'src_nats',
    'src_gsr_610e',
    'src_india_code',
    'src_cpgrams',
    'src_nalsa',
    'src_cybercrime',
    ...selectedState.sourceIds,
  ]);
  if (isUnregistered || isStateLinkedUncertain) sourceIdSet.add('src_samadhan');
  if (selectedIssue.id === 'below_minimum_stipend' || selectedIssue.id === 'dbt_share_gap') {
    sourceIdSet.add('src_rti_online');
  }
  const relevantSources = [...sourceIdSet]
    .map((id) => SOURCE_BY_ID.get(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      evaluation: evaluateSourceStatus(source, referenceDate),
    }));

  // Tailored documents
  const docIds = new Set(selectedIssue.primaryDocs);
  if (state.isUnder18) docIds.add('doc_shift_incident_log');
  if (!state.hasWrittenRequestTrail && !bypassLocalDesk) docIds.add('doc_written_request');
  if (isUnregistered) docIds.add('doc_offer_letter_note');
  const tailoredDocuments = [...docIds]
    .map((id) => DOC_BY_ID.get(id))
    .filter(Boolean);

  // Safe escalation ladder
  const escalationIds = [];
  if (state.isImmediateSafetyRisk || state.isUnder18 || selectedIssue.id === 'hours_safety_harassment') {
    escalationIds.push('emergency_first');
  }
  if (state.askedForFeeOrOtp) {
    escalationIds.push('cyber_fraud_if_fee_scam');
  }
  for (const id of selectedIssue.safeEscalationKeys) {
    if (id === 'local_payroll' && bypassLocalDesk) continue;
    if (id === 'labour_samadhan_if_non_apprentice' && !isUnregistered && !isStateLinkedUncertain) continue;
    if (!escalationIds.includes(id)) escalationIds.push(id);
  }
  if (isUnregistered && !escalationIds.includes('labour_samadhan_if_non_apprentice')) {
    escalationIds.push('labour_samadhan_if_non_apprentice');
  }
  if (bypassLocalDesk && !escalationIds.includes('nalsa_aid')) {
    escalationIds.push('nalsa_aid');
  }

  const safeEscalationSteps = escalationIds
    .map((id) => ESCALATION_BY_ID.get(id))
    .filter(Boolean)
    .map((step) => {
      const src = SOURCE_BY_ID.get(step.sourceId);
      return {
        ...step,
        source: src
          ? { ...src, evaluation: evaluateSourceStatus(src, referenceDate) }
          : null,
      };
    });

  // Process stages annotated for context
  const processStages = PROCESS_STAGES.map((stage) => ({
    ...stage,
    isSkippedForSafety: stage.id === 'stage_written_request' && bypassLocalDesk,
    isActiveFocus: stage.tier === state.tierId,
  }));

  // Stipend benchmark check
  const stipendBenchmark = evaluateStipendBenchmark({
    pathwayId: state.pathwayId,
    stipendBandId: state.stipendBandId,
    reportedStipendInr: state.reportedStipendInr,
  });

  // Transparent data-quality alerts
  const dataQualityAlerts = [];
  if (selectedState.coverageStatus === 'unavailable') {
    dataQualityAlerts.push({
      kind: 'unavailable',
      badge: '[UNAVAILABLE]',
      message:
        'State/UT-specific grievance contacts are not mapped locally for this selection. Using verified national directories (NAPS, NATS 2.0, DGT, CPGRAMS, services.india.gov.in).',
    });
  }
  if (selectedState.coverageStatus === 'incomplete') {
    dataQualityAlerts.push({
      kind: 'incomplete',
      badge: '[INCOMPLETE]',
      message: `${selectedState.name}: direct state apprenticeship grievance URL or uniform SLA timelines are not verified in this summary. Cross-check on DGT / NAPS / NATS / CPGRAMS.`,
    });
  }
  if (isStateLinkedUncertain) {
    dataQualityAlerts.push({
      kind: 'incomplete',
      badge: '[INCOMPLETE]',
      message:
        'State-linked skill schemes may or may not fall under the Apprentices Act, 1961. Confirm whether your contract holds a statutory NAPS/NATS registration number.',
    });
  }
  if (selectedIssue.id === 'below_minimum_stipend' || state.reportedStipendInr !== '') {
    dataQualityAlerts.push({
      kind: 'conflicting',
      badge: '[CONFLICT]',
      message:
        'Published summaries vary between older 2019 stipend floors (₹5,000–₹9,000), minimum-wage-percentage wording, and G.S.R. 610(E) (₹6,800–₹12,300 effective 11 Sep 2025). Verify your contract start date and official Gazette notice.',
    });
  }
  if (relevantSources.some((s) => s.evaluation.effectiveStatus === 'outdated')) {
    dataQualityAlerts.push({
      kind: 'outdated',
      badge: '[OUTDATED]',
      message:
        'One or more historical references are older than 180 days and are flagged [OUTDATED]. Verify current notices on the official portal.',
    });
  }

  return {
    meta: GUIDE_META,
    validationWarnings: validation.warnings,
    normalizedState: state,
    selectedState,
    selectedTier,
    selectedPathway,
    selectedIssue,
    selectedStatus,
    bypassLocalDesk,
    isUnregistered,
    authorityMatrix,
    tailoredDocuments,
    processStages,
    safeEscalationSteps,
    stipendBenchmark,
    relevantSources,
    dataQualityAlerts,
    urgentHelplines: URGENT_HELPLINES,
    guarantees: {
      isGovernmentService: false,
      deliversOrApprovesService: false,
      issuesLegalDetermination: false,
      guaranteesOutcome: false,
      neverImpliesAllTraineesAreApprentices: true,
    },
  };
}

/**
 * Generates privacy-safe, redacted local export content (`txt`, `json`, or `csv`).
 */
export function buildRedactedExport(plan, rawState = {}, format = 'txt') {
  const safeNotes = redactSensitiveText(rawState?.notes || '', { max: 800 });
  const generatedAt = GUIDE_META.referenceDate;

  if (format === 'json') {
    return JSON.stringify(
      {
        tool: GUIDE_META.title,
        issueNumber: GUIDE_META.issueNumber,
        generatedDate: generatedAt,
        catalogRuleVersion: GUIDE_META.catalogRuleVersion,
        disclaimer: GUIDE_META.scopeStatement,
        nonDeliveryNotice: GUIDE_META.nonDeliveryNotice,
        sentToServer: false,
        selections: {
          state: plan.selectedState.name,
          areaType: plan.normalizedState.areaType,
          tierFocus: plan.selectedTier.label,
          pathway: plan.selectedPathway.label,
          issueCategory: plan.selectedIssue.label,
          currentStatus: plan.selectedStatus.label,
          bypassLocalDesk: plan.bypassLocalDesk,
        },
        authorities: plan.authorityMatrix.map((a) => ({
          tier: a.tierLabel,
          authority: a.authorityName,
          url: stripSensitiveUrlParts(a.primaryUrl),
          coverageStatus: a.coverageStatus,
        })),
        checklistDocuments: plan.tailoredDocuments.map((d) => ({
          label: d.label,
          stage: d.stage,
          minimizationNote: d.minimizationNote,
        })),
        dataQualityAlerts: plan.dataQualityAlerts.map((a) => `${a.badge} ${a.message}`),
        stipendBenchmark: {
          applicable: plan.stipendBenchmark.applicable,
          status: plan.stipendBenchmark.status,
          summary: plan.stipendBenchmark.summary,
          isBindingCalculation: false,
        },
        redactedPersonalNotes: safeNotes,
      },
      null,
      2
    );
  }

  if (format === 'csv') {
    const header = ['Tier', 'Authority', 'Coverage', 'Official URL', 'Role Summary']
      .map(neutralizeCsvCell)
      .join(',');
    const rows = plan.authorityMatrix.map((a) =>
      [a.tierLabel, a.authorityName, a.coverageStatus, stripSensitiveUrlParts(a.primaryUrl), a.roleSummary]
        .map(neutralizeCsvCell)
        .join(',')
    );
    return [header, ...rows].join('\n');
  }

  const lines = [
    `${GUIDE_META.title} (Civic Help Setu — #${GUIDE_META.issueNumber})`,
    `Reference Date: ${generatedAt} | Rule Version: ${GUIDE_META.catalogRuleVersion}`,
    `DISCLAIMER: ${GUIDE_META.scopeStatement}`,
    `${GUIDE_META.nonDeliveryNotice}`,
    '',
    `State/UT: ${plan.selectedState.name} (${plan.normalizedState.areaType})`,
    `Pathway: ${plan.selectedPathway.label}`,
    `Issue: ${plan.selectedIssue.label}`,
    `Current Status: ${plan.selectedStatus.label}`,
    `Local Desk Bypass (Retaliation/Safety): ${plan.bypassLocalDesk ? 'YES' : 'NO'}`,
    '',
    '--- Four-Tier Authority Matrix ---',
    ...plan.authorityMatrix.map(
      (a) => `[${a.tierLabel}] ${a.authorityName} (${a.coverageStatus})\n  URL: ${stripSensitiveUrlParts(a.primaryUrl) || 'Verify on official portal'}`
    ),
    '',
    '--- Stipend Reference Note (Non-Binding) ---',
    plan.stipendBenchmark.summary,
    plan.stipendBenchmark.conflictNotice,
    '',
    '--- Document Preparation Checklist (Offline Only) ---',
    ...plan.tailoredDocuments.map((d, i) => `${i + 1}. ${d.label} — ${d.minimizationNote}`),
    '',
    '--- Safe Escalation Steps ---',
    ...plan.safeEscalationSteps.map((s, i) => `${i + 1}. ${s.title}: ${s.action}`),
    '',
    '--- Data Quality Alerts ---',
    ...(plan.dataQualityAlerts.length > 0
      ? plan.dataQualityAlerts.map((a) => `${a.badge} ${a.message}`)
      : ['No active degraded-data warnings for this selection.']),
  ];
  if (safeNotes) {
    lines.push('', '--- Redacted Notes (Local Only) ---', safeNotes);
  }
  lines.push('', 'NOT SENT: This file was generated locally in your browser.');
  return lines.join('\n');
}

/**
 * Validates and builds an UNSENT local JSON correction-report draft.
 * Blocks any input containing personal data / IDs / credentials WITHOUT echoing raw values.
 */
export function buildCorrectionReportDraft(input = {}) {
  const structural = validateCorrectionInput(input);
  if (!structural.valid) {
    return { ok: false, blockedForPrivacy: false, errors: structural.errors, draft: null };
  }

  const fieldsToScan = [input.scope, input.officialUrl, input.summary];
  if (fieldsToScan.some((val) => typeof val === 'string' && containsSensitiveData(val))) {
    return {
      ok: false,
      blockedForPrivacy: true,
      errors: [
        'Draft blocked: text appears to include personal data, contact info, bank/UPI/IFSC details, credentials, or contract/complaint IDs. Remove sensitive values before generating a draft.',
      ],
      draft: null,
    };
  }

  const cleanUrl = input.officialUrl ? stripSensitiveUrlParts(toSafeOfficialUrl(input.officialUrl)) : null;

  return {
    ok: true,
    blockedForPrivacy: false,
    errors: [],
    draft: {
      schemaVersion: '1.0.0',
      issueNumber: GUIDE_META.issueNumber,
      catalogRuleVersion: GUIDE_META.catalogRuleVersion,
      createdDate: GUIDE_META.referenceDate,
      sent: false,
      issueType: input.issueType.trim(),
      scope: redactSensitiveText(input.scope.trim(), { max: 140 }),
      officialUrl: cleanUrl,
      summary: redactSensitiveText(input.summary.trim(), { max: 1200 }),
      submissionNote:
        'Unsent local draft. Submit verified corrections via a GitHub issue or pull request updating src/features/apprenticeshipStipendContractGrievance/catalog.js.',
    },
  };
}
