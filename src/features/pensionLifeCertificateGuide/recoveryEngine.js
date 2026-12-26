/**
 * Pure domain logic for Issue #5504:
 * Public Pension Life Certificate Submission Channel and Failure Recovery Guide.
 *
 * Strictly forbids storing or accepting biometric data, Aadhaar numbers,
 * Aadhaar Virtual IDs, PANs, phone numbers, OTPs, PINs, passwords,
 * or bank login details.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ADMINISTRATION_CATEGORIES,
  DECEASED_PENSIONER_GUIDANCE,
  FAILURE_SCENARIOS,
  GUIDE_VERIFIED_DATE,
  NON_INFERENCE_NOTICE,
  PENSION_PATHWAYS,
  PRIVACY_NOTICE,
  SUBMISSION_CHANNELS,
} from './catalog.js';

const AADHAAR_VID_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/i;
const PHONE_PATTERN = /(?:\+91[\s-]?)?[6-9]\d{9}\b/;
const BANK_LOGIN_PATTERN =
  /\b(?:bank\s*(?:login|account|a\/c|password|passcode|pin|credentials?|user\s*id|username)|net\s*banking|netbanking|upi\s*pin|atm\s*pin|tpin|mpin|cvv|cif\s*(?:no|number|id)?|customer\s*id|ifsc\s*(?:code|password)|(?:account|a\/c)\s*(?:no\.?|number|#)?\s*[:=]?\s*\d{9,18}|user\s*(?:id|name)\s*(?:and|=|:)|login\s*(?:id|password|credentials?)|(?:sparsh|epfo|uan|portal)\s*(?:password|passcode|pins?|otps?|login)|account\s*password)\b/i;
const SECRET_PATTERN =
  /\b(?:otps?|one[\s-]?time[\s-]?passwords?|pins?(?:\s*(?:code|number))?|passwords?|passcodes?|secret\s*codes?)\b/i;
const BIOMETRIC_DATA_PATTERN =
  /\b(?:biometric\s*(?:data|template|scan|hash|image|capture|dump|file)|biometrics\s*(?:attached|included|saved|uploaded|data|capture|file)|fingerprint\s*(?:scan|template|image|hash|data|base64)|thumb(?:print)?\s*(?:scan|image|template|impression|data|base64)|iris\s*(?:scan|template|image|hash|data)|retinal?\s*(?:scan|template|image|data)|face\s*(?:template|embedding|hash|biometric|base64)|pid\s*block|rd\s*service(?:\s*xml)?|<bios|<skey|data:image\/)\b/i;

export const ALLOWED_FAILURE_CATEGORIES = Object.freeze(
  FAILURE_SCENARIOS.map((scenario) => scenario.id),
);

export const VALID_ADMINISTRATION_CATEGORY_IDS = Object.freeze(
  ADMINISTRATION_CATEGORIES.map((category) => category.id),
);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Inspects arbitrary input text or object for forbidden sensitive credentials,
 * biometric payloads, OTPs, PINs, Aadhaar numbers/VIDs, or bank login details.
 */
export function detectForbiddenSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input || '');
  const reasons = [];

  if (AADHAAR_VID_PATTERN.test(text) || AADHAAR_PATTERN.test(text)) {
    reasons.push('aadhaar_number');
  }
  if (PAN_PATTERN.test(text)) {
    reasons.push('pan_number');
  }
  if (PHONE_PATTERN.test(text)) {
    reasons.push('phone_number');
  }
  if (BIOMETRIC_DATA_PATTERN.test(text)) {
    reasons.push('biometric_data');
  }
  if (BANK_LOGIN_PATTERN.test(text)) {
    reasons.push('bank_login_details');
  }
  if (SECRET_PATTERN.test(text)) {
    reasons.push('otp_pin_or_password');
  }

  return {
    blocked: reasons.length > 0,
    reasons,
    message:
      reasons.length > 0
        ? `Blocked for your safety: remove ${reasons
            .map((r) => r.replace(/_/g, ' '))
            .join(', ')}. Never store Aadhaar biometrics, OTPs, PINs, or bank login details.`
        : '',
  };
}

export function getChannelsForPathway(pathwayId) {
  const pathway = PENSION_PATHWAYS.find((item) => item.id === pathwayId);
  if (!pathway) return [];
  const channelMap = new Map(SUBMISSION_CHANNELS.map((ch) => [ch.id, ch]));
  return pathway.supportedChannelIds
    .map((id) => channelMap.get(id))
    .filter(Boolean);
}

export function filterPathways({ administrationCategory = 'all', search = '' } = {}) {
  const needle = sanitizePlainText(search, { max: 120, multiline: false }).toLowerCase();
  return PENSION_PATHWAYS.filter((pathway) => {
    if (
      administrationCategory &&
      administrationCategory !== 'all' &&
      pathway.administrationCategory !== administrationCategory
    ) {
      return false;
    }
    if (!needle) return true;
    const haystack = [
      pathway.pensionType,
      pathway.issuingAuthority,
      pathway.applicablePeriod,
      pathway.authorityNote,
      pathway.administrationCategory,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function getScenarioById(scenarioId) {
  return FAILURE_SCENARIOS.find((scenario) => scenario.id === scenarioId) || null;
}

export function getPathwayById(pathwayId) {
  return PENSION_PATHWAYS.find((pathway) => pathway.id === pathwayId) || null;
}

/**
 * Returns authority-specific escalation guidance for non-updated status or recovery scenarios.
 */
export function getEscalationGuidanceForPathway(pathwayId, scenarioId = 'delayed_status_sync') {
  const pathway = getPathwayById(pathwayId) || PENSION_PATHWAYS[0];
  if (scenarioId === 'deceased_pensioner') {
    return {
      isDeceasedCase: true,
      heading: DECEASED_PENSIONER_GUIDANCE.heading,
      levels: [
        'Stop any life-certificate renewal or doorstep visit immediately.',
        `Notify ${pathway.issuingAuthority} in writing through its official counter or portal.`,
        'Retain only the written death-notification acknowledgement reference and follow-up date.',
      ],
      officialPortal: safeHttpUrl(DECEASED_PENSIONER_GUIDANCE.sourceUrl),
      requiredNonSensitiveDetails: [
        'Date of written death notification',
        'Office / branch name and acknowledgement reference',
      ],
      neverShare: 'Never enter Aadhaar biometrics, OTPs, PINs, passwords, or bank login details.',
    };
  }

  return {
    isDeceasedCase: false,
    heading: `Escalation Route for Non-Updated Status — ${pathway.pensionType}`,
    levels: [
      pathway.escalationRoute.level1,
      pathway.escalationRoute.level2,
      pathway.escalationRoute.level3,
    ],
    officialPortal: safeHttpUrl(pathway.escalationRoute.escalationUrl),
    requiredNonSensitiveDetails: [
      'Submission date and official channel used',
      'Acknowledgement reference / Pramaan ID or stamped counter slip number',
      'Exact administering authority (and previous authority name if migrated)',
    ],
    neverShare: 'Never share Aadhaar biometrics, OTPs, PINs, passwords, or bank login details.',
  };
}

/**
 * Classifies a failure message or explicit scenario into one of the five
 * supported recovery/guidance scenarios without inferring eligibility or
 * guaranteeing payment.
 */
export function diagnoseFailureScenario({
  scenarioId = '',
  failureMessage = '',
  isDeceasedCase = false,
  authorityChanged = false,
  submittedOffline = false,
} = {}) {
  if (isDeceasedCase || scenarioId === 'deceased_pensioner') {
    return buildDiagnosis('deceased_pensioner', 'Deceased-pensioner flag selected.');
  }

  const explicit = getScenarioById(scenarioId);
  if (explicit) {
    return buildDiagnosis(explicit.id, 'Selected recovery scenario.');
  }

  const text = String(failureMessage || '').toLowerCase();

  if (/\b(?:deceased|expired|passed\s*away|death|demise)\b/.test(text)) {
    return buildDiagnosis(
      'deceased_pensioner',
      'Detected deceased-pensioner reference; routed to separate death-notification guidance.',
    );
  }
  if (
    authorityChanged ||
    /\b(?:sparsh\s*migrat|authority\s*chang|pda\s*chang|wrong\s*pda|wrong\s*agency|transfer(?:red)?\s*to|migrated\s*to|legacy\s*bank)\b/.test(
      text,
    )
  ) {
    return buildDiagnosis(
      'pension_authority_change',
      'Detected pension authority change or migration mismatch.',
    );
  }
  if (
    submittedOffline ||
    /\b(?:offline|paper\s*form|physical\s*form|stamped\s*slip|post\s*office\s*receipt|no\s*internet|branch\s*slip)\b/.test(
      text,
    )
  ) {
    return buildDiagnosis(
      'offline_submission',
      'Detected offline or physical submission record.',
    );
  }
  if (
    /\b(?:pending|not\s*updated|delay(?:ed)?|sync|still\s*showing|pramaan\s*id\s*not\s*reflected|awaiting\s*acceptance)\b/.test(
      text,
    )
  ) {
    return buildDiagnosis(
      'delayed_status_sync',
      'Detected delayed status sync after submission acknowledgement.',
    );
  }
  return buildDiagnosis(
    'failed_authentication',
    'Defaulted to authentication and submission failure recovery guidance.',
  );
}

function buildDiagnosis(scenarioId, reason) {
  const scenario = getScenarioById(scenarioId) || FAILURE_SCENARIOS[0];
  const channelMap = new Map(SUBMISSION_CHANNELS.map((ch) => [ch.id, ch]));
  return {
    scenarioId: scenario.id,
    label: scenario.label,
    categoryLabel: scenario.categoryLabel,
    reason,
    isDeceasedCase: scenario.id === 'deceased_pensioner',
    summary: scenario.summary,
    checklist: scenario.checklist,
    recommendedChannels: scenario.recommendedChannelIds
      .map((id) => channelMap.get(id))
      .filter(Boolean),
    escalationNote: scenario.escalationNote,
    doNotPromiseNote: scenario.doNotPromiseNote,
    nonInferenceNotice: NON_INFERENCE_NOTICE,
  };
}

/**
 * Checks whether a source record's lastVerifiedDate is stale (> maxAgeDays old).
 */
export function checkVerificationStaleness(
  lastVerifiedDate,
  referenceDate = GUIDE_VERIFIED_DATE,
  maxAgeDays = 365,
) {
  if (!isValidIsoDate(lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return {
      isStale: true,
      ageDays: null,
      message: 'Verification date unavailable; confirm directly with the authority.',
    };
  }
  const verifiedMs = new Date(`${lastVerifiedDate}T00:00:00Z`).getTime();
  const refMs = new Date(`${referenceDate}T00:00:00Z`).getTime();
  const ageDays = Math.floor((refMs - verifiedMs) / (1000 * 60 * 60 * 24));
  const isStale = ageDays > maxAgeDays;
  return {
    isStale,
    ageDays,
    message: isStale
      ? `Last verified ${ageDays} days ago; re-verify directly on the official source URL.`
      : `Verified ${Math.max(0, ageDays)} day(s) relative to ${referenceDate}.`,
  };
}

/**
 * Validates and constructs a privacy-safe submission/failure attempt record.
 * Never persists biometric data, Aadhaar numbers, OTPs, PINs, or bank login details.
 */
export function createSubmissionRecord(input = {}) {
  const submissionDate = String(input.submissionDate || '').trim();
  const acknowledgementRef = sanitizePlainText(input.acknowledgementRef || '', {
    max: 64,
    multiline: false,
  });
  const channelId = sanitizePlainText(input.channelId || '', { max: 80, multiline: false });
  const pathwayId = sanitizePlainText(input.pathwayId || '', { max: 80, multiline: false });
  const failureMessage = sanitizePlainText(input.failureMessage || '', {
    max: 320,
    multiline: false,
  });
  const previousAuthority = sanitizePlainText(input.previousAuthority || '', {
    max: 120,
    multiline: false,
  });
  const currentAuthority = sanitizePlainText(input.currentAuthority || '', {
    max: 120,
    multiline: false,
  });
  const failureCategory = sanitizePlainText(input.failureCategory || '', {
    max: 60,
    multiline: false,
  });
  const isOffline = Boolean(input.isOffline);
  const authorityChanged = Boolean(input.authorityChanged);
  const isDeceasedCase = Boolean(input.isDeceasedCase || failureCategory === 'deceased_pensioner');

  const errors = [];
  if (!isValidIsoDate(submissionDate)) {
    errors.push('Enter a valid submission date (YYYY-MM-DD).');
  }
  const pathway = getPathwayById(pathwayId);
  if (!pathway) {
    errors.push('Select a valid pension pathway.');
  }
  const channel = SUBMISSION_CHANNELS.find((ch) => ch.id === channelId);
  if (!channel) {
    errors.push('Select a valid official submission channel.');
  }
  if (isDeceasedCase && !failureMessage) {
    // Allowed — brief non-sensitive note is optional for deceased-pensioner notifications.
  } else if (!acknowledgementRef && !failureMessage) {
    errors.push('Enter either an acknowledgement reference or a plain failure message.');
  }

  const sensitivityCheck = detectForbiddenSensitiveData({
    acknowledgementRef,
    failureMessage,
    previousAuthority,
    currentAuthority,
  });
  if (sensitivityCheck.blocked) {
    errors.push(sensitivityCheck.message);
  }

  if (errors.length > 0) {
    return { ok: false, errors, record: null };
  }

  const diagnosis = diagnoseFailureScenario({
    scenarioId: failureCategory,
    failureMessage,
    isDeceasedCase,
    authorityChanged,
    submittedOffline: isOffline || channel.modeType === 'offline',
  });

  const channelPathwayMismatch = !pathway.supportedChannelIds.includes(channel.id);

  const record = {
    id:
      sanitizePlainText(input.id || '', { max: 80, multiline: false }) ||
      `lc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    submissionDate,
    acknowledgementRef,
    pathwayId: pathway.id,
    pathwayLabel: pathway.pensionType,
    administrationCategory: pathway.administrationCategory,
    issuingAuthority: pathway.issuingAuthority,
    channelId: channel.id,
    channelLabel: channel.label,
    channelPathwayMismatch,
    failureCategory: diagnosis.scenarioId,
    failureMessage,
    isOffline: isOffline || channel.modeType === 'offline',
    authorityChanged: authorityChanged || diagnosis.scenarioId === 'pension_authority_change',
    previousAuthority,
    currentAuthority,
    isDeceasedCase: diagnosis.isDeceasedCase,
    biometricDataStored: false,
    paymentGuaranteed: false,
    eligibilityInferred: false,
    sourceUrl: safeHttpUrl(pathway.sourceUrl),
    lastVerifiedDate: pathway.lastVerifiedDate,
    createdAt: input.createdAt || new Date().toISOString(),
  };

  return { ok: true, errors: [], record, diagnosis };
}

function redactForSummary(text) {
  const clean = sanitizePlainText(text || '', { max: 320, multiline: false });
  if (!clean) return '';
  return detectForbiddenSensitiveData(clean).blocked
    ? '[REDACTED — SENSITIVE DATA REMOVED]'
    : clean;
}

/**
 * Generates a print- and screen-reader-friendly plain-text recovery summary
 * with official provenance metadata and strict disclaimers.
 */
export function buildPrintableSummary({ pathway, diagnosis, records = [], checkedSteps = {} }) {
  const activePathway = pathway || PENSION_PATHWAYS[0];
  const lines = [
    'PUBLIC PENSION LIFE CERTIFICATE SUBMISSION CHANNEL & FAILURE RECOVERY GUIDE',
    '='.repeat(74),
    '',
    `IMPORTANT: ${NON_INFERENCE_NOTICE}`,
    `PRIVACY: ${PRIVACY_NOTICE}`,
    '',
    `Pension Pathway: ${activePathway.pensionType}`,
    `Administration Category: ${activePathway.administrationCategory.toUpperCase()}`,
    `Issuing Authority: ${activePathway.issuingAuthority}`,
    `Applicable Period: ${activePathway.applicablePeriod}`,
    `Official Source URL: ${safeHttpUrl(activePathway.sourceUrl)}`,
    `Last Verified Date: ${activePathway.lastVerifiedDate}`,
    activePathway.sourceScopeNote ? `Source Scope: ${activePathway.sourceScopeNote}` : null,
    '',
  ];

  if (diagnosis) {
    lines.push(
      diagnosis.isDeceasedCase
        ? 'SEPARATE GUIDANCE — DECEASED-PENSIONER CASE'
        : `ACTIVE RECOVERY SCENARIO: ${diagnosis.label}`,
      '-'.repeat(50),
      diagnosis.summary,
      '',
      'Checklist:',
      ...diagnosis.checklist.map((step, index) => `  ${index + 1}. ${step}`),
      '',
      `Escalation Note: ${diagnosis.escalationNote}`,
      `Boundary Note: ${diagnosis.doNotPromiseNote}`,
      '',
    );

    if (diagnosis.recommendedChannels?.length > 0) {
      lines.push('Documented Fallback / Assisted Channels (Confirm Directly):');
      diagnosis.recommendedChannels.forEach((ch) => {
        lines.push(
          `  - ${ch.label}`,
          `    Authority: ${ch.issuingAuthority} | Period: ${ch.applicablePeriod}`,
          `    Source: ${safeHttpUrl(ch.sourceUrl)} | Verified: ${ch.lastVerifiedDate}`,
        );
      });
      lines.push('');
    }
  }

  if (diagnosis?.isDeceasedCase) {
    lines.push(
      DECEASED_PENSIONER_GUIDANCE.urgentWarning,
      `Authority: ${DECEASED_PENSIONER_GUIDANCE.issuingAuthority}`,
      `Applicable Period: ${DECEASED_PENSIONER_GUIDANCE.applicablePeriod}`,
      `Source URL: ${safeHttpUrl(DECEASED_PENSIONER_GUIDANCE.sourceUrl)}`,
      `Last Verified Date: ${DECEASED_PENSIONER_GUIDANCE.lastVerifiedDate}`,
      '',
    );
  }

  lines.push(
    'Escalation Route:',
    `  Level 1: ${activePathway.escalationRoute.level1}`,
    `  Level 2: ${activePathway.escalationRoute.level2}`,
    `  Level 3: ${activePathway.escalationRoute.level3}`,
    `  Official Portal: ${safeHttpUrl(activePathway.escalationRoute.escalationUrl)}`,
    '',
  );

  const completedCount = Object.values(checkedSteps).filter(Boolean).length;
  lines.push(`Troubleshooting Checklist Completed: ${completedCount} item(s)`, '');

  if (records.length > 0) {
    lines.push('Recorded Local Attempts (No Biometric Data Stored):');
    records.forEach((rec, idx) => {
      const safeDate = redactForSummary(rec.submissionDate);
      const safeChannel = redactForSummary(rec.channelLabel);
      const safeRef = redactForSummary(rec.acknowledgementRef) || 'Not received';
      const safeFailure = redactForSummary(rec.failureMessage);
      const safePrev = redactForSummary(rec.previousAuthority) || 'Previous';
      const safeCurr = redactForSummary(rec.currentAuthority) || 'New';

      lines.push(
        `  ${idx + 1}. [${safeDate}] ${safeChannel}`,
        `     Ref: ${safeRef} | Category: ${redactForSummary(rec.failureCategory)}`,
        safeFailure ? `     Failure message: ${safeFailure}` : '     Failure message: (none)',
        rec.authorityChanged
          ? `     Authority change: ${safePrev} -> ${safeCurr}`
          : null,
        rec.channelPathwayMismatch
          ? '     NOTE: Selected channel is not standard for this pathway — verify authority mapping.'
          : null,
        rec.isDeceasedCase
          ? '     NOTE: Deceased-pensioner notification record — NOT a life-certificate renewal.'
          : null,
      );
    });
  } else {
    lines.push('Recorded Local Attempts: None');
  }

  return lines.filter((line) => line !== null).join('\n');
}
