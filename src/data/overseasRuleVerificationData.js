/**
 * Country-Specific Overseas Indian Service Rule Change and Source Verification Engine (#3962)
 *
 * Typed model schemas, canonical official primary source registry, immutable historical
 * versions, high-impact human-review fixtures, stale/expired/conflicting edge fixtures,
 * strict 3-layer separation (Indian authority, destination government, third-party provider),
 * and multilingual plain-language copy + glossary.
 *
 * GUARDRAILS:
 * - Zero fabricated contacts, phone numbers, email addresses, fees, or status claims.
 * - Informational guidance only: never claims to give official legal advice or complete
 *   any government, consular, visa, or emigration transaction.
 * - High-impact changes require human review before active verification and preserve
 *   immutable historical version snapshots.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-20';
export const DEFAULT_STALE_AFTER_DAYS = 90;
export const HIGH_IMPACT_STALE_AFTER_DAYS = 60;
export const EXPIRING_SOON_WINDOW_DAYS = 14;
export const DEFAULT_RETENTION_DAYS = 30;
export const ALLOWED_RETENTION_DAYS = Object.freeze([7, 30, 90]);
export const MAX_NOTE_LENGTH = 500;

export const RULE_LAYERS = Object.freeze({
  INDIAN_AUTHORITY: 'INDIAN_AUTHORITY',
  DESTINATION_GOVERNMENT: 'DESTINATION_GOVERNMENT',
  THIRD_PARTY_PROVIDER: 'THIRD_PARTY_PROVIDER',
});

export const SERVICE_CATEGORIES = Object.freeze({
  WORK_MIGRATION: 'WORK_MIGRATION',
  CONSULAR_PASSPORT: 'CONSULAR_PASSPORT',
  TRAVEL_ENTRY_IMMIGRATION: 'TRAVEL_ENTRY_IMMIGRATION',
  STUDY_EDUCATION: 'STUDY_EDUCATION',
  DOCUMENT_ATTESTATION: 'DOCUMENT_ATTESTATION',
});

export const IMPACT_LEVELS = Object.freeze({
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
});

export const REVIEWER_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  PENDING_HUMAN_REVIEW: 'PENDING_HUMAN_REVIEW',
  REVIEWED_APPROVED: 'REVIEWED_APPROVED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  REJECTED: 'REJECTED',
  SUPERSEDED: 'SUPERSEDED',
});

export const LINK_HEALTH_STATUS = Object.freeze({
  LIVE: 'LIVE',
  STALE_LINK: 'STALE_LINK',
  UNREACHABLE: 'UNREACHABLE',
  UNKNOWN: 'UNKNOWN',
});

export const FRESHNESS_STATUS = Object.freeze({
  FRESH: 'FRESH',
  EXPIRING_SOON: 'EXPIRING_SOON',
  STALE: 'STALE',
  EXPIRED: 'EXPIRED',
  UNKNOWN: 'UNKNOWN',
});

export const COUNTRY_SUPPORT_STATUS = Object.freeze({
  SUPPORTED: 'SUPPORTED',
  PARTIAL: 'PARTIAL',
  UNSUPPORTED: 'UNSUPPORTED',
  UNKNOWN: 'UNKNOWN',
});

export const LANGUAGE_SUPPORT_STATUS = Object.freeze({
  SUPPORTED: 'SUPPORTED',
  LIMITED_REVIEW_PENDING: 'LIMITED_REVIEW_PENDING',
  UNSUPPORTED: 'UNSUPPORTED',
});

export const TRANSLATION_PROVENANCE_STATUS = Object.freeze({
  REVIEWED: 'REVIEWED',
  MACHINE_TRANSLATED_NEEDS_REVIEW: 'MACHINE_TRANSLATED_NEEDS_REVIEW',
  SOURCE_FALLBACK: 'SOURCE_FALLBACK',
  MISSING: 'MISSING',
});

export const CONSENT_STATUS = Object.freeze({
  NOT_GRANTED: 'NOT_GRANTED',
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  REVOKED: 'REVOKED',
});

export const SHARE_SCOPES = Object.freeze({
  CHECKLIST_ONLY: 'CHECKLIST_ONLY',
  RULE_DIFF_SUMMARY: 'RULE_DIFF_SUMMARY',
});

export const SHARE_GRANT_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  REVOKED: 'REVOKED',
});

export const WORKFLOW_STATES = Object.freeze({
  READY: 'READY',
  OFFLINE_CACHED: 'OFFLINE_CACHED',
  UNSUPPORTED_COUNTRY: 'UNSUPPORTED_COUNTRY',
  UNSUPPORTED_LANGUAGE: 'UNSUPPORTED_LANGUAGE',
  CONFLICTING_SOURCES: 'CONFLICTING_SOURCES',
  STALE_CONTENT: 'STALE_CONTENT',
  PENDING_HIGH_IMPACT_REVIEW: 'PENDING_HIGH_IMPACT_REVIEW',
  EMPTY: 'EMPTY',
  ERROR: 'ERROR',
});

export const RULE_CHANGE_TYPES = Object.freeze({
  ADDED: 'ADDED',
  REMOVED: 'REMOVED',
  MODIFIED: 'MODIFIED',
  UNCHANGED: 'UNCHANGED',
});

export const REVIEW_QUEUE_TYPES = Object.freeze({
  HIGH_IMPACT_RULE_CHANGE: 'HIGH_IMPACT_RULE_CHANGE',
  CONFLICTING_SOURCE: 'CONFLICTING_SOURCE',
  STALE_SOURCE: 'STALE_SOURCE',
  BROKEN_LINK: 'BROKEN_LINK',
  CORRECTION_REPORT: 'CORRECTION_REPORT',
});

export const REVIEW_QUEUE_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
});

export const AUTHORITATIVE_BOUNDARY_NOTICE =
  'Informational Guidance Only: Civic Help Setu is NOT an embassy, government ministry, or visa processor. It does NOT provide official legal advice and CANNOT submit applications, issue clearances, or complete any authority transaction.';

export const PRIVACY_MINIMISATION_NOTICE =
  'Privacy & Zero-Credential Guarantee: Never enter passwords, OTPs, PINs, Aadhaar, PAN, passport/visa numbers, phone numbers, emails, or identity-document scans. Local persistence and sharing are off by default, time-bounded, and immediately revocable.';

export const RETROACTIVE_SAFEGUARD_NOTICE =
  'Prospective Rule Safeguard: Published immigration, consular, and labour rule amendments apply from the issuing authority effective date or official circular date unless the primary circular explicitly specifies transitional protection.';

/**
 * @typedef {Object} CountryModel
 * @property {string} code
 * @property {string} name
 * @property {Record<string, string>} nativeNames
 * @property {string} regionGroup
 * @property {boolean} ecrRequiredCountry
 * @property {'SUPPORTED'|'PARTIAL'|'UNSUPPORTED'|'UNKNOWN'} supportStatus
 * @property {string[]} supportedCategories
 * @property {string} portalDisclaimer
 */

/** @type {Record<string, CountryModel>} */
export const COUNTRY_MODELS = Object.freeze({
  AE: {
    code: 'AE',
    name: 'United Arab Emirates (UAE)',
    nativeNames: {
      en: 'United Arab Emirates (UAE)',
      hi: 'संयुक्त अरब अमीरात (UAE)',
      bn: 'সংযুক্ত আরব আমিরাত (UAE)',
      ta: 'ஐக்கிய அரபு அமீரகம் (UAE)',
      te: 'యునైటెడ్ అరబ్ ఎమిరేట్స్ (UAE)',
    },
    regionGroup: 'Gulf / ECR Corridor',
    ecrRequiredCountry: true,
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'UAE immigration and labour entry rules are decided solely by UAE federal authorities (ICP and MOHRE); Indian exit rules for ECR passports are governed by MEA eMigrate.',
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom (UK)',
    nativeNames: {
      en: 'United Kingdom (UK)',
      hi: 'यूनाइटेड किंगडम (UK)',
      bn: 'যুক্তরাজ্য (UK)',
      ta: 'ஐக்கிய இராச்சியம் (UK)',
      te: 'యునైటెడ్ కింగ్‌డమ్ (UK)',
    },
    regionGroup: 'Europe / Non-ECR',
    ecrRequiredCountry: false,
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'UK immigration, eVisa, and student route permissions are decided solely by UK Visas and Immigration (UKVI / Home Office).',
  },
  DE: {
    code: 'DE',
    name: 'Germany',
    nativeNames: {
      en: 'Germany',
      hi: 'जर्मनी',
      bn: 'জার্মানি',
      ta: 'ஜெர்மனி',
      te: 'జర్మనీ',
    },
    regionGroup: 'EU / Schengen',
    ecrRequiredCountry: false,
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'German national visa and academic credential rules are governed by Auswärtiges Amt and authorised German missions.',
  },
  SG: {
    code: 'SG',
    name: 'Singapore',
    nativeNames: {
      en: 'Singapore',
      hi: 'सिंगापुर',
      bn: 'সিঙ্গাপুর',
      ta: 'சிங்கப்பூர்',
      te: 'సింగపూర్',
    },
    regionGroup: 'Southeast Asia',
    ecrRequiredCountry: false,
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    ],
    portalDisclaimer:
      'Singapore work passes are governed by MOM and entry cards/immigration clearances by ICA.',
  },
  SA: {
    code: 'SA',
    name: 'Saudi Arabia (Verification Alert Corridor)',
    nativeNames: {
      en: 'Saudi Arabia (Verification Alert Corridor)',
      hi: 'सऊदी अरब (सत्यापन चेतावनी गलियारा)',
      bn: 'সৌদি আরব (যাচাইকরণ সতর্কতা করিডোর)',
      ta: 'சவுதி அரேபியா (சரிபார்ப்பு எச்சரிக்கை)',
      te: 'సౌదీ అరేబియా (ధృవీకరణ హెచ్చరిక)',
    },
    regionGroup: 'Gulf / ECR Corridor',
    ecrRequiredCountry: true,
    supportStatus: COUNTRY_SUPPORT_STATUS.PARTIAL,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    ],
    portalDisclaimer:
      'Edge-case corridor: destination rules contain stale or conflicting citations that are automatically suppressed until human verification completes.',
  },
  XX: {
    code: 'XX',
    name: 'Unsupported / Unmapped Destination',
    nativeNames: {
      en: 'Unsupported / Unmapped Destination',
      hi: 'असमर्थित / असूचीबद्ध गंतव्य देश',
      bn: 'অসমর্থিত / অনির্ধারিত গন্তব্য দেশ',
      ta: 'ஆதரிக்கப்படாத / பட்டியலிடப்படாத நாடு',
      te: 'మద్దతు లేని గమ్యస్థాన దేశం',
    },
    regionGroup: 'Unmapped',
    ecrRequiredCountry: false,
    supportStatus: COUNTRY_SUPPORT_STATUS.UNSUPPORTED,
    supportedCategories: [],
    portalDisclaimer:
      'Destination-country source records are unavailable for this selection. Only Indian MEA baseline rules are shown; never rely on assumed foreign rules.',
  },
});

/**
 * @typedef {Object} LanguageModel
 * @property {string} code
 * @property {string} name
 * @property {string} nativeName
 * @property {string} script
 * @property {'ltr'|'rtl'} direction
 * @property {'SUPPORTED'|'LIMITED_REVIEW_PENDING'|'UNSUPPORTED'} supportStatus
 * @property {'REVIEWED'|'MACHINE_TRANSLATED_NEEDS_REVIEW'|'SOURCE_FALLBACK'|'MISSING'} defaultTranslationStatus
 * @property {string[]} fallbackChain
 * @property {string} reviewNote
 */

/** @type {Record<string, LanguageModel>} */
export const LANGUAGE_MODELS = Object.freeze({
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    script: 'Latin',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: [],
    reviewNote: 'Primary source language; reviewed against official English circulars.',
  },
  hi: {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    script: 'Devanagari',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['en'],
    reviewNote: 'Human-reviewed translation preserving statutory terms (ECR, Apostille, eVisa) in brackets.',
  },
  bn: {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    script: 'Bengali',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['en'],
    reviewNote: 'Human-reviewed translation preserving official legal terminology alongside plain-language explanations.',
  },
  ta: {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    script: 'Tamil',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['en'],
    reviewNote: 'Human-reviewed translation preserving official statutory terms.',
  },
  te: {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    script: 'Telugu',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.LIMITED_REVIEW_PENDING,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
    fallbackChain: ['en'],
    reviewNote: 'Draft translation awaiting bilingual legal review; verify critical obligations in English primary sources.',
  },
  fr: {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    script: 'Latin',
    direction: 'ltr',
    supportStatus: LANGUAGE_SUPPORT_STATUS.UNSUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK,
    fallbackChain: ['en'],
    reviewNote: 'Unsupported language; falls back deterministically to reviewed English with explicit notice.',
  },
});

/**
 * @typedef {Object} AuthorityModel
 * @property {string} id
 * @property {string} name
 * @property {'INDIAN_AUTHORITY'|'DESTINATION_GOVERNMENT'|'THIRD_PARTY_PROVIDER'} layer
 * @property {string} jurisdictionCode
 * @property {string} canonicalUrl
 * @property {string} scopeDescription
 * @property {string} boundaryNotice
 */

/** @type {Record<string, AuthorityModel>} */
export const AUTHORITY_MODELS = Object.freeze({
  'auth-in-mea-passport': {
    id: 'auth-in-mea-passport',
    name: 'Ministry of External Affairs (MEA) — Passport Seva',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    canonicalUrl: 'https://www.passportindia.gov.in/',
    scopeDescription: 'Indian passport issuance, renewal, Police Clearance Certificate (PCC), and emergency travel rules.',
    boundaryNotice: 'Official Government of India passport authority; Civic Help Setu does not process passport requests.',
  },
  'auth-in-mea-emigrate': {
    id: 'auth-in-mea-emigrate',
    name: 'MEA — eMigrate & Protector of Emigrants (PoE)',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    canonicalUrl: 'https://emigrate.gov.in/',
    scopeDescription: 'Emigration Check Required (ECR) exit clearances, notified countries, and registered recruitment agents.',
    boundaryNotice: 'Official Government of India emigration clearance authority under the Emigration Act.',
  },
  'auth-in-mea-madad': {
    id: 'auth-in-mea-madad',
    name: 'MEA — MADAD Consular Grievance Portal',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    canonicalUrl: 'https://madad.gov.in/',
    scopeDescription: 'Official Ministry of External Affairs portal for logging consular assistance and labour grievances abroad.',
    boundaryNotice: 'Official Government of India consular portal; submit complaints directly on madad.gov.in.',
  },
  'auth-in-mea-apostille': {
    id: 'auth-in-mea-apostille',
    name: 'MEA — CPV Division (Apostille & Attestation)',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    canonicalUrl: 'https://www.mea.gov.in/apostille.htm',
    scopeDescription: 'Apostille under Hague Convention 1961 and MEA attestation for documents used abroad.',
    boundaryNotice: 'Official Government of India document legalisation authority.',
  },
  'auth-ae-mohre': {
    id: 'auth-ae-mohre',
    name: 'UAE Ministry of Human Resources and Emiratisation (MOHRE)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'AE',
    canonicalUrl: 'https://www.mohre.gov.ae/en/home.aspx',
    scopeDescription: 'UAE mainland private-sector work permits, registered labour contracts, and wage protection rules.',
    boundaryNotice: 'Foreign national ministry; Indian authorities cannot alter UAE MOHRE employment rules.',
  },
  'auth-ae-icp': {
    id: 'auth-ae-icp',
    name: 'UAE Federal Authority for Identity, Citizenship, Customs & Port Security (ICP)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'AE',
    canonicalUrl: 'https://icp.gov.ae/en/',
    scopeDescription: 'UAE entry permits, residence visa validity, and post-expiry grace rules.',
    boundaryNotice: 'Foreign immigration authority; verify entry status directly on official UAE government channels.',
  },
  'auth-gb-ukvi': {
    id: 'auth-gb-ukvi',
    name: 'UK Home Office — UK Visas and Immigration (UKVI)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'GB',
    canonicalUrl: 'https://www.gov.uk/browse/visas-immigration',
    scopeDescription: 'UK Skilled Worker, Student Route, ETA, and digital eVisa status verification rules.',
    boundaryNotice: 'Foreign government authority; decisions rest solely with UK Home Office.',
  },
  'auth-de-aa': {
    id: 'auth-de-aa',
    name: 'German Federal Foreign Office (Auswärtiges Amt)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'DE',
    canonicalUrl: 'https://www.auswaertiges-amt.de/en',
    scopeDescription: 'German national D-visa, Chancenkarte (Opportunity Card), and APS academic verification prerequisites.',
    boundaryNotice: 'Foreign government authority; appointments and visa decisions are solely under German missions.',
  },
  'auth-sg-mom': {
    id: 'auth-sg-mom',
    name: 'Singapore Ministry of Manpower (MOM)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SG',
    canonicalUrl: 'https://www.mom.gov.sg/',
    scopeDescription: 'Singapore Employment Pass (COMPASS), S Pass, and Work Permit rules.',
    boundaryNotice: 'Foreign government authority; work pass criteria change periodically on mom.gov.sg.',
  },
  'auth-sg-ica': {
    id: 'auth-sg-ica',
    name: 'Singapore Immigration & Checkpoints Authority (ICA)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SG',
    canonicalUrl: 'https://www.ica.gov.sg/',
    scopeDescription: 'Singapore SG Arrival Card electronic declaration and border entry rules.',
    boundaryNotice: 'Foreign immigration authority; SG Arrival Card submission is free on official ICA channels.',
  },
  'auth-sa-mofa': {
    id: 'auth-sa-mofa',
    name: 'Saudi Ministry of Foreign Affairs (MOFA)',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SA',
    canonicalUrl: 'https://www.mofa.gov.sa/en/Pages/default.aspx',
    scopeDescription: 'Saudi entry visa and consular legalisation guidelines.',
    boundaryNotice: 'Foreign government authority; verify latest circular directly due to stale local verification.',
  },
  'auth-sa-qiwa': {
    id: 'auth-sa-qiwa',
    name: 'Saudi Ministry of Human Resources — Qiwa Platform',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SA',
    canonicalUrl: 'https://www.qiwa.sa/en',
    scopeDescription: 'Saudi employment contract digital authentication and mobility rules.',
    boundaryNotice: 'Foreign labour platform; conflicting local guidance is held pending human verification.',
  },
  'auth-tp-vfs': {
    id: 'auth-tp-vfs',
    name: 'VFS Global (Outsourced Commercial Application Intake)',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    jurisdictionCode: 'ALL',
    canonicalUrl: 'https://www.vfsglobal.com/',
    scopeDescription: 'Outsourced biometric collection, appointment scheduling, and courier logistics.',
    boundaryNotice: 'Commercial logistics contractor only; optional paid add-ons do NOT affect visa/passport decisions.',
  },
  'auth-tp-bls': {
    id: 'auth-tp-bls',
    name: 'BLS International (Outsourced Consular Logistics)',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    jurisdictionCode: 'ALL',
    canonicalUrl: 'https://www.blsindia-international.com/',
    scopeDescription: 'Outsourced passport, attestation, and OCI intake desks in selected countries.',
    boundaryNotice: 'Third-party intake contractor only; statutory rules remain solely with MEA / host governments.',
  },
});

/**
 * @typedef {Object} SourceVersionSnapshot
 * @property {string} version
 * @property {string} effectiveDate
 * @property {string} lastCheckedAt
 * @property {string} lastVerifiedAt
 * @property {string} reviewerStatus
 * @property {string} reviewerRole
 * @property {string} circularRef
 * @property {string} changeSummary
 * @property {Record<string, string>} ruleSnapshot
 * @property {string|null} supersededBy
 * @property {string|null} supersedes
 */

/**
 * @typedef {Object} SourceModel
 * @property {string} id
 * @property {string} title
 * @property {string} jurisdictionCode
 * @property {'INDIAN_AUTHORITY'|'DESTINATION_GOVERNMENT'|'THIRD_PARTY_PROVIDER'} layer
 * @property {string} issuingAuthorityId
 * @property {string} serviceCategory
 * @property {'HIGH'|'MEDIUM'|'LOW'} impactLevel
 * @property {string} canonicalUrl
 * @property {string} effectiveDate
 * @property {string} lastCheckedAt
 * @property {string} lastVerifiedAt
 * @property {string|null} expiresAt
 * @property {number} staleAfterDays
 * @property {'LIVE'|'STALE_LINK'|'UNREACHABLE'|'UNKNOWN'} linkHealth
 * @property {'DRAFT'|'PENDING_HUMAN_REVIEW'|'REVIEWED_APPROVED'|'CHANGES_REQUESTED'|'REJECTED'|'SUPERSEDED'} reviewerStatus
 * @property {string} version
 * @property {SourceVersionSnapshot[]} versionHistory
 * @property {Array<{authorRole: string, reviewedAt: string, decision: string, note: string}>} reviewerNotes
 * @property {string[]} conflictsWith
 * @property {string|null} supersededBy
 */

/** @type {Record<string, SourceModel>} */
export const SOURCE_REGISTRY = Object.freeze({
  'src-in-passport-validity': {
    id: 'src-in-passport-validity',
    title: 'MEA Passport Validity & Renewal / Short-Validity Guidance',
    jurisdictionCode: 'IN',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    issuingAuthorityId: 'auth-in-mea-passport',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.passportindia.gov.in/',
    effectiveDate: '2026-06-01',
    lastCheckedAt: '2026-12-10',
    lastVerifiedAt: '2026-12-10',
    expiresAt: '2027-06-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.1.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-10-01',
        lastCheckedAt: '2026-05-20',
        lastVerifiedAt: '2026-05-20',
        reviewerStatus: REVIEWER_STATUSES.SUPERSEDED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'MEA-PSP-2025-10',
        changeSummary: 'Baseline passport re-issue guidance before international 6-month travel buffer reminder.',
        ruleSnapshot: {
          minimumTravelBuffer: 'Check host country passport validity buffer',
          ecNREligibilityDocs: 'Class 10 pass certificate or Gazette categories',
          submissionChannel: 'Passport Seva / Indian Mission abroad',
        },
        supersededBy: '1.1.0',
        supersedes: null,
      },
      {
        version: '1.1.0',
        effectiveDate: '2026-06-01',
        lastCheckedAt: '2026-12-10',
        lastVerifiedAt: '2026-12-10',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'MEA-PSP-2026-06',
        changeSummary: 'Added explicit warning to confirm 6-month destination validity rule and blank-page checks before travel.',
        ruleSnapshot: {
          minimumTravelBuffer: 'At least 6 months validity recommended for most destinations',
          ecNREligibilityDocs: 'Class 10 pass certificate or notified ECNR categories',
          submissionChannel: 'Passport Seva Kendra or Indian Mission / Post abroad',
          reissueWindow: 'Re-issue permitted up to 1 year before expiry',
        },
        supersededBy: null,
        supersedes: '1.0.0',
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-10',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified Passport Seva official portal instructions; statutory fees omitted so users check live schedule.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-in-emigrate-ecr': {
    id: 'src-in-emigrate-ecr',
    title: 'MEA eMigrate Emigration Clearance (ECR) & Registered Agent Verification',
    jurisdictionCode: 'IN',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    issuingAuthorityId: 'auth-in-mea-emigrate',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://emigrate.gov.in/',
    effectiveDate: '2026-08-15',
    lastCheckedAt: '2026-12-08',
    lastVerifiedAt: '2026-12-08',
    expiresAt: '2027-08-15',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.2.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-01-10',
        lastCheckedAt: '2025-11-12',
        lastVerifiedAt: '2025-11-12',
        reviewerStatus: REVIEWER_STATUSES.SUPERSEDED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'POE-EMIG-2025-01',
        changeSummary: 'Initial eMigrate ECR verification baseline for notified countries.',
        ruleSnapshot: {
          ecrMandate: 'Mandatory PoE clearance for ECR passport holders travelling for work to notified countries',
          agentCheck: 'Verify Recruiting Agent registration status on eMigrate',
          insuranceRequirement: 'Pravasi Bharatiya Bima Yojana (PBBY) required prior to clearance',
        },
        supersededBy: '1.1.0',
        supersedes: null,
      },
      {
        version: '1.1.0',
        effectiveDate: '2026-02-01',
        lastCheckedAt: '2026-06-01',
        lastVerifiedAt: '2026-06-01',
        reviewerStatus: REVIEWER_STATUSES.SUPERSEDED,
        reviewerRole: 'policy_moderator',
        circularRef: 'POE-EMIG-2026-02',
        changeSummary: 'Clarified direct employer registration and digital employment contract linkage.',
        ruleSnapshot: {
          ecrMandate: 'Mandatory PoE clearance for ECR passport holders travelling for work to notified countries',
          agentCheck: 'Verify Recruiting Agent registration status on eMigrate',
          insuranceRequirement: 'Active Pravasi Bharatiya Bima Yojana (PBBY) cover required prior to departure',
          contractRegistration: 'Foreign employer must be registered on eMigrate for direct recruitment',
        },
        supersededBy: '1.2.0',
        supersedes: '1.0.0',
      },
      {
        version: '1.2.0',
        effectiveDate: '2026-08-15',
        lastCheckedAt: '2026-12-08',
        lastVerifiedAt: '2026-12-08',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'POE-EMIG-2026-08',
        changeSummary: 'Added pre-departure orientation check and banned unverified sub-agent cash fee collection.',
        ruleSnapshot: {
          ecrMandate: 'Mandatory PoE clearance for ECR passport holders travelling for work to notified countries',
          agentCheck: 'Verify Recruiting Agent registration status on eMigrate',
          insuranceRequirement: 'Active Pravasi Bharatiya Bima Yojana (PBBY) cover required prior to departure',
          contractRegistration: 'Foreign employer must register demand and digital contract on eMigrate',
          preDepartureOrientation: 'PDOT orientation advised before departure for first-time ECR workers',
        },
        supersededBy: null,
        supersedes: '1.1.0',
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-08',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'High-impact change approved after checking emigrate.gov.in recruitment and PBBY guidance.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-in-mea-apostille': {
    id: 'src-in-mea-apostille',
    title: 'MEA Apostille (Hague Convention 1961) & Embassy Attestation Distinction',
    jurisdictionCode: 'IN',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    issuingAuthorityId: 'auth-in-mea-apostille',
    serviceCategory: SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    impactLevel: IMPACT_LEVELS.MEDIUM,
    canonicalUrl: 'https://www.mea.gov.in/apostille.htm',
    effectiveDate: '2026-04-01',
    lastCheckedAt: '2026-12-05',
    lastVerifiedAt: '2026-12-05',
    expiresAt: '2027-04-01',
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-04-01',
        lastCheckedAt: '2026-12-05',
        lastVerifiedAt: '2026-12-05',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'MEA-CPV-APOST-2026',
        changeSummary: 'Confirmed State HRD/Home/SDM pre-authentication prior to MEA Apostille or Embassy attestation.',
        ruleSnapshot: {
          statePreAuthentication: 'State HRD (educational) or Home/SDM (personal) authentication required first',
          hagueMemberRoute: 'MEA Apostille sticker suffices for Hague Convention countries (e.g., UK, Germany)',
          nonHagueRoute: 'MEA Attestation followed by Destination Embassy attestation (e.g., UAE, Saudi Arabia)',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-05',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified MEA CPV Division apostille vs embassy attestation split.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-in-mea-madad': {
    id: 'src-in-mea-madad',
    title: 'MEA MADAD Consular Assistance & Emergency Grievance Channel',
    jurisdictionCode: 'IN',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    issuingAuthorityId: 'auth-in-mea-madad',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    impactLevel: IMPACT_LEVELS.MEDIUM,
    canonicalUrl: 'https://madad.gov.in/',
    effectiveDate: '2026-01-15',
    lastCheckedAt: '2026-12-12',
    lastVerifiedAt: '2026-12-12',
    expiresAt: '2027-06-30',
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-01-15',
        lastCheckedAt: '2026-12-12',
        lastVerifiedAt: '2026-12-12',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'MEA-MADAD-2026',
        changeSummary: 'Canonical MADAD grievance registration route; no unverified phone numbers listed.',
        ruleSnapshot: {
          officialChannel: 'Register consular/labour grievances directly at madad.gov.in',
          trackingModel: 'Users receive reference ID directly from MEA portal',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-12',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified official MADAD URL without fabricated helpline numbers.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-ae-mohre-contract': {
    id: 'src-ae-mohre-contract',
    title: 'UAE MOHRE Digital Employment Contract & Pre-Arrival Verification',
    jurisdictionCode: 'AE',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-ae-mohre',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.mohre.gov.ae/en/home.aspx',
    effectiveDate: '2026-09-01',
    lastCheckedAt: '2026-12-11',
    lastVerifiedAt: '2026-12-11',
    expiresAt: '2027-09-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.1.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-11-01',
        lastCheckedAt: '2026-05-15',
        lastVerifiedAt: '2026-05-15',
        reviewerStatus: REVIEWER_STATUSES.SUPERSEDED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'UAE-MOHRE-2025-11',
        changeSummary: 'Standard MOHRE offer letter requirement before employment entry permit.',
        ruleSnapshot: {
          contractType: 'Signed MOHRE standard offer letter prior to visa issuance',
          feeResponsibility: 'Employer bears recruitment and visa issuance fees under UAE law',
          passportCustody: 'Employer retention of worker passport prohibited',
        },
        supersededBy: '1.1.0',
        supersedes: null,
      },
      {
        version: '1.1.0',
        effectiveDate: '2026-09-01',
        lastCheckedAt: '2026-12-11',
        lastVerifiedAt: '2026-12-11',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'UAE-MOHRE-2026-09',
        changeSummary: 'Updated contract parity check: MOHRE offer letter must match eMigrate job terms for ECR workers.',
        ruleSnapshot: {
          contractType: 'Signed MOHRE standard offer letter matched with eMigrate terms for ECR workers',
          feeResponsibility: 'Employer bears recruitment and visa issuance fees under UAE law',
          passportCustody: 'Employer retention of worker passport prohibited',
          contractVerificationChannel: 'Verify offer terms through official MOHRE digital contract channel before travel',
        },
        supersededBy: null,
        supersedes: '1.0.0',
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-11',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'High-impact UAE labour contract parity rule verified against MOHRE official portal.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-ae-icp-entry': {
    id: 'src-ae-icp-entry',
    title: 'UAE ICP Entry Permit, Emirates ID & Post-Cancellation Grace Guidance',
    jurisdictionCode: 'AE',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-ae-icp',
    serviceCategory: SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
    impactLevel: IMPACT_LEVELS.MEDIUM,
    canonicalUrl: 'https://icp.gov.ae/en/',
    effectiveDate: '2026-07-01',
    lastCheckedAt: '2026-12-01',
    lastVerifiedAt: '2026-12-01',
    expiresAt: '2027-07-01',
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-07-01',
        lastCheckedAt: '2026-12-01',
        lastVerifiedAt: '2026-12-01',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'UAE-ICP-2026-07',
        changeSummary: 'Entry permit validity and visa-status verification via ICP portal.',
        ruleSnapshot: {
          entryPermitCheck: 'Verify entry permit authenticity on icp.gov.ae before departure',
          graceWindowNotice: 'Check exact visa cancellation grace days printed on ICP cancellation notice',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-01',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified official ICP status check guidance.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-gb-ukvi-evisa': {
    id: 'src-gb-ukvi-evisa',
    title: 'UKVI Digital eVisa Status & Carrier Travel Check Amendment (Pending Review)',
    jurisdictionCode: 'GB',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-gb-ukvi',
    serviceCategory: SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.gov.uk/browse/visas-immigration',
    effectiveDate: '2026-12-18',
    lastCheckedAt: '2026-12-18',
    lastVerifiedAt: '2026-10-15',
    expiresAt: '2027-06-30',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.PENDING_HUMAN_REVIEW,
    version: '2.0.0-pending',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-03-01',
        lastCheckedAt: '2026-10-15',
        lastVerifiedAt: '2026-10-15',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'UKVI-EVISA-2026-03',
        changeSummary: 'Verified baseline: link current passport to UKVI account before travel.',
        ruleSnapshot: {
          digitalStatus: 'Create UKVI account and link current valid passport to eVisa',
          travelProof: 'Generate share code before carrier check-in if requested',
          legacyBprNote: 'Physical BRP expiry does not end underlying leave; digital proof required',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    proposedChange: {
      proposedVersion: '2.0.0',
      circularRef: 'UKVI-EVISA-2026-12',
      effectiveDate: '2026-12-18',
      submittedAt: '2026-12-18',
      changeSummary: 'Updated carrier check rules and transitional physical-document sunset requiring live human review.',
      proposedSnapshot: {
        digitalStatus: 'Create UKVI account and link current valid passport to eVisa before boarding',
        travelProof: 'Airline check uses UKVI digital link + backup share code',
        legacyBprNote: 'Transitional physical BRP grace acceptance ended; verify on GOV.UK before travel',
        etaRequirement: 'Verify whether ETA or eVisa applies to current transit/entry category on GOV.UK',
      },
    },
    reviewerNotes: [
      {
        authorRole: 'policy_moderator',
        reviewedAt: '2026-12-18',
        decision: REVIEWER_STATUSES.PENDING_HUMAN_REVIEW,
        note: 'High-impact immigration travel change queued for mandatory human reviewer sign-off before active publication.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-gb-ukvi-study': {
    id: 'src-gb-ukvi-study',
    title: 'UKVI Student & Graduate Route Official Guidance',
    jurisdictionCode: 'GB',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-gb-ukvi',
    serviceCategory: SERVICE_CATEGORIES.STUDY_EDUCATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.gov.uk/browse/visas-immigration',
    effectiveDate: '2026-07-15',
    lastCheckedAt: '2026-12-02',
    lastVerifiedAt: '2026-12-02',
    expiresAt: '2027-07-15',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.1.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-09-01',
        lastCheckedAt: '2026-04-01',
        lastVerifiedAt: '2026-04-01',
        reviewerStatus: REVIEWER_STATUSES.SUPERSEDED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'UKVI-STU-2025',
        changeSummary: 'CAS sponsorship and financial maintenance baseline.',
        ruleSnapshot: {
          sponsorshipDoc: 'Valid Confirmation of Acceptance for Studies (CAS) required',
          surchargeNote: 'Check current Immigration Health Surcharge on GOV.UK prior to payment',
        },
        supersededBy: '1.1.0',
        supersedes: null,
      },
      {
        version: '1.1.0',
        effectiveDate: '2026-07-15',
        lastCheckedAt: '2026-12-02',
        lastVerifiedAt: '2026-12-02',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'UKVI-STU-2026-07',
        changeSummary: 'Added explicit warning to confirm dependant eligibility restrictions and live maintenance thresholds on GOV.UK.',
        ruleSnapshot: {
          sponsorshipDoc: 'Valid Confirmation of Acceptance for Studies (CAS) required',
          surchargeNote: 'Confirm live Immigration Health Surcharge and fee schedule directly on GOV.UK',
          dependantRule: 'Check course-level dependant eligibility restrictions on GOV.UK before applying',
        },
        supersededBy: null,
        supersedes: '1.0.0',
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-02',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified official UKVI study guidance; exact GBP fee figures excluded to prevent stale fee reliance.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-de-aps-work': {
    id: 'src-de-aps-work',
    title: 'Germany National Work / Chancenkarte & Credential Recognition Guidance',
    jurisdictionCode: 'DE',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-de-aa',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.auswaertiges-amt.de/en',
    effectiveDate: '2026-08-01',
    lastCheckedAt: '2026-12-04',
    lastVerifiedAt: '2026-12-04',
    expiresAt: '2027-08-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.1.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-10-01',
        lastCheckedAt: '2026-05-01',
        lastVerifiedAt: '2026-05-01',
        reviewerStatus: REVIEWER_STATUSES.SUPERSEDED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'DE-AA-2025-10',
        changeSummary: 'Initial Skilled Immigration Act pathway checklist.',
        ruleSnapshot: {
          degreeRecognition: 'Check Anabin / ZAB recognition for foreign degree',
          blockedAccountCheck: 'Check mission guidance for subsistence proof where applicable',
        },
        supersededBy: '1.1.0',
        supersedes: null,
      },
      {
        version: '1.1.0',
        effectiveDate: '2026-08-01',
        lastCheckedAt: '2026-12-04',
        lastVerifiedAt: '2026-12-04',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'DE-AA-2026-08',
        changeSummary: 'Added Auslandsportal digital visa pre-check reference and APS applicability note.',
        ruleSnapshot: {
          degreeRecognition: 'Verify university & degree equivalence via Anabin / ZAB',
          blockedAccountCheck: 'Verify current subsistence amount on German Mission checklist before booking',
          digitalPreCheck: 'Use Consular Services Portal (Auslandsportal) where enabled for mission jurisdiction',
        },
        supersededBy: null,
        supersedes: '1.0.0',
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-04',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified against Auswärtiges Amt official English pages.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-de-student-aps': {
    id: 'src-de-student-aps',
    title: 'Germany Student Visa & APS India Academic Verification Prerequisite',
    jurisdictionCode: 'DE',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-de-aa',
    serviceCategory: SERVICE_CATEGORIES.STUDY_EDUCATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.auswaertiges-amt.de/en',
    effectiveDate: '2026-05-01',
    lastCheckedAt: '2026-12-04',
    lastVerifiedAt: '2026-12-04',
    expiresAt: '2027-05-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-05-01',
        lastCheckedAt: '2026-12-04',
        lastVerifiedAt: '2026-12-04',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'DE-AA-APS-2026',
        changeSummary: 'APS certificate required prior to Indian student visa filing unless exempted.',
        ruleSnapshot: {
          apsPrerequisite: 'APS India certificate normally required before student visa appointment',
          apostilleNote: 'Hague Apostille accepted for Indian public documents in Germany',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-04',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified APS & Hague Apostille distinction.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-sg-mom-compass': {
    id: 'src-sg-mom-compass',
    title: 'Singapore MOM Employment Pass (COMPASS) & Work Pass Verification',
    jurisdictionCode: 'SG',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-sg-mom',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.mom.gov.sg/',
    effectiveDate: '2026-06-01',
    lastCheckedAt: '2026-12-09',
    lastVerifiedAt: '2026-12-09',
    expiresAt: '2027-06-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-06-01',
        lastCheckedAt: '2026-12-09',
        lastVerifiedAt: '2026-12-09',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'SG-MOM-2026-06',
        changeSummary: 'COMPASS points framework & In-Principle Approval (IPA) verification prior to departure.',
        ruleSnapshot: {
          employerFiling: 'Sponsoring employer applies to MOM; check IPA authenticity before travel',
          degreeVerification: 'Third-party qualification verification may be required under COMPASS',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-09',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified MOM COMPASS & IPA guidance.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-sg-ica-arrival': {
    id: 'src-sg-ica-arrival',
    title: 'Singapore ICA SG Arrival Card Electronic Declaration',
    jurisdictionCode: 'SG',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-sg-ica',
    serviceCategory: SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
    impactLevel: IMPACT_LEVELS.LOW,
    canonicalUrl: 'https://www.ica.gov.sg/',
    effectiveDate: '2026-02-01',
    lastCheckedAt: '2026-12-14',
    lastVerifiedAt: '2026-12-14',
    expiresAt: '2027-06-01',
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-02-01',
        lastCheckedAt: '2026-12-14',
        lastVerifiedAt: '2026-12-14',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'SG-ICA-2026-02',
        changeSummary: 'SG Arrival Card is free and must be submitted via official ICA website/app only.',
        ruleSnapshot: {
          officialSubmission: 'Submit SG Arrival Card free of charge only on official ICA portal',
          scamWarning: 'Avoid unofficial paid websites claiming to process SG Arrival Cards',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-14',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified official ICA guidance.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-sa-mofa-stale': {
    id: 'src-sa-mofa-stale',
    title: 'Saudi MOFA Consular Legalisation Circular (Stale / Expired Edge Fixture)',
    jurisdictionCode: 'SA',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-sa-mofa',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.mofa.gov.sa/en/Pages/default.aspx',
    effectiveDate: '2025-11-01',
    lastCheckedAt: '2026-06-15',
    lastVerifiedAt: '2026-06-15',
    expiresAt: '2026-10-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.STALE_LINK,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2025-11-01',
        lastCheckedAt: '2026-06-15',
        lastVerifiedAt: '2026-06-15',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'SA-MOFA-2025-11',
        changeSummary: 'Older consular legalisation snapshot intentionally marked stale/expired for verification engine tests.',
        ruleSnapshot: {
          legalisationStep: 'Check embassy attestation requirement directly on mofa.gov.sa',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-06-15',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Fixture older than 60/90 days with expired window to verify stale-content suppression.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-sa-qiwa-conflict-a': {
    id: 'src-sa-qiwa-conflict-a',
    title: 'Saudi Qiwa Contract Mobility Rule — Notice Window Snapshot A',
    jurisdictionCode: 'SA',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-sa-qiwa',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.qiwa.sa/en',
    effectiveDate: '2026-09-01',
    lastCheckedAt: '2026-12-01',
    lastVerifiedAt: '2026-12-01',
    expiresAt: '2027-06-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-09-01',
        lastCheckedAt: '2026-12-01',
        lastVerifiedAt: '2026-12-01',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'SA-QIWA-2026-A',
        changeSummary: 'Snapshot A referencing standard probation-period transfer eligibility.',
        ruleSnapshot: {
          contractTransferCondition: 'Verify active documented Qiwa contract status before notice',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'policy_moderator',
        reviewedAt: '2026-12-01',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Flagged as conflicting with Snapshot B; human reconciliation required.',
      },
    ],
    conflictsWith: ['src-sa-qiwa-conflict-b'],
    supersededBy: null,
  },

  'src-sa-qiwa-conflict-b': {
    id: 'src-sa-qiwa-conflict-b',
    title: 'Saudi Qiwa Contract Mobility Rule — Notice Window Snapshot B',
    jurisdictionCode: 'SA',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    issuingAuthorityId: 'auth-sa-qiwa',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    canonicalUrl: 'https://www.qiwa.sa/en',
    effectiveDate: '2026-10-15',
    lastCheckedAt: '2026-12-01',
    lastVerifiedAt: '2026-12-01',
    expiresAt: '2027-06-01',
    staleAfterDays: HIGH_IMPACT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.1',
    versionHistory: [
      {
        version: '1.0.1',
        effectiveDate: '2026-10-15',
        lastCheckedAt: '2026-12-01',
        lastVerifiedAt: '2026-12-01',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'SA-QIWA-2026-B',
        changeSummary: 'Snapshot B citing revised transfer notice conditions; conflicts with Snapshot A.',
        ruleSnapshot: {
          contractTransferCondition: 'Conflicting notice window cited; consult qiwa.sa directly',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'policy_moderator',
        reviewedAt: '2026-12-01',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Conflicting interpretation flagged for explicit CONFLICTING_SOURCES state.',
      },
    ],
    conflictsWith: ['src-sa-qiwa-conflict-a'],
    supersededBy: null,
  },

  'src-tp-vfs-intake': {
    id: 'src-tp-vfs-intake',
    title: 'VFS Global Commercial Intake & Optional Value-Added Services Policy',
    jurisdictionCode: 'ALL',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    issuingAuthorityId: 'auth-tp-vfs',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    impactLevel: IMPACT_LEVELS.LOW,
    canonicalUrl: 'https://www.vfsglobal.com/',
    effectiveDate: '2026-04-01',
    lastCheckedAt: '2026-12-11',
    lastVerifiedAt: '2026-12-11',
    expiresAt: '2027-04-01',
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-04-01',
        lastCheckedAt: '2026-12-11',
        lastVerifiedAt: '2026-12-11',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'TP-VFS-2026',
        changeSummary: 'Explicitly separates optional commercial add-ons from mandatory government intake.',
        ruleSnapshot: {
          decisionAuthority: 'Third-party intake centre does NOT adjudicate visas or passports',
          optionalAddOns: 'SMS alerts, lounge access, and courier extras are commercial add-ons and never guarantee approval',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-11',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified third-party separation disclaimer.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },

  'src-tp-bls-attestation': {
    id: 'src-tp-bls-attestation',
    title: 'BLS International Consular Logistics & Courier Policy',
    jurisdictionCode: 'ALL',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    issuingAuthorityId: 'auth-tp-bls',
    serviceCategory: SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    impactLevel: IMPACT_LEVELS.LOW,
    canonicalUrl: 'https://www.blsindia-international.com/',
    effectiveDate: '2026-04-01',
    lastCheckedAt: '2026-12-11',
    lastVerifiedAt: '2026-12-11',
    expiresAt: '2027-04-01',
    staleAfterDays: DEFAULT_STALE_AFTER_DAYS,
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
    version: '1.0.0',
    versionHistory: [
      {
        version: '1.0.0',
        effectiveDate: '2026-04-01',
        lastCheckedAt: '2026-12-11',
        lastVerifiedAt: '2026-12-11',
        reviewerStatus: REVIEWER_STATUSES.REVIEWED_APPROVED,
        reviewerRole: 'consular_reviewer',
        circularRef: 'TP-BLS-2026',
        changeSummary: 'Commercial logistics separation for consular and attestation intake.',
        ruleSnapshot: {
          decisionAuthority: 'BLS International handles logistics only; legal rules belong to MEA / host missions',
          optionalAddOns: 'Form-filling or premium lounge fees are optional commercial charges',
        },
        supersededBy: null,
        supersedes: null,
      },
    ],
    reviewerNotes: [
      {
        authorRole: 'consular_reviewer',
        reviewedAt: '2026-12-11',
        decision: REVIEWER_STATUSES.REVIEWED_APPROVED,
        note: 'Verified third-party commercial boundary notice.',
      },
    ],
    conflictsWith: [],
    supersededBy: null,
  },
});

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  [SERVICE_CATEGORIES.WORK_MIGRATION]: {
    en: 'Overseas Employment & Emigration (eMigrate / Work Visa)',
    hi: 'विदेश रोजगार एवं उत्प्रवास (eMigrate / कार्य वीज़ा)',
    bn: 'বিদেশি কর্মসংস্থান ও অভিবাসন (eMigrate / কাজের ভিসা)',
    ta: 'வெளிநாட்டு வேலைவாய்ப்பு & குடியேற்றம் (eMigrate / பணி விசா)',
    te: 'విదేశీ ఉద్యోగం & వలస (eMigrate / వర్క్ వీసా)',
  },
  [SERVICE_CATEGORIES.CONSULAR_PASSPORT]: {
    en: 'Passport Renewal, PCC & Consular Grievances',
    hi: 'पासपोर्ट नवीनीकरण, PCC और कांसुलर शिकायतें',
    bn: 'পাসপোর্ট নবায়ন, PCC ও কনস্যুলার অভিযোগ',
    ta: 'பாஸ்போர்ட் புதுப்பித்தல், PCC & தூதரக குறைதீர்',
    te: 'పాస్‌పోర్ట్ పునరుద్ధరణ, PCC & కాన్సులర్ ఫిర్యాదులు',
  },
  [SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION]: {
    en: 'Foreign Entry, eVisa & Border Declarations',
    hi: 'विदेशी प्रवेश, eVisa और सीमा घोषणा नियम',
    bn: 'বিদেশ প্রবেশ, eVisa ও সীমান্ত ঘোষণা নিয়ম',
    ta: 'வெளிநாட்டு நுழைவு, eVisa & எல்லை அறிவிப்பு விதிகள்',
    te: 'విదేశీ ప్రవేశం, eVisa & సరిహద్దు నియమాలు',
  },
  [SERVICE_CATEGORIES.STUDY_EDUCATION]: {
    en: 'Higher Education, CAS & Academic Verification',
    hi: 'उच्च शिक्षा, CAS और शैक्षणिक सत्यापन',
    bn: 'উচ্চশিক্ষা, CAS ও একাডেমিক যাচাইকরণ',
    ta: 'உயர்கல்வி, CAS & கல்விச் சான்றிதழ் சரிபார்ப்பு',
    te: 'ఉన్నత విద్య, CAS & విద్యా ధృవీకరణ',
  },
  [SERVICE_CATEGORIES.DOCUMENT_ATTESTATION]: {
    en: 'Hague Apostille & Embassy Attestation',
    hi: 'हेग अपोस्टिल और दूतावास सत्यापन',
    bn: 'হেগ অ্যাপোস্টিল ও দূতাবাস সত্যায়ন',
    ta: 'ஹேக் அப்போஸ்டில் & தூதரக சான்றளிப்பு',
    te: 'హేగ్ అపోస్టిల్ & రాయబార కార్యాలయ ధృవీకరణ',
  },
});

export const OVERSEAS_RULE_ITEMS = Object.freeze([
  {
    id: 'rule-in-passport-buffer',
    sourceId: 'src-in-passport-validity',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    applicableCategories: [
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
    ],
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'Short Validity Passport (SVP) / Passport Re-issue',
    actionableGuidance: {
      ruleWindow: 'Re-issue recommended before dropping below 6 months destination buffer (permitted up to 1 year prior to expiry).',
    },
    translations: {
      en: {
        title: 'Check Passport Validity Buffer Before Renewal or Travel',
        plainLanguage:
          'Many countries refuse entry if your Indian passport has less than 6 months validity left. Apply for re-issue on Passport Seva or at the Indian Mission abroad well in advance.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'यात्रा या नवीनीकरण से पहले पासपोर्ट की वैधता अवधि जांचें',
        plainLanguage:
          'कई देश 6 महीने से कम वैधता वाले पासपोर्ट पर प्रवेश नहीं देते। Passport Seva या विदेश स्थित भारतीय मिशन के माध्यम से समय रहते पासपोर्ट Re-issue के लिए आवेदन करें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'ভ্রমণ বা নবায়নের আগে পাসপোর্টের মেয়াদ যাচাই করুন',
        plainLanguage:
          'অনেক দেশ ৬ মাসের কম মেয়াদ থাকা পাসপোর্টে প্রবেশের অনুমতি দেয় না। Passport Seva বা বিদেশের ভারতীয় মিশনের মাধ্যমে আগেই Passport Re-issue আবেদন করুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'பயணம் அல்லது புதுப்பித்தலுக்கு முன் பாஸ்போர்ட் செல்லுபடி காலத்தைச் சரிபார்க்கவும்',
        plainLanguage:
          'பல நாடுகள் 6 மாதங்களுக்குக் குறைவான செல்லுபடி கொண்ட பாஸ்போர்ட்டில் அனுமதிப்பதில்லை. Passport Seva அல்லது வெளிநாட்டு இந்திய தூதரகத்தில் முன்கூட்டியே Re-issue விண்ணப்பிக்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'ప్రయాణానికి ముందు పాస్‌పోర్ట్ చెల్లుబాటు గడువును తనిఖీ చేయండి',
        plainLanguage:
          'చాలా దేశాలు 6 నెలల కంటే తక్కువ చెల్లుబాటు ఉన్న పాస్‌పోర్ట్‌లను అనుమతించవు. Passport Seva ద్వారా ముందే Re-issue కోసం దరఖాస్తు చేసుకోండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-in-emigrate-ecr',
    sourceId: 'src-in-emigrate-ecr',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'Emigration Check Required (ECR) & PBBY',
    actionableGuidance: {
      ruleWindow: 'PoE emigration clearance & active PBBY policy mandatory prior to departure for ECR holders travelling to notified countries.',
    },
    translations: {
      en: {
        title: 'Verify ECR Clearance, Registered Agent & PBBY Insurance on eMigrate',
        plainLanguage:
          'If your passport is marked ECR and you are travelling to a notified country for employment, verify your recruiting agent and digital contract on eMigrate and ensure PBBY insurance is active.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'eMigrate पर ECR स्वीकृति, पंजीकृत एजेंट और PBBY बीमा जांचें',
        plainLanguage:
          'यदि आपके पासपोर्ट पर ECR अंकित है और आप अधिसूचित देश में रोजगार के लिए जा रहे हैं, तो eMigrate पर एजेंट पंजीकरण, डिजिटल अनुबंध और PBBY बीमा अवश्य जांचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'eMigrate-এ ECR ছাড়পত্র, নিবন্ধিত এজেন্ট ও PBBY বীমা যাচাই করুন',
        plainLanguage:
          'আপনার পাসপোর্টে ECR থাকলে এবং তালিকাভুক্ত দেশে চাকরির জন্য গেলে eMigrate-এ এজেন্টের নিবন্ধন, ডিজিটাল চুক্তি ও PBBY বীমা অবশ্যই যাচাই করুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'eMigrate தளத்தில் ECR அனுமதி, பதிவுபெற்ற முகவர் & PBBY காப்பீட்டைச் சரிபார்க்கவும்',
        plainLanguage:
          'உங்கள் பாஸ்போர்ட்டில் ECR என இருந்தால், அறிவிக்கப்பட்ட நாட்டிற்கு வேலைக்குச் செல்லும் முன் eMigrate-ல் முகவர் பதிவு மற்றும் PBBY காப்பீட்டைச் சரிபார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'eMigrate లో ECR క్లియరెన్స్, రిజిస్టర్డ్ ఏజెంట్ & PBBY బీమాను ధృవీకరించండి',
        plainLanguage:
          'మీ పాస్‌పోర్ట్‌పై ECR ఉంటే, ఉద్యోగం కోసం వెళ్లే ముందు eMigrate లో ఏజెంట్ నమోదు మరియు PBBY బీమాను తప్పనిసరిగా తనిఖీ చేయండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-in-apostille-distinction',
    sourceId: 'src-in-mea-apostille',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    serviceCategory: SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    impactLevel: IMPACT_LEVELS.MEDIUM,
    legalTermPreserved: 'Hague Apostille vs. Embassy Attestation',
    actionableGuidance: {
      ruleWindow: 'Complete State HRD/Home/SDM pre-authentication before submitting to MEA.',
    },
    translations: {
      en: {
        title: 'Match Apostille vs Embassy Attestation to Destination Treaty Status',
        plainLanguage:
          'Countries in the Hague Apostille Convention (like UK and Germany) accept MEA Apostille. Non-member countries (like UAE and Saudi Arabia) require MEA Attestation plus destination embassy attestation.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'गंतव्य देश के अनुसार Apostille या दूतावास सत्यापन चुनें',
        plainLanguage:
          'हेग कन्वेंशन के सदस्य देशों (जैसे UK, जर्मनी) के लिए MEA Apostille मान्य है, जबकि UAE या सऊदी अरब जैसे देशों के लिए MEA सत्यापन के बाद दूतावास सत्यापन आवश्यक है।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'গন্তব্য দেশের নিয়ম অনুযায়ী Apostille বা দূতাবাস সত্যায়ন বেছে নিন',
        plainLanguage:
          'হেগ কনভেনশনভুক্ত দেশে (যেমন UK, জার্মানি) MEA Apostille প্রযোজ্য, আর UAE বা সৌদি আরবের মতো দেশে MEA সত্যায়নের পর দূতাবাস সত্যায়ন লাগে।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'நாட்டின் அடிப்படையில் Apostille அல்லது தூதரக சான்றளிப்பைத் தேர்வு செய்யவும்',
        plainLanguage:
          'ஹேக் ஒப்பந்த நாடுகளுக்கு (UK, ஜெர்மனி) MEA Apostille போதுமானது; UAE மற்றும் சவுதி அரேபியா போன்ற நாடுகளுக்கு தூதரக சான்றளிப்பும் தேவை.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'దేశాన్ని బట్టి Apostille లేదా రాయబార కార్యాలయ ధృవీకరణను ఎంచుకోండి',
        plainLanguage:
          'హేగ్ ఒప్పంద దేశాలకు (UK, జర్మనీ) MEA Apostille సరిపోతుంది; UAE మరియు సౌదీ అరేబియాకు అదనపు రాయబార కార్యాలయ ధృవీకరణ అవసరం.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-in-madad-grievance',
    sourceId: 'src-in-mea-madad',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    jurisdictionCode: 'IN',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    impactLevel: IMPACT_LEVELS.MEDIUM,
    legalTermPreserved: 'MADAD Consular Grievance Reference',
    actionableGuidance: {
      ruleWindow: 'Log consular assistance requests directly on madad.gov.in; never share portal passwords.',
    },
    translations: {
      en: {
        title: 'Use Official MEA MADAD Portal for Consular Assistance Requests',
        plainLanguage:
          'Register employment disputes, withheld passport complaints, or consular distress requests directly on madad.gov.in so the Indian Mission can track the case.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'कांसुलर सहायता के लिए आधिकारिक MEA MADAD पोर्टल का उपयोग करें',
        plainLanguage:
          'पासपोर्ट रोके जाने या रोजगार विवाद जैसी कांसुलर समस्याओं को सीधे madad.gov.in पर दर्ज करें ताकि भारतीय दूतावास आधिकारिक रूप से सहायता कर सके।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'কনস্যুলার সহায়তার জন্য সরকারি MEA MADAD পোর্টাল ব্যবহার করুন',
        plainLanguage:
          'পাসপোর্ট আটকে রাখা বা কর্মসংস্থান সংক্রান্ত সমস্যা সরাসরি madad.gov.in পোর্টালে নথিভুক্ত করুন যাতে ভারতীয় মিশন সহায়তা করতে পারে।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'தூதரக உதவிக்கு அதிகாரப்பூர்வ MEA MADAD தளத்தைப் பயன்படுத்தவும்',
        plainLanguage:
          'பாஸ்போர்ட் முடக்கம் அல்லது பணிப் புகார்களை நேரடியாக madad.gov.in தளத்தில் பதிவு செய்யவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'కాన్సులర్ సహాయం కోసం అధికారిక MEA MADAD పోర్టల్‌ను ఉపయోగించండి',
        plainLanguage:
          'పాస్‌పోర్ట్ నిలిపివేత లేదా ఉద్యోగ సమస్యలను నేరుగా madad.gov.in లో నమోదు చేయండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-ae-mohre-contract',
    sourceId: 'src-ae-mohre-contract',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'AE',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'MOHRE Standard Employment Contract / Employer Fee Rule',
    actionableGuidance: {
      ruleWindow: 'Updated Sep 2026: Confirm MOHRE digital contract parity with eMigrate and retain passport custody.',
    },
    translations: {
      en: {
        title: 'UAE MOHRE Digital Contract Match & Worker Passport Protection',
        plainLanguage:
          'Employers in the UAE must issue an official MOHRE offer contract matching the eMigrate terms for ECR workers. Employers are prohibited from confiscating your passport or charging statutory visa fees.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'UAE MOHRE डिजिटल अनुबंध मिलान और पासपोर्ट सुरक्षा नियम',
        plainLanguage:
          'UAE में नियोक्ता को आधिकारिक MOHRE अनुबंध देना अनिवार्य है जो ECR श्रमिकों के लिए eMigrate शर्तों से मेल खाए। नियोक्ता आपका पासपोर्ट अपने पास नहीं रख सकता।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'UAE MOHRE ডিজিটাল চুক্তি মিল ও পাসপোর্ট সুরক্ষা নিয়ম',
        plainLanguage:
          'UAE নিয়োগকর্তাকে সরকারি MOHRE চুক্তিপত্র দিতে হবে যা ECR কর্মীদের eMigrate শর্তের সাথে মিলবে। নিয়োগকর্তা আপনার পাসপোর্ট আটকে রাখতে পারবেন না।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'UAE MOHRE டிஜிட்டல் ஒப்பந்தம் & பாஸ்போர்ட் பாதுகாப்பு விதி',
        plainLanguage:
          'UAE நிறுவனங்கள் அதிகாரப்பூர்வ MOHRE ஒப்பந்தம் வழங்க வேண்டும். தொழிலாளியின் பாஸ்போர்ட்டை நிறுவனம் பறிமுதல் செய்வது சட்டவிரோதம்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'UAE MOHRE డిజిటల్ ఒప్పందం మరియు పాస్‌పోర్ట్ రక్షణ నియమం',
        plainLanguage:
          'UAE యజమానులు అధికారిక MOHRE ఒప్పందాన్ని ఇవ్వాలి మరియు కార్మికుల పాస్‌పోర్ట్‌లను స్వాధీనం చేసుకోకూడదు.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-ae-icp-entry',
    sourceId: 'src-ae-icp-entry',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'AE',
    serviceCategory: SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
    impactLevel: IMPACT_LEVELS.MEDIUM,
    legalTermPreserved: 'ICP Entry Permit Verification & Cancellation Grace',
    actionableGuidance: {
      ruleWindow: 'Verify entry permit authenticity on icp.gov.ae and check printed grace expiry date upon cancellation.',
    },
    translations: {
      en: {
        title: 'Verify UAE Entry Permit on ICP Portal & Check Printed Grace Window',
        plainLanguage:
          'Before boarding, confirm your UAE entry permit validity directly on icp.gov.ae. When changing jobs or cancelling residence, follow the exact final-exit date printed on your ICP cancellation notice.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'ICP पोर्टल पर UAE एंट्री परमिट और ग्रेस अवधि जांचें',
        plainLanguage:
          'यात्रा से पहले icp.gov.ae पर अपना प्रवेश परमिट जांचें। वीज़ा रद्द होने पर ICP रद्दीकरण पत्र पर दर्ज अंतिम तिथि का पालन करें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'ICP পোর্টালে UAE এন্ট্রি পারমিট ও গ্রেস সময়সীমা যাচাই করুন',
        plainLanguage:
          'ভ্রমণের আগে icp.gov.ae-তে আপনার এন্ট্রি পারমিট যাচাই করুন এবং ভিসা বাতিল হলে নোটিশে লেখা শেষ তারিখ অনুসরণ করুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'ICP தளத்தில் UAE நுழைவு அனுமதி & சலுகை காலத்தைச் சரிபார்க்கவும்',
        plainLanguage:
          'பயணத்திற்கு முன் icp.gov.ae தளத்தில் நுழைவு அனுமதியைச் சரிபார்த்து, ரத்து அறிவிப்பில் உள்ள இறுதித் தேதியைப் பின்பற்றவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'ICP పోర్టల్‌లో UAE ఎంట్రీ పర్మిట్ & గ్రేస్ గడువును తనిఖీ చేయండి',
        plainLanguage:
          'ప్రయాణానికి ముందు icp.gov.ae లో ఎంట్రీ పర్మిట్‌ను నిర్ధారించుకోండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-gb-ukvi-evisa',
    sourceId: 'src-gb-ukvi-evisa',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'GB',
    serviceCategory: SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'UKVI eVisa / Digital Immigration Status / Share Code',
    actionableGuidance: {
      ruleWindow: 'Transitional physical BRP grace cutoff & live carrier check update pending human reviewer sign-off.',
    },
    translations: {
      en: {
        title: 'UKVI eVisa Digital Status & Carrier Check Update (Pending Review)',
        plainLanguage:
          'Link your active Indian passport to your UKVI eVisa account before international travel. A recent December 2026 UKVI carrier-check rule update is currently awaiting human verification before final guidance changes are published.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'UKVI eVisa डिजिटल स्थिति और यात्रा जांच अपडेट (समीक्षाधीन)',
        plainLanguage:
          'अंतरराष्ट्रीय यात्रा से पहले अपने सक्रिय भारतीय पासपोर्ट को UKVI eVisa खाते से लिंक करें। दिसंबर 2026 का नया उच्च-प्रभाव नियम परिवर्तन अभी मानव समीक्षा के अधीन है।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'UKVI eVisa ডিজিটাল স্ট্যাটাস ও ভ্রমণ যাচাই আপডেট (পর্যালোচনাধীন)',
        plainLanguage:
          'ভ্রমণের আগে আপনার বর্তমান ভারতীয় পাসপোর্ট UKVI eVisa অ্যাকাউন্টের সাথে যুক্ত করুন। ডিসেম্বর ২০২৬-এর উচ্চ-প্রভাব পরিবর্তনটি মানব পর্যালোচনার অপেক্ষায় রয়েছে।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'UKVI eVisa டிஜிட்டல் நிலை & பயணச் சரிபார்ப்பு (மனித மதிப்பாய்வில்)',
        plainLanguage:
          'பயணத்திற்கு முன் உங்கள் தற்போதைய இந்திய பாஸ்போர்ட்டை UKVI eVisa கணக்குடன் இணைக்கவும். டிசம்பர் 2026 விதி மாற்றம் மனித மதிப்பாய்வில் உள்ளது.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'UKVI eVisa డిజిటల్ స్థితి & ప్రయాణ నవీకరణ (సమీక్షలో ఉంది)',
        plainLanguage:
          'ప్రయాణానికి ముందు మీ పాస్‌పోర్ట్‌ను UKVI eVisa ఖాతాకు లింక్ చేయండి. ఈ కొత్త నియమ మార్పు మానవ సమీక్ష కోసం వేచి ఉంది.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-gb-ukvi-study',
    sourceId: 'src-gb-ukvi-study',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'GB',
    serviceCategory: SERVICE_CATEGORIES.STUDY_EDUCATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'CAS & Immigration Health Surcharge (IHS)',
    actionableGuidance: {
      ruleWindow: 'Confirm current UKVI maintenance funds, CAS details, and dependant restrictions directly on GOV.UK.',
    },
    translations: {
      en: {
        title: 'UK Student Route CAS, Dependant Rules & Health Surcharge Check',
        plainLanguage:
          'A UK Student Visa requires a valid Confirmation of Acceptance for Studies (CAS). Check course-level dependant restrictions and live IHS/maintenance amounts directly on GOV.UK before payment.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'UK छात्र वीज़ा CAS, आश्रित नियम और स्वास्थ्य शुल्क जांच',
        plainLanguage:
          'UK छात्र वीज़ा के लिए वैध CAS आवश्यक है। भुगतान से पहले GOV.UK पर आश्रित पात्रता और अद्यतन शुल्क नियम अवश्य जांचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'UK স্টুডেন্ট ভিসা CAS, নির্ভরশীল নিয়ম ও স্বাস্থ্য সারচার্জ যাচাই',
        plainLanguage:
          'UK স্টুডেন্ট ভিসার জন্য বৈধ CAS প্রয়োজন। ফি জমা দেওয়ার আগে GOV.UK-তে বর্তমান নিয়ম যাচাই করুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'UK மாணவர் விசா CAS, சார்ந்தோர் விதி & சுகாதாரக் கட்டணம்',
        plainLanguage:
          'UK மாணவர் விசாவிற்கு செல்லுபடியாகும் CAS அவசியம்; கட்டணம் செலுத்தும் முன் GOV.UK தளத்தில் நேரடி விதிகளைச் சரிபார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'UK విద్యార్థి వీసా CAS మరియు ఆరోగ్య సర్‌చార్జ్ తనిఖీ',
        plainLanguage:
          'UK విద్యార్థి వీసా కోసం చెల్లుబాటు అయ్యే CAS అవసరం; చెల్లింపు ముందు GOV.UK లో తాజా నియమాలను చూడండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-de-work-aps',
    sourceId: 'src-de-aps-work',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'DE',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'Anabin / ZAB Equivalence & Chancenkarte',
    actionableGuidance: {
      ruleWindow: 'Check degree equivalence in Anabin/ZAB and use German Consular Services Portal where enabled.',
    },
    translations: {
      en: {
        title: 'Germany Work Visa Degree Recognition & Auslandsportal Pre-Check',
        plainLanguage:
          'Verify whether your Indian university and degree are listed as recognised in Anabin (or obtain a ZAB assessment) before applying for an EU Blue Card or Opportunity Card.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'जर्मनी कार्य वीज़ा के लिए डिग्री मान्यता (Anabin/ZAB) जांचें',
        plainLanguage:
          'EU Blue Card या Opportunity Card के लिए आवेदन से पहले Anabin या ZAB में अपनी डिग्री की मान्यता जांचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'জার্মানি ওয়ার্ক ভিসার আগে ডিগ্রির স্বীকৃতি (Anabin/ZAB) যাচাই করুন',
        plainLanguage:
          'EU Blue Card বা Opportunity Card আবেদনের আগে Anabin বা ZAB-তে আপনার ডিগ্রির স্বীকৃতি দেখে নিন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'ஜெர்மனி பணி விசாவிற்கு முன் பட்டப் படிப்பு அங்கீகாரத்தை (Anabin/ZAB) சரிபார்க்கவும்',
        plainLanguage:
          'EU Blue Card அல்லது Opportunity Card விண்ணப்பிக்கும் முன் Anabin அல்லது ZAB அங்கீகாரத்தைச் சரிபார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'జర్మనీ వర్క్ వీసాకు ముందు డిగ్రీ గుర్తింపును (Anabin/ZAB) తనిఖీ చేయండి',
        plainLanguage:
          'EU Blue Card కోసం దరఖాస్తు చేసే ముందు Anabin లో మీ డిగ్రీ గుర్తింపును చూసుకోండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-de-student-aps',
    sourceId: 'src-de-student-aps',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'DE',
    serviceCategory: SERVICE_CATEGORIES.STUDY_EDUCATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'APS India Academic Certificate',
    actionableGuidance: {
      ruleWindow: 'Obtain APS certificate before German student visa appointment unless exempted.',
    },
    translations: {
      en: {
        title: 'Germany Student Route APS Verification Prerequisite',
        plainLanguage:
          'Indian applicants for German university degrees generally require an APS India verification certificate prior to booking the national student visa slot.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'जर्मनी छात्र वीज़ा के लिए APS सत्यापन पूर्व-शर्त',
        plainLanguage:
          'जर्मनी में विश्वविद्यालय अध्ययन के लिए वीज़ा स्लॉट से पहले सामान्यतः APS India प्रमाणपत्र आवश्यक होता है।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'জার্মানি স্টুডেন্ট ভিসার জন্য APS যাচাইকরণ পূর্বশর্ত',
        plainLanguage:
          'জার্মানিতে পড়াশোনার ভিসা আবেদনের আগে সাধারণত APS India সনদ প্রয়োজন হয়।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'ஜெர்மனி மாணவர் விசாவிற்கான APS சான்றிதழ் முன்நிபந்தனை',
        plainLanguage:
          'ஜெர்மனியில் உயர்கல்வி விசாவிற்கு விண்ணப்பிக்கும் முன் பொதுவாக APS India சான்றிதழ் தேவைப்படுகிறது.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'జర్మనీ విద్యార్థి వీసా కోసం APS ధృవీకరణ నిబంధన',
        plainLanguage:
          'జర్మనీ విద్యార్థి వీసాకు ముందు సాధారణంగా APS India ధృవీకరణ పత్రం అవసరం.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-sg-mom-compass',
    sourceId: 'src-sg-mom-compass',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SG',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'MOM In-Principle Approval (IPA) & COMPASS',
    actionableGuidance: {
      ruleWindow: 'Confirm employer-sponsored MOM IPA directly via official verification before departure.',
    },
    translations: {
      en: {
        title: 'Singapore MOM Employment Pass (COMPASS) & IPA Pre-Travel Check',
        plainLanguage:
          'Your prospective Singapore employer applies to MOM under COMPASS. Verify your In-Principle Approval (IPA) letter directly with MOM official tools before resigning or travelling.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सिंगापुर MOM Employment Pass (COMPASS) और IPA जांच',
        plainLanguage:
          'सिंगापुर में नियोक्ता MOM पोर्टल पर आवेदन करता है। यात्रा से पहले अपने IPA पत्र की सत्यता आधिकारिक MOM टूल से अवश्य जांचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'সিঙ্গাপুর MOM Employment Pass (COMPASS) ও IPA যাচাই',
        plainLanguage:
          'সিঙ্গাপুরে নিয়োগকর্তা MOM-এ আবেদন করেন। ভ্রমণের আগে সরকারি MOM টুল দিয়ে আপনার IPA চিঠি যাচাই করুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'சிங்கப்பூர் MOM Employment Pass (COMPASS) & IPA சரிபார்ப்பு',
        plainLanguage:
          'பயணத்திற்கு முன் உங்கள் IPA கடிதத்தை அதிகாரப்பூர்வ MOM இணையதளத்தில் சரிபார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'సింగపూర్ MOM Employment Pass (COMPASS) & IPA తనిఖీ',
        plainLanguage:
          'ప్రయాణానికి ముందు మీ IPA లేఖను అధికారిక MOM పోర్టల్‌లో తనిఖీ చేసుకోండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-sg-ica-arrival',
    sourceId: 'src-sg-ica-arrival',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SG',
    serviceCategory: SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
    impactLevel: IMPACT_LEVELS.LOW,
    legalTermPreserved: 'SG Arrival Card (SGAC)',
    actionableGuidance: {
      ruleWindow: 'Submit SG Arrival Card free on official ICA channels within 3 days before arrival.',
    },
    translations: {
      en: {
        title: 'Singapore ICA Arrival Card Official Free Submission',
        plainLanguage:
          'Submit the SG Arrival Card only on official ICA web/app channels. Submission is completely free—avoid commercial lookalike websites.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सिंगापुर ICA अराइवल कार्ड आधिकारिक निःशुल्क जमा करें',
        plainLanguage:
          'SG Arrival Card केवल आधिकारिक ICA वेबसाइट या ऐप पर निःशुल्क जमा करें और अनधिकृत शुल्क लेने वाली साइटों से बचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'সিঙ্গাপুর ICA অ্যারাইভাল কার্ড সরকারি বিনামূল্যের জমা',
        plainLanguage:
          'SG Arrival Card শুধুমাত্র সরকারি ICA পোর্টাল বা অ্যাপে বিনামূল্যে জমা দিন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'சிங்கப்பூர் ICA வருகை அட்டை இலவச அதிகாரப்பூர்வ பதிவு',
        plainLanguage:
          'SG Arrival Card-ஐ அதிகாரப்பூர்வ ICA இணையதளம் அல்லது செயலியில் மட்டுமே இலவசமாகச் சமர்ப்பிக்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'సింగపూర్ ICA అరైవల్ కార్డ్ ఉచిత అధికారిక సమర్పణ',
        plainLanguage:
          'SG Arrival Card ను అధికారిక ICA పోర్టల్‌లో మాత్రమే ఉచితంగా సమర్పించండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-sa-mofa-stale',
    sourceId: 'src-sa-mofa-stale',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SA',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'MOFA Consular Legalisation',
    actionableGuidance: {
      ruleWindow: 'SUPPRESSED: 14-day local attestation validity claim withheld because source is stale/expired.',
    },
    translations: {
      en: {
        title: 'Saudi MOFA Consular Legalisation (Stale Source — Suppressed)',
        plainLanguage:
          'Our local verification snapshot for this Saudi MOFA circular has expired and its reference link is flagged stale. Verify current requirements directly on mofa.gov.sa.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सऊदी MOFA कांसुलर सत्यापन (पुरानी/अमान्य जानकारी दबाई गई)',
        plainLanguage:
          'इस सऊदी MOFA परिपत्र का सत्यापन पुराना और समय-सीमा समाप्त है, इसलिए सटीक नियम दबा दिए गए हैं। सीधे mofa.gov.sa पर जांचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'সৌদি MOFA কনস্যুলার সত্যায়ন (মেয়াদোত্তীর্ণ সূত্র — স্থগিত)',
        plainLanguage:
          'এই সৌদি MOFA সূত্রের যাচাইকরণ মেয়াদোত্তীর্ণ হওয়ায় কার্যকর নির্দেশাবলি স্থগিত রাখা হয়েছে। সরাসরি mofa.gov.sa দেখুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'சவுதி MOFA தூதரக சான்றளிப்பு (காலாவதியான ஆதாரம் — நிறுத்தப்பட்டது)',
        plainLanguage:
          'இந்த சவுதி MOFA ஆதாரம் காலாவதியானதால் தகவல்கள் நிறுத்தி வைக்கப்பட்டுள்ளன; mofa.gov.sa-ல் நேரடியாகச் சரிபார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'సౌదీ MOFA ధృవీకరణ (గడువు ముగిసిన మూలం)',
        plainLanguage:
          'ఈ మూలం పాతబడినందున వివరాలు నిలిపివేయబడ్డాయి; mofa.gov.sa లో చూడండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-sa-qiwa-conflict',
    sourceId: 'src-sa-qiwa-conflict-a',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    jurisdictionCode: 'SA',
    serviceCategory: SERVICE_CATEGORIES.WORK_MIGRATION,
    impactLevel: IMPACT_LEVELS.HIGH,
    legalTermPreserved: 'Qiwa Contract Notice & Mobility Rule',
    actionableGuidance: {
      ruleWindow: 'SUPPRESSED: 60-day vs 90-day transfer notice conflict unresolved between Snapshot A and B.',
    },
    translations: {
      en: {
        title: 'Saudi Qiwa Contract Mobility Notice (Conflicting Sources — Suppressed)',
        plainLanguage:
          'Two indexed Qiwa rule snapshots conflict on transfer notice timelines. Actionable timeline claims are suppressed; consult qiwa.sa directly.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सऊदी Qiwa अनुबंध स्थानांतरण नियम (परस्पर विरोधी स्रोत — दबाया गया)',
        plainLanguage:
          'Qiwa स्थानांतरण नोटिस अवधि पर दो स्रोतों में टकराव है। सीधे qiwa.sa पर आधिकारिक शर्तें जांचें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'সৌদি Qiwa চুক্তি স্থানান্তর নিয়ম (বিরোধপূর্ণ সূত্র — স্থগিত)',
        plainLanguage:
          'Qiwa স্থানান্তর নোটিশ সময়সীমা নিয়ে দুটি উৎসের মধ্যে অসঙ্গতি রয়েছে; সরাসরি qiwa.sa যাচাই করুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'சவுதி Qiwa ஒப்பந்த மாற்ற விதி (முரண்பட்ட ஆதாரங்கள் — நிறுத்தப்பட்டது)',
        plainLanguage:
          'Qiwa ஒப்பந்த மாற்ற காலக்கெடுவில் முரண்பாடு உள்ளதால் qiwa.sa தளத்தில் நேரடியாகச் சரிபார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'సౌదీ Qiwa ఒప్పంద నియమం (విరుద్ధమైన మూలాలు)',
        plainLanguage:
          'రెండు మూలాల మధ్య విభేదం ఉన్నందున qiwa.sa లో నేరుగా ధృవీకరించండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-tp-vfs-boundary',
    sourceId: 'src-tp-vfs-intake',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    jurisdictionCode: 'ALL',
    serviceCategory: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    applicableCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
    ],
    impactLevel: IMPACT_LEVELS.LOW,
    legalTermPreserved: 'Outsourced Commercial Intake (Non-Decisive)',
    actionableGuidance: {
      ruleWindow: 'Third-party optional services (SMS, lounge, courier) are never mandatory for approval.',
    },
    translations: {
      en: {
        title: 'Third-Party Intake Policy (VFS Global): Logistics Only, Optional Add-Ons',
        plainLanguage:
          'Outsourced visa/consular centres collect biometrics and documents as logistics contractors. Paid add-ons like SMS alerts, lounge access, or courier extras are strictly optional and do not influence official decisions.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'तृतीय-पक्ष केंद्र नीति (VFS Global): केवल लॉजिस्टिक्स, अतिरिक्त सेवाएं वैकल्पिक',
        plainLanguage:
          'आउटसोर्स केंद्र केवल दस्तावेज़ व बायोमेट्रिक लेते हैं। SMS या लाउंज जैसी अतिरिक्त सशुल्क सेवाएं वैकल्पिक हैं और वीज़ा निर्णय को प्रभावित नहीं करतीं।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'তৃতীয় পক্ষের কেন্দ্র নীতি (VFS Global): শুধুমাত্র লজিস্টিক্স, অতিরিক্ত সেবা ঐচ্ছিক',
        plainLanguage:
          'আউটসোর্স কেন্দ্র কেবল কাগজপত্র গ্রহণ করে। SMS বা লাউঞ্জের মতো অর্থপ্রদত্ত সুবিধা সম্পূর্ণ ঐচ্ছিক।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'மூன்றாம் தரப்பு மையக் கொள்கை (VFS Global): விருப்பக் கட்டணச் சேவைகள் கட்டாயமில்லை',
        plainLanguage:
          'வெளி முகமை மையங்கள் விண்ணப்பங்களைச் சேகரிக்க மட்டுமே உதவுகின்றன; SMS அல்லது லவுஞ்ச் சேவைகள் கட்டாயமில்லை.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'థర్డ్-పార్టీ కేంద్రం విధానం (VFS Global): అదనపు సేవలు ఐచ్ఛికం మాత్రమే',
        plainLanguage:
          'అవుట్‌సోర్స్ కేంద్రాలు పత్రాల సేకరణ మాత్రమే చేస్తాయి; SMS లేదా లాంజ్ సేవలు తప్పనిసరి కాదు.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'rule-tp-bls-boundary',
    sourceId: 'src-tp-bls-attestation',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    jurisdictionCode: 'ALL',
    serviceCategory: SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    applicableCategories: [
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    impactLevel: IMPACT_LEVELS.LOW,
    legalTermPreserved: 'Outsourced Consular Logistics Contractor',
    actionableGuidance: {
      ruleWindow: 'Verify government statutory schedule separately from contractor logistics fees.',
    },
    translations: {
      en: {
        title: 'Third-Party Logistics Policy (BLS): Separate Service Charges from Statutory Fees',
        plainLanguage:
          'When consular or attestation submissions go through BLS International, separate official MEA/embassy rules and statutory fees from optional commercial form-assist or courier charges.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'तृतीय-पक्ष लॉजिस्टिक्स नीति (BLS): सरकारी शुल्क और सेवा शुल्क अलग समझें',
        plainLanguage:
          'BLS के माध्यम से आवेदन करते समय सरकारी/दूतावास नियमों को वैकल्पिक वाणिज्यिक सेवा शुल्क से अलग रखें।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'তৃতীয় পক্ষের লজিস্টিক্স নীতি (BLS): সরকারি ফি ও সার্ভিস চার্জ আলাদা রাখুন',
        plainLanguage:
          'BLS-এর মাধ্যমে জমা দেওয়ার সময় সরকারি নিয়ম ও ফি-কে ঐচ্ছিক বাণিজ্যিক চার্জ থেকে আলাদা রাখুন।',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'மூன்றாம் தரப்பு தளவாடக் கொள்கை (BLS): அரசு கட்டணமும் சேவைக் கட்டணமும் வேறு',
        plainLanguage:
          'BLS வழியாக விண்ணப்பிக்கும்போது அரசு விதிகளையும் விருப்ப வணிகக் கட்டணங்களையும் தனித்தனியாகப் பார்க்கவும்.',
        status: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'థర్డ్-పార్టీ లాజిస్టిక్స్ విధానం (BLS): ప్రభుత్వ రుసుములు వేరు',
        plainLanguage:
          'BLS ద్వారా దరఖాస్తు చేసేటప్పుడు ప్రభుత్వ నియమాలను వాణిజ్య సేవా ఛార్జీల నుండి వేరుగా ఉంచండి.',
        status: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
]);

export const CHECKLIST_TEMPLATES = Object.freeze([
  {
    id: 'chk-passport-validity',
    ruleId: 'rule-in-passport-buffer',
    sourceId: 'src-in-passport-validity',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    categories: [
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
    ],
    labels: {
      en: 'Confirm Indian passport validity buffer and blank pages on official Passport Seva / destination portal',
      hi: 'आधिकारिक Passport Seva पर पासपोर्ट वैधता अवधि और खाली पृष्ठ जांचें',
      bn: 'Passport Seva-তে পাসপোর্টের মেয়াদ ও ফাঁকা পাতা যাচাই করুন',
      ta: 'Passport Seva தளத்தில் பாஸ்போர்ட் செல்லுபடி மற்றும் வெற்றுப் பக்கங்களைச் சரிபார்க்கவும்',
      te: 'Passport Seva లో పాస్‌పోర్ట్ చెల్లుబాటు మరియు ఖాళీ పేజీలను తనిఖీ చేయండి',
    },
  },
  {
    id: 'chk-ecr-emigrate',
    ruleId: 'rule-in-emigrate-ecr',
    sourceId: 'src-in-emigrate-ecr',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    categories: [SERVICE_CATEGORIES.WORK_MIGRATION],
    labels: {
      en: 'Check ECR/ECNR status, Recruiting Agent registration, and PBBY insurance on emigrate.gov.in',
      hi: 'emigrate.gov.in पर ECR/ECNR स्थिति, एजेंट पंजीकरण और PBBY बीमा जांचें',
      bn: 'emigrate.gov.in-এ ECR/ECNR অবস্থা, এজেন্ট নিবন্ধন ও PBBY বীমা দেখুন',
      ta: 'emigrate.gov.in தளத்தில் ECR/ECNR நிலை, முகவர் பதிவு & PBBY காப்பீட்டைச் சரிபார்க்கவும்',
      te: 'emigrate.gov.in లో ECR/ECNR స్థితి మరియు PBBY బీమాను తనిఖీ చేయండి',
    },
  },
  {
    id: 'chk-apostille-attestation',
    ruleId: 'rule-in-apostille-distinction',
    sourceId: 'src-in-mea-apostille',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    categories: [
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.WORK_MIGRATION,
    ],
    labels: {
      en: 'Complete State HRD/Home authentication prior to MEA Apostille or Embassy attestation',
      hi: 'MEA Apostille/सत्यापन से पहले राज्य HRD/गृह विभाग प्रमाणीकरण पूरा करें',
      bn: 'MEA Apostille/সত্যায়নের আগে রাজ্য HRD/স্বরাষ্ট্র দপ্তরের সত্যায়ন সম্পন্ন করুন',
      ta: 'MEA Apostille/சான்றளிப்பிற்கு முன் மாநில HRD/உள்துறை சான்றளிப்பை முடிக்கவும்',
      te: 'MEA Apostille కు ముందు రాష్ట్ర HRD/హోమ్ ధృవీకరణ పూర్తి చేయండి',
    },
  },
  {
    id: 'chk-destination-source-verify',
    ruleId: 'rule-ae-mohre-contract',
    sourceId: 'src-ae-mohre-contract',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    categories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
    ],
    labels: {
      en: 'Cross-check destination-country circular date and any recent rule diff on the primary foreign portal',
      hi: 'गंतव्य देश के आधिकारिक पोर्टल पर परिपत्र तिथि और हालिया नियम बदलाव की पुष्टि करें',
      bn: 'গন্তব্য দেশের সরকারি পোর্টালে বিজ্ঞপ্তির তারিখ ও সাম্প্রতিক পরিবর্তন যাচাই করুন',
      ta: 'சேருமிட நாட்டின் அதிகாரப்பூர்வ தளத்தில் சுற்றறிக்கை தேதி மற்றும் விதி மாற்றத்தைச் சரிபார்க்கவும்',
      te: 'గమ్యస్థాన దేశం అధికారిక పోర్టల్‌లో తాజా నియమ మార్పు తేదీని ధృవీకరించండి',
    },
  },
  {
    id: 'chk-third-party-boundary',
    ruleId: 'rule-tp-vfs-boundary',
    sourceId: 'src-tp-vfs-intake',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    categories: [
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.TRAVEL_ENTRY_IMMIGRATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    labels: {
      en: 'Separate mandatory government requirements from optional third-party courier/lounge add-ons',
      hi: 'सरकारी अनिवार्य आवश्यकताओं को वैकल्पिक तृतीय-पक्ष सेवाओं से अलग रखें',
      bn: 'সরকারি বাধ্যতামূলক নিয়ম থেকে ঐচ্ছিক তৃতীয় পক্ষের পরিষেবা আলাদা রাখুন',
      ta: 'கட்டாய அரசு விதிகளை விருப்ப மூன்றாம் தரப்பு கட்டணச் சேவைகளிலிருந்து பிரித்துப் பார்க்கவும்',
      te: 'తప్పనిసరి ప్రభుత్వ నియమాలను ఐచ్ఛిక థర్డ్-పార్టీ ఛార్జీల నుండి వేరు చేయండి',
    },
  },
]);

export const GLOSSARY_ITEMS = Object.freeze([
  {
    id: 'gloss-ecr',
    term: 'ECR / ECNR',
    labels: {
      en: 'Emigration Check Required / Not Required — Indian passport category governing whether Protector of Emigrants clearance is needed before work travel to notified countries.',
      hi: 'ECR / ECNR — पासपोर्ट श्रेणी जो तय करती है कि अधिसूचित देशों में कार्य यात्रा से पहले PoE उत्प्रवास स्वीकृति आवश्यक है या नहीं।',
      bn: 'ECR / ECNR — পাসপোর্টের শ্রেণি যা নির্ধারণ করে তালিকাভুক্ত দেশে চাকরির আগে PoE ছাড়পত্র লাগবে কি না।',
      ta: 'ECR / ECNR — அறிவிக்கப்பட்ட நாடுகளுக்குப் பணிப் பயணம் மேற்கொள்ள PoE அனுமதி தேவையா என்பதைத் தீர்மானிக்கும் பாஸ்போர்ட் வகை.',
      te: 'ECR / ECNR — నోటిఫైడ్ దేశాలకు పని కోసం వెళ్లే ముందు PoE క్లియరెన్స్ అవసరమా కాదా అని తెలిపే పాస్‌పోర్ట్ వర్గం.',
    },
  },
  {
    id: 'gloss-apostille',
    term: 'Hague Apostille vs Embassy Attestation',
    labels: {
      en: 'Hague Convention 1961 Apostille is a single MEA certificate valid in treaty member countries; non-member countries require MEA attestation plus destination embassy attestation.',
      hi: 'हेग अपोस्टिल (1961) सदस्य देशों के लिए एकल MEA प्रमाणपत्र है; गैर-सदस्य देशों में MEA और गंतव्य दूतावास दोनों का सत्यापन लगता है।',
      bn: 'হেগ অ্যাপোস্টিল (১৯৬১) সদস্য দেশগুলোর জন্য একক MEA সনদ; অন্য দেশে MEA ও দূতাবাস উভয় সত্যায়ন লাগে।',
      ta: 'ஹேக் அப்போஸ்டில் (1961) ஒப்பந்த நாடுகளுக்கு ஒற்றை MEA சான்றிதழ்; பிற நாடுகளுக்கு MEA மற்றும் தூதரக சான்றளிப்பு இரண்டும் தேவை.',
      te: 'హేగ్ అపోస్టిల్ (1961) ఒప్పంద దేశాలకు వర్తించే ఒకే MEA ధృవీకరణ; ఇతర దేశాలకు రాయబార కార్యాలయ ధృవీకరణ కూడా అవసరం.',
    },
  },
  {
    id: 'gloss-stale-suppression',
    term: 'Stale-Content Suppression & Human Review Gate',
    labels: {
      en: 'Safety safeguard that hides unverified fees, cutoffs, or deadlines when an official source exceeds its freshness window, breaks, conflicts, or awaits human review.',
      hi: 'सुरक्षा तंत्र जो स्रोत पुराने होने, टूटने, टकराने या मानव समीक्षा लंबित होने पर अप्रमाणित शुल्क और समय-सीमा दावों को दबा देता है।',
      bn: 'নিরাপত্তা ব্যবস্থা যা কোনো সূত্র পুরোনো, অকার্যকর, বিরোধপূর্ণ বা মানব পর্যালোচনাধীন হলে যাচাইবিহীন ফি ও সময়সীমা প্রদর্শন বন্ধ রাখে।',
      ta: 'ஆதாரம் காலாவதியானாலோ, முரண்பட்டாலோ அல்லது மனித மதிப்பாய்வில் இருந்தாலோ சரிபார்க்கப்படாத கட்டணம் மற்றும் காலக்கெடுவை மறைக்கும் பாதுகாப்பு விதி.',
      te: 'మూలం పాతబడినప్పుడు లేదా మానవ సమీక్షలో ఉన్నప్పుడు ధృవీకరించని రుసుములు మరియు గడువులను నిలిపివేసే భద్రతా విధానం.',
    },
  },
]);

export const INITIAL_REVIEW_QUEUE_FIXTURES = Object.freeze([
  {
    id: 'rev-uk-evisa-2026',
    sourceId: 'src-gb-ukvi-evisa',
    type: REVIEW_QUEUE_TYPES.HIGH_IMPACT_RULE_CHANGE,
    impactLevel: IMPACT_LEVELS.HIGH,
    jurisdictionCode: 'GB',
    circularRef: 'UKVI-EVISA-2026-12',
    summary:
      'High-impact UKVI carrier travel check & BRP transition update awaiting human verification before active publication.',
    status: REVIEW_QUEUE_STATUS.PENDING,
    submittedByRole: 'policy_moderator',
    submittedAt: '2026-12-18',
    auditHistory: [
      {
        action: 'SUBMITTED',
        actorRole: 'policy_moderator',
        timestamp: '2026-12-18T09:00:00.000Z',
        rationale: 'Detected UKVI December 2026 carrier check update; held in PENDING_HUMAN_REVIEW per high-impact policy.',
      },
    ],
  },
  {
    id: 'rev-sa-conflict-2026',
    sourceId: 'src-sa-qiwa-conflict-a',
    type: REVIEW_QUEUE_TYPES.CONFLICTING_SOURCE,
    impactLevel: IMPACT_LEVELS.HIGH,
    jurisdictionCode: 'SA',
    circularRef: 'SA-QIWA-2026-B',
    summary:
      'Resolve notice-window conflict between Saudi Qiwa Snapshot A and Snapshot B before lifting stale/conflict suppression.',
    status: REVIEW_QUEUE_STATUS.PENDING,
    submittedByRole: 'consular_reviewer',
    submittedAt: '2026-12-01',
    auditHistory: [
      {
        action: 'SUBMITTED',
        actorRole: 'consular_reviewer',
        timestamp: '2026-12-01T11:30:00.000Z',
        rationale: 'Mutually conflicting transfer notice timelines detected across official Qiwa excerpts.',
      },
    ],
  },
  {
    id: 'rev-sa-stale-link-2026',
    sourceId: 'src-sa-mofa-stale',
    type: REVIEW_QUEUE_TYPES.STALE_SOURCE,
    impactLevel: IMPACT_LEVELS.HIGH,
    jurisdictionCode: 'SA',
    circularRef: 'SA-MOFA-2025-11',
    summary:
      'Saudi MOFA circular exceeded 60-day high-impact freshness threshold and link health reported STALE_LINK.',
    status: REVIEW_QUEUE_STATUS.PENDING,
    submittedByRole: 'reviewer',
    submittedAt: '2026-10-02',
    auditHistory: [
      {
        action: 'SUBMITTED',
        actorRole: 'reviewer',
        timestamp: '2026-10-02T08:15:00.000Z',
        rationale: 'Scheduled freshness check flagged expired verification window and stale link.',
      },
    ],
  },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Overseas Indian Services • Rule Change & Source Verification Engine',
    title: 'Country-Specific Overseas Service Rule Change & Source Verification',
    subtitle:
      'Verify Indian rules, destination-country rules, and third-party logistics policies with official primary citations, change diffs, stale-content suppression, and human review history.',
    countryLabel: 'Destination Country',
    languageLabel: 'Language',
    categoryLabel: 'Service Category',
    searchLabel: 'Filter rules & sources',
    searchPlaceholder: 'Search authority, rule, or circular…',
    plainModeLabel: 'Plain-language mode',
    lowBwLabel: 'Low-bandwidth text mode',
    onlineLabel: 'Online',
    offlineLabel: 'Offline (Cached Snapshot)',
    tabs: {
      registry: 'Source Registry & Layers',
      diffs: 'Rule Diffs & History',
      checklist: 'Printable Checklist',
      privacy: 'Privacy, Consent & Sharing',
      review: 'Human Review Queue',
    },
    layerIndian: '1. Indian Authority Rules (MEA / eMigrate / Passport Seva)',
    layerDestination: '2. Destination-Country Government Rules',
    layerThirdParty: '3. Third-Party Provider Policies (Commercial Intake Only)',
    printBtn: 'Print Checklist & Verification Summary',
    exportMdBtn: 'Export Markdown (.md)',
    exportJsonBtn: 'Export JSON (.json)',
    translationReviewed: 'Human-reviewed translation',
    translationMachine: 'Machine-translated — needs bilingual human review',
    translationFallback: 'Unsupported language — showing reviewed English fallback',
  },
  hi: {
    eyebrow: 'प्रवासी भारतीय सेवाएं • नियम परिवर्तन एवं स्रोत सत्यापन इंजन',
    title: 'देश-विशिष्ट प्रवासी भारतीय सेवा नियम परिवर्तन एवं स्रोत सत्यापन',
    subtitle:
      'आधिकारिक स्रोतों, नियम बदलाव अंतर (Diff), पुराने सामग्री अवरोधन और मानव समीक्षा इतिहास के साथ भारतीय नियम, गंतव्य देश नियम और तृतीय-पक्ष नीतियां अलग-अलग देखें।',
    countryLabel: 'गंतव्य देश',
    languageLabel: 'भाषा',
    categoryLabel: 'सेवा श्रेणी',
    searchLabel: 'नियम और स्रोत खोजें',
    searchPlaceholder: 'प्राधिकरण, नियम या परिपत्र खोजें…',
    plainModeLabel: 'सरल भाषा मोड',
    lowBwLabel: 'लो-बैंडविड्थ टेक्स्ट मोड',
    onlineLabel: 'ऑनलाइन',
    offlineLabel: 'ऑफ़लाइन (कैश्ड स्नैपशॉट)',
    tabs: {
      registry: 'स्रोत रजिस्ट्री व स्तर',
      diffs: 'नियम बदलाव व इतिहास',
      checklist: 'प्रिंटेबल चेकलिस्ट',
      privacy: 'गोपनीयता, सहमति व साझाकरण',
      review: 'मानव समीक्षा कतार',
    },
    layerIndian: '1. भारतीय प्राधिकरण नियम (MEA / eMigrate / Passport Seva)',
    layerDestination: '2. गंतव्य देश सरकारी नियम',
    layerThirdParty: '3. तृतीय-पक्ष सेवा प्रदाता नीतियाँ (केवल लॉजिस्टिक्स)',
    printBtn: 'चेकलिस्ट व सत्यापन सारांश प्रिंट करें',
    exportMdBtn: 'मार्कडाउन (.md) निर्यात करें',
    exportJsonBtn: 'JSON (.json) निर्यात करें',
    translationReviewed: 'मानव-समीक्षित अनुवाद',
    translationMachine: 'मशीनी अनुवाद — द्विभाषी मानव समीक्षा लंबित',
    translationFallback: 'असमर्थित भाषा — समीक्षित अंग्रेज़ी फ़ॉलबैक दिखाया जा रहा है',
  },
  bn: {
    eyebrow: 'প্রবাসী ভারতীয় পরিষেবা • নিয়ম পরিবর্তন ও উৎস যাচাইকরণ ইঞ্জিন',
    title: 'দেশভিত্তিক প্রবাসী ভারতীয় পরিষেবা নিয়ম পরিবর্তন ও উৎস যাচাইকরণ',
    subtitle:
      'সরকারি প্রাথমিক উৎস, পরিবর্তন তুলনা (Diff), মেয়াদোত্তীর্ণ তথ্য স্থগিতকরণ ও মানব পর্যালোচনা ইতিহাসসহ ভারতীয় নিয়ম, গন্তব্য দেশের নিয়ম ও তৃতীয় পক্ষের নীতি আলাদাভাবে দেখুন।',
    countryLabel: 'গন্তব্য দেশ',
    languageLabel: 'ভাষা',
    categoryLabel: 'পরিষেবা বিভাগ',
    searchLabel: 'নিয়ম ও উৎস খুঁজুন',
    searchPlaceholder: 'কর্তৃপক্ষ, নিয়ম বা বিজ্ঞপ্তি খুঁজুন…',
    plainModeLabel: 'সহজ ভাষা মোড',
    lowBwLabel: 'লো-ব্যান্ডউইথ টেক্সট মোড',
    onlineLabel: 'অনলাইন',
    offlineLabel: 'অফলাইন (ক্যাশড স্ন্যাপশট)',
    tabs: {
      registry: 'উৎস রেজিস্ট্রি ও স্তর',
      diffs: 'নিয়ম পরিবর্তন ও ইতিহাস',
      checklist: 'মুদ্রণযোগ্য চেকলিস্ট',
      privacy: 'গোপনীয়তা, সম্মতি ও শেয়ারিং',
      review: 'মানব পর্যালোচনা সারি',
    },
    layerIndian: '১. ভারতীয় কর্তৃপক্ষের নিয়ম (MEA / eMigrate / Passport Seva)',
    layerDestination: '২. গন্তব্য দেশের সরকারি নিয়ম',
    layerThirdParty: '৩. তৃতীয় পক্ষের নীতি (শুধু লজিস্টিক্স)',
    printBtn: 'চেকলিস্ট ও যাচাইকরণ সারাংশ প্রিন্ট করুন',
    exportMdBtn: 'Markdown (.md) ডাউনলোড',
    exportJsonBtn: 'JSON (.json) ডাউনলোড',
    translationReviewed: 'মানব-পর্যালোচিত অনুবাদ',
    translationMachine: 'যান্ত্রিক অনুবাদ — মানব পর্যালোচনা প্রয়োজন',
    translationFallback: 'অসমর্থিত ভাষা — পর্যালোচিত ইংরেজি ফলব্যাক দেখানো হচ্ছে',
  },
  ta: {
    eyebrow: 'வெளிநாடுவாழ் இந்தியர் சேவைகள் • விதி மாற்றம் & ஆதார சரிபார்ப்பு',
    title: 'நாடு சார்ந்த வெளிநாடுவாழ் இந்தியர் சேவை விதி மாற்றம் & ஆதார சரிபார்ப்பு',
    subtitle:
      'அதிகாரப்பூர்வ முதன்மை ஆதாரங்கள், விதி மாற்ற வேறுபாடு (Diff), காலாவதியான தகவல் தடுப்பு மற்றும் மனித மதிப்பாய்வு வரலாற்றுடன் மூன்று அடுக்கு விதிகளைத் தனித்தனியாகப் பார்க்கவும்.',
    countryLabel: 'சேருமிட நாடு',
    languageLabel: 'மொழி',
    categoryLabel: 'சேவை வகை',
    searchLabel: 'விதிகள் & ஆதாரங்களைத் தேடு',
    searchPlaceholder: 'அதிகார அமைப்பு, விதி அல்லது சுற்றறிக்கை…',
    plainModeLabel: 'எளிய மொழி முறை',
    lowBwLabel: 'குறைந்த அலைவரிசை உரை முறை',
    onlineLabel: 'இணைய இணைப்பில்',
    offlineLabel: 'ஆஃப்லைன் (சேமிக்கப்பட்ட நகல்)',
    tabs: {
      registry: 'ஆதாரப் பதிவேடு & அடுக்குகள்',
      diffs: 'விதி மாற்றம் & வரலாறு',
      checklist: 'அச்சிடக்கூடிய சரிபார்ப்புப் பட்டியல்',
      privacy: 'தனியுரிமை, ஒப்புதல் & பகிர்வு',
      review: 'மனித மதிப்பாய்வு வரிசை',
    },
    layerIndian: '1. இந்திய அதிகார அமைப்பு விதிகள் (MEA / eMigrate / Passport Seva)',
    layerDestination: '2. சேருமிட நாட்டு அரசு விதிகள்',
    layerThirdParty: '3. மூன்றாம் தரப்பு நிறுவனக் கொள்கைகள் (வணிக சேவை மட்டும்)',
    printBtn: 'சரிபார்ப்புப் பட்டியல் & சுருக்கத்தை அச்சிடு',
    exportMdBtn: 'Markdown (.md) ஏற்றுமதி',
    exportJsonBtn: 'JSON (.json) ஏற்றுமதி',
    translationReviewed: 'மனித மதிப்பாய்வு பெற்ற மொழிபெயர்ப்பு',
    translationMachine: 'இயந்திர மொழிபெயர்ப்பு — மனித மதிப்பாய்வு தேவை',
    translationFallback: 'ஆதரிக்கப்படாத மொழி — மதிப்பாய்வு செய்யப்பட்ட ஆங்கிலம் காட்டப்படுகிறது',
  },
  te: {
    eyebrow: 'ప్రవాస భారతీయ సేవలు • నియమ మార్పు & మూల ధృవీకరణ ఇంజిన్',
    title: 'దేశ-నిర్దిష్ట ప్రవాస భారతీయ సేవా నియమ మార్పు & మూల ధృవీకరణ',
    subtitle:
      'అధికారిక ప్రాథమిక మూలాలు, నియమ మార్పు తేడాలు (Diff), గడువు ముగిసిన కంటెంట్ నియంత్రణ మరియు మానవ సమీక్ష చరిత్రతో నియమాలను వేర్వేరుగా చూడండి.',
    countryLabel: 'గమ్యస్థాన దేశం',
    languageLabel: 'భాష',
    categoryLabel: 'సేవా విభాగం',
    searchLabel: 'నియమాలు & మూలాలను వెతకండి',
    searchPlaceholder: 'అధికారం, నియమం లేదా సర్క్యులర్…',
    plainModeLabel: 'సరళ భాషా మోడ్',
    lowBwLabel: 'తక్కువ బ్యాండ్‌విడ్త్ టెక్స్ట్ మోడ్',
    onlineLabel: 'ఆన్‌లైన్',
    offlineLabel: 'ఆఫ్‌లైన్ (క్యాష్ చేసిన స్నాప్‌షాట్)',
    tabs: {
      registry: 'మూలాల రిజిస్ట్రీ & లేయర్లు',
      diffs: 'నియమ మార్పులు & చరిత్ర',
      checklist: 'ప్రింట్ చేయదగిన చెక్‌లిస్ట్',
      privacy: 'గోప్యత, సమ్మతి & భాగస్వామ్యం',
      review: 'మానవ సమీక్ష క్యూ',
    },
    layerIndian: '1. భారతీయ అధికార నియమాలు (MEA / eMigrate / Passport Seva)',
    layerDestination: '2. గమ్యస్థాన దేశ ప్రభుత్వ నియమాలు',
    layerThirdParty: '3. థర్డ్-పార్టీ ప్రొవైడర్ విధానాలు (లాజిస్టిక్స్ మాత్రమే)',
    printBtn: 'చెక్‌లిస్ట్ & ధృవీకరణ సారాంశం ప్రింట్ చేయండి',
    exportMdBtn: 'Markdown (.md) ఎగుమతి',
    exportJsonBtn: 'JSON (.json) ఎగుమతి',
    translationReviewed: 'మానవ-సమీక్షించిన అనువాదం',
    translationMachine: 'యంత్ర అనువాదం — ద్విభాషా మానవ సమీక్ష పెండింగ్‌లో ఉంది',
    translationFallback: 'మద్దతు లేని భాష — సమీక్షించిన ఇంగ్లీష్ ఫాల్‌బ్యాక్ చూపబడుతోంది',
  },
});
