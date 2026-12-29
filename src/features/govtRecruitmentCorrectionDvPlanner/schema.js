/**
 * @file schema.js
 * @description Strict schema, calendar-date, official HTTPS URL allowlist, and
 * input validation helpers for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 */

import {
  PATHWAYS,
  ISSUE_TYPES,
  WINDOW_STATES,
  STATUS_EXPLANATIONS,
  STATE_PROFILES,
  TIERS,
  CORRECTION_ISSUE_TYPES,
} from './catalog.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const ALLOWED_FRESHNESS = new Set([
  'verified',
  'aging',
  'outdated',
  'conflict',
  'incomplete',
  'unavailable',
]);

const ALLOWED_DATA_KINDS = new Set(['official_reference', 'illustrative_demo']);

const ALLOWED_TIERS = new Set(TIERS.map((t) => t.id));
const ALLOWED_PATHWAYS = new Set(PATHWAYS.map((p) => p.id));
const ALLOWED_ISSUES = new Set(ISSUE_TYPES.map((i) => i.id));
const ALLOWED_WINDOWS = new Set(WINDOW_STATES.map((w) => w.id));
const ALLOWED_STATUSES = new Set(STATUS_EXPLANATIONS.map((s) => s.id));
const ALLOWED_STATES = new Set(STATE_PROFILES.map((s) => s.id));
const ALLOWED_CORRECTION_TYPES = new Set(CORRECTION_ISSUE_TYPES.map((c) => c.id));

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in'];
const OFFICIAL_EXACT_HOSTS = new Set([
  'gov.in',
  'nic.in',
  'upsc.gov.in',
  'www.upsc.gov.in',
  'upsconline.nic.in',
  'ssc.gov.in',
  'www.rrbapply.gov.in',
  'indianrailways.gov.in',
  'dopt.gov.in',
  'www.digilocker.gov.in',
  'www.ncs.gov.in',
  'www.swavlambancard.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'services.india.gov.in',
  'mpsc.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'grievances.maharashtra.gov.in',
  'www.tnpsc.gov.in',
  'www.tnesevai.tn.gov.in',
  'kpsc.kar.nic.in',
  'sevasindhu.karnataka.gov.in',
  'uppsc.up.nic.in',
  'edistrict.up.gov.in',
  'dsssb.delhi.gov.in',
  'psc.wb.gov.in',
  'gpsc.gujarat.gov.in',
  'rpsc.rajasthan.gov.in',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (OFFICIAL_EXACT_HOSTS.has(host)) return true;
    return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const requiredStrings = ['id', 'title', 'authority', 'geography', 'ruleVersion'];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an allowlisted HTTPS official government URL.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a calendar-valid ISO date (YYYY-MM-DD).');
  }
  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push('publishedAt must be null or a calendar-valid ISO date.');
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be null or a calendar-valid ISO date.');
  }
  if (!ALLOWED_TIERS.has(record.tier)) {
    errors.push(`Invalid tier: ${String(record.tier)}`);
  }
  if (!ALLOWED_FRESHNESS.has(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  if (!ALLOWED_DATA_KINDS.has(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateGuideState(raw = {}) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  return {
    stateId: ALLOWED_STATES.has(safe.stateId) ? safe.stateId : 'maharashtra',
    tierId: ALLOWED_TIERS.has(safe.tierId) ? safe.tierId : 'central',
    pathwayId: ALLOWED_PATHWAYS.has(safe.pathwayId) ? safe.pathwayId : 'ssc_central',
    issueTypeId: ALLOWED_ISSUES.has(safe.issueTypeId) ? safe.issueTypeId : 'name_spelling_mismatch',
    windowStateId: ALLOWED_WINDOWS.has(safe.windowStateId) ? safe.windowStateId : 'window_open',
    currentStatusId: ALLOWED_STATUSES.has(safe.currentStatusId) ? safe.currentStatusId : 'draft_submitted',
    areaType: safe.areaType === 'rural' ? 'rural' : 'urban',
    suspectedFraudOrBribery: Boolean(safe.suspectedFraudOrBribery),
    needsAnonymousOrRetaliationSafe: Boolean(safe.needsAnonymousOrRetaliationSafe),
    checkedDocIds: Array.isArray(safe.checkedDocIds)
      ? Array.from(new Set(safe.checkedDocIds.filter((id) => typeof id === 'string' && id.startsWith('doc_')))).slice(0, 30)
      : [],
  };
}

export function validateCorrectionInput(input = {}) {
  const errors = [];
  const safe = input && typeof input === 'object' ? input : {};
  const issueType = typeof safe.issueType === 'string' ? safe.issueType.trim() : '';
  const affectedScope = typeof safe.affectedScope === 'string' ? safe.affectedScope.trim() : '';
  const sourceUrl = typeof safe.sourceUrl === 'string' ? safe.sourceUrl.trim() : '';
  const summary = typeof safe.summary === 'string' ? safe.summary.trim() : '';

  if (!ALLOWED_CORRECTION_TYPES.has(issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  if (affectedScope.length < 3 || affectedScope.length > 160) {
    errors.push('Affected State/UT, pathway, or authority scope must be 3–160 characters.');
  }
  if (sourceUrl && !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('If provided, the official link must use HTTPS on an official government domain (.gov.in / .nic.in).');
  }
  if (summary.length < 15 || summary.length > 1200) {
    errors.push('Factual summary must be 15–1200 characters (without personal data).');
  }
  return { valid: errors.length === 0, errors };
}
