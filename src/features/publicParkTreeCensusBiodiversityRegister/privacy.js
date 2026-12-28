/**
 * @file privacy.js
 * @description Privacy-preserving redaction and URL safety helpers for the
 * Public Park Tree Census and Urban Biodiversity Maintenance Register (#6958).
 *
 * Reuses shared utilities (`dataMinimization.js` and `safeContent.js`) and adds
 * park/biodiversity-specific redaction for sensitive nesting/habitat/sacred-grove
 * GPS coordinates, OTPs, bank/IFSC/UPI values, card/account digits, vehicle
 * plates, and user-entered local reference IDs.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl as baseSafeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // One-time passwords, PINs, and passcodes
  [/\b(?:otp|pin|passcode)\s*(?:is|code|:|=)?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Decimal GPS coordinates with optional N/S/E/W labels (protect nesting sites & rare flora)
  [/\b\d{1,3}\.\d{2,}\s*°?\s*[NSns][,\s]+\d{1,3}\.\d{2,}\s*°?\s*[EWew]\b/g, '[REDACTED_HABITAT_COORDS]'],
  // DMS GPS coordinates such as 18°31'12"N 73°51'24"E
  [/\b\d{1,3}\s*°\s*\d{1,2}\s*'\s*(?:\d{1,2}(?:\.\d+)?\s*"?\s*)?[NSns][,\s]+\d{1,3}\s*°\s*\d{1,2}\s*'\s*(?:\d{1,2}(?:\.\d+)?\s*"?\s*)?[EWew]\b/g, '[REDACTED_HABITAT_COORDS]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (name@bank)
  [/\b[a-z0-9._-]{3,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b/gi, '[REDACTED_UPI]'],
  // Long account / card-like numeric sequences (13–19 digits)
  [/\b(?:\d[\s-]?){13,19}\b/g, '[REDACTED_ACCOUNT_OR_CARD]'],
  // Indian vehicle registration numbers
  [/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g, '[REDACTED_VEHICLE_PLATE]'],
  // Local municipal / census / RTI reference codes typed by residents
  [/\b(?:TREE|PARK|CENSUS|PBR|BMC|RTI|APP|REF|ACK)-[A-Z0-9-]{4,}\b/gi, '[REDACTED_LOCAL_REF]'],
];

/**
 * Strips markup/control characters, applies shared PII/secret redaction, and
 * masks sensitive habitat coordinates or user-entered reference IDs.
 *
 * @param {unknown} input
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, wasRedacted: boolean }}
 */
export function redactParkBiodiversityText(input, options = {}) {
  const cleaned = sanitizePlainText(input, options);
  if (!cleaned) return { text: '', wasRedacted: false };

  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }

  return {
    text: redacted,
    wasRedacted: redacted !== cleaned,
  };
}

/**
 * Sanitizes an official source URL, allowing only http/https without embedded
 * credentials or control characters.
 *
 * @param {unknown} url
 * @returns {string}
 */
export function safeHttpUrl(url) {
  return baseSafeHttpUrl(url);
}

/**
 * Masks sensitive values in a local workflow draft and enforces local-only
 * unverified status so drafts are never mislabeled as government submissions.
 *
 * @param {object} draft
 * @returns {{ draft: object, redactedFields: string[] }}
 */
export function redactWorkflowDraft(draft = {}) {
  const textFields = ['parkName', 'locality', 'observationSummary', 'evidenceNote', 'noticeRef'];
  const out = { ...draft };
  const redactedFields = [];

  for (const field of textFields) {
    if (typeof out[field] === 'string') {
      const result = redactParkBiodiversityText(out[field], {
        max: field === 'observationSummary' ? 1200 : 300,
        multiline: field === 'observationSummary' || field === 'evidenceNote',
      });
      out[field] = result.text;
      if (result.wasRedacted) redactedFields.push(field);
    }
  }

  out.officialStatus = 'local_draft_unverified';
  return { draft: out, redactedFields };
}

/**
 * Masks sensitive values in a local source-correction report draft.
 *
 * @param {object} report
 * @returns {{ report: object, redactedFields: string[] }}
 */
export function redactCorrectionReport(report = {}) {
  const textFields = ['targetTitle', 'issueSummary', 'suggestedSourceUrl'];
  const out = { ...report };
  const redactedFields = [];

  for (const field of textFields) {
    if (typeof out[field] === 'string') {
      if (field === 'suggestedSourceUrl') {
        const cleaned = sanitizePlainText(out[field], { max: 500, multiline: false });
        out[field] = cleaned ? safeHttpUrl(cleaned) : '';
        if (cleaned && !out[field]) redactedFields.push(field);
      } else {
        const result = redactParkBiodiversityText(out[field], {
          max: field === 'issueSummary' ? 1000 : 200,
          multiline: field === 'issueSummary',
        });
        out[field] = result.text;
        if (result.wasRedacted) redactedFields.push(field);
      }
    }
  }

  out.officialStatus = 'local_correction_draft_unsubmitted';
  return { report: out, redactedFields };
}
