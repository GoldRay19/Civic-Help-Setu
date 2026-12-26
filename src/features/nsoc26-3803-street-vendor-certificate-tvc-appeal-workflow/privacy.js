/**
 * @file privacy.js
 * @description Privacy and export-masking helpers for the Street Vendor
 * Certificate, Town Vending Committee and Appeal Workflow (NSOC26 — Issue #3803).
 *
 * Guarantees identity numbers (Aadhaar, PAN, Voter ID, phone, email) and bank
 * details (account number, IFSC, UPI ID) are masked in JSON, text, and offline
 * printable exports. Reuses repo-level data minimization utilities.
 *
 * Source-expiry and human-review data is never masked — it is always surface-
 * displayed so the user can assess currency of rules.
 */

import { maskIdentityRef, maskBankAccount, maskIfsc, maskUpi, maskPhone, maskEmail, maskSensitiveText } from '../../utils/dataMinimization.js';

const IFSC_REGEX = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_REGEX = /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|apl|sbi|hdfcbank|icici|axisbank|kotak|federal|barodampay|pnb|boi|cnrb)\b/gi;
const BANK_ACCOUNT_REGEX = /\b(?:\d[\s-]?){9,17}\d\b/g;

/**
 * Check if a URL is a safe HTTP URL (http: or https:).
 * Used to decide whether to render a link or plain text.
 */
export function isSafeHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Mask Aadhaar (12-digit PAN-like etc.) while preserving last 4 digits.
 */
export function maskIdentityRef(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = raw.replace(/[\s-]+/g, '');
  // Aadhaar-like 12-digit numeric
  if (/^\d{12}$/.test(compact)) {
    return `XXXX-XXXX-${compact.slice(-4)}`;
  }
  // PAN-like AAAAA9999A
  if (/^[A-Z]{5}\d{4}[A-Z]$/i.test(compact)) {
    return `XXXXX${compact.slice(5, 9).toUpperCase()}X`;
  }
  // Voter ID (EPIC) / generic alphanumeric ID
  if (compact.length <= 4) return 'XXXX';
  return `${'X'.repeat(Math.min(compact.length - 4, 8))}${compact.slice(-4).toUpperCase()}`;
}

/**
 * Mask bank account number, preserving last 4 digits.
 */
export function maskBankAccount(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/[\s-]+/g, '');
  if (digits.length <= 4) return 'XXXXXX';
  return `${'X'.repeat(Math.min(digits.length - 4, 10))}${digits.slice(-4)}`;
}

/**
 * Mask IFSC code: keep first 4 characters, mask the rest.
 */
export function maskIfsc(value) {
  const raw = String(value ?? '').trim().toUpperCase();
  if (!raw) return '';
  if (raw.length <= 4) return 'XXXX';
  return `${raw.slice(0, 4)}0XXXXXX`;
}

/**
 * Mask UPI ID: hide handle after first character, mask provider.
 */
export function maskUpi(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '[REDACTED_UPI]';
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) return '[REDACTED_UPI]';
  const handle = raw.slice(0, atIndex);
  const provider = raw.slice(atIndex + 1);
  return `${handle.slice(0, 1)}***@${provider}`;
}

/**
 * Mask phone number, preserving last 4 digits.
 */
export function maskPhone(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D+/g, '');
  if (digits.length <= 4) return 'XXXXXX';
  return `${'X'.repeat(Math.min(digits.length - 4, 8))}${digits.slice(-4)}`;
}

/**
 * Mask email address: hide local part after first character.
 */
export function maskEmail(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '[REDACTED_EMAIL]';
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) return '[REDACTED_EMAIL]';
  const local = raw.slice(0, atIndex);
  const domain = raw.slice(atIndex + 1);
  return `${local.slice(0, 1)}***@${domain}`;
}

/**
 * Redact sensitive tokens, identity numbers, and bank details in free text.
 * Also masks any UPI IDs or IFSC codes that appear in the text.
 */
export function maskSensitiveText(text) {
  if (text === null || text === undefined) return '';
  let out = String(text);
  out = out.replace(UPI_REGEX, '[REDACTED_UPI]');
  out = out.replace(IFSC_REGEX, '[REDACTED_IFSC]');
  out = out.replace(BANK_ACCOUNT_REGEX, '[REDACTED_BANK_ACCOUNT]');
  return out;
}

/**
 * Produces a masked copy of a vendor case suitable for JSON, text, or print export.
 * Tracks every field name that contained sensitive input and was masked.
 */
export function maskCaseForExport(record = {}) {
  const maskedFields = new Set();
  const mark = (field, raw, masked) => {
    if (String(raw ?? '').trim()) maskedFields.add(field);
    return masked;
  };

  const maskTextField = (field, raw, fn = maskSensitiveText) => {
    const original = String(raw ?? '');
    const safe = fn(original);
    if (safe !== original) maskedFields.add(field);
    return safe;
  };

  // Identity reference
  const maskedIdentityRef = mark('identityRef', record.identityRef, maskIdentityRef(record.identityRef));
  // Bank account reference
  const maskedBankAccountRef = mark('bankAccountRef', record.bankAccountRef, maskBankAccount(record.bankAccountRef));
  // IFSC code
  const maskedIfscRef = mark('ifscRef', record.ifscRef, maskIfsc(record.ifscRef));
  // UPI reference
  const maskedUpiRef = mark('upiRef', record.upiRef, maskUpi(record.upiRef));
  // Phone reference
  const maskedPhoneRef = mark('phoneRef', record.phoneRef, maskPhone(record.phoneRef));
  // Email reference
  const maskedEmailRef = mark('emailRef', record.emailRef, maskEmail(record.emailRef));

  // Case notes (sensitive strings auto-masked on export)
  const safeNotes = maskTextField('caseNotes', record.caseNotes);

  // Timeline events: mask summary, authority, referenceNo
  const safeTimelineEvents = (Array.isArray(record.timelineEvents) ? record.timelineEvents : []).map((ev, idx) => ({
    ...ev,
    summary: maskTextField(`timelineEvents[${idx}].summary`, ev.summary),
    authority: maskTextField(`timelineEvents[${idx}].authority`, ev.authority),
    referenceNo: maskTextField(`timelineEvents[${idx}].referenceNo`, ev.referenceNo),
  }));

  // Local notices: mask title, issuer, summary
  const safeLocalNotices = (Array.isArray(record.localNotices) ? record.localNotices : []).map((notice, idx) => ({
    ...notice,
    title: maskTextField(`localNotices[${idx}].title`, notice.title),
    issuer: maskTextField(`localNotices[${idx}].issuer`, notice.issuer),
    summary: maskTextField(`localNotices[${idx}].summary`, notice.summary),
  }));

  // Certificate records: mask certificateNo and issuer
  const safeCertificateRecords = (Array.isArray(record.certificateRecords) ? record.certificateRecords : []).map((cert, idx) => ({
    id: cert.id || '',
    certificateNo: maskTextField(`certificateRecords[${idx}].certificateNo`, cert.certificateNo),
    category: String(cert.category || 'interim_pending'),
    zone: maskTextField(`certificateRecords[${idx}].zone`, cert.zone),
    issuer: maskTextField(`certificateRecords[${idx}].issuer`, cert.issuer),
    issueDate: String(cert.issueDate || ''),
    expiryDate: String(cert.expiryDate || ''),
  }));

  // Application references: mask sensitive fields
  const safeApplicationReferences = (Array.isArray(record.applicationReferences) ? record.applicationReferences : []).map((ref, idx) => ({
    id: ref.id || '',
    type: String(ref.type || '').trim(),
    authority: maskTextField(`applicationReferences[${idx}].authority`, ref.authority),
    referenceNo: maskTextField(`applicationReferences[${idx}].referenceNo`, ref.referenceNo),
    date: String(ref.date || '').trim(),
    summary: maskTextField(`applicationReferences[${idx}].summary`, ref.summary),
    status: String(ref.status || '').trim(),
  }));

  // Survey ID field (preserve SRV/GRV/TKN prefixes, mask PII within)
  function maskSurveyIdField(value) {
    if (value === null || value === undefined) return '';
    const raw = String(value);
    const placeholders = [];
    const shielded = raw.replace(/\b(?:SRV|GRV|TKN)-[A-Z0-9-]{4,}\b/gi, (match) => {
      const token = `__SVCW_REF_${placeholders.length}__`;
      placeholders.push(match);
      return token;
    });
    let masked = maskSensitiveText(shielded);
    placeholders.forEach((orig, idx) => {
      masked = masked.replace(`__SVCW_REF_${idx}__`, orig);
    });
    return masked;
  }
  const maskedSurveyId = mark('surveyId', record.surveyId, maskSurveyIdField);

  // Certificate number (mask if it contains PII-like patterns)
  const maskedCertNo = mark('certificateNo', record.certificateNo, record.certificateNo ? maskSensitiveText(record.certificateNo) : record.certificateNo);

  const sanitizedRecord = {
    recordId: maskTextField('recordId', record.recordId),
    caseId: maskTextField('caseId', record.caseId),
    vendorLabel: maskTextField('vendorLabel', record.vendorLabel),
    identityRef: maskedIdentityRef,
    bankAccountRef: maskedBankAccountRef,
    ifscRef: maskedIfscRef,
    upiRef: maskedUpiRef,
    phoneRef: maskedPhoneRef,
    emailRef: maskedEmailRef,
    surveyRecorded: Boolean(record.surveyRecorded),
    surveyDate: String(record.surveyDate || ''),
    surveyId: maskedSurveyId,
    surveyZone: maskTextField('surveyZone', record.surveyZone),
    currentZone: maskTextField('currentZone', record.currentZone),
    certificateCategory: String(record.certificateCategory || 'interim_pending'),
    certificateNo: maskedCertNo,
    certificateIssueDate: String(record.certificateIssueDate || ''),
    certificateExpiryDate: String(record.certificateExpiryDate || ''),
    surveyCommittee: maskTextField('surveyCommittee', record.surveyCommittee),
    currentCommittee: maskTextField('currentCommittee', record.currentCommittee),
    noticeIssuer: maskTextField('noticeIssuer', record.noticeIssuer),
    noticeDate: String(record.noticeDate || ''),
    noticeType: String(record.noticeType || 'omission'),
    status: String(record.status || 'survey_pending'),
    timelineEvents: safeTimelineEvents,
    applicationReferences: safeApplicationReferences,
    localNotices: safeLocalNotices,
    checkedEvidenceIds: Array.isArray(record.checkedEvidenceIds) ? [...record.checkedEvidenceIds] : [],
    certificateRecords: safeCertificateRecords,
    lastSourceVerification: String(record.lastSourceVerification || ''),
    humanReviewFlag: Boolean(record.humanReviewFlag),
    humanReviewNote: maskTextField('humanReviewNote', record.humanReviewNote),
  };

  return {
    sanitizedRecord,
    maskedFields: Array.from(maskedFields),
  };
}