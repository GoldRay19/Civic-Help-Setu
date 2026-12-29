/**
 * @file privacy.js
 * @description Privacy-preserving scrubbing, PII/patient-identifier redaction,
 * and spreadsheet formula-injection neutralization for user-entered references
 * and incorrect-listing reports (#6442).
 *
 * Personal data, patient identities, blood-group requests linked to a person,
 * government IDs, credentials, OTPs, and phone/email details are redacted locally
 * before saving to browser storage, displaying in copyable summaries, or exporting.
 */

const PII_PATTERNS = Object.freeze([
  {
    type: 'abha',
    label: 'ABHA / Health ID',
    regex: /\b\d{2}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4}\b/g,
    replacement: '[REDACTED-ABHA]',
  },
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    type: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'phone',
    label: 'Phone / mobile number',
    regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'uhid_mrn',
    label: 'Hospital UHID / MRN / patient ID',
    regex: /\b(?:UHID|MRN|IPD|OPD|PATIENT\s*ID)\s*[:#-]?\s*[A-Z0-9/-]{4,20}\b/gi,
    replacement: '[REDACTED-PATIENT-ID]',
  },
  {
    type: 'otp_credential',
    label: 'OTP / PIN / password / token',
    regex: /\b(?:OTP|PIN|PASSWORD|PASSCODE|TOKEN|SECRET)\s*[:#-]?\s*[A-Z0-9]{4,24}\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    type: 'patient_blood_request',
    label: 'Patient-linked blood group request',
    regex: /\b(?:patient|admitted|ward|bed)\s+[^\n,;.]{1,35}\s(?:AB|A|B|O)(?:\s*[+-]|\s+(?:positive|negative))(?=$|[\s.,;])/gi,
    replacement: '[REDACTED-PATIENT-BLOOD-REQUEST]',
  },
]);

export function scrubSensitiveText(input) {
  let sanitized = String(input ?? '');
  const detections = [];

  for (const rule of PII_PATTERNS) {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      detections.push({
        type: rule.type,
        label: rule.label,
        count: matches.length,
      });
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }

  return {
    sanitized: sanitized.trim(),
    hasSensitiveData: detections.length > 0,
    detections,
  };
}

export function neutralizeCsvCell(value) {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function maskReferenceForDisplay(rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) return '';
  const scrubbed = scrubSensitiveText(trimmed);
  if (scrubbed.hasSensitiveData) {
    return scrubbed.sanitized;
  }
  return trimmed;
}

export function sanitizeReportPayload(payload) {
  const safeCentreId = String(payload?.centreId ?? '').trim().slice(0, 80);
  const safeCategory = String(payload?.category ?? '').trim().slice(0, 60);

  const urlCheck = scrubSensitiveText(String(payload?.supportingSourceUrl ?? '').slice(0, 300));
  const summaryCheck = scrubSensitiveText(String(payload?.summary ?? '').slice(0, 600));
  const evidenceCheck = scrubSensitiveText(String(payload?.evidenceNote ?? '').slice(0, 400));
  const refCheck = scrubSensitiveText(String(payload?.userLicenceRef ?? '').slice(0, 60));

  const combinedDetections = [
    ...summaryCheck.detections,
    ...evidenceCheck.detections,
    ...refCheck.detections,
    ...urlCheck.detections,
  ];

  const dedupedLabels = Array.from(new Set(combinedDetections.map((d) => d.label)));

  return {
    centreId: safeCentreId,
    category: safeCategory,
    summary: summaryCheck.sanitized,
    evidenceNote: evidenceCheck.sanitized,
    userLicenceRef: refCheck.sanitized,
    supportingSourceUrl: urlCheck.sanitized,
    redactionApplied: dedupedLabels.length > 0,
    redactedTypes: dedupedLabels,
  };
}
