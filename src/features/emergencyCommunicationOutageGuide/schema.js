/**
 * @file schema.js
 * @description Strict enums, calendar-date/timestamp validators, anti-speculation
 * guardrails, and provenance/entity validators for #8059.
 */

import { detectSensitiveData, isCleanOfficialSourceUrl } from './privacy.js';

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_TIME = '2026-12-30T09:00:00Z';

/** Freshness thresholds (conservative: flag early so residents re-check primary sources). */
export const CONTACT_STALE_DAYS = 30;
export const CONTACT_OUTDATED_DAYS = 90;
export const OUTAGE_NOTICE_STALE_HOURS = 24;
export const SOURCE_STALE_DAYS = 90;

export const MAX_LOCAL_NOTES = 25;
export const MAX_CHANNELS = 100;
export const MAX_NOTICES = 100;
export const MAX_AUDIT_ENTRIES = 200;

export const JURISDICTION_LEVELS = Object.freeze([
  { id: 'national', label: 'National / Central' },
  { id: 'state', label: 'State / UT' },
  { id: 'district', label: 'District' },
]);

export const CHANNEL_TYPES = Object.freeze([
  {
    id: 'radio',
    label: 'Radio Broadcast',
    shortLabel: 'Radio',
    plainHint: 'Public broadcaster (Akashvani) or licensed community radio; confirm local frequency before an outage.',
  },
  {
    id: 'government_website',
    label: 'Government Website',
    shortLabel: 'Website',
    plainHint: 'Official .gov.in / .nic.in or statutory SDMA/DDMA portal for public notices when internet access works.',
  },
  {
    id: 'control_room',
    label: 'Emergency Control Room',
    shortLabel: 'Control Room',
    plainHint: 'State/District Emergency Operation Centre (SEOC/DEOC) or ERSS 112; reachability depends on working networks.',
  },
  {
    id: 'public_notice_location',
    label: 'Public Notice Location',
    shortLabel: 'Notice Board',
    plainHint: 'Collectorate, taluk, block, circle, or panchayat notice board for offline posted bulletins.',
  },
  {
    id: 'alert_portal',
    label: 'Official Alert Portal',
    shortLabel: 'Alert Portal',
    plainHint: 'Common Alerting Protocol (CAP) / SACHET or meteorological warning portal.',
  },
]);

export const CHANNEL_VERIFICATION_STATUSES = Object.freeze({
  verified: {
    id: 'verified',
    label: 'Verified Reference',
    shortLabel: 'Verified',
    tone: 'success',
    meaning: 'Linked to an official source reviewed within the verification window. Does not confirm live reachability.',
  },
  unverified: {
    id: 'unverified',
    label: 'Unverified — Confirm Directly',
    shortLabel: 'Unverified',
    tone: 'warning',
    meaning: 'Missing complete source confirmation or flagged by a maintainer pending direct verification.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Unavailable — Do Not Rely On',
    shortLabel: 'Unavailable',
    tone: 'danger',
    meaning: 'Marked unavailable by a maintainer or backed by an unavailable source reference.',
  },
  stale: {
    id: 'stale',
    label: 'Stale Contact — Re-verify',
    shortLabel: 'Stale',
    tone: 'warning',
    meaning: `Last-verified date is older than ${CONTACT_STALE_DAYS} days. Confirm details directly with the authority.`,
  },
  outdated: {
    id: 'outdated',
    label: 'Outdated — Needs Urgent Review',
    shortLabel: 'Outdated',
    tone: 'danger',
    meaning: `Last-verified date is older than ${CONTACT_OUTDATED_DAYS} days. Do not treat as current guidance.`,
  },
  superseded: {
    id: 'superseded',
    label: 'Superseded History',
    shortLabel: 'Superseded',
    tone: 'neutral',
    meaning: 'Replaced by a newer versioned entry; kept only for audit history.',
  },
});

export const NOTICE_STATUSES = Object.freeze({
  active_outage: {
    id: 'active_outage',
    label: 'Outage Notice Reported',
    shortLabel: 'Outage Reported',
    tone: 'danger',
  },
  partial_disruption: {
    id: 'partial_disruption',
    label: 'Partial Disruption Reported',
    shortLabel: 'Partial Disruption',
    tone: 'warning',
  },
  restoration_reported: {
    id: 'restoration_reported',
    label: 'Restoration Reported (Unconfirmed Locally)',
    shortLabel: 'Restoration Reported',
    tone: 'info',
  },
  retracted: {
    id: 'retracted',
    label: 'Notice Retracted / Cancelled',
    shortLabel: 'Retracted',
    tone: 'neutral',
  },
  unknown: {
    id: 'unknown',
    label: 'Status Unknown',
    shortLabel: 'Unknown',
    tone: 'neutral',
  },
});

export const SERVICE_SCOPES = Object.freeze([
  { id: 'mobile_voice_sms', label: 'Mobile voice and SMS' },
  { id: 'mobile_data_internet', label: 'Mobile data / internet' },
  { id: 'broadband_landline', label: 'Broadband / landline' },
  { id: 'official_websites', label: 'Official public websites' },
  { id: 'broadcast_radio_tv', label: 'Radio / TV broadcast' },
  { id: 'all_communications', label: 'Multiple / general communications' },
]);

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_EDGE_CASE: 'illustrative_edge_case',
  USER_ENTERED: 'user_entered',
});

export const SOURCE_AVAILABILITY_STATUSES = Object.freeze(['available', 'unavailable', 'unknown']);

const CHANNEL_TYPE_IDS = new Set(CHANNEL_TYPES.map((item) => item.id));
const JURISDICTION_LEVEL_IDS = new Set(JURISDICTION_LEVELS.map((item) => item.id));
const VERIFICATION_STATUS_IDS = new Set(['verified', 'unverified', 'unavailable']);
const NOTICE_STATUS_IDS = new Set(Object.keys(NOTICE_STATUSES));
const SERVICE_SCOPE_IDS = new Set(SERVICE_SCOPES.map((item) => item.id));
const DATA_KIND_IDS = new Set(Object.values(DATA_KINDS));
const SOURCE_AVAIL_IDS = new Set(SOURCE_AVAILABILITY_STATUSES);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TS_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Patterns catching speculative restoration ETAs or unqualified claims that a
 * network is operational (both prohibited by #8059).
 */
const SPECULATIVE_OR_OPERATIONAL_PATTERNS = Object.freeze([
  { re: /\b(?:will|should|likely to)\s+be\s+restored\s+(?:by|in|within|at|tomorrow|tonight|soon)\b/i, label: 'speculative restoration timeline' },
  { re: /\b(?:expected|estimated)\s+(?:restoration|to\s+resume|back\s+online)\b/i, label: 'estimated restoration time' },
  { re: /\bETA\s*[:=]?\s*\S+/i, label: 'ETA timeline' },
  { re: /\bback\s+online\s+(?:in|by|within|soon)\b/i, label: 'speculative back-online claim' },
  { re: /\bguaranteed\s+(?:restoration|uptime|availability)\b/i, label: 'guaranteed availability claim' },
  { re: /\b(?:network|telecom|mobile\s+service|internet|all\s+channels?)\s+(?:is|are)\s+(?:fully\s+)?operational\b/i, label: 'unqualified operational claim' },
  { re: /\bfully\s+restored\s+and\s+operational\b/i, label: 'unqualified restored claim' },
  { re: /\bworking\s+normally\s+everywhere\b/i, label: 'unqualified working-normally claim' },
]);

const SHORTCODE_RE = /^(?:\d{3,4}(?:\s*\/\s*\d{3,4})*)$/;

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

/**
 * Strict calendar-valid YYYY-MM-DD validator (rejects 2026-02-30, 2026-13-01, etc.).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Strict ISO-8601 date or timestamp validator requiring explicit timezone offset for datetimes.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (isValidIsoDate(trimmed)) return true;
  const match = ISO_TS_RE.exec(trimmed);
  if (!match) return false;
  const datePart = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidIsoDate(datePart)) return false;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  if (hour > 23 || minute > 59 || second > 59) return false;
  return Number.isFinite(Date.parse(trimmed));
}

/**
 * Parses an ISO date (as UTC start-of-day) or timestamp into epoch ms, or NaN if invalid.
 */
export function parseIsoTimestampMs(value) {
  if (!isValidIsoTimestamp(value)) return Number.NaN;
  const trimmed = value.trim();
  return Date.parse(trimmed.length === 10 ? `${trimmed}T00:00:00Z` : trimmed);
}

/**
 * Detects speculative restoration ETAs or unqualified operational assertions.
 * Phrases explicitly stating "do not assume ... is operational" or "not confirmed operational"
 * are allowed because they communicate uncertainty rather than asserting uptime.
 */
export function detectSpeculativeOrOperationalClaim(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { flagged: false, matches: [] };
  }
  const matches = [];
  for (const { re, label } of SPECULATIVE_OR_OPERATIONAL_PATTERNS) {
    const found = re.exec(text);
    if (!found) continue;
    const prefix = text.slice(Math.max(0, found.index - 48), found.index).toLowerCase();
    if (/(?:^|[\s,(])(?:not|never|do not|don't|cannot|can't|no|without)\b[^.;!?]*$/.test(prefix)) {
      continue;
    }
    matches.push(label);
  }
  return { flagged: matches.length > 0, matches: [...new Set(matches)] };
}

/**
 * Validates an official source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!nonEmpty(source.id)) errors.push('Source id is required.');
  if (!nonEmpty(source.title)) errors.push('Source title is required.');
  if (!nonEmpty(source.publisher)) errors.push('Source publisher/owner is required.');
  if (!JURISDICTION_LEVEL_IDS.has(source.jurisdictionLevel)) {
    errors.push('Source jurisdictionLevel must be national, state, or district.');
  }
  if (!nonEmpty(source.jurisdictionLabel)) errors.push('Source jurisdictionLabel is required.');
  if (!isCleanOfficialSourceUrl(source.officialUrl)) {
    errors.push('Source officialUrl must be a clean HTTPS official government/statutory URL with no query string.');
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('Source lastVerifiedDate must be a valid calendar ISO date (YYYY-MM-DD).');
  }
  if (!SOURCE_AVAIL_IDS.has(source.availabilityStatus)) {
    errors.push('Source availabilityStatus must be available, unavailable, or unknown.');
  }
  if (!DATA_KIND_IDS.has(source.dataKind)) {
    errors.push('Source dataKind is invalid.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a public alternate communication channel record.
 */
export function validateChannelRecord(channel, { sourceMap = null } = {}) {
  const errors = [];
  if (!channel || typeof channel !== 'object') {
    return { valid: false, errors: ['Channel record must be an object.'] };
  }
  if (!nonEmpty(channel.id)) errors.push('Channel id is required.');
  if (!nonEmpty(channel.title)) errors.push('Channel title is required.');
  if (!CHANNEL_TYPE_IDS.has(channel.channelType)) {
    errors.push('Channel type must be radio, government_website, control_room, public_notice_location, or alert_portal.');
  }
  if (!channel.jurisdiction || !JURISDICTION_LEVEL_IDS.has(channel.jurisdiction.level)) {
    errors.push('Channel jurisdiction level is required.');
  }
  if (!nonEmpty(channel.jurisdiction?.label)) {
    errors.push('Channel jurisdiction label is required.');
  }
  if (!nonEmpty(channel.authority)) errors.push('Channel issuing authority is required.');
  if (!VERIFICATION_STATUS_IDS.has(channel.verificationStatus)) {
    errors.push('Channel verificationStatus must be verified, unverified, or unavailable.');
  }
  if (!DATA_KIND_IDS.has(channel.dataKind)) {
    errors.push('Channel dataKind is invalid.');
  }
  if (!nonEmpty(channel.uncertaintyNote)) {
    errors.push('Channel uncertaintyNote is required to explain limits clearly.');
  }
  if (channel.shortcode && !SHORTCODE_RE.test(String(channel.shortcode).trim())) {
    errors.push('Channel shortcode may only contain official 3-4 digit emergency codes (optionally separated by /).');
  }

  const linkedSource = sourceMap && channel.sourceId ? sourceMap.get(channel.sourceId) : null;
  if (channel.sourceId && sourceMap && !linkedSource) {
    errors.push(`Linked source "${channel.sourceId}" does not exist.`);
  }
  if (channel.sourceUrl && !isCleanOfficialSourceUrl(channel.sourceUrl)) {
    errors.push('Channel sourceUrl must be a clean HTTPS official government/statutory URL.');
  }

  if (channel.verificationStatus === 'verified') {
    const resolvedUrl = channel.sourceUrl || linkedSource?.officialUrl || '';
    if (!isCleanOfficialSourceUrl(resolvedUrl)) {
      errors.push('Verified channels require a clean HTTPS official source URL.');
    }
    if (!isValidIsoDate(channel.lastVerifiedDate)) {
      errors.push('Verified channels require a valid calendar ISO lastVerifiedDate (YYYY-MM-DD).');
    }
    if (linkedSource && linkedSource.availabilityStatus === 'unavailable') {
      errors.push('A channel cannot be verified while its linked source is marked unavailable.');
    }
  } else if (channel.lastVerifiedDate !== null && channel.lastVerifiedDate !== undefined && channel.lastVerifiedDate !== '') {
    if (!isValidIsoDate(channel.lastVerifiedDate)) {
      errors.push('Channel lastVerifiedDate must be a valid calendar ISO date (YYYY-MM-DD) or null.');
    }
  }

  const combinedText = `${channel.title || ''} ${channel.description || ''} ${channel.availabilityCaveat || ''} ${channel.uncertaintyNote || ''}`;
  const speculation = detectSpeculativeOrOperationalClaim(combinedText);
  if (speculation.flagged) {
    errors.push(`Disallowed phrasing detected (${speculation.matches.join(', ')}). Do not imply a network is operational or provide speculative restoration times.`);
  }

  const sensitive = detectSensitiveData({
    title: channel.title,
    description: channel.description,
    availabilityCaveat: channel.availabilityCaveat,
    uncertaintyNote: channel.uncertaintyNote,
    statusReason: channel.statusReason,
  });
  if (sensitive.hasViolation) {
    errors.push(...sensitive.findings);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates an official or illustrative communication outage notice record.
 */
export function validateOutageNotice(notice, { sourceMap = null } = {}) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Outage notice must be an object.'] };
  }
  if (!nonEmpty(notice.id)) errors.push('Notice id is required.');
  if (!nonEmpty(notice.seriesId)) errors.push('Notice seriesId is required.');
  if (!nonEmpty(notice.groupId)) errors.push('Notice groupId is required.');
  if (!Number.isInteger(notice.version) || notice.version < 1) {
    errors.push('Notice version must be a positive integer.');
  }
  if (!notice.jurisdiction || !nonEmpty(notice.jurisdiction.stateCode) || !nonEmpty(notice.jurisdiction.district)) {
    errors.push('Notice jurisdiction must include stateCode and district.');
  }
  if (!SERVICE_SCOPE_IDS.has(notice.serviceScope)) {
    errors.push('Notice serviceScope is invalid.');
  }
  if (!NOTICE_STATUS_IDS.has(notice.status)) {
    errors.push('Notice status is invalid.');
  }
  if (!nonEmpty(notice.title)) errors.push('Notice title is required.');
  if (!nonEmpty(notice.summary)) errors.push('Notice summary is required.');
  if (!nonEmpty(notice.authority)) errors.push('Notice issuing authority is required.');
  if (!nonEmpty(notice.uncertaintyNote)) errors.push('Notice uncertaintyNote is required.');
  if (!DATA_KIND_IDS.has(notice.dataKind)) errors.push('Notice dataKind is invalid.');

  if (!isValidIsoTimestamp(notice.publishedAt)) {
    errors.push('Notice publishedAt must be a valid ISO date or timestamp with timezone.');
  }
  if (!isValidIsoTimestamp(notice.effectiveAt)) {
    errors.push('Notice effectiveAt must be a valid ISO date or timestamp with timezone.');
  }
  if (!isValidIsoTimestamp(notice.lastVerifiedAt)) {
    errors.push('Notice lastVerifiedAt must be a valid ISO date or timestamp with timezone.');
  }

  const linkedSource = sourceMap && notice.sourceId ? sourceMap.get(notice.sourceId) : null;
  if (notice.sourceId && sourceMap && !linkedSource) {
    errors.push(`Linked source "${notice.sourceId}" does not exist.`);
  }
  const resolvedUrl = notice.sourceUrl || linkedSource?.officialUrl || '';
  if (!isCleanOfficialSourceUrl(resolvedUrl)) {
    errors.push('Outage notice requires a clean HTTPS official source URL.');
  }

  const speculation = detectSpeculativeOrOperationalClaim(
    `${notice.title || ''} ${notice.summary || ''} ${notice.uncertaintyNote || ''}`
  );
  if (speculation.flagged) {
    errors.push(`Disallowed phrasing detected (${speculation.matches.join(', ')}). Never imply a network is operational or provide speculative restoration timelines.`);
  }

  const sensitive = detectSensitiveData({
    title: notice.title,
    summary: notice.summary,
    uncertaintyNote: notice.uncertaintyNote,
    groupId: notice.groupId,
  });
  if (sensitive.hasViolation) {
    errors.push(...sensitive.findings);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a maintainer channel status change request.
 */
export function validateMaintainerStatusUpdate(update, { sourceMap = null } = {}) {
  const errors = [];
  if (!update || typeof update !== 'object') {
    return { valid: false, errors: ['Update payload is required.'] };
  }
  if (!nonEmpty(update.channelId)) errors.push('Target channelId is required.');
  if (!VERIFICATION_STATUS_IDS.has(update.nextStatus)) {
    errors.push('nextStatus must be verified, unverified, or unavailable.');
  }
  if (!nonEmpty(update.reason) || update.reason.trim().length < 6) {
    errors.push('Provide a clear maintainer reason (at least 6 characters).');
  }
  if (update.nextStatus === 'verified') {
    if (!isCleanOfficialSourceUrl(update.sourceUrl)) {
      errors.push('Marking a channel verified requires a clean HTTPS official source URL.');
    }
    if (!isValidIsoDate(update.lastVerifiedDate)) {
      errors.push('Marking a channel verified requires a valid YYYY-MM-DD lastVerifiedDate.');
    }
    const linkedSource = sourceMap && update.sourceId ? sourceMap.get(update.sourceId) : null;
    if (linkedSource && linkedSource.availabilityStatus === 'unavailable') {
      errors.push('Cannot mark a channel verified while its linked source is unavailable.');
    }
  }
  const speculation = detectSpeculativeOrOperationalClaim(update.reason || '');
  if (speculation.flagged) {
    errors.push(`Reason contains disallowed phrasing (${speculation.matches.join(', ')}).`);
  }
  const sensitive = detectSensitiveData({ reason: update.reason });
  if (sensitive.hasViolation) {
    errors.push(...sensitive.findings);
  }
  return { valid: errors.length === 0, errors };
}
