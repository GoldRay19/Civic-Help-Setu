/**
 * @file schema.js
 * @description Domain constants, enumerations, freshness thresholds, date
 * validation, and allowlisted official government hosts for Issue #6925:
 * Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const DUE_SOON_DAYS = 1;
export const REPEAT_OUTAGE_WINDOW_DAYS = 60;
export const PREMATURE_CLOSURE_DAYS = 14;
export const MAX_TRACKER_ENTRIES = 30;
export const MAX_LOCAL_MAP_ENTRIES = 40;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = 'SLFW-2026.12.1';

export const GOVERNANCE_TIERS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central Framework, Standards & National Grievance Portals',
  state: 'State / UT Urban Dev., DISCOM Regulator & PWD',
  district: 'District Collector / Road Agency / Power Fault & Legal Aid',
  local_body: 'Local Body / Ward Electrical Wing & O&M Contractor Oversight',
});

export const FAILURE_SCENARIOS = Object.freeze([
  {
    id: 'electrical_hazard',
    label: 'Electrical hazard (live/hanging wire, sparking, shock risk, leaning pole)',
    severity: 'critical',
  },
  {
    id: 'dark_stretch_cluster',
    label: 'Multiple consecutive poles dark (unsafe dark stretch / corridor)',
    severity: 'high',
  },
  {
    id: 'feeder_pillar_outage',
    label: 'Feeder pillar / group timer outage (entire lane or block dark)',
    severity: 'high',
  },
  {
    id: 'repeat_after_closure',
    label: 'Repeat failure after prior repair or premature closure',
    severity: 'high',
  },
  {
    id: 'high_mast_failure',
    label: 'High-mast tower failure at junction / chowk / flyover',
    severity: 'high',
  },
  {
    id: 'single_pole_dark',
    label: 'Single streetlight pole dark (adjacent poles working)',
    severity: 'moderate',
  },
  {
    id: 'flickering_intermittent',
    label: 'Flickering, dim, or intermittent luminaire',
    severity: 'moderate',
  },
  {
    id: 'daytime_burning_timer',
    label: 'Daytime burning (stuck timer / CCMS controller fault)',
    severity: 'low',
  },
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'municipal_corporation', label: 'Municipal Corporation / Metro Ward Office' },
  { id: 'municipality_council', label: 'Municipality / Nagar Palika / Town Council' },
  { id: 'ward_om_contractor', label: 'Municipal Ward with Outsourced LED / CCMS Contractor' },
  { id: 'discom_feeder', label: 'DISCOM Overhead Supply / Feeder Pillar Overlap' },
  { id: 'development_authority', label: 'Development Authority / Special Planning Zone' },
  { id: 'state_pwd_highway', label: 'State PWD / Arterial Road / Flyover' },
  { id: 'nhai_morth', label: 'National Highway (NHAI / Concessionaire Corridor)' },
  { id: 'gram_panchayat', label: 'Gram Panchayat / Rural Road / Solar Pole' },
  { id: 'cantonment_private', label: 'Cantonment Board / Railway / Campus / Private Layout' },
  { id: 'unsure_authority', label: 'Unsure / Split Boundary — Confirm Ownership First' },
]);

export const CORRIDOR_PRIORITIES = Object.freeze([
  { id: 'school_gate', label: 'School / college gate or student walking path' },
  { id: 'hospital_access', label: 'Hospital / clinic / emergency access road' },
  { id: 'pedestrian_crossing', label: 'Pedestrian crossing / junction / underpass' },
  { id: 'transit_approach', label: 'Bus stop / metro / railway station approach' },
  { id: 'low_visibility_corridor', label: 'Low-visibility / public-safety dark corridor' },
  { id: 'market_road', label: 'Public market or commercial street' },
  { id: 'residential_street', label: 'Internal residential street (no door numbers)' },
]);

export const COMPLAINANT_ROLES = Object.freeze([
  { id: 'resident_commuter', label: 'Resident / Commuter / Pedestrian' },
  { id: 'ward_group_rwa', label: 'Ward Group / RWA / Shopkeepers Collective' },
  { id: 'night_shift_safety', label: 'Night-Shift / Vulnerable Safety Concern (extra privacy)' },
  { id: 'anonymous_observer', label: 'Confidential / Retaliation-Risk Civic Observer' },
]);

export const SLA_RECEIPT_OPTIONS = Object.freeze([
  { id: 'official_deadline', label: 'Yes — official receipt/SMS shows a target repair date' },
  { id: 'submitted_no_deadline', label: 'Submitted, but no repair deadline was stated' },
  { id: 'not_submitted', label: 'Not submitted on an official portal yet' },
  { id: 'closed_still_dark', label: 'Marked closed by portal, but still dark / re-failed' },
]);

export const DATA_QUALITY_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const MAP_RECORD_STATUSES = Object.freeze([
  { id: 'reported_open', label: 'Open / Awaiting Crew Assignment' },
  { id: 'acknowledged', label: 'Acknowledged (Official Receipt Noted)' },
  { id: 'in_progress', label: 'Repair / Inspection In Progress' },
  { id: 'closed_pending_check', label: 'Closed on Portal — Nighttime Check Pending' },
  { id: 'closed_verified', label: 'Verified Lit After Nighttime Check' },
  { id: 'reopened_repeat', label: 'Re-Failed / Repeat Outage After Closure' },
]);

export const TRACKER_STATUSES = Object.freeze([
  { id: 'draft_local', label: 'Local Note Only (Not Submitted)' },
  { id: 'ownership_check', label: 'Confirming Ward / Road Agency Ownership' },
  { id: 'submitted_official', label: 'Submitted on Official Portal / Helpline' },
  { id: 'acknowledged', label: 'Acknowledged — Monitoring Target Date' },
  { id: 'sla_overdue', label: 'Past Official Target Date — Follow-Up Needed' },
  { id: 'premature_closure', label: 'Premature / Disputed Closure Challenge' },
  { id: 'repeat_escalation', label: 'Repeat Outage Escalated to Senior Desk' },
  { id: 'verified_resolved', label: 'Verified Repaired (Nighttime Check Done)' },
]);

export const RECORD_DATA_KINDS = Object.freeze({
  SYNTHETIC_SAMPLE: 'synthetic_sample',
  LOCAL_OBSERVATION: 'local_observation',
});

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'gov.in',
  'nic.in',
  'kmcgov.in',
  'mcgm.gov.in',
  'portal.mcgm.gov.in',
  'chennaicorporation.gov.in',
  'erp.chennaicorporation.gov.in',
  'mcdonline.nic.in',
  'bbmp.gov.in',
  'ahmedabadcity.gov.in',
  'nagpur.gov.in',
  'jansunwai.up.nic.in',
  'mohua.gov.in',
  'powermin.gov.in',
  'cercind.gov.in',
  'indiacode.nic.in',
  'nhai.gov.in',
  'morth.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'india.gov.in',
  'services.india.gov.in',
  'igod.gov.in',
  'smartcities.gov.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a value is a real Gregorian calendar date in YYYY-MM-DD format.
 * Rejects impossible dates such as 2026-02-30 or 2025-02-29.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}
