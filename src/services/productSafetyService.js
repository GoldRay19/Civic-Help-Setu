/**
 * @file productSafetyService.js
 * @description Isomorphic domain engine for Public Consumer Product Safety Incident Evidence
 * and Regulator Routing Workspace (#4902).
 *
 * Works identically in browser (Vite) and Node ESM (api/[...path].js) without Node-only imports.
 */

import {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  CHRONOLOGY_EVENT_TYPES,
  COMMUNITY_INCIDENT_OBSERVATIONS,
  CONSUMER_COMPLAINT_CHANNELS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  JOURNEY_STATES,
  JURISDICTIONS,
  NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_RECALL_NOTICES,
  OFFICIAL_SOURCES,
  PRODUCT_CATEGORIES,
  PRODUCT_SAFETY_EVIDENCE_CHECKLIST,
  RECORD_CATEGORIES,
  REGULATORS,
  SAFE_HANDLING_GUIDANCE,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  STATE_REGULATORY_CELLS,
  SUPPORTED_SCHEMA_VERSIONS,
  UPLOAD_PRIVACY_DISCLOSURE,
  VOLATILITY_INTERVALS,
  ISSUE_TYPES,
} from '../data/productSafetyData.js';
import { createAttachmentBatch, DEFAULT_POLICY } from './attachmentSafeUploadService.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  CHRONOLOGY_EVENT_TYPES,
  COMMUNITY_INCIDENT_OBSERVATIONS,
  CONSUMER_COMPLAINT_CHANNELS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  ISSUE_TYPES,
  JOURNEY_STATES,
  JURISDICTIONS,
  NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_RECALL_NOTICES,
  OFFICIAL_SOURCES,
  PRODUCT_CATEGORIES,
  PRODUCT_SAFETY_EVIDENCE_CHECKLIST,
  RECORD_CATEGORIES,
  REGULATORS,
  SAFE_HANDLING_GUIDANCE,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  STATE_REGULATORY_CELLS,
  SUPPORTED_SCHEMA_VERSIONS,
  UPLOAD_PRIVACY_DISCLOSURE,
  VOLATILITY_INTERVALS,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const OFFICIAL_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in', '.org.in', '.ac.in', '.edu.in']);

const VALID_CATEGORIES = new Set(PRODUCT_CATEGORIES.map((c) => c.id));
const VALID_ISSUES = new Set(ISSUE_TYPES.map((i) => i.id));
const VALID_REVIEW_STATES = new Set(Object.values(SOURCE_REVIEW_STATES));
const VALID_CHRONOLOGY_TYPES = new Set(CHRONOLOGY_EVENT_TYPES.map((t) => t.id));
const ALLOWED_MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);

const PII_PATTERNS = [
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // 12-digit Aadhaar
  /\b[A-Z]{5}\d{4}[A-Z]\b/i, // PAN
  /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/, // Indian mobile number
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/i, // IFSC code
  /\b\d{11,18}\b/, // 11-18 digit bank/card/account numbers
  /\b(?:otp|password|passcode|mpin|cvv|biometric|aadhaar|pan)\b\s*[:=#-]?\s*\S+/i,
  /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/, // JWT
];

const FORBIDDEN_KEY_RE =
  /^(?:aadhaar\w*|aadhar\w*|pan\w*|phone|mobile|email|e_?mail|ifsc\w*|bank_?account\w*|full_?address|resident_?name|patient_?name|consumer_?name|otp|password|passcode|pin|mpin|cvv|biometric\w*)$/i;

const DIAGNOSTIC_OR_UNSAFE_DECLARATION_RE =
  /\b(?:medically\s+diagnosed|clinical\s+diagnosis\s+of|prescribed\s+treatment\s+is|declared\s+legally\s+unsafe|proven\s+unsafe\s+for\s+all|confirmed\s+statutory\s+recall)\b/i;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256SyncHex(inputText) {
  const bytes = new TextEncoder().encode(String(inputText));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
      const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function computeStableId(prefix, seedText) {
  return `${prefix}-${sha256SyncHex(seedText).slice(0, 12)}`;
}

export function parseIsoCalendarDate(dateText) {
  if (typeof dateText !== 'string') return null;
  const trimmed = dateText.trim();
  const match = ISO_DAY_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(dt.valueOf()) ||
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function diffDaysIso(fromDateText, toDateText = DEFAULT_REFERENCE_DATE) {
  const from = parseIsoCalendarDate(fromDateText);
  const to = parseIsoCalendarDate(toDateText);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

export function isOfficialAuthorityUrl(rawUrl) {
  const cleaned = safeHttpUrl(rawUrl);
  if (!cleaned) return { valid: false, reason: 'missing_or_invalid_url', url: '' };
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') return { valid: false, reason: 'non_https_url', url: cleaned };
    const host = parsed.hostname.toLowerCase();
    if (SHORTENER_HOST_RE.test(host) || IPV4_RE.test(host) || host === 'localhost') {
      return { valid: false, reason: 'disallowed_host', url: cleaned };
    }
    const isGovHost = OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
    return { valid: isGovHost, reason: isGovHost ? 'ok' : 'non_official_domain', url: cleaned };
  } catch {
    return { valid: false, reason: 'invalid_url', url: '' };
  }
}

export function hasForbiddenProductSafetyPII(value, depth = 0) {
  if (value === null || value === undefined || depth > 8) return false;
  if (typeof value === 'string') {
    return PII_PATTERNS.some((re) => re.test(value));
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenProductSafetyPII(item, depth + 1));
  }
  if (typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => {
      if (FORBIDDEN_KEY_RE.test(k) && v !== null && v !== undefined && String(v).trim() !== '') {
        return true;
      }
      return hasForbiddenProductSafetyPII(v, depth + 1);
    });
  }
  return false;
}

export function containsDiagnosticOrUnsafeDeclaration(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return DIAGNOSTIC_OR_UNSAFE_DECLARATION_RE.test(text);
}

export function createDefaultIntake(overrides = {}) {
  return {
    productCategory: 'electrical_appliances',
    issueType: 'thermal_electrical_hazard',
    jurisdiction: 'All India',
    isECommerce: false,
    manufacturerContacted: false,
    productBrand: '',
    modelNumber: '',
    certificationMark: '',
    batchCode: '',
    mfgOrExpiryDate: '',
    purchaseDate: '',
    sellerOrPlatform: '',
    maskedOrderRef: '',
    incidentDate: '',
    observedDefect: '',
    completedChecklistIds: [],
    ...overrides,
  };
}

export function createDefaultFilters(overrides = {}) {
  return {
    query: '',
    productCategory: 'all',
    jurisdiction: 'all',
    recordCategory: 'all',
    sortBy: 'relevance',
    ...overrides,
  };
}

// Lookup table for issue-specific routing adjustments over category defaults
const ISSUE_ROUTING_OVERRIDES = Object.freeze({
  'electrical_appliances:manufacturer_non_response': {
    primaryId: 'ccpa',
    secondaryId: 'bis',
    reason: 'Consumer non-response or unresolved defect remedy routes primarily to CCPA/NCH alongside BIS product standard oversight.',
  },
  'pressure_lpg_cooking:gas_pressure_hazard': {
    primaryId: 'peso',
    secondaryId: 'bis',
    reason: 'LPG cylinder, valve, and pressure-regulator hazards fall under PESO with BIS IS standards coverage for domestic stoves/cookers.',
  },
  'pressure_lpg_cooking:mechanical_choking_breakage': {
    primaryId: 'bis',
    secondaryId: 'ccpa',
    reason: 'Pressure cooker mechanical/gasket failure maps to BIS IS 2347 Quality Control Order and CCPA.',
  },
  'packaged_food_infant:missing_mark_or_tampered_batch': {
    primaryId: 'fssai',
    secondaryId: 'legal_metrology',
    reason: 'Tampered food batch/best-before stamps involve both FSSAI food safety rules and Legal Metrology Packaged Commodities declarations.',
  },
  'medicines_devices_cosmetics:adverse_medical_cosmetic_event': {
    primaryId: 'cdsco',
    secondaryId: 'ccpa',
    reason: 'Suspected adverse device/medicine/cosmetic events route to CDSCO & IPC PvPI/MvPI surveillance (while clinical care must come from a licensed clinician).',
  },
  'toys_child_helmets:mechanical_choking_breakage': {
    primaryId: 'bis',
    secondaryId: 'morth',
    reason: 'Mandatory BIS Toy (IS 9873) and Helmet (IS 4151) Quality Control Orders apply, with MoRTH recall oversight for rider safety gear.',
  },
  'general_household_ecommerce:manufacturer_non_response': {
    primaryId: 'ccpa',
    secondaryId: 'nch',
    reason: 'Marketplace or manufacturer inaction escalates through CCPA, NCH 1915, and e-Jagriti / e-Daakhil Consumer Commission channels.',
  },
});

/**
 * Routes a household product safety concern by product category, issue type, and jurisdiction.
 * Explicitly separates regulator reporting channels from consumer complaint channels and never
 * diagnoses injuries or declares a product unsafe.
 */
export function routeProductSafetyChannel({
  productCategory = 'electrical_appliances',
  issueType = 'thermal_electrical_hazard',
  jurisdiction = 'All India',
  isECommerce = false,
  manufacturerContacted = false,
} = {}) {
  const category = PRODUCT_CATEGORIES.find((c) => c.id === productCategory) || PRODUCT_CATEGORIES[0];
  const issue = ISSUE_TYPES.find((i) => i.id === issueType) || ISSUE_TYPES[0];
  const override = ISSUE_ROUTING_OVERRIDES[`${category.id}:${issue.id}`];

  const primaryId = override?.primaryId || category.primaryRegulatorId;
  const secondaryId = override?.secondaryId || category.secondaryRegulatorId;

  const primaryRegulator = REGULATORS[primaryId] || REGULATORS.ccpa;
  const secondaryRegulator = REGULATORS[secondaryId] || REGULATORS.ccpa;
  const consumerComplaintChannel = REGULATORS.nch;
  const manufacturerChannel = REGULATORS.manufacturer_nodal;
  const stateCell = jurisdiction !== 'All India' ? STATE_REGULATORY_CELLS[jurisdiction] || null : null;

  const routingReasons = [
    override?.reason ||
      `Category "${category.label}" maps primarily to ${primaryRegulator.shortName} with ${secondaryRegulator.shortName} as statutory backup.`,
    `Observed issue "${issue.label}" determines whether sector safety surveillance or Legal Metrology/CCPA enforcement applies first.`,
  ];
  if (isECommerce) {
    routingReasons.push(
      'Because this item was purchased via an online marketplace, Consumer Protection (E-Commerce) Rules, 2020 require the platform Grievance Officer and seller/importer details alongside the sector regulator.'
    );
  }
  if (!manufacturerContacted) {
    routingReasons.push(
      'Preserving a dated written defect notice to the manufacturer/importer Grievance Officer establishes an evidence trail for NCH 1915, CCPA, or e-Jagriti escalation.'
    );
  }

  const uncertaintyNotes = [
    'Overlap notice: Household products sometimes fall under dual oversight (e.g., BIS/PESO/FSSAI for product safety standards plus Legal Metrology for labelling and CCPA for recalls).',
    'Jurisdiction check: State FDAs, Drug Controllers, and Legal Metrology offices enforce sampling locally even where central BIS/FSSAI/CDSCO standards apply.',
  ];

  return {
    productCategory: category,
    issueType: issue,
    jurisdiction,
    primaryRegulator,
    secondaryRegulator,
    stateRegulatoryCell: stateCell,
    consumerComplaintChannel,
    manufacturerChannel,
    markToInspect: category.markToCheck,
    routingReasons,
    uncertaintyNotes,
    nonDiagnosticBoundary: NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER,
    explicitSubmissionNotice: OFFICIAL_HANDOFF_NOTICE,
  };
}

/**
 * Evaluates evidence readiness across all 5 required areas:
 * model, batch, purchase proof, incident date, and observed defect.
 */
export function evaluateProductSafetyEvidenceReadiness(intake = {}, attachments = []) {
  const safe = createDefaultIntake(intake);
  const completedSet = new Set(Array.isArray(safe.completedChecklistIds) ? safe.completedChecklistIds : []);

  const pillarStatus = {
    model: Boolean(safe.modelNumber.trim()) || completedSet.has('model_identifier'),
    batch: Boolean(safe.batchCode.trim()) || Boolean(safe.mfgOrExpiryDate.trim()) || completedSet.has('batch_lot_serial'),
    purchase:
      Boolean(safe.purchaseDate.trim() && (safe.sellerOrPlatform.trim() || safe.maskedOrderRef.trim())) ||
      completedSet.has('purchase_invoice_masked'),
    incident_date: Boolean(parseIsoCalendarDate(safe.incidentDate)) || completedSet.has('incident_timestamp'),
    observed_defect:
      Boolean(safe.observedDefect.trim().length >= 12) || completedSet.has('observed_defect_factual'),
  };

  const pillars = [
    { id: 'model', label: 'Model / SKU / Standard Mark', ready: pillarStatus.model },
    { id: 'batch', label: 'Batch / Lot / Serial / Expiry', ready: pillarStatus.batch },
    { id: 'purchase', label: 'Purchase Proof & Seller Trace', ready: pillarStatus.purchase },
    { id: 'incident_date', label: 'Incident Date & Context', ready: pillarStatus.incident_date },
    { id: 'observed_defect', label: 'Observed Defect & Sample', ready: pillarStatus.observed_defect },
  ];

  const readyCount = pillars.filter((p) => p.ready).length;
  const requiredChecklistCount = PRODUCT_SAFETY_EVIDENCE_CHECKLIST.filter((i) => i.required).length;
  const checkedRequiredCount = PRODUCT_SAFETY_EVIDENCE_CHECKLIST.filter(
    (i) => i.required && completedSet.has(i.id)
  ).length;

  const missingItems = pillars.filter((p) => !p.ready).map((p) => p.label);
  const readinessScore = Math.round(((readyCount / pillars.length) * 0.65 + (checkedRequiredCount / Math.max(requiredChecklistCount, 1)) * 0.35) * 100);

  return {
    readinessScore,
    pillars,
    readyCount,
    totalPillars: pillars.length,
    checkedCount: completedSet.size,
    totalChecklistItems: PRODUCT_SAFETY_EVIDENCE_CHECKLIST.length,
    attachmentCount: Array.isArray(attachments) ? attachments.length : 0,
    missingItems,
    isReadyForExternalFiling: missingItems.length === 0,
  };
}

/**
 * Evaluates source provenance, staleness, missing fields, and conflicts.
 */
export function evaluateSourceProvenance(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const missingFields = Array.isArray(source.missingFields) ? [...source.missingFields] : [];
  if (!source.authority) missingFields.push('authority');
  if (!source.jurisdiction) missingFields.push('jurisdiction');
  if (!source.publicationDate) missingFields.push('publicationDate');
  if (!source.lastVerifiedAt) missingFields.push('lastVerifiedAt');

  const urlCheck = isOfficialAuthorityUrl(source.url);
  if (!urlCheck.valid) missingFields.push('validOfficialHttpsUrl');

  const uniqueMissing = Array.from(new Set(missingFields));
  const reviewIntervalDays = Number(source.reviewIntervalDays) || VOLATILITY_INTERVALS.medium_volatility;
  const ageDays = source.lastVerifiedAt ? diffDaysIso(source.lastVerifiedAt, referenceDate) : null;
  const isStale = ageDays === null || ageDays > reviewIntervalDays;
  const isApproved = source.reviewStatus === SOURCE_REVIEW_STATES.APPROVED;

  return {
    ...source,
    missingFields: uniqueMissing,
    ageDays,
    reviewIntervalDays,
    isStale,
    isOfficialHttpsUrl: urlCheck.valid,
    isTrustworthyForGuidance: isApproved && !source.hasConflict && uniqueMissing.length === 0 && urlCheck.valid,
  };
}

/**
 * Authority-Sourced Safe-Handling Gate:
 * Returns ONLY safe-handling guidance backed by an approved, non-conflicting official source
 * with a valid official HTTPS URL and publication/verification dates.
 */
export function getAuthoritySourcedSafeHandling({
  productCategory = 'electrical_appliances',
  issueType = '',
  sources = OFFICIAL_SOURCES,
  guidanceList = SAFE_HANDLING_GUIDANCE,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const sourceById = new Map(
    (sources || []).map((s) => [s.id, evaluateSourceProvenance(s, referenceDate)])
  );

  const candidates = (guidanceList || []).filter((entry) => {
    if (entry.productCategory !== productCategory) return false;
    if (issueType && Array.isArray(entry.issueTypes) && entry.issueTypes.length > 0) {
      return entry.issueTypes.includes(issueType) || entry.issueTypes.includes('*');
    }
    return true;
  });

  const verifiedGuidance = [];
  const withheldItems = [];

  for (const entry of candidates) {
    const linkedSource = entry.sourceId ? sourceById.get(entry.sourceId) : null;
    const hasCitation = Boolean(
      entry.authority &&
        entry.officialUrl &&
        entry.publicationDate &&
        entry.lastVerifiedAt &&
        linkedSource &&
        linkedSource.isTrustworthyForGuidance
    );

    if (hasCitation) {
      verifiedGuidance.push({
        ...entry,
        linkedSourceTitle: linkedSource.title,
        isStale: linkedSource.isStale,
      });
    } else {
      withheldItems.push({
        id: entry.id,
        reason: linkedSource
          ? `Withheld because linked source "${linkedSource.id}" is ${linkedSource.reviewStatus}${linkedSource.hasConflict ? ' with unresolved conflict' : ''}.`
          : 'Withheld because no verified official authority source is attached.',
      });
    }
  }

  return {
    verifiedGuidance,
    withheldCount: withheldItems.length,
    withheldItems,
    unavailableNotice:
      verifiedGuidance.length === 0
        ? 'Authority-sourced safe-handling guidance is unavailable or awaiting verification for this product category and issue. Never follow unverified tips; in immediate danger, contact official emergency services (112).'
        : '',
  };
}

/**
 * Matches ONLY verified official recall notices against user product/batch details.
 * Strictly ignores user-submitted incident reports and never certifies a product safe on zero matches.
 */
export function matchOfficialRecallNotices({
  productCategory = 'all',
  productBrand = '',
  modelNumber = '',
  batchCode = '',
  recalls = OFFICIAL_RECALL_NOTICES,
} = {}) {
  const brandNeedle = sanitizePlainText(productBrand, { max: 80, multiline: false }).toLowerCase();
  const modelNeedle = sanitizePlainText(modelNumber, { max: 60, multiline: false }).toLowerCase();
  const batchNeedle = sanitizePlainText(batchCode, { max: 60, multiline: false }).toLowerCase();

  // Strictly enforce separation: ignore anything that is not an approved official recall notice
  const officialPool = (recalls || []).filter(
    (item) =>
      item &&
      item.recordCategory === RECORD_CATEGORIES.OFFICIAL_RECALL_NOTICE &&
      item.recordOrigin !== 'user_incident_report' &&
      item.reviewStatus === SOURCE_REVIEW_STATES.APPROVED
  );

  const matches = [];
  for (const notice of officialPool) {
    if (productCategory !== 'all' && notice.productCategory !== productCategory) continue;
    const matchReasons = [];

    if (
      modelNeedle &&
      Array.isArray(notice.modelPatterns) &&
      notice.modelPatterns.some((p) => p.toLowerCase().includes(modelNeedle) || modelNeedle.includes(p.toLowerCase()))
    ) {
      matchReasons.push(`Model pattern match (${notice.modelPatterns.join(', ')})`);
    }
    if (
      batchNeedle &&
      Array.isArray(notice.batchPatterns) &&
      notice.batchPatterns.some((p) => p.toLowerCase().includes(batchNeedle) || batchNeedle.includes(p.toLowerCase()))
    ) {
      matchReasons.push(`Batch/lot code match (${notice.batchPatterns.join(', ')})`);
    }
    if (brandNeedle && notice.brandPattern && notice.brandPattern.toLowerCase().includes(brandNeedle)) {
      matchReasons.push(`Brand/description similarity (${notice.brandPattern})`);
    }

    const hasIdentifierInput = Boolean(modelNeedle || batchNeedle || brandNeedle);
    if (!hasIdentifierInput || matchReasons.length > 0) {
      matches.push({
        ...notice,
        matchReasons:
          matchReasons.length > 0
            ? matchReasons
            : ['Same product category (no model/batch entered; inspect full notice scope)'],
      });
    }
  }

  return {
    matches,
    checkedOfficialCount: officialPool.length,
    nonClearanceNotice:
      matches.length === 0
        ? 'No matching recall notice was found in this reference dataset. Absence of a recall match does NOT certify that a product is safe or defect-free.'
        : 'Confirm the exact model, manufacturing date, and batch range on the official regulator notice before acting.',
    dataSeparationGuarantee:
      'Recall matching evaluates approved official recall notices only; unverified user incident reports are never included as recall matches.',
  };
}

/**
 * Unified search/filter returning strictly separated Official Recalls, Consumer Complaint Channels,
 * User-Submitted Incident Reports, and Source Provenance records.
 */
export function searchAndFilterProductSafetyRecords({
  filters = createDefaultFilters(),
  sources = OFFICIAL_SOURCES,
  recalls = OFFICIAL_RECALL_NOTICES,
  complaintChannels = CONSUMER_COMPLAINT_CHANNELS,
  userIncidents = COMMUNITY_INCIDENT_OBSERVATIONS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeFilters = createDefaultFilters(filters);
  const query = sanitizePlainText(safeFilters.query, { max: 100, multiline: false }).toLowerCase();

  const matchesCategoryAndJurisdiction = (item) => {
    if (safeFilters.productCategory !== 'all' && item.productCategory && item.productCategory !== safeFilters.productCategory) {
      return false;
    }
    if (
      safeFilters.jurisdiction !== 'all' &&
      item.jurisdiction &&
      item.jurisdiction !== 'All India' &&
      item.jurisdiction !== safeFilters.jurisdiction
    ) {
      return false;
    }
    if (!query) return true;
    const haystack = JSON.stringify(item).toLowerCase();
    return haystack.includes(query);
  };

  const projectedSources = (sources || [])
    .map((s) => evaluateSourceProvenance(s, referenceDate))
    .filter(matchesCategoryAndJurisdiction);

  const officialRecallMatches =
    safeFilters.recordCategory === 'all' || safeFilters.recordCategory === RECORD_CATEGORIES.OFFICIAL_RECALL_NOTICE
      ? (recalls || [])
          .filter((r) => r.recordCategory === RECORD_CATEGORIES.OFFICIAL_RECALL_NOTICE)
          .filter(matchesCategoryAndJurisdiction)
      : [];

  const consumerComplaintChannels =
    safeFilters.recordCategory === 'all' || safeFilters.recordCategory === RECORD_CATEGORIES.CONSUMER_COMPLAINT_CHANNEL
      ? (complaintChannels || []).filter(matchesCategoryAndJurisdiction)
      : [];

  const userIncidentObservations =
    safeFilters.recordCategory === 'all' || safeFilters.recordCategory === RECORD_CATEGORIES.USER_INCIDENT_REPORT
      ? (userIncidents || [])
          .filter((u) => u.recordCategory === RECORD_CATEGORIES.USER_INCIDENT_REPORT)
          .map((u) => ({
            ...u,
            recordOrigin: 'user_incident_report',
            verificationState: u.verificationState || 'unverified_pending_review',
            nonOfficialLabel: 'Unverified User Incident Report (Not an Official Recall)',
          }))
          .filter(matchesCategoryAndJurisdiction)
      : [];

  if (safeFilters.sortBy === 'newest') {
    const byDate = (a, b) => String(b.publicationDate || b.incidentDate || '').localeCompare(String(a.publicationDate || a.incidentDate || ''));
    officialRecallMatches.sort(byDate);
    projectedSources.sort(byDate);
    userIncidentObservations.sort(byDate);
  }

  return {
    officialRecallMatches,
    consumerComplaintChannels,
    userIncidentObservations,
    officialSources: projectedSources,
    totalMatches:
      officialRecallMatches.length +
      consumerComplaintChannels.length +
      userIncidentObservations.length +
      projectedSources.length,
  };
}

/**
 * Validates and creates a normalized private chronology entry.
 */
export function createChronologyEntry(rawEntry = {}, idSeed = '') {
  const occurredAt = sanitizePlainText(rawEntry.occurredAt || '', { max: 20, multiline: false });
  const eventType = VALID_CHRONOLOGY_TYPES.has(rawEntry.eventType) ? rawEntry.eventType : 'defect_observed';
  const channel = sanitizePlainText(rawEntry.channel || '', { max: 120, multiline: false });
  const summary = sanitizePlainText(rawEntry.summary || '', { max: 600, multiline: true });
  const evidenceRef = sanitizePlainText(rawEntry.evidenceRef || '', { max: 120, multiline: false });

  if (!parseIsoCalendarDate(occurredAt)) {
    return { ok: false, error: 'Enter a valid YYYY-MM-DD chronology date.' };
  }
  if (summary.length < 8) {
    return { ok: false, error: 'Enter a factual chronology summary (at least 8 characters).' };
  }
  if (hasForbiddenProductSafetyPII({ occurredAt, channel, summary, evidenceRef })) {
    return {
      ok: false,
      error: 'Remove phone numbers, emails, Aadhaar, PAN, IFSC, or full account/card numbers from chronology entries.',
    };
  }

  const entry = {
    id:
      typeof rawEntry.id === 'string' && rawEntry.id.trim()
        ? sanitizePlainText(rawEntry.id, { max: 40, multiline: false })
        : computeStableId('chr', `${occurredAt}|${eventType}|${summary}|${idSeed}`),
    occurredAt,
    eventType,
    channel,
    summary,
    evidenceRef,
  };

  return { ok: true, entry };
}

export function sortChronologyEntries(entries = []) {
  return [...(Array.isArray(entries) ? entries : [])].sort((a, b) =>
    String(a.occurredAt || '').localeCompare(String(b.occurredAt || ''))
  );
}

/**
 * Deterministic redaction engine for private chronology and export packages.
 */
export function redactProductSafetyText(rawText = '') {
  if (rawText === null || rawText === undefined) return { text: '', redactionCount: 0, redactions: [] };
  let text = String(rawText);
  const redactions = [];

  const applyPattern = (regex, replacementOrFn, category) => {
    text = text.replace(regex, (...args) => {
      redactions.push(category);
      return typeof replacementOrFn === 'function' ? replacementOrFn(...args) : replacementOrFn;
    });
  };

  // Mask personal secrets and standard PII first via shared helper patterns + product-specific patterns
  applyPattern(/\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/g, '[REDACTED_TOKEN]', 'secret_token');
  applyPattern(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]', 'email');
  applyPattern(/(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g, '[REDACTED_PHONE]', 'phone');
  applyPattern(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_AADHAAR]', 'aadhaar');
  applyPattern(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED_PAN]', 'pan');
  applyPattern(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]', 'ifsc');
  applyPattern(/\b(?:Flat|House|Apt|Door|Plot|H\.?No\.?)\s*(?:No\.?|#)?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]', 'street_address');
  applyPattern(/\b\d{8,18}\b/g, (m) => `[REDACTED_NUM-${m.slice(-4)}]`, 'long_number');

  // Defense-in-depth pass with shared minimizeForExternal
  text = minimizeForExternal(text);

  return {
    text,
    redactionCount: redactions.length,
    redactions,
  };
}

/**
 * Builds a complete redacted Markdown + JSON export packet with explicit redaction audit,
 * non-diagnostic notice, record-separation statement, and non-submission disclaimer.
 */
export function buildRedactedProductSafetyExport({
  intake = {},
  chronology = [],
  attachments = [],
  routing = null,
  recallMatchResult = null,
  reviewConfirmed = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeIntake = createDefaultIntake(intake);
  const resolvedRouting =
    routing ||
    routeProductSafetyChannel({
      productCategory: safeIntake.productCategory,
      issueType: safeIntake.issueType,
      jurisdiction: safeIntake.jurisdiction,
      isECommerce: safeIntake.isECommerce,
      manufacturerContacted: safeIntake.manufacturerContacted,
    });
  const recallResult =
    recallMatchResult ||
    matchOfficialRecallNotices({
      productCategory: safeIntake.productCategory,
      productBrand: safeIntake.productBrand,
      modelNumber: safeIntake.modelNumber,
      batchCode: safeIntake.batchCode,
    });
  const readiness = evaluateProductSafetyEvidenceReadiness(safeIntake, attachments);

  let totalRedactions = 0;
  const redactionCategories = new Set();
  const redactField = (val) => {
    const res = redactProductSafetyText(sanitizePlainText(val || '', { max: 1000, multiline: true }));
    totalRedactions += res.redactionCount;
    for (const c of res.redactions) redactionCategories.add(c);
    return res.text;
  };

  const redactedChronology = sortChronologyEntries(chronology).map((entry) => ({
    occurredAt: entry.occurredAt,
    eventType: entry.eventType,
    channel: redactField(entry.channel),
    summary: redactField(entry.summary),
    evidenceRef: redactField(entry.evidenceRef),
  }));

  const redactedIntake = {
    productCategory: resolvedRouting.productCategory.label,
    issueType: resolvedRouting.issueType.label,
    jurisdiction: safeIntake.jurisdiction,
    productBrand: redactField(safeIntake.productBrand) || 'Not specified',
    modelNumber: redactField(safeIntake.modelNumber) || 'Not specified',
    certificationMark: redactField(safeIntake.certificationMark) || 'Not specified',
    batchCode: redactField(safeIntake.batchCode) || 'Not specified',
    mfgOrExpiryDate: redactField(safeIntake.mfgOrExpiryDate) || 'Not specified',
    purchaseDate: safeIntake.purchaseDate || 'Not specified',
    sellerOrPlatform: redactField(safeIntake.sellerOrPlatform) || 'Not specified',
    maskedOrderRef: redactField(safeIntake.maskedOrderRef) || 'Not specified',
    incidentDate: safeIntake.incidentDate || 'Not specified',
    observedDefect: redactField(safeIntake.observedDefect) || 'Not specified',
  };

  const sanitizedAttachments = (attachments || []).map((att) => ({
    displayName: redactField(att.displayName),
    mime: att.mime,
    finalBytes: att.finalBytes,
    sha256: att.sha256,
    metadataRemoved: Array.isArray(att.metadataRemoved) ? [...att.metadataRemoved] : [],
  }));

  const mdLines = [
    '# Consumer Product Safety Incident Preparation Packet (Redacted Export)',
    `Prepared Date: ${referenceDate}`,
    `Readiness Score: ${readiness.readinessScore}% (${readiness.readyCount}/${readiness.totalPillars} core evidence pillars ready)`,
    '',
    '## Statutory & Safety Guardrails',
    `- ${NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER}`,
    `- ${OFFICIAL_HANDOFF_NOTICE}`,
    `- Recall vs Complaint vs Incident Separation: Official recalls (${recallResult.matches.length} candidate notice(s)) are separated from consumer complaint portals and unverified user reports.`,
    '',
    '## Recommended Regulator & Complaint Routing',
    `- Primary Sector Regulator: ${resolvedRouting.primaryRegulator.name} (${resolvedRouting.primaryRegulator.grievancePortalUrl})`,
    `- Secondary / Consumer Regulator: ${resolvedRouting.secondaryRegulator.name} (${resolvedRouting.secondaryRegulator.grievancePortalUrl})`,
    `- Consumer Complaint Channel: ${resolvedRouting.consumerComplaintChannel.name} (${resolvedRouting.consumerComplaintChannel.grievancePortalUrl})`,
    `- Manufacturer / Seller Channel: ${resolvedRouting.manufacturerChannel.name}`,
    '',
    '## Product & Evidence Summary (Redacted)',
    `- Category: ${redactedIntake.productCategory}`,
    `- Issue: ${redactedIntake.issueType}`,
    `- Jurisdiction: ${redactedIntake.jurisdiction}`,
    `- Brand / Model: ${redactedIntake.productBrand} / ${redactedIntake.modelNumber}`,
    `- Standard / Licence Mark: ${redactedIntake.certificationMark}`,
    `- Batch / Lot / Mfg-Expiry: ${redactedIntake.batchCode} | ${redactedIntake.mfgOrExpiryDate}`,
    `- Purchase Date / Seller / Masked Ref: ${redactedIntake.purchaseDate} | ${redactedIntake.sellerOrPlatform} | ${redactedIntake.maskedOrderRef}`,
    `- Incident Date: ${redactedIntake.incidentDate}`,
    `- Observed Defect (Factual): ${redactedIntake.observedDefect}`,
    '',
    '## Private Incident Chronology (Redacted)',
    ...(redactedChronology.length
      ? redactedChronology.map(
          (c, idx) =>
            `${idx + 1}. [${c.occurredAt}] (${c.eventType}) ${c.summary}${c.channel ? ` — Channel: ${c.channel}` : ''}${c.evidenceRef ? ` — Ref: ${c.evidenceRef}` : ''}`
        )
      : ['- No chronology entries recorded yet.']),
    '',
    '## Sanitized Evidence File Index (Device-Local Only)',
    ...(sanitizedAttachments.length
      ? sanitizedAttachments.map(
          (a) => `- ${a.displayName} (${a.mime}, ${a.finalBytes} bytes, sha256:${String(a.sha256 || '').slice(0, 12)})`
        )
      : ['- No local evidence files indexed.']),
    '',
    `Redaction Summary: ${totalRedactions} sensitive pattern(s) masked (${redactionCategories.size ? Array.from(redactionCategories).join(', ') : 'none detected'}).`,
  ];

  const jsonBundle = {
    schema: SCHEMA_VERSION,
    exportedAt: referenceDate,
    reviewConfirmed: Boolean(reviewConfirmed),
    explicitNonSubmission: true,
    nonDiagnosticNotice: NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER,
    officialHandoffNotice: OFFICIAL_HANDOFF_NOTICE,
    routing: {
      primaryRegulator: resolvedRouting.primaryRegulator.id,
      secondaryRegulator: resolvedRouting.secondaryRegulator.id,
      consumerComplaintChannel: resolvedRouting.consumerComplaintChannel.id,
      jurisdiction: resolvedRouting.jurisdiction,
    },
    evidenceReadiness: readiness,
    productAndIncident: redactedIntake,
    chronology: redactedChronology,
    attachments: sanitizedAttachments,
    officialRecallMatchesCount: recallResult.matches.length,
    redactionReport: {
      redactionCount: totalRedactions,
      categoriesMasked: Array.from(redactionCategories),
    },
  };

  return {
    markdownText: mdLines.join('\n'),
    jsonText: JSON.stringify(jsonBundle, null, 2),
    jsonBundle,
    redactionReport: jsonBundle.redactionReport,
    canExport: Boolean(reviewConfirmed),
  };
}

export function validateProductSafetyIntake(intake = {}) {
  const errors = [];
  const safe = createDefaultIntake(intake);

  if (!VALID_CATEGORIES.has(safe.productCategory)) {
    errors.push('Select a valid household product category.');
  }
  if (!VALID_ISSUES.has(safe.issueType)) {
    errors.push('Select a valid safety or compliance issue type.');
  }
  if (safe.incidentDate && !parseIsoCalendarDate(safe.incidentDate)) {
    errors.push('Incident date must use YYYY-MM-DD calendar format.');
  }
  if (safe.purchaseDate && !parseIsoCalendarDate(safe.purchaseDate)) {
    errors.push('Purchase date must use YYYY-MM-DD calendar format.');
  }
  if (hasForbiddenProductSafetyPII(safe)) {
    errors.push('Remove phone numbers, emails, Aadhaar, PAN, IFSC, or full bank/card numbers before saving.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitizedIntake: safe,
  };
}

export async function validateAndPrepareEvidenceFile(
  fileSpec,
  existingAttachments = [],
  { encoder = null, policy = DEFAULT_POLICY } = {}
) {
  const batch = createAttachmentBatch({ policy, encoder });
  const result = await batch.add(fileSpec);
  if (!result.ok) {
    return {
      ok: false,
      error: result.error?.message || 'File validation failed.',
      fix: result.error?.fix || '',
      code: result.error?.code || 'invalid_input',
    };
  }
  const accepted = result.attachment;
  if ((existingAttachments || []).some((a) => a.sha256 && a.sha256 === accepted.sha256)) {
    return {
      ok: false,
      error: 'This file is already attached.',
      fix: 'Nothing to do. Duplicate evidence files are skipped.',
      code: 'duplicate',
    };
  }
  return {
    ok: true,
    attachment: {
      id: accepted.id,
      displayName: accepted.displayName,
      mime: accepted.mime,
      finalBytes: accepted.finalBytes,
      sha256: accepted.sha256,
      metadataRemoved: accepted.metadata?.removed || [],
      gpsFound: Boolean(accepted.metadata?.gpsFound),
      residualRiskNotice:
        'EXIF, GPS, XMP, IPTC, and PDF /Info fields stripped locally. Visually mask personal text/numbers in pixels before external submission.',
      preparedAt: accepted.preparedAt || new Date().toISOString(),
    },
  };
}

export function migrateProductSafetyState(rawState) {
  const base = rawState && typeof rawState === 'object' ? rawState : {};
  const intake = createDefaultIntake(base.intake || {});
  const chronology = Array.isArray(base.chronology)
    ? base.chronology.filter((c) => c && typeof c.occurredAt === 'string' && typeof c.summary === 'string')
    : [];
  const attachments = Array.isArray(base.attachments)
    ? base.attachments.map((att) => ({
        id: att.id || computeStableId('att', `${att.displayName || 'file'}|${att.sha256 || ''}`),
        displayName: sanitizePlainText(att.displayName || 'evidence-file', { max: 120, multiline: false }),
        mime: att.mime || 'application/octet-stream',
        finalBytes: Number(att.finalBytes) || 0,
        sha256: att.sha256 || '',
        metadataRemoved: Array.isArray(att.metadataRemoved) ? [...att.metadataRemoved] : [],
        residualRiskNotice: att.residualRiskNotice || '',
        preparedAt: att.preparedAt || '',
      }))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: base.actorId || null,
    consentGranted: Boolean(base.consentGranted),
    lowBandwidthMode: Boolean(base.lowBandwidthMode),
    plainLanguageMode: Boolean(base.plainLanguageMode),
    intake,
    chronology: sortChronologyEntries(chronology),
    attachments,
    updatedAt: base.updatedAt || null,
  };
}

export function rollbackProductSafetyState(v1State) {
  const normalized = migrateProductSafetyState(v1State);
  return {
    schemaVersion: 'chs-product-safety/v0',
    actorId: normalized.actorId,
    consentGranted: normalized.consentGranted,
    intake: normalized.intake,
    chronology: normalized.chronology,
    attachments: normalized.attachments,
    updatedAt: normalized.updatedAt,
  };
}

export function projectPublicSources(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  return (sources || [])
    .filter((s) => s.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED && s.reviewStatus !== SOURCE_REVIEW_STATES.RETIRED)
    .map((s) => evaluateSourceProvenance(s, referenceDate));
}

export function projectPublicIncidents(incidents = COMMUNITY_INCIDENT_OBSERVATIONS) {
  return (incidents || [])
    .filter((i) => i.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED && i.reviewStatus !== SOURCE_REVIEW_STATES.RETIRED)
    .map((i) => ({
      id: i.id,
      recordCategory: RECORD_CATEGORIES.USER_INCIDENT_REPORT,
      recordOrigin: 'user_incident_report',
      verificationState: i.verificationState || 'unverified_pending_review',
      reviewStatus: i.reviewStatus,
      bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
      productCategory: i.productCategory,
      issueType: i.issueType,
      jurisdiction: i.jurisdiction,
      modelHint: i.modelHint,
      batchHint: i.batchHint,
      incidentDate: i.incidentDate,
      summary: i.summary,
      createdAt: i.createdAt,
    }));
}

export function computeRecordFingerprint(payload) {
  return sha256SyncHex(JSON.stringify(payload));
}

/**
 * Source, Jurisdiction & Community Incident Governance Engine (#4902).
 */
export function createSourceGovernanceEngine({
  initialSources = OFFICIAL_SOURCES,
  initialIncidents = COMMUNITY_INCIDENT_OBSERVATIONS,
  initialSubmissions = [],
  initialAudit = [],
  enforceClientPermission = false,
} = {}) {
  const sources = new Map(initialSources.map((s) => [s.id, structuredClone(s)]));
  const incidents = new Map(initialIncidents.map((i) => [i.id, structuredClone(i)]));
  const submissions = new Map(initialSubmissions.map((sub) => [sub.id, structuredClone(sub)]));
  const auditLog = [...initialAudit];

  function assertModerator(actor, permissionName) {
    if (enforceClientPermission) {
      requirePermission(permissionName);
    }
    const role = typeof actor?.role === 'string' ? actor.role.trim().toLowerCase() : '';
    if (!actor || !ALLOWED_MODERATION_ROLES.has(role)) {
      const err = new Error('Reviewer or admin permission required.');
      err.code = 'FORBIDDEN';
      err.status = 403;
      throw err;
    }
    return role;
  }

  function appendAuditEntry({ actorId, actorRole, action, targetKind, targetId, fromStatus, toStatus, reason, timestamp }) {
    const prevHash = auditLog.length ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const body = {
      id: computeStableId('aud', `${prevHash}|${targetKind}|${targetId}|${toStatus}|${timestamp}`),
      timestamp,
      actorRef: actorId ? computeStableId('mod', String(actorId)) : 'mod-system',
      actorRole,
      action,
      targetKind,
      targetId,
      fromStatus: fromStatus || null,
      toStatus,
      reason: sanitizePlainText(reason || '', { max: 300, multiline: false }),
      prevHash,
    };
    body.entryHash = sha256SyncHex(JSON.stringify(body));
    auditLog.push(body);
    return body;
  }

  return {
    getSources() {
      return Array.from(sources.values());
    },
    getIncidents() {
      return Array.from(incidents.values());
    },
    getSubmissions() {
      return Array.from(submissions.values());
    },
    getReviewQueue(actor) {
      assertModerator(actor, 'productSafety.review');
      return {
        sources: Array.from(sources.values()),
        incidents: Array.from(incidents.values()),
        submissions: Array.from(submissions.values()),
      };
    },
    getAuditLog(actor) {
      assertModerator(actor, 'productSafety.audit');
      return [...auditLog];
    },
    submitSourceFlag(rawSubmission = {}, { timestamp = new Date().toISOString() } = {}) {
      if (hasForbiddenProductSafetyPII(rawSubmission)) {
        return { ok: false, status: 400, error: 'Personal data or credentials are not permitted in source flags.' };
      }
      const sourceId = sanitizePlainText(rawSubmission.sourceId || '', { max: 80, multiline: false });
      const flagType = sanitizePlainText(rawSubmission.flagType || 'stale_or_broken_link', { max: 40, multiline: false });
      const details = sanitizePlainText(rawSubmission.details || '', { max: 600, multiline: true });
      const proposedUrl = rawSubmission.proposedUrl ? safeHttpUrl(rawSubmission.proposedUrl) : '';
      if (!sourceId || details.length < 10) {
        return { ok: false, status: 400, error: 'Provide sourceId and clear review details (>= 10 chars).' };
      }
      const id = computeStableId('sub', `${sourceId}|${flagType}|${details}|${timestamp}`);
      if (submissions.has(id)) {
        return { ok: false, status: 409, error: 'Duplicate source review flag already queued.' };
      }
      const submission = {
        id,
        sourceId,
        flagType,
        details,
        proposedUrl,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        createdAt: timestamp,
      };
      submissions.set(id, submission);
      return { ok: true, status: 201, submission };
    },
    submitUserIncidentReport(rawIncident = {}, { timestamp = new Date().toISOString() } = {}) {
      if (hasForbiddenProductSafetyPII(rawIncident)) {
        return { ok: false, status: 400, error: 'Remove personal identifiers, phones, emails, or account numbers.' };
      }
      const summary = sanitizePlainText(rawIncident.summary || '', { max: 600, multiline: true });
      if (containsDiagnosticOrUnsafeDeclaration(summary)) {
        return {
          ok: false,
          status: 400,
          error: 'Describe only factual product observations; medical diagnoses or legal safety verdicts are blocked.',
        };
      }
      if (!VALID_CATEGORIES.has(rawIncident.productCategory) || summary.length < 15) {
        return { ok: false, status: 400, error: 'Select a valid product category and describe observed details (>= 15 chars).' };
      }
      const incidentDate = parseIsoCalendarDate(rawIncident.incidentDate) ? rawIncident.incidentDate : DEFAULT_REFERENCE_DATE;
      const modelHint = sanitizePlainText(rawIncident.modelHint || 'Unspecified model', { max: 80, multiline: false });
      const batchHint = sanitizePlainText(rawIncident.batchHint || 'Not specified', { max: 80, multiline: false });
      const jurisdiction = sanitizePlainText(rawIncident.jurisdiction || 'All India', { max: 40, multiline: false });
      const issueType = VALID_ISSUES.has(rawIncident.issueType) ? rawIncident.issueType : 'thermal_electrical_hazard';

      const id = computeStableId('inc', `${rawIncident.productCategory}|${modelHint}|${incidentDate}|${summary}`);
      if (incidents.has(id)) {
        return { ok: false, status: 409, error: 'Identical incident observation already queued for review.' };
      }
      const entry = {
        id,
        recordCategory: RECORD_CATEGORIES.USER_INCIDENT_REPORT,
        recordOrigin: 'user_incident_report',
        verificationState: 'unverified_pending_review',
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        productCategory: rawIncident.productCategory,
        issueType,
        jurisdiction,
        modelHint,
        batchHint,
        incidentDate,
        summary,
        createdAt: timestamp,
      };
      incidents.set(id, entry);
      return { ok: true, status: 201, incident: entry };
    },
    moderateItem(actor, { targetKind, targetId, decision, reason, timestamp = new Date().toISOString() } = {}) {
      const actorRole = assertModerator(actor, 'productSafety.review');
      if (!VALID_REVIEW_STATES.has(decision)) {
        return { ok: false, status: 400, error: 'Invalid review decision status.' };
      }
      const cleanReason = sanitizePlainText(reason || '', { max: 300, multiline: false });
      if (cleanReason.length < 5) {
        return { ok: false, status: 400, error: 'Provide a neutral review reason (at least 5 characters).' };
      }

      const map =
        targetKind === 'source'
          ? sources
          : targetKind === 'incident'
            ? incidents
            : targetKind === 'submission'
              ? submissions
              : null;
      if (!map) return { ok: false, status: 400, error: 'Unsupported moderation targetKind.' };

      const target = map.get(targetId);
      if (!target) return { ok: false, status: 404, error: 'Target item not found.' };

      if (decision === SOURCE_REVIEW_STATES.APPROVED && targetKind === 'source') {
        const prov = evaluateSourceProvenance(target);
        if (prov.hasConflict || prov.missingFields.length > 0) {
          return {
            ok: false,
            status: 409,
            code: 'CONFLICT_OR_INCOMPLETE',
            error: 'Cannot approve a source with unresolved conflicts or missing provenance fields.',
          };
        }
      }

      const fromStatus = target.reviewStatus;
      const updated = {
        ...target,
        reviewStatus: decision,
        reviewedAt: timestamp,
        reviewReason: cleanReason,
        ...(targetKind === 'incident' && decision === SOURCE_REVIEW_STATES.APPROVED
          ? { verificationState: 'verified_citizen_report' }
          : {}),
      };
      map.set(targetId, updated);
      const auditEntry = appendAuditEntry({
        actorId: actor.id,
        actorRole,
        action: `moderate_${targetKind}`,
        targetKind,
        targetId,
        fromStatus,
        toStatus: decision,
        reason: cleanReason,
        timestamp,
      });

      return { ok: true, status: 200, item: updated, auditEntry };
    },
    appealDecision(actor, { targetKind, targetId, rationale, timestamp = new Date().toISOString() } = {}) {
      if (!actor?.id) return { ok: false, status: 401, error: 'Sign in required to file an appeal.' };
      if (hasForbiddenProductSafetyPII(rationale)) {
        return { ok: false, status: 400, error: 'Remove personal data from appeal rationale.' };
      }
      const cleanRationale = sanitizePlainText(rationale || '', { max: 400, multiline: false });
      if (cleanRationale.length < 10) {
        return { ok: false, status: 400, error: 'Provide an appeal rationale (>= 10 characters).' };
      }
      const map = targetKind === 'incident' ? incidents : targetKind === 'submission' ? submissions : null;
      if (!map) return { ok: false, status: 400, error: 'Appeals apply to incident or submission records.' };
      const target = map.get(targetId);
      if (!target) return { ok: false, status: 404, error: 'Record not found.' };
      if (
        target.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED &&
        target.reviewStatus !== SOURCE_REVIEW_STATES.NEEDS_CORRECTION
      ) {
        return { ok: false, status: 409, error: 'Only rejected or needs_correction items can be appealed.' };
      }
      const fromStatus = target.reviewStatus;
      const updated = {
        ...target,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        appealReason: cleanRationale,
        appealedAt: timestamp,
      };
      map.set(targetId, updated);
      const auditEntry = appendAuditEntry({
        actorId: actor.id,
        actorRole: actor.role || 'citizen',
        action: `appeal_${targetKind}`,
        targetKind,
        targetId,
        fromStatus,
        toStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        reason: cleanRationale,
        timestamp,
      });
      return { ok: true, status: 200, item: updated, auditEntry };
    },
  };
}
