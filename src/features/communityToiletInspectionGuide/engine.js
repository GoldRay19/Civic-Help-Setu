/**
 * @file engine.js
 * @description Pure domain logic for the Community Toilet Maintenance Inspection
 * and Complaint Guide (#7895): freshness audit, channel resolution, validation,
 * privacy-safe redaction, and draft generation.
 */

import {
  redactPersonalData,
  redactSecrets,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  BOARD_STATUS_OPTIONS,
  FACILITY_TYPES,
  GUIDE_META,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';

export { safeHttpUrl, sanitizePlainText };

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const EXTRA_SENSITIVE_RULES = [
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  [
    /\b(?:ticket|complaint|grievance|docket|ref|token|receipt|tender|contract|challan)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[A-Z0-9/-]{3,32}\b/gi,
    '[REDACTED_REF]',
  ],
  [
    /\b(?:name|caretaker|attendant|supervisor|complainant|resident)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [
    /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi,
    '[REDACTED_UPI]',
  ],
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

const SENSITIVE_CATEGORY_LABELS = Object.freeze([
  ['[REDACTED_AADHAAR]', 'Aadhaar-like number'],
  ['[REDACTED_PAN]', 'PAN-like identifier'],
  ['[REDACTED_ID]', 'Government ID number'],
  ['[REDACTED_PHONE]', 'Phone number'],
  ['[REDACTED_EMAIL]', 'Email address'],
  ['[REDACTED_SECRET]', 'Secret or token'],
  ['[REDACTED_OTP]', 'OTP or PIN'],
  ['[REDACTED_ACCOUNT]', 'Bank account number'],
  ['[REDACTED_IFSC]', 'IFSC code'],
  ['[REDACTED_UPI]', 'UPI handle'],
  ['[REDACTED_CARD]', 'Card-like number'],
  ['[REDACTED_REF]', 'Ticket or contract reference ID'],
  ['[REDACTED_NAME]', 'Personal name'],
  ['[REDACTED_LOCATION]', 'Exact GPS coordinates'],
]);

function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function getDaysSince(dateStr, referenceDate = GUIDE_META.referenceDate) {
  const target = parseIsoDateUtc(dateStr);
  const ref = parseIsoDateUtc(referenceDate);
  if (target === null || ref === null) return null;
  return Math.floor((ref - target) / MS_PER_DAY);
}

export function evaluateFreshness(
  record,
  {
    referenceDate = GUIDE_META.referenceDate,
    thresholdDays = GUIDE_META.freshnessThresholdDays,
  } = {}
) {
  if (!record || typeof record !== 'object') {
    return {
      status: 'unavailable',
      label: 'UNAVAILABLE',
      daysOld: null,
      reason: 'No verification record is available.',
    };
  }

  if (record.declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'UNAVAILABLE',
      daysOld: getDaysSince(record.lastVerifiedAt, referenceDate),
      reason: 'Live or local records are not integrated; manual verification is required.',
    };
  }

  if (record.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'CONFLICTING',
      daysOld: getDaysSince(record.lastVerifiedAt, referenceDate),
      reason: 'Official or local notices differ; verify directly on the site board or portal.',
    };
  }

  const daysOld = getDaysSince(record.lastVerifiedAt, referenceDate);
  if (daysOld === null || daysOld < 0) {
    return {
      status: 'unavailable',
      label: 'UNAVAILABLE',
      daysOld: null,
      reason: 'Last-verified date is missing or invalid; verify directly on the official portal.',
    };
  }

  if (daysOld > thresholdDays) {
    return {
      status: 'outdated',
      label: 'OUTDATED',
      daysOld,
      reason: `Last verified ${daysOld} days ago (exceeds ${thresholdDays}-day limit). Re-check before acting.`,
    };
  }

  if (record.declaredStatus === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'JURISDICTION-SPECIFIC',
      daysOld,
      reason: 'General baseline only — local helpline, fees, and SLAs must be confirmed with your ULB.',
    };
  }

  return {
    status: 'verified',
    label: 'VERIFIED',
    daysOld,
    reason: `Verified within the last ${thresholdDays} days (${daysOld} days ago).`,
  };
}

export function getAuditedSources(options = {}) {
  const { tier = 'all', freshness = 'all', referenceDate = GUIDE_META.referenceDate } = options;
  return OFFICIAL_SOURCES.map((src) => ({
    ...src,
    safeUrl: safeHttpUrl(src.sourceUrl),
    freshness: evaluateFreshness(src, { referenceDate }),
  })).filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness === 'verified' && src.freshness.status !== 'verified') return false;
    if (freshness === 'needs_review' && src.freshness.status === 'verified') return false;
    return true;
  });
}

export function redactComplaintText(input = '') {
  if (input === null || input === undefined) return '';
  let out = sanitizePlainText(String(input), { max: 600, multiline: true });
  out = redactSecrets(out);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_RULES) {
    out = out.replace(pattern, replacement);
  }
  out = redactPersonalData(out);
  // Run trailing patterns again in case redaction exposed separators cleanly
  for (const [pattern, replacement] of EXTRA_SENSITIVE_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function detectSensitiveCategories(input = '') {
  if (typeof input !== 'string' || !input.trim()) return [];
  const redacted = redactComplaintText(input);
  return SENSITIVE_CATEGORY_LABELS.filter(([token]) => redacted.includes(token)).map(
    ([, label]) => label
  );
}

export function resolveResponsibleChannel({
  jurisdictionId = 'national_central',
  facilityTypeId = 'community_toilet',
  boardStatusId = 'unsure',
  selectedCategoryIds = [],
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0];
  const facilityType =
    FACILITY_TYPES.find((item) => item.id === facilityTypeId) || FACILITY_TYPES[0];
  const boardStatus =
    BOARD_STATUS_OPTIONS.find((item) => item.id === boardStatusId) ||
    BOARD_STATUS_OPTIONS[3];
  const freshness = evaluateFreshness(profile, { referenceDate });

  const isNonMunicipal = facilityType.id === 'transit_or_other';
  const hasAccessibilityIssue = selectedCategoryIds.includes('accessibility');
  const hasFeeIssue = selectedCategoryIds.includes('fee_receipt_board');
  const hasHighUrgencyIssue = selectedCategoryIds.some((id) => {
    const cat = ISSUE_CATEGORIES.find((c) => c.id === id);
    return cat?.urgency === 'high';
  });

  const primaryAuthority = isNonMunicipal
    ? 'Managing Transit / Campus Agency (confirm outside municipal ward)'
    : profile.ulbName;
  const primaryOffice = isNonMunicipal
    ? 'Station Manager / Depot Superintendent / Agency Grievance Desk'
    : profile.officeRole;
  const primaryPortalLabel = isNonMunicipal
    ? 'Indian Railways / CPGRAMS Official Portal'
    : profile.portalLabel;
  const primaryPortalUrl = safeHttpUrl(
    isNonMunicipal ? 'https://pgportal.gov.in/' : profile.portalUrl
  );

  const contractorNote =
    boardStatus.id === 'posted'
      ? 'Check the posted agency name and municipal helpline. Even when a contractor manages daily cleaning, the owning authority remains accountable for supervision.'
      : 'Contractor identity, tender ID, and shift schedule are [UNAVAILABLE] unless verified on the physical board or requested under the RTI Act, 2005.';

  const notices = [];
  if (isNonMunicipal) {
    notices.push({
      tone: 'warning',
      text: 'Non-municipal facility selected: verify station, depot, highway, or campus ownership before filing with a municipal ward office.',
    });
  }
  if (freshness.status === 'outdated') {
    notices.push({
      tone: 'warning',
      text: `Jurisdiction profile flagged [OUTDATED]: ${freshness.reason} Confirm helplines and menus directly on the official portal.`,
    });
  }
  if (freshness.status === 'conflicting') {
    notices.push({
      tone: 'warning',
      text: 'Jurisdiction profile flagged [CONFLICTING]: local user-charge and service notices vary. Rely only on the site-specific municipal order or receipt.',
    });
  }
  if (freshness.status === 'unavailable' || freshness.status === 'incomplete') {
    notices.push({
      tone: 'info',
      text: `${profile.name}: local helpline, SLA deadlines, and user-charge rules are not pre-loaded here — verify directly with your ULB.`,
    });
  }
  if (hasHighUrgencyIssue) {
    notices.push({
      tone: 'error',
      text: 'Safety or sewage hazard selected: for exposed live wires, structural danger, raw sewage overflow, or personal safety threats, contact local emergency or municipal control rooms directly — do not rely only on web forms.',
    });
  }
  if (hasFeeIssue) {
    notices.push({
      tone: 'info',
      text: 'User-charge reminder: no uniform national fee is assumed. Check the posted rate chart or request the approved fee schedule via RTI.',
    });
  }

  const linkedSources = OFFICIAL_SOURCES.filter(
    (s) =>
      profile.sourceIds.includes(s.id) ||
      (isNonMunicipal && s.id === 'src_railways') ||
      (hasAccessibilityIssue && (s.id === 'src_depwd' || s.id === 'src_indiacode'))
  ).map((src) => ({
    ...src,
    safeUrl: safeHttpUrl(src.sourceUrl),
    freshness: evaluateFreshness(src, { referenceDate }),
  }));

  return {
    profile,
    facilityType,
    boardStatus,
    freshness,
    isNonMunicipal,
    hasAccessibilityIssue,
    hasHighUrgencyIssue,
    primaryAuthority,
    primaryOffice,
    primaryPortalLabel,
    primaryPortalUrl,
    helpline: isNonMunicipal ? null : profile.helpline,
    helplineNote: isNonMunicipal
      ? 'Verify the specific station, depot, or highway authority helpline directly — municipal numbers may not cover this site.'
      : profile.helplineNote,
    contractorNote,
    notices,
    linkedSources,
  };
}

export function validateInspectionInput(input = {}, options = {}) {
  const referenceDate = options.referenceDate || GUIDE_META.referenceDate;
  const errors = {};

  if (!Array.isArray(input.selectedCategoryIds) || input.selectedCategoryIds.length === 0) {
    errors.selectedCategoryIds = 'Select at least one issue category observed during inspection.';
  }

  if (input.jurisdictionId === 'other_city') {
    const cityClean = sanitizePlainText(input.cityName || '', { max: 80 });
    if (cityClean.length < 2) {
      errors.cityName = 'Enter the city, town, or panchayat name for unlisted jurisdictions.';
    }
  }

  const wardClean = sanitizePlainText(input.wardOrLocality || '', { max: 100 });
  if (wardClean.length < 2) {
    errors.wardOrLocality = 'Enter the ward, zone, or public locality name (do not enter your home address).';
  }

  const landmarkClean = sanitizePlainText(input.landmark || '', { max: 120 });
  if (landmarkClean.length < 3) {
    errors.landmark = 'Enter a nearby public landmark so inspectors can find the toilet block.';
  }

  const dateVal = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';
  if (!dateVal) {
    errors.observedDate = 'Enter the date you observed the issue.';
  } else {
    const diff = getDaysSince(dateVal, referenceDate);
    if (diff === null) {
      errors.observedDate = 'Enter a valid date in YYYY-MM-DD format.';
    } else if (diff < 0) {
      errors.observedDate = `Observation date cannot be after ${referenceDate}.`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildPrivacySafeDraft(input = {}, options = {}) {
  const referenceDate = options.referenceDate || GUIDE_META.referenceDate;
  const validation = validateInspectionInput(input, { referenceDate });
  if (!validation.isValid) {
    return {
      ok: false,
      errors: validation.errors,
      draftText: '',
      redactedCategories: [],
      channel: null,
    };
  }

  const channel = resolveResponsibleChannel({
    jurisdictionId: input.jurisdictionId,
    facilityTypeId: input.facilityTypeId,
    boardStatusId: input.boardStatusId,
    selectedCategoryIds: input.selectedCategoryIds,
    referenceDate,
  });

  const selectedCategories = ISSUE_CATEGORIES.filter((cat) =>
    input.selectedCategoryIds.includes(cat.id)
  );
  const failedItems = selectedCategories.flatMap((cat) =>
    cat.inspectionPrompts.filter((p) => (input.flaggedPromptIds || []).includes(p.id))
  );

  const rawLocationBlob = [input.cityName, input.wardOrLocality, input.landmark]
    .filter(Boolean)
    .join(' | ');
  const cityLabel =
    input.jurisdictionId === 'other_city'
      ? redactComplaintText(input.cityName)
      : channel.profile.name;
  const safeWard = redactComplaintText(input.wardOrLocality);
  const safeLandmark = redactComplaintText(input.landmark);
  const safeNotes = redactComplaintText(input.notes || '');

  const redactedCategories = Array.from(
    new Set([
      ...detectSensitiveCategories(rawLocationBlob),
      ...detectSensitiveCategories(input.notes || ''),
    ])
  );

  const lines = [
    'COMMUNITY TOILET MAINTENANCE COMPLAINT DRAFT (PRIVACY-SAFE)',
    'Prepared with Civic Help Setu (independent guide — NOT submitted automatically)',
    '----------------------------------------------------------------',
    `Jurisdiction / Authority: ${channel.primaryAuthority}`,
    `Responsible Office: ${channel.primaryOffice}`,
    `Official Portal: ${channel.primaryPortalUrl || 'Unavailable — verify locally'}`,
    `Data Freshness Status: ${channel.freshness.label} (last verified ${channel.profile.lastVerifiedAt})`,
    `City / Area: ${cityLabel}`,
    `Facility Type: ${channel.facilityType.label}`,
    `Ward / Zone / Locality: ${safeWard}`,
    `Nearest Public Landmark: ${safeLandmark}`,
    `Date Observed: ${input.observedDate.trim()}`,
    `On-Site Maintenance Board: ${channel.boardStatus.label}`,
    `Earlier Complaint Raised?: ${input.hasPriorComplaint ? 'Yes (keep ticket reference ID offline)' : 'No / First report'}`,
    '',
    'Issue Categories:',
    ...selectedCategories.map((cat) => `- ${cat.label}`),
  ];

  if (failedItems.length > 0) {
    lines.push('', 'Specific Checklist Gaps Observed:');
    failedItems.forEach((item) => {
      lines.push(`- ${item.text}`);
    });
  }

  if (safeNotes) {
    lines.push('', 'Additional Observations (automatically redacted):', safeNotes);
  }

  lines.push(
    '',
    'Requested Action:',
    '- Please inspect the facility block at the landmark above and restore safe, hygienic operation.',
    '- Confirm the responsible maintenance contractor/supervisor channel if the board is missing or unreadable.',
    channel.hasAccessibilityIssue
      ? '- Review barrier-free access and grab-bar / stall availability under applicable accessibility standards (RPwD Act, 2016).'
      : '- Confirm corrective maintenance status through your official municipal grievance portal.',
    '',
    'Privacy Reminder:',
    '- Attach only photos that crop out faces, bystanders, and personal documents.',
    '- Enter any official contact details or prior ticket numbers only on the verified government portal.'
  );

  return {
    ok: true,
    errors: {},
    draftText: lines.join('\n'),
    redactedCategories,
    channel,
  };
}
