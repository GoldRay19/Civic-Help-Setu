/**
 * Water Tanker Contract - Defines forbidden fields and validation utilities
 * for the Municipal Water Tanker Allocation and Delivery Transparency Tracker (NSOC26 #4291).
 *
 * Non-claims:
 *  - Never guarantees tanker dispatch, water potability, fee waiver, or legal/eligibility outcomes.
 *  - Never uses live vehicle GPS or fabricates delivery ETAs or unverified supply statuses.
 *  - Separates official government notices/rules from citizen-reported observations.
 */

// Forbidden fields that must never be collected or stored in records
export const FORBIDDEN_TANKER_FIELDS = [
  'aadhaar',
  'pan',
  'password',
  'phone',
  'email',
  'bank_account',
  'otp',
  'upi_pin',
  'door_number',
  'flat_number',
  'house_number',
];

/**
 * Validates that a value is a real date string (YYYY-MM-DD or ISO).
 * Used to ensure we don't accept fabricated dates.
 */
export function isRealDate(dateString) {
  if (typeof dateString !== 'string') return false;
  const trimmed = dateString.trim();
  // YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return true;
  // ISO format with optional time and timezone
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) return true;
  return false;
}

/**
 * Validates a tariff year string (e.g. "2026" or "2026-27").
 */
export function isValidTariffYear(year) {
  if (typeof year !== 'string') return false;
  return /^(20\d{2}|20\d{2}-\d{2})$/.test(year.trim());
}

/**
 * Validates a jurisdiction object structure.
 */
export function isValidJurisdiction(jurisdiction) {
  if (!jurisdiction || typeof jurisdiction !== 'object') return false;
  if (Array.isArray(jurisdiction.states)) return jurisdiction.states.every(s => typeof s === 'string');
  return false;
}