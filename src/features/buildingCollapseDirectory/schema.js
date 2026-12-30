/**
 * @file schema.js
 * @description Constants, enums, staleness thresholds, validation, and data shapes
 * for Issue #8036: Building Collapse Public Assistance & Relief Coordination Directory.
 */

import {
  sanitizeOfficialUrl,
  sanitizeLeadUrl,
  screenAndRedactText,
  stripControlChars,
} from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026.12.30-1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_building_collapse_directory_8036_v1';

export const SERVICE_CATEGORIES = Object.freeze([
  Object.freeze({
    id: 'control_room',
    label: 'Emergency Control Rooms',
    shortLabel: 'Control Rooms',
    description: 'Pan-India, national, state, and district coordination rooms for rescue and emergency dispatch.',
  }),
  Object.freeze({
    id: 'public_hospital',
    label: 'Public Hospitals & Medical',
    shortLabel: 'Hospitals & Medical',
    description: 'Ambulance dispatch, official hospital portals, blood bank stock, and medical guidance links.',
  }),
  Object.freeze({
    id: 'relief_desk',
    label: 'Relief Desks',
    shortLabel: 'Relief Desks',
    description: 'District, state, and urban local body desks handling post-incident relief and documentation.',
  }),
  Object.freeze({
    id: 'temporary_shelter',
    label: 'Temporary Shelters',
    shortLabel: 'Shelters',
    description: 'Official shelter activation guidance and location-staleness warnings (no live bed counts invented).',
  }),
  Object.freeze({
    id: 'family_assistance',
    label: 'Family Assistance Channels',
    shortLabel: 'Family Support',
    description: 'Missing-child tracking, women and senior support, mental health crisis lines, and legal aid.',
  }),
]);

export const CATEGORY_IDS = Object.freeze(SERVICE_CATEGORIES.map((c) => c.id));

export const CATEGORY_LABEL_MAP = Object.freeze(
  Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.id, c.label]))
);

export const RECORD_TIERS = Object.freeze({
  official_confirmed: Object.freeze({
    id: 'official_confirmed',
    label: 'Confirmed Official Service',
    badgeTone: 'success',
    description: 'Published on an official government or statutory domain.',
  }),
  official_routing_guidance: Object.freeze({
    id: 'official_routing_guidance',
    label: 'Official Routing Guidance',
    badgeTone: 'info',
    description: 'Statutory channel exists nationally or regionally; verify active local incident details directly.',
  }),
  community_lead: Object.freeze({
    id: 'community_lead',
    label: 'Community-Submitted Lead (Unverified)',
    badgeTone: 'warning',
    description: 'Entered locally for coordination review. Not verified by Civic Help Setu or any government agency.',
  }),
});

export const VERIFICATION_STATUS_META = Object.freeze({
  verified: Object.freeze({
    id: 'verified',
    label: 'Verified official source',
    tone: 'success',
  }),
  partial: Object.freeze({
    id: 'partial',
    label: 'Partially verified — confirm locally',
    tone: 'warning',
  }),
  out_of_scope: Object.freeze({
    id: 'out_of_scope',
    label: 'Direct emergency channel (dispatch out of app scope)',
    tone: 'info',
  }),
  unavailable: Object.freeze({
    id: 'unavailable',
    label: 'Live source unavailable',
    tone: 'muted',
  }),
  outdated: Object.freeze({
    id: 'outdated',
    label: 'Outdated / superseded reference',
    tone: 'danger',
  }),
  unverified_lead: Object.freeze({
    id: 'unverified_lead',
    label: 'Unverified community lead',
    tone: 'warning',
  }),
});

export const LOCATION_STATUS_META = Object.freeze({
  active_standing: Object.freeze({
    id: 'active_standing',
    label: 'Standing official channel',
    tone: 'success',
  }),
  confirm_locally: Object.freeze({
    id: 'confirm_locally',
    label: 'Confirm active desk locally',
    tone: 'warning',
  }),
  not_indexed_live: Object.freeze({
    id: 'not_indexed_live',
    label: 'Live site not centrally indexed',
    tone: 'muted',
  }),
  relocated: Object.freeze({
    id: 'relocated',
    label: 'Relocated — do not visit old site',
    tone: 'danger',
  }),
  closed: Object.freeze({
    id: 'closed',
    label: 'Closed / inactive',
    tone: 'danger',
  }),
  unverified: Object.freeze({
    id: 'unverified',
    label: 'Unverified location — confirm before travelling',
    tone: 'warning',
  }),
});

/**
 * Tighter freshness thresholds for rapidly shifting incident relief sites
 * (temporary shelters, relief desks, and community leads).
 */
export const STALENESS_THRESHOLDS_DAYS = Object.freeze({
  temporary_shelter: Object.freeze({ aging: 1, stale: 3 }),
  relief_desk: Object.freeze({ aging: 3, stale: 7 }),
  community_lead: Object.freeze({ aging: 1, stale: 2 }),
  public_hospital: Object.freeze({ aging: 30, stale: 90 }),
  control_room: Object.freeze({ aging: 45, stale: 90 }),
  family_assistance: Object.freeze({ aging: 45, stale: 90 }),
  historical_reference: Object.freeze({ aging: 90, stale: 180 }),
});

export const JURISDICTION_LEVELS = Object.freeze([
  Object.freeze({ id: 'national', label: 'National / All India' }),
  Object.freeze({ id: 'state', label: 'State / UT' }),
  Object.freeze({ id: 'district', label: 'District' }),
  Object.freeze({ id: 'local_body', label: 'Municipal / Local Body' }),
]);

export const STATE_OPTIONS = Object.freeze([
  Object.freeze({ code: 'ALL', name: 'All India (National)' }),
  Object.freeze({ code: 'AP', name: 'Andhra Pradesh' }),
  Object.freeze({ code: 'AS', name: 'Assam' }),
  Object.freeze({ code: 'CG', name: 'Chhattisgarh' }),
  Object.freeze({ code: 'DL', name: 'Delhi (NCT)' }),
  Object.freeze({ code: 'GJ', name: 'Gujarat' }),
  Object.freeze({ code: 'HP', name: 'Himachal Pradesh' }),
  Object.freeze({ code: 'KL', name: 'Kerala' }),
  Object.freeze({ code: 'MH', name: 'Maharashtra' }),
  Object.freeze({ code: 'MP', name: 'Madhya Pradesh' }),
  Object.freeze({ code: 'OD', name: 'Odisha' }),
  Object.freeze({ code: 'RJ', name: 'Rajasthan' }),
  Object.freeze({ code: 'TN', name: 'Tamil Nadu' }),
  Object.freeze({ code: 'UK', name: 'Uttarakhand' }),
  Object.freeze({ code: 'UP', name: 'Uttar Pradesh' }),
  Object.freeze({ code: 'WB', name: 'West Bengal' }),
  Object.freeze({ code: 'OTHER', name: 'Other State / UT' }),
]);

export const STATE_NAME_MAP = Object.freeze(
  Object.fromEntries(STATE_OPTIONS.map((s) => [s.code, s.name]))
);

export const FRESHNESS_FILTER_OPTIONS = Object.freeze([
  Object.freeze({ id: 'all', label: 'All freshness states' }),
  Object.freeze({ id: 'fresh', label: 'Fresh only' }),
  Object.freeze({ id: 'aging_or_stale', label: 'Aging or stale (needs re-check)' }),
  Object.freeze({ id: 'unavailable', label: 'Unavailable / unverified source' }),
]);

export const VIEW_TABS = Object.freeze([
  Object.freeze({ id: 'official', label: 'Official Directory' }),
  Object.freeze({ id: 'leads', label: 'Community Leads (Unverified)' }),
  Object.freeze({ id: 'contact-sheet', label: 'Contact Sheet & Export' }),
  Object.freeze({ id: 'sources', label: 'Sources & Ownership' }),
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a strict calendar date in YYYY-MM-DD format.
 * @param {unknown} value
 * @returns {boolean}
 */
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

/**
 * Returns YYYY-MM-DD for a Date or falls back to DEFAULT_REFERENCE_DATE.
 * @param {string|Date|undefined} value
 * @returns {string}
 */
export function normalizeReferenceDate(value) {
  if (typeof value === 'string' && isValidIsoDate(value)) {
    return value.trim();
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return DEFAULT_REFERENCE_DATE;
}

/**
 * Normalizes a phone string for safe display and duplicate matching.
 * Rejects text that looks like arbitrary personal notes or long non-phone IDs.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizePhoneDisplay(value) {
  if (typeof value !== 'string') return '';
  const cleaned = stripControlChars(value).trim().slice(0, 32);
  if (!cleaned) return '';
  if (!/^\+?[\d\s()-]{3,24}$/.test(cleaned)) return '';
  return cleaned.replace(/\s+/g, ' ');
}

/**
 * Validates a user-submitted local-only community lead.
 * Enforces:
 * - Required name, category, jurisdiction/area, and observed/last-checked date
 * - Zero victim identities or unverified casualty claims
 * - Automatic PII detection/redaction warning
 * - No invented official verification claims (forced tier: 'community_lead')
 * - Safe URL sanitization (official vs external clearly separated)
 *
 * @param {object} raw
 * @param {{ referenceDate?: string }} [options]
 * @returns {{
 *   valid: boolean,
 *   errors: Record<string, string>,
 *   safetyWarnings: string[],
 *   redactedFields: string[],
 *   sanitized: object|null
 * }}
 */
export function validateCommunityLeadInput(raw = {}, { referenceDate } = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const errors = {};
  const safetyWarnings = [];
  const redactedFields = [];

  const nameRaw = String(raw.name ?? '');
  const category = CATEGORY_IDS.includes(raw.category) ? raw.category : '';
  const stateCode = STATE_OPTIONS.some((s) => s.code === raw.stateCode) ? raw.stateCode : 'OTHER';
  const jurisdictionRaw = String(raw.jurisdiction ?? '');
  const areaHintRaw = String(raw.areaHint ?? '');
  const phoneRaw = String(raw.phone ?? '').trim();
  const sourceUrlRaw = String(raw.sourceUrl ?? '').trim();
  const notesRaw = String(raw.notes ?? '');
  const observedDate = String(raw.lastVerifiedDate ?? '').trim();
  const locationStatus = ['unverified', 'confirm_locally', 'relocated', 'closed'].includes(raw.locationStatus)
    ? raw.locationStatus
    : 'unverified';
  const confirmedNoPii = Boolean(raw.confirmedNoVictimPii);

  const nameCheck = screenAndRedactText(nameRaw, { max: 140, multiline: false });
  const jurisdictionCheck = screenAndRedactText(jurisdictionRaw, { max: 120, multiline: false });
  const areaCheck = screenAndRedactText(areaHintRaw, { max: 160, multiline: false });
  const notesCheck = screenAndRedactText(notesRaw, { max: 600, multiline: true });

  const allChecks = [
    ['name', nameCheck],
    ['jurisdiction', jurisdictionCheck],
    ['areaHint', areaCheck],
    ['notes', notesCheck],
  ];

  for (const [field, check] of allChecks) {
    if (check.changed) {
      redactedFields.push(field);
    }
    if (check.hasCasualtyOrVictimRisk) {
      errors[field] =
        'Do not submit victim names, missing-person identities, or unverified casualty counts.';
    }
    if (check.hasUnsafeEntryAdvice) {
      safetyWarnings.push(
        'Safety warning: removed/flagged wording that could encourage entering damaged structures or crowding responders.'
      );
    }
  }

  if (!nameCheck.redacted || nameCheck.redacted.length < 4) {
    errors.name = errors.name || 'Enter a clear service or desk name (at least 4 characters).';
  }
  if (!category) {
    errors.category = 'Choose a valid assistance category.';
  }
  if (!jurisdictionCheck.redacted || jurisdictionCheck.redacted.length < 2) {
    errors.jurisdiction = errors.jurisdiction || 'Enter the district, city, or area this lead serves.';
  }

  if (!isValidIsoDate(observedDate)) {
    errors.lastVerifiedDate = 'Enter the date this lead was last checked (YYYY-MM-DD).';
  } else if (observedDate > refDate) {
    errors.lastVerifiedDate = 'Last-checked date cannot be in the future.';
  }

  let phone = '';
  if (phoneRaw) {
    phone = normalizePhoneDisplay(phoneRaw);
    if (!phone) {
      errors.phone = 'Enter a valid public desk phone/helpline (digits, spaces, +, dashes, parentheses only) or leave blank.';
    }
  }

  let sourceUrl = null;
  let isAllowlistedOfficialHost = false;
  if (sourceUrlRaw) {
    const official = sanitizeOfficialUrl(sourceUrlRaw);
    if (official) {
      sourceUrl = official;
      isAllowlistedOfficialHost = true;
    } else {
      const leadUrl = sanitizeLeadUrl(sourceUrlRaw);
      if (!leadUrl) {
        errors.sourceUrl = 'Enter a valid HTTPS link with no username/password, or leave blank.';
      } else {
        sourceUrl = leadUrl;
        safetyWarnings.push(
          'This link is outside our verified official-domain allowlist and remains labelled unverified.'
        );
      }
    }
  }

  if (!confirmedNoPii) {
    errors.confirmedNoVictimPii =
      'Confirm this lead contains no victim identities, unverified casualty claims, or personal contact details.';
  }

  if (redactedFields.length > 0 && Object.keys(errors).length === 0) {
    safetyWarnings.push(
      `Sensitive patterns were automatically redacted from: ${redactedFields.join(', ')}.`
    );
  }

  if (Object.keys(errors).length > 0) {
    return {
      valid: false,
      errors,
      safetyWarnings: [...new Set(safetyWarnings)],
      redactedFields,
      sanitized: null,
    };
  }

  const safeIdSeed = `${category}-${stateCode}-${nameCheck.redacted}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  const sanitized = {
    id: sanitizePlainText(raw.id || `lead-${safeIdSeed || 'entry'}-${Date.now().toString(36)}`, {
      max: 80,
      multiline: false,
    }),
    name: nameCheck.redacted,
    category,
    tier: 'community_lead',
    jurisdictionLevel: 'local_body',
    stateCodes: [stateCode],
    jurisdiction: jurisdictionCheck.redacted,
    areaHint: areaCheck.redacted,
    serviceDescription: notesCheck.redacted || 'Community-submitted lead — verify with local authorities before travelling or relying on it.',
    phones: phone ? [phone] : [],
    email: null,
    sourceUrl,
    sourceLabel: sourceUrl
      ? isAllowlistedOfficialHost
        ? 'Allowlisted official link attached by user (lead still unverified)'
        : 'External link attached by user (unverified)'
      : 'No source URL provided',
    issuingAuthority: 'Community-submitted lead (not government-verified)',
    publicationDate: null,
    lastVerifiedDate: observedDate,
    verificationStatus: 'unverified_lead',
    locationStatus,
    availabilityNote: 'Unverified — availability and hours have not been confirmed.',
    isPublicView: false,
    isUserSubmitted: true,
    safetyNotice: 'Verify directly with 112, State SDMA (1070), or District DDMA (1077) before travelling.',
  };

  return {
    valid: true,
    errors: {},
    safetyWarnings: [...new Set(safetyWarnings)],
    redactedFields,
    sanitized,
  };
}
