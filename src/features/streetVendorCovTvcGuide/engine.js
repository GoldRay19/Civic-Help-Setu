/**
 * @file engine.js
 * @description Pure, deterministic logic for Street Vendor CoV & TVC Guide (#7297):
 *  - Source freshness evaluation (90-day contact / 180-day policy boundaries)
 *  - Jurisdiction-aware workflow routing (zero cross-ULB contact leakage)
 *  - Searchable ULB / TVC contact directory
 *  - Privacy-safe grievance draft generation
 *  - Administrator maintenance staging, validation, and JSON/CSV export/import
 */

import {
  BASELINE_SOURCES,
  GUIDE_META,
  STATE_OPTIONS,
  STATUTORY_RIGHTS_SUMMARY,
  ULB_PROFILES,
  VENDOR_CATEGORIES,
  WORKFLOW_STAGE_CATALOG,
} from './catalog.js';
import {
  cleanPortalUrlForShare,
  escapeCsvCell,
  isOfficialGovUrl,
  maskShortRef,
  redactSensitiveText,
  sanitizePlainBlock,
  sanitizePlainLine,
} from './privacy.js';
import {
  CONTACT_FRESHNESS_LIMIT_DAYS,
  DEFAULT_REFERENCE_DATE,
  SOURCE_FRESHNESS_LIMIT_DAYS,
  diffCalendarDays,
  isValidIsoDate,
  validateAdminUpdateDraft,
  validateGrievanceDraftInput,
} from './schema.js';

/**
 * Merges baseline catalog sources with validated local administrator overrides.
 * Preserves baseline entries and tags any locally modified/added record as local_admin_draft.
 */
export function mergeSourcesWithAdminOverrides(baselineSources = BASELINE_SOURCES, adminOverrides = []) {
  const byId = new Map();
  for (const src of baselineSources) {
    byId.set(src.id, { ...src });
  }
  if (Array.isArray(adminOverrides)) {
    for (const override of adminOverrides) {
      if (!override || !override.id) continue;
      const existing = byId.get(override.id);
      byId.set(override.id, {
        ...(existing || {}),
        ...override,
        dataKind: 'local_admin_draft',
        claimsLiveStatus: false,
      });
    }
  }
  return Array.from(byId.values());
}

/**
 * Evaluates source freshness and transparency state relative to `referenceDate`.
 * Order ensures problematic states (expired, conflicting, unavailable, invalid URL,
 * missing/future verification date) are never hidden behind a "verified" badge.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      badgeKey: 'unavailable',
      isActionableLink: false,
      ageDays: null,
      thresholdDays: SOURCE_FRESHNESS_LIMIT_DAYS,
      reason: 'Source record is missing.',
    };
  }

  const thresholdDays = source.isContactRecord
    ? CONTACT_FRESHNESS_LIMIT_DAYS
    : SOURCE_FRESHNESS_LIMIT_DAYS;

  const hasUrl = typeof source.url === 'string' && source.url.trim().length > 0;
  const urlValid = hasUrl && isOfficialGovUrl(source.url);

  if (source.verificationStatus === 'unavailable') {
    return {
      status: 'unavailable',
      badgeKey: 'unavailable',
      isActionableLink: false,
      ageDays: null,
      thresholdDays,
      reason: 'No verified official source or direct contact is currently indexed for this scope.',
    };
  }

  if (source.verificationStatus === 'conflicting') {
    return {
      status: 'conflicting',
      badgeKey: 'conflicting',
      isActionableLink: urlValid,
      ageDays: source.lastVerifiedDate ? diffCalendarDays(source.lastVerifiedDate, referenceDate) : null,
      thresholdDays,
      reason: 'Conflicting guidance exists — verify the latest signed TVC/ULB notice before acting.',
    };
  }

  if (
    source.effectiveStatus === 'expired' ||
    source.verificationStatus === 'expired' ||
    (source.expiryDate && isValidIsoDate(source.expiryDate) && isValidIsoDate(referenceDate) && diffCalendarDays(source.expiryDate, referenceDate) > 0)
  ) {
    return {
      status: 'expired',
      badgeKey: 'expired',
      isActionableLink: urlValid,
      ageDays: source.lastVerifiedDate ? diffCalendarDays(source.lastVerifiedDate, referenceDate) : null,
      thresholdDays,
      reason: source.expiryDate
        ? `Window/notice expired on ${source.expiryDate}. Confirm current notification with the authority.`
        : 'This notice or window is marked expired — confirm the current circular locally.',
    };
  }

  if (hasUrl && !urlValid) {
    return {
      status: 'invalid_url',
      badgeKey: 'invalid_url',
      isActionableLink: false,
      ageDays: null,
      thresholdDays,
      reason: 'URL is not a valid HTTPS official government (.gov.in / .nic.in) domain.',
    };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing_date',
      badgeKey: 'missing_date',
      isActionableLink: urlValid,
      ageDays: null,
      thresholdDays,
      reason: 'Verification date is missing or invalid — treat this detail as unverified.',
    };
  }

  const ageDays = diffCalendarDays(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'missing_date',
      badgeKey: 'missing_date',
      isActionableLink: urlValid,
      ageDays: null,
      thresholdDays,
      reason: 'Unable to calculate verification age from the supplied reference date.',
    };
  }

  if (ageDays < 0) {
    return {
      status: 'future_date',
      badgeKey: 'future_date',
      isActionableLink: urlValid,
      ageDays,
      thresholdDays,
      reason: `Verification date (${source.lastVerifiedDate}) is in the future relative to ${referenceDate}.`,
    };
  }

  if (source.verificationStatus === 'stale' || ageDays > thresholdDays) {
    return {
      status: 'stale',
      badgeKey: 'stale',
      isActionableLink: urlValid,
      ageDays,
      thresholdDays,
      reason: `Last verified ${ageDays} days ago (exceeds the ${thresholdDays}-day review window). Re-verify on the official portal.`,
    };
  }

  if (source.verificationStatus === 'unverified') {
    return {
      status: 'unverified',
      badgeKey: 'unverified',
      isActionableLink: urlValid,
      ageDays,
      thresholdDays,
      reason: 'Portal root is reachable, but specific street-vendor rules/fees/contacts have not yet been verified.',
    };
  }

  return {
    status: 'verified',
    badgeKey: 'verified',
    isActionableLink: urlValid,
    ageDays,
    thresholdDays,
    reason: `Verified on ${source.lastVerifiedDate} (${ageDays} days ago; within ${thresholdDays}-day window).`,
  };
}

/**
 * Computes source health counts for the administrator maintenance dashboard.
 */
export function summarizeSourceHealth(sources = BASELINE_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: 0,
    verified: 0,
    unverified: 0,
    stale: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    needsReview: 0,
    localDrafts: 0,
  };
  for (const src of sources) {
    counts.total += 1;
    const evaluation = evaluateSourceFreshness(src, referenceDate);
    if (src.dataKind === 'local_admin_draft') counts.localDrafts += 1;
    if (evaluation.status === 'verified') {
      counts.verified += 1;
    } else if (evaluation.status === 'stale') {
      counts.stale += 1;
      counts.needsReview += 1;
    } else if (evaluation.status === 'conflicting' || evaluation.status === 'future_date') {
      counts.conflicting += 1;
      counts.needsReview += 1;
    } else if (evaluation.status === 'expired' || evaluation.status === 'invalid_url') {
      counts.expired += 1;
      counts.needsReview += 1;
    } else if (evaluation.status === 'unavailable') {
      counts.unavailable += 1;
      counts.needsReview += 1;
    } else {
      counts.unverified += 1;
      counts.needsReview += 1;
    }
  }
  return counts;
}

/**
 * Lists ULB profiles matching a selected stateCode (always falls back cleanly).
 */
export function getUlbsForState(stateCode) {
  const normalized = sanitizePlainLine(stateCode, 16).toUpperCase();
  const matches = ULB_PROFILES.filter((u) => u.stateCode === normalized);
  if (matches.length > 0) return matches;
  return ULB_PROFILES.filter((u) => u.id === 'generic-ulb');
}

/**
 * Core jurisdiction-aware workflow router.
 * Explicitly refuses to cross-contaminate contacts between ULBs (e.g. MCD vs NDMC).
 */
export function resolveVendorWorkflow({
  stateCode = 'DL',
  ulbId = '',
  workflowStage = 'survey_status',
  vendorCategory = 'unsure',
  surveyState = 'unknown',
  noticeIssue = 'none',
  referenceDate = DEFAULT_REFERENCE_DATE,
  sources = BASELINE_SOURCES,
} = {}) {
  const warnings = [];
  const state =
    STATE_OPTIONS.find((s) => s.code === stateCode) ||
    STATE_OPTIONS.find((s) => s.code === 'OTHER');

  if (!STATE_OPTIONS.some((s) => s.code === stateCode)) {
    warnings.push(`State code "${sanitizePlainLine(stateCode, 20)}" is not indexed; showing generic statutory guidance.`);
  }

  const candidateUlbs = getUlbsForState(state.code);
  const ulb =
    candidateUlbs.find((u) => u.id === ulbId) ||
    candidateUlbs[0] ||
    ULB_PROFILES.find((u) => u.id === 'generic-ulb');

  if (ulbId && !candidateUlbs.some((u) => u.id === ulbId)) {
    warnings.push(`Selected local body "${sanitizePlainLine(ulbId, 40)}" does not belong to ${state.label}; defaulted to ${ulb.name}.`);
  }

  const stage =
    WORKFLOW_STAGE_CATALOG.find((st) => st.id === workflowStage) ||
    WORKFLOW_STAGE_CATALOG[0];

  if (!WORKFLOW_STAGE_CATALOG.some((st) => st.id === workflowStage)) {
    warnings.push(`Workflow stage "${sanitizePlainLine(workflowStage, 40)}" is unrecognized; showing Survey Status guidance.`);
  }

  const category =
    VENDOR_CATEGORIES.find((c) => c.id === vendorCategory) ||
    VENDOR_CATEGORIES.find((c) => c.id === 'unsure');

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const primarySource = sourceMap.get(ulb.primarySourceId) || sourceMap.get('src-services-india');
  const centralActSource = sourceMap.get('src-sv-act-2014-indiacode');
  const primaryFreshness = evaluateSourceFreshness(primarySource, referenceDate);

  const followUpSteps = [];

  if (stage.id === 'survey_status') {
    if (surveyState === 'not_surveyed' || surveyState === 'omitted_or_objected') {
      followUpSteps.push('Ask the local TVC/ULB for the latest signed survey notification and whether an objection/inclusion window is open.');
      followUpSteps.push('Keep dated proof of your vending activity and prior submissions; do NOT treat an expired objection window as open.');
      followUpSteps.push('Under Section 3(3), note the statutory protection pending survey completion and CoV issuance; confirm exact local application with legal aid/GRC if facing action.');
    } else if (surveyState === 'surveyed_pending_cov') {
      followUpSteps.push('Keep your survey acknowledgement/slip safe (masked offline copies only).');
      followUpSteps.push('Check directly with your ULB/TVC when draft vendor lists or Certificate of Vending issuance schedules are published.');
    } else if (surveyState === 'cov_issued') {
      followUpSteps.push('Verify your printed category, zone, and spelling against your Certificate of Vending.');
      followUpSteps.push('Switch to the "Renewal & Correction" workflow before expiry or if details need amendment.');
    } else {
      followUpSteps.push('Confirm whether your area has completed a TVC survey within the past 5 years using official ULB notices.');
      followUpSteps.push('Check whether your local body is MCD, NDMC, or another ULB before relying on any portal or helpline.');
    }
  } else if (stage.id === 'cov_application') {
    followUpSteps.push('Download or collect the current official CoV form directly from your ULB/TVC — do not rely on third-party forms.');
    followUpSteps.push(`Check how your local plan defines the "${category.label}" category and required proof.`);
    followUpSteps.push('Obtain a dated submission receipt; an application receipt is NOT a vending certificate or spot guarantee.');
  } else if (stage.id === 'cov_renewal') {
    followUpSteps.push('Confirm renewal window, duration, and any notified fee strictly from your current ULB/State circular (unverified here).');
    followUpSteps.push('For name/detail mismatches, request the official correction channel and keep a dated receipt of every document handed in.');
  } else if (stage.id === 'vending_zones') {
    followUpSteps.push('Request or inspect the signed ward-level vending plan showing Vending, Restricted, and No-Vending zones.');
    followUpSteps.push('If a local market board conflicts with a municipal circular, ask the TVC in writing to clarify which notice is in force.');
  } else if (stage.id === 'fees') {
    followUpSteps.push('Never pay unreceipted cash or transfers to personal UPI handles — confirm the notified municipal fee head first.');
    followUpSteps.push('Keep numbered, dated receipts covering the exact vending period or reclaiming charge.');
  } else if (stage.id === 'grievance') {
    if (noticeIssue === 'eviction_or_relocation_threat') {
      followUpSteps.push('Check whether you received 30 days’ written notice under Section 18 (for CoV holders) and record whether a TVC survey is complete (Section 3(3)).');
    } else if (noticeIssue === 'goods_seizure') {
      followUpSteps.push('Request a signed, itemized seizure list / Panchnama on the spot (Section 19). Record date, perishable items, and officer office.');
    } else if (noticeIssue === 'fee_or_receipt_dispute') {
      followUpSteps.push('Compare the demanded amount against the latest signed ULB fee schedule and request a written receipt.');
    } else if (noticeIssue === 'survey_omission' || noticeIssue === 'certificate_mismatch') {
      followUpSteps.push('File a dated written objection/correction request with the TVC and retain the acknowledgement.');
    }
    followUpSteps.push('If unresolved at the TVC desk, prepare a factual representation for the Section 20 Grievance Redressal Committee (GRC).');
    followUpSteps.push('Further escalation: statutory appeal to the local authority, State grievance portal, CPGRAMS (where applicable), or State RTI for public records.');
  }

  const relevantStatutes = STATUTORY_RIGHTS_SUMMARY.filter((item) => {
    if (stage.id === 'survey_status') return ['sec-3-1', 'sec-3-3', 'sec-22'].includes(item.id);
    if (stage.id === 'cov_application') return ['sec-3-1', 'sec-22'].includes(item.id);
    if (stage.id === 'cov_renewal') return ['sec-22', 'sec-20'].includes(item.id);
    if (stage.id === 'vending_zones') return ['sec-18', 'sec-22'].includes(item.id);
    if (stage.id === 'fees') return ['sec-19', 'sec-20'].includes(item.id);
    return ['sec-3-3', 'sec-18', 'sec-19', 'sec-20'].includes(item.id);
  });

  const transparentAlerts = [];
  if (primaryFreshness.status !== 'verified') {
    transparentAlerts.push({
      severity: primaryFreshness.status,
      title: `Local-body source status: ${primaryFreshness.status}`,
      message: primaryFreshness.reason,
    });
  }
  if (ulb.feeStatus !== 'verified') {
    transparentAlerts.push({
      severity: ulb.feeStatus,
      title: 'Fees not verified in this guide',
      message: ulb.feeSummary,
    });
  }
  if (ulb.deadlineStatus !== 'verified') {
    transparentAlerts.push({
      severity: ulb.deadlineStatus,
      title: 'Deadlines & renewal windows not verified',
      message: ulb.deadlineSummary,
    });
  }
  if (surveyState === 'omitted_or_objected' || noticeIssue === 'survey_omission') {
    transparentAlerts.push({
      severity: 'info',
      title: 'No live survey integration',
      message: 'This tool cannot verify whether your name appears on a live TVC survey list or whether an objection window is open today.',
    });
  }

  const linkedPortalUrl = primaryFreshness.isActionableLink
    ? cleanPortalUrlForShare(primarySource.url)
    : '';

  return {
    state,
    ulb,
    stage,
    category,
    surveyState,
    noticeIssue,
    primarySource: primarySource || null,
    primaryFreshness,
    centralActSource: centralActSource || null,
    linkedPortalUrl,
    followUpSteps,
    relevantStatutes,
    transparentAlerts,
    warnings,
    liveStatusClaimed: false,
    ruleVersion: GUIDE_META.ruleVersion,
  };
}

/**
 * Searches indexed ULB/TVC contact entries strictly by city, state, or ULB name.
 * Never returns another ULB's helpline as a fallback match.
 */
export function searchUlbContacts(query = '', referenceDate = DEFAULT_REFERENCE_DATE, sources = BASELINE_SOURCES) {
  const normalized = sanitizePlainLine(query, 80).toLowerCase();
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const searchable = ULB_PROFILES.filter((u) => u.id !== 'generic-ulb');

  const matches = searchable.filter((ulb) => {
    if (!normalized) return true;
    const state = STATE_OPTIONS.find((s) => s.code === ulb.stateCode);
    const haystack = [
      ulb.name,
      ulb.cityLabel,
      ulb.stateCode,
      state?.label || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });

  return matches.map((ulb) => {
    const src = sourceMap.get(ulb.contactRecord.sourceId) || null;
    const freshness = evaluateSourceFreshness(src, referenceDate);
    return {
      ulbId: ulb.id,
      ulbName: ulb.name,
      cityLabel: ulb.cityLabel,
      stateCode: ulb.stateCode,
      coverageWarning: ulb.coverageWarning,
      contact: { ...ulb.contactRecord },
      source: src,
      freshness,
      safePortalUrl: freshness.isActionableLink && src ? cleanPortalUrlForShare(src.url) : '',
    };
  });
}

/**
 * Generates a privacy-safe, plain-text representation draft for TVC / GRC preparation.
 * Does NOT submit anywhere or provide legal advice.
 */
export function buildGrievanceDraft({
  stateCode = 'DL',
  ulbId = 'dl-mcd',
  noticeIssue = 'survey_omission',
  incidentDate = '',
  summary = '',
  referenceLabel = '',
  surveyState = 'unknown',
  referenceDate = DEFAULT_REFERENCE_DATE,
  sources = BASELINE_SOURCES,
} = {}) {
  const validation = validateGrievanceDraftInput({
    stateCode,
    noticeIssue,
    incidentDate,
    summary,
  });
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draftText: '', redactionCount: 0 };
  }

  const route = resolveVendorWorkflow({
    stateCode,
    ulbId,
    workflowStage: 'grievance',
    surveyState,
    noticeIssue,
    referenceDate,
    sources,
  });

  const redacted = redactSensitiveText(summary, 1200);
  const maskedRef = maskShortRef(referenceLabel);

  const issueLabels = {
    survey_omission: 'Survey Omission / Inclusion Objection (Section 3)',
    eviction_or_relocation_threat: 'Eviction or Relocation Notice Concern (Sections 3(3) & 18)',
    goods_seizure: 'Goods Seizure / Inventory Memo & Reclaiming (Section 19)',
    fee_or_receipt_dispute: 'Fee Schedule or Receipt Transparency Concern',
    certificate_mismatch: 'Certificate of Vending Detail / Identity Correction',
  };

  const lines = [
    'DRAFT REPRESENTATION — PERSONAL PREPARATION ONLY (NOT SUBMITTED)',
    `Prepared via Civic Help Setu (Independent Guide, Rule ${GUIDE_META.ruleVersion})`,
    '----------------------------------------------------------------',
    `To: Town Vending Committee (TVC) / Grievance Redressal Committee (GRC, Section 20)`,
    `Local Body: ${route.ulb.name} (${route.state.label})`,
    `Subject: ${issueLabels[noticeIssue] || noticeIssue}`,
    `Masked Local Reference: ${maskedRef}`,
    incidentDate ? `Date of Incident / Notice: ${incidentDate}` : 'Date of Incident / Notice: [Fill in before submitting]',
    `Survey / CoV Status (self-reported): ${surveyState}`,
    '',
    'Factual Summary (sensitive IDs automatically masked):',
    redacted.sanitized,
    '',
    'Points to Verify Before Submitting Officially:',
    '- Confirm the exact office/committee address and current rules for this ULB.',
    '- Attach copies only of locally required proof and keep dated receipts.',
    '- Never include full Aadhaar/bank details in public copies.',
    '',
    'Statutory Reference (for verification):',
    'Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014',
    'India Code: https://www.indiacode.nic.in/handle/123456789/2122',
    '----------------------------------------------------------------',
    'Note: This draft does not constitute legal advice or guarantee any outcome.',
  ];

  return {
    valid: true,
    errors: [],
    draftText: lines.join('\n'),
    redactionCount: redacted.redactionCount,
    maskedRef,
  };
}

/**
 * Validates and applies an administrator data maintenance update into local staging.
 */
export function applyAdminSourceUpdate(existingOverrides = [], draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const cleanId = sanitizePlainLine(draft.id, 64).toLowerCase();
  const candidate = {
    id: cleanId,
    title: sanitizePlainLine(draft.title, 180),
    authority: sanitizePlainLine(draft.authority, 160),
    jurisdiction: sanitizePlainLine(draft.jurisdiction, 180),
    url: sanitizePlainLine(draft.url, 300),
    isContactRecord: Boolean(draft.isContactRecord),
    lastVerifiedDate: sanitizePlainLine(draft.lastVerifiedDate, 10),
    expiryDate: sanitizePlainLine(draft.expiryDate, 10),
    effectiveStatus: sanitizePlainLine(draft.effectiveStatus, 24) || 'unknown',
    verificationStatus: sanitizePlainLine(draft.verificationStatus, 24) || 'unverified',
    notes: redactSensitiveText(sanitizePlainBlock(draft.notes, 800)).sanitized,
    changeReason: redactSensitiveText(sanitizePlainLine(draft.changeReason, 300)).sanitized,
    claimsLiveStatus: Boolean(draft.claimsLiveStatus),
    updatedAt: referenceDate,
    dataKind: 'local_admin_draft',
  };

  const validation = validateAdminUpdateDraft(candidate, { isOfficialUrlFn: isOfficialGovUrl });
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, overrides: existingOverrides };
  }

  const next = Array.isArray(existingOverrides)
    ? existingOverrides.filter((item) => item.id !== candidate.id)
    : [];
  next.unshift(candidate);
  return { valid: true, errors: [], record: candidate, overrides: next };
}

/**
 * Exports local admin maintenance overrides as a sanitized JSON bundle for PR review.
 */
export function exportMaintenanceBundleJson(overrides = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportType: 'street-vendor-cov-tvc-admin-maintenance-staging',
      guideIssue: GUIDE_META.issueNumber,
      ruleVersion: GUIDE_META.ruleVersion,
      exportedForReferenceDate: referenceDate,
      notice:
        'Local staging bundle only. Maintainers must verify every URL and date on official .gov.in/.nic.in sources before merging.',
      claimsLiveStatus: false,
      records: Array.isArray(overrides) ? overrides : [],
    },
    null,
    2,
  );
}

/**
 * Exports merged source directory health as formula-safe CSV.
 */
export function exportMaintenanceBundleCsv(sources = BASELINE_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const header = [
    'id',
    'title',
    'authority',
    'jurisdiction',
    'url',
    'declared_status',
    'evaluated_status',
    'effective_status',
    'last_verified_date',
    'expiry_date',
    'is_contact_record',
    'data_kind',
    'evaluation_reason',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = sources.map((src) => {
    const ev = evaluateSourceFreshness(src, referenceDate);
    return [
      src.id,
      src.title,
      src.authority,
      src.jurisdiction,
      src.url || '',
      src.verificationStatus,
      ev.status,
      src.effectiveStatus,
      src.lastVerifiedDate || '',
      src.expiryDate || '',
      src.isContactRecord ? 'yes' : 'no',
      src.dataKind,
      ev.reason,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

/**
 * Safely parses and validates an imported administrator JSON staging bundle.
 */
export function parseMaintenanceBundleJson(rawText = '') {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { valid: false, errors: ['Paste a JSON staging bundle before importing.'], records: [] };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, errors: ['Invalid JSON syntax. Please check the pasted bundle.'], records: [] };
  }
  if (!parsed || !Array.isArray(parsed.records)) {
    return { valid: false, errors: ['Bundle must include a "records" array.'], records: [] };
  }
  const accepted = [];
  const errors = [];
  for (let i = 0; i < parsed.records.length; i += 1) {
    const rec = parsed.records[i];
    const res = applyAdminSourceUpdate(accepted, {
      ...rec,
      changeReason: rec?.changeReason || 'Imported via staging bundle',
    });
    if (!res.valid) {
      errors.push(`Record ${i + 1} (${sanitizePlainLine(rec?.id || 'unknown', 40)}): ${res.errors.join(' ')}`);
    } else {
      accepted.splice(0, accepted.length, ...res.overrides);
    }
  }
  if (errors.length > 0) {
    return { valid: false, errors, records: [] };
  }
  return { valid: true, errors: [], records: accepted };
}

/**
 * Exports citizen follow-up tracker entries as a privacy-safe CSV.
 */
export function exportCitizenLogCsv(entries = []) {
  const header = [
    'masked_ref',
    'title',
    'workflow_stage',
    'state_code',
    'status',
    'action_date',
    'next_followup_date',
    'notes_redacted',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = (Array.isArray(entries) ? entries : []).map((entry) =>
    [
      maskShortRef(entry.refLabel || entry.id),
      entry.title,
      entry.workflowStage,
      entry.stateCode,
      entry.status,
      entry.actionDate || '',
      entry.nextFollowUpDate || '',
      redactSensitiveText(entry.notes || '').sanitized,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}
