/**
 * @file engine.js
 * @description Pure deterministic routing, source freshness evaluation,
 * filtering, safe export builders, and local correction report helpers
 * for Issue #6927.
 */

import {
  CATALOG_METADATA,
  DOCUMENT_CHECKLIST,
  ESCALATION_OPTIONS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
  STATUS_GLOSSARY,
} from './catalog.js';
import {
  safeHttpsUrl,
  sanitizeCorrectionDraft,
  sanitizeTrackerEntry,
  stripForbiddenKeys,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  BUILDING_AGE_BRACKETS,
  BUILDING_TYPES,
  CATALOG_RULE_VERSION,
  COMPLAINANT_ROLES,
  DATA_QUALITY_STATUSES,
  DEFAULT_REFERENCE_DATE,
  LOCAL_BODY_TYPES,
  NOTICE_STATUSES,
  RISK_SCENARIOS,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  isValidIsoDate,
} from './schema.js';

const FRESHNESS_LABELS = Object.freeze({
  verified: 'Verified Snapshot',
  aging: 'Aging (>90 days)',
  stale: 'Stale (>180 days)',
  incomplete: 'Incomplete Metadata / Date Check Needed',
  conflicting: 'Conflicting Guidance Flagged',
  unavailable: 'Unavailable (Use Offline Fallback)',
});

/**
 * Evaluates source freshness and transparency state against a reference date.
 *
 * Priority:
 * 1. Explicit unavailable
 * 2. Explicit conflicting
 * 3. Explicit incomplete, missing date, or future date
 * 4. Age > 180 days -> stale
 * 5. Age > 90 days -> aging
 * 6. Otherwise -> verified
 *
 * @param {object} source
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const reported = source?.reportedStatus || DATA_QUALITY_STATUSES.INCOMPLETE;
  const lastVerifiedDate = source?.lastVerifiedDate || '';
  const ageDays = isValidIsoDate(lastVerifiedDate)
    ? daysBetweenIsoDates(lastVerifiedDate, safeRefDate)
    : null;

  const safeUrl = safeHttpsUrl(source?.sourceUrl || '');
  let status = DATA_QUALITY_STATUSES.VERIFIED;
  let reason = `Snapshot verified within ${AGING_AFTER_DAYS} days.`;

  if (reported === DATA_QUALITY_STATUSES.UNAVAILABLE) {
    status = DATA_QUALITY_STATUSES.UNAVAILABLE;
    reason = 'Marked unavailable in the latest snapshot. Use the listed offline/in-person fallback channel.';
  } else if (reported === DATA_QUALITY_STATUSES.CONFLICTING) {
    status = DATA_QUALITY_STATUSES.CONFLICTING;
    reason = 'Conflicting municipal/circular guidance reported across local sources. Confirm directly with the ward office.';
  } else if (
    reported === DATA_QUALITY_STATUSES.INCOMPLETE ||
    !lastVerifiedDate ||
    ageDays === null ||
    ageDays < 0 ||
    !safeUrl
  ) {
    status = DATA_QUALITY_STATUSES.INCOMPLETE;
    if (
      !safeUrl &&
      reported !== DATA_QUALITY_STATUSES.INCOMPLETE &&
      lastVerifiedDate &&
      ageDays !== null &&
      ageDays >= 0
    ) {
      reason = 'Official HTTPS source URL is missing or failed the government-domain allowlist check.';
    } else {
      reason =
        ageDays !== null && ageDays < 0
          ? 'Verification date is in the future relative to reference date; review snapshot metadata.'
          : 'Missing or unverified last-verified date. Treat as incomplete until confirmed directly on the official portal.';
    }
  } else if (ageDays > STALE_AFTER_DAYS || reported === DATA_QUALITY_STATUSES.STALE) {
    status = DATA_QUALITY_STATUSES.STALE;
    reason = `Snapshot is ${ageDays} days old (exceeds ${STALE_AFTER_DAYS}-day threshold). Verify active circulars before relying on it.`;
  } else if (ageDays > AGING_AFTER_DAYS || reported === DATA_QUALITY_STATUSES.AGING) {
    status = DATA_QUALITY_STATUSES.AGING;
    reason = `Snapshot is ${ageDays} days old (past ${AGING_AFTER_DAYS}-day review window). Double-check official updates.`;
  }

  return {
    ...source,
    safeUrl,
    ageDays,
    status,
    statusLabel: FRESHNESS_LABELS[status] || FRESHNESS_LABELS.incomplete,
    reason,
    needsAttention: status !== DATA_QUALITY_STATUSES.VERIFIED,
  };
}

function resolveLocalBodyDetail(localBodyType, stateProfile) {
  switch (localBodyType) {
    case 'cantonment_board':
      return {
        label: 'Cantonment Board (Ministry of Defence Area)',
        note: 'Municipal state acts generally do not apply inside cantonment limits. Complaints and unsafe-structure notices fall under the Cantonments Act, 2006 and the Chief Executive Officer / Cantonment Engineer. Central RTI Online applies.',
      };
    case 'development_authority':
      return {
        label: 'Development Authority / Special Planning Area',
        note: `Jurisdiction overlap alert: confirm whether structural safety enforcement belongs to the Development Authority or ${stateProfile.stateAuthority}. File with both desks if boundary handover is unclear.`,
      };
    case 'gram_panchayat':
      return {
        label: 'Gram Panchayat / Rural Block / Revenue Dept.',
        note: 'Municipal building-safety sections usually stop at urban limits. In rural/peri-urban areas, contact the Gram Panchayat Secretary, Block Development Officer (BDO), or District Disaster Management Authority (DDMA) for immediate hazards.',
      };
    case 'municipality_council':
      return {
        label: 'Municipality / Nagar Palika / Town Council',
        note: `Smaller urban local bodies may lack a dedicated structural engineering cell. Escalate technical inspection requests to the District Urban Development / PWD / DDMA desk if unstaffed.`,
      };
    case 'municipal_corporation':
      return {
        label: 'Municipal Corporation / Ward Office',
        note: `Primary inspection desk under ${stateProfile.primaryAct}. Request a stamped ward diary number or official portal acknowledgement.`,
      };
    default:
      return {
        label: 'Confirm Local Body First (Ward / Town / Cantonment)',
        note: 'Jurisdiction boundaries determine the correct statutory act and appeal body. Verify on your local municipal portal or IGOD before filing.',
      };
  }
}

/**
 * Deterministically builds a jurisdiction-aware guidance plan with 4 governance
 * tiers, risk banners, document checklist, official sources, and escalation steps.
 *
 * @param {object} answers
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function buildJurisdictionPlan(answers = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeAnswers = {
    riskScenario: RISK_SCENARIOS.some((r) => r.id === answers.riskScenario)
      ? answers.riskScenario
      : 'severe_distress',
    buildingType: BUILDING_TYPES.some((b) => b.id === answers.buildingType)
      ? answers.buildingType
      : 'residential_society',
    buildingAge: BUILDING_AGE_BRACKETS.some((a) => a.id === answers.buildingAge)
      ? answers.buildingAge
      : 'unsure_age',
    complainantRole: COMPLAINANT_ROLES.some((c) => c.id === answers.complainantRole)
      ? answers.complainantRole
      : 'resident_tenant',
    stateCode: STATE_PROFILES.some((s) => s.code === answers.stateCode)
      ? answers.stateCode
      : 'OTHER',
    localBodyType: LOCAL_BODY_TYPES.some((l) => l.id === answers.localBodyType)
      ? answers.localBodyType
      : 'municipal_corporation',
    noticeStatus: NOTICE_STATUSES.some((n) => n.id === answers.noticeStatus)
      ? answers.noticeStatus
      : 'none_filed',
  };

  const stateProfile =
    STATE_PROFILES.find((s) => s.code === safeAnswers.stateCode) ||
    STATE_PROFILES.find((s) => s.code === 'OTHER');

  const localBodyDetail = resolveLocalBodyDetail(safeAnswers.localBodyType, stateProfile);

  const isImminent = safeAnswers.riskScenario === 'imminent_hazard';
  const isRetaliationSensitive = safeAnswers.complainantRole === 'sensitive_anonymous';
  const isConflictingReports = safeAnswers.noticeStatus === 'conflicting_reports';
  const isOver30 = safeAnswers.buildingAge === 'over_30';
  const isDisputedNotice =
    safeAnswers.noticeStatus === 'vacate_or_demolition_notice' ||
    safeAnswers.riskScenario === 'disputed_notice';

  const alerts = [];
  if (isImminent) {
    alerts.push({
      id: 'alert_imminent',
      level: 'critical',
      title: 'Immediate Life-Safety Precaution — Call 112 Directly',
      message:
        'If a building is tilting, shedding masonry, or emitting loud cracking sounds, move to a safe open area immediately and call 112 / local Fire & Rescue. Civic Help Setu cannot dispatch emergency responders or assess structural stability.',
    });
  }
  if (isRetaliationSensitive) {
    alerts.push({
      id: 'alert_privacy',
      level: 'warning',
      title: 'Confidentiality & Retaliation-Risk Reminder',
      message:
        'Do not enter resident names, flat numbers, phone numbers, or photos containing faces on public tools. Consider submitting factual location observations through official anonymous/confidential desks or speaking with DLSA (15100) first.',
    });
  }
  if (isConflictingReports) {
    alerts.push({
      id: 'alert_conflict',
      level: 'warning',
      title: 'Conflicting Structural Reports Flagged',
      message: `${stateProfile.conflictingReportMechanism} Keep both reports and non-destructive test (NDT) data on record before acting on demolition or vacate demands.`,
    });
  }
  if (isOver30 && safeAnswers.stateCode === 'MH') {
    alerts.push({
      id: 'alert_mh_audit',
      level: 'info',
      title: 'Maharashtra >30-Year Building Audit Rule (s. 353B Context)',
      message:
        'In Mumbai and several Maharashtra ULBs, buildings over 30 years old carry mandatory structural audit duties. Confirm the latest ward circular because audit cycle guidance can vary across society FAQs.',
    });
  } else if (isOver30) {
    alerts.push({
      id: 'alert_age_audit_general',
      level: 'info',
      title: 'Older Building — Check Local Structural Audit Thresholds',
      message:
        'Mandatory structural audit age thresholds vary across states and municipal bye-laws. Check with your local engineering department whether periodic stability certification applies to buildings over 30 years old.',
    });
  }
  if (safeAnswers.buildingType === 'commercial_public') {
    alerts.push({
      id: 'alert_public_assembly',
      level: 'info',
      title: 'Commercial / School / Public-Assembly Safety Overlap',
      message:
        'Public-assembly premises often require Fire NOC / life-safety compliance (NBC Part 4) alongside municipal structural checks. Cross-check State Fire & Rescue or licensing authority records where relevant.',
    });
  } else if (safeAnswers.buildingType === 'old_tenanted') {
    alerts.push({
      id: 'alert_old_tenanted',
      level: 'info',
      title: 'Old / Tenanted / Heritage Building Safeguards',
      message:
        'Verify whether rent-control, repair-board, or heritage conservation rules apply before demolition or major alteration, and confirm written notice copies and alternative-shelter procedures.',
    });
  } else if (safeAnswers.buildingType === 'under_construction') {
    alerts.push({
      id: 'alert_under_construction',
      level: 'info',
      title: 'Under-Construction / Adjacent Excavation Check',
      message:
        'Check whether a valid municipal commencement certificate, sanctioned plan board, or excavation permit is displayed, and confirm whether planning/development authority enforcement overlaps with the ward office.',
    });
  }
  if (
    safeAnswers.localBodyType === 'cantonment_board' ||
    safeAnswers.localBodyType === 'development_authority' ||
    safeAnswers.localBodyType === 'gram_panchayat' ||
    safeAnswers.localBodyType === 'unsure_local_body'
  ) {
    alerts.push({
      id: 'alert_jurisdiction_overlap',
      level: 'info',
      title: `Special Jurisdiction Note: ${localBodyDetail.label}`,
      message: localBodyDetail.note,
    });
  }
  if (isDisputedNotice) {
    alerts.push({
      id: 'alert_disputed_notice',
      level: 'info',
      title: 'Verify Technical Basis Before Vacating / Demolishing',
      message:
        'Request the signed inspection report, statutory section cited, and appeal window. Eligible tenants or residents may consult DLSA free legal aid (15100) regarding due-process safeguards.',
    });
  }

  const authorityTiers = [
    {
      tier: 'central',
      title: 'Central Codes & Emergency Framework',
      body: 'Bureau of Indian Standards (NBC 2016) • NDMA (DM Act, 2005) • ERSS 112',
      role: 'Sets model structural-safety standards, seismic/disaster guidance, and national emergency response framework. Does not adjudicate individual municipal complaints.',
      sourceId: isImminent ? 'central_erss_112' : 'central_bis_nbc',
    },
    {
      tier: 'state',
      title: `State / UT Framework — ${stateProfile.name}`,
      body: stateProfile.stateAuthority,
      role: `${stateProfile.primaryAct}. ${stateProfile.auditRule}`,
      sourceId: stateProfile.portalSourceId,
    },
    {
      tier: 'district',
      title: 'District & Statutory Safeguards',
      body: stateProfile.districtAuthority,
      role: 'Coordinates emergency evacuation/shelter (DDMA), public-hazard directives, Fire & Rescue support, and free legal aid (DLSA 15100) for disputed notices.',
      sourceId: isDisputedNotice || isRetaliationSensitive ? 'central_nalsa' : 'central_ndma',
    },
    {
      tier: 'local_body',
      title: localBodyDetail.label,
      body:
        safeAnswers.localBodyType === 'cantonment_board'
          ? 'Cantonment Board Engineering Cell (Cantonments Act, 2006)'
          : safeAnswers.localBodyType === 'gram_panchayat'
            ? 'Gram Panchayat Secretary / BDO / District Engineering Desk'
            : `${stateProfile.stateAuthority} — Local Ward Engineering Desk`,
      role: `${localBodyDetail.note} Notice pattern: ${stateProfile.classificationSystem}`,
      sourceId:
        safeAnswers.localBodyType === 'cantonment_board' ? 'central_cpgrams' : stateProfile.portalSourceId,
    },
  ];

  const evaluatedSources = OFFICIAL_SOURCES.map((source) =>
    evaluateSourceFreshness(source, referenceDate),
  );

  const relevantSourceIds = new Set([
    'central_erss_112',
    'central_bis_nbc',
    'central_ndma',
    stateProfile.portalSourceId,
    'central_rti',
    'central_nalsa',
    'central_igod',
    'central_indiacode',
  ]);
  if (safeAnswers.localBodyType === 'cantonment_board' || isDisputedNotice) {
    relevantSourceIds.add('central_cpgrams');
  }

  const pointOfUseSources = evaluatedSources.filter((src) => relevantSourceIds.has(src.id));
  const dataQualityWarnings = pointOfUseSources.filter((src) => src.needsAttention);

  const documents = DOCUMENT_CHECKLIST.filter((doc) => {
    if (doc.appliesTo.includes('all')) return true;
    if (doc.appliesTo.includes(safeAnswers.riskScenario)) return true;
    if (isDisputedNotice && doc.appliesTo.includes('disputed_notice')) return true;
    if (safeAnswers.noticeStatus === 'repair_or_audit_notice' && doc.id === 'doc_notice_copy') {
      return true;
    }
    if (isOver30 && doc.id === 'doc_audit_oc_ref') return true;
    if (safeAnswers.buildingType === 'under_construction' && doc.id === 'doc_alteration_permit') {
      return true;
    }
    return false;
  });

  const enrichedStages = PROCESS_STAGES.map((stage) => {
    if (stage.id === 'notice') {
      return {
        ...stage,
        jurisdictionNote: `${stateProfile.classificationSystem} ${stateProfile.conflictingReportMechanism}`,
      };
    }
    return stage;
  });

  return {
    ruleVersion: CATALOG_RULE_VERSION,
    referenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    answers: safeAnswers,
    stateProfile,
    localBodyDetail,
    alerts,
    authorityTiers,
    documents,
    processStages: enrichedStages,
    statusGlossary: STATUS_GLOSSARY,
    escalationOptions: ESCALATION_OPTIONS.map((esc) => ({
      ...esc,
      source: evaluatedSources.find((s) => s.id === esc.sourceId) || null,
    })),
    pointOfUseSources,
    allSources: evaluatedSources,
    dataQualityWarnings,
    hasDataQualityWarnings: dataQualityWarnings.length > 0,
    isImminent,
    disclaimer: CATALOG_METADATA.disclaimer,
  };
}

/**
 * Filters official sources by tier, freshness status, and search query.
 */
export function filterSources(sources = [], { tier = 'all', status = 'all', query = '' } = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return sources.filter((source) => {
    if (tier !== 'all' && source.tier !== tier) return false;
    if (status !== 'all' && source.status !== status) return false;
    if (normalizedQuery) {
      const haystack = [
        source.title,
        source.authority,
        source.geography,
        source.ruleVersion,
        source.caveat,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Filters document checklist items by search query and category.
 */
export function filterDocuments(documents = [], { category = 'all', query = '' } = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return documents.filter((doc) => {
    if (category !== 'all' && doc.category !== category) return false;
    if (normalizedQuery) {
      const haystack = `${doc.title} ${doc.detail} ${doc.privacyTip}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Generates a privacy-safe plain-text preparation summary. Never transmitted.
 */
export function buildPlainTextSummary(plan, checkedDocIds = []) {
  const checkedSet = new Set(checkedDocIds);
  const lines = [
    'MUNICIPAL BUILDING SAFETY COMPLAINT & STRUCTURAL RISK REFERRAL — LOCAL SUMMARY',
    'NOTICE: Information/navigation aid only. Not a government filing, structural',
    'determination, legal advice, or emergency dispatch. Call 112 for emergencies.',
    `Rule Version: ${plan.ruleVersion} | Reference Date: ${plan.referenceDate}`,
    `Jurisdiction: ${plan.stateProfile.name} | Local Body: ${plan.localBodyDetail.label}`,
    `Statutory Context: ${plan.stateProfile.primaryAct}`,
    '',
    'FOUR-TIER AUTHORITY MAP:',
    ...plan.authorityTiers.map((t) => `- [${t.tier.toUpperCase()}] ${t.title}: ${t.body}`),
    ...(plan.alerts.length > 0
      ? [
          '',
          'ACTIVE CONTEXTUAL ALERTS:',
          ...plan.alerts.map((a) => `- [${a.level.toUpperCase()}] ${a.title}: ${a.message}`),
        ]
      : []),
    '',
    'DOCUMENT PREPARATION CHECKLIST (LOCAL ONLY):',
    ...plan.documents.map(
      (doc) => `- [${checkedSet.has(doc.id) ? 'x' : ' '}] ${doc.title}`,
    ),
    '',
    'OFFICIAL SOURCES & FRESHNESS:',
    ...plan.pointOfUseSources.map((s) => {
      const fallbackSuffix =
        s.needsAttention && s.fallbackChannel ? ` | Fallback: ${s.fallbackChannel}` : '';
      return `- ${s.title} | ${s.statusLabel} | Verified: ${s.lastVerifiedDate || 'missing'} | ${s.safeUrl || 'blocked/unverified'}${fallbackSuffix}`;
    }),
    '',
    'Transmitted: false | Officially Confirmed: false',
  ];
  return lines.join('\n');
}

/**
 * Builds a structured privacy-safe JSON export payload with forbidden keys stripped.
 */
export function buildJsonExportPayload(plan, workspaceState = {}) {
  const safeCheckedDocs = Array.isArray(safeState.checkedDocs)
    ? Array.from(
        new Set(
          safeState.checkedDocs
            .filter((id) => typeof id === 'string')
            .map((id) => id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))
            .filter(Boolean),
        ),
      ).slice(0, 50)
    : [];
  const safeTrackerEntries = Array.isArray(safeState.trackerEntries)
    ? safeState.trackerEntries
        .slice(0, 30)
        .map((entry) => sanitizeTrackerEntry(stripForbiddenKeys(entry)).entry)
        .filter(Boolean)
    : [];

  return {
    schema: 'chs.municipal-building-safety-referral.export.v1',
    ruleVersion: plan.ruleVersion,
    referenceDate: plan.referenceDate,
    transmitted: false,
    officiallyConfirmed: false,
    disclaimer: plan.disclaimer,
    selection: {
      stateCode: plan.answers.stateCode,
      riskScenario: plan.answers.riskScenario,
      buildingType: plan.answers.buildingType,
      buildingAge: plan.answers.buildingAge,
      complainantRole: plan.answers.complainantRole,
      localBodyType: plan.answers.localBodyType,
      noticeStatus: plan.answers.noticeStatus,
    },
    authorityTiers: plan.authorityTiers.map((t) => ({
      tier: t.tier,
      title: t.title,
      body: t.body,
    })),
    checkedDocs: safeCheckedDocs,
    trackerEntries: safeTrackerEntries,
    sources: plan.pointOfUseSources.map((s) => ({
      id: s.id,
      title: s.title,
      authority: s.authority,
      sourceUrl: s.safeUrl,
      lastVerifiedDate: s.lastVerifiedDate || null,
      geography: s.geography,
      ruleVersion: s.ruleVersion,
      freshnessStatus: s.status,
    })),
  };
}

/**
 * Builds a sanitized, strictly local-only source correction report draft.
 */
export function buildLocalCorrectionDraft(rawDraft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const result = sanitizeCorrectionDraft(rawDraft);
  if (!result.draft) {
    return result;
  }
  return {
    ...result,
    draft: {
      ...result.draft,
      catalogRuleVersion: CATALOG_RULE_VERSION,
      createdForReviewDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      isLocalDraftOnly: true,
      transmitted: false,
      officiallyConfirmed: false,
    },
  };
}
