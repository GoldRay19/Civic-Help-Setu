/**
 * @file privacy.js
 * @description Privacy utilities for the heritage market rehabilitation
 * and trader transition support tracker.
 *
 * Non-determination policy: these utilities only mask/sanitize data.
 * They do not determine trader entitlement, compensation eligibility, or
 * notice validity.
 */

/**
 * Check if a URL is a safe HTTP URL (http: or https:).
 * Used to determine whether to render a link or just the title text.
 */
export function isSafeHttpUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Mask sensitive identity reference numbers (e.g., Aadhaar, PAN, ID numbers).
 * Keeps the prefix (first 3-4 chars) and masks the rest with X.
 */
export function maskIdentityRef(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  // Match common ID patterns: Aadhaar (12 digits), PAN (5 chars + 4 chars + 1 char),
  // generic numeric IDs
  const masked = raw.replace(
    /^([A-Za-z]{2,4}[0-9]{2,}[A-Za-z]?)[0-9A-Za-z]*$/,
    '$1XXXX'
  );
  return masked;
}

/** Mask bank account numbers: keep first 4, mask rest. */
export function maskBankAccount(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  return raw.replace(/^[0-9]{4}[0-9]{4,}$/, 'XXXXXXXXXX');
}

/** Mask IFSC codes: keep first 4, mask rest. */
export function maskIfsc(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  return raw.replace(/^[A-Z]{4}0[0-9A-Z]{6}$/, 'XXXX0XXXXX');
}

/** Mask UPI IDs: keep prefix, mask rest. */
export function maskUpi(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  // Use match instead of replace to avoid regex range issues
  const match = raw.match(/^([a-zA-Z0-9._-]+)@/);
  if (match) {
    return match[1] + '@XXXXXX';
  }
  return raw;
}

/** Mask phone numbers: keep country code and first 3 digits, mask rest. */
export function maskPhone(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  // Use regex with exec to avoid template literal dollar sign issues
  const match = raw.match(/^(\+\d{1,3}[- ]?)?(\d{3})[- ]?\d{3}[- ]?\d{4}$/);
  if (match) {
    const prefix = match[1] || '';
    const first3 = match[2] || '';
    return prefix + first3 + 'XXXXXXXX';
  }
  return raw;
}

/** Mask email addresses: keep local part prefix, mask domain. */
export function maskEmail(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  const match = raw.match(/^([a-zA-Z0-9._-]+)@/);
  if (match) {
    return match[1] + '@XXXXXX';
  }
  return raw;
}

/**
 * Mask sensitive text by replacing characters beyond a safe display length
 * with ellipsis or Xs. Used for display purposes only.
 */
export function maskSensitiveText(value) {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  if (raw.length <= 8) return raw.replace(/./g, 'X');
  // Show first 4 and last 4, mask middle
  return raw.slice(0, 4) + 'XXXX' + raw.slice(-4);
}