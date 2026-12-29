/**
 * @file schemas.js
 * @description Normalized v1.0.0 schema, statutory enums, calendar date validation,
 * official domain verification, and v0.9.0 -> v1.0.0 forward migration for the
 * District Blood Bank Licence, Component Availability and Voluntary Donation Directory (#6442).
 *
 * All time-sensitive claims and official links remain traceable to official government sources.
 * Civic Help Setu does NOT verify legal licence validity live, confirm live component stock,
 * assess donor medical eligibility, or submit external applications/reports.
 */

import { scrubSensitiveText } from './privacy.js';

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  healthyMaxDays: 60,
  reviewDueMaxDays: 90,
});

export const OUT_OF_SCOPE_NOTICE =
  'Civic Help Setu does NOT connect to live blood-component stock, verify Form 28-C licence validity in real time, determine donor medical eligibility, or submit applications/complaints to government authorities. Always confirm stock, licence status, operating hours, and medical suitability directly with the licensed blood centre or official government portal.';

export const SAMPLE_DATA_NOTICE =
  'Sample reference records use clearly labelled synthetic blood centre names, synthetic Form 28-C style reference numbers, and zero personal information. Linked .gov.in and .nic.in portal URLs point to real official government portals.';

export const OFFICIAL_GOV_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  'gov.in',
  'nic.in',
]);

export const CENTRE_TYPES = Object.freeze([
  { id: 'government_medical_college', label: 'Government Medical College Blood Centre' },
  { id: 'district_hospital', label: 'District Hospital Blood Centre' },
  { id: 'blood_storage_unit', label: 'Blood Storage Unit (BSU)' },
  { id: 'charitable_red_cross', label: 'Charitable / Red Cross Model Blood Centre' },
]);

export const COMPONENT_SERVICES = Object.freeze([
  {
    id: 'whole_blood',
    label: 'Whole Blood',
    shortLabel: 'WB',
    description: 'Standard whole human blood collection and storage capability.',
  },
  {
    id: 'prbc',
    label: 'Packed Red Blood Cells',
    shortLabel: 'PRBC',
    description: 'Separated red cell concentrate (confirm live stock on e-RaktKosh).',
  },
  {
    id: 'ffp',
    label: 'Fresh Frozen Plasma',
    shortLabel: 'FFP',
    description: 'Frozen plasma component separated under licensed cold-chain rules.',
  },
  {
    id: 'rdp',
    label: 'Random Donor Platelets',
    shortLabel: 'RDP',
    description: 'Platelet concentrate prepared from whole blood donation.',
  },
  {
    id: 'sdp_apheresis',
    label: 'Single Donor Platelets (Apheresis)',
    shortLabel: 'SDP',
    description: 'Licensed apheresis collection (requires separate Schedule F Part XII-B approval).',
  },
  {
    id: 'cryoprecipitate',
    label: 'Cryoprecipitate',
    shortLabel: 'Cryo',
    description: 'Clotting-factor plasma fraction where specifically licensed.',
  },
  {
    id: 'nat_testing',
    label: 'NAT Screening (Add-on)',
    shortLabel: 'NAT',
    description: 'Nucleic acid testing add-on beyond the mandatory five TTI screenings.',
  },
]);

export const LICENCE_STATUS_LABELS = Object.freeze({
  active_reported: 'Active (per linked disclosure)',
  renewal_pending_reported: 'Renewal pending (confirm with SLA)',
  storage_unit_affiliated: 'BSU affiliated with parent centre',
  conflicting_disclosures: 'Conflicting official disclosures',
  unverified: 'Unverified / source unavailable',
});

export const SOURCE_HEALTH_META = Object.freeze({
  missing_provenance: {
    id: 'missing_provenance',
    label: 'Missing Provenance',
    prefix: 'Missing',
    priority: 1,
    tone: 'critical',
    description: 'Required official URL, last-verified date, or authority link is missing or invalid.',
  },
  conflicting: {
    id: 'conflicting',
    label: 'Conflicting Notices',
    prefix: 'Conflict',
    priority: 2,
    tone: 'critical',
    description: 'Two official disclosures disagree; both are displayed side-by-side without guessing.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Source Unavailable',
    prefix: 'Unavailable',
    priority: 3,
    tone: 'warning',
    description: 'The upstream official listing was marked unavailable or unreachable at last check.',
  },
  stale: {
    id: 'stale',
    label: 'Stale (>90 days)',
    prefix: 'Stale',
    priority: 4,
    tone: 'warning',
    description: 'Last verified more than 90 days ago; re-check directly on the official portal.',
  },
  review_due_soon: {
    id: 'review_due_soon',
    label: 'Review Due (61-90 days)',
    prefix: 'Due soon',
    priority: 5,
    tone: 'caution',
    description: 'Verified 61 to 90 days ago (or future date clock skew detected); due for re-verification.',
  },
  healthy: {
    id: 'healthy',
    label: 'Recently Verified (<=60 days)',
    prefix: 'Fresh',
    priority: 6,
    tone: 'ok',
    description: 'Last verified within 60 days against an official HTTPS government source.',
  },
});

export const REPORT_CATEGORIES = Object.freeze([
  { id: 'incorrect_contact_hours', label: 'Incorrect contact channel or operating hours' },
  { id: 'component_service_mismatch', label: 'Component service listed incorrectly' },
  { id: 'licence_expiry_or_mismatch', label: 'Licence reference, renewal or validity mismatch' },
  { id: 'centre_closed_or_duplicate', label: 'Centre closed, relocated or duplicate listing' },
  { id: 'broken_or_stale_official_link', label: 'Broken or stale official portal / availability link' },
  { id: 'voluntary_donation_info', label: 'Incorrect voluntary donation or camp referral note' },
]);

export const AUTHORITY_KINDS = Object.freeze({
  sla: 'State Licensing Authority (SLA)',
  claa: 'Central Licence Approving Authority (CLAA / CDSCO)',
  sbtc: 'State Blood Transfusion Council / Health Dept',
  national_policy: 'National Blood Transfusion / MoHFW Portal',
});

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();
}

export function isValidCalendarDate(dateString) {
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return false;
  }
  const [year, month, day] = dateString.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function daysBetweenDates(earlierDate, laterDate) {
  if (!isValidCalendarDate(earlierDate) || !isValidCalendarDate(laterDate)) {
    return null;
  }
  const [y1, m1, d1] = earlierDate.split('-').map(Number);
  const [y2, m2, d2] = laterDate.split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((ms2 - ms1) / 86400000);
}

export function isValidHttpsUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) return false;
  try {
    const parsed = new URL(urlString.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isOfficialGovernmentUrl(urlString) {
  if (!isValidHttpsUrl(urlString)) return false;
  try {
    const host = new URL(urlString.trim()).hostname.toLowerCase();
    return host === 'gov.in' || host === 'nic.in' || host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function getSafeExternalUrl(urlString) {
  return isValidHttpsUrl(urlString) ? urlString.trim() : null;
}

export function isValidLicenceReferenceFormat(rawRef) {
  const raw = String(rawRef ?? '').trim();
  if (!raw) {
    return {
      valid: false,
      containsSensitiveData: false,
      reason: 'Enter a licence reference number to check its format.',
    };
  }
  const scrubbed = scrubSensitiveText(raw);
  if (scrubbed.hasSensitiveData) {
    const labels = scrubbed.detections.map((d) => d.label).join(', ');
    return {
      valid: false,
      containsSensitiveData: true,
      sanitized: scrubbed.sanitized,
      reason: `Input looks like personal or sensitive data (${labels}), not a public Form 28-C licence code. Remove it and enter only a public licence reference.`,
    };
  }
  const cleaned = raw.toUpperCase();
  if (cleaned.length < 6 || cleaned.length > 48) {
    return {
      valid: false,
      containsSensitiveData: false,
      reason: 'Licence references are typically 6 to 48 characters long.',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9/\-_.\s]*[A-Z0-9]$/.test(cleaned)) {
    return {
      valid: false,
      containsSensitiveData: false,
      reason: 'Use only letters, numbers, slashes (/), hyphens (-), dots (.), underscores (_), or spaces.',
    };
  }
  const hasSyntheticMarker = cleaned.includes('DEMO') || cleaned.includes('SYNTH');
  return {
    valid: true,
    containsSensitiveData: false,
    normalized: cleaned,
    isSyntheticSample: hasSyntheticMarker,
    reason: hasSyntheticMarker
      ? 'Format accepted as a synthetic demo reference. Do NOT use demo codes for official verification.'
      : 'Format looks structurally valid for local comparison. Verify live authenticity on CDSCO or your State Licensing Authority portal.',
  };
}

export function validateProvenance(provenance, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (!provenance || typeof provenance !== 'object') {
    return { valid: false, errors: ['Missing provenance object.'] };
  }
  if (!String(provenance.sourceName || '').trim()) {
    errors.push('sourceName is required.');
  }
  if (!isOfficialGovernmentUrl(provenance.sourceUrl)) {
    errors.push('sourceUrl must be a valid HTTPS .gov.in or .nic.in URL.');
  }
  if (!String(provenance.jurisdiction || '').trim()) {
    errors.push('jurisdiction is required.');
  }
  if (!isValidCalendarDate(provenance.publishedAt)) {
    errors.push('publishedAt must be a valid YYYY-MM-DD calendar date.');
  }
  if (!isValidCalendarDate(provenance.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    isValidCalendarDate(provenance.publishedAt) &&
    isValidCalendarDate(provenance.lastVerifiedDate) &&
    daysBetweenDates(provenance.publishedAt, provenance.lastVerifiedDate) < 0
  ) {
    errors.push('lastVerifiedDate cannot precede publishedAt.');
  }
  if (
    isValidCalendarDate(provenance.lastVerifiedDate) &&
    isValidCalendarDate(referenceDate) &&
    daysBetweenDates(provenance.lastVerifiedDate, referenceDate) < 0
  ) {
    errors.push('lastVerifiedDate is in the future relative to the reference date.');
  }
  return { valid: errors.length === 0, errors };
}

export function migrateLegacyCentreRecord(legacy) {
  if (!legacy || typeof legacy !== 'object') return null;
  if (legacy.schemaVersion === SCHEMA_VERSION) return legacy;
  const rawDate = legacy.verifiedDate || legacy.lastVerifiedDate || '';
  return {
    id: String(legacy.id || '').trim(),
    isSyntheticSample: true,
    name: String(legacy.name || '').trim(),
    centreType: legacy.centreType || 'district_hospital',
    stateCode: String(legacy.stateCode || '').trim().toUpperCase(),
    stateName: String(legacy.stateName || '').trim(),
    district: String(legacy.district || '').trim(),
    department: String(legacy.department || '').trim(),
    authorityId: String(legacy.authorityId || '').trim(),
    addressArea: String(legacy.addressArea || '').trim(),
    operatingHours: String(legacy.operatingHours || 'Confirm directly with official listing').trim(),
    is24x7: Boolean(legacy.is24x7),
    voluntaryDonationAccepted: Boolean(legacy.voluntaryDonationAccepted),
    campOutreachInfo: String(legacy.campOutreachInfo || '').trim(),
    contactGuidance: String(
      legacy.contactGuidance || 'Verify official telephone and email directly on e-RaktKosh.',
    ).trim(),
    officialAvailabilityUrl: isOfficialGovernmentUrl(legacy.availabilityUrl || legacy.officialAvailabilityUrl)
      ? String(legacy.availabilityUrl || legacy.officialAvailabilityUrl).trim()
      : '',
    licence: {
      formType: legacy.licence?.formType || 'Form 28-C',
      referenceNumber: String(legacy.licence?.referenceNumber || legacy.licenceRef || '').trim(),
      statusReported: legacy.licence?.statusReported || 'unverified',
      validFrom: isValidCalendarDate(legacy.licence?.validFrom) ? legacy.licence.validFrom : '',
      validUntil: isValidCalendarDate(legacy.licence?.validUntil) ? legacy.licence.validUntil : '',
      issuingAuthorities: Array.isArray(legacy.licence?.issuingAuthorities)
        ? legacy.licence.issuingAuthorities
        : [],
      verificationNote:
        legacy.licence?.verificationNote ||
        'Migrated from legacy v0.9.0 record; missing dates were not invented.',
    },
    componentsLicensed: Array.isArray(legacy.componentsLicensed)
      ? legacy.componentsLicensed
      : Array.isArray(legacy.components)
        ? legacy.components
        : [],
    liveStockConnected: false,
    conflictingDisclosures: Array.isArray(legacy.conflictingDisclosures)
      ? legacy.conflictingDisclosures
      : [],
    provenance: {
      sourceName: String(legacy.sourceName || legacy.provenance?.sourceName || '').trim(),
      sourceUrl: isOfficialGovernmentUrl(legacy.sourceUrl || legacy.provenance?.sourceUrl)
        ? String(legacy.sourceUrl || legacy.provenance?.sourceUrl).trim()
        : '',
      jurisdiction: String(legacy.jurisdiction || legacy.provenance?.jurisdiction || '').trim(),
      referenceNumber: String(legacy.provenance?.referenceNumber || legacy.licenceRef || '').trim(),
      publishedAt: isValidCalendarDate(legacy.provenance?.publishedAt) ? legacy.provenance.publishedAt : '',
      retrievedAt: isValidCalendarDate(legacy.provenance?.retrievedAt) ? legacy.provenance.retrievedAt : '',
      lastVerifiedDate: isValidCalendarDate(rawDate) ? rawDate : '',
      retrievalStatus: legacy.provenance?.retrievalStatus || 'missing_provenance',
      documentVersion: String(legacy.provenance?.documentVersion || '0.9.0-migrated'),
    },
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: String(legacy.schemaVersion || '0.9.0'),
  };
}

export function validateDirectoryDataset(dataset) {
  const errors = [];
  if (!dataset || typeof dataset !== 'object') {
    return { valid: false, errors: ['Dataset must be an object.'] };
  }
  if (!Array.isArray(dataset.authorities) || dataset.authorities.length === 0) {
    errors.push('Dataset must include at least one official authority.');
  }
  if (!Array.isArray(dataset.centres)) {
    errors.push('Dataset must include a centres array.');
  }
  const authorityIds = new Set((dataset.authorities || []).map((a) => a.id));
  const seenCentreIds = new Set();
  for (const centre of dataset.centres || []) {
    if (!centre.id || seenCentreIds.has(centre.id)) {
      errors.push(`Duplicate or missing centre id: ${centre.id || '(empty)'}`);
    }
    seenCentreIds.add(centre.id);
    if (!authorityIds.has(centre.authorityId)) {
      errors.push(`Centre ${centre.id} references unknown authorityId ${centre.authorityId}.`);
    }
    if (centre.liveStockConnected !== false) {
      errors.push(`Centre ${centre.id} must not claim liveStockConnected without an official integration.`);
    }
  }
  return { valid: errors.length === 0, errors };
}
