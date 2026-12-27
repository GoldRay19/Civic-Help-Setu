/**
 * Schema, constants, multilingual fisheries terminology, validators, and
 * normalization helpers for the Fisheries Landing Centre Ice, Auction &
 * Cold-Chain Facility Status Directory (Issue #6204).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_STALE_AFTER_DAYS = 30;
export const DEFAULT_COLD_CHAIN_STALE_DAYS = 30;

export const FACILITY_CATEGORIES = Object.freeze({
  ICE_PLANT: 'ice_plant',
  AUCTION_HALL: 'auction_hall',
  COLD_STORAGE: 'cold_storage',
  SANITATION: 'sanitation',
  DRINKING_WATER: 'drinking_water',
  ACCESSIBILITY: 'accessibility',
});

export const FACILITY_CATEGORY_ORDER = Object.freeze([
  FACILITY_CATEGORIES.ICE_PLANT,
  FACILITY_CATEGORIES.AUCTION_HALL,
  FACILITY_CATEGORIES.COLD_STORAGE,
  FACILITY_CATEGORIES.SANITATION,
  FACILITY_CATEGORIES.DRINKING_WATER,
  FACILITY_CATEGORIES.ACCESSIBILITY,
]);

export const FACILITY_STATUS = Object.freeze({
  OPEN: 'open',
  LIMITED: 'limited',
  CLOSED: 'closed',
  MAINTENANCE: 'maintenance',
  UNVERIFIED: 'unverified',
  UNKNOWN: 'unknown',
});

export const SOURCE_LAYERS = Object.freeze({
  OFFICIAL_RECORD: 'official_record',
  EDITORIAL_EXPLANATION: 'editorial_explanation',
  PRIVATE_VENDOR: 'private_vendor',
  COMMUNITY_REPORT: 'community_report',
});

export const ISSUE_CATEGORIES = Object.freeze({
  BROKEN_ICE_MACHINE: 'broken_ice_machine',
  UNSAFE_AUCTION_FLOOR: 'unsafe_auction_floor',
  SANITATION_FAILURE: 'sanitation_failure',
  DRINKING_WATER_ISSUE: 'drinking_water_issue',
  ACCESSIBILITY_BARRIER: 'accessibility_barrier',
  COLD_STORAGE_FAULT: 'cold_storage_fault',
  OTHER_FACILITY_ISSUE: 'other_facility_issue',
});

export const ISSUE_ROUTING_AUTHORITY = Object.freeze({
  FISHERIES_DEPARTMENT: 'fisheries_department',
  LOCAL_BODY: 'local_body',
  HARBOUR_MANAGEMENT: 'harbour_management',
});

export const STEWARD_ROLES = Object.freeze({
  VIEWER: 'viewer',
  DATA_STEWARD: 'data_steward',
  DISTRICT_MODERATOR: 'district_moderator',
});

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'or', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ' },
]);

export const MULTILINGUAL_TERMS = Object.freeze({
  en: {
    landingCentre: 'Landing centre',
    icePlant: 'Ice plant',
    auctionHall: 'Auction hall',
    coldStorage: 'Cold storage',
    sanitation: 'Sanitation & toilets',
    drinkingWater: 'Safe drinking water',
    accessibility: 'Worker accessibility',
    maintenanceNotice: 'Maintenance notice',
    statusOpen: 'Open',
    statusLimited: 'Limited',
    statusClosed: 'Closed',
    statusMaintenance: 'Under maintenance',
    statusUnverified: 'Unverified',
    statusUnknown: 'Not published',
    publicFact: 'Public facility fact',
    privateVendor: 'Private vendor listing',
    staleAlert: 'Stale record',
    conflictAlert: 'Conflicting status',
    reportIssue: 'Report facility issue',
  },
  hi: {
    landingCentre: 'मत्स्य उतरने का केंद्र (लैंडिंग सेंटर)',
    icePlant: 'बर्फ संयंत्र (आइस प्लांट)',
    auctionHall: 'नीलामी हॉल',
    coldStorage: 'कोल्ड स्टोरेज (शीतगृह)',
    sanitation: 'स्वच्छता और शौचालय',
    drinkingWater: 'सुरक्षित पेयजल',
    accessibility: 'श्रमिक सुगमता (रैंप/पहुंच)',
    maintenanceNotice: 'रखरखाव सूचना',
    statusOpen: 'चालू',
    statusLimited: 'सीमित सेवा',
    statusClosed: 'बंद',
    statusMaintenance: 'रखरखाव में',
    statusUnverified: 'असत्यापित',
    statusUnknown: 'प्रकाशित नहीं',
    publicFact: 'सार्वजनिक सुविधा तथ्य',
    privateVendor: 'निजी विक्रेता सूची',
    staleAlert: 'पुराना रिकॉर्ड',
    conflictAlert: 'परस्पर विरोधी स्थिति',
    reportIssue: 'सुविधा समस्या दर्ज करें',
  },
  ta: {
    landingCentre: 'மீன் இறங்குதளம்',
    icePlant: 'ஐஸ் ஆலை',
    auctionHall: 'ஏலக் கூடம்',
    coldStorage: 'குளிர்பதனக் கிடங்கு',
    sanitation: 'சுகாதாரம் மற்றும் கழிப்பறை',
    drinkingWater: 'பாதுகாப்பான குடிநீர்',
    accessibility: 'தொழிலாளர் அணுகல்தன்மை',
    maintenanceNotice: 'பராமரிப்பு அறிவிப்பு',
    statusOpen: 'செயல்பாட்டில்',
    statusLimited: 'வரையறுக்கப்பட்டது',
    statusClosed: 'மூடப்பட்டுள்ளது',
    statusMaintenance: 'பராமரிப்பில்',
    statusUnverified: 'சரிபார்க்கப்படாதது',
    statusUnknown: 'வெளியிடப்படவில்லை',
    publicFact: 'பொது வசதி தகவல்',
    privateVendor: 'தனியார் விற்பனையாளர் பட்டியல்',
    staleAlert: 'பழைய பதிவு',
    conflictAlert: 'முரண்படும் நிலை',
    reportIssue: 'வசதி புகார் பதிவு',
  },
  ml: {
    landingCentre: 'ഫിഷ് ലാൻഡിംഗ് സെന്റർ',
    icePlant: 'ഐസ് പ്ലാന്റ്',
    auctionHall: 'ലേല ഹാൾ',
    coldStorage: 'കോൾഡ് സ്റ്റോറേജ്',
    sanitation: 'ശുചിത്വവും ടോയ്‌ലറ്റുകളും',
    drinkingWater: 'ശുദ്ധജലം',
    accessibility: 'തൊഴിലാളി സൗഹൃദ പ്രവേശനം',
    maintenanceNotice: 'അറ്റകുറ്റപ്പണി അറിയിപ്പ്',
    statusOpen: 'തുറന്നിരിക്കുന്നു',
    statusLimited: 'പരിമിതമാണ്',
    statusClosed: 'അടച്ചിരിക്കുന്നു',
    statusMaintenance: 'അറ്റകുറ്റപ്പണിയിൽ',
    statusUnverified: 'സ്ഥിരീകരിക്കാത്തത്',
    statusUnknown: 'പ്രസിദ്ധീകരിച്ചിട്ടില്ല',
    publicFact: 'പൊതു സൗകര്യ വിവരം',
    privateVendor: 'സ്വകാര്യ വിതരണ പട്ടിക',
    staleAlert: 'പഴയ വിവരം',
    conflictAlert: 'വൈരുദ്ധ്യമുള്ള നില',
    reportIssue: 'സൗകര്യ പ്രശ്നം അറിയിക്കുക',
  },
  bn: {
    landingCentre: 'মৎস্য অবতরণ কেন্দ্র',
    icePlant: 'বরফ কল (আইস প্ল্যান্ট)',
    auctionHall: 'নিলাম ঘর',
    coldStorage: 'হিমঘর (কোল্ড স্টোরেজ)',
    sanitation: 'স্যানিটেশন ও শৌচালয়',
    drinkingWater: 'নিরাপদ পানীয় জল',
    accessibility: 'শ্রমিক প্রবেশাধিকার',
    maintenanceNotice: 'রক্ষণাবেক্ষণ বিজ্ঞপ্তি',
    statusOpen: 'খোলা',
    statusLimited: 'সীমিত পরিষেবা',
    statusClosed: 'বন্ধ',
    statusMaintenance: 'রক্ষণাবেক্ষণে',
    statusUnverified: 'অযাচাইকৃত',
    statusUnknown: 'প্রকাশিত নয়',
    publicFact: 'সরকারি সুবিধা তথ্য',
    privateVendor: 'বেসরকারি বিক্রেতা তালিকা',
    staleAlert: 'পুরোনো তথ্য',
    conflictAlert: 'বিরোধপূর্ণ অবস্থা',
    reportIssue: 'সমস্যা জানান',
  },
  or: {
    landingCentre: 'ମାଛ ଅବତରଣ କେନ୍ଦ୍ର',
    icePlant: 'ବରଫ କଳ',
    auctionHall: 'ନିଲାମ ଘର',
    coldStorage: 'ଶୀତଳ ଭଣ୍ଡାର',
    sanitation: 'ପରିମଳ ଓ ଶୌଚାଳୟ',
    drinkingWater: 'ନିରାପଦ ପାନୀୟ ଜଳ',
    accessibility: 'ଶ୍ରମିକ ସୁଗମତା',
    maintenanceNotice: 'ରକ୍ଷଣାବେକ୍ଷଣ ସୂଚନା',
    statusOpen: 'ଖୋଲା',
    statusLimited: 'ସୀମିତ',
    statusClosed: 'ବନ୍ଦ',
    statusMaintenance: 'ରକ୍ଷଣାବେକ୍ଷଣରେ',
    statusUnverified: 'ଅସତ୍ୟାପିତ',
    statusUnknown: 'ପ୍ରକାଶିତ ନୁହେଁ',
    publicFact: 'ସରକାରୀ ସୁବିଧା ତଥ୍ୟ',
    privateVendor: 'ବେସରକାରୀ ବିକ୍ରେତା ତାଲିକା',
    staleAlert: 'ପୁରୁଣା ତଥ୍ୟ',
    conflictAlert: 'ବିରୋଧାଭାସୀ ସ୍ଥିତି',
    reportIssue: 'ସୁବିଧା ଅଭିଯୋଗ',
  },
});

export const CATEGORY_TERM_KEYS = Object.freeze({
  [FACILITY_CATEGORIES.ICE_PLANT]: 'icePlant',
  [FACILITY_CATEGORIES.AUCTION_HALL]: 'auctionHall',
  [FACILITY_CATEGORIES.COLD_STORAGE]: 'coldStorage',
  [FACILITY_CATEGORIES.SANITATION]: 'sanitation',
  [FACILITY_CATEGORIES.DRINKING_WATER]: 'drinkingWater',
  [FACILITY_CATEGORIES.ACCESSIBILITY]: 'accessibility',
});

export const STATUS_TERM_KEYS = Object.freeze({
  [FACILITY_STATUS.OPEN]: 'statusOpen',
  [FACILITY_STATUS.LIMITED]: 'statusLimited',
  [FACILITY_STATUS.CLOSED]: 'statusClosed',
  [FACILITY_STATUS.MAINTENANCE]: 'statusMaintenance',
  [FACILITY_STATUS.UNVERIFIED]: 'statusUnverified',
  [FACILITY_STATUS.UNKNOWN]: 'statusUnknown',
});

export const PROHIBITED_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'otp',
  'password',
  'bankAccount',
  'ifsc',
  'biometric',
  'medicalDiagnosis',
  'personalPhone',
  'homeAddress',
  'vesselRegistrationPrivate',
]);

const OFFICIAL_HOST_PATTERN = /\.(gov\.in|nic\.in)$/i;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Retrieve localized fisheries terms, falling back cleanly to English.
 * @param {string} langCode
 * @returns {Record<string, string>}
 */
export function getLocalizedTerms(langCode = 'en') {
  const code = typeof langCode === 'string' ? langCode.trim().toLowerCase() : 'en';
  return MULTILINGUAL_TERMS[code] || MULTILINGUAL_TERMS.en;
}

/**
 * Strictly parse a YYYY-MM-DD calendar date (UTC midnight) rejecting rollover dates like 2026-02-30.
 * @param {unknown} value
 * @returns {Date | null}
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Compute whole-day difference (end - start) in UTC calendar days.
 * Returns null if either input is not a valid YYYY-MM-DD date.
 */
export function daysBetweenIsoDates(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

/**
 * Validate whether a URL is a safe HTTPS URL.
 * When requireOfficialDomain is true, host must end with .gov.in or .nic.in.
 */
export function validateSourceUrl(url, { requireOfficialDomain = false } = {}) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, reason: 'Source URL is required.' };
  }
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return { valid: false, reason: 'Source URL is not a valid URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Source URL must use HTTPS.' };
  }
  if (requireOfficialDomain && !OFFICIAL_HOST_PATTERN.test(parsed.hostname)) {
    return {
      valid: false,
      reason: 'Official source URL must belong to a .gov.in or .nic.in domain.',
    };
  }
  return { valid: true, url: parsed.toString(), hostname: parsed.hostname };
}

/**
 * Detect prohibited PII fields in an arbitrary object (shallow + nested).
 */
export function findProhibitedPiiKeys(payload, seen = new Set()) {
  const found = new Set();
  if (!payload || typeof payload !== 'object' || seen.has(payload)) return [];
  seen.add(payload);
  for (const [key, value] of Object.entries(payload)) {
    if (PROHIBITED_PII_KEYS.includes(key) && value !== undefined && value !== null && value !== '') {
      found.add(key);
    }
    if (value && typeof value === 'object') {
      for (const nested of findProhibitedPiiKeys(value, seen)) {
        found.add(nested);
      }
    }
  }
  return Array.from(found);
}

/**
 * Strip common sensitive patterns (Aadhaar-like 12-digit IDs, email addresses,
 * 10-digit mobile numbers, OTP phrases) from free-text issue descriptions or notes.
 */
export function redactFreeTextPii(input) {
  if (typeof input !== 'string') return { text: '', redactedCount: 0 };
  let text = input;
  let redactedCount = 0;

  const patterns = [
    [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[redacted-id]'],
    [/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[redacted-pan]'],
    [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]'],
    [/(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g, '[redacted-phone]'],
    [/\b(?:otp|pin|password)\s*[:=-]?\s*\d{4,8}\b/gi, '[redacted-secret]'],
  ];

  for (const [regex, replacement] of patterns) {
    text = text.replace(regex, () => {
      redactedCount += 1;
      return replacement;
    });
  }

  return { text: text.trim(), redactedCount };
}

/**
 * Neutralize spreadsheet formula prefixes for safe CSV export.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}

/**
 * Validate core provenance fields required on every public landing-centre record.
 */
export function validateCentreRecord(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  const requiredStrings = [
    'id',
    'name',
    'state',
    'district',
    'jurisdiction',
    'responsibleAuthority',
  ];
  for (const field of requiredStrings) {
    if (typeof raw[field] !== 'string' || !raw[field].trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }

  const urlCheck = validateSourceUrl(raw.sourceUrl, { requireOfficialDomain: true });
  if (!urlCheck.valid) errors.push(`sourceUrl invalid: ${urlCheck.reason}`);

  for (const dateField of ['effectiveDate', 'publicationDate', 'lastVerifiedAt']) {
    if (raw[dateField] !== null && raw[dateField] !== undefined && raw[dateField] !== '') {
      if (!parseIsoDate(raw[dateField])) {
        errors.push(`${dateField} must be a valid YYYY-MM-DD date.`);
      }
    } else if (dateField === 'publicationDate') {
      errors.push('publicationDate is required (YYYY-MM-DD).');
    }
  }

  if (raw.effectiveDate && raw.publicationDate) {
    const delta = daysBetweenIsoDates(raw.publicationDate, raw.effectiveDate);
    if (delta !== null && delta < -365) {
      errors.push('effectiveDate is more than 365 days before publicationDate; verify record.');
    }
  }

  if (raw.lastVerifiedAt && raw.publicationDate) {
    const delta = daysBetweenIsoDates(raw.publicationDate, raw.lastVerifiedAt);
    if (delta !== null && delta < 0) {
      errors.push('lastVerifiedAt cannot precede publicationDate.');
    }
  }

  const piiFound = findProhibitedPiiKeys(raw);
  if (piiFound.length > 0) {
    errors.push(`Prohibited PII keys present: ${piiFound.join(', ')}.`);
  }

  if (!raw.facilities || typeof raw.facilities !== 'object') {
    errors.push('facilities map is required.');
  } else {
    const allowedStatuses = new Set(Object.values(FACILITY_STATUS));
    for (const [category, facility] of Object.entries(raw.facilities)) {
      if (!FACILITY_CATEGORY_ORDER.includes(category)) {
        errors.push(`Unknown facility category: ${category}.`);
        continue;
      }
      if (!facility || !allowedStatuses.has(facility.status)) {
        errors.push(`Invalid status for facility category: ${category}.`);
      }
      if (facility && facility.lastVerifiedAt && !parseIsoDate(facility.lastVerifiedAt)) {
        errors.push(`Invalid lastVerifiedAt date for facility: ${category}.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate a maintenance notice entry.
 */
export function validateMaintenanceNotice(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Maintenance notice must be an object.'] };
  }
  if (!notice.title || typeof notice.title !== 'string') {
    errors.push('Maintenance notice title is required.');
  }
  if (!FACILITY_CATEGORY_ORDER.includes(notice.category)) {
    errors.push('Maintenance notice category must be a valid facility category.');
  }
  if (!parseIsoDate(notice.startDate)) {
    errors.push('Maintenance notice startDate must be a valid YYYY-MM-DD date.');
  }
  if (notice.expectedRestoration !== null && notice.expectedRestoration !== undefined && notice.expectedRestoration !== '') {
    if (!parseIsoDate(notice.expectedRestoration)) {
      errors.push('expectedRestoration must be a valid YYYY-MM-DD date when provided.');
    } else if (parseIsoDate(notice.startDate)) {
      const gap = daysBetweenIsoDates(notice.startDate, notice.expectedRestoration);
      if (gap !== null && gap < 0) {
        errors.push('expectedRestoration cannot be earlier than startDate.');
      }
    }
  }
  const urlCheck = validateSourceUrl(notice.sourceUrl, { requireOfficialDomain: true });
  if (!urlCheck.valid) errors.push(`Maintenance notice sourceUrl invalid: ${urlCheck.reason}`);
  return { valid: errors.length === 0, errors };
}

/**
 * Parse and normalize an imported or catalog landing-centre record, ensuring
 * editorial explanations remain strictly separated from source facts.
 */
export function parseCentreRecord(raw) {
  const validation = validateCentreRecord(raw);
  const normalizedFacilities = {};
  for (const cat of FACILITY_CATEGORY_ORDER) {
    const f = raw?.facilities?.[cat];
    normalizedFacilities[cat] = f
      ? {
          status: f.status || FACILITY_STATUS.UNKNOWN,
          details: typeof f.details === 'string' ? f.details.trim() : 'Not published by authority.',
          lastVerifiedAt: parseIsoDate(f.lastVerifiedAt) ? f.lastVerifiedAt.trim() : null,
          sourceRef: typeof f.sourceRef === 'string' ? f.sourceRef.trim() : null,
          officialSourceBacked: Boolean(f.officialSourceBacked),
          coldChainCapacityTonnes:
            cat === FACILITY_CATEGORIES.COLD_STORAGE &&
            typeof f.coldChainCapacityTonnes === 'number' &&
            Number.isFinite(f.coldChainCapacityTonnes) &&
            f.coldChainCapacityTonnes >= 0
              ? f.coldChainCapacityTonnes
              : null,
          drinkingWaterSafe:
            cat === FACILITY_CATEGORIES.DRINKING_WATER && typeof f.drinkingWaterSafe === 'boolean'
              ? f.drinkingWaterSafe
              : null,
          stepFreeAccess:
            cat === FACILITY_CATEGORIES.ACCESSIBILITY && typeof f.stepFreeAccess === 'boolean'
              ? f.stepFreeAccess
              : null,
          lightingAvailable:
            cat === FACILITY_CATEGORIES.ACCESSIBILITY && typeof f.lightingAvailable === 'boolean'
              ? f.lightingAvailable
              : null,
        }
      : {
          status: FACILITY_STATUS.UNKNOWN,
          details: 'No official record published for this facility.',
          lastVerifiedAt: null,
          sourceRef: null,
          officialSourceBacked: false,
          coldChainCapacityTonnes: null,
          drinkingWaterSafe: null,
          stepFreeAccess: null,
          lightingAvailable: null,
        };
  }

  return {
    record: {
      schemaVersion: SCHEMA_VERSION,
      id: String(raw?.id || '').trim(),
      name: String(raw?.name || '').trim(),
      state: String(raw?.state || '').trim(),
      stateCode: String(raw?.stateCode || '').trim().toUpperCase(),
      district: String(raw?.district || '').trim(),
      localBody: String(raw?.localBody || 'Confirm responsible local body with district office').trim(),
      jurisdiction: String(raw?.jurisdiction || '').trim(),
      responsibleAuthority: String(raw?.responsibleAuthority || '').trim(),
      recordLayer: SOURCE_LAYERS.OFFICIAL_RECORD,
      isIllustrative: raw?.isIllustrative !== false,
      supersededBy: raw?.supersededBy || null,
      supersedes: raw?.supersedes || null,
      sourceLabel: String(raw?.sourceLabel || 'Official fisheries department portal').trim(),
      sourceUrl: String(raw?.sourceUrl || '').trim(),
      effectiveDate: parseIsoDate(raw?.effectiveDate) ? raw.effectiveDate.trim() : null,
      publicationDate: parseIsoDate(raw?.publicationDate) ? raw.publicationDate.trim() : null,
      lastVerifiedAt: parseIsoDate(raw?.lastVerifiedAt) ? raw.lastVerifiedAt.trim() : null,
      sourceUnavailable: Boolean(raw?.sourceUnavailable),
      operatingHours:
        typeof raw?.operatingHours === 'string' && raw.operatingHours.trim()
          ? raw.operatingHours.trim()
          : 'Not officially published',
      accessConditions:
        typeof raw?.accessConditions === 'string' && raw.accessConditions.trim()
          ? raw.accessConditions.trim()
          : 'Confirm access rules with the landing-centre authority.',
      officialContact: {
        officeName: String(raw?.officialContact?.officeName || raw?.responsibleAuthority || '').trim(),
        channelNote: String(
          raw?.officialContact?.channelNote ||
            'Check the linked official department portal for current telephone/email contacts.'
        ).trim(),
        contactUrl:
          raw?.officialContact?.contactUrl && validateSourceUrl(raw.officialContact.contactUrl).valid
            ? raw.officialContact.contactUrl.trim()
            : String(raw?.sourceUrl || '').trim(),
      },
      editorialNote:
        typeof raw?.editorialNote === 'string' ? raw.editorialNote.trim() : '',
      facilities: normalizedFacilities,
      maintenanceNotices: Array.isArray(raw?.maintenanceNotices) ? raw.maintenanceNotices : [],
      externalStatusReports: Array.isArray(raw?.externalStatusReports) ? raw.externalStatusReports : [],
      privateVendorListings: Array.isArray(raw?.privateVendorListings)
        ? raw.privateVendorListings.map((v) => ({ ...v, recordLayer: SOURCE_LAYERS.PRIVATE_VENDOR }))
        : [],
      editHistory: Array.isArray(raw?.editHistory) ? raw.editHistory : [],
      verifiedBySteward: Boolean(raw?.verifiedBySteward),
    },
    validation,
  };
}
