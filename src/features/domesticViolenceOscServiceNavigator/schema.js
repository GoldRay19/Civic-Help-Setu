/**
 * @file schema.js
 * @description Strict calendar date validation, domain enums, source record validation,
 * and citizen/administrator input validation for Issue #7291.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const MAX_LOCAL_NOTE_LENGTH = 240;

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi']);

export const DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'missing',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const AUTHORITY_TIERS = Object.freeze([
  'emergency',
  'central',
  'state',
  'district',
  'legal_aid',
  'shelter',
]);

export const URGENCY_LEVELS = Object.freeze([
  { id: 'immediate_danger', labelEn: 'Immediate danger right now', labelHi: 'अभी तत्काल खतरा' },
  { id: 'urgent_24_72h', labelEn: 'Urgent support needed (next 24–72 hours)', labelHi: 'तत्काल सहायता आवश्यक (अगले 24–72 घंटे)' },
  { id: 'planning_or_info', labelEn: 'Confidential planning & information', labelHi: 'गोपनीय योजना एवं जानकारी' },
]);

export const CALLER_CONTEXTS = Object.freeze([
  { id: 'self_adult_woman', labelEn: 'Adult woman seeking support for herself', labelHi: 'स्वयं के लिए सहायता चाहने वाली वयस्क महिला' },
  { id: 'minor_or_with_children', labelEn: 'Involves a minor (under 18) or dependent children', labelHi: 'नाबालिग (18 वर्ष से कम) या आश्रित बच्चे शामिल' },
  { id: 'trusted_supporter', labelEn: 'Trusted friend, family member, or frontline worker', labelHi: 'विश्वसनीय मित्र, परिजन या फ्रंटलाइन कार्यकर्ता' },
]);

export const SUPPORT_NEEDS = Object.freeze([
  { id: 'one_stop_centre', labelEn: 'Sakhi One Stop Centre (integrated crisis support)', labelHi: 'सखी वन स्टॉप सेंटर (एकीकृत संकट सहायता)' },
  { id: 'emergency_shelter', labelEn: 'Temporary or medium-term shelter', labelHi: 'अस्थायी या मध्यम अवधि का आश्रय' },
  { id: 'medical_aid', labelEn: 'Medical care & medico-legal assistance', labelHi: 'चिकित्सा सहायता एवं मेडिको-लीगल सहयोग' },
  { id: 'protection_order', labelEn: 'PWDVA Protection Officer & court order pathway', labelHi: 'PWDVA संरक्षण अधिकारी एवं न्यायालय आदेश मार्ग' },
  { id: 'legal_aid', labelEn: 'Free legal aid (NALSA / SLSA / DLSA)', labelHi: 'निःशुल्क कानूनी सहायता (NALSA / SLSA / DLSA)' },
  { id: 'police_safety', labelEn: 'Police safety, Zero FIR & emergency rescue', labelHi: 'पुलिस सुरक्षा, ज़ीरो FIR एवं आपातकालीन बचाव' },
  { id: 'cyber_harassment', labelEn: 'Online abuse, stalking, or digital harassment', labelHi: 'ऑनलाइन उत्पीड़न, पीछा करना या डिजिटल दुर्व्यवहार' },
]);

export const AREA_TYPES = Object.freeze([
  { id: 'urban_district_hq', labelEn: 'Urban / District headquarters', labelHi: 'शहरी / जिला मुख्यालय' },
  { id: 'rural_or_block', labelEn: 'Rural / Block / Remote area', labelHi: 'ग्रामीण / ब्लॉक / दूरस्थ क्षेत्र' },
  { id: 'prefer_not_to_say', labelEn: 'Prefer not to say', labelHi: 'बताना नहीं चाहते' },
]);

export const EVIDENCE_RISK_OPTIONS = Object.freeze([
  { id: 'safe_to_copy', labelEn: 'Safe to keep copies externally', labelHi: 'बाहर प्रतियां रखना सुरक्षित है' },
  { id: 'shared_device_risk', labelEn: 'Shared phone/device — do not save locally', labelHi: 'साझा फ़ोन/उपकरण — स्थानीय रूप से सेव न करें' },
  { id: 'unsure', labelEn: 'Unsure about safety', labelHi: 'सुरक्षा के बारे में अनिश्चित' },
]);

export const WORKFLOW_TABS = Object.freeze([
  'route',
  'pathways',
  'checklist',
  'availability',
  'sources',
  'safety',
  'admin',
]);

/**
 * Validates strict ISO-8601 calendar dates (YYYY-MM-DD), rejecting impossible
 * dates such as 2026-02-30 or 2026-13-01.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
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

/**
 * Calculates calendar-day difference (referenceDate - earlierDate).
 * Returns null if either date is invalid.
 * @param {string} earlierDate
 * @param {string} [referenceDate]
 * @returns {number | null}
 */
export function daysBetweenIsoDates(earlierDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(earlierDate) || !isValidIsoDate(referenceDate)) return null;
  const [ey, em, ed] = earlierDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const earlierUtc = Date.UTC(ey, em - 1, ed);
  const refUtc = Date.UTC(ry, rm - 1, rd);
  return Math.floor((refUtc - earlierUtc) / 86400000);
}

/**
 * Validates citizen intake selections (no narratives or identifying text allowed).
 * @param {object} intake
 * @param {readonly string[]} validStateIds
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateIntakeSelection(intake, validStateIds = []) {
  const errors = {};
  if (!intake || typeof intake !== 'object') {
    return { valid: false, errors: { form: 'Intake selections are required.' } };
  }

  if (!intake.stateId || !validStateIds.includes(intake.stateId)) {
    errors.stateId = 'Select a valid State / Union Territory (or Central Fallback).';
  }

  const validUrgencies = URGENCY_LEVELS.map((item) => item.id);
  if (!validUrgencies.includes(intake.urgency)) {
    errors.urgency = 'Select your current urgency level.';
  }

  const validContexts = CALLER_CONTEXTS.map((item) => item.id);
  if (!validContexts.includes(intake.callerContext)) {
    errors.callerContext = 'Select who is seeking support.';
  }

  const validAreaTypes = AREA_TYPES.map((item) => item.id);
  if (intake.areaType && !validAreaTypes.includes(intake.areaType)) {
    errors.areaType = 'Select a valid area type.';
  }

  const validNeeds = new Set(SUPPORT_NEEDS.map((item) => item.id));
  if (!Array.isArray(intake.supportNeeds) || intake.supportNeeds.length === 0) {
    errors.supportNeeds = 'Select at least one support pathway to review.';
  } else if (intake.supportNeeds.some((id) => !validNeeds.has(id))) {
    errors.supportNeeds = 'One or more selected support needs are invalid.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a source record schema for catalog integrity and admin drafts.
 * Note: URL allowlist checks are performed separately via privacy.js.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceRecordShape(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Source record must be a JSON object.'] };
  }

  const requiredStrings = ['id', 'title', 'authority', 'jurisdiction', 'ruleVersion'];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing or empty required field: "${field}".`);
    }
  }

  if (typeof record.id === 'string' && !/^[a-z0-9-]+$/.test(record.id.trim())) {
    errors.push('Field "id" must use lowercase letters, numbers, and hyphens only.');
  }

  if (!DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`Field "dataStatus" must be one of: ${DATA_STATUSES.join(', ')}.`);
  }

  if (record.dataKind && !DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Field "dataKind" must be one of: ${DATA_KINDS.join(', ')}.`);
  }

  if (record.tier && !AUTHORITY_TIERS.includes(record.tier)) {
    errors.push(`Field "tier" must be one of: ${AUTHORITY_TIERS.join(', ')}.`);
  }

  if (record.lastVerifiedDate !== '' && record.lastVerifiedDate !== null && record.lastVerifiedDate !== undefined) {
    if (!isValidIsoDate(record.lastVerifiedDate)) {
      errors.push('Field "lastVerifiedDate" must be a valid calendar date in YYYY-MM-DD format.');
    }
  } else if (record.dataStatus === 'verified') {
    errors.push('A source marked "verified" must include a valid "lastVerifiedDate" (YYYY-MM-DD).');
  }

  if (record.dataStatus === 'verified' && (typeof record.url !== 'string' || !record.url.trim())) {
    errors.push('A source marked "verified" must include an official HTTPS URL.');
  }

  if (record.dataStatus === 'unavailable' && typeof record.url === 'string' && record.url.trim()) {
    errors.push('A source marked "unavailable" should leave "url" blank rather than guessing a link.');
  }

  return { valid: errors.length === 0, errors };
}
