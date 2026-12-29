/**
 * @file schema.js
 * @description Domain constants, enumerations, freshness thresholds, and
 * allowlisted official government hosts for Issue #6928:
 * Birth and Death Registration Delayed Entry and Certificate Correction.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = 'BDDC-2026.12.1';

export const GOVERNANCE_TIERS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central Statute & National CRS Framework',
  state: 'State / UT Rules & Chief Registrar Portal',
  district: 'District Registrar / Executive or Judicial Magistrate',
  local_body: 'Local Body Registrar (Place of Occurrence)',
});

export const EVENT_TYPES = Object.freeze([
  { id: 'birth', label: 'Birth Registration / Certificate' },
  { id: 'death', label: 'Death Registration / Certificate' },
  { id: 'stillbirth', label: 'Stillbirth Record (Awareness Guidance)' },
]);

export const SERVICE_PATHWAYS = Object.freeze([
  { id: 'delayed_entry', label: 'Delayed Entry (Unregistered Event)' },
  { id: 'certificate_correction', label: 'Certificate Correction / Cancellation (Sec. 15 / Rule 11)' },
  { id: 'name_insertion', label: 'Child Name Insertion After Birth Entry (Rule 10)' },
  { id: 'duplicate_or_nac', label: 'Non-Availability Certificate (NAC) / Certified Copy / Archive' },
]);

export const DELAY_WINDOWS = Object.freeze([
  { id: 'within_21_days', label: 'Within 21 days of occurrence (normal reporting window)' },
  { id: 'days_22_to_30', label: '22 to 30 days after occurrence (late fee window)' },
  { id: 'days_31_to_1_year', label: '31 days to 1 year after occurrence (District Registrar permission)' },
  { id: 'over_1_to_2_years', label: 'More than 1 year up to 2 years (DM / SDM / Executive Magistrate)' },
  { id: 'over_2_years', label: 'More than 2 years after occurrence (JMFC court order — 2026 Act)' },
  { id: 'unsure_delay', label: 'Unsure of exact date / need to verify register first' },
]);

export const CORRECTION_TYPES = Object.freeze([
  { id: 'clerical_formal', label: 'Clerical or formal error (spelling, typo, transposed digit)' },
  { id: 'substantive_change', label: 'Substantive change (parent name, date, place, or core fact)' },
  { id: 'duplicate_or_fraudulent', label: 'Duplicate, fraudulent, or improper entry cancellation' },
  { id: 'unsure_correction', label: 'Unsure whether clerical or substantive' },
]);

export const OCCURRENCE_SETTINGS = Object.freeze([
  { id: 'institutional', label: 'Hospital / Nursing Home / Health Facility' },
  { id: 'home', label: 'Home / Domiciliary Event' },
  { id: 'unknown_or_found', label: 'Public Place / Unknown Parentage / Abandoned / Unclaimed' },
  { id: 'outside_india', label: 'Occurred Outside India (Embassy / Consulate Route)' },
  { id: 'unsure_setting', label: 'Unsure / Missing Facility Details' },
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'municipal_corporation', label: 'Municipal Corporation / Metro Ward' },
  { id: 'municipality_council', label: 'Municipality / Town Council / Nagar Palika' },
  { id: 'gram_panchayat', label: 'Gram Panchayat / Rural Block / PHC Registrar' },
  { id: 'cantonment_board', label: 'Cantonment Board' },
  { id: 'unsure_local_body', label: 'Unsure / Confirm Place of Occurrence Registrar' },
]);

export const DATA_QUALITY_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const TRACKER_STATUSES = Object.freeze([
  { id: 'checking_register', label: 'Checking Original Register / Requesting NAC' },
  { id: 'preparing_docs', label: 'Preparing Supporting Records & Affidavits' },
  { id: 'filed_local_registrar', label: 'Filed with Local Registrar (Awaiting Scrutiny)' },
  { id: 'pending_district_registrar', label: 'Pending District Registrar Permission (31d–1y)' },
  { id: 'pending_magistrate_order', label: 'Pending DM / SDM / Executive Magistrate Order (1–2y)' },
  { id: 'pending_jmfc_order', label: 'Pending JMFC Order (>2y under 2026 Amendment)' },
  { id: 'deficiency_raised', label: 'Returned for Deficiency / Additional Proof' },
  { id: 'marginal_correction_done', label: 'Marginal Entry Recorded (Section 15)' },
  { id: 'certificate_issued', label: 'Certified Copy Issued (Locally Noted)' },
  { id: 'refused_or_escalated', label: 'Refusal / Delay — Reviewing Escalation Options' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_or_moved_url', label: 'Official link broken or redirected' },
  { id: 'outdated_rule_version', label: 'Rule version, 2026 Act transition, or form changed' },
  { id: 'conflicting_district_practice', label: 'Conflicting district/local-body circular reported' },
  { id: 'portal_downtime', label: 'Official portal unavailable / offline' },
  { id: 'jurisdiction_gap', label: 'Missing state/UT or local-body authority mapping' },
  { id: 'translation_or_clarity', label: 'Translation or plain-language clarity issue' },
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'crsorgi.gov.in',
  'dc.crsorgi.gov.in',
  'www.indiacode.nic.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'services.india.gov.in',
  'www.india.gov.in',
  'igod.gov.in',
  'edistrict.delhigovt.nic.in',
  'aaplesarkar.mahaonline.gov.in',
  'portal.mcgm.gov.in',
  'ejanma.karnataka.gov.in',
  'ksmart.lsgkerala.gov.in',
  'eolakh.gujarat.gov.in',
  'janma-mrityutathya.wb.gov.in',
  'pehchan.rajasthan.gov.in',
  'pehchan.raj.nic.in',
  'www.mpenagarpalika.gov.in',
  'mp.gov.in',
  'up.gov.in',
  'www.tn.gov.in',
  'tn.gov.in',
  'www.telangana.gov.in',
  'telangana.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
  'ecourts.gov.in',
  'digilocker.gov.in',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === value;
}

export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const start = new Date(`${fromIso}T00:00:00Z`).getTime();
  const end = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.floor((end - start) / 86400000);
}
