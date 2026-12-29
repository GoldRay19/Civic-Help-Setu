/**
 * @file engine.js
 * @description Pure, deterministic engine for freshness evaluation, local admin
 * override merging, jurisdiction-aware routing, portal-vs-employer separation,
 * stipend benchmark checking, redacted escalation brief generation, gap report
 * drafting, and OWASP CWE-1236 formula-safe CSV audit export (#7300).
 */

import {
  EVIDENCE_ITEMS,
  LIFECYCLE_TRACKS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  PROVIDER_TYPES,
  STATE_PROFILES,
  STATUTORY_STATUSES,
  STIPEND_BANDS,
  URGENT_HELPLINES,
} from './catalog.js';
import {
  detectSensitiveInput,
  escapeCsvCell,
  redactFreeText,
  sanitizeExportUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateAdminOverrideInput,
  validateFollowUpEntry,
  validateGapReportInput,
  validateStipendCheckInput,
} from './schema.js';

/**
 * Merges base catalog sources with validated local-admin overrides.
 */
export function mergeSourcesWithOverrides(adminOverrides = {}) {
  const overrides = adminOverrides && typeof adminOverrides === 'object' ? adminOverrides : {};
  return OFFICIAL_SOURCES.map((src) => {
    const override = overrides[src.id];
    if (!override || typeof override !== 'object') {
      return { ...src, isLocallyOverridden: false };
    }
    return {
      ...src,
      authority: override.authority ?? src.authority,
      jurisdiction: override.jurisdiction ?? src.jurisdiction,
      ruleVersion: override.ruleVersion ?? src.ruleVersion,
      freshnessState: override.freshnessState ?? src.freshnessState,
      sourceUrl: override.sourceUrl !== undefined ? override.sourceUrl : src.sourceUrl,
      lastVerifiedDate: override.lastVerifiedDate !== undefined ? override.lastVerifiedDate : src.lastVerifiedDate,
      expiresOn: override.expiresOn !== undefined ? override.expiresOn : src.expiresOn,
      notes: override.notes ?? src.notes,
      isLocallyOverridden: true,
      updatedByLabel: override.actorLabel || 'Local Reviewer',
      updatedAt: override.updatedAt || null,
    };
  });
}

/**
 * Evaluates effective freshness status for a source record against referenceDate.
 * Automatically promotes expired dates to `expired`, >180d verified records to
 * `stale`, and >90d verified records to `aging`.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', ageDays: null, isExpired: false, isOverridden: false };
  }
  const explicitStatus = source.freshnessState || 'unavailable';
  const ageDays = source.lastVerifiedDate ? daysBetweenIsoDates(source.lastVerifiedDate, refDate) : null;
  const isExpired = Boolean(
    explicitStatus === 'expired' ||
      (source.expiresOn && isValidIsoDate(source.expiresOn) && daysBetweenIsoDates(source.expiresOn, refDate) > 0)
  );

  if (isExpired) {
    return { status: 'expired', ageDays, isExpired: true, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  if (explicitStatus === 'unavailable') {
    return { status: 'unavailable', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  if (explicitStatus === 'missing') {
    return { status: 'missing', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  if (explicitStatus === 'conflicting') {
    return { status: 'conflicting', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  if (explicitStatus === 'stale' || (ageDays !== null && ageDays > FRESHNESS_THRESHOLDS.staleDays)) {
    return { status: 'stale', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  if (explicitStatus === 'aging' || (ageDays !== null && ageDays > FRESHNESS_THRESHOLDS.agingDays)) {
    return { status: 'aging', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  if (!source.sourceUrl && explicitStatus === 'verified') {
    return { status: 'missing', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
  }
  return { status: 'verified', ageDays, isExpired: false, isOverridden: Boolean(source.isLocallyOverridden) };
}

export function getEvaluatedSources(adminOverrides = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  return mergeSourcesWithOverrides(adminOverrides).map((src) => {
    const freshness = evaluateSourceFreshness(src, referenceDate);
    return {
      ...src,
      effectiveStatus: freshness.status,
      ageDays: freshness.ageDays,
      isExpired: freshness.isExpired,
      safeUrl: sanitizeExportUrl(src.sourceUrl),
    };
  });
}

export function computeFreshnessKpis(evaluatedSources = []) {
  const counts = {
    total: evaluatedSources.length,
    verified: 0,
    aging: 0,
    stale: 0,
    conflicting: 0,
    missing: 0,
    expired: 0,
    unavailable: 0,
    overridden: 0,
  };
  for (const src of evaluatedSources) {
    if (Object.hasOwn(counts, src.effectiveStatus)) {
      counts[src.effectiveStatus] += 1;
    }
    if (src.isLocallyOverridden) counts.overridden += 1;
  }
  return counts;
}

/**
 * Pure jurisdiction-aware routing engine separating portal processes from
 * employer/provider obligations and surfacing transparent source warnings.
 */
export function resolveNavigatorPlan({
  trackId = 'stipend_discrepancy',
  statusId = 'naps_designated',
  stateId = 'maharashtra',
  providerType = 'employer_direct',
  areaType = 'urban',
  flags = {},
  adminOverrides = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const evaluatedSources = getEvaluatedSources(adminOverrides, referenceDate);
  const sourceById = new Map(evaluatedSources.map((s) => [s.id, s]));

  const track = LIFECYCLE_TRACKS.find((t) => t.id === trackId) || LIFECYCLE_TRACKS[2];
  const status = STATUTORY_STATUSES.find((s) => s.id === statusId) || STATUTORY_STATUSES[0];
  const state = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const provider = PROVIDER_TYPES.find((p) => p.id === providerType) || PROVIDER_TYPES[0];
  const isRural = areaType === 'rural';

  const safeFlags = {
    safetyRisk: Boolean(flags.safetyRisk),
    minorUnder18: Boolean(flags.minorUnder18),
    retaliationRisk: Boolean(flags.retaliationRisk),
    feeOrOtpScam: Boolean(flags.feeOrOtpScam),
    stipendUnpaidOrDelayed: Boolean(flags.stipendUnpaidOrDelayed),
  };

  const enrichWithSource = (item) => ({
    ...item,
    source: sourceById.get(item.sourceId) || sourceById.get('src_live_status_unavailable'),
  });

  // Build four-tier jurisdiction-aware authority matrix
  const isUnregistered = status.id === 'unregistered_or_employee';
  const isNats = status.id === 'nats_graduate_diploma';
  const isStateLinked = status.id === 'state_linked_scheme';

  const authorityMatrix = [
    {
      tier: 'local_body',
      tierLabel: isRural ? 'Local / Establishment / Block Desk' : 'Local / Establishment / Municipal Desk',
      authority: safeFlags.retaliationRisk
        ? 'Bypass direct HR/provider confrontation (retaliation risk flagged)'
        : `${provider.label} — HR / Apprenticeship Coordinator`,
      action: safeFlags.retaliationRisk
        ? 'Proceed directly to external statutory authority or DLSA (15100) without risking retaliation.'
        : 'Send a neutral, dated written reconciliation note (no Aadhaar/OTP/bank IDs needed in this tool).',
      source: sourceById.get(isNats ? 'src_nats' : 'src_naps'),
      bypassed: safeFlags.retaliationRisk,
    },
    {
      tier: 'district',
      tierLabel: 'District Office / Legal Aid',
      authority: isRural ? state.districtRuralDesk : state.districtUrbanDesk,
      action: isUnregistered
        ? 'Approach District Labour Office / DLSA (15100) for regular-worker wage or misclassification review.'
        : 'Coordinate with ITI Nodal Principal, District Skill Office, or DLSA (15100) for free legal guidance.',
      source: sourceById.get('src_nalsa'),
      bypassed: false,
    },
    {
      tier: 'state',
      tierLabel: isNats ? 'Regional BOAT / BOPT Board (NATS)' : 'State / Regional Directorate (RDSDE / SAA)',
      authority: isUnregistered
        ? 'Jurisdictional State Labour Commissioner Desk (NOT Apprenticeship Adviser)'
        : isNats
          ? state.boatName
          : isStateLinked
            ? state.stateDeskName
            : state.rdsdeName,
      action: isUnregistered
        ? 'Use Labour Commissioner / SAMADHAN because unregistered trainees are generally outside Apprenticeship Adviser jurisdiction.'
        : isNats
          ? 'Escalate NATS 2.0 contract, DBT, stipend, or CoP issues to the assigned regional BOAT/BOPT.'
          : 'Escalate NAPS contract, stipend, BTP/TPA, or NAC issues to RDSDE / State Apprenticeship Adviser.',
      source: sourceById.get(
        isUnregistered
          ? 'src_samadhan'
          : isNats
            ? state.boatSourceId
            : isStateLinked
              ? state.stateDeskSourceId
              : state.rdsdeSourceId
      ),
      bypassed: false,
    },
    {
      tier: 'central',
      tierLabel: 'Central Escalation / Statutory Portal',
      authority: isUnregistered
        ? 'SAMADHAN Portal (samadhan.labour.gov.in) & CPGRAMS'
        : 'CPGRAMS (pgportal.gov.in) & RTI Online (rtionline.gov.in)',
      action: isUnregistered
        ? 'File worker wage/misclassification complaint via SAMADHAN; use CPGRAMS for central public-authority delay.'
        : 'Escalate unresolved regional complaints to MSDE/DGT (NAPS) or MoE (NATS) via CPGRAMS; use RTI for circular/record status.',
      source: sourceById.get(isUnregistered ? 'src_samadhan' : 'src_cpgrams'),
      bypassed: false,
    },
  ];

  // Build evidence-based escalation ladder
  const escalationSteps = [];
  if (safeFlags.safetyRisk || safeFlags.minorUnder18) {
    escalationSteps.push({
      priority: 'urgent',
      stepTitle: 'Call 112 (Emergency) / 1098 (Under-18 Childline) Immediately',
      detail:
        'Immediate safety hazard, injury, coercion, or minor late-shift/exploitation bypasses normal portal timelines. Ensure safety first before filing administrative paperwork.',
      source: sourceById.get('src_nalsa'),
    });
  }
  if (safeFlags.feeOrOtpScam) {
    escalationSteps.push({
      priority: 'urgent',
      stepTitle: 'Report Fee / OTP / Fake DBT Scam to 1930 & cybercrime.gov.in',
      detail:
        'Official NAPS and NATS 2.0 candidate registration is ₹0. Do not transfer money, share OTPs, or hand over original certificates to intermediaries.',
      source: sourceById.get('src_cybercrime'),
    });
  }
  if (!safeFlags.retaliationRisk) {
    escalationSteps.push({
      priority: 'standard',
      stepTitle: `Step 1 — Dated Written Clarification to ${provider.label}`,
      detail:
        'Keep the note neutral and factual: reference month, contracted rule/clause, and ask for a written resolution date.',
      source: sourceById.get(status.primaryPortalSourceId),
    });
  } else {
    escalationSteps.push({
      priority: 'warning',
      stepTitle: 'Step 1 Bypassed — Retaliation / Coercion Risk Flagged',
      detail:
        'Skipping direct confrontation with the employer/provider. Proceed straight to statutory authorities and free legal aid (15100).',
      source: sourceById.get('src_nalsa'),
    });
  }
  escalationSteps.push({
    priority: 'standard',
    stepTitle: isUnregistered
      ? 'Step 2 — Labour Commissioner / SAMADHAN Portal'
      : isNats
        ? `Step 2 — NATS 2.0 Portal & ${state.boatName}`
        : `Step 2 — NAPS Portal & ${state.rdsdeName}`,
    detail: isUnregistered
      ? 'Because no registered statutory apprenticeship contract applies, raise wage or misclassification claims under labour channels.'
      : 'Submit your offline-organized evidence pack through the statutory portal and track the acknowledgement privately.',
    source: sourceById.get(
      isUnregistered ? 'src_samadhan' : isNats ? state.boatSourceId : state.rdsdeSourceId
    ),
  });
  escalationSteps.push({
    priority: 'standard',
    stepTitle: 'Step 3 — District Legal Services Authority (DLSA / NALSA 15100)',
    detail:
      'Seek free legal guidance if eligible — especially for withheld certificates, forced resignations, or contested statutory status.',
    source: sourceById.get('src_nalsa'),
  });
  escalationSteps.push({
    priority: 'standard',
    stepTitle: 'Step 4 — CPGRAMS (pgportal.gov.in) / RTI Online (rtionline.gov.in)',
    detail:
      'Use CPGRAMS if the regional authority does not resolve the complaint, and RTI Online strictly for public-record or circular clarification.',
    source: sourceById.get('src_cpgrams'),
  });

  // Collect relevant track & edge-case sources
  const trackSourceIds = Array.from(
    new Set([
      ...track.sourceIds,
      status.primaryPortalSourceId,
      state.rdsdeSourceId,
      state.stateDeskSourceId,
      state.boatSourceId,
      'src_live_status_unavailable',
    ])
  );
  const relevantSources = trackSourceIds
    .map((id) => sourceById.get(id))
    .filter(Boolean);

  // Transparent data-quality alerts (never hide stale, conflicting, missing, expired, unavailable)
  const transparencyAlerts = [];
  if (state.coverage === 'missing') {
    transparencyAlerts.push({
      status: 'missing',
      title: `Partial State Mapping for ${state.name} (${state.code})`,
      message: state.note,
    });
  }
  if (state.coverage === 'unavailable') {
    transparencyAlerts.push({
      status: 'unavailable',
      title: 'Unmapped State / UT Fallback Active',
      message: state.note,
    });
  }
  for (const src of relevantSources) {
    if (['conflicting', 'stale', 'expired'].includes(src.effectiveStatus)) {
      transparencyAlerts.push({
        status: src.effectiveStatus,
        title: `${src.title} (${src.ruleVersion})`,
        message: src.notes,
      });
    }
  }

  const evidenceChecklist = track.evidenceIds
    .map((id) => EVIDENCE_ITEMS.find((item) => item.id === id))
    .filter(Boolean);

  return {
    meta: NAVIGATOR_META,
    referenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    track,
    status,
    state,
    provider,
    areaType: isRural ? 'rural' : 'urban',
    flags: safeFlags,
    portalProcess: track.portalProcess.map(enrichWithSource),
    employerObligations: track.employerObligations.map(enrichWithSource),
    eligibilityRules: track.eligibilityRules.map(enrichWithSource),
    fees: track.fees.map(enrichWithSource),
    deadlines: track.deadlines.map(enrichWithSource),
    authorityMatrix,
    escalationSteps,
    evidenceChecklist,
    relevantSources,
    transparencyAlerts,
    helplines: URGENT_HELPLINES,
    disclaimer:
      'Independent informational platform only — NOT a government portal, legal adjudication, or live status check.',
    neverClaimsLiveStatus: true,
    neverImpliesAllTraineesAreApprentices: true,
  };
}

/**
 * Compares a reported monthly stipend against Rule 11 legacy (2019) and
 * G.S.R. 610(E) (Sep 2025) reference bands WITHOUT issuing binding calculations.
 */
export function evaluateStipendReference({
  bandId = 'iti_certificate',
  statusId = 'naps_designated',
  monthlyPaidInr,
  sanctionedLeaveDeducted = 0,
} = {}) {
  const check = validateStipendCheckInput({ monthlyPaidInr, sanctionedLeaveDeducted });
  if (!check.valid) {
    return { valid: false, errors: check.errors, result: null };
  }
  const band = STIPEND_BANDS.find((b) => b.id === bandId) || STIPEND_BANDS[3];
  const isUnregistered = statusId === 'unregistered_or_employee';
  const paid = check.value.monthlyPaidInr;
  const leaveDeducted = check.value.sanctionedLeaveDeducted;

  const belowLegacy2019 = paid < band.legacy2019Inr;
  const belowGsr610e = paid < band.gsr610eInr;
  const gapVsGsr610e = Math.max(0, band.gsr610eInr - paid);
  const gapVsLegacy2019 = Math.max(0, band.legacy2019Inr - paid);

  let findingCode = 'meets_reference_floors';
  let summary = 'Reported amount meets or exceeds the G.S.R. 610(E) reference floor (verify your exact contract clause and attendance days).';

  if (isUnregistered) {
    findingCode = 'non_apprentice_scope';
    summary =
      'Rule 11 / G.S.R. 610(E) apprenticeship stipend floors apply to registered statutory apprentices — NOT automatically to unregistered interns or regular employees. Verify state minimum wages / Labour Commissioner guidance instead.';
  } else if (belowLegacy2019) {
    findingCode = 'below_both_floors';
    summary = `Reported ₹${paid.toLocaleString('en-IN')}/month is below BOTH the legacy 2019 floor (₹${band.legacy2019Inr.toLocaleString('en-IN')}) and G.S.R. 610(E) floor (₹${band.gsr610eInr.toLocaleString('en-IN')}).`;
  } else if (belowGsr610e) {
    findingCode = 'below_gsr_610e';
    summary = `Reported ₹${paid.toLocaleString('en-IN')}/month meets the older 2019 band (₹${band.legacy2019Inr.toLocaleString('en-IN')}) but is ₹${gapVsGsr610e.toLocaleString('en-IN')} below G.S.R. 610(E) (₹${band.gsr610eInr.toLocaleString('en-IN')}, effective 11 Sep 2025). Verify your contract date and applicable transition circular.`;
  }

  return {
    valid: true,
    errors: {},
    result: {
      band,
      paid,
      leaveDeducted,
      leaveDeductionWarning:
        !isUnregistered && leaveDeducted > 0
          ? `Rule 13 / Rule 11 prohibit deducting stipend for sanctioned casual or medical leave (${leaveDeducted} day(s) reported). Confirm leave approval records offline.`
          : null,
      findingCode,
      gapVsGsr610e: isUnregistered ? 0 : gapVsGsr610e,
      gapVsLegacy2019: isUnregistered ? 0 : gapVsLegacy2019,
      summary,
      isBindingCalculation: false,
      sourceId: 'src_gsr_610e',
    },
  };
}

/**
 * Generates a redacted, local-only plain-text escalation brief.
 */
export function buildEscalationBrief({
  plan,
  checkedEvidenceIds = [],
  summaryNote = '',
} = {}) {
  const safePlan = plan || resolveNavigatorPlan();
  const sensitiveCategories = detectSensitiveInput(summaryNote);
  const redactedNote = redactFreeText(summaryNote, { max: 800 });
  const checkedSet = new Set(Array.isArray(checkedEvidenceIds) ? checkedEvidenceIds : []);
  const evidenceLines = safePlan.evidenceChecklist.map(
    (item) => `- [${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label} (${item.stage})`
  );

  const portalLines = safePlan.portalProcess.map((p, idx) => `  ${idx + 1}. ${p.step}`);
  const employerLines = safePlan.employerObligations.map((o, idx) => `  ${idx + 1}. ${o.obligation}`);
  const escalationLines = safePlan.escalationSteps.map((s) => `- ${s.stepTitle}: ${s.detail}`);

  const lines = [
    'APPRENTICESHIP GRIEVANCE & CLARIFICATION BRIEF (UNSENT LOCAL DRAFT)',
    'Generated by Civic Help Setu (Independent Informational Platform — NOT a Government Submission)',
    `Reference Date: ${safePlan.referenceDate} | Catalog Version: ${safePlan.meta.ruleVersion}`,
    '',
    `Lifecycle Track: ${safePlan.track.title}`,
    `Statutory Status: ${safePlan.status.label}`,
    `Jurisdiction: ${safePlan.state.name} (${safePlan.state.code}) — ${safePlan.areaType}`,
    `Provider Type: ${safePlan.provider.label}`,
    '',
    'Factual Summary (Redacted):',
    redactedNote || '(Add a brief non-PII summary before using this draft externally.)',
    '',
    'Portal Process Checkpoints:',
    ...portalLines,
    '',
    'Employer / Provider Obligations:',
    ...employerLines,
    '',
    'Evidence Readiness (Kept Offline — Never Upload PII Here):',
    ...evidenceLines,
    '',
    'Recommended Escalation Ladder:',
    ...escalationLines,
    '',
    'Note: Verify live status directly on official HTTPS portals (NAPS, NATS 2.0, BOAT/BOPT, RDSDE, or CPGRAMS).',
  ];

  return {
    text: lines.join('\n'),
    redactedNote,
    sensitiveCategories,
    hadSensitiveWarning: sensitiveCategories.length > 0,
  };
}

/**
 * Validates and builds an unsent local citizen data-gap report queued for
 * the local Administrator Maintenance Console. Never echoes raw PII.
 */
export function buildGapReport(input = {}) {
  const validation = validateGapReportInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, sensitiveCategories: [], report: null };
  }
  const combined = `${input.scopeLabel ?? ''} ${input.summary ?? ''}`;
  const sensitiveCategories = detectSensitiveInput(combined);
  if (sensitiveCategories.length > 0) {
    return {
      valid: false,
      errors: {
        summary: `Sensitive personal data detected (${sensitiveCategories.join(', ')}). Remove personal identifiers before submitting a local gap report.`,
      },
      sensitiveCategories,
      report: null,
    };
  }
  const cleanUrl = sanitizeExportUrl(input.officialUrl || '');
  const nowIso = new Date().toISOString().slice(0, 10);
  return {
    valid: true,
    errors: {},
    sensitiveCategories: [],
    report: {
      id: `gap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      reportType: input.reportType,
      scopeLabel: redactFreeText(input.scopeLabel, { max: 160, multiline: false }),
      summary: redactFreeText(input.summary, { max: 1200 }),
      officialUrl: cleanUrl || null,
      status: 'open',
      reviewerNote: '',
      createdAt: isValidIsoDate(nowIso) ? nowIso : DEFAULT_REFERENCE_DATE,
    },
  };
}

/**
 * Validates and constructs a local-only follow-up log entry.
 */
export function buildFollowUpEntry(input = {}) {
  const validation = validateFollowUpEntry(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, entry: null };
  }
  return {
    valid: true,
    errors: {},
    entry: {
      id: `fu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actionDate: input.actionDate.trim(),
      channel: redactFreeText(input.channel, { max: 120, multiline: false }),
      status: input.status,
      note: redactFreeText(input.note, { max: 600 }),
      nextFollowUpDate: input.nextFollowUpDate?.trim() || null,
    },
  };
}

/**
 * Validates and builds a local administrator override + audit log entry.
 */
export function applyAdminOverride(currentOverrides = {}, currentLog = [], input = {}) {
  const validation = validateAdminOverrideInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, adminOverrides: currentOverrides, adminAuditLog: currentLog };
  }
  const sensitiveInNotes = detectSensitiveInput(`${input.notes ?? ''} ${input.actorLabel ?? ''}`);
  if (sensitiveInNotes.length > 0) {
    return {
      valid: false,
      errors: {
        notes: `Remove personal identifiers (${sensitiveInNotes.join(', ')}) from maintainer notes.`,
      },
      adminOverrides: currentOverrides,
      adminAuditLog: currentLog,
    };
  }
  const targetExists = OFFICIAL_SOURCES.some((s) => s.id === input.sourceId);
  if (!targetExists) {
    return {
      valid: false,
      errors: { sourceId: 'Selected source ID does not exist in the catalog.' },
      adminOverrides: currentOverrides,
      adminAuditLog: currentLog,
    };
  }
  const updatedAt = new Date().toISOString();
  const nextOverride = {
    sourceId: input.sourceId,
    authority: redactFreeText(input.authority, { max: 180, multiline: false }),
    jurisdiction: redactFreeText(input.jurisdiction, { max: 160, multiline: false }),
    ruleVersion: redactFreeText(input.ruleVersion, { max: 120, multiline: false }),
    freshnessState: input.freshnessState,
    sourceUrl: input.sourceUrl?.trim() ? sanitizeExportUrl(input.sourceUrl) : null,
    lastVerifiedDate: input.lastVerifiedDate?.trim() || null,
    expiresOn: input.expiresOn?.trim() || null,
    notes: redactFreeText(input.notes, { max: 800 }),
    actorLabel: redactFreeText(input.actorLabel, { max: 80, multiline: false }),
    updatedAt,
  };
  const nextOverrides = {
    ...currentOverrides,
    [input.sourceId]: nextOverride,
  };
  const logEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: updatedAt,
    actorLabel: nextOverride.actorLabel,
    action: 'override_saved',
    targetId: input.sourceId,
    summary: `Status=${nextOverride.freshnessState}; Version=${nextOverride.ruleVersion}`,
  };
  return {
    valid: true,
    errors: {},
    adminOverrides: nextOverrides,
    adminAuditLog: [logEntry, ...currentLog].slice(0, 100),
  };
}

/**
 * Generates an OWASP CWE-1236 formula-safe CSV audit export for sources and audit events.
 */
export function buildSourcesAuditCsv(evaluatedSources = []) {
  const headers = [
    'Source ID',
    'Title',
    'Authority',
    'Jurisdiction',
    'Effective Status',
    'Last Verified',
    'Expires On',
    'Rule Version',
    'HTTPS URL',
    'Locally Overridden',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const src of evaluatedSources) {
    rows.push(
      [
        src.id,
        src.title,
        src.authority,
        src.jurisdiction,
        src.effectiveStatus,
        src.lastVerifiedDate || 'Not set',
        src.expiresOn || 'N/A',
        src.ruleVersion,
        src.safeUrl || 'Not published',
        src.isLocallyOverridden ? 'Yes (Local Simulation)' : 'No',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}
