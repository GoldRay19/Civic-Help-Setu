/**
 * @file schema.js
 * @description Domain constants, allowlisted official hosts, status taxonomy, and validation helpers
 * for Issue #8098: Lightning and severe storm public safety advisory directory.
 */

export const CATALOG_VERSION = '2026.12.30-1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_REVIEW_DAYS = 30;
export const MS_PER_DAY = 86400000;

export const NON_FORECAST_NOTICE =
  'Directory of official guidance, source links, and preparedness contacts — not a live weather forecast, radar feed, or emergency dispatch service. Never assume a warning is active unless its issuing source and valid timestamps are verified directly on the official portal.';

export const EMERGENCY_CALLOUT =
  'For immediate life-safety emergencies in India, call 112 (Emergency Response Support System) or check live geo-targeted warnings on SACHET (sachet.ndma.gov.in) and IMD (mausam.imd.gov.in).';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'apsdma.ap.gov.in',
  'asdma.assam.gov.in',
  'bsdma.bihar.gov.in',
  'ddma.delhi.gov.in',
  'dmrelief.rajasthan.gov.in',
  'fire.telangana.gov.in',
  'hpsdma.nic.in',
  'ksndmc.org',
  'mausam.imd.gov.in',
  'meghalaya.gov.in',
  'msdma.maharashtra.gov.in',
  'ndma.gov.in',
  'ndmindia.mha.gov.in',
  'rahat.up.nic.in',
  'revenue.punjab.gov.in',
  'sachet.ndma.gov.in',
  'sdma.cg.gov.in',
  'sdma.kerala.gov.in',
  'tnsmart.tn.gov.in',
  'usdma.uk.gov.in',
  'wbdmd.gov.in',
  'www.gsdma.org',
  'www.india.gov.in',
  'www.jharkhand.gov.in',
  'www.osdma.org',
  'www.tropmet.res.in',
]);

export const HAZARD_TYPES = Object.freeze([
  { id: 'lightning', label: 'Lightning' },
  { id: 'thunderstorm', label: 'Thunderstorm / Squall' },
  { id: 'hail', label: 'Hailstorm' },
  { id: 'severe_weather', label: 'Severe weather / Multi-hazard' },
]);

export const HAZARD_IDS = Object.freeze(HAZARD_TYPES.map((item) => item.id));

export const ADVISORY_CLASSES = Object.freeze([
  'time_bounded_alert',
  'standing_guidance',
  'live_portal_link',
  'historical_notice',
  'unavailable_source',
]);

export const RECORD_STATUSES = Object.freeze([
  'issued',
  'revised',
  'superseded',
  'cancelled',
  'conflicting',
  'unavailable',
]);

export const STATUS_META = Object.freeze({
  current: {
    label: 'Current (source & timestamps valid)',
    prefix: '[ACTIVE]',
    tone: 'current',
    announcement: 'Active official advisory with verified source and non-expired validity window.',
  },
  expired: {
    label: 'Expired — do not treat as active',
    prefix: '[EXPIRED]',
    tone: 'expired',
    announcement: 'This advisory has passed its expiry time or effective window.',
  },
  stale: {
    label: 'Stale review — re-verify on official portal',
    prefix: '[STALE]',
    tone: 'stale',
    announcement: 'Directory verification metadata is older than the review window or dated in the future.',
  },
  superseded: {
    label: 'Superseded by a newer revision',
    prefix: '[SUPERSEDED]',
    tone: 'superseded',
    announcement: 'Replaced by a later official revision shown in the revision history.',
  },
  cancelled: {
    label: 'Cancelled by issuing authority',
    prefix: '[CANCELLED]',
    tone: 'cancelled',
    announcement: 'Withdrawn or cancelled by the issuing office.',
  },
  conflicting: {
    label: 'Conflicting information — verify directly',
    prefix: '[CONFLICTING]',
    tone: 'conflicting',
    announcement: 'Official notices or scope details conflict. Confirm directly with the authority.',
  },
  unverified_timestamp: {
    label: 'Timestamp missing — cannot confirm if current',
    prefix: '[UNVERIFIED TIME]',
    tone: 'stale',
    announcement: 'Issue or expiry timestamp is missing or invalid, so currency cannot be confirmed.',
  },
  unavailable_source: {
    label: 'Official source unavailable',
    prefix: '[UNAVAILABLE]',
    tone: 'unavailable',
    announcement: 'A verified HTTPS official source link is currently unavailable for this entry.',
  },
  standing_guidance: {
    label: 'Standing guidance (not a live alert)',
    prefix: '[GUIDANCE]',
    tone: 'neutral',
    announcement: 'Preparedness reference guidance only; check live portals for current warnings.',
  },
  live_portal_link: {
    label: 'Live official portal (check externally)',
    prefix: '[LIVE PORTAL]',
    tone: 'neutral',
    announcement: 'Directory entry links to a live official portal where real-time alerts are published.',
  },
});

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'expired_advisory', label: 'Advisory is expired or superseded' },
  { id: 'broken_source', label: 'Official link is broken or moved' },
  { id: 'missing_district', label: 'Missing district contact or portal coverage' },
  { id: 'facility_change', label: 'Public facility information changed' },
  { id: 'accessibility_issue', label: 'Plain-language or accessibility issue' },
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().startsWith(value);
}

export function isValidIsoUtcTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === `${datePart}T${value.slice(11, 19)}.000Z`;
}
