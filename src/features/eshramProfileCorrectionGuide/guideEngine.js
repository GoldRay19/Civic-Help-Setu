/**
 * @file guideEngine.js
 * @description Domain engine for Issue #3304: Unorganised-Worker eShram Profile Correction
 * and Record-Safety Guide.
 *
 * Guarantees:
 * - Never asks for OTPs or full identity numbers (`requiresFullIdOrOtp: false`).
 * - Clarifies registration alone does not guarantee benefits (`guaranteesSpecificBenefit: false`).
 * - Never submits official updates (`submitsOfficialCorrection: false`).
 * - Never substitutes or auto-enrols State gig-worker welfare boards (`replacesStateWelfareBoard: false`).
 */

import {
  CATALOG_REFERENCE_DATE,
  CORRECTION_CHANNELS,
  FRESHNESS_THRESHOLDS,
  MISMATCH_CATEGORIES,
  NO_BENEFIT_GUARANTEE_GUARDRAIL,
  SELF_CHECK_ITEMS,
  STATE_WELFARE_CONTEXTS,
  TRACKER_CHANNELS,
  TRACKER_STATUS_OPTIONS,
  WORKER_WORK_PROFILES,
} from './catalog.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check official portal)',
  unverified: 'Unverified / Missing verification date',
});

/**
 * Checks whether a value is a strict YYYY-MM-DD calendar date.
 * @param {string | null | undefined} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Computes signed day difference (endDate - startDate) for strict ISO dates.
 * @param {string | null | undefined} startDate
 * @param {string | null | undefined} endDate
 * @returns {number | null}
 */
export function diffDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const a = new Date(`${startDate}T00:00:00Z`).getTime();
  const b = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates source verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', label: FRESHNESS_LABELS.unverified, ageDays: null };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingDays) {
    return { status: 'fresh', label: FRESHNESS_LABELS.fresh, ageDays };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleDays) {
    return { status: 'aging', label: FRESHNESS_LABELS.aging, ageDays };
  }
  return { status: 'stale', label: FRESHNESS_LABELS.stale, ageDays };
}

/**
 * Resolves a State welfare context with explicit non-substituting fallback.
 * @param {string} stateContextId
 */
export function resolveStateWelfareContext(stateContextId) {
  const found =
    STATE_WELFARE_CONTEXTS.find((item) => item.id === stateContextId) ??
    STATE_WELFARE_CONTEXTS.find((item) => item.id === 'other_state_ut');

  return {
    ...found,
    boardPortalUrl: isSafeAuthorityUrl(found.boardPortalUrl) ? found.boardPortalUrl : null,
    secondaryUrl: isSafeAuthorityUrl(found.secondaryUrl) ? found.secondaryUrl : null,
  };
}

function makeLink(label, url) {
  return isSafeAuthorityUrl(url) ? { label, url } : null;
}

function resolveChannelById(channelId) {
  const found = CORRECTION_CHANNELS.find((item) => item.id === channelId) ?? CORRECTION_CHANNELS[0];
  return {
    ...found,
    url: isSafeAuthorityUrl(found.url) ? found.url : null,
  };
}

/**
 * Diagnoses an e-Shram registration-data mismatch and routes the worker to official
 * correction channels without duplicating e-Shram or State gig-worker welfare-board records.
 *
 * @param {object} [params]
 * @param {string} [params.mismatchId]
 * @param {string} [params.workProfileId]
 * @param {string} [params.stateContextId]
 * @param {'yes' | 'no' | 'unsure'} [params.hasActiveAadhaarMobile]
 */
export function diagnoseMismatchAndRoute({
  mismatchId = 'aadhaar_demographic',
  workProfileId = 'platform_gig_worker',
  stateContextId = 'central_only',
  hasActiveAadhaarMobile = 'yes',
} = {}) {
  const mismatch =
    MISMATCH_CATEGORIES.find((item) => item.id === mismatchId) ?? MISMATCH_CATEGORIES[0];
  const workProfile =
    WORKER_WORK_PROFILES.find((item) => item.id === workProfileId) ?? WORKER_WORK_PROFILES[0];
  const stateContext = resolveStateWelfareContext(stateContextId);

  let primaryChannel = resolveChannelById(mismatch.primaryChannelId);
  let followUpChannel = resolveChannelById(mismatch.followUpChannelId);
  const warnings = [];
  const actionSteps = [...mismatch.steps];

  if (hasActiveAadhaarMobile !== 'yes' && primaryChannel.id === 'eshram_self_portal') {
    primaryChannel = resolveChannelById('csc_assisted');
    followUpChannel = resolveChannelById('uidai_myaadhaar');
    warnings.push(
      'Because your Aadhaar-linked mobile number is inactive or unconfirmed, online OTP self-service on register.eshram.gov.in may fail. Use a Common Service Centre (CSC) biometric update first or update your mobile number at an Aadhaar Seva Kendra.',
    );
    actionSteps.unshift(
      'Do not attempt repeated OTP retries or start a second registration: use CSC biometric authentication for immediate update access or link your new mobile at an Aadhaar Seva Kendra.',
    );
  }

  if (
    workProfile.id === 'platform_gig_worker' ||
    workProfile.id === 'unsure_aggregator_onboarded'
  ) {
    warnings.push(
      'Platform Aggregator & Welfare-Board Anti-Duplication Rule: Major platforms onboard worker records via the e-Shram Aggregator Module. Always check "Already Registered -> Update Profile / Know Your UAN" before trying fresh registration, and never confuse central e-Shram updates with your separate State Gig-Worker Welfare Board registration.',
    );
  }

  if (workProfile.id === 'mixed_migrant_worker') {
    warnings.push(
      'Inter-State Migrant Portability Rule: Your 12-digit e-Shram UAN is portable nationwide. Update only Current Address for your work city — do NOT create a second e-Shram UAN after relocating, and check destination vs home State welfare-board rules separately.',
    );
  }

  if (stateContext.isFallback) {
    warnings.push(
      'Other State / UT selected: Civic Help Setu will never substitute another state’s welfare-board portal. Confirm directly with your State/UT Labour Department via the CLC directory while keeping your single central e-Shram UAN updated.',
    );
  }

  const verifiedLinks = [
    primaryChannel.url ? makeLink(`Primary Channel: ${primaryChannel.name}`, primaryChannel.url) : null,
    followUpChannel.url
      ? makeLink(`Secondary / Follow-Up: ${followUpChannel.name}`, followUpChannel.url)
      : null,
    stateContext.boardPortalUrl
      ? makeLink(`State / Board Reference: ${stateContext.boardPortalLabel}`, stateContext.boardPortalUrl)
      : null,
    makeLink('e-Shram Official Grievance Portal (GMS)', 'https://gms.eshram.gov.in/'),
    makeLink('e-Shram Official Helpdesk (14434 / 1800-889-6811)', 'https://eshram.gov.in/helpdesk'),
  ].filter(Boolean);

  const uniqueLinks = [];
  const seenUrls = new Set();
  for (const link of verifiedLinks) {
    if (!seenUrls.has(link.url)) {
      seenUrls.add(link.url);
      uniqueLinks.push(link);
    }
  }

  return {
    mismatch,
    workProfile,
    stateContext,
    primaryChannel,
    followUpChannel,
    selfServicePossible:
      mismatch.selfServicePossible && hasActiveAadhaarMobile === 'yes',
    actionSteps,
    warnings,
    antiDuplicationNote: `${mismatch.duplicationWarning} ${stateContext.separationRule}`,
    benefitCaveat: NO_BENEFIT_GUARANTEE_GUARDRAIL,
    verifiedLinks: uniqueLinks,
    guaranteesSpecificBenefit: false,
    submitsOfficialCorrection: false,
    replacesStateWelfareBoard: false,
    requiresFullIdOrOtp: false,
  };
}

/**
 * Evaluates self-check checklist progress grouped by stage.
 * Explicitly guarantees zero OTP or full identity number prompts.
 * @param {string[]} checkedIds
 */
export function resolveSelfCheckChecklist(checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const stagesMap = new Map();

  for (const item of SELF_CHECK_ITEMS) {
    if (!stagesMap.has(item.stage)) {
      stagesMap.set(item.stage, []);
    }
    stagesMap.get(item.stage).push({
      ...item,
      checked: checkedSet.has(item.id),
      officialUrl: isSafeAuthorityUrl(item.officialUrl) ? item.officialUrl : null,
    });
  }

  const totalCount = SELF_CHECK_ITEMS.length;
  const completedCount = SELF_CHECK_ITEMS.filter((item) => checkedSet.has(item.id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    stages: [...stagesMap.entries()].map(([stage, items]) => ({ stage, items })),
    completedCount,
    totalCount,
    percent,
    asksForOtpOrFullIdentityNumber: false,
  };
}

/**
 * Resolves a support/grievance directory record with strict HTTPS check and freshness badge.
 * @param {object} record
 * @param {string} [referenceDate]
 */
export function resolveSupportRecord(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const freshness = evaluateSourceFreshness(record.lastVerifiedDate, referenceDate);
  const safeUrl = isSafeAuthorityUrl(record.url) ? record.url : null;
  return {
    ...record,
    url: safeUrl,
    freshness,
  };
}

/**
 * Filters support and grievance records by category, provenance, freshness, and text query.
 * @param {object[]} records
 * @param {object} [filters]
 */
export function filterSupportRecords(
  records,
  { category = 'all', provenanceType = 'all', freshness = 'all', query = '' } = {},
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return records.filter((rec) => {
    if (category !== 'all' && rec.category !== category) return false;
    if (provenanceType !== 'all' && rec.provenanceType !== provenanceType) return false;
    if (freshness !== 'all' && rec.freshness?.status !== freshness) return false;
    if (normalizedQuery) {
      const haystack = `${rec.title} ${rec.authority} ${rec.channelInfo} ${rec.category} ${rec.benefitCaveat}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Validates a local-only masked tracker entry before saving.
 * Blocks OTPs, full 12-digit Aadhaar/UAN numbers, bank accounts, IFSC, PAN, phones, and emails.
 * @param {object} entry
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateTrackerEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Tracker entry payload is invalid.'] };
  }

  const maskedTag = String(entry.maskedTag || '').trim();
  const submittedDate = String(entry.submittedDate || '').trim();
  const lastCheckedDate = String(entry.lastCheckedDate || '').trim();
  const notes = String(entry.notes || '').trim();

  if (!maskedTag) {
    errors.push('Enter a masked local tag or GMS ticket ID (for example, GMS-2026-014 or UAN-last4-DEMO).');
  }

  if (!isValidIsoDate(submittedDate)) {
    errors.push('Submitted / preparation date must be a valid YYYY-MM-DD calendar date.');
  }

  if (lastCheckedDate) {
    if (!isValidIsoDate(lastCheckedDate)) {
      errors.push('Last checked date must be a valid YYYY-MM-DD calendar date.');
    } else if (isValidIsoDate(submittedDate) && diffDays(submittedDate, lastCheckedDate) < 0) {
      errors.push('Last checked date cannot be earlier than the submitted date.');
    }
  }

  const piiScan = scanSensitiveInput(`${maskedTag} ${notes}`);
  if (piiScan.hasSensitiveData) {
    errors.push(
      `Remove sensitive values (${piiScan.matches.join(', ')}) — never enter OTPs, full 12-digit Aadhaar/UAN numbers, phones, or bank details.`,
    );
  }

  const claimScan = scanUnsafeClaims(notes);
  if (claimScan.hasUnsafeClaim) {
    errors.push(...claimScan.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Evaluates a local tracker entry with portal labels and follow-up guidance.
 * @param {object} entry
 * @param {string} [referenceDate]
 */
export function evaluateTrackerEntry(entry, referenceDate = CATALOG_REFERENCE_DATE) {
  const channel = TRACKER_CHANNELS.find((c) => c.id === entry.channelId);
  const mismatch = MISMATCH_CATEGORIES.find((m) => m.id === entry.mismatchId);
  const statusObj = TRACKER_STATUS_OPTIONS.find((s) => s.id === entry.status);
  const anchorDate = isValidIsoDate(entry.lastCheckedDate)
    ? entry.lastCheckedDate
    : entry.submittedDate;
  const elapsed = diffDays(anchorDate, referenceDate);

  let followupHint =
    'Track status only on official portals (register.eshram.gov.in / gms.eshram.gov.in) using your own masked record.';
  if (entry.status === 'pending_upstream') {
    followupHint =
      'Wait for UIDAI or bank NPCI mapper confirmation, then re-sync e-KYC on register.eshram.gov.in.';
  } else if (elapsed !== null && elapsed >= 15 && entry.status !== 'verified_updated') {
    followupHint = `Elapsed ${elapsed} days since last check — call 14434 or escalate GMS ticket on pgportal.gov.in (CPGRAMS) if unresolved.`;
  } else if (entry.status === 'verified_updated') {
    followupHint =
      'Profile correction confirmed; remember separate scheme eligibility rules apply before any welfare benefit.';
  }

  return {
    ...entry,
    channelLabel: channel?.label ?? entry.channelId,
    mismatchLabel: mismatch?.title ?? entry.mismatchId,
    statusLabel: statusObj?.label ?? entry.status,
    elapsedDaysSinceCheck: elapsed,
    followupHint,
  };
}

/**
 * Exports support & grievance catalog rows to CWE-1236-safe CSV.
 * @param {object[]} records
 * @returns {string}
 */
export function exportSupportCatalogToCsv(records) {
  const headers = [
    'ID',
    'Category',
    'Provenance',
    'Title',
    'Authority',
    'Official URL',
    'Channel Details',
    'Last Verified Date',
    'Freshness Status',
    'Benefit & Safety Caveat',
  ];
  const rows = records.map((rec) => [
    sanitizeCsvCell(rec.id),
    sanitizeCsvCell(rec.category),
    sanitizeCsvCell(rec.isIllustrativeDemo ? '[Illustrative Demo]' : 'Official Portal / Rule'),
    sanitizeCsvCell(rec.title),
    sanitizeCsvCell(rec.authority),
    sanitizeCsvCell(rec.url || ''),
    sanitizeCsvCell(rec.channelInfo),
    sanitizeCsvCell(rec.lastVerifiedDate),
    sanitizeCsvCell(rec.freshness?.label || ''),
    sanitizeCsvCell(rec.benefitCaveat),
  ]);
  return [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Exports local tracker rows to CWE-1236-safe CSV.
 * @param {object[]} entries
 * @param {string} [referenceDate]
 * @returns {string}
 */
export function exportTrackerToCsv(entries, referenceDate = CATALOG_REFERENCE_DATE) {
  const headers = [
    'Entry Type',
    'Masked Reference Tag',
    'Channel',
    'Mismatch Category',
    'Submitted Date',
    'Last Checked Date',
    'Status',
    'Follow-Up Guidance',
    'Masked Notes',
  ];
  const rows = entries.map((raw) => {
    const evaluated = evaluateTrackerEntry(raw, referenceDate);
    return [
      sanitizeCsvCell(raw.isIllustrativeDemo ? '[Illustrative Demo]' : 'Local User Record'),
      sanitizeCsvCell(evaluated.maskedTag),
      sanitizeCsvCell(evaluated.channelLabel),
      sanitizeCsvCell(evaluated.mismatchLabel),
      sanitizeCsvCell(evaluated.submittedDate),
      sanitizeCsvCell(evaluated.lastCheckedDate || ''),
      sanitizeCsvCell(evaluated.statusLabel),
      sanitizeCsvCell(evaluated.followupHint),
      sanitizeCsvCell(evaluated.notes || ''),
    ];
  });
  return [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Validates non-sensitive local preparation plan draft inputs before brief generation.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validatePreparationPlan(draft) {
  const errors = [];
  const workerContext = String(draft?.workerContext || '').trim();
  const mismatchSummary = String(draft?.mismatchSummary || '').trim();
  const welfareBoardNote = String(draft?.welfareBoardNote || '').trim();

  if (!workerContext) {
    errors.push('Describe your non-sensitive work and state context (e.g., Delivery partner, Karnataka).');
  }
  if (!mismatchSummary) {
    errors.push('Summarize what profile field needs correction without entering Aadhaar, UAN, OTP, or bank numbers.');
  }

  const combined = `${workerContext} ${mismatchSummary} ${welfareBoardNote}`;
  const piiScan = scanSensitiveInput(combined);
  if (piiScan.hasSensitiveData) {
    errors.push(
      `Remove sensitive values (${piiScan.matches.join(', ')}) — never enter OTPs, full 12-digit Aadhaar/UAN numbers, phones, emails, or bank details.`,
    );
  }

  const claimScan = scanUnsafeClaims(combined);
  if (claimScan.hasUnsafeClaim) {
    errors.push(...claimScan.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Generates a PII-free, OTP-free local correction preparation brief.
 * @param {object} params
 * @returns {string}
 */
export function buildPreparationPlan({
  workerContext,
  mismatchSummary,
  welfareBoardNote,
  diagnosis,
  checkedItemIds = [],
}) {
  const checklistSummary = resolveSelfCheckChecklist(checkedItemIds);
  const safeContext = redactSensitiveText(String(workerContext || '').trim());
  const safeSummary = redactSensitiveText(String(mismatchSummary || '').trim());
  const safeBoardNote = redactSensitiveText(
    String(welfareBoardNote || '').trim() ||
      'Keep central e-Shram UAN and State welfare-board records separate; never duplicate registrations.',
  );

  return [
    'UNORGANISED-WORKER e-SHRAM PROFILE CORRECTION & RECORD-SAFETY PLAN',
    '====================================================================',
    `Boundary: ${NO_BENEFIT_GUARANTEE_GUARDRAIL}`,
    '',
    `Work & State Context (Non-Sensitive): ${safeContext}`,
    `Selected Mismatch Category: ${diagnosis.mismatch.title}`,
    `Work Profile: ${diagnosis.workProfile.label}`,
    `State / Welfare-Board Context: ${diagnosis.stateContext.name}`,
    `Recommended Primary Official Channel: ${diagnosis.primaryChannel.name} (${diagnosis.primaryChannel.url})`,
    `Follow-Up Official Channel: ${diagnosis.followUpChannel.name} (${diagnosis.followUpChannel.url})`,
    `Self-Check Readiness Completed: ${checklistSummary.completedCount}/${checklistSummary.totalCount} (${checklistSummary.percent}%)`,
    '',
    'Mismatch Summary (Redacted / Masked Only):',
    safeSummary,
    '',
    'Anti-Duplication & Welfare-Board Separation Note:',
    safeBoardNote,
    '',
    'Recommended Official Steps:',
    ...diagnosis.actionSteps.map((step, idx) => `${idx + 1}. ${step}`),
    '',
    'Official e-Shram Support & Grievance Contacts:',
    '- Self-Registration & Profile Update: https://register.eshram.gov.in/',
    '- Grievance Management System (GMS): https://gms.eshram.gov.in/',
    '- Toll-Free Helpline: 14434 / 1800-889-6811 (9 AM–6 PM daily)',
    '- Escalation (CPGRAMS): https://pgportal.gov.in/',
    '- Cyber Fraud / Fake Update Scam Helpline: 1930 (https://cybercrime.gov.in/)',
    '- Free Legal Aid: 15100 (https://nalsa.gov.in/)',
    '',
    'Record-Safety Reminder: Never enter or share your 12-digit Aadhaar, full 12-digit UAN, OTPs, PINs, or bank account numbers.',
  ].join('\n');
}
