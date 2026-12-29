/**
 * @file schema.js
 * @description Schema constants, enums, safe URL allowlist, date helpers, and
 * validators for State Irrigation Canal Rotation Schedule and Tail-End Water
 * Access Monitor (#6447).
 */

export const SCHEMA_VERSION = '1.0.0';
export const STORAGE_KEY = 'chs_canal_rotation_tail_end_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const MAX_LOCAL_COMPLAINTS = 50;

export const FRESHNESS_THRESHOLDS = Object.freeze({
  REVIEW_DUE_DAYS: 60,
  STALE_DAYS: 90,
});

export const NON_SUBMISSION_NOTICE =
  'Independent information hub only: Civic Help Setu does NOT submit complaints or applications to any government department, does NOT verify legal water entitlement or technical eligibility, and does NOT guarantee canal water delivery or live telemetry.';

export const ILLUSTRATIVE_DATA_NOTICE =
  'Official portal URLs point to verified government domains (.gov.in / .nic.in). Sample rotation schedules, outlet notices, maintenance closures, and complaint drafts are illustrative, non-PII training records — always confirm current dates and turn timings with the jurisdictional irrigation office or outlet notice board.';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.res.in',
]);

export const SEASONS = Object.freeze([
  { id: 'all', label: 'All Seasons' },
  { id: 'kharif', label: 'Kharif (Monsoon)' },
  { id: 'rabi', label: 'Rabi (Winter)' },
  { id: 'summer', label: 'Summer / Zaid' },
]);

export const REACH_POSITIONS = Object.freeze([
  { id: 'all', label: 'All Reaches' },
  { id: 'head', label: 'Head Reach' },
  { id: 'middle', label: 'Middle Reach' },
  { id: 'tail', label: 'Tail-End Reach' },
]);

export const ROTATION_MODELS = Object.freeze({
  warabandi: 'Warabandi (Fixed Weekly Turn Roster)',
  rotational_zone: 'Zone / Group Rotational Supply',
  proportional_turn: 'Proportional Turn / Osrabandi',
  intermittent_demand: 'Intermittent Demand-Based Release',
});

export const DEPARTMENTS = Object.freeze([
  { id: 'all', label: 'All Departments' },
  { id: 'wrd_irrigation', label: 'Water Resources / Irrigation Department' },
  { id: 'cada', label: 'Command Area Development Authority (CADA)' },
  { id: 'minor_irrigation', label: 'Minor Irrigation / Canal Circle' },
  { id: 'wua_pim', label: 'Participatory Irrigation / Water Users Association (WUA)' },
  { id: 'flood_drainage', label: 'Irrigation & Flood / Drainage Control' },
]);

export const SERVICE_VARIATIONS = Object.freeze([
  { id: 'schedule_lookup', label: 'Rotation Schedule & Turn Roster Lookup' },
  { id: 'outlet_notice_gauge', label: 'Outlet-Level Notice & Gauge Advisory Check' },
  { id: 'maintenance_closure', label: 'Maintenance Closure & Desilting Advisory' },
  { id: 'tail_end_complaint', label: 'Tail-End Supply Complaint Preparation & Escalation' },
]);

export const NOTICE_LIFECYCLE_STATES = Object.freeze([
  { id: 'active', label: 'Active' },
  { id: 'superseded', label: 'Superseded' },
  { id: 'archived', label: 'Archived' },
  { id: 'withdrawn', label: 'Withdrawn' },
]);

export const NOTICE_TYPES = Object.freeze({
  turn_change: 'Turn Timing Change',
  gauge_advisory: 'Outlet Gauge Advisory',
  shortfall_warning: 'Tail-End Shortfall Warning',
  roster_publication: 'Roster Publication',
  wua_meeting: 'WUA / Canal Committee Meeting',
  correction_notice: 'Correction Notice',
});

export const CLOSURE_REASONS = Object.freeze({
  desilting: 'Scheduled Desilting & Weed Clearance',
  lining_repair: 'Canal Lining & Embankment Repair',
  gate_overhaul: 'Head Regulator / Outlet Gate Overhaul',
  breach_emergency: 'Emergency Breach / Leakage Repair',
  reservoir_curtailment: 'Low Reservoir Storage Curtailment',
});

export const CLOSURE_STATUSES = Object.freeze({
  scheduled: 'Scheduled',
  ongoing: 'Ongoing',
  completed: 'Completed',
  postponed: 'Postponed',
});

export const SOURCE_DATA_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const SOURCE_HEALTH_CODES = Object.freeze({
  FRESH: 'fresh',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_DATE: 'missing_date',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const COMPLAINT_STAGES = Object.freeze([
  { id: 'draft_prepared', order: 1, label: 'Draft Prepared Locally' },
  { id: 'checklist_ready', order: 2, label: 'Documents & Roster Checked' },
  { id: 'submitted_by_citizen', order: 3, label: 'Submitted Directly by Citizen (External)' },
  { id: 'acknowledgement_logged', order: 4, label: 'Receipt / Acknowledgement Logged' },
  { id: 'inspection_requested', order: 5, label: 'Field / Outlet Check Requested' },
  { id: 'resolved_or_escalated', order: 6, label: 'Resolved or Escalated to Next Tier' },
]);

export const COMPLAINT_CATEGORIES = Object.freeze([
  {
    id: 'tail_end_no_water',
    label: 'Tail-End Outlet Received Zero Water During Scheduled Turn',
    summary: 'Published turn passed with dry or negligible flow at the tail-end outlet.',
    recommendedDocs: ['Published rotation roster copy', 'Outlet code & reach note', 'Date/time log of dry turn', 'Neutral gauge/channel observation note'],
  },
  {
    id: 'short_duration_supply',
    label: 'Shortened Turn Duration or Low Gauge Discharge',
    summary: 'Water arrived late, stopped early, or flowed markedly below the posted gauge level.',
    recommendedDocs: ['Posted turn start/end timing', 'Observed actual start/end timing', 'Gauge board reading note (if visible)', 'Masked WUA turn slip reference'],
  },
  {
    id: 'missed_roster_publication',
    label: 'Rotation Schedule or Notice Not Displayed at Village / Outlet',
    summary: 'No current seasonal roster or change notice found on the outlet board or state portal.',
    recommendedDocs: ['Canal / distributary name', 'Season & approximate date checked', 'Prior season notice reference (if available)'],
  },
  {
    id: 'unauthorized_diversion',
    label: 'Suspected Upstream Diversion, Cut, or Unscheduled Drawal',
    summary: 'Report factual reach/timing observations without naming or accusing private individuals.',
    recommendedDocs: ['Upstream/downstream reach landmark', 'Date & time window observed', 'Comparison with active rotation roster', 'Copy of representation to outlet in-charge'],
  },
  {
    id: 'outlet_or_gate_damage',
    label: 'Damaged Outlet Pipe, Gate, or Measuring Device',
    summary: 'Broken regulator gate, silted mogha/outlet, or missing gauge plate distorting flow.',
    recommendedDocs: ['Outlet identifier / km stone landmark', 'Plain-language description of defect', 'Date first noticed', 'Prior repair request reference (if any)'],
  },
  {
    id: 'maintenance_closure_overrun',
    label: 'Maintenance Closure Extended Past Published Reopening Date',
    summary: 'Scheduled desilting or repair closure exceeded its stated reopening window without an updated notice.',
    recommendedDocs: ['Original closure notice reference', 'Published reopening date', 'Affected outlet range', 'Latest local inquiry date'],
  },
]);

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function diffDaysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const [ey, em, ed] = earlierIso.split('-').map(Number);
  const [ly, lm, ld] = laterIso.split('-').map(Number);
  const msPerDay = 86_400_000;
  return Math.floor((Date.UTC(ly, lm - 1, ld) - Date.UTC(ey, em - 1, ed)) / msPerDay);
}

export function isSafeOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname.includes('..')) return false;
  return ALLOWED_OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length
  );
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.name || typeof source.name !== 'string') errors.push('Missing source name.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing issuing authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== undefined && source.lastVerifiedDate !== '') {
    if (!isValidIsoDate(source.lastVerifiedDate)) {
      errors.push('Invalid lastVerifiedDate format (expected YYYY-MM-DD).');
    }
  }
  if (source.dataStatus !== SOURCE_DATA_STATUSES.UNAVAILABLE && source.url) {
    if (!isSafeOfficialGovUrl(source.url)) {
      errors.push('Official source URL must use HTTPS on an approved .gov.in, .nic.in, or .res.in host.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateScheduleRecord(schedule) {
  const errors = [];
  if (!schedule || typeof schedule !== 'object') {
    return { valid: false, errors: ['Schedule must be an object.'] };
  }
  for (const field of ['id', 'commandAreaId', 'stateCode', 'season', 'sourceId', 'title']) {
    if (!schedule[field] || typeof schedule[field] !== 'string') {
      errors.push(`Missing required schedule field: ${field}`);
    }
  }
  if (schedule.effectiveFrom && !isValidIsoDate(schedule.effectiveFrom)) {
    errors.push('Invalid effectiveFrom date.');
  }
  if (schedule.effectiveTo && !isValidIsoDate(schedule.effectiveTo)) {
    errors.push('Invalid effectiveTo date.');
  }
  if (
    isValidIsoDate(schedule.effectiveFrom) &&
    isValidIsoDate(schedule.effectiveTo) &&
    diffDaysBetweenIso(schedule.effectiveFrom, schedule.effectiveTo) < 0
  ) {
    errors.push('effectiveTo cannot precede effectiveFrom.');
  }
  if (!Array.isArray(schedule.reachWindows) || schedule.reachWindows.length === 0) {
    errors.push('Schedule must define at least one reach window.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateComplaintInput(input) {
  const errors = {};
  const stateCode = typeof input?.stateCode === 'string' ? input.stateCode.trim() : '';
  const commandAreaLabel = typeof input?.commandAreaLabel === 'string' ? input.commandAreaLabel.trim() : '';
  const outletRef = typeof input?.outletRef === 'string' ? input.outletRef.trim() : '';
  const categoryId = typeof input?.categoryId === 'string' ? input.categoryId.trim() : '';
  const observationDate = typeof input?.observationDate === 'string' ? input.observationDate.trim() : '';
  const summary = typeof input?.summary === 'string' ? input.summary.trim() : '';
  const receiptRef = typeof input?.receiptRef === 'string' ? input.receiptRef.trim() : '';

  if (!stateCode) errors.stateCode = 'Select a state or UT (or Other State / UT).';
  if (commandAreaLabel.length < 3) {
    errors.commandAreaLabel = 'Enter the canal or command area name (at least 3 characters).';
  }
  if (outletRef.length < 2) {
    errors.outletRef = 'Enter a short outlet code or reach landmark (at least 2 characters).';
  }
  if (!COMPLAINT_CATEGORIES.some((c) => c.id === categoryId)) {
    errors.categoryId = 'Select a valid supply issue category.';
  }
  if (!isValidIsoDate(observationDate)) {
    errors.observationDate = 'Enter a valid observation date in YYYY-MM-DD format.';
  }
  if (summary.length < 15) {
    errors.summary = 'Write a brief factual description (at least 15 characters, without personal details).';
  }
  if (summary.length > 600) {
    errors.summary = 'Keep the factual description within 600 characters.';
  }
  if (receiptRef && receiptRef.length > 80) {
    errors.receiptRef = 'Keep the receipt/reference label within 80 characters.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
