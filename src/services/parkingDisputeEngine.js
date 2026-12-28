/**
 * Pure domain engine for Municipal Parking Fee Dispute and Digital Receipt Verification (#4318).
 *
 * Node ESM compatible (explicit `.js` extensions on all relative imports) so both the React UI
 * and Vercel serverless API handlers share identical validation, freshness, mapping, and privacy rules.
 */

import {
  APPEAL_TARGETS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_REASONS,
  CORRECTION_RESOLUTION_ACTIONS,
  CORRECTION_SUBMISSION_KINDS,
  DISPUTE_ISSUE_TYPES,
  EVIDENCE_CHECKLIST_ITEMS,
  EVIDENCE_POLICY,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  ORIGIN_LABELS,
  PARKING_SCHEMA_VERSION,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RANKING_FIELD_WEIGHTS,
  RECEIPT_REQUIRED_FIELDS,
  RECORD_CATEGORIES,
  REVIEW_ACTIONS,
  RULE_TIERS,
  RULE_TIER_LABELS,
  TARIFF_DATA_STATUSES,
  VERIFICATION_STATUSES,
} from '../constants/parkingDispute.js';
import { PARKING_CATALOG_VERSION, PARKING_TARIFF_CATALOG } from '../data/parkingTariffCatalog.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

const RECORD_ID_RE = /^PRK-[A-Z0-9]{2,8}-[A-Z0-9]{2,8}-\d{3,}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const AADHAAR_RE = /\b\d{4}\s?\d{4}\s?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
const DOOR_RE = /\b(?:flat\s*(?:no\.?|#)?\s*[a-z0-9-]+|door\s*(?:no\.?|#)?\s*[a-z0-9/-]+|house\s*(?:no\.?|#)?\s*[a-z0-9/-]+)\b/i;
const CREDENTIAL_RE = /\b(?:password|passcode|cvv|upi\s*pin|atm\s*pin|otp|bank\s*account|ifsc|account\s*no\.?)\s*[:=#-]?\s*\S+/i;
const CARD_RE = /\b(?:\d{4}[\s-]?){3}\d{4}\b/;
const VEHICLE_PLATE_RE = /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/i;

/**
 * Strictly validates an ISO calendar date string (YYYY-MM-DD), rejecting impossible dates
 * like 2026-02-30 that JS Date would silently roll over.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    !Number.isNaN(dt.getTime()) &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Strict HTTPS-only validator for authoritative source and grievance URLs. */
export function isValidHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  try {
    return new URL(normalized).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Scans user-supplied text for sensitive credentials and personal identifiers.
 * Returns blocking `errors` (credentials/IDs/contacts) and non-blocking `warnings` (e.g. vehicle plate).
 */
export function scanForSensitiveInput(text) {
  const raw = typeof text === 'string' ? text : '';
  const errors = [];
  const warnings = [];

  if (CREDENTIAL_RE.test(raw)) {
    errors.push('Remove passwords, OTPs, CVVs, PINs, or bank account numbers before continuing.');
  }
  if (CARD_RE.test(raw)) {
    errors.push('Remove card-like 16-digit numbers before continuing.');
  }
  if (AADHAAR_RE.test(raw)) {
    errors.push('Remove Aadhaar-like 12-digit numbers before continuing.');
  }
  if (PAN_RE.test(raw)) {
    errors.push('Remove PAN-like tax identifiers before continuing.');
  }
  if (PHONE_RE.test(raw)) {
    errors.push('Remove personal phone numbers from shared or public text.');
  }
  if (EMAIL_RE.test(raw)) {
    errors.push('Remove email addresses from shared or public text.');
  }
  if (DOOR_RE.test(raw)) {
    errors.push('Remove exact flat, door, or house numbers; use a ward or landmark instead.');
  }
  if (VEHICLE_PLATE_RE.test(raw)) {
    warnings.push('Possible vehicle registration number detected. Mask it before sharing publicly or outside an official filing portal.');
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Validates a versioned parking source record against required fields, dates, URLs,
 * enumerations, and jurisdiction references.
 */
export function validateParkingRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be a non-null object.'] };
  }

  if (typeof record.id !== 'string' || !RECORD_ID_RE.test(record.id.trim())) {
    errors.push('id: Must match stable identifier pattern PRK-<AREA>-<BODY>-<NNN>.');
  }
  if (typeof record.schemaVersion !== 'string' || !SEMVER_RE.test(record.schemaVersion)) {
    errors.push('schemaVersion: Must be a semantic version string (e.g. 1.0.0).');
  }
  if (!Number.isInteger(record.recordVersion) || record.recordVersion < 1) {
    errors.push('recordVersion: Must be a positive integer.');
  }
  if (typeof record.title !== 'string' || !record.title.trim()) {
    errors.push('title: Record title is required.');
  }
  if (!AUTHORITY_LEVELS.includes(record.authorityLevel)) {
    errors.push(`authorityLevel: Must be one of [${AUTHORITY_LEVELS.join(', ')}].`);
  }
  if (typeof record.issuingAuthority !== 'string' || !record.issuingAuthority.trim()) {
    errors.push('issuingAuthority: Issuing authority name is required.');
  }
  if (!RECORD_CATEGORIES.includes(record.category)) {
    errors.push(`category: Must be one of [${RECORD_CATEGORIES.join(', ')}].`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`verificationStatus: Must be one of [${VERIFICATION_STATUSES.join(', ')}].`);
  }
  if (!TARIFF_DATA_STATUSES.includes(record.tariffDataStatus)) {
    errors.push(`tariffDataStatus: Must be one of [${TARIFF_DATA_STATUSES.join(', ')}].`);
  }
  if (!FRESHNESS_TIERS.includes(record.freshnessTier)) {
    errors.push(`freshnessTier: Must be one of [${FRESHNESS_TIERS.join(', ')}].`);
  }
  if (
    record.freshnessIntervalDays !== undefined &&
    (!Number.isInteger(record.freshnessIntervalDays) || record.freshnessIntervalDays < 1 || record.freshnessIntervalDays > 365)
  ) {
    errors.push('freshnessIntervalDays: Must be an integer between 1 and 365.');
  }

  // Jurisdiction reference checks
  const j = record.jurisdiction;
  if (!j || typeof j !== 'object') {
    errors.push('jurisdiction: Jurisdiction object is required.');
  } else {
    if (!['national', 'state', 'district', 'municipality'].includes(j.scope)) {
      errors.push('jurisdiction.scope: Must be national, state, district, or municipality.');
    }
    if (typeof j.state !== 'string' || !j.state.trim()) {
      errors.push('jurisdiction.state: State / UT (or All India) is required.');
    }
    if (j.scope === 'municipality' && (typeof j.municipality !== 'string' || !j.municipality.trim())) {
      errors.push('jurisdiction.municipality: Required when scope is municipality.');
    }
  }

  // Source metadata checks
  const src = record.source;
  if (!src || typeof src !== 'object') {
    errors.push('source: Provenance source object is required.');
  } else {
    if (typeof src.title !== 'string' || !src.title.trim()) {
      errors.push('source.title: Source title is required.');
    }
    if (typeof src.issuingAuthority !== 'string' || !src.issuingAuthority.trim()) {
      errors.push('source.issuingAuthority: Source issuing authority is required.');
    }
    if (typeof src.jurisdiction !== 'string' || !src.jurisdiction.trim()) {
      errors.push('source.jurisdiction: Source jurisdiction text is required.');
    }
    if (!isValidHttpsUrl(src.url)) {
      errors.push('source.url: Must be a valid https:// URL with no embedded credentials.');
    }
    if (src.publicationDate !== null && src.publicationDate !== undefined && src.publicationDate !== '') {
      if (!isValidIsoDate(src.publicationDate)) {
        errors.push('source.publicationDate: Must be null or a valid ISO date (YYYY-MM-DD).');
      }
    }
    if (src.effectiveDate !== null && src.effectiveDate !== undefined && src.effectiveDate !== '') {
      if (!isValidIsoDate(src.effectiveDate)) {
        errors.push('source.effectiveDate: Must be null or a valid ISO date (YYYY-MM-DD).');
      }
    }
    if (!isValidIsoDate(src.lastVerifiedDate)) {
      errors.push('source.lastVerifiedDate: Must be a valid ISO date (YYYY-MM-DD).');
    }
    if (
      src.publicationDate &&
      isValidIsoDate(src.publicationDate) &&
      isValidIsoDate(src.lastVerifiedDate) &&
      src.publicationDate > src.lastVerifiedDate
    ) {
      errors.push('source.publicationDate: Cannot be later than lastVerifiedDate.');
    }
  }

  // Optional provenance version & amendment history checks
  if (record.sourceVersions !== undefined) {
    if (!Array.isArray(record.sourceVersions)) {
      errors.push('sourceVersions: Must be an array when provided.');
    } else {
      record.sourceVersions.forEach((ver, idx) => {
        if (!ver || !Number.isInteger(ver.version) || ver.version < 1) {
          errors.push(`sourceVersions[${idx}].version: Must be a positive integer.`);
        }
        if (ver?.effectiveDate && !isValidIsoDate(ver.effectiveDate)) {
          errors.push(`sourceVersions[${idx}].effectiveDate: Must be null or a valid ISO date.`);
        }
        if (ver?.publicationDate && !isValidIsoDate(ver.publicationDate)) {
          errors.push(`sourceVersions[${idx}].publicationDate: Must be null or a valid ISO date.`);
        }
        if (ver?.sourceUrl && !isValidHttpsUrl(ver.sourceUrl)) {
          errors.push(`sourceVersions[${idx}].sourceUrl: Must be a valid https:// URL.`);
        }
      });
    }
  }
  if (record.amendmentHistory !== undefined && !Array.isArray(record.amendmentHistory)) {
    errors.push('amendmentHistory: Must be an array when provided.');
  }
  if (record.supersededBy !== undefined && record.supersededBy !== null && typeof record.supersededBy !== 'string') {
    errors.push('supersededBy: Must be null or a record identifier string.');
  }

  // Tariff entry checks
  if (Array.isArray(record.tariffs)) {
    record.tariffs.forEach((t, idx) => {
      if (t.hourlyRateInr !== undefined && t.hourlyRateInr !== null && (!Number.isFinite(t.hourlyRateInr) || t.hourlyRateInr < 0)) {
        errors.push(`tariffs[${idx}].hourlyRateInr: Must be a non-negative finite number.`);
      }
      if (t.dailyCapInr !== undefined && t.dailyCapInr !== null && (!Number.isFinite(t.dailyCapInr) || t.dailyCapInr < 0)) {
        errors.push(`tariffs[${idx}].dailyCapInr: Must be a non-negative finite number.`);
      }
    });
  }

  // Grievance destination URL checks
  if (Array.isArray(record.grievanceDestinations)) {
    record.grievanceDestinations.forEach((dest, idx) => {
      if (!dest || typeof dest.label !== 'string' || !dest.label.trim()) {
        errors.push(`grievanceDestinations[${idx}].label: Label is required.`);
      }
      if (!isValidHttpsUrl(dest?.url)) {
        errors.push(`grievanceDestinations[${idx}].url: Must be a valid https:// URL.`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Evaluates source freshness against configurable tier intervals (or record override).
 * Stale records cannot appear as a current verified fact.
 */
export function evaluateSourceFreshness(record, { referenceDate = new Date(), customIntervals = null } = {}) {
  const refTime = referenceDate instanceof Date ? referenceDate.getTime() : Date.parse(String(referenceDate));
  const lastVerified = record?.source?.lastVerifiedDate;
  const tier = record?.freshnessTier || 'municipal_circular';
  const configuredMax =
    (customIntervals && Number.isInteger(customIntervals[tier]) && customIntervals[tier] > 0
      ? customIntervals[tier]
      : null) ||
    (Number.isInteger(record?.freshnessIntervalDays) && record.freshnessIntervalDays > 0
      ? record.freshnessIntervalDays
      : null) ||
    FRESHNESS_MAX_AGE_DAYS[tier] ||
    90;

  if (!isValidIsoDate(lastVerified) || Number.isNaN(refTime)) {
    return {
      status: 'unknown',
      isStale: true,
      ageDays: null,
      maxAgeDays: configuredMax,
      canPresentAsCurrentVerified: false,
      label: 'Verification date missing or invalid',
    };
  }

  const verifiedTime = Date.parse(`${lastVerified}T00:00:00Z`);
  const ageDays = Math.floor((refTime - verifiedTime) / DAY_MS);

  if (ageDays < 0) {
    return {
      status: 'future_date',
      isStale: true,
      ageDays,
      maxAgeDays: configuredMax,
      canPresentAsCurrentVerified: false,
      label: 'Verification date is in the future — needs maintainer review',
    };
  }

  const isStale = ageDays > configuredMax;
  const isVerifiedStatus = record?.verificationStatus === 'verified';
  const canPresentAsCurrentVerified = !isStale && isVerifiedStatus;

  return {
    status: isStale ? 'stale' : 'fresh',
    isStale,
    ageDays,
    maxAgeDays: configuredMax,
    canPresentAsCurrentVerified,
    label: isStale
      ? `Stale (${ageDays} days old; limit ${configuredMax} days)`
      : `Within review window (${ageDays} of ${configuredMax} days)`,
  };
}

/**
 * Detects duplicate stable record IDs and computes a deterministic import report
 * without silently overwriting or creating duplicate entries.
 */
export function detectDuplicateRecords(records = []) {
  const seen = new Map();
  const duplicates = [];

  records.forEach((rec, index) => {
    const id = typeof rec?.id === 'string' ? rec.id.trim() : '';
    if (!id) return;
    if (seen.has(id)) {
      duplicates.push({ id, firstIndex: seen.get(id), duplicateIndex: index });
    } else {
      seen.set(id, index);
    }
  });

  return duplicates;
}

/**
 * Safely imports and deduplicates a batch of parking tariff/source records.
 * Rejects invalid records and prevents duplicate IDs from entering the catalog.
 */
export function importTariffBatch(incomingRecords = [], existingRecords = []) {
  const accepted = [];
  const rejected = [];
  const duplicates = [];
  const existingIds = new Set(existingRecords.map((r) => r?.id).filter(Boolean));
  const batchIds = new Set();

  incomingRecords.forEach((record, index) => {
    const check = validateParkingRecord(record);
    if (!check.valid) {
      rejected.push({ index, id: record?.id || null, errors: check.errors });
      return;
    }
    if (existingIds.has(record.id) || batchIds.has(record.id)) {
      duplicates.push({ index, id: record.id, reason: 'Duplicate stable record identifier.' });
      return;
    }
    batchIds.add(record.id);
    accepted.push(record);
  });

  return {
    accepted,
    rejected,
    duplicates,
    summary: {
      total: incomingRecords.length,
      acceptedCount: accepted.length,
      rejectedCount: rejected.length,
      duplicateCount: duplicates.length,
    },
  };
}

/** Returns a validated, indexed copy of the bundled public parking catalog. */
export function getParkingCatalog({ records = PARKING_TARIFF_CATALOG, reviewOverlay = null, referenceDate = new Date() } = {}) {
  const seen = new Set();
  return records
    .filter((rec) => {
      if (!rec?.id || seen.has(rec.id)) return false;
      seen.add(rec.id);
      return true;
    })
    .map((rec) => {
      const overlay = reviewOverlay && typeof reviewOverlay === 'object' ? reviewOverlay[rec.id] : null;
      const effectiveStatus = overlay?.state === 'retired'
        ? 'retired'
        : overlay?.state === 'needs_correction'
          ? 'conflicting'
          : overlay?.state === 'pending_review'
            ? 'unverified'
            : rec.verificationStatus;
      const enriched = {
        ...rec,
        verificationStatus: effectiveStatus,
        reviewState: overlay?.state || 'approved',
        reviewRevision: Number.isInteger(overlay?.revision) ? overlay.revision : 0,
        pendingReason: overlay?.reason || null,
      };
      return {
        ...enriched,
        freshness: evaluateSourceFreshness(enriched, { referenceDate }),
      };
    });
}

/**
 * Maps each parking dispute issue type and workflow step to the responsible
 * central, state, district, municipal, or institutional authority.
 */
export function mapIssueToAuthorities(issueType, { state = '', municipality = '' } = {}) {
  const stateLower = String(state || '').trim().toLowerCase();
  const muniLower = String(municipality || '').trim().toLowerCase();

  const steps = [];

  if (muniLower.includes('ndmc')) {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: 'New Delhi Municipal Council (NDMC)',
      recordId: 'PRK-DEL-NDMC-001',
      purpose: 'Confirm posted surface/MLCP tariff, monthly pass rules, and active GRAP multiplier.',
    });
  } else if (muniLower.includes('mcd') || stateLower === 'delhi') {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: 'Municipal Corporation of Delhi (MCD — 311 / 155305)',
      recordId: 'PRK-DEL-MCD-001',
      purpose: 'Verify authorized parking lot status and report overcharging or missing receipts at MCD sites.',
    });
  } else if (muniLower.includes('bmc') || muniLower.includes('mcgm')) {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
      recordId: 'PRK-MH-BMC-001',
      purpose: 'Verify BMC pay-and-park circulars and lodge ward-level parking lot complaints.',
    });
  } else if (muniLower.includes('pmc')) {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: 'Pune Municipal Corporation (PMC)',
      recordId: 'PRK-MH-PMC-001',
      purpose: 'Verify active pay-and-park tender and report local lot compliance concerns.',
    });
  } else if (muniLower.includes('ghmc') || stateLower === 'telangana') {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: 'Greater Hyderabad Municipal Corporation (GHMC / EV&DM)',
      recordId: 'PRK-TS-GHMC-001',
      purpose: 'Check commercial complex free-window rules (G.O. Ms. No. 63 reference) and municipal parking orders.',
    });
  } else if (muniLower.includes('bbmp') || stateLower === 'karnataka') {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: 'BBMP Sahaaya / Namma Bengaluru (Helpline 1533)',
      recordId: 'PRK-KA-BBMP-001',
      purpose: 'Report municipal public-space parking issues (illegal street obstruction goes to Traffic Police).',
    });
  } else {
    steps.push({
      step: 1,
      level: 'municipal',
      authority: municipality ? `${municipality} (local municipal body — verify official portal)` : 'Local Municipal Corporation / Urban Local Body (not listed in verified catalog)',
      recordId: null,
      purpose: 'Request the posted site-level parking circular and municipal complaint reference directly from the local urban body.',
    });
  }

  // Institutional / operator first notice for receipt and commercial disputes
  if (
    issueType === 'overcharge_above_posted' ||
    issueType === 'no_receipt_or_invalid_receipt' ||
    issueType === 'commercial_free_window_denied' ||
    issueType === 'vehicle_damage_or_service_deficiency'
  ) {
    steps.push({
      step: 2,
      level: 'institutional',
      authority: 'Site parking operator / mall or premises management',
      recordId: null,
      purpose: 'Ask neutrally for a corrected receipt, displayed tariff board copy, or written response before escalating.',
    });
  }

  // State regulatory or air-quality orders
  if (stateLower === 'delhi' && (issueType === 'grap_surge_confusion' || issueType === 'unposted_rate_board')) {
    steps.push({
      step: steps.length + 1,
      level: 'central',
      authority: 'Commission for Air Quality Management (CAQM — GRAP orders)',
      recordId: 'PRK-NCR-CAQM-001',
      purpose: 'Check whether a GRAP Stage II+ parking fee hike directive was active on the receipt date.',
    });
    steps.push({
      step: steps.length + 1,
      level: 'state',
      authority: 'Transport Department, GNCTD',
      recordId: 'PRK-DEL-TRN-001',
      purpose: 'Verify Delhi Maintenance and Management of Parking Places Rules, 2019 and Area Parking Plan obligations.',
    });
  }

  // Consumer pre-litigation and formal commission path for paid commercial service disputes
  if (
    issueType === 'overcharge_above_posted' ||
    issueType === 'no_receipt_or_invalid_receipt' ||
    issueType === 'commercial_free_window_denied' ||
    issueType === 'vehicle_damage_or_service_deficiency'
  ) {
    steps.push({
      step: steps.length + 1,
      level: 'central',
      authority: 'National Consumer Helpline (NCH — 1915 / consumerhelpline.gov.in)',
      recordId: 'PRK-IN-NCH-001',
      purpose: 'Pre-litigation redressal for commercial paid-parking overcharges or service deficiency.',
    });
    if (issueType === 'vehicle_damage_or_service_deficiency' || issueType === 'overcharge_above_posted') {
      steps.push({
        step: steps.length + 1,
        level: 'district',
        authority: 'Jurisdictional Consumer Commission (e-Daakhil / e-Jagriti)',
        recordId: 'PRK-IN-EDK-001',
        purpose: 'Formal consumer complaint option when pre-litigation resolution fails (confirm live portal transition).',
      });
    }
  }

  // Public authority escalation & RTI certified records
  if (issueType === 'request_tender_or_tariff_copy' || issueType === 'unauthorized_lot_or_attendant' || issueType === 'unposted_rate_board') {
    steps.push({
      step: steps.length + 1,
      level: 'central',
      authority: 'RTI Online (rtionline.gov.in — Central / listed bodies; state portal elsewhere)',
      recordId: 'PRK-IN-RTI-001',
      purpose: 'Request a certified copy of the parking tender, authorized contractor list, and approved rate schedule.',
    });
  }

  if (issueType !== 'vehicle_damage_or_service_deficiency') {
    steps.push({
      step: steps.length + 1,
      level: 'central',
      authority: 'CPGRAMS (pgportal.gov.in — participating public authorities only)',
      recordId: 'PRK-IN-CPG-001',
      purpose: 'Escalation for unresolved service-delivery grievances against participating government departments (not private lots or RTI requests).',
    });
  }

  const m = muniLower;
  const s = stateLower;
  const tierResponsibilities = [
    {
      level: 'municipal',
      levelLabel: AUTHORITY_LEVEL_LABELS.municipal,
      authority: steps[0]?.authority || 'Local Municipal Corporation / Urban Local Body',
      recordId: steps[0]?.recordId || null,
      scope: 'Lot authorization, posted municipal tariff boards, contractor permits, and local civic parking complaints.',
      status: steps[0]?.recordId ? 'listed' : 'unlisted_verify_portal',
    },
    {
      level: 'institutional',
      levelLabel: AUTHORITY_LEVEL_LABELS.institutional,
      authority: 'Site parking contractor, mall, hospital, or campus management',
      recordId: null,
      scope: 'First written request for corrected receipt, tariff board check, or commercial premises billing clarification.',
      status: 'site_level_first_notice',
    },
    {
      level: 'state',
      levelLabel: AUTHORITY_LEVEL_LABELS.state,
      authority:
        s === 'delhi'
          ? 'Transport Department, GNCTD'
          : 'State / UT Transport or Urban Development Department (verify state portal)',
      recordId: s === 'delhi' ? 'PRK-DEL-TRN-001' : null,
      scope: 'State parking rules, Area Parking Plan policy, and state-level municipal/transport oversight.',
      status: s === 'delhi' ? 'listed' : 'unverified_state_portal',
    },
    {
      level: 'district',
      levelLabel: AUTHORITY_LEVEL_LABELS.district,
      authority: 'Jurisdictional District Consumer Disputes Redressal Commission (e-Daakhil / e-Jagriti)',
      recordId: 'PRK-IN-EDK-001',
      scope: 'Formal paid-service deficiency or persistent unfair overcharge claims after pre-litigation notice.',
      status: 'portal_transition_notice',
    },
    {
      level: 'central',
      levelLabel: AUTHORITY_LEVEL_LABELS.central,
      authority:
        m.includes('ndmc') || s === 'delhi'
          ? 'CAQM (GRAP orders), NCH (1915), CPGRAMS (pgportal.gov.in), RTI Online'
          : 'NCH (1915), CPGRAMS (pgportal.gov.in), RTI Online (central & listed bodies)',
      recordId: 'PRK-IN-NCH-001',
      scope: 'National consumer helpline, central air-quality directives (NCR), central public grievance escalation, and RTI for central/listed records.',
      status: 'listed',
    },
  ];

  return {
    issueType: DISPUTE_ISSUE_TYPES.includes(issueType) ? issueType : 'overcharge_above_posted',
    steps: steps.map((step) => ({
      ...step,
      levelLabel: AUTHORITY_LEVEL_LABELS[step.level] || step.level,
    })),
    tierResponsibilities,
    boundaryNote: PRIVACY_AND_BOUNDARY_NOTICES.matchDisclaimer,
  };
}

/**
 * Returns a transparent plain-language explanation of the deterministic ranking formula
 * and tie-breaker fields used for the selected sort order.
 */
export function explainSearchRanking(sortBy = 'relevance') {
  const weightsText = RANKING_FIELD_WEIGHTS.map((entry) => `${entry.field} (${entry.weight})`).join(', ');
  if (sortBy === 'authority_asc') {
    return 'Ordered deterministically by Issuing Authority (A to Z), tie-broken by Record ID (A to Z).';
  }
  if (sortBy === 'verified_desc') {
    return 'Ordered deterministically by Last Verified Date (newest first), tie-broken by Record ID (A to Z).';
  }
  if (sortBy === 'id_asc') {
    return 'Ordered deterministically by stable Record ID (A to Z).';
  }
  return `Ordered deterministically by weighted field match [${weightsText}] (or current verified status when browsing without a query), tie-broken by Last Verified Date (newest first), then Record ID (A to Z).`;
}

/**
 * Searches and filters parking source records with predictable ordering and explicit
 * per-result explanations showing which fields matched (never implying eligibility).
 */
export function searchParkingRecords(
  records,
  {
    query = '',
    authorityLevel = 'all',
    state = 'all',
    category = 'all',
    verificationStatus = 'all',
    includeRetired = false,
    sortBy = 'relevance',
  } = {}
) {
  const normalizedQuery = sanitizePlainText(query || '', { max: 120, multiline: false }).toLowerCase();
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  const matched = [];

  for (const record of records) {
    if (!includeRetired && record.verificationStatus === 'retired') continue;
    if (authorityLevel !== 'all' && record.authorityLevel !== authorityLevel) continue;
    if (state !== 'all') {
      const recState = String(record.jurisdiction?.state || '').toLowerCase();
      if (recState !== state.toLowerCase() && !recState.includes('all india')) continue;
    }
    if (category !== 'all' && record.category !== category) continue;
    if (verificationStatus !== 'all' && record.verificationStatus !== verificationStatus) continue;

    let score = 0;
    const matchedFields = [];

    if (tokens.length > 0) {
      const fieldMap = [
        { field: 'Record ID', text: record.id, weight: 6 },
        { field: 'Title', text: record.title, weight: 4 },
        { field: 'Issuing authority', text: record.issuingAuthority, weight: 4 },
        {
          field: 'Location',
          text: `${record.jurisdiction?.state || ''} ${record.jurisdiction?.district || ''} ${record.jurisdiction?.municipality || ''}`,
          weight: 3,
        },
        { field: 'Category', text: record.category.replace(/_/g, ' '), weight: 2 },
        { field: 'Summary', text: record.summary, weight: 2 },
        { field: 'Keywords', text: (record.keywords || []).join(' '), weight: 3 },
        { field: 'Helpline', text: record.contacts?.helpline || '', weight: 3 },
        { field: 'Source title', text: record.source?.title || '', weight: 2 },
      ];

      for (const token of tokens) {
        for (const entry of fieldMap) {
          if (String(entry.text || '').toLowerCase().includes(token)) {
            score += entry.weight;
            if (!matchedFields.includes(entry.field)) matchedFields.push(entry.field);
          }
        }
      }

      if (score === 0) continue;
    } else {
      // Predictable default baseline when browsing without a search query
      score = record.freshness?.canPresentAsCurrentVerified ? 2 : 1;
    }

    matched.push({
      record,
      score,
      matchedFields,
      matchExplanation:
        tokens.length > 0
          ? `Matched in: ${matchedFields.join(', ')} (score ${score}). Match does not establish eligibility or rule violation.`
          : 'Shown because it matches your active filters (or default catalog order). Match does not establish eligibility.',
    });
  }

  matched.sort((a, b) => {
    if (sortBy === 'authority_asc') {
      const diff = a.record.issuingAuthority.localeCompare(b.record.issuingAuthority);
      return diff !== 0 ? diff : a.record.id.localeCompare(b.record.id);
    }
    if (sortBy === 'verified_desc') {
      const da = a.record.source?.lastVerifiedDate || '';
      const db = b.record.source?.lastVerifiedDate || '';
      const diff = db.localeCompare(da);
      return diff !== 0 ? diff : a.record.id.localeCompare(b.record.id);
    }
    if (sortBy === 'id_asc') {
      return a.record.id.localeCompare(b.record.id);
    }
    // Default: relevance descending, then verified date descending, then ID ascending
    if (b.score !== a.score) return b.score - a.score;
    const da = a.record.source?.lastVerifiedDate || '';
    const db = b.record.source?.lastVerifiedDate || '';
    if (db !== da) return db.localeCompare(da);
    return a.record.id.localeCompare(b.record.id);
  });

  return matched;
}

/**
 * Evaluates a parking receipt observation against a reference record OR a user-entered posted board rate.
 * Strictly separates official reference vs user observation, refuses to guess when a tariff is
 * missing/stale/conflicting/variable-by-lot, and never claims an unlawful charge occurred.
 */
export function evaluateParkingReceiptDiscrepancy(input, record = null, { referenceDate = new Date() } = {}) {
  const paidAmount = Number(input?.amountPaidInr);
  const durationHours = Number(input?.durationHours);
  const postedHourly = input?.postedHourlyRateInr !== '' && input?.postedHourlyRateInr !== null && input?.postedHourlyRateInr !== undefined
    ? Number(input.postedHourlyRateInr)
    : null;
  const vehicleType = input?.vehicleType || 'four_wheeler';
  const grapActiveConfirmed = Boolean(input?.grapActiveConfirmed);
  const commercialFirst30Min = Boolean(input?.commercialFirst30Min);
  const receiptMode = input?.receiptMode || 'digital_qr_or_app';

  const observations = [];
  const warnings = [];
  const officialReferences = [];

  if (!Number.isFinite(paidAmount) || paidAmount < 0) {
    return {
      status: 'invalid_input',
      label: 'Enter a valid non-negative amount paid',
      expectedAmountInr: null,
      differenceInr: null,
      comparisonBasis: 'none',
      isReportedObservationOnly: true,
      observations: [],
      warnings: ['Amount paid must be a valid non-negative number.'],
      officialReferences: [],
    };
  }
  if (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > 720) {
    return {
      status: 'invalid_input',
      label: 'Enter a valid parking duration in hours (0.1 to 720)',
      expectedAmountInr: null,
      differenceInr: null,
      comparisonBasis: 'none',
      isReportedObservationOnly: true,
      observations: [],
      warnings: ['Duration must be greater than 0 and at most 720 hours (30 days).'],
      officialReferences: [],
    };
  }

  if (receiptMode === 'no_receipt') {
    observations.push('User reports no receipt was issued. Request a printed or digital receipt where authorized lots require one.');
  } else if (receiptMode === 'handwritten_slip') {
    observations.push('User reports a handwritten slip. Check whether it lists lot name, date, entry time, vehicle type, and amount.');
  }

  if (commercialFirst30Min && durationHours <= 0.5 && paidAmount > 0) {
    observations.push('User reports being charged for a stay of 30 minutes or less at a commercial complex; confirm whether a local free-window order (such as Telangana G.O. Ms. No. 63 within GHMC) applies.');
  }

  const billedHours = Math.ceil(durationHours);

  // Branch 1: Check record freshness & conflict status first
  let recordTariff = null;
  if (record) {
    const freshness = evaluateSourceFreshness(record, { referenceDate });
    const health = classifyRecordHealth(record, { referenceDate });
    officialReferences.push({
      id: record.id,
      title: record.source?.title || record.title,
      url: record.source?.url || '',
      lastVerifiedDate: record.source?.lastVerifiedDate || null,
      effectiveDate: record.source?.effectiveDate || null,
      verificationStatus: record.verificationStatus,
      freshnessLabel: freshness.label,
      healthFlags: health.healthFlags,
    });

    if (record.verificationStatus === 'retired') {
      warnings.push('Selected reference record is retired and cannot be used for fee comparison.');
    } else if (health.isSuperseded) {
      warnings.push(`Selected reference record is superseded${record.supersededBy ? ` by ${record.supersededBy}` : ''} and cannot be used as a current tariff.`);
    } else if (health.isUnavailable) {
      warnings.push('Selected reference source is currently unavailable — confirm the official portal directly.');
    } else if (health.isIncomplete) {
      warnings.push('Selected reference record is incomplete and flagged for review; Civic Help Setu will not guess missing rate rules.');
    } else if (record.verificationStatus === 'conflicting') {
      warnings.push('Selected reference record has conflicting or transition notices; automatic comparison against published rates is paused.');
    } else if (freshness.isStale) {
      warnings.push(`Selected reference record is stale (${freshness.label}) and cannot be treated as a current verified tariff.`);
    } else if (record.tariffDataStatus === 'published_base_rates' && Array.isArray(record.tariffs)) {
      recordTariff = record.tariffs.find((t) => t.vehicleType === vehicleType) || null;
      if (!recordTariff) {
        warnings.push(`No published base tariff is stored in ${record.id} for vehicle type "${vehicleType}".`);
      }
      if (record.conflicts?.length > 0 && grapActiveConfirmed) {
        warnings.push('Because you marked an air-quality / GRAP surge order as active, base rates alone cannot determine the applicable fee.');
        recordTariff = null;
      }
    } else {
      warnings.push(`Published schedule ${record.id} is marked "${record.tariffDataStatus.replace(/_/g, ' ')}" — Civic Help Setu will not guess a rupee slab.`);
    }
  }

  // Branch 2: Determine comparison baseline (never mix stale/conflicting record with certainty)
  let expectedAmountInr = null;
  let comparisonBasis = 'none';

  if (recordTariff && Number.isFinite(recordTariff.hourlyRateInr)) {
    const rawTotal = billedHours * recordTariff.hourlyRateInr;
    expectedAmountInr = Number.isFinite(recordTariff.dailyCapInr)
      ? Math.min(rawTotal, Math.ceil(durationHours / 24) * recordTariff.dailyCapInr)
      : rawTotal;
    comparisonBasis = 'verified_published_base_rate';
    if (record?.conflicts?.length > 0) {
      warnings.push('Check whether a facility-specific MLCP rate or active GRAP surge order applied on your receipt date.');
    }
  } else if (postedHourly !== null && Number.isFinite(postedHourly) && postedHourly >= 0) {
    expectedAmountInr = billedHours * postedHourly;
    comparisonBasis = 'user_entered_posted_board';
    observations.push(`Comparison uses the posted board rate you entered (₹${postedHourly}/hour × ${billedHours} billed hour(s)), not an independently verified municipal circular.`);
  }

  if (expectedAmountInr === null) {
    return {
      status: 'unverified_no_rate',
      label: 'Unable to compare — no verified current rate or posted board rate available',
      expectedAmountInr: null,
      differenceInr: null,
      billedHours,
      comparisonBasis,
      isReportedObservationOnly: true,
      observations,
      warnings,
      officialReferences,
      disclaimer: PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation,
    };
  }

  const differenceInr = Number((paidAmount - expectedAmountInr).toFixed(2));
  let status = 'matches_reference';
  let label = 'Reported amount matches the comparison baseline';

  if (differenceInr > 0) {
    status = 'reported_above_reference';
    label = `Reported amount is ₹${differenceInr.toFixed(2)} above the comparison baseline (observation only)`;
    observations.push(`Difference of ₹${differenceInr.toFixed(2)} should be verified against any hourly rounding rule, night/surge notice, or site-specific circular before filing.`);
  } else if (differenceInr < 0) {
    status = 'reported_below_reference';
    label = `Reported amount is ₹${Math.abs(differenceInr).toFixed(2)} below the comparison baseline`;
  }

  return {
    status,
    label,
    expectedAmountInr,
    paidAmountInr: paidAmount,
    differenceInr,
    billedHours,
    comparisonBasis,
    isReportedObservationOnly: true,
    observations,
    warnings,
    officialReferences,
    disclaimer: PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation,
  };
}

/**
 * Generates an editable, neutral complaint preparation summary preserving full source context
 * and evidence inventory. Explicitly requires user review before copying or sharing.
 */
export function generateDisputeSummary({
  issueType = 'overcharge_above_posted',
  incidentDate = '',
  locationLabel = '',
  municipality = '',
  state = '',
  receiptMode = 'digital_qr_or_app',
  vehicleType = 'four_wheeler',
  durationHours = '',
  amountPaidInr = '',
  comparison = null,
  reconciliation = null,
  checklistChecked = {},
  chronologyItems = [],
  evidenceItems = [],
  authorities = null,
  catalogRecords = [],
  notes = '',
} = {}) {
  const cleanLocation = redactSensitiveText(sanitizePlainText(locationLabel || '', { max: 160, multiline: false }));
  const cleanNotes = redactSensitiveText(sanitizePlainText(notes || '', { max: 800, multiline: true }));
  const safeDate = isValidIsoDate(incidentDate) ? incidentDate : '(date not specified)';

  const referencedIds = new Set(
    (authorities?.steps || []).map((s) => s.recordId).filter(Boolean)
  );
  if (comparison?.officialReferences) {
    comparison.officialReferences.forEach((r) => r.id && referencedIds.add(r.id));
  }
  const sourceRefs = catalogRecords
    .filter((rec) => referencedIds.has(rec.id))
    .map((rec) => ({
      id: rec.id,
      title: rec.source?.title || rec.title,
      issuingAuthority: rec.source?.issuingAuthority || rec.issuingAuthority,
      ruleTier: resolveRuleTier(rec),
      jurisdiction: rec.source?.jurisdiction || '',
      url: safeHttpUrl(rec.source?.url || ''),
      publicationDate: rec.source?.publicationDate || 'Not verified',
      effectiveDate: rec.source?.effectiveDate || 'Not verified',
      lastVerifiedDate: rec.source?.lastVerifiedDate || 'Not verified',
      recordVersion: rec.recordVersion || 1,
      freshnessStatus: rec.freshness?.label || 'Check live portal',
    }));

  const evidenceLines = evidenceItems.length > 0
    ? evidenceItems.map((item, idx) => `  ${idx + 1}. ${sanitizePlainText(item.name || 'Evidence file', { max: 100, multiline: false })} (${item.mimeType}, ${item.sizeLabel}, metadata stripped: ${item.metadataStripped ? 'yes' : 'no — review before sharing'})`).join('\n')
    : '  (No files attached yet — consider keeping receipt photo, tariff board photo, and lot landmark note)';

  const checklistLines = EVIDENCE_CHECKLIST_ITEMS.map((item) => {
    const done = Boolean(checklistChecked?.[item.id]);
    return `  [${done ? 'x' : ' '}] (${item.requirement.toUpperCase()}) ${item.label}`;
  });

  const chronologyLines = Array.isArray(chronologyItems) && chronologyItems.length > 0
    ? chronologyItems.map((entry, idx) => {
        const amt = Number.isFinite(Number(entry.amountInr)) && entry.amountInr !== '' && entry.amountInr !== null
          ? ` | ₹${entry.amountInr}`
          : '';
        return `  ${idx + 1}. [${entry.eventDate || 'undated'}] [USER-ENTERED — NOT OFFICIAL STATUS] ${redactSensitiveText(entry.summary || '')}${amt}`;
      })
    : ['  (No timeline entries recorded yet)'];

  const reconciliationLines = Array.isArray(reconciliation?.rows) && reconciliation.rows.length > 0
    ? reconciliation.rows.map((row) => `  - ${row.label}: ${row.status.replace(/_/g, ' ')} — ${row.note}`)
    : ['  (Run receipt reconciliation to populate line-by-line schedule checks)'];

  const refLines = sourceRefs.length > 0
    ? sourceRefs.map((ref) => `  - [${ref.id} v${ref.recordVersion} | ${RULE_TIER_LABELS[ref.ruleTier] || ref.ruleTier}] ${ref.title} — ${ref.issuingAuthority} (${ref.jurisdiction}) | Effective: ${ref.effectiveDate} | Last verified: ${ref.lastVerifiedDate} | ${ref.url}`).join('\n')
    : '  - Confirm your local municipal parking circular and grievance portal directly.';

  const text = [
    'MUNICIPAL PARKING FEE RECONCILIATION SUMMARY (DRAFT — NOT SUBMITTED)',
    `Generated: ${new Date().toISOString().slice(0, 10)} | Schema: ${PARKING_SCHEMA_VERSION} | Catalog: ${PARKING_CATALOG_VERSION}`,
    '',
    '1. Reported Issue Category (User-entered)',
    `  Category: ${issueType.replace(/_/g, ' ')}`,
    `  Incident Date: ${safeDate}`,
    `  Jurisdiction / Location (no residential address): ${[cleanLocation, municipality, state].filter(Boolean).join(', ') || '(not specified)'}`,
    '',
    '2. Reported Parking & Receipt Details (User-entered — NOT official case status)',
    `  Vehicle Type: ${vehicleType.replace(/_/g, ' ')}`,
    `  Receipt Mode: ${receiptMode.replace(/_/g, ' ')}`,
    `  Duration (hours): ${durationHours || '(not specified)'}`,
    `  Amount Paid (INR): ${amountPaidInr !== '' ? amountPaidInr : '(not specified)'}`,
    comparison
      ? `  Comparison Note: ${comparison.label} [Basis: ${comparison.comparisonBasis.replace(/_/g, ' ')}]`
      : '  Comparison Note: Not yet calculated.',
    cleanNotes ? `  User Notes (redacted where sensitive): ${cleanNotes}` : '  User Notes: (none)',
    '',
    '3. Line-by-Line Schedule Reconciliation (Observation Only)',
    ...reconciliationLines,
    '',
    '4. Required vs Optional Evidence Checklist',
    ...checklistLines,
    '',
    '5. Evidence Inventory (kept private by user)',
    evidenceLines,
    '',
    '6. Evidence Chronology (User-entered — NOT official status)',
    ...chronologyLines,
    '',
    '7. Official Source References & Versions (confirm live status)',
    refLines,
    '',
    '8. Important Notices',
    `  - ${PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation}`,
    `  - ${PRIVACY_AND_BOUNDARY_NOTICES.noSubmission}`,
    '  - Before sharing or submitting externally, review and remove any unnecessary personal details, faces, phone numbers, or vehicle identifiers.',
  ].join('\n');

  return {
    text,
    requiresUserReview: true,
    isSubmitted: false,
    schemaVersion: PARKING_SCHEMA_VERSION,
    catalogVersion: PARKING_CATALOG_VERSION,
    sourceRefs,
  };
}

/** Validates a public citizen correction or classification appeal (strict allowlist + zero PII). */
export function validateCorrectionPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }

  const allowedKeys = new Set([
    'recordId',
    'reason',
    'details',
    'officialSourceUrl',
    'submissionKind',
    'appealTarget',
  ]);
  const unexpected = Object.keys(body).filter((k) => !allowedKeys.has(k));
  if (unexpected.length > 0) {
    errors.push(`Unexpected field(s): ${unexpected.join(', ')}.`);
  }

  const submissionKind =
    body.submissionKind === undefined ? 'record_correction' : String(body.submissionKind).trim();
  if (!CORRECTION_SUBMISSION_KINDS.includes(submissionKind)) {
    errors.push(`submissionKind: Must be one of [${CORRECTION_SUBMISSION_KINDS.join(', ')}].`);
  }

  if (body.appealTarget !== undefined && body.appealTarget !== null && body.appealTarget !== '') {
    if (!APPEAL_TARGETS.includes(String(body.appealTarget).trim())) {
      errors.push(`appealTarget: Must be one of [${APPEAL_TARGETS.join(', ')}].`);
    }
  }

  const validIds = new Set(PARKING_TARIFF_CATALOG.map((r) => r.id));
  const rawRecordId = typeof body.recordId === 'string' ? body.recordId.trim() : '';
  const isAppealCase = submissionKind === 'classification_appeal' && rawRecordId === 'CASE-CLASSIFICATION';
  if (!validIds.has(rawRecordId) && !isAppealCase) {
    errors.push(
      submissionKind === 'classification_appeal'
        ? 'recordId: Must reference an existing catalog record identifier or CASE-CLASSIFICATION.'
        : 'recordId: Must reference an existing catalog record identifier.'
    );
  }
  if (!CORRECTION_REASONS.includes(body.reason)) {
    errors.push(`reason: Must be one of [${CORRECTION_REASONS.join(', ')}].`);
  }

  const details = typeof body.details === 'string' ? body.details.trim() : '';
  if (details.length < 10 || details.length > 1200) {
    errors.push('details: Description must be between 10 and 1200 characters.');
  } else {
    const pii = scanForSensitiveInput(details);
    if (!pii.ok) errors.push(...pii.errors);
  }

  if (body.officialSourceUrl !== undefined && body.officialSourceUrl !== null && body.officialSourceUrl !== '') {
    if (!isValidHttpsUrl(body.officialSourceUrl)) {
      errors.push('officialSourceUrl: Must be a valid https:// URL with no embedded credentials.');
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes field-level audit differences between two maintainer review states
 * so audit logs record what changed in addition to who, when, and why.
 */
export function computeParkingRecordDiff(before = {}, after = {}) {
  const trackedFields = ['state', 'revision', 'lastReason', 'lastReviewedBy'];
  const changes = [];
  for (const field of trackedFields) {
    const prevVal = before?.[field] ?? null;
    const nextVal = after?.[field] ?? null;
    if (prevVal !== nextVal) {
      changes.push({ field, before: prevVal, after: nextVal });
    }
  }
  return changes;
}

/** Validates a maintainer correction/appeal resolution payload. */
export function validateCorrectionResolution(body) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }
  const allowedKeys = new Set(['receiptCode', 'resolution', 'resolutionReason']);
  const unexpected = Object.keys(body).filter((k) => !allowedKeys.has(k));
  if (unexpected.length > 0) {
    errors.push(`Unexpected field(s): ${unexpected.join(', ')}.`);
  }
  if (typeof body.receiptCode !== 'string' || !/^PRK-COR-[A-F0-9]{4}-[A-F0-9]{4}$/.test(body.receiptCode.trim())) {
    errors.push('receiptCode: Must match PRK-COR-XXXX-XXXX.');
  }
  if (typeof body.resolution !== 'string' || !Object.hasOwn(CORRECTION_RESOLUTION_ACTIONS, body.resolution)) {
    errors.push(`resolution: Must be one of [${Object.keys(CORRECTION_RESOLUTION_ACTIONS).join(', ')}].`);
  }
  const reason = typeof body.resolutionReason === 'string' ? body.resolutionReason.trim() : '';
  if (reason.length < 5 || reason.length > 400) {
    errors.push('resolutionReason: Reason must be between 5 and 400 characters.');
  } else {
    const pii = scanForSensitiveInput(reason);
    if (!pii.ok) errors.push(...pii.errors);
  }
  return { valid: errors.length === 0, errors };
}

/** Validates a maintainer review action payload (strict allowlist + reason + optimistic revision). */
export function validateReviewTransition(body) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: ['Payload must be a JSON object.'] };
  }

  const allowedKeys = new Set(['recordId', 'action', 'reason', 'revision']);
  const unexpected = Object.keys(body).filter((k) => !allowedKeys.has(k));
  if (unexpected.length > 0) {
    errors.push(`Unexpected field(s): ${unexpected.join(', ')}.`);
  }

  const validIds = new Set(PARKING_TARIFF_CATALOG.map((r) => r.id));
  if (typeof body.recordId !== 'string' || !validIds.has(body.recordId.trim())) {
    errors.push('recordId: Must reference an existing catalog record identifier.');
  }
  if (typeof body.action !== 'string' || !Object.hasOwn(REVIEW_ACTIONS, body.action)) {
    errors.push(`action: Must be one of [${Object.keys(REVIEW_ACTIONS).join(', ')}].`);
  }
  if (!Number.isSafeInteger(body.revision) || body.revision < 0) {
    errors.push('revision: Must be a non-negative integer.');
  }
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 5 || reason.length > 400) {
    errors.push('reason: Maintainer reason must be between 5 and 400 characters.');
  } else {
    const pii = scanForSensitiveInput(reason);
    if (!pii.ok) errors.push(...pii.errors);
  }

  return { valid: errors.length === 0, errors };
}

/** Pure helper validating evidence metadata against the central policy. */
export function validateEvidenceMetadata(file) {
  const errors = [];
  if (!file || typeof file !== 'object') {
    return { valid: false, errors: ['No file selected.'] };
  }
  const name = String(file.name || '');
  const lowerName = name.toLowerCase();
  const hasAllowedExt = EVIDENCE_POLICY.allowedExtensions.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    errors.push(`Unsupported file extension. Allowed: ${EVIDENCE_POLICY.allowedExtensions.join(', ')}.`);
  }
  if (!EVIDENCE_POLICY.allowedMimeTypes.includes(file.type)) {
    errors.push(`Unsupported file type (${file.type || 'unknown'}). Allowed: JPEG, PNG, WebP, or PDF.`);
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    errors.push('Selected file is empty.');
  } else if (file.size > EVIDENCE_POLICY.maxBytes) {
    errors.push('Selected file exceeds the 5 MB safety limit.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Redacts sensitive personal identifiers and credentials from logs, notes, chronology items,
 * and exports without altering ordinary parking observations.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string' || !text) return '';
  return text
    .replace(/\b(?:password|passcode|cvv|upi\s*pin|atm\s*pin|otp|bank\s*account|ifsc|account\s*no\.?)\s*[:=#-]?\s*\S+/gi, '[REDACTED_CREDENTIAL]')
    .replace(/\b(?:\d{4}[\s-]?){3}\d{4}\b/g, '[REDACTED_CARD]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi, '[REDACTED_PAN]')
    .replace(/(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, '[REDACTED_PHONE]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .replace(/\b(?:flat\s*(?:no\.?|#)?\s*[a-z0-9-]+|door\s*(?:no\.?|#)?\s*[a-z0-9/-]+|house\s*(?:no\.?|#)?\s*[a-z0-9/-]+)\b/gi, '[REDACTED_ADDRESS]')
    .replace(/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE_PLATE]');
}

/**
 * Resolves a record's display rule tier so national, state, district, municipal, and
 * agency-specific rules stay clearly separated and labelled.
 */
export function resolveRuleTier(record) {
  if (record?.ruleTier && RULE_TIERS.includes(record.ruleTier)) {
    return record.ruleTier;
  }
  if (record?.authorityLevel === 'institutional') return 'agency';
  if (record?.authorityLevel === 'central') return 'national';
  if (record?.authorityLevel === 'district' || record?.jurisdiction?.scope === 'district') return 'district';
  if (record?.authorityLevel === 'state' || record?.jurisdiction?.scope === 'state') return 'state';
  return 'municipal';
}

/**
 * Groups records strictly by rule tier (National, State, District, Municipal, Agency-specific).
 */
export function groupRecordsByRuleTier(records = []) {
  const buckets = Object.fromEntries(RULE_TIERS.map((tier) => [tier, []]));
  records.forEach((rec) => {
    const tier = resolveRuleTier(rec);
    buckets[tier].push(rec);
  });
  return RULE_TIERS.map((tier) => ({
    tier,
    label: RULE_TIER_LABELS[tier],
    records: buckets[tier],
    count: buckets[tier].length,
  }));
}

/**
 * Evaluates source provenance health and flags superseded, conflicting, incomplete,
 * unavailable, retired, and stale records for review.
 */
export function classifyRecordHealth(record, { referenceDate = new Date() } = {}) {
  const freshness = evaluateSourceFreshness(record, { referenceDate });
  const status = record?.verificationStatus || 'unverified';
  const isRetired = status === 'retired';
  const isSuperseded = status === 'superseded' || Boolean(record?.supersededBy);
  const isConflicting = status === 'conflicting';
  const isUnavailable = status === 'unavailable';
  const isMissingCritical =
    !record?.source?.url ||
    !isValidHttpsUrl(record?.source?.url) ||
    !isValidIsoDate(record?.source?.lastVerifiedDate) ||
    !record?.issuingAuthority ||
    (record?.category === 'tariff_schedule' &&
      record?.tariffDataStatus === 'published_base_rates' &&
      (!Array.isArray(record?.tariffs) || record.tariffs.length === 0));
  const isIncomplete =
    status === 'incomplete' ||
    status === 'missing' ||
    (record?.tariffDataStatus === 'missing' && !isUnavailable) ||
    isMissingCritical;
  const isStale = freshness.isStale;

  const healthFlags = [];
  if (isRetired) healthFlags.push('retired');
  if (isSuperseded) healthFlags.push('superseded');
  if (isConflicting) healthFlags.push('conflicting');
  if (isUnavailable) healthFlags.push('unavailable');
  if (isIncomplete) healthFlags.push('incomplete');
  if (isStale) healthFlags.push('stale');

  const requiresReview = healthFlags.length > 0 || status === 'unverified';

  let summary = 'Current published reference within review window.';
  if (healthFlags.length > 0) {
    summary = `Flagged for review: ${healthFlags.join(', ')}. Verify live official notice before relying on this record.`;
  } else if (status === 'partial') {
    summary = 'Partial reference — confirm site-specific circulars on the official portal.';
  } else if (status === 'unverified') {
    summary = 'Unverified reference — needs maintainer verification.';
  }

  return {
    isRetired,
    isSuperseded,
    isConflicting,
    isUnavailable,
    isIncomplete,
    isStale,
    requiresReview,
    freshness,
    healthFlags,
    summary,
  };
}

function buildEvidenceFingerprint(entry = {}) {
  const date = String(entry.eventDate || '').trim();
  const type = String(entry.eventType || 'observation').trim().toLowerCase();
  const lot = String(entry.lotLandmark || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const ref = String(entry.receiptRef || '').trim().toLowerCase().replace(/\s+/g, '');
  const amount =
    entry.amountInr === '' || entry.amountInr === null || entry.amountInr === undefined
      ? ''
      : Number(entry.amountInr).toFixed(2);
  return `${date}|${type}|${lot}|${ref}|${amount}`;
}

/**
 * Detects duplicate user-entered evidence / receipt chronology items so the same
 * receipt is not logged twice.
 */
export function detectDuplicateEvidenceEntry(candidate, existingEntries = []) {
  const candidateKey = buildEvidenceFingerprint(candidate);
  const match = existingEntries.find((item) => buildEvidenceFingerprint(item) === candidateKey) || null;
  return {
    isDuplicate: Boolean(match),
    duplicateOfId: match?.id || null,
    fingerprint: candidateKey,
  };
}

/**
 * Creates a sanitized, redacted, user-entered evidence chronology entry.
 * Always stamped `origin: 'user_entered'` and `verifiedByAuthority: false` so user notes
 * can never be mistaken for official case status.
 */
export function createChronologyEntry(input = {}, existingEntries = []) {
  const errors = [];
  const eventDate = String(input.eventDate || '').trim();
  if (!isValidIsoDate(eventDate)) {
    errors.push('Enter a valid date (YYYY-MM-DD) for this timeline entry.');
  }
  const rawSummary = String(input.summary || '').trim();
  if (rawSummary.length < 5 || rawSummary.length > 400) {
    errors.push('Enter a brief description (5 to 400 characters).');
  }
  const rawAmount = input.amountInr;
  let normalizedAmount = '';
  if (rawAmount !== '' && rawAmount !== null && rawAmount !== undefined) {
    const num = Number(rawAmount);
    if (!Number.isFinite(num) || num < 0) {
      errors.push('Amount must be a non-negative number.');
    } else {
      normalizedAmount = Number(num.toFixed(2));
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, isDuplicate: false };
  }

  const piiScan = scanForSensitiveInput(`${rawSummary} ${input.lotLandmark || ''} ${input.receiptRef || ''}`);
  const cleanSummary = redactSensitiveText(sanitizePlainText(rawSummary, { max: 400, multiline: false }));
  const cleanLot = redactSensitiveText(sanitizePlainText(input.lotLandmark || '', { max: 120, multiline: false }));
  const cleanRef = redactSensitiveText(sanitizePlainText(input.receiptRef || '', { max: 60, multiline: false }));
  const eventType = sanitizePlainText(input.eventType || 'receipt_recorded', { max: 40, multiline: false });

  const candidate = {
    eventDate,
    eventType,
    amountInr: normalizedAmount,
    lotLandmark: cleanLot,
    receiptRef: cleanRef,
    summary: cleanSummary,
  };

  const dup = detectDuplicateEvidenceEntry(candidate, existingEntries);
  if (dup.isDuplicate) {
    return {
      ok: false,
      isDuplicate: true,
      duplicateOfId: dup.duplicateOfId,
      errors: ['A matching timeline entry for this date, lot, receipt ref, and amount already exists.'],
    };
  }

  return {
    ok: true,
    isDuplicate: false,
    redacted: !piiScan.ok || piiScan.warnings.length > 0,
    entry: {
      id: `chr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...candidate,
      origin: 'user_entered',
      originLabel: ORIGIN_LABELS.user_entered,
      verifiedByAuthority: false,
      fingerprint: dup.fingerprint,
      recordedAt: new Date().toISOString(),
    },
  };
}

/**
 * Performs a line-by-line reconciliation comparing user-entered receipt details against
 * a selected published schedule record, keeping origin, rule tier, source health, and
 * receipt completeness strictly transparent.
 */
export function reconcileReceiptAgainstSchedule(
  input = {},
  record = null,
  { referenceDate = new Date() } = {}
) {
  const comparison = evaluateParkingReceiptDiscrepancy(input, record, { referenceDate });
  const fieldChecks = input?.receiptFieldChecks || {};
  const userState = String(input?.state || '').trim().toLowerCase();
  const userMuni = String(input?.municipality || '').trim().toLowerCase();
  const rows = [];

  // 1. Jurisdiction & rule tier boundary check
  if (record) {
    const recState = String(record.jurisdiction?.state || '').trim().toLowerCase();
    const recMuni = String(record.jurisdiction?.municipality || '').trim().toLowerCase();
    const isNational = recState.includes('all india');
    const stateMismatch = Boolean(userState && !isNational && recState && !recState.includes(userState) && !userState.includes(recState));
    const muniMismatch = Boolean(userMuni && recMuni && !recMuni.includes(userMuni) && !userMuni.includes(recMuni));

    rows.push({
      id: 'jurisdiction',
      label: 'Jurisdiction & rule tier',
      origin: 'reconciliation_check',
      userValue: [input?.municipality, input?.state].filter(Boolean).join(', ') || '(not entered)',
      officialValue: `${RULE_TIER_LABELS[resolveRuleTier(record)]} — ${record.jurisdiction?.municipality ? `${record.jurisdiction.municipality}, ` : ''}${record.jurisdiction?.state || ''}`,
      status: stateMismatch || muniMismatch ? 'mismatch' : 'matched',
      note:
        stateMismatch || muniMismatch
          ? 'Your entered location does not match the selected reference record. Select the matching municipal/state record before comparing fees.'
          : 'Jurisdiction scope aligns with the selected reference record (confirm the lot itself is managed by this authority).',
    });

    // 2. Source health, effective date & freshness
    const health = classifyRecordHealth(record, { referenceDate });
    const effectiveNote = record.source?.effectiveDate
      ? `Effective: ${record.source.effectiveDate}`
      : 'Effective date not verified on catalog baseline';
    const incidentBeforeEffective = Boolean(
      isValidIsoDate(input?.incidentDate) &&
        isValidIsoDate(record.source?.effectiveDate) &&
        input.incidentDate < record.source.effectiveDate
    );

    rows.push({
      id: 'source-health',
      label: 'Source freshness & amendment status',
      origin: 'official_reference',
      userValue: isValidIsoDate(input?.incidentDate) ? `Parked on ${input.incidentDate}` : 'Date not entered',
      officialValue: `${effectiveNote} · Last verified: ${record.source?.lastVerifiedDate || 'missing'} (v${record.recordVersion || 1})`,
      status:
        health.isUnavailable
          ? 'unavailable'
          : health.isSuperseded || health.isConflicting || health.isIncomplete || health.isStale || health.isRetired || incidentBeforeEffective
            ? 'needs_review'
            : 'matched',
      note: incidentBeforeEffective
        ? `Incident date (${input.incidentDate}) is earlier than this record's effective date (${record.source.effectiveDate}); check the prior archived schedule.`
        : health.summary,
    });
  } else {
    rows.push({
      id: 'jurisdiction',
      label: 'Jurisdiction & rule tier',
      origin: 'user_entered',
      userValue: [input?.municipality, input?.state].filter(Boolean).join(', ') || '(not entered)',
      officialValue: 'No schedule record selected',
      status: 'unavailable',
      note: 'Using user-entered posted board rate only (not matched to a verified public schedule).',
    });
  }

  // 3. Fee comparison row
  rows.push({
    id: 'fee-comparison',
    label: 'Fee charged vs comparison baseline',
    origin: comparison.comparisonBasis === 'verified_published_base_rate' ? 'reconciliation_check' : 'user_entered',
    userValue: input?.amountPaidInr !== '' && input?.amountPaidInr !== undefined ? `₹${input.amountPaidInr} (${input?.durationHours || '?'} hr)` : '(not entered)',
    officialValue:
      comparison.expectedAmountInr !== null
        ? `₹${comparison.expectedAmountInr} (${comparison.comparisonBasis.replace(/_/g, ' ')})`
        : 'No verified current rate available',
    status:
      comparison.status === 'matches_reference'
        ? 'matched'
        : comparison.status === 'reported_above_reference'
          ? 'mismatch'
          : comparison.status === 'invalid_input'
            ? 'missing_info'
            : 'needs_review',
    note: comparison.label,
  });

  // 4. Special conditional flags
  const conditionalNotes = [];
  if (input?.grapActiveConfirmed) conditionalNotes.push('GRAP air-quality surge marked active — verify CAQM order date.');
  if (input?.commercialFirst30Min) conditionalNotes.push('Commercial ≤30 min stay marked — verify local free-window rule.');
  if (input?.receiptMode === 'no_receipt' || input?.receiptMode === 'handwritten_slip') {
    conditionalNotes.push(`Receipt mode reported as "${String(input.receiptMode).replace(/_/g, ' ')}".`);
  }
  rows.push({
    id: 'conditional-rules',
    label: 'Conditional rules & receipt mode',
    origin: 'user_entered',
    userValue: String(input?.receiptMode || 'digital_qr_or_app').replace(/_/g, ' '),
    officialValue: conditionalNotes.length > 0 ? 'Requires manual verification' : 'No extra flags marked',
    status: conditionalNotes.length > 0 ? 'needs_review' : 'matched',
    note: conditionalNotes.length > 0 ? conditionalNotes.join(' ') : 'Standard receipt check selected.',
  });

  // 5. Receipt completeness check (required vs optional printed fields)
  const inferredChecks = {
    lotName: fieldChecks.lotName ?? Boolean(String(input?.locationLabel || '').trim()),
    entryDate: fieldChecks.entryDate ?? isValidIsoDate(input?.incidentDate),
    vehicleType: fieldChecks.vehicleType ?? Boolean(input?.vehicleType),
    amountCharged: fieldChecks.amountCharged ?? (input?.amountPaidInr !== '' && input?.amountPaidInr !== undefined && Number(input.amountPaidInr) >= 0),
    receiptIdentifier: Boolean(fieldChecks.receiptIdentifier),
    operatorName: Boolean(fieldChecks.operatorName),
    postedRateVisible: Boolean(fieldChecks.postedRateVisible ?? (input?.postedHourlyRateInr !== '' && input?.postedHourlyRateInr !== undefined)),
  };

  const completeness = RECEIPT_REQUIRED_FIELDS.map((field) => ({
    ...field,
    present: Boolean(inferredChecks[field.key]),
  }));
  const requiredFields = completeness.filter((f) => f.required);
  const requiredPresent = requiredFields.filter((f) => f.present).length;

  rows.push({
    id: 'receipt-completeness',
    label: 'Receipt detail completeness',
    origin: 'user_entered',
    userValue: `${requiredPresent}/${requiredFields.length} required details confirmed`,
    officialValue: `${completeness.filter((f) => f.present).length}/${completeness.length} total fields noted`,
    status: requiredPresent === requiredFields.length ? 'matched' : 'missing_info',
    note:
      requiredPresent === requiredFields.length
        ? 'All required receipt details are noted for your personal dispute summary.'
        : 'Add missing required details (lot landmark, date, vehicle type, amount) to strengthen your summary.',
  });

  const hasMismatch = rows.some((r) => r.status === 'mismatch');
  const needsReview = rows.some((r) => r.status === 'needs_review' || r.status === 'unavailable');

  return {
    overallStatus: hasMismatch ? 'discrepancy_observed' : needsReview ? 'review_required' : 'aligned_with_notes',
    comparison,
    rows,
    completeness,
    requiredPresent,
    requiredTotal: requiredFields.length,
    disclaimer: PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation,
    recordHealth: record ? classifyRecordHealth(record, { referenceDate }) : null,
  };
}
