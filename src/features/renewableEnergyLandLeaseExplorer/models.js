import { safeHttpUrl } from '../../utils/safeContent.js';

export const DEFAULT_REFERENCE_DATE = '2026-12-27';
export const DEFAULT_AGING_DAYS = 90;
export const DEFAULT_STALE_DAYS = 180;

export const ACRES_PER_HECTARE = 2.471053814671653;
export const HECTARES_PER_SQ_KM = 100;
export const KW_PER_MW = 1000;
export const MW_PER_GW = 1000;

export const TECHNOLOGIES = Object.freeze([
  { id: 'solar_utility', label: 'Utility-Scale Solar PV' },
  { id: 'wind_onshore', label: 'Onshore Wind' },
  { id: 'solar_wind_hybrid', label: 'Solar-Wind Hybrid' },
  { id: 'biomass', label: 'Biomass / Bioenergy' },
  { id: 'pumped_storage_hydro', label: 'Pumped Storage Hydro' },
]);

export const OWNERSHIP_TYPES = Object.freeze([
  { id: 'government_owned', label: 'Government-Owned Land' },
  { id: 'private', label: 'Private Land (Aggregated Reference)' },
  { id: 'community', label: 'Community / Common Land' },
  { id: 'mixed', label: 'Mixed Tenure' },
  { id: 'not_stated', label: 'Ownership Not Stated in Source' },
]);

export const DOCUMENT_TYPES = Object.freeze([
  { id: 'land_notice', label: 'Land Notice' },
  { id: 'lease_disclosure', label: 'Lease Disclosure' },
  { id: 'environmental_clearance', label: 'Environmental Clearance' },
  { id: 'planning_permission', label: 'Planning Permission' },
  { id: 'corrigendum', label: 'Corrigendum / Revised Approval' },
  { id: 'consultation_notice', label: 'Public Consultation Notice' },
  { id: 'benefit_commitment', label: 'Community Benefit Commitment' },
  { id: 'milestone_report', label: 'Published Milestone Report' },
]);

export const REQUIRED_DOCUMENT_TYPES = Object.freeze([
  'land_notice',
  'environmental_clearance',
  'planning_permission',
  'lease_disclosure',
]);

export const DOCUMENT_STATUSES = Object.freeze([
  'current',
  'superseded',
  'missing',
  'withdrawn',
  'unavailable',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  { id: 'verified_against_source', label: 'Verified Against Published Source' },
  { id: 'illustrative_reference', label: 'Illustrative Reference Record' },
  { id: 'pending_review', label: 'Pending Manual Review' },
  { id: 'stale_needs_recheck', label: 'Stale — Needs Recheck' },
  { id: 'source_unavailable', label: 'Source Unavailable' },
  { id: 'superseded', label: 'Superseded by Newer Version' },
]);

export const LEASE_DISCLOSURE_STATUSES = Object.freeze([
  { id: 'disclosed', label: 'Officially Disclosed' },
  { id: 'partially_disclosed', label: 'Partially Disclosed' },
  { id: 'not_disclosed', label: 'Not Officially Disclosed' },
  { id: 'pending_publication', label: 'Pending Publication' },
]);

export const PAYMENT_BASES = Object.freeze([
  { id: 'per_hectare_per_year', label: 'INR / hectare / year' },
  { id: 'per_acre_per_year', label: 'INR / acre / year' },
  { id: 'fixed_annual', label: 'Fixed annual amount (INR / year)' },
  { id: 'lump_sum', label: 'One-time lump sum (INR)' },
  { id: 'revenue_share', label: 'Revenue share (see source)' },
  { id: 'not_disclosed', label: 'Not officially disclosed' },
]);

export const COMMITMENT_CATEGORIES = Object.freeze([
  { id: 'local_employment', label: 'Local Employment' },
  { id: 'infrastructure', label: 'Local Infrastructure' },
  { id: 'restoration', label: 'Ecological Restoration' },
  { id: 'community_fund', label: 'Community Development Fund' },
  { id: 'livelihood_training', label: 'Livelihood & Skills Training' },
]);

export const MILESTONE_STATUSES = Object.freeze([
  { id: 'published_planned', label: 'Published as Planned' },
  { id: 'document_submitted', label: 'Document Submitted (Source Record)' },
  { id: 'authority_acknowledged', label: 'Authority Acknowledged in Public Notice' },
  { id: 'source_missing', label: 'Source Document Missing' },
  { id: 'not_independently_verified', label: 'Not Independently Verified' },
  { id: 'superseded', label: 'Superseded Milestone' },
]);

export const JURISDICTION_PROFILES = Object.freeze({
  'IN-RJ': {
    code: 'IN-RJ',
    name: 'Rajasthan',
    country: 'India',
    portalUrl: 'https://energy.rajasthan.gov.in/',
    environmentalPortalUrl: 'https://parivesh.nic.in/',
    landUnitWarning: 'Local units such as bigha vary by district in Rajasthan and are not auto-converted.',
    localRecordLabel: 'District revenue land notice & Gram Panchayat consultation record',
    supportsNonStandardUnitWarning: true,
    note: 'Jurisdiction metadata describes disclosure record categories only; verify current state rules on the official portal.',
  },
  'IN-MH': {
    code: 'IN-MH',
    name: 'Maharashtra',
    country: 'India',
    portalUrl: 'https://www.mahaurja.com/',
    environmentalPortalUrl: 'https://parivesh.nic.in/',
    landUnitWarning: 'Guntha/bigha references are flagged unless converted in the official notice.',
    localRecordLabel: 'District Collector land order & Gram Sabha resolution reference',
    supportsNonStandardUnitWarning: true,
    note: 'Jurisdiction metadata describes disclosure record categories only; verify current state rules on the official portal.',
  },
  'IN-GJ': {
    code: 'IN-GJ',
    name: 'Gujarat',
    country: 'India',
    portalUrl: 'https://geda.gujarat.gov.in/',
    environmentalPortalUrl: 'https://parivesh.nic.in/',
    landUnitWarning: 'Local bigha measures vary regionally; only hectares, acres, and km² convert automatically.',
    localRecordLabel: 'Revenue allotment order & district collectorate public notice',
    supportsNonStandardUnitWarning: true,
    note: 'Jurisdiction metadata describes disclosure record categories only; verify current state rules on the official portal.',
  },
  'IN-KA': {
    code: 'IN-KA',
    name: 'Karnataka',
    country: 'India',
    portalUrl: 'https://kredl.karnataka.gov.in/',
    environmentalPortalUrl: 'https://parivesh.nic.in/',
    landUnitWarning: 'Gunta/local measurements are kept verbatim unless an official hectare or acre figure is stated.',
    localRecordLabel: 'District land conversion order & panchayat public disclosure',
    supportsNonStandardUnitWarning: true,
    note: 'Jurisdiction metadata describes disclosure record categories only; verify current state rules on the official portal.',
  },
  'IN-TN': {
    code: 'IN-TN',
    name: 'Tamil Nadu',
    country: 'India',
    portalUrl: 'https://www.teda.in/',
    environmentalPortalUrl: 'https://parivesh.nic.in/',
    landUnitWarning: 'Local units (cent/ground) are not auto-converted unless stated in hectares or acres.',
    localRecordLabel: 'District revenue notice & local body clearance reference',
    supportsNonStandardUnitWarning: true,
    note: 'Jurisdiction metadata describes disclosure record categories only; verify current state rules on the official portal.',
  },
  'IN-NATIONAL': {
    code: 'IN-NATIONAL',
    name: 'India (National Reference)',
    country: 'India',
    portalUrl: 'https://mnre.gov.in/',
    environmentalPortalUrl: 'https://parivesh.nic.in/',
    landUnitWarning: 'Non-SI local land units are not auto-converted due to state and district variation.',
    localRecordLabel: 'Official project notice & environmental clearance portal record',
    supportsNonStandardUnitWarning: true,
    note: 'Fallback profile when a specific state jurisdiction profile is unavailable.',
  },
});

const FORBIDDEN_COMPLIANCE_KEYS = new Set([
  'iscompliant',
  'complianceverified',
  'compliancescore',
  'auditpassed',
  'independentcompliance',
  'certifiedcompliant',
]);

const FORBIDDEN_COMPLIANCE_PHRASES = [
  /\bverified\s+compliant\b/i,
  /\bfully\s+compliant\b/i,
  /\bindependently\s+verified\s+compliance\b/i,
  /\bcertified\s+compliant\b/i,
  /\bguaranteed\s+compliant\b/i,
  /\bcompliance\s+passed\b/i,
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getJurisdictionProfile(code) {
  if (code && Object.prototype.hasOwnProperty.call(JURISDICTION_PROFILES, code)) {
    return { ...JURISDICTION_PROFILES[code], isFallback: false };
  }
  return { ...JURISDICTION_PROFILES['IN-NATIONAL'], requestedCode: code || null, isFallback: true };
}

export function isStrictIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseIsoDateUtc(value) {
  if (!isStrictIsoDate(value)) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function evaluateFreshness(
  lastVerifiedDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  { agingDays = DEFAULT_AGING_DAYS, staleDays = DEFAULT_STALE_DAYS } = {}
) {
  const verifiedDt = parseIsoDateUtc(lastVerifiedDate);
  const refDt = parseIsoDateUtc(referenceDate);
  if (!verifiedDt || !refDt) {
    return {
      state: 'invalid_date',
      ageDays: null,
      agingThresholdDays: agingDays,
      staleThresholdDays: staleDays,
      label: 'Verification date missing or invalid',
    };
  }
  const diffMs = refDt.getTime() - verifiedDt.getTime();
  const ageDays = Math.floor(diffMs / 86400000);
  if (ageDays < 0) {
    return {
      state: 'future_date',
      ageDays,
      agingThresholdDays: agingDays,
      staleThresholdDays: staleDays,
      label: `Future verification date (${Math.abs(ageDays)}d ahead)`,
    };
  }
  if (ageDays > staleDays) {
    return {
      state: 'stale',
      ageDays,
      agingThresholdDays: agingDays,
      staleThresholdDays: staleDays,
      label: `Stale (${ageDays}d since verification)`,
    };
  }
  if (ageDays > agingDays) {
    return {
      state: 'aging',
      ageDays,
      agingThresholdDays: agingDays,
      staleThresholdDays: staleDays,
      label: `Review soon (${ageDays}d since verification)`,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    agingThresholdDays: agingDays,
    staleThresholdDays: staleDays,
    label: `Current (${ageDays}d since verification)`,
  };
}

export function normalizeAreaToHectares(value, unit = 'hectares') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return { value: null, convertible: false, reason: 'Invalid or missing area value' };
  }
  const norm = String(unit || '').trim().toLowerCase();
  if (norm === 'hectares' || norm === 'hectare' || norm === 'ha') {
    return { value: roundMetric(value), convertible: true, sourceUnit: 'ha' };
  }
  if (norm === 'acres' || norm === 'acre' || norm === 'ac') {
    return { value: roundMetric(value / ACRES_PER_HECTARE), convertible: true, sourceUnit: 'acres' };
  }
  if (norm === 'sq_km' || norm === 'km2' || norm === 'km²') {
    return { value: roundMetric(value * HECTARES_PER_SQ_KM), convertible: true, sourceUnit: 'km²' };
  }
  return {
    value: null,
    convertible: false,
    sourceUnit: norm || 'unknown',
    reason: `Unit "${norm || 'unknown'}" varies regionally or is unsupported for automatic conversion.`,
  };
}

export function convertAreaFromHectares(hectares, targetUnit = 'ha') {
  if (typeof hectares !== 'number' || !Number.isFinite(hectares) || hectares < 0) return null;
  if (targetUnit === 'acres') return roundMetric(hectares * ACRES_PER_HECTARE);
  if (targetUnit === 'km2') return roundMetric(hectares / HECTARES_PER_SQ_KM);
  return roundMetric(hectares);
}

export function normalizeCapacityToMw(value, unit = 'MW') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return { value: null, convertible: false, reason: 'Invalid or missing capacity value' };
  }
  const norm = String(unit || '').trim().toLowerCase();
  if (norm === 'mw') return { value: roundMetric(value), convertible: true, sourceUnit: 'MW' };
  if (norm === 'kw') return { value: roundMetric(value / KW_PER_MW), convertible: true, sourceUnit: 'kW' };
  if (norm === 'gw') return { value: roundMetric(value * MW_PER_GW), convertible: true, sourceUnit: 'GW' };
  return {
    value: null,
    convertible: false,
    sourceUnit: norm || 'unknown',
    reason: `Unsupported capacity unit "${norm || 'unknown'}".`,
  };
}

export function convertCapacityFromMw(mw, targetUnit = 'MW') {
  if (typeof mw !== 'number' || !Number.isFinite(mw) || mw < 0) return null;
  if (targetUnit === 'kW') return roundMetric(mw * KW_PER_MW);
  return roundMetric(mw);
}

export function roundMetric(num) {
  return Math.round(num * 100) / 100;
}

export function assertNoComplianceAssertion(value, path = 'root') {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') {
    for (const pattern of FORBIDDEN_COMPLIANCE_PHRASES) {
      if (pattern.test(value)) {
        throw new Error(
          `Independent compliance assertion blocked at ${path}: matched ${pattern.toString()}`
        );
      }
    }
    return true;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoComplianceAssertion(item, `${path}[${index}]`));
    return true;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
      if (FORBIDDEN_COMPLIANCE_KEYS.has(normalizedKey)) {
        throw new Error(`Forbidden compliance assertion field "${key}" at ${path}`);
      }
      assertNoComplianceAssertion(item, `${path}.${key}`);
    }
  }
  return true;
}

export function validateSourceRecord(record) {
  const errors = [];
  const warnings = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'], warnings };
  }

  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('Missing explicit jurisdiction code.');
  }
  const safeUrl = safeHttpUrl(record.sourceUrl);
  if (record.status !== 'missing' && record.status !== 'unavailable') {
    if (!safeUrl) {
      errors.push('Invalid or missing safe HTTP(S) sourceUrl.');
    } else if (!safeUrl.startsWith('https://')) {
      warnings.push('sourceUrl uses HTTP instead of HTTPS.');
    }
  }

  if (!isStrictIsoDate(record.publicationDate)) {
    if (record.status === 'missing') {
      warnings.push('Missing document has no publicationDate.');
    } else {
      errors.push('Invalid or missing publicationDate (expected YYYY-MM-DD).');
    }
  }
  if (!isStrictIsoDate(record.effectiveDate)) {
    if (record.status === 'missing') {
      warnings.push('Missing document has no effectiveDate.');
    } else {
      errors.push('Invalid or missing effectiveDate (expected YYYY-MM-DD).');
    }
  }
  if (!isStrictIsoDate(record.lastVerifiedDate)) {
    errors.push('Invalid or missing lastVerifiedDate (expected YYYY-MM-DD).');
  }

  const pub = parseIsoDateUtc(record.publicationDate);
  const eff = parseIsoDateUtc(record.effectiveDate);
  const ver = parseIsoDateUtc(record.lastVerifiedDate);
  if (pub && ver && ver.getTime() < pub.getTime()) {
    errors.push('lastVerifiedDate cannot precede publicationDate.');
  }
  if (pub && eff && eff.getTime() < pub.getTime()) {
    warnings.push('effectiveDate precedes publicationDate (retrospective notice — verify source).');
  }

  if (!record.version || typeof record.version !== 'string') {
    errors.push('Missing explicit document version.');
  }
  if (!VERIFICATION_STATUSES.some((s) => s.id === record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${record.verificationStatus}`);
  }

  return { valid: errors.length === 0, errors, warnings, safeUrl };
}

export function validateLeaseDisclosure(lease) {
  const errors = [];
  const warnings = [];
  if (!lease || typeof lease !== 'object') {
    return { valid: false, errors: ['Missing leaseDisclosure object.'], warnings };
  }
  const statusValid = LEASE_DISCLOSURE_STATUSES.some((s) => s.id === lease.disclosureStatus);
  if (!statusValid) {
    errors.push(`Invalid disclosureStatus: ${lease.disclosureStatus}`);
  }

  if (lease.disclosureStatus === 'not_disclosed' || lease.disclosureStatus === 'pending_publication') {
    if (lease.termYears !== null && lease.termYears !== undefined) {
      errors.push('termYears must be null when lease is not officially disclosed.');
    }
    if (lease.annualPaymentInr !== null && lease.annualPaymentInr !== undefined) {
      errors.push('annualPaymentInr must be null when lease payment is not officially disclosed.');
    }
  } else {
    if (lease.termYears !== null && (typeof lease.termYears !== 'number' || lease.termYears <= 0)) {
      errors.push('Disclosed termYears must be a positive number or null.');
    }
    if (
      lease.annualPaymentInr !== null &&
      (typeof lease.annualPaymentInr !== 'number' || lease.annualPaymentInr < 0)
    ) {
      errors.push('Disclosed annualPaymentInr must be a non-negative number or null.');
    }
    if (lease.disclosureStatus === 'partially_disclosed' && lease.annualPaymentInr === null) {
      warnings.push('Partially disclosed lease omits payment amount.');
    }
  }

  if (lease.leaseStartDate && !isStrictIsoDate(lease.leaseStartDate)) {
    errors.push('Invalid leaseStartDate.');
  }
  if (lease.leaseEndDate && !isStrictIsoDate(lease.leaseEndDate)) {
    errors.push('Invalid leaseEndDate.');
  }
  const start = parseIsoDateUtc(lease.leaseStartDate);
  const end = parseIsoDateUtc(lease.leaseEndDate);
  if (start && end && end.getTime() < start.getTime()) {
    errors.push('leaseEndDate cannot precede leaseStartDate.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateProjectRecord(project, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];
  if (!project || typeof project !== 'object') {
    return { valid: false, errors: ['Project record must be an object.'], warnings };
  }

  const requiredStrings = ['id', 'name', 'technology', 'district', 'developer', 'approvingAuthority'];
  for (const field of requiredStrings) {
    if (!project[field] || typeof project[field] !== 'string') {
      errors.push(`Missing required field "${field}".`);
    }
  }
  if (!TECHNOLOGIES.some((t) => t.id === project.technology)) {
    errors.push(`Unknown technology: ${project.technology}`);
  }
  if (!project.sourceRecord || typeof project.sourceRecord !== 'object') {
    errors.push('Project must separate sourceRecord from editorialExplanation.');
  } else {
    const srcCheck = validateSourceRecord(project.sourceRecord);
    errors.push(...srcCheck.errors.map((e) => `sourceRecord: ${e}`));
    warnings.push(...srcCheck.warnings.map((w) => `sourceRecord: ${w}`));
    const freshness = evaluateFreshness(project.sourceRecord.lastVerifiedDate, referenceDate);
    if (freshness.state === 'stale') {
      warnings.push(`sourceRecord is stale (${freshness.ageDays} days old).`);
    }
  }

  if (!project.editorialExplanation || typeof project.editorialExplanation !== 'string') {
    warnings.push('Project lacks editorialExplanation to provide plain-language context.');
  }

  const leaseCheck = validateLeaseDisclosure(project.leaseDisclosure);
  errors.push(...leaseCheck.errors.map((e) => `leaseDisclosure: ${e}`));
  warnings.push(...leaseCheck.warnings.map((w) => `leaseDisclosure: ${w}`));

  const documents = Array.isArray(project.documents) ? project.documents : [];
  for (const doc of documents) {
    const check = validateSourceRecord(doc);
    errors.push(...check.errors.map((e) => `document[${doc.id || '?'}]: ${e}`));
    warnings.push(...check.warnings.map((w) => `document[${doc.id || '?'}]: ${w}`));
  }

  const parcels = Array.isArray(project.parcels) ? project.parcels : [];
  for (const parcel of parcels) {
    if (!OWNERSHIP_TYPES.some((o) => o.id === parcel.ownershipType)) {
      errors.push(`parcel[${parcel.id || '?'}]: invalid ownershipType "${parcel.ownershipType}".`);
    }
    const areaCheck = normalizeAreaToHectares(parcel.originalArea, parcel.originalUnit);
    if (!areaCheck.convertible && parcel.areaHectares === null) {
      warnings.push(`parcel[${parcel.id || '?'}]: ${areaCheck.reason}`);
    }
  }

  const commitments = Array.isArray(project.commitments) ? project.commitments : [];
  for (const commitment of commitments) {
    if (!COMMITMENT_CATEGORIES.some((c) => c.id === commitment.category)) {
      errors.push(`commitment[${commitment.id || '?'}]: invalid category "${commitment.category}".`);
    }
    const milestones = Array.isArray(commitment.milestones) ? commitment.milestones : [];
    for (const ms of milestones) {
      if (!MILESTONE_STATUSES.some((s) => s.id === ms.status)) {
        errors.push(`milestone[${ms.id || '?'}]: invalid status "${ms.status}".`);
      }
    }
  }

  assertNoComplianceAssertion(project, `project[${project.id || '?'}]`);

  return { valid: errors.length === 0, errors, warnings };
}

export function getLabelById(list, id, fallback = id || 'Not specified') {
  const found = list.find((item) => item.id === id);
  return found ? found.label : fallback;
}
