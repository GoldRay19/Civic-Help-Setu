/**
 * Pure domain logic for Issue #5483 / #5503:
 * Public University Degree Certificate Dispatch and Duplicate Issuance Escalation Tracker.
 *
 * Guarantees:
 * - Separate paths for standard issuance, convocation delay, returned mail,
 *   duplicate issuance, name correction, and lost document.
 * - Affiliated-college dual-routing guidance when applicable.
 * - Never guarantees dispatch timelines or accepts unofficial payment instructions.
 * - Identifies missing application or fee proof without collecting credentials.
 * - Scans user text for credentials/sensitive IDs and unofficial payment patterns.
 * - Produces concise follow-up letter outlines, numbered evidence indexes,
 *   and version-checked JSON draft export/import (memory-only by default).
 */

import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';
import {
  NATIONAL_ESCALATION_LINKS,
  NON_GUARANTEE_NOTICE,
  PAYMENT_SAFETY_NOTICE,
  POLICY_CATALOG_VERSION,
  PRIVACY_NOTICE,
  evaluatePolicyFreshness,
  getUniversityPolicyById,
} from './universityPolicies.js';

export const DRAFT_SCHEMA_VERSION = 1;

export const SCENARIO_PATHS = Object.freeze([
  {
    id: 'standard_issuance',
    label: 'Standard Degree Issuance / Dispatch',
    shortLabel: 'Standard Issuance',
    description: 'First-time issuance, printing, dispatch, or collection tracking after results are published.',
  },
  {
    id: 'convocation_delay',
    label: 'Convocation Delay / Pending Conferment',
    shortLabel: 'Convocation Delay',
    description: 'Results are declared, but convocation is postponed, pending, or degree batch release is delayed.',
  },
  {
    id: 'returned_mail',
    label: 'Returned Mail / Undelivered Dispatch',
    shortLabel: 'Returned Mail',
    description: 'Degree parcel was dispatched via post/courier and returned to sender or stuck undelivered.',
  },
  {
    id: 'duplicate_issuance',
    label: 'Duplicate Degree Request',
    shortLabel: 'Duplicate Request',
    description: 'Previously issued degree certificate is unavailable and you need an official duplicate copy.',
  },
  {
    id: 'name_correction',
    label: 'Name Mismatch / Correction (Separate Path)',
    shortLabel: 'Name Correction',
    description: 'Spelling error or mismatch on provisional/marksheet/degree. Handled separately from lost/duplicate issuance.',
  },
  {
    id: 'lost_document',
    label: 'Lost / Damaged Document (Separate Path)',
    shortLabel: 'Lost Document',
    description: 'Issued original degree is lost, stolen, or destroyed. Handled separately from name correction.',
  },
]);

export const DISPATCH_MODES = Object.freeze([
  { id: 'speed_post', label: 'India Post Speed Post' },
  { id: 'registered_post', label: 'Registered Post / University Mail' },
  { id: 'in_person_collection', label: 'In-Person Collection at Examination Branch' },
  { id: 'college_forwarding', label: 'Collection / Forwarding via Affiliated College' },
  { id: 'digilocker_digital', label: 'DigiLocker / NAD Digital Award' },
  { id: 'not_selected', label: 'Not Yet Selected / Confirm with University' },
]);

export const DISPATCH_STATUSES = Object.freeze([
  { id: 'not_dispatched', label: 'Not Yet Dispatched' },
  { id: 'awaiting_convocation', label: 'Awaiting Convocation / Approval' },
  { id: 'dispatched_in_transit', label: 'Dispatched / In Transit' },
  { id: 'returned_to_sender', label: 'Returned to Sender (Undelivered Mail)' },
  { id: 'forwarded_to_college', label: 'Forwarded to Affiliated College' },
  { id: 'collected', label: 'Collected / Delivered' },
]);

export const COMMUNICATION_CHANNELS = Object.freeze([
  { id: 'university_portal', label: 'Official University Portal / Grievance Ticket' },
  { id: 'email', label: 'Official University Email' },
  { id: 'in_person_counter', label: 'Examination Branch / Registrar Counter' },
  { id: 'college_office', label: 'Affiliated College Office' },
  { id: 'registered_post', label: 'Speed Post / Registered Letter' },
  { id: 'helpline', label: 'Official Telephone Helpline' },
]);

export const COMMUNICATION_OUTCOMES = Object.freeze([
  { id: 'no_response', label: 'No response yet' },
  { id: 'acknowledged', label: 'Acknowledged / under review' },
  { id: 'asked_for_proof', label: 'University requested proof / clarification' },
  { id: 'referred_to_college', label: 'Referred back to affiliated college' },
  { id: 'returned_parcel_confirmed', label: 'Returned parcel / re-dispatch advised' },
  { id: 'resolved', label: 'Resolved / certificate released' },
]);

export const PROOF_DEFINITIONS = Object.freeze([
  {
    id: 'application_acknowledgement',
    label: 'Application submission acknowledgement / diary slip',
    category: 'Application Proof',
    requiredFor: ['standard_issuance', 'convocation_delay', 'returned_mail', 'duplicate_issuance', 'name_correction', 'lost_document'],
    note: 'Save only the reference number and date here; keep the receipt file privately.',
  },
  {
    id: 'official_fee_receipt',
    label: 'Official university fee receipt / bank challan proof',
    category: 'Fee Proof',
    requiredFor: ['standard_issuance', 'returned_mail', 'duplicate_issuance', 'name_correction', 'lost_document'],
    optionalFor: ['convocation_delay'],
    note: 'Must come from an official university portal, challan, or counter — never an agent or personal UPI.',
  },
  {
    id: 'result_publication_proof',
    label: 'Final result publication / consolidated marksheet record',
    category: 'Academic Record',
    requiredFor: ['standard_issuance', 'convocation_delay', 'returned_mail', 'duplicate_issuance', 'name_correction', 'lost_document'],
    note: 'Confirm result publication date and exam session match the application.',
  },
  {
    id: 'college_forwarding_letter',
    label: 'Affiliated college forwarding / endorsement letter',
    category: 'College Routing',
    requiredWhenAffiliated: true,
    note: 'Required when an affiliated college verifies or forwards the degree/correction/duplicate request to the university.',
  },
  {
    id: 'convocation_notice_copy',
    label: 'Official convocation notification or postponement notice',
    category: 'Convocation Status',
    requiredFor: ['convocation_delay'],
    note: 'Cite the official notice date instead of informal or verbal estimates.',
  },
  {
    id: 'postal_tracking_return_proof',
    label: 'Postal tracking log showing dispatch / return-to-sender status',
    category: 'Dispatch Proof',
    requiredFor: ['returned_mail'],
    note: 'Record the tracking status and return reason before requesting re-dispatch.',
  },
  {
    id: 'address_verification_proof',
    label: 'Confirmed mailing address verification note (do not paste sensitive ID scans)',
    category: 'Dispatch Proof',
    requiredFor: ['returned_mail'],
    note: 'Ensure pin code, flat/house number, and phone availability match university records.',
  },
  {
    id: 'prior_degree_copy_or_record',
    label: 'Copy / record of previously issued degree or provisional certificate',
    category: 'Prior Issuance Proof',
    requiredFor: ['duplicate_issuance', 'lost_document'],
    note: 'Helps the Examination Branch locate your original conferment register entry.',
  },
  {
    id: 'loss_report_or_affidavit_if_required',
    label: 'Police loss report / FIR, affidavit, or public notice (only if required by university policy)',
    category: 'Lost-Document Proof',
    requiredFor: ['lost_document'],
    optionalFor: ['duplicate_issuance'],
    conditional: true,
    note: 'Check your university’s current published duplicate-degree notice before preparing affidavits or notices.',
  },
  {
    id: 'name_supporting_record',
    label: 'Qualifying-exam / admission record showing exact intended spelling',
    category: 'Name Correction Proof',
    requiredFor: ['name_correction'],
    note: 'Separate from lost-document rules: used to align university examination records with your verified name.',
  },
  {
    id: 'mismatch_comparison_note',
    label: 'Written side-by-side mismatch note (printed vs. verified name)',
    category: 'Name Correction Proof',
    requiredFor: ['name_correction'],
    note: 'Do not upload raw ID documents here; note only the spelling discrepancy for the official form.',
  },
]);

export function createInitialCaseRecord(policyId = 'sppu') {
  const policy = getUniversityPolicyById(policyId);
  return {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    catalogVersion: POLICY_CATALOG_VERSION,
    policyId: policy.id,
    policyVersion: policy.policyVersion,
    customUniversityName: '',
    scenarioPath: 'standard_issuance',
    isAffiliatedCollege: false,
    affiliatedCollegeName: '',
    collegeEndorsementRef: '',
    examYear: '',
    programme: '',
    resultPublicationDate: '',
    applicationRef: '',
    applicationDate: '',
    feeReceiptRef: '',
    dispatchMode: 'speed_post',
    dispatchStatus: 'not_dispatched',
    trackingRef: '',
    returnedReason: '',
    convocationCycle: '',
    printedNameNote: '',
    expectedNameNote: '',
    lossDate: '',
    proofsAvailable: {
      application_acknowledgement: false,
      official_fee_receipt: false,
      result_publication_proof: false,
      college_forwarding_letter: false,
      convocation_notice_copy: false,
      postal_tracking_return_proof: false,
      address_verification_proof: false,
      prior_degree_copy_or_record: false,
      loss_report_or_affidavit_if_required: false,
      name_supporting_record: false,
      mismatch_comparison_note: false,
    },
    communicationHistory: [],
    notes: '',
  };
}

export function isValidIsoDate(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const CREDENTIAL_PATTERNS = [
  { id: 'password', label: 'Password or login credential', regex: /\b(password|passwd|pwd|passcode|mpin|secret\s*key)\s*[:=]\s*\S+/i },
  { id: 'otp', label: 'One-Time Password (OTP)', regex: /\botp\s*[:=-]?\s*\d{4,8}\b/i },
  { id: 'pin_cvv', label: 'PIN or CVV security code', regex: /\b(cvv|cvc|upi\s*pin|atm\s*pin)\s*[:=-]?\s*\d{3,6}\b/i },
  { id: 'aadhaar', label: '12-digit Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { id: 'bank_card', label: 'Card or long bank account number', regex: /\b(?:\d[\s-]?){13,19}\b/ },
  { id: 'jwt_token', label: 'Authentication token / JWT', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/ },
  { id: 'bearer_token', label: 'Bearer / API token', regex: /\bBearer\s+[A-Za-z0-9._-]{12,}\b/i },
];

/**
 * Detects credential-like or sensitive personal identity patterns without storing them.
 */
export function scanSensitiveCredentials(text) {
  if (!text || typeof text !== 'string') return [];
  const findings = [];
  for (const rule of CREDENTIAL_PATTERNS) {
    if (rule.regex.test(text)) {
      findings.push({ id: rule.id, label: rule.label });
    }
  }
  return findings;
}

const UNOFFICIAL_PAYMENT_PATTERNS = [
  {
    id: 'personal_upi',
    label: 'Personal UPI handle or transfer request',
    regex: /\b[a-zA-Z0-9._-]{2,}@(upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|axl|ibl|apl|icici|hdfcbank|sbi|kotak|axisbank|yesbank|barodampay|idfcbank|pnb|boi|federal|indus|bandhan|airtel|jio|freecharge|amazonpay|postbank|ikwik|ptyes|ptaxis|pthdfc|ptsbi|waaxis|wahdfcbank|waicici|wasbi|yapl|rapl)\b/i,
  },
  {
    id: 'upi_deeplink',
    label: 'Direct UPI payment deep-link',
    regex: /\bupi:\/\/pay\b/i,
  },
  {
    id: 'chat_app_payment',
    label: 'Payment requested via WhatsApp/Telegram/social chat',
    regex: /\b(whatsapp|telegram|dm|inbox)\b.{0,40}\b(pay|fee|transfer|qr|upi|send\s*money|gpay|phonepe|paytm)\b|\b(pay|fee|transfer|qr|upi|send\s*money|gpay|phonepe|paytm)\b.{0,40}\b(whatsapp|telegram|dm|inbox)\b/i,
  },
  {
    id: 'agent_middleman_fee',
    label: 'Agent, middleman, or cash-in-hand fast-track fee',
    regex: /\b(agent|middleman|broker|tout|cash\s*to\s*(clerk|peon|staff|courier)|bribe|under\s*the\s*table|unofficial\s*fee|personal\s*account|speed\s*money|backdoor|tatkal\s*(agent|degree))\b/i,
  },
  {
    id: 'guaranteed_fast_track',
    label: 'Guaranteed fast-track/urgent degree payment claim',
    regex: /\b(pay|transfer|send|fee)\b.{0,40}\b(guarantee[d]?|sure\s*shot|same[-\s]?day|instant\s*degree|fast[-\s]?track)\b|\b(guarantee[d]?|sure\s*shot|same[-\s]?day|instant\s*degree|fast[-\s]?track)\b.{0,40}\b(pay|transfer|send|fee)\b/i,
  },
];

/**
 * Flags unofficial payment instructions so the tracker never endorses or accepts them.
 */
export function checkUnofficialPaymentInstruction(text) {
  if (!text || typeof text !== 'string') return [];
  const findings = [];
  for (const rule of UNOFFICIAL_PAYMENT_PATTERNS) {
    if (rule.regex.test(text)) {
      findings.push({ id: rule.id, label: rule.label });
    }
  }
  return findings;
}

/**
 * Masks any sensitive credential or unofficial payment fragments in plain text
 * as defense-in-depth before rendering/exporting summaries.
 */
export function redactSensitiveOutput(text) {
  if (!text || typeof text !== 'string') return '';
  let out = text;
  for (const rule of CREDENTIAL_PATTERNS) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
    out = out.replace(new RegExp(rule.regex.source, flags), '[REDACTED_CREDENTIAL]');
  }
  for (const rule of UNOFFICIAL_PAYMENT_PATTERNS) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
    out = out.replace(new RegExp(rule.regex.source, flags), '[BLOCKED_UNOFFICIAL_PAYMENT]');
  }
  return out;
}

function collectScannableText(record) {
  const fields = [
    record.customUniversityName,
    record.affiliatedCollegeName,
    record.collegeEndorsementRef,
    record.programme,
    record.applicationRef,
    record.feeReceiptRef,
    record.trackingRef,
    record.returnedReason,
    record.convocationCycle,
    record.printedNameNote,
    record.expectedNameNote,
    record.notes,
  ];
  for (const entry of record.communicationHistory || []) {
    fields.push(entry.office, entry.reference, entry.summary);
  }
  return fields.filter(Boolean).join(' \n ');
}

function isProofOptionalForPath(def, activePath, record) {
  const hasExplicitRequired =
    (def.requiredFor || []).includes(activePath) ||
    (def.requiredWhenAffiliated &&
      (Boolean(record.isAffiliatedCollege) ||
        record.dispatchMode === 'college_forwarding' ||
        record.dispatchStatus === 'forwarded_to_college')) ||
    (def.id === 'convocation_notice_copy' && record.dispatchStatus === 'awaiting_convocation') ||
    ((def.id === 'postal_tracking_return_proof' || def.id === 'address_verification_proof') &&
      record.dispatchStatus === 'returned_to_sender');

  if (hasExplicitRequired) return false;
  return (def.optionalFor || []).includes(activePath);
}

/**
 * Determines which proof checklist items apply to the active scenario path,
 * dispatch status, and whether the request involves an affiliated college.
 */
export function getApplicableProofDefinitions(record) {
  const path = record.scenarioPath || 'standard_issuance';
  const affiliatedActive =
    Boolean(record.isAffiliatedCollege) ||
    record.dispatchMode === 'college_forwarding' ||
    record.dispatchStatus === 'forwarded_to_college';
  const returnedDispatch = record.dispatchStatus === 'returned_to_sender';
  const awaitingConvocation = record.dispatchStatus === 'awaiting_convocation';

  return PROOF_DEFINITIONS.filter((def) => {
    if (def.requiredWhenAffiliated) return affiliatedActive;
    if ((def.requiredFor || []).includes(path) || (def.optionalFor || []).includes(path)) {
      return true;
    }
    if (
      returnedDispatch &&
      (def.id === 'postal_tracking_return_proof' || def.id === 'address_verification_proof')
    ) {
      return true;
    }
    if (awaitingConvocation && def.id === 'convocation_notice_copy') {
      return true;
    }
    return false;
  });
}

function buildOfficialEscalationChannels(policy) {
  const links = policy.officialLinks || {};
  const details = policy.officialLinkDetails || {};
  const isGeneric = policy.id === 'generic_public_university';

  const channels = [
    {
      step: 1,
      office: isGeneric
        ? 'Your Named University — Examination Branch / Controller of Examinations'
        : `${policy.shortName} Examination Branch / Controller of Examinations`,
      url: safeHttpUrl(links.examBranchUrl),
      linkScope: details.examBranchUrl?.linkScope || 'university_exam_branch',
      verificationNote:
        details.examBranchUrl?.verificationNote ||
        'Confirm current convocation, duplicate, and correction notices directly on the university domain.',
      note: 'First formal follow-up with application reference, official fee proof reference, and result details.',
    },
    {
      step: 2,
      office: isGeneric
        ? 'Your Named University — Registrar Office'
        : `${policy.shortName} Registrar Office`,
      url: safeHttpUrl(links.registrarUrl),
      linkScope: details.registrarUrl?.linkScope || 'university_portal_homepage',
      verificationNote:
        details.registrarUrl?.verificationNote ||
        'Locate current Registrar contact and circular notices on the official university portal.',
      note: 'Escalate if Examination Branch requests go unanswered or policy clarification is needed.',
    },
    {
      step: 3,
      office: isGeneric
        ? 'University Student Grievance Redressal Committee (SGRC) & Ombudsperson (UGC Portal Ref)'
        : `${policy.shortName} SGRC / Ombudsperson & Official Grievance Channel`,
      url: safeHttpUrl(links.grievanceUrl),
      linkScope: details.grievanceUrl?.linkScope || 'university_portal_homepage',
      verificationNote:
        details.grievanceUrl?.verificationNote ||
        'Locate the university’s published SGRC / Ombudsperson (Lokpal) contact on the official domain.',
      note: 'Submit concise factual chronology with numbered evidence references.',
    },
  ];
  const ugc = NATIONAL_ESCALATION_LINKS.find((item) => item.url.includes('samadhaan'));
  if (ugc) {
    channels.push({
      step: 4,
      office: ugc.label,
      url: safeHttpUrl(links.ugcESamadhaanUrl || ugc.url),
      linkScope: ugc.linkScope,
      verificationNote: 'Statutory UGC portal for recognized universities across India.',
      note: 'External statutory grievance portal if internal university channels remain unresolved.',
    });
  }
  if (policy.type === 'central' || isGeneric) {
    const cpgrams = NATIONAL_ESCALATION_LINKS.find((item) => item.url.includes('pgportal'));
    if (cpgrams) {
      channels.push({
        step: 5,
        office: cpgrams.label,
        url: safeHttpUrl(cpgrams.url),
        linkScope: cpgrams.linkScope,
        verificationNote: 'Applies to Central Universities and central institutions.',
        note: isGeneric
          ? 'Central universities only; for state public universities, check your State Higher Education / Chancellor grievance portal.'
          : cpgrams.scope,
      });
    }
  }
  return channels.filter((c) => Boolean(c.url));
}

export function createCommunicationEntry(raw = {}) {
  const rawDate = typeof raw.date === 'string' ? raw.date.trim() : '';
  const date = isValidIsoDate(rawDate) ? rawDate : '';
  const dateInvalid = Boolean(rawDate) && !date;
  const channel = COMMUNICATION_CHANNELS.some((c) => c.id === raw.channel)
    ? raw.channel
    : 'university_portal';
  const outcome = COMMUNICATION_OUTCOMES.some((o) => o.id === raw.outcome)
    ? raw.outcome
    : 'no_response';
  const office = sanitizePlainText(raw.office || '', { max: 120, multiline: false });
  const reference = sanitizePlainText(raw.reference || '', { max: 80, multiline: false });
  const summary = sanitizePlainText(raw.summary || '', { max: 400, multiline: true });

  const combined = `${office} ${reference} ${summary}`;
  const credentialFlags = scanSensitiveCredentials(combined);
  const paymentFlags = checkUnofficialPaymentInstruction(combined);

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? sanitizePlainText(raw.id, { max: 40, multiline: false })
        : `comm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date,
    dateInvalid,
    channel,
    office,
    reference,
    summary,
    outcome,
    credentialFlags,
    paymentFlags,
  };
}

/**
 * Evaluates a graduate's case record against the selected versioned university policy.
 */
export function evaluateApplicationRecord(record, policyInput) {
  const policy = policyInput || getUniversityPolicyById(record.policyId);
  const activePath = SCENARIO_PATHS.some((p) => p.id === record.scenarioPath)
    ? record.scenarioPath
    : 'standard_issuance';

  const combinedText = collectScannableText(record);
  const credentialFlags = scanSensitiveCredentials(combinedText);
  const unofficialPaymentFlags = checkUnofficialPaymentInstruction(combinedText);

  const safetyWarnings = [];
  if (credentialFlags.length > 0) {
    safetyWarnings.push({
      severity: 'block',
      code: 'credential_detected',
      message: `Remove sensitive credentials/identifiers (${credentialFlags.map((f) => f.label).join(', ')}). This tracker does not collect passwords, OTPs, or identity numbers.`,
    });
  }
  if (unofficialPaymentFlags.length > 0) {
    safetyWarnings.push({
      severity: 'block',
      code: 'unofficial_payment_detected',
      message: `Unofficial payment instruction flagged (${unofficialPaymentFlags.map((f) => f.label).join(', ')}). ${PAYMENT_SAFETY_NOTICE}`,
    });
  }

  const applicableProofs = getApplicableProofDefinitions(record);
  const missingProofs = [];
  const optionalPendingProofs = [];

  for (const def of applicableProofs) {
    const isChecked = Boolean(record.proofsAvailable?.[def.id]);
    const isOptional = isProofOptionalForPath(def, activePath, record);
    if (!isChecked) {
      if (isOptional) {
        optionalPendingProofs.push(def);
      } else {
        missingProofs.push(def);
      }
    }
  }

  const isReturnedMail =
    activePath === 'returned_mail' || record.dispatchStatus === 'returned_to_sender';
  const isConvocationDelay =
    activePath === 'convocation_delay' || record.dispatchStatus === 'awaiting_convocation';
  const isCollegeRoutingActive =
    Boolean(record.isAffiliatedCollege) ||
    record.dispatchMode === 'college_forwarding' ||
    record.dispatchStatus === 'forwarded_to_college';

  // Flag missing reference metadata separately from checkboxes (never asking for credentials).
  const missingMetadata = [];
  if (!String(record.examYear || '').trim()) missingMetadata.push('Examination year');
  if (!String(record.programme || '').trim()) missingMetadata.push('Programme name');
  if (!isValidIsoDate(record.resultPublicationDate)) missingMetadata.push('Result publication date');
  if (!String(record.applicationRef || '').trim()) missingMetadata.push('Application reference number');
  if (
    activePath !== 'convocation_delay' &&
    !String(record.feeReceiptRef || '').trim()
  ) {
    missingMetadata.push('Official fee receipt / challan reference');
  }
  if (isCollegeRoutingActive && !String(record.affiliatedCollegeName || '').trim()) {
    missingMetadata.push('Affiliated college name');
  }
  if (isReturnedMail && !String(record.trackingRef || '').trim()) {
    missingMetadata.push('Postal tracking reference');
  }
  if (
    activePath === 'name_correction' &&
    (!String(record.printedNameNote || '').trim() || !String(record.expectedNameNote || '').trim())
  ) {
    missingMetadata.push('Name mismatch summary (printed vs expected spelling)');
  }

  // Chronological & format sanity checks (never inferring/fabricating dates).
  const timelineWarnings = [];
  const rawExamYear = String(record.examYear || '').trim();
  if (rawExamYear && !/\b(19[5-9]\d|20[0-3]\d)\b/.test(rawExamYear)) {
    timelineWarnings.push('Examination year looks unusual; enter a 4-digit year such as 2024 or 2024-25.');
  }
  if (
    record.resultPublicationDate &&
    !isValidIsoDate(record.resultPublicationDate)
  ) {
    timelineWarnings.push('Result publication date must be a valid YYYY-MM-DD calendar date.');
  }
  if (record.applicationDate && !isValidIsoDate(record.applicationDate)) {
    timelineWarnings.push('Application date must be a valid YYYY-MM-DD calendar date.');
  }
  if (record.lossDate && !isValidIsoDate(record.lossDate)) {
    timelineWarnings.push('Loss date must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    isValidIsoDate(record.resultPublicationDate) &&
    isValidIsoDate(record.applicationDate) &&
    record.applicationDate < record.resultPublicationDate
  ) {
    timelineWarnings.push('Application date is earlier than the result publication date — verify both dates.');
  }
  if (
    activePath === 'lost_document' &&
    isValidIsoDate(record.resultPublicationDate) &&
    isValidIsoDate(record.lossDate) &&
    record.lossDate < record.resultPublicationDate
  ) {
    timelineWarnings.push('Reported loss date precedes the result publication date — confirm dates on your records.');
  }
  if (
    activePath === 'name_correction' &&
    String(record.printedNameNote || '').trim() &&
    String(record.expectedNameNote || '').trim() &&
    String(record.printedNameNote || '').trim().toLowerCase() ===
      String(record.expectedNameNote || '').trim().toLowerCase()
  ) {
    timelineWarnings.push('Printed and expected name notes look identical — clarify the exact spelling/initial discrepancy.');
  }

  // Policy separation & dispatch-mode compatibility checks.
  const policyWarnings = [];
  const policyFreshness = evaluatePolicyFreshness(policy);
  if (policyFreshness.status !== 'current') {
    policyWarnings.push(policyFreshness.message);
  }
  const dispatchModeSupported =
    !record.dispatchMode ||
    record.dispatchMode === 'not_selected' ||
    (policy.dispatchModes || []).includes(record.dispatchMode);
  if (!dispatchModeSupported) {
    const modeLabel = DISPATCH_MODES.find((d) => d.id === record.dispatchMode)?.label || record.dispatchMode;
    policyWarnings.push(
      `Dispatch mode "${modeLabel}" is not listed in the ${policy.shortName} policy summary (v${policy.policyVersion}). Confirm availability directly with ${policy.shortName}.`
    );
  }
  if (
    !record.isAffiliatedCollege &&
    (record.dispatchMode === 'college_forwarding' || record.dispatchStatus === 'forwarded_to_college')
  ) {
    policyWarnings.push(
      'College forwarding/collection is selected — verify whether your college must endorse or hand over the degree certificate.'
    );
  }

  const requiredCount = applicableProofs.filter(
    (def) => !isProofOptionalForPath(def, activePath, record)
  ).length;
  const availableCount = requiredCount - missingProofs.length;
  const completenessPercent =
    requiredCount > 0 ? Math.round((availableCount / requiredCount) * 100) : 100;

  const affiliatedCollegeRouting = isCollegeRoutingActive
    ? {
        active: true,
        collegeName: sanitizePlainText(record.affiliatedCollegeName || '', { max: 140, multiline: false }),
        endorsementPresent: Boolean(record.proofsAvailable?.college_forwarding_letter),
        guidance: policy.routingNote,
      }
    : { active: false, collegeName: '', endorsementPresent: false, guidance: '' };

  const pathRule =
    policy.pathRules?.[activePath] || {
      summary: 'Follow the official university examination branch procedure.',
      extraProofRule: 'Confirm current fee and documentation rules on the official portal.',
    };

  const recommendedNextActions = [pathRule.summary];
  if (affiliatedCollegeRouting.active) {
    recommendedNextActions.push(
      `Affiliated college route: confirm forwarding/endorsement with ${affiliatedCollegeRouting.collegeName || 'your college office'} and record the college dispatch/forwarding reference.`
    );
  }
  if (isConvocationDelay) {
    recommendedNextActions.push(
      'Ask in writing whether a provisional certificate or official bona-fide letter can be issued while convocation conferment is pending. Do not rely on verbal timeline estimates.'
    );
  }
  if (isReturnedMail) {
    recommendedNextActions.push(
      'Save the postal tracking status showing return-to-sender, verify your address on university records, and use only official university re-dispatch channels.'
    );
  }
  if (activePath === 'name_correction') {
    recommendedNextActions.push(
      'Keep this strictly on the Name Correction path (do not file a duplicate-lost-document request for a spelling mismatch). Confirm underlying examination-record correction first.'
    );
  }
  if (activePath === 'lost_document') {
    recommendedNextActions.push(
      'Keep this strictly on the Lost / Damaged Document path (separate from name correction). Confirm whether your university currently requires an FIR/loss report, affidavit, or public notice before paying third-party fees.'
    );
  }
  if (activePath === 'duplicate_issuance') {
    recommendedNextActions.push(
      'Verify that the original degree was previously conferred before filing a duplicate request; if never issued, switch to Standard Issuance or Convocation Delay.'
    );
  }
  if (!dispatchModeSupported) {
    recommendedNextActions.push(
      `Confirm directly with ${policy.shortName} Examination Branch whether your selected dispatch/collection mode is currently offered.`
    );
  }
  if (missingProofs.length > 0) {
    recommendedNextActions.push(
      `Resolve ${missingProofs.length} missing proof item(s) before escalating so the university can verify your request cleanly.`
    );
  }

  let readinessStatus = 'ready_for_follow_up';
  if (safetyWarnings.some((w) => w.severity === 'block')) {
    readinessStatus = 'safety_blocked';
  } else if (missingProofs.length > 0 || missingMetadata.length > 0) {
    readinessStatus = 'incomplete_proofs';
  }

  return {
    policy,
    policyFreshness,
    dispatchModeSupported,
    activePath,
    pathRule,
    readinessStatus,
    completenessPercent,
    missingProofs,
    optionalPendingProofs,
    missingMetadata,
    timelineWarnings,
    policyWarnings,
    credentialFlags,
    unofficialPaymentFlags,
    safetyWarnings,
    affiliatedCollegeRouting,
    isReturnedMail,
    isConvocationDelay,
    isNameCorrectionPath: activePath === 'name_correction',
    isLostDocumentPath: activePath === 'lost_document',
    isDuplicateRequest: activePath === 'duplicate_issuance',
    guaranteedTimelineClaimed: false,
    recommendedNextActions,
    escalationChannels: buildOfficialEscalationChannels(policy),
  };
}

/**
 * Builds a structured, numbered evidence index suitable for printing and letter enclosures.
 * Contains metadata/availability status only — no uploaded files or sensitive credentials.
 */
export function buildEvidenceIndex(record, evaluationInput) {
  const evaluation = evaluationInput || evaluateApplicationRecord(record);
  const items = [];
  let idx = 1;

  for (const def of getApplicableProofDefinitions(record)) {
    const isAvailable = Boolean(record.proofsAvailable?.[def.id]);
    let refNote = 'No reference entered';
    if (def.id === 'application_acknowledgement' && record.applicationRef) {
      refNote = `Ref: ${redactSensitiveOutput(sanitizePlainText(record.applicationRef, { max: 80, multiline: false }))}${record.applicationDate ? ` (${record.applicationDate})` : ''}`;
    } else if (def.id === 'official_fee_receipt' && record.feeReceiptRef) {
      refNote = `Challan/Receipt Ref: ${redactSensitiveOutput(sanitizePlainText(record.feeReceiptRef, { max: 80, multiline: false }))}`;
    } else if (def.id === 'result_publication_proof' && record.resultPublicationDate) {
      refNote = `Result date: ${record.resultPublicationDate}`;
    } else if (def.id === 'college_forwarding_letter' && record.collegeEndorsementRef) {
      refNote = `College Ref: ${redactSensitiveOutput(sanitizePlainText(record.collegeEndorsementRef, { max: 80, multiline: false }))}`;
    } else if (def.id === 'postal_tracking_return_proof' && record.trackingRef) {
      refNote = `Tracking Ref: ${redactSensitiveOutput(sanitizePlainText(record.trackingRef, { max: 80, multiline: false }))}`;
    } else if (def.id === 'convocation_notice_copy' && record.convocationCycle) {
      refNote = `Cycle: ${redactSensitiveOutput(sanitizePlainText(record.convocationCycle, { max: 80, multiline: false }))}`;
    }

    let status = isAvailable ? 'available_by_applicant' : 'missing';
    if (!isAvailable && def.conditional) {
      status = 'confirm_if_required_by_university';
    } else if (!isAvailable && isProofOptionalForPath(def, evaluation.activePath, record)) {
      status = 'optional';
    }

    items.push({
      index: idx,
      code: `EV-${String(idx).padStart(2, '0')}`,
      id: def.id,
      title: def.label,
      category: def.category,
      reference: refNote,
      status,
      privacyNote: def.note,
    });
    idx += 1;
  }

  for (const comm of record.communicationHistory || []) {
    const channelLabel =
      COMMUNICATION_CHANNELS.find((c) => c.id === comm.channel)?.label || comm.channel;
    items.push({
      index: idx,
      code: `EV-${String(idx).padStart(2, '0')}`,
      id: `comm_${comm.id}`,
      title: `Communication record: ${channelLabel}${comm.office ? ` — ${redactSensitiveOutput(comm.office)}` : ''}`,
      category: 'Communication History',
      reference: [
        comm.date || 'Date not set',
        comm.reference ? `Ref: ${redactSensitiveOutput(comm.reference)}` : '',
      ]
        .filter(Boolean)
        .join(' | '),
      status: 'recorded_in_log',
      privacyNote: 'Do not attach passwords, OTPs, or payment PIN screenshots.',
    });
    idx += 1;
  }

  return items;
}

/**
 * Generates a concise, plain-text follow-up letter outline without guaranteeing
 * university timelines or exposing sensitive credentials.
 */
export function buildFollowUpLetterOutline(record, policyInput, evaluationInput) {
  const policy = policyInput || getUniversityPolicyById(record.policyId);
  const evaluation = evaluationInput || evaluateApplicationRecord(record, policy);

  if (evaluation.readinessStatus === 'safety_blocked') {
    return [
      'FOLLOW-UP OUTLINE BLOCKED FOR PRIVACY & PAYMENT SAFETY',
      '',
      ...evaluation.safetyWarnings.map((w) => `- ${w.message}`),
      '',
      'Remove the flagged credentials/identifiers or unofficial payment instructions from your session fields before copying, downloading, or printing this follow-up outline.',
      '',
      `Notice: ${NON_GUARANTEE_NOTICE}`,
      `Payment safety: ${PAYMENT_SAFETY_NOTICE}`,
    ].join('\n');
  }

  const universityName =
    policy.id === 'generic_public_university' && record.customUniversityName
      ? sanitizePlainText(record.customUniversityName, { max: 140, multiline: false })
      : policy.name;
  const pathMeta = SCENARIO_PATHS.find((p) => p.id === evaluation.activePath) || SCENARIO_PATHS[0];
  const dispatchLabel =
    DISPATCH_MODES.find((d) => d.id === record.dispatchMode)?.label || 'Not specified';
  const statusLabel =
    DISPATCH_STATUSES.find((s) => s.id === record.dispatchStatus)?.label || 'Not specified';
  const evidence = buildEvidenceIndex(record, evaluation);

  const subjectByPath = {
    standard_issuance: 'Request for status update — Degree Certificate issuance/dispatch',
    convocation_delay: 'Request for official status — Pending convocation / provisional option',
    returned_mail: 'Request for re-dispatch guidance — Returned undelivered degree certificate',
    duplicate_issuance: 'Request for status update — Duplicate Degree Certificate application',
    name_correction: 'Request for name correction review — Examination record and degree certificate',
    lost_document: 'Request for procedure & status — Lost original degree certificate replacement',
  };

  const isCollegeInvolved =
    record.isAffiliatedCollege ||
    record.dispatchMode === 'college_forwarding' ||
    record.dispatchStatus === 'forwarded_to_college';

  const lines = [
    'To: Controller of Examinations / Registrar',
    `Institution: ${universityName} (Policy ref: v${policy.policyVersion}, effective ${policy.effectiveDate})`,
    isCollegeInvolved
      ? `Through / Copy to: Principal, ${sanitizePlainText(record.affiliatedCollegeName || '[Affiliated College Name]', { max: 140, multiline: false })}`
      : null,
    '',
    `Subject: ${subjectByPath[evaluation.activePath]} (Application Ref: ${sanitizePlainText(record.applicationRef || '[Insert Official Ref]', { max: 80, multiline: false })})`,
    '',
    'Respected Sir/Madam,',
    '',
    'I am writing to request an official written status update regarding my academic award request recorded below:',
    `- Workflow Path: ${pathMeta.label}`,
    `- Programme: ${sanitizePlainText(record.programme || '[Insert Programme]', { max: 120, multiline: false })}`,
    `- Examination Year: ${sanitizePlainText(record.examYear || '[Insert Exam Year]', { max: 20, multiline: false })}`,
    `- Result Publication Date: ${record.resultPublicationDate || '[YYYY-MM-DD]'}`,
    `- Application Reference: ${sanitizePlainText(record.applicationRef || '[Insert Reference]', { max: 80, multiline: false })}${record.applicationDate ? ` (dated ${record.applicationDate})` : ''}`,
    `- Official Fee Receipt / Challan Ref: ${sanitizePlainText(record.feeReceiptRef || '[Insert Official Receipt Ref if applicable]', { max: 80, multiline: false })}`,
    `- Dispatch Mode / Status: ${dispatchLabel} — ${statusLabel}`,
    isCollegeInvolved && record.collegeEndorsementRef
      ? `- College Forwarding Ref: ${sanitizePlainText(record.collegeEndorsementRef, { max: 80, multiline: false })}`
      : null,
    '',
  ].filter((line) => line !== null);

  if (evaluation.isConvocationDelay) {
    lines.push(
      `Convocation Note: ${record.convocationCycle ? `Referenced cycle: ${sanitizePlainText(record.convocationCycle, { max: 80, multiline: false })}. ` : ''}Please confirm the current status of conferment and whether a provisional certificate or official bona-fide letter may be issued for interim verification needs.`
    );
    lines.push('');
  }
  if (evaluation.isReturnedMail) {
    lines.push(
      `Returned Mail Details: Postal tracking reference: ${sanitizePlainText(record.trackingRef || '[Insert Tracking Ref]', { max: 80, multiline: false })}.${record.returnedReason ? ` Reported reason: ${sanitizePlainText(record.returnedReason, { max: 160, multiline: false })}.` : ''} Please confirm the current location of the parcel, the verified mailing address required, and the official re-dispatch procedure/fee channel (if any).`
    );
    lines.push('');
  }
  if (evaluation.activePath === 'name_correction') {
    lines.push(
      'Name Correction Details (separate from lost-document/duplicate filing):'
    );
    lines.push(
      `- Currently printed: ${sanitizePlainText(record.printedNameNote || '[Describe printed spelling]', { max: 140, multiline: false })}`
    );
    lines.push(
      `- Expected per qualifying record: ${sanitizePlainText(record.expectedNameNote || '[Describe verified spelling]', { max: 140, multiline: false })}`
    );
    lines.push('Please advise the exact examination-record correction steps before issuing a revised degree certificate.');
    lines.push('');
  }
  if (evaluation.activePath === 'lost_document') {
    lines.push(
      `Lost Document Details (separate from name correction):${record.lossDate ? ` Reported loss date: ${record.lossDate}.` : ''} Please confirm the current university-mandated checklist (such as FIR/loss report, affidavit, or public notice — only where applicable) and official duplicate-degree fee channel.`
    );
    lines.push('');
  }
  if (evaluation.activePath === 'duplicate_issuance') {
    lines.push(
      'Duplicate Issuance Note: This request pertains to an official duplicate copy of a previously conferred degree certificate. Please confirm verification status and any remaining official formality.'
    );
    lines.push('');
  }

  if ((record.communicationHistory || []).length > 0) {
    lines.push('Prior Official Communication Summary:');
    for (const entry of record.communicationHistory) {
      const outcomeLabel =
        COMMUNICATION_OUTCOMES.find((o) => o.id === entry.outcome)?.label || entry.outcome;
      lines.push(
        `- ${entry.date || '[Date]'} | ${entry.office || 'University Office'}${entry.reference ? ` (Ref: ${entry.reference})` : ''} — ${outcomeLabel}${entry.summary ? `: ${entry.summary}` : ''}`
      );
    }
    lines.push('');
  }

  lines.push('Evidence Index (copies available privately — do not include passwords/OTPs):');
  for (const item of evidence) {
    const labelStatus =
      item.status === 'available_by_applicant'
        ? 'Available'
        : item.status === 'recorded_in_log'
          ? 'Logged'
          : item.status === 'confirm_if_required_by_university'
            ? 'Confirm if required'
            : item.status === 'optional'
              ? 'Optional'
              : 'Pending / Missing';
    lines.push(`- ${item.code}: ${item.title} [${labelStatus}] — ${item.reference}`);
  }
  lines.push('');

  if (evaluation.missingProofs.length > 0 || evaluation.missingMetadata.length > 0) {
    lines.push(
      `Note to applicant before sending: ${evaluation.missingProofs.length} proof item(s) and ${evaluation.missingMetadata.length} reference detail(s) are still marked missing in your tracker. Resolve or note them accurately before dispatch.`
    );
    lines.push('');
  }

  lines.push(
    'Please share the current processing stage and the next official step via the university portal or official email. I understand processing follows university verification and postal schedules.'
  );
  lines.push('');
  lines.push('Sincerely,');
  lines.push('[Applicant Name — enter directly on your final offline letter, not in this tracker]');
  lines.push('[Official Contact Channel / Postal Address]');
  lines.push('[Enrolment / Registration Ref — enter directly on your final official letter]');
  lines.push('');
  lines.push('---');
  lines.push(`Notice: ${NON_GUARANTEE_NOTICE}`);
  lines.push(`Payment safety: ${PAYMENT_SAFETY_NOTICE}`);

  return lines.join('\n');
}

/**
 * Serializes a sanitized draft for local JSON download (memory-only workflow; zero browser storage writes).
 */
export function serializeDraft(record) {
  const policy = getUniversityPolicyById(record.policyId);
  const safeProofs = {};
  for (const def of PROOF_DEFINITIONS) {
    safeProofs[def.id] = Boolean(record.proofsAvailable?.[def.id]);
  }
  const safeRecord = {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    catalogVersion: POLICY_CATALOG_VERSION,
    policyId: policy.id,
    policyVersion: policy.policyVersion,
    customUniversityName: sanitizePlainText(record.customUniversityName || '', { max: 140, multiline: false }),
    scenarioPath: SCENARIO_PATHS.some((p) => p.id === record.scenarioPath)
      ? record.scenarioPath
      : 'standard_issuance',
    isAffiliatedCollege: Boolean(record.isAffiliatedCollege),
    affiliatedCollegeName: sanitizePlainText(record.affiliatedCollegeName || '', { max: 140, multiline: false }),
    collegeEndorsementRef: sanitizePlainText(record.collegeEndorsementRef || '', { max: 80, multiline: false }),
    examYear: sanitizePlainText(record.examYear || '', { max: 20, multiline: false }),
    programme: sanitizePlainText(record.programme || '', { max: 120, multiline: false }),
    resultPublicationDate: isValidIsoDate(record.resultPublicationDate) ? record.resultPublicationDate : '',
    applicationRef: sanitizePlainText(record.applicationRef || '', { max: 80, multiline: false }),
    applicationDate: isValidIsoDate(record.applicationDate) ? record.applicationDate : '',
    feeReceiptRef: sanitizePlainText(record.feeReceiptRef || '', { max: 80, multiline: false }),
    dispatchMode: DISPATCH_MODES.some((d) => d.id === record.dispatchMode) ? record.dispatchMode : 'speed_post',
    dispatchStatus: DISPATCH_STATUSES.some((s) => s.id === record.dispatchStatus)
      ? record.dispatchStatus
      : 'not_dispatched',
    trackingRef: sanitizePlainText(record.trackingRef || '', { max: 80, multiline: false }),
    returnedReason: sanitizePlainText(record.returnedReason || '', { max: 160, multiline: false }),
    convocationCycle: sanitizePlainText(record.convocationCycle || '', { max: 80, multiline: false }),
    printedNameNote: sanitizePlainText(record.printedNameNote || '', { max: 140, multiline: false }),
    expectedNameNote: sanitizePlainText(record.expectedNameNote || '', { max: 140, multiline: false }),
    lossDate: isValidIsoDate(record.lossDate) ? record.lossDate : '',
    proofsAvailable: safeProofs,
    communicationHistory: (record.communicationHistory || []).slice(0, 50).map((entry) => ({
      id: sanitizePlainText(entry.id || '', { max: 40, multiline: false }),
      date: isValidIsoDate(entry.date) ? entry.date : '',
      channel: COMMUNICATION_CHANNELS.some((c) => c.id === entry.channel)
        ? entry.channel
        : 'university_portal',
      office: sanitizePlainText(entry.office || '', { max: 120, multiline: false }),
      reference: sanitizePlainText(entry.reference || '', { max: 80, multiline: false }),
      summary: sanitizePlainText(entry.summary || '', { max: 400, multiline: true }),
      outcome: COMMUNICATION_OUTCOMES.some((o) => o.id === entry.outcome)
        ? entry.outcome
        : 'no_response',
    })),
    notes: sanitizePlainText(record.notes || '', { max: 600, multiline: true }),
  };

  return JSON.stringify(safeRecord, null, 2);
}

/**
 * Parses and validates an imported JSON draft. Rejects drafts containing credentials
 * or unofficial payment instructions, and flags policy-version drift so the graduate
 * re-verifies proofs against the updated university policy.
 */
export function parseImportedDraft(rawJson) {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return { ok: false, error: 'Draft file is empty.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Draft file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Draft file must contain a JSON object.' };
  }
  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== DRAFT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported draft schema version (${String(parsed.schemaVersion)}). Expected v${DRAFT_SCHEMA_VERSION}.`,
    };
  }

  const policy = getUniversityPolicyById(parsed.policyId);
  const policyVersionChanged =
    Boolean(parsed.policyVersion) && parsed.policyVersion !== policy.policyVersion;

  const base = createInitialCaseRecord(policy.id);
  const mergedProofs = { ...base.proofsAvailable };
  if (!policyVersionChanged && parsed.proofsAvailable && typeof parsed.proofsAvailable === 'object') {
    for (const def of PROOF_DEFINITIONS) {
      mergedProofs[def.id] = Boolean(parsed.proofsAvailable[def.id]);
    }
  }

  const imported = {
    ...base,
    policyVersion: policy.policyVersion,
    customUniversityName: sanitizePlainText(parsed.customUniversityName || '', { max: 140, multiline: false }),
    scenarioPath: SCENARIO_PATHS.some((p) => p.id === parsed.scenarioPath)
      ? parsed.scenarioPath
      : 'standard_issuance',
    isAffiliatedCollege: Boolean(parsed.isAffiliatedCollege),
    affiliatedCollegeName: sanitizePlainText(parsed.affiliatedCollegeName || '', { max: 140, multiline: false }),
    collegeEndorsementRef: sanitizePlainText(parsed.collegeEndorsementRef || '', { max: 80, multiline: false }),
    examYear: sanitizePlainText(parsed.examYear || '', { max: 20, multiline: false }),
    programme: sanitizePlainText(parsed.programme || '', { max: 120, multiline: false }),
    resultPublicationDate: isValidIsoDate(parsed.resultPublicationDate) ? parsed.resultPublicationDate : '',
    applicationRef: sanitizePlainText(parsed.applicationRef || '', { max: 80, multiline: false }),
    applicationDate: isValidIsoDate(parsed.applicationDate) ? parsed.applicationDate : '',
    feeReceiptRef: sanitizePlainText(parsed.feeReceiptRef || '', { max: 80, multiline: false }),
    dispatchMode: DISPATCH_MODES.some((d) => d.id === parsed.dispatchMode) ? parsed.dispatchMode : 'speed_post',
    dispatchStatus: DISPATCH_STATUSES.some((s) => s.id === parsed.dispatchStatus)
      ? parsed.dispatchStatus
      : 'not_dispatched',
    trackingRef: sanitizePlainText(parsed.trackingRef || '', { max: 80, multiline: false }),
    returnedReason: sanitizePlainText(parsed.returnedReason || '', { max: 160, multiline: false }),
    convocationCycle: sanitizePlainText(parsed.convocationCycle || '', { max: 80, multiline: false }),
    printedNameNote: sanitizePlainText(parsed.printedNameNote || '', { max: 140, multiline: false }),
    expectedNameNote: sanitizePlainText(parsed.expectedNameNote || '', { max: 140, multiline: false }),
    lossDate: isValidIsoDate(parsed.lossDate) ? parsed.lossDate : '',
    proofsAvailable: mergedProofs,
    communicationHistory: Array.isArray(parsed.communicationHistory)
      ? parsed.communicationHistory.slice(0, 50).map((entry) => createCommunicationEntry(entry))
      : [],
    notes: sanitizePlainText(parsed.notes || '', { max: 600, multiline: true }),
  };

  const combined = collectScannableText(imported);
  const credentialFlags = scanSensitiveCredentials(combined);
  if (credentialFlags.length > 0) {
    return {
      ok: false,
      error: `Import blocked: detected sensitive credential/ID pattern (${credentialFlags.map((f) => f.label).join(', ')}).`,
    };
  }
  const paymentFlags = checkUnofficialPaymentInstruction(combined);
  if (paymentFlags.length > 0) {
    return {
      ok: false,
      error: `Import blocked: detected unofficial payment instruction (${paymentFlags.map((f) => f.label).join(', ')}).`,
    };
  }

  return {
    ok: true,
    record: imported,
    policyVersionChanged,
    notice: policyVersionChanged
      ? `Draft loaded against updated ${policy.shortName} policy v${policy.policyVersion} (was v${parsed.policyVersion}). Proof checkboxes were cleared so you can re-verify against the latest notice.`
      : 'Draft imported locally. No browser storage writes were performed.',
  };
}

export { NON_GUARANTEE_NOTICE, PAYMENT_SAFETY_NOTICE, PRIVACY_NOTICE };
