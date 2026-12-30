/**
 * Privacy, URL safety, and data-minimization safeguards for the Disability
 * Certificate Renewal and Document Readiness Planner (#7859).
 */

const OFFICIAL_HOST_SUFFIXES = ['.gov.in', '.nic.in'];

const SENSITIVE_PATTERNS = [
  {
    code: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b(?:\d{4}[\s-]?){2}\d{4}\b/g,
  },
  {
    code: 'udid',
    label: 'UDID-like card identifier',
    pattern: /\b[A-Z]{2}\d{2}\d{4}[A-Z0-9]{8,12}\b/gi,
  },
  {
    code: 'pan',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    code: 'phone',
    label: 'phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
  },
  {
    code: 'email',
    label: 'email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    code: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
  },
  {
    code: 'upi',
    label: 'UPI handle',
    pattern: /\b[a-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|paytm)\b/gi,
  },
  {
    code: 'credential',
    label: 'OTP, password, or bank-detail cue',
    pattern: /\b(?:otp|password|passcode|pin|cvv|account\s*(?:no|number)|a\/c)\b\s*[:#=-]?\s*\S+/gi,
  },
  {
    code: 'icd',
    label: 'clinical ICD code',
    pattern: /\b[A-TV-Z]\d{2}(?:\.\d{1,3})?\b/g,
  },
  {
    code: 'medical-text',
    label: 'diagnosis or prescription cue',
    pattern: /\b(?:diagnosis|diagnosed\s+with|prescription|dosage|mg\b|mri\b|ct\s*scan|biopsy|x-?ray|disability\s*percentage\s*[:=]?\s*\d{1,3}%?)\b/gi,
  },
];

export function detectSensitiveContent(text) {
  const input = String(text ?? '');
  if (!input.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (matcher.test(input)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return findings;
}

export function redactSensitiveContent(text) {
  let output = String(text ?? '');
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    output = output.replace(matcher, '[REDACTED]');
  }
  return output;
}

export function safeHref(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function isOfficialIndianGovHost(hostname) {
  const host = String(hostname ?? '').toLowerCase();
  return OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );
}

export function validateSourceCheck({ url = '', lastVerifiedAt = '' } = {}, asOfDate) {
  const errors = [];
  const warnings = [];
  const trimmedUrl = String(url ?? '').trim();
  const trimmedDate = String(lastVerifiedAt ?? '').trim();

  if (!trimmedUrl) {
    errors.push('Enter a public HTTPS URL to check.');
  } else {
    const checkedHref = safeHref(trimmedUrl);
    if (!checkedHref) {
      errors.push('Only valid HTTPS URLs without embedded credentials are accepted.');
    } else {
      const host = new URL(checkedHref).hostname;
      if (!isOfficialIndianGovHost(host)) {
        warnings.push(
          'This domain does not end in .gov.in or .nic.in. Confirm authority before relying on it as an official government source.',
        );
      }
      if (detectSensitiveContent(checkedHref).length > 0) {
        errors.push('URL appears to contain sensitive or personal information. Use a public page URL only.');
      }
    }
  }

  if (trimmedDate) {
    const parsed = Date.parse(trimmedDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate) || !Number.isFinite(parsed)) {
      errors.push('Enter the last-verified date in YYYY-MM-DD format.');
    } else {
      const referenceMs = Number.isFinite(Date.parse(asOfDate || ''))
        ? Date.parse(asOfDate)
        : Date.now();
      if (parsed > referenceMs) {
        errors.push('Last-verified date cannot be in the future.');
      } else {
        const ageDays = Math.floor((referenceMs - parsed) / (24 * 60 * 60 * 1000));
        if (ageDays > 180) {
          warnings.push(`Last verified ${ageDays} days ago (>180 days). Treat as outdated until re-checked.`);
        }
      }
    }
  } else {
    warnings.push('No last-verified date provided. Treat this source as unverified.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
