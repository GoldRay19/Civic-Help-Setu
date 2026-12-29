/**
 * @file schema.js
 * @description Domain constants, enumerations, freshness thresholds, and
 * allowlisted official government hosts for Issue #6927:
 * Municipal Building Safety Complaint and Structural Risk Referral.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = 'MBSR-2026.12.1';

export const GOVERNANCE_TIERS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central Building Codes & Disaster Management Framework',
  state: 'State / UT Municipal Statute & Urban Development Dept.',
  district: 'District Collector / DDMA / Fire & Legal Aid',
  local_body: 'Local Body Engineering / Building Safety Authority',
});

export const RISK_SCENARIOS = Object.freeze([
  {
    id: 'imminent_hazard',
    label: 'Imminent collapse signs (tilting, loud cracking, falling masonry, sudden settlement)',
    severity: 'critical',
  },
  {
    id: 'severe_distress',
    label: 'Severe structural distress (deep diagonal cracks, exposed rebar, sagging slab/beam)',
    severity: 'high',
  },
  {
    id: 'unsafe_alteration',
    label: 'Ongoing unsafe alteration, wall removal, or deep adjacent excavation',
    severity: 'high',
  },
  {
    id: 'overdue_audit',
    label: 'Overdue mandatory structural audit, chronic seepage, or neglected maintenance',
    severity: 'moderate',
  },
  {
    id: 'disputed_notice',
    label: 'Received or disputed dangerous-building / vacate / demolition notice',
    severity: 'moderate',
  },
  {
    id: 'unsure_risk',
    label: 'Unsure of risk severity / seeking inspection guidance first',
    severity: 'info',
  },
]);

export const BUILDING_TYPES = Object.freeze([
  { id: 'residential_society', label: 'Residential Apartment / Cooperative Housing Society (CHS)' },
  { id: 'old_tenanted', label: 'Old, Tenanted, or Heritage Structure' },
  { id: 'commercial_public', label: 'Commercial, School, Hospital, or Public-Assembly Building' },
  { id: 'under_construction', label: 'Under-Construction Site or Adjacent Excavation' },
  { id: 'mixed_or_unsure', label: 'Mixed-Use / Boundary Wall / Unsure' },
]);

export const BUILDING_AGE_BRACKETS = Object.freeze([
  { id: 'under_15', label: 'Under 15 years old' },
  { id: 'years_15_to_30', label: '15 to 30 years old (periodic inspection advisable)' },
  { id: 'over_30', label: 'Over 30 years old (mandatory structural audit in several states)' },
  { id: 'unsure_age', label: 'Unsure / no occupancy or completion date available' },
]);

export const COMPLAINANT_ROLES = Object.freeze([
  { id: 'resident_tenant', label: 'Resident / Tenant / Occupant' },
  { id: 'owner_committee', label: 'Owner / Housing Society Committee' },
  { id: 'neighbour_public', label: 'Neighbour / Passer-by / Civic Observer' },
  { id: 'sensitive_anonymous', label: 'Retaliation-Risk / Confidentiality-Sensitive Concern' },
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'municipal_corporation', label: 'Municipal Corporation / Metro Ward Office' },
  { id: 'municipality_council', label: 'Municipality / Nagar Palika / Town Council' },
  { id: 'development_authority', label: 'Development Authority / Special Planning Area (overlap)' },
  { id: 'gram_panchayat', label: 'Gram Panchayat / Rural Block / Revenue Area' },
  { id: 'cantonment_board', label: 'Cantonment Board (Defence Area)' },
  { id: 'unsure_local_body', label: 'Unsure / Confirm Ward & Local Authority' },
]);

export const NOTICE_STATUSES = Object.freeze([
  { id: 'none_filed', label: 'No municipal notice or inspection report yet' },
  { id: 'repair_or_audit_notice', label: 'Repair / Structural Audit / Show-Cause Notice issued' },
  { id: 'vacate_or_demolition_notice', label: 'Vacate / Demolition / Ruinous Structure Notice issued' },
  { id: 'conflicting_reports', label: 'Conflicting private structural engineer reports' },
  { id: 'unsure_notice', label: 'Unsure whether a notice exists in municipal records' },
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
  { id: 'safety_screening', label: 'Safety Screening & Non-Personal Note Prep' },
  { id: 'complaint_submitted', label: 'Complaint Submitted to Official ULB Channel' },
  { id: 'inspection_awaited', label: 'Site Inspection Requested / Awaited' },
  { id: 'audit_directed', label: 'Structural Audit / Engineer Report Directed' },
  { id: 'tac_referral', label: 'Conflicting Reports — Technical Committee Review' },
  { id: 'notice_issued_repair', label: 'Notice Issued — Repair / Propping (e.g. C-2A / C-2B)' },
  { id: 'notice_issued_vacate', label: 'Critical Vacate / Demolition Notice (e.g. C-1)' },
  { id: 'appeal_or_grievance', label: 'Delayed / Disputed — Escalation or Tribunal Review' },
  { id: 'compliance_closed', label: 'Remediation / Closure Noted Locally' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_or_moved_url', label: 'Official link broken or redirected' },
  { id: 'outdated_rule_version', label: 'Municipal act, section, or circular updated' },
  { id: 'conflicting_local_circular', label: 'Conflicting ward/state structural-audit wording' },
  { id: 'portal_downtime', label: 'Official complaint portal unavailable / offline' },
  { id: 'jurisdiction_gap', label: 'Missing state/UT, cantonment, or rural authority mapping' },
  { id: 'translation_or_clarity', label: 'Translation or plain-language clarity issue' },
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'www.bis.gov.in',
  'bis.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
  'www.mha.gov.in',
  'mha.gov.in',
  'mohua.gov.in',
  'www.indiacode.nic.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'services.india.gov.in',
  'www.india.gov.in',
  'igod.gov.in',
  'portal.mcgm.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'mcdonline.nic.in',
  'edistrict.delhigovt.nic.in',
  'bbmp.gov.in',
  'bbmpeaasthi.karnataka.gov.in',
  'ksmart.lsgkerala.gov.in',
  'lsgkerala.gov.in',
  'chennaicorporation.gov.in',
  'www.tn.gov.in',
  'tn.gov.in',
  'enagar.gujarat.gov.in',
  'www.kmcgov.in',
  'wb.gov.in',
  'sampark.rajasthan.gov.in',
  'e-nagarsewaup.gov.in',
  'up.gov.in',
  'www.mpenagarpalika.gov.in',
  'mpenagarpalika.gov.in',
  'mp.gov.in',
  'ghmc.gov.in',
  'www.telangana.gov.in',
  'telangana.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
  'ecourts.gov.in',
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
