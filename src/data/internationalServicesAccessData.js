/**
 * International Services Multilingual Plain-Language & Low-Bandwidth Access Layer (#3963)
 *
 * Typed model definitions, canonical official sources, 3-layer rule fixtures
 * (Indian rules, destination-country rules, third-party provider policies),
 * reviewed translations, transliterations, audio-friendly plain-language scripts,
 * multilingual glossary, safety warnings, and edge-case fixtures (stale, conflicting,
 * machine-translated-needs-review, and unsupported country/language).
 *
 * GUARDRAILS:
 * - Zero fabricated contacts, phone numbers, emails, fees, or official status claims.
 * - Informational guidance only; never claims to provide legal advice or complete
 *   an authority/consular/visa transaction.
 * - Preserves canonical legal terminology alongside plain-language explanations.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-20';
export const DEFAULT_STALE_AFTER_DAYS = 90;
export const EXPIRING_SOON_DAYS = 75;
export const DEFAULT_RETENTION_DAYS = 30;
export const ALLOWED_RETENTION_DAYS = Object.freeze([7, 30, 90]);

export const RULE_LAYERS = Object.freeze({
  INDIAN_AUTHORITY: 'INDIAN_AUTHORITY',
  DESTINATION_GOVERNMENT: 'DESTINATION_GOVERNMENT',
  THIRD_PARTY_PROVIDER: 'THIRD_PARTY_PROVIDER',
});

export const SERVICE_CATEGORIES = Object.freeze({
  WORK_MIGRATION: 'WORK_MIGRATION',
  CONSULAR_PASSPORT: 'CONSULAR_PASSPORT',
  STUDY_EDUCATION: 'STUDY_EDUCATION',
  DOCUMENT_ATTESTATION: 'DOCUMENT_ATTESTATION',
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

export const FRESHNESS_STATUS = Object.freeze({
  FRESH: 'FRESH',
  EXPIRING_SOON: 'EXPIRING_SOON',
  STALE: 'STALE',
  EXPIRED: 'EXPIRED',
  UNKNOWN: 'UNKNOWN',
});

export const LINK_HEALTH_STATUS = Object.freeze({
  LIVE: 'LIVE',
  STALE_LINK: 'STALE_LINK',
  UNREACHABLE: 'UNREACHABLE',
  UNKNOWN: 'UNKNOWN',
});

export const CONSENT_STATUS = Object.freeze({
  NOT_GRANTED: 'NOT_GRANTED',
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  REVOKED: 'REVOKED',
});

export const SHARE_SCOPES = Object.freeze({
  CHECKLIST_ONLY: 'CHECKLIST_ONLY',
  CHECKLIST_AND_GLOSSARY: 'CHECKLIST_AND_GLOSSARY',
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
  EMPTY: 'EMPTY',
  ERROR: 'ERROR',
});

export const REVIEW_QUEUE_TYPES = Object.freeze({
  MACHINE_TRANSLATION_REVIEW: 'MACHINE_TRANSLATION_REVIEW',
  SOURCE_CONFLICT: 'SOURCE_CONFLICT',
  STALE_SOURCE: 'STALE_SOURCE',
  TERMINOLOGY_ACCURACY: 'TERMINOLOGY_ACCURACY',
  MISSING_COUNTRY_OR_LANGUAGE: 'MISSING_COUNTRY_OR_LANGUAGE',
});

export const REVIEW_QUEUE_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  NEEDS_UPDATE: 'NEEDS_UPDATE',
});

export const AUTHORITATIVE_BOUNDARY_NOTICE =
  'Informational Guidance Only: Civic Help Setu does NOT issue passports, visas, emigration clearances, or legal advice, and does NOT submit applications or collect statutory fees on behalf of any Indian or foreign authority.';

export const PRIVACY_MINIMISATION_NOTICE =
  'Zero-Credential & Data Minimisation Policy: Never enter passwords, OTPs, PINs, Aadhaar, PAN, passport numbers, visa file numbers, phone numbers, emails, or ID document scans. All local saving and sharing are strictly opt-in, scoped, time-bounded, and immediately revocable.';

/**
 * @typedef {Object} LanguageModel
 * @property {string} code
 * @property {string} name
 * @property {string} nativeName
 * @property {string} script
 * @property {'ltr'|'rtl'} direction
 * @property {boolean} transliterationSupport
 * @property {'SUPPORTED'|'LIMITED_REVIEW_PENDING'|'UNSUPPORTED'} supportStatus
 * @property {'REVIEWED'|'MACHINE_TRANSLATED_NEEDS_REVIEW'|'SOURCE_FALLBACK'|'MISSING'} defaultTranslationStatus
 * @property {string[]} fallbackChain
 * @property {string} reviewSummary
 */

/** @type {Record<string, LanguageModel>} */
export const LANGUAGE_MODELS = Object.freeze({
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    script: 'Latin',
    direction: 'ltr',
    transliterationSupport: true,
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['en'],
    reviewSummary: 'Canonical legal source language (human-authored).',
  },
  hi: {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    script: 'Devanagari',
    direction: 'ltr',
    transliterationSupport: true,
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['hi', 'en'],
    reviewSummary: 'Human-reviewed Hindi translations with Romanized transliteration and preserved statutory terms.',
  },
  bn: {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    script: 'Bengali',
    direction: 'ltr',
    transliterationSupport: true,
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['bn', 'en'],
    reviewSummary: 'Human-reviewed Bengali translations with Romanized transliteration and preserved statutory terms.',
  },
  ta: {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    script: 'Tamil',
    direction: 'ltr',
    transliterationSupport: true,
    supportStatus: LANGUAGE_SUPPORT_STATUS.SUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
    fallbackChain: ['ta', 'en'],
    reviewSummary: 'Human-reviewed Tamil translations with Romanized transliteration and preserved statutory terms.',
  },
  te: {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    script: 'Telugu',
    direction: 'ltr',
    transliterationSupport: true,
    supportStatus: LANGUAGE_SUPPORT_STATUS.LIMITED_REVIEW_PENDING,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
    fallbackChain: ['te', 'en'],
    reviewSummary: 'Contains machine-translated draft text marked for human reviewer verification; canonical English legal terms are shown alongside.',
  },
  fr: {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    script: 'Latin',
    direction: 'ltr',
    transliterationSupport: false,
    supportStatus: LANGUAGE_SUPPORT_STATUS.UNSUPPORTED,
    defaultTranslationStatus: TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK,
    fallbackChain: ['en'],
    reviewSummary: 'Unsupported interface/content language fixture; falls back safely to English with disclosure.',
  },
});

/**
 * @typedef {Object} CountryModel
 * @property {string} countryCode
 * @property {string} name
 * @property {string} regionGroup
 * @property {'SUPPORTED'|'PARTIAL'|'UNSUPPORTED'|'UNKNOWN'} supportStatus
 * @property {boolean} ecrApplicable
 * @property {string[]} supportedCategories
 * @property {string} portalDisclaimer
 */

/** @type {Record<string, CountryModel>} */
export const COUNTRY_MODELS = Object.freeze({
  AE: {
    countryCode: 'AE',
    name: 'United Arab Emirates (UAE)',
    regionGroup: 'Gulf Cooperation Council (ECR-Regulated Corridor)',
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    ecrApplicable: true,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'Indian emigration clearance is governed by MEA eMigrate; UAE entry/residency permits and employment contracts are governed solely by UAE federal authorities (ICP / MOHRE).',
  },
  GB: {
    countryCode: 'GB',
    name: 'United Kingdom (UK)',
    regionGroup: 'Europe',
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    ecrApplicable: false,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'Indian passport and Apostille rules are governed by MEA India; UK visas and immigration permissions are decided solely by UK Visas and Immigration (GOV.UK).',
  },
  DE: {
    countryCode: 'DE',
    name: 'Germany',
    regionGroup: 'European Union / Schengen',
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    ecrApplicable: false,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'Indian document Apostille is governed by MEA India; German national visas and residence titles are governed solely by German missions and federal authorities.',
  },
  SG: {
    countryCode: 'SG',
    name: 'Singapore',
    regionGroup: 'ASEAN',
    supportStatus: COUNTRY_SUPPORT_STATUS.SUPPORTED,
    ecrApplicable: false,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
    ],
    portalDisclaimer:
      'Indian passport/PCC rules are governed by MEA India; Singapore Work Passes and Student Passes are governed solely by MOM and ICA Singapore.',
  },
  SA: {
    countryCode: 'SA',
    name: 'Saudi Arabia (Stale & Conflicting Fixture Corridor)',
    regionGroup: 'Gulf Cooperation Council (ECR-Regulated Corridor)',
    supportStatus: COUNTRY_SUPPORT_STATUS.PARTIAL,
    ecrApplicable: true,
    supportedCategories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    portalDisclaimer:
      'Includes intentionally stale and conflicting source fixtures to demonstrate non-inference and human verification safeguards.',
  },
  XX: {
    countryCode: 'XX',
    name: 'Unsupported / Unverified Destination',
    regionGroup: 'Unmapped Corridor',
    supportStatus: COUNTRY_SUPPORT_STATUS.UNSUPPORTED,
    ecrApplicable: false,
    supportedCategories: [],
    portalDisclaimer:
      'Destination-country rules are not yet verified in this workspace. Only general Indian MEA baseline guidance is shown; verify destination requirements on the destination embassy portal.',
  },
});

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  [SERVICE_CATEGORIES.WORK_MIGRATION]: {
    en: {
      title: 'Overseas Work & Labour Protection',
      plain: 'Job offer checks, eMigrate clearance, and safe contract steps',
      transliteration: 'Overseas Work and Labour Protection',
    },
    hi: {
      title: 'विदेश रोज़गार एवं श्रमिक सुरक्षा',
      plain: 'विदेश में नौकरी के कागज़, ई-माइग्रेट अनुमति और सुरक्षित अनुबंध की जाँच',
      transliteration: 'Videsh Rozgar evam Shramik Suraksha (eMigrate / Anubandh Jaanch)',
    },
    bn: {
      title: 'বিদেশ কর্মসংস্থান ও শ্রমিক সুরক্ষা',
      plain: 'বিদেশে চাকরির কাগজ, ই-মাইগ্রেট ছাড়পত্র ও চুক্তি যাচাই',
      transliteration: 'Bidesh Karmasangsthan o Shramik Suraksha',
    },
    ta: {
      title: 'வெளிநாட்டு வேலை மற்றும் தொழிலாளர் பாதுகாப்பு',
      plain: 'வெளிநாட்டு வேலை ஒப்பந்தம், eMigrate அனுமதி மற்றும் பாதுகாப்பு படிகள்',
      transliteration: 'Velinaattu Velai matrum Thozhilalar Paathukaappu',
    },
    te: {
      title: 'విదేశీ ఉద్యోగం మరియు కార్మిక రక్షణ (మెషిన్ అనువాదం - సమీక్ష అవసరం)',
      plain: 'విదేశీ ఉద్యోగ ఒప్పందం మరియు eMigrate తనిఖీ దశలు',
      transliteration: 'Videsi Udyogam mariyu Karmika Rakshana',
      translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
    },
  },
  [SERVICE_CATEGORIES.CONSULAR_PASSPORT]: {
    en: {
      title: 'Passport, PCC & Consular Support',
      plain: 'Passport reissue, police clearance, and MEA MADAD grievance steps',
      transliteration: 'Passport, PCC and Consular Support',
    },
    hi: {
      title: 'पासपोर्ट, पीसीसी एवं कांसुलर सहायता',
      plain: 'पासपोर्ट नवीनीकरण, पुलिस क्लीयरेंस और मदद पोर्टल शिकायत प्रक्रिया',
      transliteration: 'Passport, PCC evam Consular Sahayata (MADAD Portal)',
    },
    bn: {
      title: 'পাসপোর্ট, পিসিসি ও কনস্যুলার সহায়তা',
      plain: 'পাসপোর্ট নবায়ন, পুলিশ ক্লিয়ারেন্স ও মাদাদ পোর্টাল সহায়তা',
      transliteration: 'Passport, PCC o Consular Sahayata (MADAD)',
    },
    ta: {
      title: 'கடவுச்சீட்டு, PCC மற்றும் தூதரக உதவி',
      plain: 'பாஸ்போர்ட் புதுப்பித்தல், போலீஸ் சான்றிதழ் மற்றும் MADAD உதவி',
      transliteration: 'Kadavucheettu, PCC matrum Thootharaga Udhavi',
    },
    te: {
      title: 'పాస్‌పోర్ట్, PCC మరియు కాన్సులర్ సహాయం (మెషిన్ అనువాదం - సమీక్ష అవసరం)',
      plain: 'పాస్‌పోర్ట్ పునరుద్ధరణ మరియు MADAD సహాయ పోర్టల్ వివరాలు',
      transliteration: 'Passport, PCC mariyu Consular Sahayam',
      translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
    },
  },
  [SERVICE_CATEGORIES.STUDY_EDUCATION]: {
    en: {
      title: 'Overseas Study & Student Readiness',
      plain: 'Degree apostille, official student visa steps, and university verification',
      transliteration: 'Overseas Study and Student Readiness',
    },
    hi: {
      title: 'विदेश अध्ययन एवं छात्र तैयारी',
      plain: 'डिग्री एपोस्टिल, आधिकारिक छात्र वीज़ा और विश्वविद्यालय जाँच',
      transliteration: 'Videsh Adhyayan evam Chhatra Taiyari (Apostille / Chhatra Visa)',
    },
    bn: {
      title: 'বিদেশ অধ্যয়ন ও শিক্ষার্থী প্রস্তুতি',
      plain: 'ডিগ্রি অ্যাপোস্টিল, সরকারি ছাত্র ভিসা ও বিশ্ববিদ্যালয় যাচাই',
      transliteration: 'Bidesh Adhyayan o Shikkharthi Prastuti',
    },
    ta: {
      title: 'வெளிநாட்டு கல்வி மற்றும் மாணவர் தயார்நிலை',
      plain: 'பட்டச் சான்று அபோஸ்டில் மற்றும் அதிகாரப்பூர்வ மாணவர் விசா படிகள்',
      transliteration: 'Velinaattu Kalvi matrum Maanavar Thayaarnilai',
    },
    te: {
      title: 'విదేశీ విద్య మరియు విద్యార్థి సన్నద్ధత (మెషిన్ అనువాదం - సమీక్ష అవసరం)',
      plain: 'డిగ్రీ అపోస్టిల్ మరియు అధికారిక విద్యార్థి వీసా సమాచారం',
      transliteration: 'Videsi Vidya mariyu Vidyarthi Sannaddhata',
      translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
    },
  },
  [SERVICE_CATEGORIES.DOCUMENT_ATTESTATION]: {
    en: {
      title: 'Document Apostille & Attestation',
      plain: 'State HRD/Home authentication, MEA Apostille, and embassy attestation rules',
      transliteration: 'Document Apostille and Attestation',
    },
    hi: {
      title: 'दस्तावेज़ एपोस्टिल एवं सत्यापन',
      plain: 'राज्य सत्यापन, विदेश मंत्रालय एपोस्टिल और दूतावास प्रमाणन के नियम',
      transliteration: 'Dastavez Apostille evam Satyapan',
    },
    bn: {
      title: 'নথি অ্যাপোস্টিল ও প্রত্যয়ন',
      plain: 'রাজ্য যাচাই, বিদেশ মন্ত্রকের অ্যাপোস্টিল ও দূতাবাস প্রত্যয়ন',
      transliteration: 'Nothi Apostille o Pratyayan',
    },
    ta: {
      title: 'ஆவண அபோஸ்டில் மற்றும் சான்றொப்பம்',
      plain: 'மாநில சான்றொப்பம், வெளியுறவுத் துறை அபோஸ்டில் மற்றும் தூதரக விதிகள்',
      transliteration: 'Aavana Apostille matrum Saandroppam',
    },
    te: {
      title: 'పత్రాల అపోస్టిల్ మరియు ధృవీకరణ (మెషిన్ అనువాదం - సమీక్ష అవసరం)',
      plain: 'రాష్ట్ర ధృవీకరణ మరియు MEA అపోస్టిల్ దశలు',
      transliteration: 'Patrala Apostille mariyu Dhruveekarana',
      translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
    },
  },
});

/**
 * Typed Authority Models
 * Strictly separated across Indian Authorities, Destination Governments, and Third-Party Providers.
 * Never includes fabricated phone numbers, street addresses, or unofficial emails.
 */
export const AUTHORITY_MODELS = Object.freeze({
  'auth-in-mea-passport': {
    authorityId: 'auth-in-mea-passport',
    name: 'Consular, Passport & Visa (CPV) Division, Ministry of External Affairs (India)',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    officialRole: 'Indian passport issuance, Police Clearance Certificate (PCC), and MEA Apostille/Attestation',
    portalUrl: 'https://www.passportindia.gov.in',
    disclaimer: 'Official Government of India statutory portal; applications are completed solely by the citizen on passportindia.gov.in.',
  },
  'auth-in-mea-emigrate': {
    authorityId: 'auth-in-mea-emigrate',
    name: 'Protectorate of Emigrants (PoE) / eMigrate, Ministry of External Affairs (India)',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    officialRole: 'Emigration Clearance (EC), Recruiting Agent verification, and Pravasi Bharatiya Bima Yojana (PBBY) compliance',
    portalUrl: 'https://emigrate.gov.in',
    disclaimer: 'Official Government of India portal for Emigration Check Required (ECR) worker safeguards under the Emigration Act, 1983.',
  },
  'auth-in-mea-madad': {
    authorityId: 'auth-in-mea-madad',
    name: 'MADAD Consular Services Management System, Ministry of External Affairs (India)',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    officialRole: 'Tracking and escalating overseas Indian consular grievances to Indian Missions/Posts abroad',
    portalUrl: 'https://madad.gov.in',
    disclaimer: 'Official MEA portal for consular grievance tracking; does not adjudicate foreign immigration or labour courts.',
  },
  'auth-in-mea-apostille': {
    authorityId: 'auth-in-mea-apostille',
    name: 'Attestation & Apostille Cell, Ministry of External Affairs (India)',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    officialRole: 'Hague Apostille convention stickers and general document attestation after state authentication',
    portalUrl: 'https://www.mea.gov.in',
    disclaimer: 'MEA authenticates Indian public documents; MEA does not outsource decision authority to private brokers.',
  },
  'auth-ae-icp-mohre': {
    authorityId: 'auth-ae-icp-mohre',
    name: 'UAE Federal Authority for Identity, Citizenship, Customs & Port Security (ICP) and MOHRE',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'AE',
    officialRole: 'UAE entry permits, residency visas, and registered UAE employment contracts',
    portalUrl: 'https://icp.gov.ae',
    disclaimer: 'Sovereign UAE government authority; visa and work-permit status must be verified directly via ICP / MOHRE portals.',
  },
  'auth-gb-ukvi': {
    authorityId: 'auth-gb-ukvi',
    name: 'UK Visas and Immigration (UKVI), Home Office (United Kingdom)',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'GB',
    officialRole: 'UK Skilled Worker, Student, and Visit visa rules and statutory immigration decisions',
    portalUrl: 'https://www.gov.uk/browse/visas-immigration',
    disclaimer: 'Sovereign UK government authority; only UKVI decides visa applications.',
  },
  'auth-de-auswaertiges-amt': {
    authorityId: 'auth-de-auswaertiges-amt',
    name: 'German Federal Foreign Office & Make it in Germany',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'DE',
    officialRole: 'German national work/student visas, Opportunity Card, and statutory qualification recognition links',
    portalUrl: 'https://www.make-it-in-germany.com',
    disclaimer: 'Sovereign German government information portal; German Missions abroad decide visa issuance.',
  },
  'auth-sg-mom-ica': {
    authorityId: 'auth-sg-mom-ica',
    name: 'Ministry of Manpower (MOM) & Immigration and Checkpoints Authority (ICA), Singapore',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'SG',
    officialRole: 'Singapore Work Passes (MOM) and Student/Visitor entry passes (ICA)',
    portalUrl: 'https://www.mom.gov.sg',
    disclaimer: 'Sovereign Singapore government authority; pass issuance cannot be guaranteed by recruiters or agents.',
  },
  'auth-sa-mofa-qiwa': {
    authorityId: 'auth-sa-mofa-qiwa',
    name: 'Saudi Ministry of Foreign Affairs (MOFA) & Qiwa Labour Platform',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'SA',
    officialRole: 'Saudi visa verification and digital employment contract authentication',
    portalUrl: 'https://www.qiwa.sa',
    disclaimer: 'Sovereign Saudi government portals; verify current attestation/contract steps directly due to flagged updates.',
  },
  'auth-tp-vfs-bls': {
    authorityId: 'auth-tp-vfs-bls',
    name: 'Outsourced Visa / Attestation Application Centres (VFS Global / BLS International)',
    jurisdictionScope: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    countryCode: 'MULTI',
    officialRole: 'Commercial biometric collection, appointment scheduling, and courier intake for contracted missions/MEA',
    portalUrl: 'https://www.vfsglobal.com',
    disclaimer: 'Third-party commercial service provider only. Value-added services (lounge, SMS, courier) are optional and NEVER guarantee or speed up official government decisions.',
  },
  'auth-tp-bls-attestation': {
    authorityId: 'auth-tp-bls-attestation',
    name: 'Authorized Outsourced Attestation & Consular Logistics Providers (e.g., BLS International)',
    jurisdictionScope: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    countryCode: 'MULTI',
    officialRole: 'Physical document intake and return logistics for MEA Apostille / consular submissions where notified',
    portalUrl: 'https://www.blsinternational.com',
    disclaimer: 'Outsourced intake operator only; always separate mandatory government fees from optional provider convenience charges.',
  },
});

/**
 * Typed Official Source Models with Effective Dates, Verification Dates, Version History, & Reviewer Notes.
 * Includes fresh sources as well as intentional STALE and CONFLICTING fixtures for SA.
 */
export const SOURCE_MODELS = Object.freeze({
  'src-in-emigrate-ecr': {
    sourceId: 'src-in-emigrate-ecr',
    title: 'eMigrate System — Emigration Clearance & Registered Recruiting Agent Verification',
    issuingAuthority: 'Protectorate of Emigrants (PoE), Ministry of External Affairs, India',
    authorityId: 'auth-in-mea-emigrate',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    effectiveDate: '2015-05-01',
    lastVerifiedAt: '2026-11-28',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://emigrate.gov.in',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.4',
    versionHistory: [
      {
        version: '2026.4',
        changedAt: '2026-11-28',
        changeSummary: 'Re-verified registered Recruiting Agent lookup and PBBY insurance check notice.',
        reviewedByRole: 'consular_reviewer',
      },
      {
        version: '2026.2',
        changedAt: '2026-07-14',
        changeSummary: 'Added explicit warning against unverified social-media job offers for ECR passports.',
        reviewedByRole: 'consular_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-emig-1',
        authorRole: 'consular_reviewer',
        createdAt: '2026-11-28',
        note: 'Verified active SSL portal and ECR country list without guessing fluctuating fee figures.',
        translationImpact: 'Legal term "Emigration Clearance (EC)" and "ECR" kept verbatim across translations.',
      },
    ],
  },
  'src-in-passport-seva': {
    sourceId: 'src-in-passport-seva',
    title: 'Passport Seva Portal — Re-issue, PCC, and Document Checklist Guidance',
    issuingAuthority: 'CPV Division, Ministry of External Affairs, India',
    authorityId: 'auth-in-mea-passport',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    effectiveDate: '2012-06-01',
    lastVerifiedAt: '2026-12-05',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.passportindia.gov.in',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.5',
    versionHistory: [
      {
        version: '2026.5',
        changedAt: '2026-12-05',
        changeSummary: 'Confirmed Police Clearance Certificate (PCC) appointment workflow and official domain.',
        reviewedByRole: 'consular_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-psp-1',
        authorRole: 'translation_reviewer',
        createdAt: '2026-12-05',
        note: 'Hindi, Bengali, and Tamil glossaries checked for "Police Clearance Certificate (PCC)" consistency.',
        translationImpact: 'No legal drift detected.',
      },
    ],
  },
  'src-in-madad': {
    sourceId: 'src-in-madad',
    title: 'MADAD — Consular Services & Grievance Portal for Indians Abroad',
    issuingAuthority: 'Ministry of External Affairs, India',
    authorityId: 'auth-in-mea-madad',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    effectiveDate: '2015-02-21',
    lastVerifiedAt: '2026-12-01',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://madad.gov.in',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.3',
    versionHistory: [
      {
        version: '2026.3',
        changedAt: '2026-12-01',
        changeSummary: 'Verified portal scope distinction between consular grievance escalation and foreign visa decisions.',
        reviewedByRole: 'consular_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-madad-1',
        authorRole: 'consular_reviewer',
        createdAt: '2026-12-01',
        note: 'Confirmed MADAD is for consular assistance, not passport printing or visa appeals.',
        translationImpact: 'Clarified in plain-language scripts for all reviewed languages.',
      },
    ],
  },
  'src-in-apostille': {
    sourceId: 'src-in-apostille',
    title: 'MEA Attestation & Hague Apostille Procedure for Indian Documents',
    issuingAuthority: 'Ministry of External Affairs, India',
    authorityId: 'auth-in-mea-apostille',
    jurisdictionScope: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCode: 'IN',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-11-20',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.mea.gov.in',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.2',
    versionHistory: [
      {
        version: '2026.2',
        changedAt: '2026-11-20',
        changeSummary: 'Clarified prerequisite state HRD/Home/SDM authentication before MEA Apostille.',
        reviewedByRole: 'legal_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-apos-1',
        authorRole: 'legal_reviewer',
        createdAt: '2026-11-20',
        note: 'Preserved distinction between Hague Apostille (member states like UK/DE) and Embassy Attestation (non-Hague bilateral workflows like UAE/SA).',
        translationImpact: 'Mandatory bilingual legal tag attached.',
      },
    ],
  },
  'src-ae-icp-mohre': {
    sourceId: 'src-ae-icp-mohre',
    title: 'UAE Entry Permit, Residency & MOHRE Employment Contract Verification',
    issuingAuthority: 'UAE Federal Authority (ICP) & Ministry of Human Resources and Emiratisation (MOHRE)',
    authorityId: 'auth-ae-icp-mohre',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'AE',
    effectiveDate: '2022-02-02',
    lastVerifiedAt: '2026-12-08',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://icp.gov.ae',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.4',
    versionHistory: [
      {
        version: '2026.4',
        changedAt: '2026-12-08',
        changeSummary: 'Verified UAE MOHRE job-offer vs final visa contract parity requirement.',
        reviewedByRole: 'country_desk_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-ae-1',
        authorRole: 'country_desk_reviewer',
        createdAt: '2026-12-08',
        note: 'Highlighted that UAE entry permits must be verified on ICP before travel; tourist visas cannot substitute for work permits.',
        translationImpact: 'Included in Hindi, Bengali, and Tamil safety warnings.',
      },
    ],
  },
  'src-gb-ukvi': {
    sourceId: 'src-gb-ukvi',
    title: 'UK Visas & Immigration Official Guidance (Skilled Worker, Student & Visit)',
    issuingAuthority: 'UK Home Office — UK Visas and Immigration',
    authorityId: 'auth-gb-ukvi',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'GB',
    effectiveDate: '2024-04-04',
    lastVerifiedAt: '2026-12-10',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.gov.uk/browse/visas-immigration',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.5',
    versionHistory: [
      {
        version: '2026.5',
        changedAt: '2026-12-10',
        changeSummary: 'Verified eVisa digital status transition reference on GOV.UK.',
        reviewedByRole: 'country_desk_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-gb-1',
        authorRole: 'country_desk_reviewer',
        createdAt: '2026-12-10',
        note: 'Emphasized that statutory visa fees & IHS change on GOV.UK; users must verify live amounts there.',
        translationImpact: 'Avoided hardcoded GBP numbers so information never silently misleads.',
      },
    ],
  },
  'src-de-make-it': {
    sourceId: 'src-de-make-it',
    title: 'German Skilled Immigration, Student Visa & Qualification Recognition Guidance',
    issuingAuthority: 'German Federal Government (Make it in Germany / Federal Foreign Office)',
    authorityId: 'auth-de-auswaertiges-amt',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'DE',
    effectiveDate: '2024-06-01',
    lastVerifiedAt: '2026-11-30',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.make-it-in-germany.com',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.3',
    versionHistory: [
      {
        version: '2026.3',
        changedAt: '2026-11-30',
        changeSummary: 'Confirmed Opportunity Card and national visa official guidance pointers.',
        reviewedByRole: 'country_desk_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-de-1',
        authorRole: 'country_desk_reviewer',
        createdAt: '2026-11-30',
        note: 'Distinguished German mission statutory visa rules from external appointment vendor services.',
        translationImpact: 'Plain-language audio script reviewed for non-Latin terminology.',
      },
    ],
  },
  'src-sg-mom-ica': {
    sourceId: 'src-sg-mom-ica',
    title: 'Singapore Work Pass (MOM) & Entry/Student Pass (ICA) Official Rules',
    issuingAuthority: 'Ministry of Manpower & Immigration and Checkpoints Authority, Singapore',
    authorityId: 'auth-sg-mom-ica',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'SG',
    effectiveDate: '2023-09-01',
    lastVerifiedAt: '2026-12-03',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.mom.gov.sg',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.4',
    versionHistory: [
      {
        version: '2026.4',
        changedAt: '2026-12-03',
        changeSummary: 'Verified MOM In-Principle Approval (IPA) letter check notice.',
        reviewedByRole: 'country_desk_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-sg-1',
        authorRole: 'country_desk_reviewer',
        createdAt: '2026-12-03',
        note: 'Highlighted MOM rule that workers must receive written IPA before paying travel fees.',
        translationImpact: 'Included transliterated glossary term for IPA.',
      },
    ],
  },
  'src-sa-stale-attestation': {
    sourceId: 'src-sa-stale-attestation',
    title: 'Saudi Document Attestation & Pre-Departure Medical Verification Notice (STALE FIXTURE)',
    issuingAuthority: 'Saudi MOFA / Outsourced Attestation Desk',
    authorityId: 'auth-sa-mofa-qiwa',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'SA',
    effectiveDate: '2025-04-01',
    lastVerifiedAt: '2026-04-15',
    expiresAt: '2026-10-01',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.qiwa.sa',
    linkHealth: LINK_HEALTH_STATUS.STALE_LINK,
    verificationStatus: 'STALE',
    conflictsWith: ['src-sa-conflict-contract'],
    version: '2025.2',
    versionHistory: [
      {
        version: '2025.2',
        changedAt: '2026-04-15',
        changeSummary: 'Flagged for re-verification after reports of digital attestation workflow update.',
        reviewedByRole: 'consular_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-sa-stale-1',
        authorRole: 'consular_reviewer',
        createdAt: '2026-04-15',
        note: 'Source older than 90 days and link flagged STALE_LINK. Do not display procedural fee numbers until re-verified.',
        translationImpact: 'Stale warning banner mandatory across all languages.',
      },
    ],
  },
  'src-sa-conflict-contract': {
    sourceId: 'src-sa-conflict-contract',
    title: 'Saudi Digital Contract Sequence Notice (CONFLICTING FIXTURE)',
    issuingAuthority: 'Saudi Qiwa Platform & Bilateral Mission Advisory',
    authorityId: 'auth-sa-mofa-qiwa',
    jurisdictionScope: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCode: 'SA',
    effectiveDate: '2026-02-10',
    lastVerifiedAt: '2026-11-12',
    expiresAt: '2027-03-01',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.qiwa.sa',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'CONFLICTING',
    conflictsWith: ['src-sa-stale-attestation'],
    version: '2026.1',
    versionHistory: [
      {
        version: '2026.1',
        changedAt: '2026-11-12',
        changeSummary: 'Logged conflict between prior paper embassy attestation notice and updated digital Qiwa contract flow.',
        reviewedByRole: 'legal_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-sa-conflict-1',
        authorRole: 'legal_reviewer',
        createdAt: '2026-11-12',
        note: 'Two active citations report conflicting sequencing; withhold definitive step deadlines until reconciled.',
        translationImpact: 'Both conflicting source citations shown side-by-side.',
      },
    ],
  },
  'src-tp-vac-policy': {
    sourceId: 'src-tp-vac-policy',
    title: 'Third-Party Visa Application Centre (VAC) Optional Services & Fee Separation Policy',
    issuingAuthority: 'VFS Global / BLS International Commercial Terms',
    authorityId: 'auth-tp-vfs-bls',
    jurisdictionScope: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    countryCode: 'MULTI',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: '2026-12-06',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.vfsglobal.com',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.3',
    versionHistory: [
      {
        version: '2026.3',
        changedAt: '2026-12-06',
        changeSummary: 'Clarified optional vs mandatory charges and non-influence over government visa outcomes.',
        reviewedByRole: 'consumer_protection_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-tp-1',
        authorRole: 'consumer_protection_reviewer',
        createdAt: '2026-12-06',
        note: 'Crucial consumer protection notice: third-party premium lounge/SMS services are optional.',
        translationImpact: 'Translated with high-clarity warning across all reviewed languages.',
      },
    ],
  },
  'src-tp-attestation-logistics': {
    sourceId: 'src-tp-attestation-logistics',
    title: 'Outsourced Apostille / Attestation Courier & Logistics Terms',
    issuingAuthority: 'Authorized MEA Outsourced Collection Operators (BLS International)',
    authorityId: 'auth-tp-bls-attestation',
    jurisdictionScope: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    countryCode: 'MULTI',
    effectiveDate: '2024-08-01',
    lastVerifiedAt: '2026-11-29',
    expiresAt: '2027-06-30',
    staleAfterDays: 90,
    canonicalUrl: 'https://www.blsinternational.com',
    linkHealth: LINK_HEALTH_STATUS.LIVE,
    verificationStatus: 'VERIFIED',
    conflictsWith: [],
    version: '2026.2',
    versionHistory: [
      {
        version: '2026.2',
        changedAt: '2026-11-29',
        changeSummary: 'Confirmed courier/collection operator boundaries vs state HRD/MEA authority.',
        reviewedByRole: 'consumer_protection_reviewer',
      },
    ],
    reviewerNotes: [
      {
        noteId: 'rn-tp-2',
        authorRole: 'consumer_protection_reviewer',
        createdAt: '2026-11-29',
        note: 'Warn users never to give documents to unverified street touts outside centres.',
        translationImpact: 'Verified in Hindi, Bengali, and Tamil.',
      },
    ],
  },
});

/**
 * Three-Layer Guidance Rules:
 * Strictly separated into:
 * 1) INDIAN_AUTHORITY
 * 2) DESTINATION_GOVERNMENT
 * 3) THIRD_PARTY_PROVIDER
 */
export const INTERNATIONAL_RULE_ITEMS = Object.freeze([
  {
    ruleId: 'rule-in-emigrate-ecr',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCodes: ['AE', 'SA', 'XX'],
    categories: [SERVICE_CATEGORIES.WORK_MIGRATION],
    sourceId: 'src-in-emigrate-ecr',
    authorityId: 'auth-in-mea-emigrate',
    highImpact: true,
    legalTermPreserved: 'Emigration Clearance (EC) & ECR Passport Category under Emigration Act, 1983',
    translations: {
      en: {
        title: 'Check ECR Status & Registered Recruiting Agent on eMigrate',
        plainText:
          'If your passport has an "ECR" stamp and you are going abroad for work to an ECR-notified country, you must check that your Recruiting Agent is registered on eMigrate and carry valid Pravasi Bharatiya Bima Yojana (PBBY) insurance.',
        transliteration: 'Check ECR status and registered Recruiting Agent on eMigrate portal',
        audioScript:
          'Step one, Indian rule. Check if your passport says E-C-R. Before paying any agent for a Gulf job, verify the agent licence number on emigrate.gov.in. Legal term: Emigration Clearance under the Emigration Act.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'ई-माइग्रेट पर ईसीआर स्थिति और पंजीकृत भर्ती एजेंट जाँचें',
        plainText:
          'यदि आपके पासपोर्ट पर "ECR" श्रेणी है और आप रोज़गार के लिए ईसीआर देश जा रहे हैं, तो ई-माइग्रेट पोर्टल पर एजेंट का पंजीकरण और प्रवासी भारतीय बीमा योजना (PBBY) बीमा अवश्य जाँचें।',
        transliteration: 'eMigrate par ECR sthiti aur panjikrit bharti agent jaanchen (Emigration Clearance)',
        audioScript:
          'पहला कदम, भारतीय नियम। जाँचें कि क्या आपके पासपोर्ट पर ई-सी-आर लिखा है। किसी भी एजेंट को पैसे देने से पहले emigrate.gov.in पर एजेंट लाइसेंस जाँचें। कानूनी शब्द: Emigration Clearance।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'ই-মাইগ্রেট পোর্টালে ইসিআর অবস্থা ও নিবন্ধিত এজেন্ট যাচাই করুন',
        plainText:
          'আপনার পাসপোর্টে "ECR" থাকলে এবং কাজের জন্য বিদেশে গেলে, eMigrate পোর্টালে রিক্রুটিং এজেন্টের নিবন্ধন এবং প্রবাসী ভারতীয় বীমা যোজনা (PBBY) যাচাই করা বাধ্যতামূলক।',
        transliteration: 'eMigrate portale ECR abostha o nibondhito agent jachai korun',
        audioScript:
          'প্রথম ধাপ, ভারতীয় নিয়ম। পাসপোর্টে ই-সি-আর আছে কি না দেখুন। কোনো এজেন্টকে টাকা দেওয়ার আগে emigrate.gov.in-এ এজেন্ট যাচাই করুন। আইনি পরিভাষা: Emigration Clearance।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'eMigrate தளத்தில் ECR நிலை மற்றும் பதிவு செய்யப்பட்ட முகவரைச் சரிபார்க்கவும்',
        plainText:
          'உங்கள் கடவுச்சீட்டில் "ECR" முத்திரை இருந்து வெளிநாட்டு வேலைக்குச் சென்றால், eMigrate தளத்தில் முகவரின் பதிவையும் PBBY காப்பீட்டையும் கட்டாயம் சரிபார்க்க வேண்டும்.',
        transliteration: 'eMigrate thalathil ECR nilai matrum pathivu seiyappatta mugavarai saripaarkkavum',
        audioScript:
          'முதல் படி, இந்திய விதி. உங்கள் பாஸ்போர்ட்டில் E-C-R உள்ளதா எனப் பார்க்கவும். பணம் கொடுப்பதற்கு முன் emigrate.gov.in தளத்தில் முகவரைச் சரிபார்க்கவும். சட்டச் சொல்: Emigration Clearance.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'eMigrate పోర్టల్‌లో ECR స్థితి మరియు నమోదిత ఏజెంట్‌ను తనిఖీ చేయండి',
        plainText:
          'మీ పాస్‌పోర్ట్‌లో ECR కేటగిరీ ఉంటే, విదేశీ ఉద్యోగానికి వెళ్లే ముందు eMigrate పోర్టల్‌లో ఏజెంట్ లైసెన్స్ మరియు PBBY బీమాను తనిఖీ చేయండి.',
        transliteration: 'eMigrate portallo ECR sthithi mariyu namodita agentnu tanikhi cheyandi',
        audioScript:
          'మొదటి దశ, భారత నియమం. మీ పాస్‌పోర్ట్‌లో E-C-R ఉందో లేదో తనిఖీ చేయండి. ముందుగా emigrate.gov.in లో ఏజెంట్‌ను ధృవీకరించండి.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    ruleId: 'rule-in-passport-madad',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCodes: ['AE', 'GB', 'DE', 'SG', 'SA', 'XX'],
    categories: [
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
    ],
    sourceId: 'src-in-madad',
    authorityId: 'auth-in-mea-madad',
    highImpact: true,
    legalTermPreserved: 'Passport Seva / Police Clearance Certificate (PCC) & MADAD Consular Grievance',
    translations: {
      en: {
        title: 'Use Passport Seva for Re-issue/PCC & MADAD for Consular Help Abroad',
        plainText:
          'Passport renewals and Police Clearance Certificates (PCC) are handled through Passport Seva / Indian Missions. If you face passport detention, unpaid wages, or distress abroad, register on the official MADAD portal for Indian Mission escalation.',
        transliteration: 'Use Passport Seva for re-issue or PCC and MADAD for consular help',
        audioScript:
          'Indian consular rule. For passport reissue or police clearance, use Passport Seva. If you are stuck abroad or your employer holds your passport, log a case on madad.gov.in.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'पासपोर्ट/पीसीसी के लिए पासपोर्ट सेवा और विदेश में सहायता हेतु मदद पोर्टल उपयोग करें',
        plainText:
          'पासपोर्ट नवीनीकरण और पुलिस क्लीयरेंस (PCC) के लिए पासपोर्ट सेवा या भारतीय दूतावास का उपयोग करें। विदेश में पासपोर्ट रोके जाने या संकट की स्थिति में madad.gov.in पर शिकायत दर्ज करें।',
        transliteration: 'Passport ya PCC ke liye Passport Seva aur videsh sahayata ke liye MADAD portal upyog karen',
        audioScript:
          'भारतीय कांसुलर नियम। पासपोर्ट या पुलिस क्लीयरेंस के लिए पासपोर्ट सेवा का उपयोग करें। यदि विदेश में कोई आपका पासपोर्ट रख ले या संकट हो, तो madad.gov.in पर मदद मांगें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'পাসপোর্ট/পিসিসি-র জন্য পাসপোর্ট সেবা এবং বিদেশে সহায়তার জন্য মাদাদ ব্যবহার করুন',
        plainText:
          'পাসপোর্ট নবায়ন বা পুলিশ ক্লিয়ারেন্সের (PCC) জন্য পাসপোর্ট সেবা ব্যবহার করুন। বিদেশে কোনো নথি আটকে রাখা হলে বা বিপদে পড়লে madad.gov.in-এ অভিযোগ নথিভুক্ত করুন।',
        transliteration: 'Passport ba PCC-r jonno Passport Seva ebong bideshe sahayatar jonno MADAD byabohar korun',
        audioScript:
          'ভারতীয় কনস্যুলার নিয়ম। পাসপোর্ট নবায়নের জন্য পাসপোর্ট সেবা দেখুন। বিদেশে সমস্যা হলে madad.gov.in পোর্টালে অভিযোগ জানান।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'பாஸ்போர்ட்/PCC பெற Passport Seva மற்றும் வெளிநாட்டு உதவிக்கு MADAD பயன்படுத்தவும்',
        plainText:
          'பாஸ்போர்ட் புதுப்பித்தல் மற்றும் போலீஸ் சான்றிதழுக்கு (PCC) Passport Seva வழியாக விண்ணப்பிக்கவும். வெளிநாட்டில் பாஸ்போர்ட் பறிமுதல் அல்லது அவசர உதவிக்கு madad.gov.in தளத்தைப் பயன்படுத்தவும்.',
        transliteration: 'Passport allathu PCC pera Passport Seva matrum velinaattu udhavikku MADAD payanpaduthavum',
        audioScript:
          'இந்திய தூதரக விதி. பாஸ்போர்ட் மற்றும் போலீஸ் சான்றிதழுக்கு Passport Seva பார்க்கவும். வெளிநாட்டில் சிக்கல் ஏற்பட்டால் madad.gov.in தளத்தில் புகார் பதிவு செய்யவும்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'పాస్‌పోర్ట్/PCC కోసం Passport Seva మరియు విదేశీ సహాయం కోసం MADAD ఉపయోగించండి',
        plainText:
          'పాస్‌పోర్ట్ పునరుద్ధరణ లేదా PCC కోసం Passport Seva ద్వారా దరఖాస్తు చేయండి. విదేశాల్లో అత్యవసర సమస్యల కోసం madad.gov.in లో నమోదు చేయండి.',
        transliteration: 'Passport leda PCC kosam Passport Seva mariyu videsi sahayam kosam MADAD upayoginchandi',
        audioScript:
          'భారత కాన్సులర్ నియమం. పాస్‌పోర్ట్ సేవల కోసం Passport Seva మరియు విదేశీ సహాయం కోసం madad.gov.in ఉపయోగించండి.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    ruleId: 'rule-in-apostille-order',
    layer: RULE_LAYERS.INDIAN_AUTHORITY,
    countryCodes: ['AE', 'GB', 'DE', 'SG', 'SA', 'XX'],
    categories: [SERVICE_CATEGORIES.DOCUMENT_ATTESTATION, SERVICE_CATEGORIES.STUDY_EDUCATION],
    sourceId: 'src-in-apostille',
    authorityId: 'auth-in-mea-apostille',
    highImpact: true,
    legalTermPreserved: 'State Authentication (HRD/Home/SDM) prior to MEA Hague Apostille / Attestation',
    translations: {
      en: {
        title: 'Complete State Authentication Before MEA Apostille or Attestation',
        plainText:
          'Indian degrees, birth certificates, and marriage certificates must first be authenticated by the designated State department (HRD for education, Home/SDM for personal documents) before MEA places an Apostille sticker or attestation.',
        transliteration: 'Complete State Authentication before MEA Apostille or Attestation',
        audioScript:
          'Indian document rule. Before visiting M-E-A for Apostille or attestation, first get your certificate authenticated by your state H-R-D or Home department.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'विदेश मंत्रालय एपोस्टिल/सत्यापन से पहले राज्य स्तरीय प्रमाणीकरण कराएं',
        plainText:
          'डिग्री, जन्म या विवाह प्रमाणपत्र पर विदेश मंत्रालय (MEA) से एपोस्टिल या सत्यापन कराने से पहले संबंधित राज्य के HRD या गृह/SDM विभाग से प्रमाणीकरण कराना आवश्यक है।',
        transliteration: 'MEA Apostille se pehle rajya stariya pramanikaran (State HRD ya Home) karayen',
        audioScript:
          'भारतीय दस्तावेज़ नियम। एम-ई-ए से एपोस्टिल कराने से पहले अपने राज्य के एच-आर-डी या गृह विभाग से दस्तावेज़ सत्यापित कराएं।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'বিদেশ মন্ত্রকের অ্যাপোস্টিলের আগে রাজ্য স্তরের যাচাই সম্পূর্ণ করুন',
        plainText:
          'ডিগ্রি বা জন্ম-বিবাহ সনদে MEA অ্যাপোস্টিল বা প্রত্যয়নের আগে নিজ রাজ্যের HRD বা স্বরাষ্ট্র দপ্তরের অনুমোদন নিতে হয়।',
        transliteration: 'MEA Apostille-er age rajyo storer jachai sampurno korun',
        audioScript:
          'ভারতীয় নথির নিয়ম। এম-ই-এ অ্যাপোস্টিল করার আগে রাজ্যের এইচ-আর-ডি বা স্বরাষ্ট্র দপ্তর থেকে নথি যাচাই করিয়ে নিন।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'MEA அபோஸ்டில் முன்பாக மாநிலத் துறை சான்றொப்பம் பெறவும்',
        plainText:
          'கல்வி மற்றும் பிறப்பு/திருமணச் சான்றிதழ்களுக்கு MEA அபோஸ்டில் பெறுவதற்கு முன் மாநில HRD அல்லது உள்துறை/SDM சான்றொப்பம் அவசியம்.',
        transliteration: 'MEA Apostille munbaaga maanilathurai saandroppam peravum',
        audioScript:
          'இந்திய ஆவண விதி. MEA அபோஸ்டில் பெறுவதற்கு முன் மாநில HRD அல்லது உள்துறை சான்றொப்பம் பெற வேண்டும்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-ae-icp-mohre-work',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCodes: ['AE'],
    categories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    ],
    sourceId: 'src-ae-icp-mohre',
    authorityId: 'auth-ae-icp-mohre',
    highImpact: true,
    legalTermPreserved: 'UAE Employment Entry Permit & MOHRE Registered Labour Contract (Non-Visit Visa)',
    translations: {
      en: {
        title: 'UAE Rule: Never Travel for Work on a Visit/Tourist Visa; Verify Permit on ICP',
        plainText:
          'Under UAE law, working on a visit or tourist visa is illegal. Verify your official UAE Employment Entry Permit on icp.gov.ae and ensure your MOHRE offer letter matches your final registered contract before departure.',
        transliteration: 'UAE Rule: Verify Employment Entry Permit on ICP and contract on MOHRE',
        audioScript:
          'Destination rule for U-A-E. Never travel to Dubai or Abu Dhabi for a job on a visit visa. Check your employment entry permit directly on i-c-p dot gov dot a-e.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'UAE नियम: विज़िट वीज़ा पर काम के लिए यात्रा न करें; ICP पर परमिट जाँचें',
        plainText:
          'यूएई कानून के तहत विज़िट या टूरिस्ट वीज़ा पर काम करना अवैध है। यात्रा से पहले icp.gov.ae पर अपना एम्प्लॉयमेंट एंट्री परमिट जाँचें और MOHRE अनुबंध की पुष्टि करें।',
        transliteration: 'UAE Niyam: Visit visa par kaam ke liye yatra na karen; ICP par permit jaanchen',
        audioScript:
          'यू-ए-ई गंतव्य नियम। विज़िट वीज़ा पर नौकरी के लिए कभी यात्रा न करें। जाने से पहले icp.gov.ae पर अपना वर्क एंट्री परमिट जांचें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'UAE নিয়ম: ভিজিট ভিসায় কাজের জন্য যাবেন না; ICP পোর্টালে পারমিট যাচাই করুন',
        plainText:
          'UAE আইন অনুযায়ী ভিজিট বা ট্যুরিস্ট ভিসায় কাজ করা বেআইনি। যাত্রার আগে icp.gov.ae-এ আপনার এমপ্লয়মেন্ট এন্ট্রি পারমিট এবং MOHRE চুক্তি যাচাই করুন।',
        transliteration: 'UAE Niyam: Visit visay kajer jonno jaben na; ICP portale permit jachai korun',
        audioScript:
          'সংযুক্ত আরব আমিরাত নিয়ম। ভিজিট ভিসায় কাজের জন্য যাবেন না। icp.gov.ae-এ আপনার কাজের পারমিট যাচাই করুন।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'UAE விதி: விசிட் விசாவில் வேலைக்குச் செல்ல வேண்டாம்; ICP தளத்தில் அனுமதியைச் சரிபார்க்கவும்',
        plainText:
          'UAE சட்டப்படி சுற்றுலா அல்லது விசிட் விசாவில் வேலை செய்வது சட்டவிரோதம். புறப்படுவதற்கு முன் icp.gov.ae தளத்தில் வேலை நுழைவு அனுமதியையும் MOHRE ஒப்பந்தத்தையும் சரிபார்க்கவும்.',
        transliteration: 'UAE Vidhi: Visit visavil velaikku sella vendaam; ICP thalathil saripaarkkavum',
        audioScript:
          'அமீரக விதி. விசிட் விசாவில் வேலைக்குச் செல்ல வேண்டாம். புறப்படும் முன் icp.gov.ae தளத்தில் அனுமதியைச் சரிபார்க்கவும்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-gb-ukvi-routes',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCodes: ['GB'],
    categories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
    ],
    sourceId: 'src-gb-ukvi',
    authorityId: 'auth-gb-ukvi',
    highImpact: true,
    legalTermPreserved: 'UKVI Certificate of Sponsorship (CoS) / Confirmation of Acceptance for Studies (CAS)',
    translations: {
      en: {
        title: 'UK Rule: Official Sponsor Reference (CoS/CAS) & GOV.UK Fee Verification Only',
        plainText:
          'Only licensed UK sponsors can issue a Certificate of Sponsorship (work) or CAS (study). Always check visa rules, English requirements, and current fees directly on gov.uk rather than relying on agent estimates.',
        transliteration: 'UK Rule: Verify CoS or CAS sponsor reference and GOV.UK fees directly',
        audioScript:
          'Destination rule for United Kingdom. Only U-K-V-I licensed sponsors issue C-o-S or C-A-S references. Verify all visa requirements and fees directly on gov.uk.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'UK नियम: केवल लाइसेंस प्राप्त CoS/CAS और GOV.UK से आधिकारिक शुल्क जाँचें',
        plainText:
          'केवल UKVI द्वारा लाइसेंस प्राप्त नियोक्ता या विश्वविद्यालय ही CoS या CAS जारी कर सकते हैं। एजेंट की बातों के बजाय सीधे gov.uk पर नियम और शुल्क देखें।',
        transliteration: 'UK Niyam: Kewal licensed CoS ya CAS aur GOV.UK par aadhikarik shulk jaanchen',
        audioScript:
          'यूनाइटेड किंगडम नियम। केवल मान्यता प्राप्त स्पॉन्सर ही सी-ओ-एस या सी-ए-एस दे सकते हैं। नियम और शुल्क सीधे gov.uk पर देखें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'UK নিয়ম: অনুমোদিত CoS/CAS এবং সরাসরি GOV.UK থেকে ভিসা ফি যাচাই করুন',
        plainText:
          'শুধুমাত্র UKVI অনুমোদিত স্পনসররাই CoS বা CAS দিতে পারেন। এজেন্টের কথায় নয়, সরাসরি gov.uk থেকে নিয়ম ও ফি দেখে নিন।',
        transliteration: 'UK Niyam: Anumodito CoS ba CAS ebong GOV.UK theke visa fee jachai korun',
        audioScript:
          'যুক্তরাজ্য নিয়ম। কেবল অনুমোদিত স্পনসরই সি-ও-এস বা সি-এ-এস দিতে পারে। সরাসরি gov.uk থেকে সব তথ্য যাচাই করুন।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'UK விதி: அங்கீகரிக்கப்பட்ட CoS/CAS மற்றும் GOV.UK கட்டணங்களை நேரடியாகச் சரிபார்க்கவும்',
        plainText:
          'UKVI உரிமம் பெற்ற நிறுவனங்கள் மட்டுமே CoS அல்லது CAS வழங்க முடியும். விதிகளையும் கட்டணங்களையும் gov.uk தளத்தில் நேரடியாகச் சரிபார்க்கவும்.',
        transliteration: 'UK Vidhi: CoS allathu CAS matrum GOV.UK kattanaangalai neradiyaaga saripaarkkavum',
        audioScript:
          'இங்கிலாந்து விதி. அங்கீகரிக்கப்பட்ட நிறுவனங்கள் மட்டுமே CoS அல்லது CAS வழங்கும். விதிகளை gov.uk தளத்தில் சரிபார்க்கவும்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-de-national-visa',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCodes: ['DE'],
    categories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    sourceId: 'src-de-make-it',
    authorityId: 'auth-de-auswaertiges-amt',
    highImpact: true,
    legalTermPreserved: 'German National Visa (Type D) & Foreign Qualification Recognition',
    translations: {
      en: {
        title: 'Germany Rule: Check Degree/Skill Recognition & Apply for National Visa (Type D)',
        plainText:
          'Long-term employment or study in Germany requires a National Visa (Type D) before travel, plus verification of degree recognition and blocked account / salary thresholds on make-it-in-germany.com.',
        transliteration: 'Germany Rule: Check recognition and National Visa Type D',
        audioScript:
          'Destination rule for Germany. Long-term work or study requires a Type D National Visa before flying. Check qualification recognition on make-it-in-germany.com.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'जर्मनी नियम: डिग्री मान्यता और राष्ट्रीय वीज़ा (Type D) की पुष्टि करें',
        plainText:
          'जर्मनी में काम या पढ़ाई के लिए यात्रा से पहले National Visa (Type D) और डिग्री मान्यता की जाँच make-it-in-germany.com पर करना आवश्यक है।',
        transliteration: 'Germany Niyam: Degree manyata aur National Visa Type D ki pushti karen',
        audioScript:
          'जर्मनी नियम। काम या पढ़ाई के लिए यात्रा से पहले टाइप-डी नेशनल वीज़ा ज़रूरी है। जानकारी make-it-in-germany.com पर जांचें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'জার্মানি নিয়ম: ডিগ্রি স্বীকৃতি ও ন্যাশনাল ভিসা (Type D) যাচাই করুন',
        plainText:
          'জার্মানিতে কাজ বা পড়াশোনার জন্য যাত্রার আগে National Visa (Type D) এবং যোগ্যতার স্বীকৃতি make-it-in-germany.com থেকে যাচাই করতে হয়।',
        transliteration: 'Germany Niyam: Degree swikriti o National Visa Type D jachai korun',
        audioScript:
          'জার্মানি নিয়ম। দীর্ঘমেয়াদি কাজ বা পড়াশোনার জন্য যাত্রার আগে টাইপ-ডি ন্যাশনাল ভিসা প্রয়োজন।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'ஜெர்மனி விதி: கல்வி அங்கீகாரம் மற்றும் National Visa (Type D) சரிபார்க்கவும்',
        plainText:
          'ஜெர்மனியில் வேலை அல்லது கல்விக்குச் செல்லும் முன் National Visa (Type D) மற்றும் பட்ட அங்கீகாரத்தை make-it-in-germany.com தளத்தில் சரிபார்க்கவும்.',
        transliteration: 'Germany Vidhi: Kalvi angikaaram matrum National Visa Type D saripaarkkavum',
        audioScript:
          'ஜெர்மனி விதி. வேலை அல்லது கல்விக்குப் புறப்படும் முன் Type D தேசிய விசா அவசியம்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-sg-mom-ipa',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCodes: ['SG'],
    categories: [SERVICE_CATEGORIES.WORK_MIGRATION, SERVICE_CATEGORIES.STUDY_EDUCATION],
    sourceId: 'src-sg-mom-ica',
    authorityId: 'auth-sg-mom-ica',
    highImpact: true,
    legalTermPreserved: 'MOM In-Principle Approval (IPA) Letter & Official Pass Status Check',
    translations: {
      en: {
        title: 'Singapore Rule: Verify MOM In-Principle Approval (IPA) Before Paying Travel Costs',
        plainText:
          'Your Singapore employer must apply for your Work Pass with MOM. Never resign or pay travel charges until you verify a valid In-Principle Approval (IPA) letter directly on mom.gov.sg.',
        transliteration: 'Singapore Rule: Verify MOM In-Principle Approval IPA before travel',
        audioScript:
          'Destination rule for Singapore. Always verify your In-Principle Approval letter on m-o-m dot gov dot s-g before leaving India.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सिंगापुर नियम: यात्रा खर्च देने से पहले MOM IPA पत्र की पुष्टि करें',
        plainText:
          'सिंगापुर में काम के लिए नियोक्ता को MOM से अनुमति लेनी होती है। यात्रा खर्च देने से पहले mom.gov.sg पर अपना In-Principle Approval (IPA) पत्र अवश्य जाँचें।',
        transliteration: 'Singapore Niyam: Yatra kharch dene se pehle MOM IPA patra ki pushti karen',
        audioScript:
          'सिंगापुर नियम। भारत से निकलने से पहले mom.gov.sg पर अपना आई-पी-ए पत्र जरूर सत्यापित करें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'সিঙ্গাপুর নিয়ম: ভ্রমণের আগে MOM IPA চিঠি যাচাই করুন',
        plainText:
          'সিঙ্গাপুরে কাজের জন্য নিয়োগকর্তাকে MOM থেকে অনুমোদন নিতে হয়। টাকা বা ভ্রমণের আগে mom.gov.sg-এ IPA চিঠি যাচাই করুন।',
        transliteration: 'Singapore Niyam: Bhromoner age MOM IPA chithi jachai korun',
        audioScript:
          'সিঙ্গাপুর নিয়ম। দেশ ছাড়ার আগে mom.gov.sg-এ আপনার আই-পি-এ চিঠি যাচাই করুন।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'சிங்கப்பூர் விதி: பயணச் செலவு முன் MOM IPA கடிதத்தைச் சரிபார்க்கவும்',
        plainText:
          'சிங்கப்பூர் வேலைக்குப் புறப்படும் முன் mom.gov.sg தளத்தில் உங்கள் In-Principle Approval (IPA) கடிதத்தை நேரடியாகச் சரிபார்க்கவும்.',
        transliteration: 'Singapore Vidhi: Payanach selavu mun MOM IPA kadithathai saripaarkkavum',
        audioScript:
          'சிங்கப்பூர் விதி. புறப்படும் முன் mom.gov.sg தளத்தில் உங்கள் IPA கடிதத்தை உறுதிசெய்யவும்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-sa-stale-attestation',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCodes: ['SA'],
    categories: [SERVICE_CATEGORIES.DOCUMENT_ATTESTATION, SERVICE_CATEGORIES.WORK_MIGRATION],
    sourceId: 'src-sa-stale-attestation',
    authorityId: 'auth-sa-mofa-qiwa',
    highImpact: true,
    legalTermPreserved: 'Saudi MOFA Attestation & Qiwa Contract Verification Sequence (Pending Review)',
    translations: {
      en: {
        title: 'Saudi Attestation Sequence Notice (Stale Source — Verification Required)',
        plainText:
          'This destination rule has exceeded the 90-day freshness window and conflicts with newer digital contract updates. Confirm current attestation steps directly on official Saudi mission/Qiwa portals before paying courier fees.',
        transliteration: 'Saudi Attestation Sequence Notice - Stale Source',
        audioScript:
          'Warning for Saudi Arabia. This source is stale and requires human verification. Do not rely on old fee or sequencing steps; verify on official portals.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सऊदी दस्तावेज़ सत्यापन क्रम सूचना (पुरानी जानकारी — पुनर्सत्यापन आवश्यक)',
        plainText:
          'यह नियम 90-दिन की ताज़ा अवधि से पुराना है और नए डिजिटल अनुबंध नियम से टकराता है। किसी भी शुल्क से पहले आधिकारिक पोर्टल पर पुष्टि करें।',
        transliteration: 'Saudi Dastavez Satyapan Soochna (Purani Jankari - Punar-satyapan Aavashyak)',
        audioScript:
          'सऊदी अरब के लिए चेतावनी। यह नियम पुराना और विवादित है। कृपया आधिकारिक पोर्टल पर नवीनतम नियम स्वयं जाँचें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'সৌদি নথি প্রত্যয়ন ক্রম বিজ্ঞপ্তি (পুরানো তথ্য — পুনরায় যাচাই প্রয়োজন)',
        plainText:
          'এই নির্দেশিকাটি ৯০ দিনের বেশি পুরানো এবং নতুন ডিজিটাল চুক্তি আপডেটের সাথে সাংঘর্ষিক। অর্থ প্রদানের আগে সরকারি পোর্টালে যাচাই করুন।',
        transliteration: 'Saudi Nothi Pratyayan Biggopti (Purano Tathya)',
        audioScript:
          'সৌদি আরব সতর্কতা। এই তথ্যটি পুরানো এবং সাংঘর্ষিক। সরকারি পোর্টাল থেকে নতুন নিয়ম যাচাই করুন।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'சவுதி ஆவண சான்றொப்ப வரிசை அறிவிப்பு (பழைய தகவல் — சரிபார்ப்பு தேவை)',
        plainText:
          'இந்தத் தகவல் 90 நாட்களுக்கு மேல் பழமையானது மற்றும் புதிய டிஜிட்டல் ஒப்பந்த விதிகளுடன் முரண்படுகிறது. கட்டணம் செலுத்தும் முன் அதிகாரப்பூர்வ தளத்தில் உறுதிசெய்யவும்.',
        transliteration: 'Saudi Aavana Saandroppam Arivippu (Pazhaiya Thagaval)',
        audioScript:
          'சவுதி அரேபியா எச்சரிக்கை. இந்தத் தகவல் பழமையானது மற்றும் முரண்பாடு கொண்டது. அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-sa-conflict-contract',
    layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
    countryCodes: ['SA'],
    categories: [SERVICE_CATEGORIES.WORK_MIGRATION, SERVICE_CATEGORIES.DOCUMENT_ATTESTATION],
    sourceId: 'src-sa-conflict-contract',
    authorityId: 'auth-sa-mofa-qiwa',
    highImpact: true,
    legalTermPreserved: 'Qiwa Digital Contract Authentication vs Paper Embassy Stamp',
    translations: {
      en: {
        title: 'Saudi Qiwa Digital Contract Sequence (Conflicting Source Citation)',
        plainText:
          'Conflicting source citations exist on whether Qiwa digital authentication precedes embassy stamping for every job category. Actionable timeline and fee numbers are hidden until reconciled.',
        transliteration: 'Saudi Qiwa Digital Contract Sequence - Conflicting Source',
        audioScript:
          'Conflict alert for Saudi Arabia. Two official notes differ on Qiwa and embassy sequence. Check both citations and verify with your mission.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'सऊदी Qiwa डिजिटल अनुबंध क्रम (परस्पर विरोधी स्रोत चेतावनी)',
        plainText:
          'Qiwa डिजिटल सत्यापन और दूतावास मुहर के क्रम पर दो स्रोतों में विरोधाभास है। समाधान होने तक सटीक समय-सीमा और शुल्क छिपाए गए हैं।',
        transliteration: 'Saudi Qiwa Digital Anubandh Kram (Virodhabhas Srot Chetawani)',
        audioScript:
          'सऊदी अरब के लिए परस्पर विरोधी स्रोत चेतावनी। कृपया दोनों स्रोत देखकर आधिकारिक पुष्टि करें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    ruleId: 'rule-tp-vac-optional',
    layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
    countryCodes: ['AE', 'GB', 'DE', 'SG', 'SA'],
    categories: [
      SERVICE_CATEGORIES.WORK_MIGRATION,
      SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      SERVICE_CATEGORIES.STUDY_EDUCATION,
      SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
    ],
    sourceId: 'src-tp-vac-policy',
    authorityId: 'auth-tp-vfs-bls',
    highImpact: true,
    legalTermPreserved: 'Third-Party Outsourced Service Fee vs Sovereign Statutory Visa Fee',
    translations: {
      en: {
        title: 'Third-Party Policy: Outsourced VAC Add-ons Are Optional & Do Not Decide Visas',
        plainText:
          'Outsourced centres (VFS Global, BLS International) only collect biometrics and documents. Paid extras such as prime-time lounge, SMS alerts, or form filling are optional commercial add-ons and never guarantee or speed up embassy approval.',
        transliteration: 'Third-Party Policy: Outsourced VAC add-ons are optional commercial services',
        audioScript:
          'Third-party provider rule. V-F-S Global or B-L-S are collection operators, not the government. Paid lounge or S-M-S add-ons are optional and do not decide your visa.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'तृतीय-पक्ष नीति: वीज़ा केंद्र की अतिरिक्त सेवाएँ वैकल्पिक हैं और वीज़ा तय नहीं करतीं',
        plainText:
          'VFS Global या BLS जैसे आउटसोर्स केंद्र केवल बायोमेट्रिक और कागज़ जमा करते हैं। लाउंज, SMS या फॉर्म-फिलिंग जैसी अतिरिक्त सेवाएँ वैकल्पिक हैं और वीज़ा मंज़ूरी की गारंटी नहीं देतीं।',
        transliteration: 'Tritiya-Paksh Neeti: VAC atirikt sevayen vaikalpik hain aur visa tay nahi kartin',
        audioScript:
          'तृतीय-पक्ष नीति। वी-एफ-एस या बी-एल-एस केवल आवेदन केंद्र हैं। लाउंज या एस-एम-एस जैसी अतिरिक्त सुविधाएं लेना अनिवार्य नहीं है।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'তৃতীয়-পক্ষ নীতি: আউটসোর্সড ভিসা কেন্দ্রের বাড়তি পরিষেবা ঐচ্ছিক',
        plainText:
          'VFS Global বা BLS কেবল কাগজপত্র ও বায়োমেট্রিক সংগ্রহ করে। লাউঞ্জ, এসএমএস বা ফর্ম পূরণের বাড়তি খরচ ঐচ্ছিক এবং এগুলো ভিসা অনুমোদনে কোনো প্রভাব ফেলে না।',
        transliteration: 'Tritiyo-Pokkho Niti: VAC barti porisheba oicchik',
        audioScript:
          'তৃতীয়-পক্ষ নীতি। ভি-এফ-এস বা বি-এল-এস কেবল জমা নেওয়ার কেন্দ্র। লাউঞ্জ বা এস-এম-এস বাড়তি খরচ নেওয়া বাধ্যতামূলক নয়।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'மூன்றாம் தரப்புக் கொள்கை: VAC கூடுதல் சேவைகள் விருப்பமானவை மட்டுமே',
        plainText:
          'VFS Global மற்றும் BLS போன்ற மையங்கள் ஆவணங்களைப் பெற மட்டுமே உதவுகின்றன. லவுஞ்ச், SMS போன்ற கூடுதல் கட்டண சேவைகள் கட்டாயமில்லை; அவை விசா முடிவைத் தீர்மானிக்காது.',
        transliteration: 'Moondraam Tharappu Kolgai: VAC kooduthal sevaigal viruppamaanavai mattume',
        audioScript:
          'மூன்றாம் தரப்பு விதி. VFS அல்லது BLS ஆவண சேகரிப்பு மையங்கள் மட்டுமே. கூடுதல் கட்டண சேவைகள் கட்டாயம் இல்லை.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'మూడవ-పక్ష విధానం: VAC అదనపు సేవలు ఐచ్ఛికం మాత్రమే',
        plainText:
          'VFS Global లేదా BLS కేంద్రాలు బయోమెట్రిక్స్ మాత్రమే సేకరిస్తాయి. లాంజ్ లేదా SMS అదనపు రుసుములు ఐచ్ఛికం; ఇవి వీసా నిర్ణయాన్ని ప్రభావితం చేయవు.',
        transliteration: 'Moodava-Paksha Vidhanam: VAC adanapu sevalu aicchikam matrame',
        audioScript:
          'మూడవ-పక్ష విధానం. VFS లేదా BLS కేంద్రాలు డాక్యుమెంట్లను మాత్రమే సేకరిస్తాయి.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
]);

/**
 * Language-specific safety warnings with transliteration & preserved legal concepts.
 */
export const SAFETY_WARNINGS_DATA = Object.freeze([
  {
    id: 'warn-passport-custody',
    severity: 'HIGH',
    legalTermPreserved: 'Passport Custody & Unlawful Retention (Indian Passports Act, 1967)',
    translations: {
      en: {
        title: 'Never Surrender Your Original Passport to an Agent or Employer',
        message: 'Your Indian passport is Government of India property. Keep a paper copy of the bio page separate and never let an agent hold your original passport as "security".',
        transliteration: 'Never surrender original passport as security',
        audioScript: 'Safety warning. Never hand over your original passport to an agent or employer as security.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'अपना मूल पासपोर्ट कभी भी एजेंट या नियोक्ता को गिरवी न दें',
        message: 'भारतीय पासपोर्ट भारत सरकार की संपत्ति है। कोई भी एजेंट या नियोक्ता इसे ज़मानत के रूप में नहीं रख सकता।',
        transliteration: 'Apna mool passport kabhi agent ya niyokta ko girvi na den',
        audioScript: 'सुरक्षा चेतावनी। अपना असली पासपोर्ट कभी भी किसी एजेंट को जमानत के तौर पर न दें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'কখনোই মূল পাসপোর্ট এজেন্ট বা নিয়োগকর্তার কাছে জমা রাখবেন না',
        message: 'ভারতীয় পাসপোর্ট ভারত সরকারের সম্পত্তি। জামানত হিসেবে মূল পাসপোর্ট আটকে রাখা বেআইনি।',
        transliteration: 'Kokhono-i mul passport agent ba niyogkortar kache joma rakhben na',
        audioScript: 'নিরাপত্তা সতর্কতা। কখনোই আপনার আসল পাসপোর্ট এজেন্টের কাছে জমা রাখবেন না।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'அசல் பாஸ்போர்ட்டை முகவர் அல்லது முதலாளியிடம் பிணையாகக் கொடுக்காதீர்கள்',
        message: 'இந்தியக் கடவுச்சீட்டு இந்திய அரசின் சொத்து. பாதுகாப்புக்காக எனக் கூறி யாரும் உங்கள் அசல் பாஸ்போர்ட்டை வைத்திருக்க முடியாது.',
        transliteration: 'Asal passportai mugavaridam pinaiyaaga kodukkaadheergal',
        audioScript: 'பாதுகாப்பு எச்சரிக்கை. உங்கள் அசல் பாஸ்போர்ட்டை யாரிடமும் பிணையாகக் கொடுக்க வேண்டாம்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        title: 'మీ అసలు పాస్‌పోర్ట్‌ను ఏజెంట్ లేదా యజమానికి ఎప్పుడూ ఇవ్వవద్దు',
        message: 'భారత పాస్‌పోర్ట్ భారత ప్రభుత్వ ఆస్తి. దానిని సెక్యూరిటీగా ఎవరూ ఉంచుకోకూడదు.',
        transliteration: 'Mee asalu passportnu agentku eppudu ivvavaddu',
        audioScript: 'భద్రతా హెచ్చరిక. మీ అసలు పాస్‌పోర్ట్‌ను ఎవరికీ సెక్యూరిటీగా ఇవ్వకండి.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    id: 'warn-otp-scans-scam',
    severity: 'HIGH',
    legalTermPreserved: 'Zero-Credential & Official Portal Payment Only',
    translations: {
      en: {
        title: 'Never Share OTPs, Passwords, or ID Scans on WhatsApp or Unofficial Links',
        message: 'Official portals never ask for passwords, OTPs, or "guaranteed visa" cash deposits over chat apps. Always check for genuine .gov.in or sovereign government domains.',
        transliteration: 'Never share OTPs, passwords, or ID scans on unofficial links',
        audioScript: 'Scam warning. Never share O-T-Ps, passwords, or Aadhaar scans on WhatsApp. Official portals never sell guaranteed visas.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        title: 'व्हाट्सऐप या अनजान लिंक पर OTP, पासवर्ड या पहचान-पत्र स्कैन साझा न करें',
        message: 'कोई भी सरकारी पोर्टल चैट ऐप पर ओटीपी, पासवर्ड या "पक्के वीज़ा" के नाम पर नकद पैसे नहीं मांगता। केवल आधिकारिक सरकारी वेबसाइट पर ही जांच करें।',
        transliteration: 'WhatsApp ya anjaan link par OTP, password ya ID scan saajha na karen',
        audioScript: 'धोखाधड़ी चेतावनी। व्हाट्सऐप पर ओ-टी-पी, पासवर्ड या पहचान पत्र की फोटो कभी न भेजें।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        title: 'হোয়াটসঅ্যাপ বা অজানা লিংকে OTP, পাসওয়ার্ড বা আইডি স্ক্যান দেবেন না',
        message: 'কোনো সরকারি পোর্টাল চ্যাটে ওটিপি, পাসওয়ার্ড বা নিশ্চিত ভিসার নামে নগদ টাকা চায় না।',
        transliteration: 'WhatsApp ba ojana linke OTP, password ba ID scan deben na',
        audioScript: 'প্রতারণা সতর্কতা। হোয়াটসঅ্যাপে কখনো ও-টি-পি, পাসওয়ার্ড বা আইডির ছবি পাঠাবেন না।',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        title: 'WhatsApp அல்லது தெரியாத இணைப்புகளில் OTP, கடவுச்சொல், ID நகல்களைப் பகிராதீர்கள்',
        message: 'அதிகாரப்பூர்வ அரசுத் தளங்கள் ஒருபோதும் அரட்டைச் செயலிகளில் OTP, கடவுச்சொல் அல்லது "உறுதியான விசா" பணம் கேட்பதில்லை.',
        transliteration: 'WhatsApp-il OTP, password allathu ID nagalgalai pagiraadheergal',
        audioScript: 'மோசடி எச்சரிக்கை. வாட்ஸ்அப்பில் O-T-P, கடவுச்சொல் அல்லது அடையாள அட்டை நகல்களை அனுப்பாதீர்கள்.',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
]);

/**
 * Multilingual Glossary with phonetic transliteration + preserved legal meaning + source citation.
 */
export const INTERNATIONAL_GLOSSARY = Object.freeze([
  {
    termId: 'gl-ecr-ecnr',
    legalTermPreserved: 'ECR (Emigration Check Required) vs ECNR / Non-ECR',
    sourceId: 'src-in-emigrate-ecr',
    translations: {
      en: {
        term: 'ECR / Non-ECR Passport Category',
        plainExplanation: 'Passport status deciding whether you need MEA Emigration Clearance before taking notified overseas jobs.',
        transliteration: 'E-C-R / Non-E-C-R',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        term: 'ईसीआर (प्रवासन जांच आवश्यक) / नॉन-ईसीआर श्रेणी',
        plainExplanation: 'पासपोर्ट की वह श्रेणी जो तय करती है कि अधिसूचित देशों में काम के लिए eMigrate अनुमति जरूरी है या नहीं।',
        transliteration: 'Pravasan Jaanch Aavashyak (ECR / Non-ECR)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        term: 'ইসিআর / নন-ইসিআর পাসপোর্ট শ্রেণি',
        plainExplanation: 'পাসপোর্টের শ্রেণি যা নির্ধারণ করে নির্ধারিত দেশে কাজের আগে eMigrate ছাড়পত্র লাগবে কি না।',
        transliteration: 'ECR / Non-ECR Passport Shreni',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        term: 'ECR / Non-ECR கடவுச்சீட்டு வகை',
        plainExplanation: 'குறிப்பிட்ட நாடுகளுக்கு வேலைக்குச் செல்ல eMigrate அனுமதி தேவையா என்பதைத் தீர்மானிக்கும் பாஸ்போர்ட் வகை.',
        transliteration: 'ECR / Non-ECR Kadavucheettu Vagai',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      te: {
        term: 'ECR / Non-ECR పాస్‌పోర్ట్ వర్గం',
        plainExplanation: 'నిర్దేశిత దేశాలకు ఉద్యోగానికి వెళ్లే ముందు eMigrate అనుమతి అవసరమా అని తెలిపే వర్గం.',
        transliteration: 'ECR / Non-ECR Passport Vargam',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW,
      },
    },
  },
  {
    termId: 'gl-apostille-attestation',
    legalTermPreserved: 'Hague Convention Apostille Sticker vs Bilateral Embassy Attestation',
    sourceId: 'src-in-apostille',
    translations: {
      en: {
        term: 'Apostille vs Embassy Attestation',
        plainExplanation: 'Apostille works across Hague member countries (like UK and Germany); non-member destinations (like UAE and Saudi Arabia) require embassy attestation.',
        transliteration: 'Apostille vs Embassy Attestation',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        term: 'एपोस्टिल बनाम दूतावास सत्यापन',
        plainExplanation: 'हेग संधि देशों (जैसे UK, जर्मनी) में एपोस्टिल चलता है; गैर-सदस्य देशों (जैसे UAE, सऊदी) में दूतावास सत्यापन जरूरी होता है।',
        transliteration: 'Apostille banaam Dootavas Satyapan',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        term: 'অ্যাপোস্টিল বনাম দূতাবাস প্রত্যয়ন',
        plainExplanation: 'হেগ কনভেনশনভুক্ত দেশে (যেমন যুক্তরাজ্য, জার্মানি) অ্যাপোস্টিল চলে; অন্য দেশে দূতাবাস প্রত্যয়ন লাগে।',
        transliteration: 'Apostille bonam Dutabas Pratyayan',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        term: 'அபோஸ்டில் மற்றும் தூதரக சான்றொப்பம்',
        plainExplanation: 'ஹேக் ஒப்பந்த நாடுகளுக்கு (UK, ஜெர்மனி) அபோஸ்டில் போதும்; UAE போன்ற நாடுகளுக்கு தூதரக சான்றொப்பம் தேவை.',
        transliteration: 'Apostille matrum Thootharaga Saandroppam',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    termId: 'gl-pcc',
    legalTermPreserved: 'Police Clearance Certificate (PCC) — Passport Seva / Indian Mission',
    sourceId: 'src-in-passport-seva',
    translations: {
      en: {
        term: 'Police Clearance Certificate (PCC)',
        plainExplanation: 'Official certificate confirming no adverse police record, requested by many countries for long-term work or residence visas.',
        transliteration: 'Police Clearance Certificate (P-C-C)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        term: 'पुलिस क्लीयरेंस प्रमाणपत्र (PCC)',
        plainExplanation: 'आधिकारिक प्रमाणपत्र जो पुष्टि करता है कि आवेदक का कोई प्रतिकूल पुलिस रिकॉर्ड नहीं है; लंबे वीज़ा के लिए आवश्यक होता है।',
        transliteration: 'Police Clearance Pramanpatra (PCC)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        term: 'পুলিশ ক্লিয়ারেন্স সার্টিফিকেট (PCC)',
        plainExplanation: 'দীর্ঘমেয়াদি ভিসা বা কাজের জন্য সরকারি পুলিশ ক্লিয়ারেন্স সনদ।',
        transliteration: 'Police Clearance Certificate (PCC)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        term: 'காவல்துறை நன்னடத்தைச் சான்றிதழ் (PCC)',
        plainExplanation: 'வெளிநாட்டு நீண்ட கால வேலை அல்லது குடியுரிமை விசாவுக்குத் தேவைப்படும் அதிகாரப்பூர்வ சான்றிதழ்.',
        transliteration: 'Kaval Thurai Nannadathai Saandrithazh (PCC)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
  {
    termId: 'gl-vac-outsourced',
    legalTermPreserved: 'Outsourced Visa Application Centre (Third-Party Logistics Operator)',
    sourceId: 'src-tp-vac-policy',
    translations: {
      en: {
        term: 'Outsourced Visa Application Centre (VAC)',
        plainExplanation: 'Private company hired to collect applications and biometrics; it does NOT approve or reject visas.',
        transliteration: 'Outsourced Visa Application Centre (V-A-C)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      hi: {
        term: 'आउटसोर्स वीज़ा आवेदन केंद्र (VAC)',
        plainExplanation: 'कागज़ और बायोमेट्रिक लेने वाली निजी एजेंसी; यह वीज़ा पास या रद्द करने का फैसला नहीं करती।',
        transliteration: 'Outsourced Visa Aavedan Kendra (VAC)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      bn: {
        term: 'আউটসোর্সড ভিসা আবেদন কেন্দ্র (VAC)',
        plainExplanation: 'নথি ও বায়োমেট্রিক জমা নেওয়ার বেসরকারি সংস্থা; ভিসা অনুমোদনের ক্ষমতা এদের নেই।',
        transliteration: 'Outsourced Visa Abedon Kendra (VAC)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
      ta: {
        term: 'வெளிப்பணி விசா விண்ணப்ப மையம் (VAC)',
        plainExplanation: 'ஆவணங்கள் மற்றும் கைரேகை பெற நியமிக்கப்பட்ட தனியார் மையம்; இது விசா முடிவை எடுக்காது.',
        transliteration: 'Velippani Visa Vinnappa Maiyam (VAC)',
        translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED,
      },
    },
  },
]);

/**
 * Low-data offline-ready checklist templates by service category.
 */
export const CHECKLIST_TEMPLATES = Object.freeze({
  [SERVICE_CATEGORIES.WORK_MIGRATION]: [
    {
      itemId: 'chk-wm-passport-validity',
      category: SERVICE_CATEGORIES.WORK_MIGRATION,
      layer: RULE_LAYERS.INDIAN_AUTHORITY,
      legalTermPreserved: 'Passport Validity & ECR Category Check',
      translations: {
        en: { label: 'Check passport validity (6+ months) and ECR / Non-ECR stamp', transliteration: 'Check passport validity and ECR stamp', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'पासपोर्ट की वैधता (6+ माह) और ECR/Non-ECR श्रेणी जाँचें', transliteration: 'Passport ki vaidhata aur ECR shreni jaanchen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'পাসপোর্টের মেয়াদ (৬+ মাস) এবং ECR/Non-ECR শ্রেণি যাচাই করুন', transliteration: 'Passport-er meyad ebong ECR shreni jachai korun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'பாஸ்போர்ட் செல்லுபடியாகும் காலம் மற்றும் ECR வகையைச் சரிபார்க்கவும்', transliteration: 'Passport kaalam matrum ECR vagaiyai saripaarkkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
    {
      itemId: 'chk-wm-emigrate-ra',
      category: SERVICE_CATEGORIES.WORK_MIGRATION,
      layer: RULE_LAYERS.INDIAN_AUTHORITY,
      legalTermPreserved: 'eMigrate Recruiting Agent Registration & PBBY Policy',
      translations: {
        en: { label: 'Verify Recruiting Agent registration on emigrate.gov.in (if using an agent)', transliteration: 'Verify agent on emigrate.gov.in', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'emigrate.gov.in पर भर्ती एजेंट का पंजीकरण जाँचें', transliteration: 'emigrate.gov.in par bharti agent ka panjikaran jaanchen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'emigrate.gov.in-এ রিক্রুটিং এজেন্টের নিবন্ধন যাচাই করুন', transliteration: 'emigrate.gov.in-e agent-er nibondhon jachai korun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'emigrate.gov.in தளத்தில் முகவர் பதிவைச் சரிபார்க்கவும்', transliteration: 'emigrate.gov.in-il mugavar pathivai saripaarkkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
    {
      itemId: 'chk-wm-dest-contract',
      category: SERVICE_CATEGORIES.WORK_MIGRATION,
      layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
      legalTermPreserved: 'Official Destination Work Permit / IPA / Contract Parity',
      translations: {
        en: { label: 'Verify work permit / IPA directly on destination government portal (never visit visa)', transliteration: 'Verify work permit on destination government portal', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'गंतव्य सरकारी पोर्टल पर वर्क परमिट / IPA की पुष्टि करें (विज़िट वीज़ा नहीं)', transliteration: 'Gantavya sarkari portal par work permit ki pushti karen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'গন্তব্য দেশের সরকারি পোর্টালে ওয়ার্ক পারমিট / IPA যাচাই করুন', transliteration: 'Gantabya desher sarkari portale work permit jachai korun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'சேருமிட அரசுத் தளத்தில் வேலை அனுமதி / IPA கடிதத்தைச் சரிபார்க்கவும்', transliteration: 'Serumida arasuth thalathil velai anumathiyai saripaarkkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
    {
      itemId: 'chk-wm-vac-optional',
      category: SERVICE_CATEGORIES.WORK_MIGRATION,
      layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
      legalTermPreserved: 'Separate Statutory Visa Fee from Optional VAC Commercial Add-ons',
      translations: {
        en: { label: 'Separate mandatory government fee from optional third-party VAC add-on receipts', transliteration: 'Separate government fee from optional VAC add-ons', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'सरकारी शुल्क और वैकल्पिक तृतीय-पक्ष VAC शुल्क की रसीद अलग-अलग रखें', transliteration: 'Sarkari shulk aur vaikalpik VAC shulk alag rakhen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'সরকারি ফি এবং ঐচ্ছিক তৃতীয়-পক্ষ VAC খরচের রসিদ আলাদা রাখুন', transliteration: 'Sarkari fee ebong oicchik VAC khoroch alada rakhun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'அரசுக் கட்டணத்தையும் விருப்பமான VAC கூடுதல் கட்டணத்தையும் தனித்தனியே சரிபார்க்கவும்', transliteration: 'Arasu kattanathaiyum viruppamana VAC kattanathaiyum saripaarkkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
  ],
  [SERVICE_CATEGORIES.CONSULAR_PASSPORT]: [
    {
      itemId: 'chk-cp-passportseva',
      category: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      layer: RULE_LAYERS.INDIAN_AUTHORITY,
      legalTermPreserved: 'Passport Seva Appointment & Original Document Verification',
      translations: {
        en: { label: 'Verify appointment and required documents solely on passportindia.gov.in', transliteration: 'Verify checklist on passportindia.gov.in', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'केवल passportindia.gov.in पर अपॉइंटमेंट और दस्तावेज़ सूची जाँचें', transliteration: 'Kewal passportindia.gov.in par dastavez soochi jaanchen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'শুধুমাত্র passportindia.gov.in-এ অ্যাপয়েন্টমেন্ট ও নথির তালিকা দেখুন', transliteration: 'Shudhumatro passportindia.gov.in-e nothir talika dekhun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'passportindia.gov.in தளத்தில் மட்டுமே சந்திப்பு மற்றும் ஆவணங்களைச் சரிபார்க்கவும்', transliteration: 'passportindia.gov.in thalathil mattume aavanangalai saripaarkkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
    {
      itemId: 'chk-cp-madad-backup',
      category: SERVICE_CATEGORIES.CONSULAR_PASSPORT,
      layer: RULE_LAYERS.INDIAN_AUTHORITY,
      legalTermPreserved: 'MADAD Consular Escalation Readiness (No Password/OTP Sharing)',
      translations: {
        en: { label: 'Bookmark madad.gov.in and store non-sensitive emergency checklist locally (no ID scans)', transliteration: 'Bookmark madad.gov.in safely', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'madad.gov.in बुकमार्क करें और बिना पहचान-स्कैन के चेकलिस्ट सुरक्षित रखें', transliteration: 'madad.gov.in bookmark karen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'madad.gov.in বুকমার্ক করুন এবং আইডি স্ক্যান ছাড়া চেকলিস্ট সংরক্ষণ করুন', transliteration: 'madad.gov.in bookmark korun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'madad.gov.in தளத்தைச் சேமித்து ID நகல்கள் இன்றி சரிபார்ப்புப் பட்டியலைச் சேமிக்கவும்', transliteration: 'madad.gov.in thalathai semikkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
  ],
  [SERVICE_CATEGORIES.STUDY_EDUCATION]: [
    {
      itemId: 'chk-se-apostille',
      category: SERVICE_CATEGORIES.STUDY_EDUCATION,
      layer: RULE_LAYERS.INDIAN_AUTHORITY,
      legalTermPreserved: 'State HRD Authentication + MEA Apostille/Attestation',
      translations: {
        en: { label: 'Complete State HRD authentication before MEA Apostille for degree certificates', transliteration: 'Complete State HRD before MEA Apostille', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'डिग्री के लिए MEA एपोस्टिल से पहले राज्य HRD सत्यापन कराएं', transliteration: 'MEA Apostille se pehle rajya HRD satyapan karayen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'ডিগ্রির MEA অ্যাপোস্টিলের আগে রাজ্য HRD যাচাই সম্পন্ন করুন', transliteration: 'MEA Apostille-er age rajyo HRD jachai korun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'பட்டச் சான்று MEA அபோஸ்டில் முன்பாக மாநில HRD சான்றொப்பம் பெறவும்', transliteration: 'MEA Apostille munbaaga maanila HRD saandroppam peravum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
    {
      itemId: 'chk-se-univ-visa',
      category: SERVICE_CATEGORIES.STUDY_EDUCATION,
      layer: RULE_LAYERS.DESTINATION_GOVERNMENT,
      legalTermPreserved: 'Official Destination Student Visa & University Portal Verification',
      translations: {
        en: { label: 'Confirm admission letter and student visa criteria on destination government portal', transliteration: 'Confirm student visa criteria on official portal', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'गंतव्य देश के आधिकारिक पोर्टल पर छात्र वीज़ा नियम और प्रवेश पुष्टि जाँचें', transliteration: 'Gantavya portal par chhatra visa niyam jaanchen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'গন্তব্য দেশের সরকারি পোর্টালে ছাত্র ভিসার নিয়ম যাচাই করুন', transliteration: 'Gantabya desher portale chhatro visar niyam jachai korun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'சேருமிட அரசுத் தளத்தில் மாணவர் விசா தகுதியை உறுதிப்படுத்தவும்', transliteration: 'Serumida arasuth thalathil maanavar visa thaguthiyai uruthippaduthavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
  ],
  [SERVICE_CATEGORIES.DOCUMENT_ATTESTATION]: [
    {
      itemId: 'chk-da-state-first',
      category: SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
      layer: RULE_LAYERS.INDIAN_AUTHORITY,
      legalTermPreserved: 'State HRD/Home/SDM Pre-Authentication',
      translations: {
        en: { label: 'Obtain State HRD (education) or Home/SDM (personal) seal before MEA submission', transliteration: 'Obtain State seal before MEA submission', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'MEA जमा करने से पहले राज्य HRD या गृह/SDM की मुहर लगवाएं', transliteration: 'MEA se pehle rajya HRD ya Home muhar lagwayen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'MEA-তে দেওয়ার আগে রাজ্য HRD বা স্বরাষ্ট্র/SDM সিল নিন', transliteration: 'MEA-te dewar age rajyo HRD ba SDM seal nin', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'MEA சமர்ப்பிக்கும் முன் மாநில HRD அல்லது SDM முத்திரை பெறவும்', transliteration: 'MEA munbaaga maanila HRD muthirai peravum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
    {
      itemId: 'chk-da-bls-receipt',
      category: SERVICE_CATEGORIES.DOCUMENT_ATTESTATION,
      layer: RULE_LAYERS.THIRD_PARTY_PROVIDER,
      legalTermPreserved: 'Authorized Outsourced Logistics Receipt vs Government Apostille Fee',
      translations: {
        en: { label: 'Keep itemized receipt separating MEA fee from outsourced logistics charges', transliteration: 'Keep itemized receipt separating MEA and logistics fee', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        hi: { label: 'MEA शुल्क और आउटसोर्स लॉजिस्टिक्स शुल्क की अलग-अलग रसीद रखें', transliteration: 'MEA shulk aur logistics shulk ki alag raseed rakhen', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        bn: { label: 'MEA ফি এবং লজিস্টিকস খরচের আলাদা রসিদ সংরক্ষণ করুন', transliteration: 'MEA fee ebong logistics khorocher alada roshid rakhun', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
        ta: { label: 'MEA கட்டணம் மற்றும் கூரியர் கட்டணத்தைத் தனித்தனி ரசீதாக வைத்திருக்கவும்', transliteration: 'MEA kattanam matrum courier kattanathai thanithani raseedhaaga vaithirukkavum', translationStatus: TRANSLATION_PROVENANCE_STATUS.REVIEWED },
      },
    },
  ],
});

export const INITIAL_REVIEW_QUEUE_FIXTURES = Object.freeze([
  {
    reviewId: 'rev-te-emigrate-01',
    itemType: REVIEW_QUEUE_TYPES.MACHINE_TRANSLATION_REVIEW,
    targetId: 'rule-in-emigrate-ecr',
    languageCode: 'te',
    countryCode: 'AE',
    status: REVIEW_QUEUE_STATUS.PENDING,
    submittedByRole: 'translation_pipeline',
    submittedAt: '2026-12-18',
    summary: 'Machine-translated Telugu text for eMigrate ECR rule requires human verification of legal term "Emigration Clearance".',
    reviewerNote: '',
    reviewedByRole: null,
    reviewedAt: null,
  },
  {
    reviewId: 'rev-sa-conflict-02',
    itemType: REVIEW_QUEUE_TYPES.SOURCE_CONFLICT,
    targetId: 'src-sa-conflict-contract',
    languageCode: 'en',
    countryCode: 'SA',
    status: REVIEW_QUEUE_STATUS.PENDING,
    submittedByRole: 'freshness_monitor',
    submittedAt: '2026-12-15',
    summary: 'Conflicting attestation vs Qiwa contract sequencing detected for Saudi Arabia; actionable fee/timeline figures hidden.',
    reviewerNote: '',
    reviewedByRole: null,
    reviewedAt: null,
  },
  {
    reviewId: 'rev-sa-stale-03',
    itemType: REVIEW_QUEUE_TYPES.STALE_SOURCE,
    targetId: 'src-sa-stale-attestation',
    languageCode: 'en',
    countryCode: 'SA',
    status: REVIEW_QUEUE_STATUS.PENDING,
    submittedByRole: 'freshness_monitor',
    submittedAt: '2026-12-10',
    summary: 'Source src-sa-stale-attestation exceeded 90-day freshness threshold (last verified 2026-04-15) and link health is STALE_LINK.',
    reviewerNote: '',
    reviewedByRole: null,
    reviewedAt: null,
  },
]);

export const UI_COPY = Object.freeze({
  en: {
    pageTitle: 'International Services Multilingual & Low-Bandwidth Access Hub',
    subtitle: 'Plain-language overseas guidance separating Indian rules, destination-country rules, and third-party provider policies — with reviewed translations, transliteration, audio-friendly scripts, print/offline checklists, and revocable consent controls.',
    countryLabel: 'Destination Country',
    languageLabel: 'Language',
    categoryLabel: 'Service Category',
    plainLanguageLabel: 'Plain-Language Mode',
    lowBandwidthLabel: 'Low-Bandwidth Text-First Mode',
    offlineBanner: 'Offline Mode Active: Displaying verified embedded guidance and locally saved consent-gated checklists.',
    tabs: {
      guidance: '3-Layer Rules & Routing',
      checklist: 'Offline Checklist & Print/Export',
      glossary: 'Glossary & Safety Warnings',
      privacy: 'Consent & Revocable Sharing',
      review: 'Freshness & Translation Review',
    },
    layerHeadings: {
      [RULE_LAYERS.INDIAN_AUTHORITY]: '1. Indian Authority Rules (MEA / eMigrate / Passport Seva)',
      [RULE_LAYERS.DESTINATION_GOVERNMENT]: '2. Destination-Country Government Rules',
      [RULE_LAYERS.THIRD_PARTY_PROVIDER]: '3. Third-Party Provider Policies (Outsourced Centres — Optional Services)',
    },
    translationProvenanceBadge: {
      [TRANSLATION_PROVENANCE_STATUS.REVIEWED]: 'Human-Reviewed Translation',
      [TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW]: 'Machine-Translated — Needs Human Review',
      [TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK]: 'English Source Fallback',
      [TRANSLATION_PROVENANCE_STATUS.MISSING]: 'Translation Unavailable',
    },
  },
  hi: {
    pageTitle: 'अंतरराष्ट्रीय सेवा बहुभाषी, सरल-भाषा एवं कम-बैंडविड्थ सहायता केंद्र',
    subtitle: 'भारतीय नियम, गंतव्य देश के नियम और तृतीय-पक्ष नीतियों को अलग दिखाने वाली सरल भाषा मार्गदर्शिका — समीक्षित अनुवाद, लिप्यंतरण, ऑडियो स्क्रिप्ट, प्रिंट/ऑफ़लाइन चेकलिस्ट और रद्द करने योग्य सहमति के साथ।',
    countryLabel: 'गंतव्य देश',
    languageLabel: 'भाषा',
    categoryLabel: 'सेवा श्रेणी',
    plainLanguageLabel: 'सरल-भाषा मोड',
    lowBandwidthLabel: 'कम-बैंडविड्थ टेक्स्ट-प्रथम मोड',
    offlineBanner: 'ऑफ़लाइन मोड सक्रिय: सत्यापित स्थानीय मार्गदर्शन और सहमति-आधारित चेकलिस्ट दिखाई जा रही है।',
    tabs: {
      guidance: '3-स्तरीय नियम एवं रूटिंग',
      checklist: 'ऑफ़लाइन चेकलिस्ट व प्रिंट/निर्यात',
      glossary: 'शब्दावली एवं सुरक्षा चेतावनियाँ',
      privacy: 'सहमति एवं साझा-पहुँच नियंत्रण',
      review: 'स्रोत ताज़गी व अनुवाद समीक्षा',
    },
    layerHeadings: {
      [RULE_LAYERS.INDIAN_AUTHORITY]: '1. भारतीय प्राधिकरण नियम (MEA / eMigrate / पासपोर्ट सेवा)',
      [RULE_LAYERS.DESTINATION_GOVERNMENT]: '2. गंतव्य देश के सरकारी नियम',
      [RULE_LAYERS.THIRD_PARTY_PROVIDER]: '3. तृतीय-पक्ष प्रदाता नीतियाँ (आउटसोर्स केंद्र — वैकल्पिक सेवाएँ)',
    },
    translationProvenanceBadge: {
      [TRANSLATION_PROVENANCE_STATUS.REVIEWED]: 'मानव-समीक्षित अनुवाद',
      [TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW]: 'मशीन अनुवाद — मानव समीक्षा आवश्यक',
      [TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK]: 'अंग्रेज़ी मूल पाठ (फ़ॉलबैक)',
      [TRANSLATION_PROVENANCE_STATUS.MISSING]: 'अनुवाद उपलब्ध नहीं',
    },
  },
  bn: {
    pageTitle: 'আন্তর্জাতিক পরিষেবা বহুভাষিক, সহজ-ভাষা ও লো-ব্যান্ডউইথ সহায়তা কেন্দ্র',
    subtitle: 'ভারতীয় নিয়ম, গন্তব্য দেশের নিয়ম এবং তৃতীয়-পক্ষের নীতি আলাদা করে দেখানো নির্দেশিকা — পরীক্ষিত অনুবাদ, প্রতিবর্ণীকরণ, অডিও স্ক্রিপ্ট, প্রিন্ট/অফলাইন চেকলিস্ট ও প্রত্যাহারযোগ্য সম্মতি সহ।',
    countryLabel: 'গন্তব্য দেশ',
    languageLabel: 'ভাষা',
    categoryLabel: 'পরিষেবা বিভাগ',
    plainLanguageLabel: 'সহজ-ভাষা মোড',
    lowBandwidthLabel: 'লো-ব্যান্ডউইথ টেক্সট-প্রথম মোড',
    offlineBanner: 'অফলাইন মোড সক্রিয়: যাচাইকৃত এমবেডেড নির্দেশিকা ও স্থানীয় চেকলিস্ট দেখানো হচ্ছে।',
    tabs: {
      guidance: '৩-স্তরের নিয়ম ও রাউটিং',
      checklist: 'অফলাইন চেকলিস্ট ও প্রিন্ট/এক্সপোর্ট',
      glossary: 'শব্দকোষ ও নিরাপত্তা সতর্কতা',
      privacy: 'সম্মতি ও প্রত্যাহারযোগ্য শেয়ারিং',
      review: 'উৎসের সতেজতা ও অনুবাদ পর্যালোচনা',
    },
    layerHeadings: {
      [RULE_LAYERS.INDIAN_AUTHORITY]: '১. ভারতীয় কর্তৃপক্ষের নিয়ম (MEA / eMigrate / পাসপোর্ট সেবা)',
      [RULE_LAYERS.DESTINATION_GOVERNMENT]: '২. গন্তব্য দেশের সরকারি নিয়ম',
      [RULE_LAYERS.THIRD_PARTY_PROVIDER]: '৩. তৃতীয়-পক্ষের নীতি (আউটসোর্সড কেন্দ্র — ঐচ্ছিক পরিষেবা)',
    },
    translationProvenanceBadge: {
      [TRANSLATION_PROVENANCE_STATUS.REVIEWED]: 'মানব-পর্যালোচিত অনুবাদ',
      [TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW]: 'মেশিন অনুবাদ — মানব পর্যালোচনা প্রয়োজন',
      [TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK]: 'ইংরেজি মূল পাঠ (ফলব্যাক)',
      [TRANSLATION_PROVENANCE_STATUS.MISSING]: 'অনুবাদ অনুপলব্ধ',
    },
  },
  ta: {
    pageTitle: 'சர்வதேச சேவைகள் பன்மொழி, எளிய-மொழி மற்றும் குறைந்த-அலைவரிசை அணுகல் மையம்',
    subtitle: 'இந்திய விதிகள், சேருமிட நாட்டு விதிகள் மற்றும் மூன்றாம் தரப்புக் கொள்கைகளைத் தனித்தனியாகக் காட்டும் எளிய வழிகாட்டி — சரிபார்க்கப்பட்ட மொழிபெயர்ப்பு, ஒலிபெயர்ப்பு, ஆடியோ உரை, அச்சு/ஆஃப்லைன் பட்டியல் மற்றும் ரத்துசெய்யக்கூடிய ஒப்புதல் கட்டுப்பாடுகள்.',
    countryLabel: 'சேருமிட நாடு',
    languageLabel: 'மொழி',
    categoryLabel: 'சேவைப் பிரிவு',
    plainLanguageLabel: 'எளிய-மொழி முறை',
    lowBandwidthLabel: 'குறைந்த-அலைவரிசை உரை-முதன்மை முறை',
    offlineBanner: 'ஆஃப்லைன் முறை செயல்பாட்டில் உள்ளது: சரிபார்க்கப்பட்ட உள்ளமைக்கப்பட்ட வழிகாட்டுதல் காட்டப்படுகிறது.',
    tabs: {
      guidance: '3-அடுக்கு விதிகள் & வழித்தடம்',
      checklist: 'ஆஃப்லைன் பட்டியல் & அச்சு/ஏற்றுமதி',
      glossary: 'சொற்களஞ்சியம் & பாதுகாப்பு எச்சரிக்கைகள்',
      privacy: 'ஒப்புதல் & ரத்துசெய்யக்கூடிய பகிர்வு',
      review: 'ஆதாரப் புதுமை & மொழிபெயர்ப்பு மதிப்பாய்வு',
    },
    layerHeadings: {
      [RULE_LAYERS.INDIAN_AUTHORITY]: '1. இந்திய அரசு விதிகள் (MEA / eMigrate / Passport Seva)',
      [RULE_LAYERS.DESTINATION_GOVERNMENT]: '2. சேருமிட நாட்டு அரசு விதிகள்',
      [RULE_LAYERS.THIRD_PARTY_PROVIDER]: '3. மூன்றாம் தரப்புக் கொள்கைகள் (விருப்ப சேவை மையங்கள்)',
    },
    translationProvenanceBadge: {
      [TRANSLATION_PROVENANCE_STATUS.REVIEWED]: 'மனிதரால் சரிபார்க்கப்பட்ட மொழிபெயர்ப்பு',
      [TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW]: 'இயந்திர மொழிபெயர்ப்பு — மனித மதிப்பாய்வு தேவை',
      [TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK]: 'ஆங்கில மூல உரை (மாற்று)',
      [TRANSLATION_PROVENANCE_STATUS.MISSING]: 'மொழிபெயர்ப்பு இல்லை',
    },
  },
  te: {
    pageTitle: 'అంతర్జాతీయ సేవల బహుభాషా మరియు తక్కువ-బ్యాండ్‌విడ్త్ యాక్సెస్ హబ్ (సమీక్ష పెండింగ్)',
    subtitle: 'భారతీయ నియమాలు, గమ్యస్థాన దేశ నియమాలు మరియు మూడవ-పక్ష విధానాలను వేరుగా చూపే మార్గదర్శి. కొన్ని తెలుగు వాక్యాలు మెషిన్ అనువాదం — మానవ సమీక్ష అవసరం.',
    countryLabel: 'గమ్యస్థాన దేశం',
    languageLabel: 'భాష',
    categoryLabel: 'సేవా వర్గం',
    plainLanguageLabel: 'సరళ-భాష మోడ్',
    lowBandwidthLabel: 'తక్కువ-బ్యాండ్‌విడ్త్ టెక్స్ట్ మోడ్',
    offlineBanner: 'ఆఫ్‌లైన్ మోడ్ సక్రియం: స్థానికంగా సేవ్ చేసిన చెక్‌లిస్ట్ మరియు ధృవీకరించబడిన సమాచారం చూపబడుతోంది.',
    tabs: {
      guidance: '3-దశల నియమాలు & రూటింగ్',
      checklist: 'ఆఫ్‌లైన్ చెక్‌లిస్ట్ & ప్రింట్/ఎగుమతి',
      glossary: 'పదకోశం & భద్రతా హెచ్చరికలు',
      privacy: 'సమ్మతి & రద్దు చేయగల షేరింగ్',
      review: 'సోర్స్ తాజాదనం & అనువాద సమీక్ష',
    },
    layerHeadings: {
      [RULE_LAYERS.INDIAN_AUTHORITY]: '1. భారతీయ అధికార నియమాలు (MEA / eMigrate / Passport Seva)',
      [RULE_LAYERS.DESTINATION_GOVERNMENT]: '2. గమ్యస్థాన దేశ ప్రభుత్వ నియమాలు',
      [RULE_LAYERS.THIRD_PARTY_PROVIDER]: '3. మూడవ-పక్ష ప్రొవైడర్ విధానాలు (ఐచ్ఛిక సేవలు)',
    },
    translationProvenanceBadge: {
      [TRANSLATION_PROVENANCE_STATUS.REVIEWED]: 'మానవ సమీక్షించబడిన అనువాదం',
      [TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW]: 'మెషిన్ అనువాదం — మానవ సమీక్ష అవసరం',
      [TRANSLATION_PROVENANCE_STATUS.SOURCE_FALLBACK]: 'ఆంగ్ల మూల పాఠ్యం (ఫాల్‌బ్యాక్)',
      [TRANSLATION_PROVENANCE_STATUS.MISSING]: 'అనువాదం అందుబాటులో లేదు',
    },
  },
});
