/**
 * Privacy and export-masking helpers for the Street Vendor Case Workspace (#5480).
 *
 * Guarantees identity numbers (Aadhaar, PAN, Voter ID, phone, email) and bank
 * details (account number, IFSC, UPI ID) are masked in JSON, text, and offline
 * printable exports. Reuses repo-level data minimization utilities.
 */

import { redactPersonalData, redactSecrets } from '../../utils/dataMinimization.js';

const IFSC_REGEX = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_REGEX = /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|apl|sbi|hdfcbank|icici|axisbank|kotak|federal|barodampay|pnb|boi|cnrb)\b/gi;
const BANK_ACCOUNT_REGEX = /\b(?:\d[\s-]?){9,17}\d\b/g;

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

export function maskTail(value, visibleDigits = 4, maskChar = 'X') {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = raw.replace(/\s+/g, '');
  if (compact.length <= visibleDigits) {
    return maskChar.repeat(Math.max(compact.length, 4));
  }
  return `${maskChar.repeat(Math.min(compact.length - visibleDigits, 8))}${compact.slice(-visibleDigits)}`;
}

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

export function maskBankAccount(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/[\s-]+/g, '');
  if (digits.length <= 4) return 'XXXXXX';
  return `${'X'.repeat(Math.min(digits.length - 4, 10))}${digits.slice(-4)}`;
}

export function maskIfsc(value) {
  const raw = String(value ?? '').trim().toUpperCase();
  if (!raw) return '';
  if (raw.length <= 4) return 'XXXX';
  return `${raw.slice(0, 4)}0XXXXXX`;
}

export function maskUpi(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) return '[REDACTED_UPI]';
  const handle = raw.slice(0, atIndex);
  const provider = raw.slice(atIndex + 1);
  return `${handle.slice(0, 1)}***@${provider}`;
}

export function maskPhone(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D+/g, '');
  if (digits.length <= 4) return 'XXXXXX';
  return `${'X'.repeat(Math.min(digits.length - 4, 8))}${digits.slice(-4)}`;
}

export function maskEmail(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) return '[REDACTED_EMAIL]';
  const local = raw.slice(0, atIndex);
  const domain = raw.slice(atIndex + 1);
  return `${local.slice(0, 1)}***@${domain}`;
}

/**
 * Redacts sensitive tokens, identity numbers, and bank details in free text.
 */
export function maskSensitiveText(text) {
  if (text === null || text === undefined) return '';
  let out = String(text);
  out = redactSecrets(out);
  out = out.replace(UPI_REGEX, '[REDACTED_UPI]');
  out = out.replace(IFSC_REGEX, '[REDACTED_IFSC]');
  out = redactPersonalData(out);
  out = out.replace(BANK_ACCOUNT_REGEX, '[REDACTED_BANK_ACCOUNT]');
  return out;
}

/**
 * Masks embedded PII/bank details inside survey token/register fields without
 * stripping legitimate SRV-/GRV-/TKN- survey reference prefixes.
 */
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

  const maskedIdentityRef = mark('identityRef', record.identityRef, maskIdentityRef(record.identityRef));
  const maskedBankAccountRef = mark('bankAccountRef', record.bankAccountRef, maskBankAccount(record.bankAccountRef));
  const maskedIfscRef = mark('ifscRef', record.ifscRef, maskIfsc(record.ifscRef));
  const maskedUpiRef = mark('upiRef', record.upiRef, maskUpi(record.upiRef));
  const maskedPhoneRef = mark('phoneRef', record.phoneRef, maskPhone(record.phoneRef));
  const maskedEmailRef = mark('emailRef', record.emailRef, maskEmail(record.emailRef));
  const safeNotes = maskTextField('caseNotes', record.caseNotes);

  const safeTimelineEvents = (Array.isArray(record.timelineEvents) ? record.timelineEvents : []).map((ev, idx) => ({
    ...ev,
    summary: maskTextField(`timelineEvents[${idx}].summary`, ev.summary),
    authority: maskTextField(`timelineEvents[${idx}].authority`, ev.authority),
    referenceNo: maskTextField(`timelineEvents[${idx}].referenceNo`, ev.referenceNo),
  }));

  const safeLocalNotices = (Array.isArray(record.localNotices) ? record.localNotices : []).map((notice, idx) => ({
    ...notice,
    title: maskTextField(`localNotices[${idx}].title`, notice.title),
    issuer: maskTextField(`localNotices[${idx}].issuer`, notice.issuer),
    summary: maskTextField(`localNotices[${idx}].summary`, notice.summary),
  }));

  return {
    sanitizedRecord: {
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
      surveyId: maskTextField('surveyId', record.surveyId, maskSurveyIdField),
      surveyZone: maskTextField('surveyZone', record.surveyZone),
      currentZone: maskTextField('currentZone', record.currentZone),
      certificateCategory: String(record.certificateCategory || 'interim_pending'),
      municipality: maskTextField('municipality', record.municipality),
      surveyCommittee: maskTextField('surveyCommittee', record.surveyCommittee),
      currentCommittee: maskTextField('currentCommittee', record.currentCommittee),
      noticeIssuer: maskTextField('noticeIssuer', record.noticeIssuer),
      noticeDate: String(record.noticeDate || ''),
      noticeType: String(record.noticeType || 'omission'),
      status: String(record.status || 'not_started'),
      renewalSubmittedDate: String(record.renewalSubmittedDate || ''),
      renewalTargetDays: Number(record.renewalTargetDays) || 30,
      caseNotes: safeNotes,
      certificateRecords: (Array.isArray(record.certificateRecords) ? record.certificateRecords : []).map((cert, idx) => ({
        id: cert.id || '',
        certificateNo: maskTextField(`certificateRecords[${idx}].certificateNo`, cert.certificateNo),
        category: String(cert.category || 'interim_pending'),
        zone: maskTextField(`certificateRecords[${idx}].zone`, cert.zone),
        issuer: maskTextField(`certificateRecords[${idx}].issuer`, cert.issuer),
        issueDate: String(cert.issueDate || ''),
        expiryDate: String(cert.expiryDate || ''),
      })),
      localNotices: safeLocalNotices,
      checkedEvidenceIds: Array.isArray(record.checkedEvidenceIds) ? [...record.checkedEvidenceIds] : [],
      timelineEvents: safeTimelineEvents,
    },
    maskedFields: Array.from(maskedFields),
  };
}
