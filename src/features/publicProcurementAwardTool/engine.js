/**
 * Deterministic jurisdiction routing, source freshness evaluation, filtering,
 * privacy-safe entry/draft construction, and export utilities for issue #6950.
 */

import {
  DOCUMENT_CHECKLIST,
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  isOfficialReplacementUrlValid,
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedAwardReference,
} from './privacy.js';
import {
  CATALOG_RULE_VERSION,
  CORRECTION_ISSUE_TYPES,
  DATA_CONDITIONS,
  ENTRY_STATUSES,
  FRESHNESS_THRESHOLDS_DAYS,
  GOVERNANCE_TIERS,
  isValidIsoDate,
  LOCAL_BODY_TYPES,
  PROCUREMENT_CATEGORIES,
  QUERY_GOALS,
  VALUE_BANDS,
} from './schema.js';

function toUtcMidnightMs(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).getTime();
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function evaluateSourceFreshness(source, referenceDateIso = getTodayIso()) {
  const safeRef = isValidIsoDate(referenceDateIso) ? referenceDateIso : getTodayIso();
  const baseCondition = source?.dataCondition || null;

  if (baseCondition === 'conflicting') {
    const daysOld =
      source?.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
        ? Math.max(0, Math.round((toUtcMidnightMs(safeRef) - toUtcMidnightMs(source.lastVerifiedDate)) / 86400000))
        : null;
    return {
      status: 'conflicting',
      badge: 'Conflicting records',
      daysOld,
      requiresCaution: true,
      summary: 'Two official references may disagree on migrated award fields. Cross-verify with the signed Work Order or PIO.',
    };
  }

  if (baseCondition === 'unavailable') {
    const daysOld =
      source?.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
        ? Math.max(0, Math.round((toUtcMidnightMs(safeRef) - toUtcMidnightMs(source.lastVerifiedDate)) / 86400000))
        : null;
    return {
      status: 'unavailable',
      badge: 'Intermittently unavailable',
      daysOld,
      requiresCaution: true,
      summary: 'Portal feed may time out or block automated retrieval. Use the offline notice-board or RTI fallback channel.',
    };
  }

  if (!source?.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate) || baseCondition === 'incomplete') {
    return {
      status: 'incomplete',
      badge: 'Incomplete metadata',
      daysOld: null,
      requiresCaution: true,
      summary: 'Last-verified date is missing or pending review. Treat link details as provisional until checked manually.',
    };
  }

  const daysOld = Math.max(
    0,
    Math.round((toUtcMidnightMs(safeRef) - toUtcMidnightMs(source.lastVerifiedDate)) / 86400000),
  );

  if (daysOld > FRESHNESS_THRESHOLDS_DAYS.agingMax) {
    return {
      status: 'stale',
      badge: `Stale (${daysOld}d)`,
      daysOld,
      requiresCaution: true,
      summary: `Last verified ${daysOld} days ago (exceeds ${FRESHNESS_THRESHOLDS_DAYS.agingMax}-day cadence). Re-check live portal or physical notice board.`,
    };
  }

  if (daysOld > FRESHNESS_THRESHOLDS_DAYS.verifiedMax) {
    return {
      status: 'aging',
      badge: `Aging (${daysOld}d)`,
      daysOld,
      requiresCaution: true,
      summary: `Last verified ${daysOld} days ago. Re-confirm rule version and active AOC links directly with the authority.`,
    };
  }

  return {
    status: 'verified',
    badge: `Verified (${daysOld}d)`,
    daysOld,
    requiresCaution: false,
    summary: `Verified ${daysOld} days ago within the ${FRESHNESS_THRESHOLDS_DAYS.verifiedMax}-day freshness window.`,
  };
}

const VALUE_BAND_CONTEXT = Object.freeze({
  micro_under_5l: {
    label: 'Micro / Small Value (under ₹5 lakh — illustrative band)',
    note:
      'Lower-value purchases often use GeM direct/L1 comparison, quotation registers, or local-body summary orders rather than full open e-tender AOC PDFs. Confirm exact state or departmental threshold rules.',
  },
  small_5l_to_50l: {
    label: 'Small-to-Mid Value (₹5 lakh – ₹50 lakh — illustrative band)',
    note:
      'Typically requires competitive bidding notices, recorded comparative statements, and published work-order/AOC summaries on the applicable e-procurement portal.',
  },
  medium_50l_to_5cr: {
    label: 'Medium-to-Major Value (₹50 lakh – ₹5 crore — illustrative band)',
    note:
      'Usually subject to formal two-bid/open e-tendering, published corrigenda, performance bank guarantee (PBG), and stronger internal/external audit trail expectations.',
  },
  large_over_5cr: {
    label: 'Large Value (above ₹5 crore — illustrative band)',
    note:
      'High-value contracts frequently involve pre-bid conferences, integrity pact provisions (where adopted by the body), higher-level sanctioning committees, and closer CAG/CVO scrutiny.',
  },
});

const DATA_CONDITION_GUIDANCE = Object.freeze({
  available_consistent: {
    heading: 'Portal data appears consistent',
    tone: 'info',
    action:
      'Save a dated screenshot of the NIT, corrigenda, and AOC summary. Verify that the physical work-site board matches the published contract value and timeline.',
  },
  incomplete_missing_fields: {
    heading: 'Incomplete award record (missing PDF, estimate, or dates)',
    tone: 'warning',
    action:
      'Do not assume an award is irregular solely because a portal field is blank. Log which field is missing, check the physical notice board, and consider a targeted RTI Section 6(1) request for the certified AOC / Work Order.',
  },
  conflicting_portals: {
    heading: 'Conflicting figures or dates across portals',
    tone: 'warning',
    action:
      'Record both URLs, exact timestamps, and differing fields. Treat the signed Contract Agreement / Work Order obtained from the procuring office (or via RTI) as authoritative over migrated summaries.',
  },
  unavailable_portal: {
    heading: 'Portal unavailable, broken link, or offline',
    tone: 'caution',
    action:
      'Use the offline fallback listed on the authority card: Tender Inviting Authority notice board, State Tender Bulletin, Gram Sabha register, or postal RTI/grievance desk.',
  },
  outdated_archived: {
    heading: 'Outdated / archived contract record',
    tone: 'warning',
    action:
      'Archived awards may omit subsequent variations, Extensions of Time (EOT), or final completion certificates. Request post-award revision orders if evaluating current status.',
  },
});

const GOAL_LABELS = Object.freeze({
  verify_award_details: 'Verify who was awarded, value & timeline',
  compare_award_vs_estimate: 'Compare awarded cost against original estimate/BOQ',
  check_corrigendum_or_extension: 'Check corrigenda, revisions, or time extensions',
  report_delay_or_quality_gap: 'Document delay, stalled work, or quality gap',
  request_award_records_rti: 'Prepare targeted RTI Section 6(1) record request',
  flag_conflict_or_single_bid: 'Review single-bid award or conflicting portal records',
});

export function buildJurisdictionPlan(rawInput = {}, referenceDateIso = getTodayIso()) {
  const tier = GOVERNANCE_TIERS.includes(rawInput.tier) ? rawInput.tier : 'local_body';
  const stateCode = STATE_PROFILES.some((s) => s.code === rawInput.stateCode)
    ? rawInput.stateCode
    : 'mh';
  const localBodyType = LOCAL_BODY_TYPES.includes(rawInput.localBodyType)
    ? rawInput.localBodyType
    : 'municipal_corp';
  const category = PROCUREMENT_CATEGORIES.includes(rawInput.category) ? rawInput.category : 'works';
  const valueBand = VALUE_BANDS.includes(rawInput.valueBand) ? rawInput.valueBand : 'small_5l_to_50l';
  const queryGoal = QUERY_GOALS.includes(rawInput.queryGoal)
    ? rawInput.queryGoal
    : 'verify_award_details';
  const dataCondition = DATA_CONDITIONS.includes(rawInput.dataCondition)
    ? rawInput.dataCondition
    : 'available_consistent';

  const stateProfile = STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[0];
  const sourceById = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

  const recommendedIds = new Set(['src-doe-gfr']);
  let primaryAuthority;
  let jurisdictionNote;

  if (tier === 'central') {
    recommendedIds.add('src-cppp');
    recommendedIds.add('src-cppp-eproc');
    recommendedIds.add('src-rti-online');
    recommendedIds.add('src-cpgrams');
    recommendedIds.add('src-cvc');
    recommendedIds.add('src-cag');
    primaryAuthority = 'Union Ministry / Central Department / CPSE Procurement Cell & CPPP';
    jurisdictionNote =
      'Central ministries, CPSEs, Railways, and Defence bodies publish through CPPP / eTenders NIC or GeM — separate from state portals even when work occurs in your district.';
  } else if (tier === 'state') {
    recommendedIds.add(stateProfile.primaryPortalId);
    if (stateCode === 'ka') recommendedIds.add('src-ka-eproc-legacy');
    recommendedIds.add('src-cag');
    primaryAuthority = `${stateProfile.name} State Department / PWD / State PSU Tender Cell`;
    jurisdictionNote = stateProfile.transparencyLawNote;
  } else if (tier === 'district') {
    recommendedIds.add('src-india-gov');
    recommendedIds.add(stateProfile.primaryPortalId);
    if (category === 'works') recommendedIds.add('src-egramswaraj');
    primaryAuthority = `District Collectorate / Zilla Parishad / District Tender Committee (${stateProfile.name})`;
    jurisdictionNote =
      'District-level awards may be listed on the state e-procurement portal, the district NIC website, or eGramSwaraj (for Zilla Parishad rural works). Check which fund financed the work.';
  } else {
    // local_body routing differs sharply by local body subtype
    if (localBodyType === 'cantonment_board') {
      recommendedIds.add('src-dgde');
      recommendedIds.add('src-echhawani');
      recommendedIds.add('src-cppp');
      recommendedIds.add('src-rti-online');
      recommendedIds.add('src-cpgrams');
      primaryAuthority = 'Cantonment Board CEO — Ministry of Defence / DGDE (not state municipal department)';
      jurisdictionNote =
        'Important distinction: Cantonment Boards are governed by the Cantonments Act under MoD/DGDE rather than state urban development departments. Use eChhawani, CPPP, and central RTI/CPGRAMS routes.';
    } else if (localBodyType === 'gram_panchayat') {
      recommendedIds.add('src-egramswaraj');
      recommendedIds.add(stateProfile.primaryPortalId);
      primaryAuthority = `Gram Panchayat / Block Panchayat Secretary & Gram Sabha (${stateProfile.name})`;
      jurisdictionNote =
        'Rural local-body works and vendor payments are typically tracked on eGramSwaraj alongside Gram Sabha social audit registers. State e-tender thresholds vary for higher-value works.';
    } else {
      recommendedIds.add(stateProfile.primaryPortalId);
      recommendedIds.add('src-india-gov');
      primaryAuthority =
        localBodyType === 'municipal_corp'
          ? `Municipal Corporation Commissioner / Engineering & Accounts Department (${stateProfile.name})`
          : `Municipality / Nagar Panchayat Chief Officer & Tender Cell (${stateProfile.name})`;
      jurisdictionNote = `${stateProfile.transparencyLawNote} Some municipal corporations host parallel ward-work PDFs on their own website in addition to the state e-procurement portal.`;
    }
  }

  if (category === 'goods' || category === 'services') {
    recommendedIds.add('src-gem');
  }
  if (category === 'emergency_single_source' || queryGoal === 'flag_conflict_or_single_bid') {
    recommendedIds.add('src-cvc');
    recommendedIds.add('src-cag');
  }
  if (queryGoal === 'request_award_records_rti' && tier !== 'central' && localBodyType !== 'cantonment_board') {
    recommendedIds.add('src-rti-online');
  }

  const recommendedSources = Array.from(recommendedIds)
    .map((id) => sourceById.get(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      safeUrl: safeHttpsUrl(source.sourceUrl),
      freshness: evaluateSourceFreshness(source, referenceDateIso),
    }));

  const checklist = DOCUMENT_CHECKLIST.filter((item) => item.goals.includes(queryGoal));

  const warnings = [];
  if (category === 'emergency_single_source') {
    warnings.push(
      'Emergency/single-source procurement carries higher exemption discretion: look specifically for the written urgency declaration, competent authority approval, and post-facto audit record.',
    );
  }
  if (tier === 'state' && stateCode === 'ka') {
    warnings.push(
      'Karnataka migrated records between legacy eProc and KPPP. Cross-check both portals and rely on the signed Work Order if numbers diverge.',
    );
  }
  if (recommendedSources.some((src) => src.freshness.requiresCaution)) {
    warnings.push(
      'One or more matched official sources carry aging, stale, incomplete, conflicting, or availability caution flags. Review freshness badges and offline fallback channels before acting.',
    );
  }
  if (queryGoal === 'flag_conflict_or_single_bid') {
    warnings.push(
      'Safety reminder: Avoid posting unverified accusations or personal names in public web forms. Use official RTI, CVO, or confidential PIDPI postal procedures for formal complaints.',
    );
  }

  const recommendedEscalation =
    queryGoal === 'flag_conflict_or_single_bid'
      ? ESCALATION_LADDER
      : queryGoal === 'request_award_records_rti'
        ? ESCALATION_LADDER.slice(0, 3)
        : ESCALATION_LADDER.slice(0, 4);

  return {
    tier,
    stateCode,
    stateName: stateProfile.name,
    localBodyType,
    category,
    valueBand,
    valueBandContext: VALUE_BAND_CONTEXT[valueBand],
    queryGoal,
    queryGoalLabel: GOAL_LABELS[queryGoal],
    dataCondition,
    dataConditionGuidance: DATA_CONDITION_GUIDANCE[dataCondition],
    primaryAuthority,
    jurisdictionNote,
    auditBody: stateProfile.auditBody,
    grievanceChannel:
      tier === 'central' || localBodyType === 'cantonment_board'
        ? 'CPGRAMS (pgportal.gov.in) / Concerned Ministry CVO'
        : stateProfile.grievanceChannel,
    recommendedSources,
    checklist,
    warnings,
    recommendedEscalation,
    ruleVersion: CATALOG_RULE_VERSION,
  };
}

export function filterSources(sources, filters = {}, referenceDateIso = getTodayIso()) {
  const tier = filters.tier || 'all';
  const stateCode = filters.stateCode || 'all';
  const condition = filters.condition || 'all';
  const query = String(filters.query || '').trim().toLowerCase();

  return sources
    .map((source) => ({
      ...source,
      safeUrl: safeHttpsUrl(source.sourceUrl),
      freshness: evaluateSourceFreshness(source, referenceDateIso),
    }))
    .filter((source) => {
      if (tier !== 'all' && source.tier !== tier) return false;
      if (stateCode !== 'all' && source.stateCode !== stateCode && source.stateCode !== 'central') {
        return false;
      }
      if (condition !== 'all' && source.freshness.status !== condition) return false;
      if (query) {
        const haystack = [
          source.title,
          source.authority,
          source.geography,
          source.scopeNote,
          source.ruleVersion,
          source.fallbackChannel,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

export function summarizeEntriesByScope(entries = []) {
  const safe = Array.isArray(entries) ? entries : [];
  const userEntered = safe.filter((e) => e.provenance === 'user_entered');
  const illustrativeSamples = safe.filter((e) => e.provenance === 'illustrative_sample');
  return {
    total: safe.length,
    userEnteredCount: userEntered.length,
    illustrativeSampleCount: illustrativeSamples.length,
    officiallyConfirmedCount: 0,
    incompleteOrConflictingCount: safe.filter(
      (e) =>
        e.dataCondition === 'incomplete_missing_fields' ||
        e.dataCondition === 'conflicting_portals' ||
        e.dataCondition === 'outdated_archived',
    ).length,
    disclaimer:
      'User-entered notes and illustrative samples are kept strictly separate. Neither represents official government confirmation.',
  };
}

export function buildSanitizedEntry(rawForm = {}) {
  const refCheck = validateMaskedAwardReference(rawForm.maskedAwardRef);
  if (!refCheck.valid) {
    return { ok: false, error: refCheck.error };
  }

  const rawSummary = typeof rawForm.summary === 'string' ? rawForm.summary.trim() : '';
  if (rawSummary.length < 10) {
    return {
      ok: false,
      error: 'Enter a brief factual note of at least 10 characters (avoid personal names, phones, or accusations).',
    };
  }

  const tier = GOVERNANCE_TIERS.includes(rawForm.tier) ? rawForm.tier : 'local_body';
  const stateCode = STATE_PROFILES.some((s) => s.code === rawForm.stateCode)
    ? rawForm.stateCode
    : 'mh';
  const localBodyType = LOCAL_BODY_TYPES.includes(rawForm.localBodyType)
    ? rawForm.localBodyType
    : 'municipal_corp';
  const category = PROCUREMENT_CATEGORIES.includes(rawForm.category) ? rawForm.category : 'works';
  const valueBand = VALUE_BANDS.includes(rawForm.valueBand) ? rawForm.valueBand : 'small_5l_to_50l';
  const queryGoal = QUERY_GOALS.includes(rawForm.queryGoal)
    ? rawForm.queryGoal
    : 'verify_award_details';
  const dataCondition = DATA_CONDITIONS.includes(rawForm.dataCondition)
    ? rawForm.dataCondition
    : 'available_consistent';
  const status = ENTRY_STATUSES.includes(rawForm.status) ? rawForm.status : 'draft_query';

  const findings = scanSensitiveText(rawSummary);
  const redactedSummary = redactSensitiveText(rawSummary);

  const entry = {
    id: `entry-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    maskedAwardRef: refCheck.sanitized,
    tier,
    stateCode,
    localBodyType,
    category,
    valueBand,
    queryGoal,
    dataCondition,
    status,
    summary: redactedSummary,
    provenance: 'user_entered',
    officiallyConfirmed: false,
    ruleVersion: CATALOG_RULE_VERSION,
    redactionApplied: findings.length > 0,
    redactedCategories: findings.map((f) => f.label),
    createdAt: new Date().toISOString(),
  };

  return { ok: true, entry, findings };
}

export function buildCorrectionDraft(rawInput = {}) {
  const sourceId = typeof rawInput.sourceId === 'string' ? rawInput.sourceId.trim() : '';
  const source = OFFICIAL_SOURCES.find((s) => s.id === sourceId);
  if (!source) {
    return { ok: false, error: 'Select a valid catalog source ID to report.' };
  }

  const issueType = CORRECTION_ISSUE_TYPES.includes(rawInput.issueType)
    ? rawInput.issueType
    : null;
  if (!issueType) {
    return { ok: false, error: 'Select a valid correction issue type.' };
  }

  const replacementUrl = String(rawInput.replacementUrl || '').trim();
  if (replacementUrl && !isOfficialReplacementUrlValid(replacementUrl)) {
    return {
      ok: false,
      error: 'Replacement URL must use https:// and belong to an official .gov.in / .nic.in procurement domain.',
    };
  }

  const rawDescription = String(rawInput.description || '').trim();
  if (rawDescription.length < 15) {
    return {
      ok: false,
      error: 'Describe the factual discrepancy in at least 15 characters (do not include personal contact info).',
    };
  }

  const findings = scanSensitiveText(rawDescription);
  const redactedDescription = redactSensitiveText(rawDescription);

  const draft = {
    id: `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    issueRef: '#6950',
    sourceId: source.id,
    sourceTitle: source.title,
    issueType,
    proposedOfficialUrl: replacementUrl ? safeHttpsUrl(replacementUrl) : null,
    description: redactedDescription,
    redactionApplied: findings.length > 0,
    redactedCategories: findings.map((f) => f.label),
    catalogRuleVersion: CATALOG_RULE_VERSION,
    transmitted: false,
    createdAt: new Date().toISOString(),
    submissionNote:
      'Review this redacted JSON locally and submit manually via GitHub issue referencing #6950. Nothing was sent automatically.',
  };

  return { ok: true, draft, findings };
}

export function buildQueryDraftText(entry, plan) {
  const safePlan = plan || buildJurisdictionPlan(entry || {});
  const ref = entry?.maskedAwardRef || '[MASKED-TENDER-OR-AOC-REF]';
  const note = entry?.summary || '[Insert factual discrepancy without personal data or accusations]';
  const lines = [
    '====================================================================',
    'CIVIC HELP SETU — CITIZEN PROCUREMENT QUERY / RTI PREPARATION DRAFT',
    'STATUS: LOCAL DRAFT ONLY — NOT TRANSMITTED, NOT AN OFFICIAL FILING',
    '====================================================================',
    '',
    `Rule Version: ${safePlan.ruleVersion}`,
    `Governance Tier: ${safePlan.tier}${safePlan.tier === 'local_body' ? ` (${safePlan.localBodyType})` : ''}`,
    `State / Scope: ${safePlan.stateName}`,
    `Target Authority: ${safePlan.primaryAuthority}`,
    `Query Goal: ${safePlan.queryGoalLabel}`,
    `Data Condition Noted: ${safePlan.dataConditionGuidance.heading}`,
    `Masked Tender / AOC Reference: ${ref}`,
    '',
    'SUGGESTED RECORD REQUEST POINTS (EDIT BEFORE FILING EXTERNALLY):',
    '1. Copy of the published Notice Inviting Tender (NIT), estimated cost, and BOQ.',
    '2. Copies of all corrigenda / pre-bid clarifications issued prior to bid closing.',
    '3. Summary of responsive/non-responsive bids and final comparative evaluation note (L1/QCBS).',
    '4. Certified copy of the Award of Contract (AOC) / Letter of Acceptance (LoA) / Work Order.',
    '5. Copies of any post-award variation orders, cost revisions, or Extensions of Time (EOT).',
    '6. Completion certificate / defect liability period / audit observation summary (if applicable).',
    '',
    'USER-ENTERED FACTUAL NOTE (REDACTED LOCALLY):',
    note,
    '',
    'PRIVACY & SAFETY REMINDER:',
    '- Remove any personal phone numbers, Aadhaar, PAN, bank info, or unverified accusations.',
    '- Submit externally only through the official RTI/grievance portal or physical PIO desk.',
    `- Suggested Grievance Channel: ${safePlan.grievanceChannel}`,
    `- Relevant Audit Body: ${safePlan.auditBody}`,
    '- Not a government service, legal determination, or emergency dispatch system.',
    '',
  ];
  return lines.join('\n');
}

export function exportEntriesJson(entries = [], correctionDrafts = []) {
  return JSON.stringify(
    {
      tool: 'Public Procurement Contract Award Transparency and Citizen Query Tool (#6950)',
      ruleVersion: CATALOG_RULE_VERSION,
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Client-side export only. User-entered notes and illustrative samples are not officially confirmed government records.',
      summary: summarizeEntriesByScope(entries),
      entries,
      correctionDrafts,
    },
    null,
    2,
  );
}

export function exportEntriesCsv(entries = []) {
  const headers = [
    'ID',
    'Masked Award Ref',
    'Provenance',
    'Officially Confirmed',
    'Tier',
    'State Code',
    'Local Body Type',
    'Category',
    'Value Band',
    'Query Goal',
    'Data Condition',
    'Status',
    'Rule Version',
    'Redacted Note',
    'Created At',
  ];
  const rows = (Array.isArray(entries) ? entries : []).map((entry) => [
    entry.id,
    entry.maskedAwardRef,
    entry.provenance,
    'false',
    entry.tier,
    entry.stateCode,
    entry.localBodyType || '',
    entry.category,
    entry.valueBand || '',
    entry.queryGoal,
    entry.dataCondition,
    entry.status,
    entry.ruleVersion || CATALOG_RULE_VERSION,
    entry.summary,
    entry.createdAt,
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => neutralizeCsvCell(cell)).join(','))
    .join('\n');
}
