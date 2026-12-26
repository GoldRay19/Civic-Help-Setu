/**
 * Tenant Deposit Dispute Evidence Ledger & Rent-Authority Route Finder (#3807)
 *
 * Reusable data model, Central/State/Local rule layering, official source metadata,
 * Rent Authority & Legal Aid routing records, evidence checklists, plain-language glossary,
 * multilingual copy (en/hi/bn/ta), and realistic edge-case fixtures (missing data, changed
 * rules, stale links, expiring-soon sources, conflicting local rules, and state variations).
 *
 * Guardrails:
 * - No eligibility, deadline, fee, deposit cap, or benefit amount is surfaced without a
 *   dated, verified official source.
 * - Unknown, incomplete, stale, changed, or conflicting rules are explicitly marked for
 *   human verification.
 * - Informational guidance only: clearly separated from official portal submission and
 *   legal advice.
 * - Zero credentials or unnecessary identity data: never requests OTPs, passwords,
 *   Aadhaar, PAN, phone numbers, email addresses, bank account numbers, or IFSC codes.
 */

import { INDIAN_STATES_AND_UTS, JURISDICTION_LEVEL_LABELS } from './jurisdictions.js';

export { INDIAN_STATES_AND_UTS, JURISDICTION_LEVEL_LABELS };

export const SCHEMA_VERSION = 1;

export const RULE_SCOPE_TIER = Object.freeze({
  CENTRAL: 'CENTRAL',
  STATE: 'STATE',
  LOCAL: 'LOCAL',
});

export const JURISDICTION_LAYER = Object.freeze({
  NATIONAL: 'NATIONAL',
  STATE: 'STATE',
  DISTRICT: 'DISTRICT',
  MUNICIPAL: 'MUNICIPAL',
  AGENCY: 'AGENCY',
});

export const JURISDICTION_LAYER_LABELS = Object.freeze({
  NATIONAL: 'National',
  STATE: 'State',
  DISTRICT: 'District',
  MUNICIPAL: 'Municipal',
  AGENCY: 'Agency-specific',
});

export const SOURCE_GUIDANCE_TYPE = Object.freeze({
  VERIFIED_OFFICIAL_SOURCE: 'VERIFIED_OFFICIAL_SOURCE',
  GENERAL_GUIDANCE: 'GENERAL_GUIDANCE',
});

export const USER_ENTRY_LABEL = 'User-Entered (Not Officially Confirmed)';

export const DISPUTE_CLASSIFICATION = Object.freeze({
  STATUTORY_RENT_AUTHORITY: {
    id: 'STATUTORY_RENT_AUTHORITY',
    label: 'Statutory Rent Authority / Rent Tribunal Route',
    plainLabel: 'Dispute covered by an active State Tenancy / Rent Authority framework',
    competentForum:
      'Designated District Rent Authority -> Rent Court / Rent Tribunal (subject to state Act applicability)',
  },
  RENT_CONTROLLER_OR_COMPETENT_AUTHORITY: {
    id: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    label: 'State Rent Controller / Leave & Licence Competent Authority Route',
    plainLabel: 'Dispute governed by a legacy State Rent Control Act or registered Leave & Licence forum',
    competentForum:
      'Rent Controller / Competent Authority (for statutory rent-deposit or registered licence matters) or Small Causes / Civil Court for deposit recovery',
  },
  CIVIL_OR_PRE_LITIGATION_MEDIATION: {
    id: 'CIVIL_OR_PRE_LITIGATION_MEDIATION',
    label: 'Contractual Civil Recovery & DLSA Pre-Litigation Mediation Route',
    plainLabel: 'Contract-based deposit dispute outside statutory rent caps — suited for written demand, DLSA Lok Adalat, or Civil Court',
    competentForum:
      'District Legal Services Authority (DLSA) Pre-Litigation Conciliation / Permanent Lok Adalat / Competent Civil Court',
  },
  ESSENTIAL_SERVICE_OR_LOCKOUT: {
    id: 'ESSENTIAL_SERVICE_OR_LOCKOUT',
    label: 'Deposit Dispute with Essential Service Cut-Off / Lock-Out Safeguard',
    plainLabel: 'Urgent restoration of withheld water/electricity or unlawful lock-out alongside deposit record preservation',
    competentForum:
      'Rent Authority / Rent Controller (essential supply restoration) + Jurisdictional Police Station / DLSA Emergency Legal Aid',
  },
});

export const DISPUTE_PATHWAYS = Object.freeze({
  DEPOSIT_WITHHELD_AFTER_VACATING: {
    id: 'DEPOSIT_WITHHELD_AFTER_VACATING',
    label: 'Security Deposit Withheld After Vacating',
    plainLabel: 'Vacated premises and returned keys, but deposit has not been refunded',
  },
  DAMAGE_DEDUCTION_DISPUTE: {
    id: 'DAMAGE_DEDUCTION_DISPUTE',
    label: 'Disputed Repair / Painting / Wear-and-Tear Deductions',
    plainLabel: 'Landlord deducted money for normal wear and tear or unverified damage claims',
  },
  UNPAID_UTILITY_ADJUSTMENT: {
    id: 'UNPAID_UTILITY_ADJUSTMENT',
    label: 'Electricity / Water / Society Dues Reconciliation',
    plainLabel: 'Deposit held back citing pending utility or society maintenance bills',
  },
  RENT_RECEIPT_OR_DEPOSIT_REFUSAL: {
    id: 'RENT_RECEIPT_OR_DEPOSIT_REFUSAL',
    label: 'Refusal of Rent Receipts or Rent Acceptance',
    plainLabel: 'Landlord refuses rent receipts or refuses rent payment (statutory rent deposit safeguard)',
  },
  ESSENTIAL_SERVICE_LOCKOUT: {
    id: 'ESSENTIAL_SERVICE_LOCKOUT',
    label: 'Essential Supply Cut-Off or Lock-Out Pressure',
    plainLabel: 'Water, electricity, or access restricted during move-out or deposit disagreement',
  },
  PRE_LITIGATION_LEGAL_AID: {
    id: 'PRE_LITIGATION_LEGAL_AID',
    label: 'Pre-Litigation Mediation & Free Legal Aid (SLSA/DLSA)',
    plainLabel: 'Checking free legal-aid routes and pre-litigation Lok Adalat mediation before court filing',
  },
});

export const EVIDENCE_CATEGORIES = Object.freeze([
  { id: 'RENT_RECEIPT', label: 'Rent Receipt or Payment Record' },
  { id: 'AGREEMENT_CLAUSE', label: 'Agreement Clause Reference' },
  { id: 'INSPECTION_NOTE', label: 'Inspection or Condition Note' },
  { id: 'COMMUNICATION', label: 'Communication Record' },
  { id: 'LEASE_OR_LICENCE_AGREEMENT', label: 'Written Tenancy / Leave & Licence Agreement' },
  { id: 'DEPOSIT_PAYMENT_PROOF', label: 'Deposit Payment Proof Metadata (Date & Mode Only)' },
  { id: 'HANDOVER_INVENTORY_MEDIA', label: 'Move-In & Move-Out Timestamped Photo/Video Log' },
  { id: 'UTILITY_CLEARANCE_BASELINE', label: 'Final Meter Reading & Utility Clearance Receipt' },
  { id: 'KEY_HANDOVER_RECORD', label: 'Possession Return & Key Handover Acknowledgement' },
  { id: 'WRITTEN_DEMAND_AND_REPLIES', label: 'Dated Demand Notice & Landlord Reply Record' },
]);

export const EVIDENCE_STATUS = Object.freeze({
  COLLECTED: 'COLLECTED',
  REQUESTED: 'REQUESTED',
  MISSING: 'MISSING',
});

export const MILESTONE_TYPES = Object.freeze([
  'KEY_HANDOVER_RECORDED',
  'DEMAND_NOTICE_SENT',
  'LANDLORD_RESPONSE_RECEIVED',
  'RENT_AUTHORITY_FILED',
  'LEGAL_AID_APPLIED',
  'MEDIATION_OR_LOK_ADALAT',
  'HEARING_SCHEDULED',
  'ORDER_PASSED',
  'APPEAL_FILED',
]);

export const VERIFICATION_STATUS = Object.freeze({
  VERIFIED: 'VERIFIED',
  STALE: 'STALE',
  CONFLICTING: 'CONFLICTING',
  INCOMPLETE: 'INCOMPLETE',
  UNAVAILABLE: 'UNAVAILABLE',
  UNVERIFIED: 'UNVERIFIED',
});

export const EFFECTIVE_LIFECYCLE_STATUS = Object.freeze({
  CURRENT: 'CURRENT',
  CHANGED_SUPERSEDED: 'CHANGED_SUPERSEDED',
  FUTURE_EFFECTIVE: 'FUTURE_EFFECTIVE',
  HISTORICAL: 'HISTORICAL',
  UNKNOWN: 'UNKNOWN',
});

export const LINK_HEALTH_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  STALE_LINK: 'STALE_LINK',
  UNREACHABLE: 'UNREACHABLE',
  UNKNOWN: 'UNKNOWN',
});

export const REVIEW_QUEUE_TYPE = Object.freeze({
  CORRECTION: 'CORRECTION',
  CONFLICT: 'CONFLICT',
  STALE_SOURCE: 'STALE_SOURCE',
  BROKEN_LINK: 'BROKEN_LINK',
  MISSING_RULE: 'MISSING_RULE',
});

export const REVIEW_QUEUE_STATUS = Object.freeze({
  PENDING_REVIEW: 'PENDING_REVIEW',
  UNDER_REVIEW: 'UNDER_REVIEW',
  RESOLVED_ACCEPTED: 'RESOLVED_ACCEPTED',
  RESOLVED_REJECTED: 'RESOLVED_REJECTED',
});

export const STALE_VERIFICATION_DAYS = 90;
export const EXPIRING_SOON_DAYS = 75;

export const AUTHORITATIVE_GUARDRAIL_NOTICE =
  'Informational guidance only: This workspace does NOT submit complaints or applications to any Rent Authority, Rent Court, or Legal Services Authority and does NOT provide legal advice. Deposit caps, deadlines, fees, and legal-aid eligibility amounts are shown only when backed by a dated, verified official source.';

export const PRIVACY_GUARDRAIL_NOTICE =
  'Privacy protection: Your private evidence ledger, event chronology, application references, and sensitive notes stay strictly on your device only after explicit opt-in consent. Never enter OTPs, passwords, Aadhaar, PAN, Voter ID, passport numbers, phone numbers, email addresses, bank account numbers, or IFSC codes, and never upload document scans.';

export const SUPPORTED_TENANT_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
]);

export const TENANT_TRANSLATIONS = Object.freeze({
  en: {
    title: 'Tenant Deposit Dispute Evidence Ledger & Rent-Authority Route Finder',
    subtitle:
      'Organize move-in/move-out evidence privately, review separated Central, State, and Local tenancy rules with dated official sources, identify official Rent Authority and Legal Aid routes, and track notices, responses, and appeals.',
    plainToggle: 'Plain-Language Mode',
    lowBandwidthToggle: 'Low-Bandwidth Mode',
    printButton: 'Print Case Summary',
    exportMdButton: 'Download Summary (.md)',
    exportJsonButton: 'Download Ledger (.json)',
    offlineBadge: 'Offline Mode (cached reference rules active)',
    onlineBadge: 'Online',
    tabs: {
      journey: '1. Classify & Journey',
      routes_rules: '2. Rules & Authority Routes',
      evidence_checklist: '3. Checklist & Evidence Ledger',
      chronology: '4. Chronology & Appeals',
      summary: '5. Printable Case Summary',
      glossary_review: '6. Glossary & Human Review',
    },
    consentPrompt:
      'Save your private evidence ledger, event chronology, application references, and case notes locally on this device (requires explicit opt-in consent; never stores OTPs, passwords, Aadhaar/PAN, phone, email, or bank numbers).',
    grantConsent: 'Enable Local Private Save',
    revokeConsent: 'Withdraw Consent & Purge Data',
    humanVerificationBanner:
      'Human verification required: One or more rules for this jurisdiction are missing, stale, changed, or conflicting. Unverified deposit caps, deadlines, eligibility ceilings, and fees are intentionally hidden.',
    loadingMessage: 'Loading tenancy guidance and local draft state…',
    retryButton: 'Retry',
    draftRecovered: 'Saved local draft recovered from this device (consent active).',
    draftCorrupted: 'Saved local draft could not be loaded safely. You can retry or clear it.',
    progressLabel: 'Evidence Checklist Progress',
    requiredLabel: 'Required',
    optionalLabel: 'Optional',
    userEnteredBadge: 'User-Entered (Not Officially Confirmed)',
    officialSourceBadge: 'Verified Official Source',
    generalGuidanceBadge: 'General Guidance (Non-Statutory)',
    amendmentHistoryLabel: 'Source Version & Amendment History',
    auditHistoryLabel: 'Auditable Change History',
    reviewerNotesLabel: 'Reviewer Notes',
  },
  hi: {
    title: 'किरायेदार जमानत विवाद साक्ष्य खाता और किराया प्राधिकरण मार्गदर्शक',
    subtitle:
      'गोपनीय रूप से घर खाली करने के साक्ष्य व्यवस्थित करें, दिनांकित आधिकारिक स्रोतों के साथ केंद्र, राज्य और स्थानीय नियम देखें, किराया प्राधिकरण व विधिक सहायता (DLSA) मार्ग पहचानें और नोटिस व अपील ट्रैक करें।',
    plainToggle: 'सरल भाषा मोड',
    lowBandwidthToggle: 'कम-बैंडविड्थ मोड',
    printButton: 'केस सारांश प्रिंट करें',
    exportMdButton: 'सारांश डाउनलोड (.md)',
    exportJsonButton: 'लेजर डेटा डाउनलोड (.json)',
    offlineBadge: 'ऑफ़लाइन मोड (सहेजे गए नियम सक्रिय)',
    onlineBadge: 'ऑनलाइन',
    tabs: {
      journey: '1. वर्गीकरण और चरण',
      routes_rules: '2. नियम और प्राधिकरण मार्ग',
      evidence_checklist: '3. दस्तावेज़ सूची व साक्ष्य खाता',
      chronology: '4. घटनाक्रम और अपील',
      summary: '5. प्रिंट करने योग्य सारांश',
      glossary_review: '6. शब्दावली और समीक्षा कतार',
    },
    consentPrompt:
      'निजी साक्ष्य खाता, घटनाक्रम, आवेदन संदर्भ और नोट्स केवल इस डिवाइस पर सहेजें (सहमति आवश्यक; OTP, पासवर्ड, आधार/पैन या बैंक विवरण कभी नहीं)।',
    grantConsent: 'लोकल निजी सेव सक्षम करें',
    revokeConsent: 'सहमति वापस लें और डेटा मिटाएं',
    humanVerificationBanner:
      'मानव सत्यापन आवश्यक: इस चयन के कुछ नियम अधूरे, पुराने, बदले हुए या परस्पर विरोधी हैं। असत्यापित जमानत सीमा, समय-सीमा और शुल्क छिपाए गए हैं।',
    loadingMessage: 'किराया मार्गदर्शन और स्थानीय ड्राफ्ट लोड हो रहा है…',
    retryButton: 'पुनः प्रयास करें',
    draftRecovered: 'इस डिवाइस से सहेजा गया स्थानीय ड्राफ्ट पुनर्प्राप्त हुआ (सहमति सक्रिय)।',
    draftCorrupted: 'सहेजा गया ड्राफ्ट सुरक्षित रूप से लोड नहीं हो सका। पुनः प्रयास करें या साफ़ करें।',
    progressLabel: 'दस्तावेज़ सूची प्रगति',
    requiredLabel: 'आवश्यक',
    optionalLabel: 'वैकल्पिक',
    userEnteredBadge: 'उपयोगकर्ता द्वारा दर्ज (आधिकारिक पुष्टि नहीं)',
    officialSourceBadge: 'सत्यापित आधिकारिक स्रोत',
    generalGuidanceBadge: 'सामान्य मार्गदर्शन (गैर-वैधानिक)',
    amendmentHistoryLabel: 'स्रोत संस्करण और संशोधन इतिहास',
    auditHistoryLabel: 'ऑडिट करने योग्य परिवर्तन इतिहास',
    reviewerNotesLabel: 'समीक्षक नोट्स',
  },
  bn: {
    title: 'ভাড়াটিয়া জামানত বিরোধ প্রমাণ খাতা ও রেন্ট-অথরিটি রুট ফাইন্ডার',
    subtitle:
      'ব্যক্তিগতভাবে জামানত ফেরতের প্রমাণ গুছিয়ে রাখুন, তারিখযুক্ত সরকারি উৎসসহ কেন্দ্র, রাজ্য ও স্থানীয় নিয়ম দেখুন, রেন্ট অথরিটি ও আইনি সহায়তা (DLSA) রুট খুঁজুন এবং নোটিশ ও আপিল ট্র্যাক করুন।',
    plainToggle: 'সহজ ভাষা মোড',
    lowBandwidthToggle: 'লো-ব্যান্ডউইথ মোড',
    printButton: 'কেস সারাংশ প্রিন্ট করুন',
    exportMdButton: 'সারাংশ ডাউনলোড (.md)',
    exportJsonButton: 'ডেটা ডাউনলোড (.json)',
    offlineBadge: 'অফলাইন মোড (সংরক্ষিত নিয়ম সক্রিয়)',
    onlineBadge: 'অনলাইন',
    tabs: {
      journey: '1. শ্রেণিবিন্যাস ও ধাপ',
      routes_rules: '2. নিয়ম ও কর্তৃপক্ষ রুট',
      evidence_checklist: '3. নথি তালিকা ও প্রমাণ খাতা',
      chronology: '4. সময়ক্রম ও আপিল',
      summary: '5. প্রিন্টযোগ্য সারাংশ',
      glossary_review: '6. শব্দকোষ ও মানব পর্যালোচনা',
    },
    consentPrompt:
      'ব্যক্তিগত প্রমাণ খাতা, ঘটনাপঞ্জি, আবেদন রেফারেন্স ও নোট শুধুমাত্র এই ডিভাইসে সংরক্ষণ করুন (সম্মতি প্রয়োজন; OTP, পাসওয়ার্ড বা আধার/প্যান নয়)।',
    grantConsent: 'লোকাল প্রাইভেট সেভ চালু করুন',
    revokeConsent: 'সম্মতি প্রত্যাহার ও ডেটা মুছুন',
    humanVerificationBanner:
      'মানব যাচাইকরণ প্রয়োজন: এই নির্বাচনের কিছু নিয়ম অনুপস্থিত, পুরানো, পরিবর্তিত বা পরস্পরবিরোধী। অযাচাইকৃত জামানতের সীমা, সময়সীমা ও ফি গোপন রাখা হয়েছে।',
    loadingMessage: 'ভাড়া নির্দেশিকা ও লোকাল খসড়া লোড হচ্ছে…',
    retryButton: 'আবার চেষ্টা করুন',
    draftRecovered: 'এই ডিভাইস থেকে সংরক্ষিত লোকাল খসড়া পুনরুদ্ধার হয়েছে (সম্মতি সক্রিয়)।',
    draftCorrupted: 'সংরক্ষিত খসড়া নিরাপদে লোড করা যায়নি। পুনরায় চেষ্টা করুন।',
    progressLabel: 'নথি তালিকার অগ্রগতি',
    requiredLabel: 'প্রয়োজনীয়',
    optionalLabel: 'ঐচ্ছিক',
    userEnteredBadge: 'ব্যবহারকারী-নথিভুক্ত (সরকারিভাবে নিশ্চিত নয়)',
    officialSourceBadge: 'যাচাইকৃত সরকারি উৎস',
    generalGuidanceBadge: 'সাধারণ নির্দেশিকা (অ-বিধিবদ্ধ)',
    amendmentHistoryLabel: 'উৎস সংস্করণ ও সংশোধনী ইতিহাস',
    auditHistoryLabel: 'অডিটযোগ্য পরিবর্তনের ইতিহাস',
    reviewerNotesLabel: 'পর্যালোচক নোট',
  },
  ta: {
    title: 'வாடகைதாரர் முன்பண தகராறு ஆதாரப் பதிவேடு & வாடகை ஆணைய வழித்தடம்',
    subtitle:
      'வீடு காலி செய்த ஆதாரங்களை தனிப்பட்ட முறையில் பதிவு செய்யுங்கள்; தேதியிட்ட அதிகாரப்பூர்வ ஆதாரங்களுடன் மத்திய, மாநில மற்றும் உள்ளூர் விதிகளைப் பாருங்கள்; வாடகை ஆணையம் மற்றும் இலவச சட்ட உதவி (DLSA) வழிகளைக் கண்டறியுங்கள்.',
    plainToggle: 'எளிய மொழி முறை',
    lowBandwidthToggle: 'குறைந்த அலைவரிசை முறை',
    printButton: 'வழக்கு சுருக்கத்தை அச்சிடு',
    exportMdButton: 'சுருக்கம் பதிவிறக்கு (.md)',
    exportJsonButton: 'தரவு பதிவிறக்கு (.json)',
    offlineBadge: 'ஆஃப்லைன் முறை (சேமிக்கப்பட்ட விதிகள் செயலில்)',
    onlineBadge: 'ஆன்லைன்',
    tabs: {
      journey: '1. வகைப்படுத்தல் & படிநிலைகள்',
      routes_rules: '2. விதிகள் & ஆணைய வழிகள்',
      evidence_checklist: '3. ஆவணப் பட்டியல் & ஆதாரப் பதிவேடு',
      chronology: '4. காலவரிசை & மேல்முறையீடு',
      summary: '5. அச்சிடக்கூடிய சுருக்கம்',
      glossary_review: '6. சொற்களஞ்சியம் & மனித மதிப்பாய்வு',
    },
    consentPrompt:
      'தனிப்பட்ட ஆதாரப் பதிவேடு, நிகழ்வு காலவரிசை மற்றும் குறிப்புகளை இந்த சாதனத்தில் மட்டும் சேமிக்கவும் (ஒப்புதல் தேவை; OTP, கடவுச்சொல், ஆதார்/பான் சேமிக்கப்படாது).',
    grantConsent: 'உள்ளூர் தனிப்பட்ட சேமிப்பை இயக்கு',
    revokeConsent: 'ஒப்புதலை திரும்பப் பெற்று தரவை அழி',
    humanVerificationBanner:
      'மனித சரிபார்ப்பு தேவை: தேர்ந்தெடுக்கப்பட்ட சில விதிகள் விடுபட்டுள்ளன, காலாவதியானவை, மாற்றப்பட்டவை அல்லது முரண்படுகின்றன. சரிபார்க்கப்படாத காலக்கெடு, முன்பண வரம்பு மற்றும் கட்டணங்கள் மறைக்கப்பட்டுள்ளன.',
    loadingMessage: 'வாடகை வழிகாட்டுதல் மற்றும் உள்ளூர் வரைவு ஏற்றப்படுகிறது…',
    retryButton: 'மீண்டும் முயற்சி செய்',
    draftRecovered: 'இந்த சாதனத்தில் சேமிக்கப்பட்ட உள்ளூர் வரைவு மீட்கப்பட்டது (ஒப்புதல் செயலில்).',
    draftCorrupted: 'சேமிக்கப்பட்ட வரைவை பாதுகாப்பாக ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    progressLabel: 'ஆவணப் பட்டியல் முன்னேற்றம்',
    requiredLabel: 'கட்டாயம்',
    optionalLabel: 'விருப்பத்தேர்வு',
    userEnteredBadge: 'பயனர் உள்ளீடு (அதிகாரப்பூர்வ உறுதிப்படுத்தல் அல்ல)',
    officialSourceBadge: 'சரிபார்க்கப்பட்ட அதிகாரப்பூர்வ ஆதாரம்',
    generalGuidanceBadge: 'பொது வழிகாட்டுதல் (சட்டப்பூர்வமற்றது)',
    amendmentHistoryLabel: 'ஆதார பதிப்பு & திருத்த வரலாறு',
    auditHistoryLabel: 'தணிக்கை செய்யக்கூடிய மாற்ற வரலாறு',
    reviewerNotesLabel: 'மதிப்பாய்வாளர் குறிப்புகள்',
  },
});

export const USER_JOURNEY_STEPS = Object.freeze([
  {
    stepNumber: 1,
    id: 'classify-forum',
    targetTab: 'journey',
    title: 'Identify Your Dispute Type & Jurisdiction Scope',
    plainSummary:
      'Select your State/UT, District (optional), and whether your issue involves deposit withholding, repair deductions, utility bills, rent-receipt refusal, or essential service shut-off.',
  },
  {
    stepNumber: 2,
    id: 'inspect-three-tiers',
    targetTab: 'routes_rules',
    title: 'Review Central, State & Local Rules Separately',
    plainSummary:
      'Distinguish non-binding central model guidance (such as the Model Tenancy Act, 2021) from your State Tenancy/Rent Act and district local procedures, checking every effective and last-verified date.',
  },
  {
    stepNumber: 3,
    id: 'build-evidence-ledger',
    targetTab: 'evidence_checklist',
    title: 'Assemble Your Private Evidence Ledger & Checklist',
    plainSummary:
      'Log dated move-in/move-out inventory photos, final utility meter readings, key handover acknowledgements, and non-PII payment metadata locally without uploading document scans or sensitive IDs.',
  },
  {
    stepNumber: 4,
    id: 'send-written-demand',
    targetTab: 'chronology',
    title: 'Issue Written Refund Demand & Track Responses',
    plainSummary:
      'Record the date you sent a calm, itemized written refund demand (referencing joint meter readings and key return) and log the landlord response in your chronology.',
  },
  {
    stepNumber: 5,
    id: 'find-authority-or-legal-aid',
    targetTab: 'routes_rules',
    title: 'Verify Official Rent Authority & Legal Aid Routes',
    plainSummary:
      'Check the competent Rent Authority, Rent Controller, Civil/Small Causes route, or District Legal Services Authority (DLSA) / Lok Adalat conciliation desk for your state.',
  },
  {
    stepNumber: 6,
    id: 'track-filings-appeals',
    targetTab: 'chronology',
    title: 'Log Application References, Hearings & Appeal Deadlines',
    plainSummary:
      'Manually track official complaint numbers, notices, hearing dates, and appeal limitation windows without storing OTPs, portal passwords, or bank account numbers.',
  },
  {
    stepNumber: 7,
    id: 'print-and-verify',
    targetTab: 'summary',
    title: 'Print Case Summary & Flag Stale or Conflicting Rules',
    plainSummary:
      'Print or export a neutral chronology packet for DLSA/mediation or filing, and submit any broken link, stale date, or conflicting circular to the human review queue.',
  },
]);

export const DISPUTE_TRIAGE_QUESTIONS = Object.freeze([
  {
    id: 'hasEssentialServiceShutoff',
    question:
      'Has essential water, electricity, or physical access been restricted or locked out during the deposit disagreement?',
    yesHint:
      'Prioritizes essential-supply restoration safeguards before the Rent Authority / Rent Controller and local emergency legal aid.',
  },
  {
    id: 'hasWrittenRegisteredAgreement',
    question:
      'Do you have a written tenancy or Leave & Licence agreement (or Rent Authority registration receipt)?',
    yesHint:
      'Strengthens eligibility for statutory Rent Authority / Leave & Licence Competent Authority summary routes where applicable.',
  },
  {
    id: 'isPreLitigationMediationPreferred',
    question:
      'Would you like to check free Legal Services Authority (DLSA) / Lok Adalat pre-litigation mediation first?',
    yesHint:
      'Highlights NALSA/SLSA/DLSA pre-litigation conciliation and Section 12 legal-aid routes alongside statutory forums.',
  },
  {
    id: 'isOutsideRentActThreshold',
    question:
      'Does the property fall outside legacy Rent Control exemptions (for example, newer lease or monthly rent above a legacy statutory cap)?',
    yesHint:
      'Indicates Transfer of Property Act / contractual Civil Court recovery or modern State Tenancy Act routing depending on state law.',
  },
]);

export const TENANT_DEPOSIT_GLOSSARY = Object.freeze([
  {
    term: 'Security Deposit',
    plainMeaning:
      'Refundable money paid by a tenant at move-in to cover unpaid rent, utility arrears, or proven physical damage beyond ordinary living use.',
    caution:
      'Statutory caps and refund days depend strictly on whether your State has enacted a Tenancy Act; never assume the 2-month Model Act cap applies nationwide.',
  },
  {
    term: 'Normal Wear and Tear vs. Tenant Damage',
    plainMeaning:
      'Normal wear and tear is expected aging from ordinary living (faded paint, minor wall scuffs, worn hinges). Damage means breakage or alterations beyond normal use.',
    caution:
      'Deductions for routine repainting or wear and tear generally require clear contractual terms or proof of abnormal damage; move-in/move-out photos are decisive.',
  },
  {
    term: 'Rent Authority / Rent Controller',
    plainMeaning:
      'A statutory administrative or quasi-judicial officer (typically Deputy Collector/ADM/RDO rank) designated under State Tenancy or Rent Control laws to register agreements, accept deposited rent, and decide specified tenancy disputes.',
    caution:
      'Powers vary widely by State; some states use a Rent Authority under a modern Tenancy Act while others retain a legacy Rent Controller or Civil Court.',
  },
  {
    term: 'Rent Court & Rent Tribunal',
    plainMeaning:
      'The specialized adjudication and appellate forums established under modern State Tenancy Acts to hear orders or appeals from the Rent Authority.',
    caution:
      'Appeals often carry strict limitation windows (commonly 30 days) and some states require pre-depositing part of an adjudicated amount.',
  },
  {
    term: 'Leave and Licence vs. Lease',
    plainMeaning:
      'A Leave and Licence (widely used in Maharashtra) grants permission to occupy without creating tenancy interest, whereas a lease transfers an interest in property.',
    caution:
      'In Maharashtra, registered Leave and Licence agreements go to the Competent Authority for possession, while monetary deposit disputes may involve Civil/Small Causes remedies.',
  },
  {
    term: 'Deposit of Rent with Authority (Section 14 / Section 27 Safeguard)',
    plainMeaning:
      'A statutory mechanism allowing a tenant to deposit monthly rent with the Rent Authority or Rent Controller when a landlord refuses to accept rent or issue receipts.',
    caution:
      'Follow the exact written notice and time sequence required by your State Act before depositing rent.',
  },
  {
    term: 'Model Tenancy Act, 2021 (MoHUA)',
    plainMeaning:
      'A central model law circulated by the Ministry of Housing and Urban Affairs recommending written agreements, Rent Authorities, and a 2-month residential deposit cap.',
    caution:
      'Housing/tenancy is a State subject; the Model Tenancy Act is advisory unless and until your State legislature adopts or enacts a corresponding State Act.',
  },
  {
    term: 'NALSA / SLSA / DLSA & Lok Adalat',
    plainMeaning:
      'National, State, and District Legal Services Authorities providing free legal aid to eligible persons under Section 12 of the Legal Services Authorities Act, 1987, plus pre-litigation Lok Adalat settlement.',
    caution:
      'General income ceilings (Section 12(h)) are notified per State; women, children, SC/ST, and persons with disabilities qualify without an income cap under Section 12.',
  },
  {
    term: 'Handover & Meter Baseline',
    plainMeaning:
      'A dated record of physical condition, keys returned, and final electricity/water/gas meter readings taken when handing over vacant possession.',
    caution:
      'Keep private evidence descriptions free of Aadhaar, PAN, phone numbers, or bank account numbers.',
  },
  {
    term: 'Pre-Deposit Requirement in Appeals',
    plainMeaning:
      'A statutory rule in certain State Tenancy Acts requiring an appellant to deposit a percentage (e.g., 50% under UP Act 2021 Sec 35) of an ordered sum before an appeal is heard.',
    caution:
      'Always verify the current appellate pre-deposit rule from the State Act text before filing an appeal.',
  },
]);

export const PATHWAY_EVIDENCE_CHECKLISTS = Object.freeze({
  DEPOSIT_WITHHELD_AFTER_VACATING: [
    {
      id: 'chk-agreement',
      title: 'Signed / Registered Tenancy or Leave & Licence Agreement (deposit clause & notice term)',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'central-mta-2021-framework',
      plainNote: 'Confirms deposit amount, notice period, and agreed refund timeline.',
    },
    {
      id: 'chk-deposit-proof',
      title: 'Payment date & transaction reference metadata for original security deposit',
      scopeTier: RULE_SCOPE_TIER.CENTRAL,
      required: true,
      sourceRuleId: 'central-tpa-1882-unregulated-tenancy',
      plainNote: 'Record date, mode (NEFT/UPI/cheque), and amount only — never enter bank account or IFSC.',
    },
    {
      id: 'chk-moveout-photos',
      title: 'Dated move-in vs. move-out room, wall, and fixture condition photographs/video log',
      scopeTier: RULE_SCOPE_TIER.LOCAL,
      required: true,
      sourceRuleId: 'central-mta-2021-framework',
      plainNote: 'Establishes premises were returned in comparable condition subject to normal wear and tear.',
    },
    {
      id: 'chk-key-handover',
      title: 'Written key handover & vacant possession acknowledgement (message/signed slip)',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'state-tn-tnrrrlt-2017',
      plainNote: 'Proves the exact date vacant possession was returned to trigger refund timelines.',
    },
    {
      id: 'chk-written-demand',
      title: 'Dated written refund demand notice specifying itemised deposit & utility status',
      scopeTier: RULE_SCOPE_TIER.CENTRAL,
      required: true,
      sourceRuleId: 'central-nalsa-sec12-legalaid',
      plainNote: 'Essential precursor for Rent Authority filing or DLSA pre-litigation conciliation.',
    },
  ],
  DAMAGE_DEDUCTION_DISPUTE: [
    {
      id: 'chk-dmg-baseline',
      title: 'Move-in vs. move-out inventory checklist & dated wall/appliance condition photos',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'state-up-tenancy-act-2021',
      plainNote: 'Separates pre-existing defects and normal wear and tear from tenant-caused damage.',
    },
    {
      id: 'chk-dmg-quotes',
      title: 'Itemised repair invoices or contractor estimates requested from landlord',
      scopeTier: RULE_SCOPE_TIER.CENTRAL,
      required: true,
      sourceRuleId: 'central-mta-2021-framework',
      plainNote: 'Deductions should match actual proven cost rather than arbitrary lump-sum figures.',
    },
    {
      id: 'chk-dmg-painting',
      title: 'Agreement clause check on mandatory painting / deep-cleaning charges',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: false,
      sourceRuleId: 'state-up-tenancy-act-2021',
      plainNote: 'Verify whether painting deductions were explicitly agreed or constitute normal wear.',
    },
    {
      id: 'chk-dmg-demand',
      title: 'Written objection to unsubstantiated deductions + partial refund acknowledgement',
      scopeTier: RULE_SCOPE_TIER.CENTRAL,
      required: true,
      sourceRuleId: 'central-nalsa-sec12-legalaid',
      plainNote: 'Record if partial refund is accepted strictly without prejudice to the disputed balance.',
    },
  ],
  UNPAID_UTILITY_ADJUSTMENT: [
    {
      id: 'chk-util-meters',
      title: 'Dated electricity, water, and piped-gas meter reading snapshots at move-in & move-out',
      scopeTier: RULE_SCOPE_TIER.LOCAL,
      required: true,
      sourceRuleId: 'central-mta-2021-framework',
      plainNote: 'Prevents inflated pro-rata electricity or water bill deductions after handover.',
    },
    {
      id: 'chk-util-receipts',
      title: 'Paid utility & society maintenance receipts up to handover date',
      scopeTier: RULE_SCOPE_TIER.LOCAL,
      required: true,
      sourceRuleId: 'state-tn-tnrrrlt-2017',
      plainNote: 'Attach paid cycle receipts showing zero outstanding arrears on vacate date.',
    },
    {
      id: 'chk-util-notice',
      title: 'Utility consumer account / disconnection clearance confirmation',
      scopeTier: RULE_SCOPE_TIER.LOCAL,
      required: false,
      sourceRuleId: 'central-tpa-1882-unregulated-tenancy',
      plainNote: 'Use the Rental Move-In/Out Civic Checklist to log municipal utility clearance.',
    },
  ],
  RENT_RECEIPT_OR_DEPOSIT_REFUSAL: [
    {
      id: 'chk-rcpt-bank',
      title: 'Non-cash rent payment trail (transfer dates and reference IDs, without account numbers)',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'state-dl-drc-1958',
      plainNote: 'Proves timely rent tender if landlord alleges non-payment or refuses receipts.',
    },
    {
      id: 'chk-rcpt-tender',
      title: 'Written request / money-order / postal tender proof before Rent Authority deposit',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'state-ka-rent-act-1999',
      plainNote: 'Required under statutory rent-deposit sections (e.g. UP Sec 14, Delhi Sec 27, KA Sec 17).',
    },
  ],
  ESSENTIAL_SERVICE_LOCKOUT: [
    {
      id: 'chk-es-log',
      title: 'Timestamped log of water/electricity shut-off or lock-out date & witness summary',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'state-up-tenancy-act-2021',
      plainNote: 'Documents urgent deprivation of essential supplies without entering private phone numbers.',
    },
    {
      id: 'chk-es-notice',
      title: 'Immediate written request to landlord / RWA + General Diary (GD) reference if locked out',
      scopeTier: RULE_SCOPE_TIER.LOCAL,
      required: true,
      sourceRuleId: 'central-nalsa-sec12-legalaid',
      plainNote: 'Helps seek urgent restoration orders and free legal aid duty counsel if needed.',
    },
  ],
  PRE_LITIGATION_LEGAL_AID: [
    {
      id: 'chk-la-chronology',
      title: '1-page chronological summary of lease dates, deposit amount, handover, and demand',
      scopeTier: RULE_SCOPE_TIER.CENTRAL,
      required: true,
      sourceRuleId: 'central-nalsa-sec12-legalaid',
      plainNote: 'Helps DLSA Front Office / Lok Adalat panel understand the dispute immediately.',
    },
    {
      id: 'chk-la-eligibility',
      title: 'Verification of Section 12 eligibility category or State SLSA income-ceiling notification',
      scopeTier: RULE_SCOPE_TIER.STATE,
      required: true,
      sourceRuleId: 'central-nalsa-sec12-legalaid',
      plainNote: 'Confirm exact state income ceiling from SLSA/DLSA before applying.',
    },
  ],
});

export const RULE_FIXTURES = Object.freeze([
  // ---------------- CENTRAL RULES ----------------
  {
    id: 'central-mta-2021-framework',
    scopeTier: RULE_SCOPE_TIER.CENTRAL,
    jurisdictionLayer: JURISDICTION_LAYER.NATIONAL,
    guidanceType: SOURCE_GUIDANCE_TYPE.GENERAL_GUIDANCE,
    version: '2021.1',
    amendmentHistory: [
      {
        version: '2015.0',
        date: '2015-05-01',
        summary: 'Draft Model Tenancy framework circulated for stakeholder consultation (superseded).',
        sourceCitation: 'MoHUA Draft MTA 2015',
      },
      {
        version: '2021.1',
        date: '2021-06-02',
        summary: 'Union Cabinet approved Model Tenancy Act, 2021 as an advisory model law for States/UTs.',
        sourceCitation: 'MoHUA Model Tenancy Act, 2021 (Approved 02-06-2021)',
      },
    ],
    category: 'DEPOSIT_CAP_REFUND',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'Model Tenancy Act, 2021 (MoHUA) — Central Model Framework (Advisory Unless State-Enacted)',
    ruleSummary:
      'Approved by the Union Cabinet on 02 June 2021 as a central model framework: Section 11 recommends capping residential security deposits at 2 months’ rent (6 months for non-residential) and refunding on handover of vacant possession after lawful deductions. Because housing/tenancy is a State subject, this framework is legally enforceable only in States/UTs that adopt or enact corresponding legislation.',
    plainSummary:
      'Central guideline (advisory unless adopted by your State): recommends a 2-month cap on house security deposits and refund upon handing over possession, deducting only unpaid rent, bills, or proven non-wear damage.',
    authority: {
      name: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
      code: 'CENTRAL-MOHUA-MTA2021',
      level: 'central',
      department: 'Ministry of Housing and Urban Affairs',
      officeRole: 'Central Policy Framework (Enforced by State Rent Authorities where adopted)',
      statutoryMandate: 'Model Tenancy Act, 2021 (Sections 4, 11, 30–35)',
      portalName: 'MoHUA Official Portal',
      portalUrl: 'https://mohua.gov.in/',
      legalAidHelpline: '15100 (NALSA)',
    },
    geography: {
      jurisdictionLevel: 'national',
      jurisdictionCode: 'IN',
      state: null,
      district: null,
      localBody: null,
    },
    effectivePeriod: {
      effectiveDate: '2021-06-02',
      lastVerifiedAt: '2026-12-05',
      expiresAt: '2027-12-05',
      supersededBy: null,
      supersedes: 'central-mta-2015-draft-superseded',
    },
    officialSource: {
      title: 'Model Tenancy Act, 2021 — Ministry of Housing and Urban Affairs',
      citation: 'MoHUA Model Tenancy Act, 2021 (Approved 02-06-2021, Sec 11 & Ch VI)',
      publisher: 'Ministry of Housing and Urban Affairs, Government of India',
      url: 'https://mohua.gov.in/',
      publicationDate: '2021-06-02',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-05',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'Model guideline only: max 2 months rent (residential) / 6 months (non-residential) where enacted by State law.',
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'No central filing fee — verify State Rent Authority fee schedule if enacted in your State.',
    eligibilityCriteria: 'Applies only in States/UTs that have formally adopted/enacted a compatible Tenancy Act.',
    appealForum: 'State Rent Court / Rent Tribunal (where enacted)',
    noticesSequence: [
      'Written tenancy agreement submitted to State Rent Authority (where enacted)',
      'Joint move-in/move-out baseline & key handover record',
      'Written itemised refund demand before Rent Authority petition',
    ],
    legalAidRoute: null,
    conflictsWith: [],
  },
  {
    id: 'central-mta-2015-draft-superseded',
    scopeTier: RULE_SCOPE_TIER.CENTRAL,
    jurisdictionLayer: JURISDICTION_LAYER.NATIONAL,
    guidanceType: SOURCE_GUIDANCE_TYPE.GENERAL_GUIDANCE,
    version: '2015.0',
    amendmentHistory: [
      {
        version: '2015.0',
        date: '2015-05-01',
        summary: 'Initial draft policy note published for consultation.',
        sourceCitation: 'MoHUA Draft MTA 2015',
      },
      {
        version: 'superseded',
        date: '2021-06-02',
        summary: 'Superseded by the approved Model Tenancy Act, 2021.',
        sourceCitation: 'central-mta-2021-framework',
      },
    ],
    category: 'DEPOSIT_CAP_REFUND',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'Draft Model Tenancy Act, 2015 Policy Note (Superseded)',
    ruleSummary:
      'Earlier 2015/2019 draft model tenancy circulation (which contained different deposit cap drafts) was superseded when the Union Cabinet approved the Model Tenancy Act, 2021.',
    plainSummary:
      'Old 2015 draft tenancy policy — replaced by the Model Tenancy Act, 2021.',
    authority: {
      name: 'Ministry of Housing and Urban Affairs (MoHUA)',
      code: 'CENTRAL-MTA-2015-LEGACY',
      level: 'central',
      department: 'MoHUA',
      officeRole: 'Superseded Policy Draft',
      statutoryMandate: 'Draft Model Tenancy Act, 2015',
      portalName: 'MoHUA',
      portalUrl: 'https://mohua.gov.in/',
    },
    geography: {
      jurisdictionLevel: 'national',
      jurisdictionCode: 'IN',
      state: null,
      district: null,
      localBody: null,
    },
    effectivePeriod: {
      effectiveDate: '2015-05-01',
      lastVerifiedAt: '2026-11-20',
      expiresAt: '2021-06-01',
      supersededBy: 'central-mta-2021-framework',
      supersedes: null,
    },
    officialSource: {
      title: 'MoHUA Policy Archive — Draft Model Tenancy Framework',
      citation: 'MoHUA Draft MTA 2015 (Superseded June 2021)',
      publisher: 'Ministry of Housing and Urban Affairs',
      url: 'https://mohua.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-11-20',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CHANGED_SUPERSEDED,
    depositCapInfo: null,
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: null,
    eligibilityCriteria: null,
    appealForum: null,
    noticesSequence: [],
    legalAidRoute: null,
    conflictsWith: [],
  },
  {
    id: 'central-nalsa-sec12-legalaid',
    scopeTier: RULE_SCOPE_TIER.CENTRAL,
    jurisdictionLayer: JURISDICTION_LAYER.AGENCY,
    guidanceType: SOURCE_GUIDANCE_TYPE.VERIFIED_OFFICIAL_SOURCE,
    version: '1995.1',
    amendmentHistory: [
      {
        version: '1995.1',
        date: '1995-11-09',
        summary: 'Legal Services Authorities Act, 1987 brought into force establishing NALSA/SLSA/DLSA legal aid.',
        sourceCitation: 'Act 39 of 1987',
      },
    ],
    category: 'LEGAL_AID_ELIGIBILITY',
    pathway: 'ALL',
    disputeClassification: 'CIVIL_OR_PRE_LITIGATION_MEDIATION',
    title: 'Legal Services Authorities Act, 1987 — Section 12 Free Legal Aid & Lok Adalat Conciliation',
    ruleSummary:
      'Under Section 12 of the Legal Services Authorities Act, 1987, eligible persons (including women, children, SC/ST members, persons with disabilities, industrial workmen, and citizens below the State-notified annual income ceiling u/s 12(h)) may seek free legal advice, representation, and pre-litigation Lok Adalat mediation for civil or tenancy deposit disputes via NALSA/SLSA/DLSA.',
    plainSummary:
      'Free legal advice and pre-litigation Lok Adalat settlement help through your District Legal Services Authority (DLSA) if you meet Section 12 criteria; helpline 15100.',
    authority: {
      name: 'National Legal Services Authority (NALSA)',
      code: 'CENTRAL-NALSA-SEC12',
      level: 'central',
      department: 'Department of Justice, Ministry of Law & Justice',
      officeRole: 'DLSA Front Office / SLSA / NALSA Legal Aid & Lok Adalat Desk',
      statutoryMandate: 'Legal Services Authorities Act, 1987 (Sections 12, 19, 22B)',
      portalName: 'NALSA Legal Services Portal',
      portalUrl: 'https://nalsa.gov.in/',
      legalAidHelpline: '15100 (24x7 NALSA Toll-Free Helpline)',
    },
    geography: {
      jurisdictionLevel: 'national',
      jurisdictionCode: 'IN',
      state: null,
      district: null,
      localBody: null,
    },
    effectivePeriod: {
      effectiveDate: '1995-11-09',
      lastVerifiedAt: '2026-12-06',
      expiresAt: '2027-12-06',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'NALSA — Free Legal Aid & Section 12 Criteria',
      citation: 'Legal Services Authorities Act, 1987 (Act 39 of 1987, Sections 12 & 19)',
      publisher: 'National Legal Services Authority (NALSA)',
      url: 'https://nalsa.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-06',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'Not a deposit cap — statutory free legal aid and pre-litigation conciliation.',
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Zero court/counsel fee for eligible Section 12 applicants; verify State SLSA income ceiling u/s 12(h).',
    eligibilityCriteria:
      'No income limit for women, children, SC/ST, persons with disability, industrial workmen, or disaster/trafficking victims u/s 12(a)–(g); general low-income ceiling u/s 12(h) is State-notified (verify State SLSA circular).',
    appealForum: 'SLSA / NALSA Grievance Desk (Note: Lok Adalat awards passed by mutual consent are final)',
    noticesSequence: [
      'Prepare 1-page dispute chronology and deposit/handover evidence list',
      'Approach DLSA Front Office or call NALSA helpline 15100',
      'File Pre-Litigation Conciliation / Lok Adalat or Legal Aid Counsel application',
    ],
    legalAidRoute: {
      authorityName: 'District Legal Services Authority (DLSA) / NALSA',
      helpline: '15100',
      portalUrl: 'https://nalsa.gov.in/',
      mediationChannel: 'Pre-Litigation Lok Adalat / ADR Centre',
    },
    conflictsWith: [],
  },
  {
    id: 'central-tpa-1882-unregulated-tenancy',
    scopeTier: RULE_SCOPE_TIER.CENTRAL,
    category: 'AUTHORITY_ROUTING',
    pathway: 'ALL',
    disputeClassification: 'CIVIL_OR_PRE_LITIGATION_MEDIATION',
    title: 'Transfer of Property Act, 1882 (Sections 105–111) — Contract & Civil Recovery Fallback',
    ruleSummary:
      'Where a premises or lease falls outside State Rent Control Act thresholds and no active State Tenancy Act Rent Authority applies, rights on notice, lease termination, and security deposit recovery rest on the written contract and the Transfer of Property Act, 1882 enforceable in a competent Civil Court.',
    plainSummary:
      'When your rental agreement is outside State Rent Control limits and there is no active State Rent Authority, deposit recovery follows your written contract and Civil Court / DLSA mediation.',
    authority: {
      name: 'Competent Civil Court (Subordinate / Small Causes / District Judiciary)',
      code: 'CENTRAL-TPA-1882',
      level: 'central',
      department: 'India Code / Legislative Department, Ministry of Law & Justice',
      officeRole: 'Civil Court Registry / Mediation Centre',
      statutoryMandate: 'Transfer of Property Act, 1882 (Sections 105–111) & Indian Contract Act, 1872',
      portalName: 'India Code Official Repository',
      portalUrl: 'https://www.indiacode.nic.in/',
    },
    geography: {
      jurisdictionLevel: 'national',
      jurisdictionCode: 'IN',
      state: null,
      district: null,
      localBody: null,
    },
    effectivePeriod: {
      effectiveDate: '1882-07-01',
      lastVerifiedAt: '2026-12-02',
      expiresAt: '2027-12-02',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Transfer of Property Act, 1882 — India Code',
      citation: 'Act 4 of 1882 (Sections 105–111)',
      publisher: 'Legislative Department, Government of India',
      url: 'https://www.indiacode.nic.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-02',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'No statutory central deposit cap under TPA 1882; governed by contract terms unless overridden by State law.',
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'State-specific ad-valorem civil court fee applies unless eligible for DLSA free legal aid.',
    eligibilityCriteria: 'Applies to leases outside State Rent Control Act exemptions where no State Rent Authority covers the dispute.',
    appealForum: 'Appellate Civil / District Court under Code of Civil Procedure',
    noticesSequence: [
      'Written demand notice citing deposit payment & vacant handover date',
      'Pre-litigation mediation (DLSA / Court ADR) where available',
      'Civil recovery plaint if unresolved',
    ],
    legalAidRoute: null,
    conflictsWith: [],
  },

  // ---------------- STATE RULES: TAMIL NADU ----------------
  {
    id: 'state-tn-tnrrrlt-2017',
    scopeTier: RULE_SCOPE_TIER.STATE,
    jurisdictionLayer: JURISDICTION_LAYER.STATE,
    guidanceType: SOURCE_GUIDANCE_TYPE.VERIFIED_OFFICIAL_SOURCE,
    version: '2019.1',
    amendmentHistory: [
      {
        version: '2019.1',
        date: '2019-02-22',
        summary: 'TNRRRLT Act, 2017 brought into force establishing Rent Authority registration and Section 11 deposit terms.',
        sourceCitation: 'Tamil Nadu Act 42 of 2017',
      },
    ],
    category: 'DEPOSIT_CAP_REFUND',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'Tamil Nadu Regulation of Rights and Responsibilities of Landlords and Tenants Act, 2017 (TNRRRLT)',
    ruleSummary:
      'Under Section 11 of the TNRRRLT Act, 2017 (enforced 22 Feb 2019), security deposit shall not exceed three times the monthly rent unless agreed otherwise, and must be refunded within 1 month after vacation after lawful deductions. Agreements must be registered on tenancy.tn.gov.in; Rent Authority orders are appealable to the Rent Court / Rent Tribunal.',
    plainSummary:
      'In Tamil Nadu, TNRRRLT Act Section 11 caps security deposit at 3 months rent (unless agreed otherwise) with a 1-month refund window after vacating; register and track disputes via the Tamil Nadu Tenancy Portal.',
    authority: {
      name: 'Tamil Nadu Rent Authority / Rent Court / Rent Tribunal',
      code: 'TN-TNRRRLT-2017',
      level: 'state',
      department: 'Housing and Urban Development Department, Tamil Nadu',
      officeRole: 'District Rent Authority (RDO / Deputy Collector) -> Rent Court -> Rent Tribunal',
      statutoryMandate: 'Tamil Nadu Act 42 of 2017 (Sections 4, 11, 30–38)',
      portalName: 'Tamil Nadu Tenancy Portal (tenancy.tn.gov.in)',
      portalUrl: 'https://www.tenancy.tn.gov.in/',
      legalAidHelpline: '15100 (TNSLSA / NALSA)',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-TN',
      state: 'Tamil Nadu',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '2019-02-22',
      lastVerifiedAt: '2026-12-08',
      expiresAt: '2027-12-08',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Tamil Nadu Tenancy Portal & TNRRRLT Act, 2017',
      citation: 'Tamil Nadu Act 42 of 2017 (Sections 4, 11, 34, 37)',
      publisher: 'Government of Tamil Nadu, Housing & Urban Development Dept.',
      url: 'https://www.tenancy.tn.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-08',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'Maximum 3 months rent unless expressly agreed otherwise (Section 11, TNRRRLT Act, 2017).',
    refundTimelineDays: 30,
    appealWindowDays: 30,
    feeInfo: 'Verify statutory Rent Authority / Rent Court application fee on tenancy.tn.gov.in.',
    eligibilityCriteria: 'Applies to residential and commercial tenancies across Tamil Nadu notified urban areas.',
    appealForum: 'Rent Tribunal (District Judge level) within 30 days of Rent Court order (verify section threshold)',
    noticesSequence: [
      'Confirm tenancy registration / T.R. Number on tenancy.tn.gov.in',
      'Send dated written refund demand citing Section 11 (1-month refund window)',
      'File dispute before Rent Authority / Rent Court if refund is withheld',
      'Track Rent Tribunal appeal window (30 days from final order)',
    ],
    legalAidRoute: {
      authorityName: 'Tamil Nadu State Legal Services Authority (TNSLSA) / District DLSA',
      helpline: '15100',
      portalUrl: 'https://nalsa.gov.in/',
      mediationChannel: 'DLSA Front Office / Lok Adalat',
    },
    conflictsWith: [],
  },
  {
    id: 'local-tn-chennai-ra-dlsa',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'AUTHORITY_ROUTING',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'Chennai District — Rent Authority Registration & DLSA Legal Aid Desk',
    ruleSummary:
      'Chennai Rent Authority petitions use the registered T.R. (Tenancy Registration) number issued on tenancy.tn.gov.in; Chennai DLSA operates at the High Court / City Civil Court Complex for Section 12 legal aid and Lok Adalat pre-litigation mediation.',
    plainSummary:
      'In Chennai, keep your T.R. registration number ready for Rent Authority filings and use the City Civil Court DLSA desk for free legal aid or mediation.',
    authority: {
      name: 'Rent Authority Chennai & Chennai District Legal Services Authority',
      code: 'TN-CHN-RA-DLSA',
      level: 'local',
      department: 'Chennai District Collectorate / TNSLSA',
      officeRole: 'Rent Authority (Chennai) & DLSA Front Office (City Civil Court Complex)',
      statutoryMandate: 'TNRRRLT Rules 2019 & Legal Services Authorities Act 1987',
      portalName: 'Tamil Nadu Tenancy Portal',
      portalUrl: 'https://www.tenancy.tn.gov.in/',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-TN-CHN',
      state: 'Tamil Nadu',
      district: 'Chennai',
      localBody: 'Greater Chennai Corporation',
    },
    effectivePeriod: {
      effectiveDate: '2019-02-22',
      lastVerifiedAt: '2026-12-08',
      expiresAt: '2027-12-08',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Tamil Nadu Tenancy Portal — Chennai Rent Authority Guidelines',
      citation: 'TNRRRLT Rules, 2019 (Chennai Jurisdiction)',
      publisher: 'Government of Tamil Nadu',
      url: 'https://www.tenancy.tn.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-08',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: null,
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Verify Chennai Rent Authority counter fee on tenancy.tn.gov.in.',
    eligibilityCriteria: null,
    appealForum: 'Chennai Rent Court / Rent Tribunal',
    noticesSequence: ['Confirm T.R. Number', 'Submit Rent Authority petition or DLSA mediation intake'],
    legalAidRoute: {
      authorityName: 'Chennai District Legal Services Authority (DLSA)',
      helpline: '15100',
      portalUrl: 'https://nalsa.gov.in/',
      mediationChannel: 'City Civil Court Complex Lok Adalat',
    },
    conflictsWith: [],
  },

  // ---------------- STATE RULES: UTTAR PRADESH (Current + Superseded pair) ----------------
  {
    id: 'state-up-tenancy-act-2021',
    scopeTier: RULE_SCOPE_TIER.STATE,
    jurisdictionLayer: JURISDICTION_LAYER.STATE,
    guidanceType: SOURCE_GUIDANCE_TYPE.VERIFIED_OFFICIAL_SOURCE,
    version: '2021.1',
    amendmentHistory: [
      {
        version: '1972.0',
        date: '1972-07-15',
        summary: 'Legacy UP Act 13 of 1972 governed urban rent control (repealed for new tenancies).',
        sourceCitation: 'UP Act 13 of 1972',
      },
      {
        version: '2021.1',
        date: '2021-08-24',
        summary: 'UP Act 16 of 2021 enacted with Rent Authority, 2-month residential cap, and Rent Tribunal appeal route.',
        sourceCitation: 'U.P. Act No. 16 of 2021',
      },
    ],
    category: 'DEPOSIT_CAP_REFUND',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'Uttar Pradesh Regulation of Urban Premises Tenancy Act, 2021 (UP Act 16 of 2021)',
    ruleSummary:
      'Under Section 11 of UP Act 16 of 2021, residential security deposits are capped at 2 months’ rent (6 months for non-residential) and must be refunded on the day vacant possession is handed over after permissible deductions. Under Section 14, tenants may deposit rent with the Rent Authority if refused. Rent Authority aims to decide within 60 days (Sec 33(2)); appeals lie to the Rent Tribunal within 30 days (Sec 35) subject to 50% pre-deposit of adjudicated arrears.',
    plainSummary:
      'In urban Uttar Pradesh, residential security deposits are capped at 2 months rent with same-day refund on handover; disputes go to the District Rent Authority (60-day target) and appeals to the Rent Tribunal within 30 days.',
    authority: {
      name: 'District Rent Authority (ADM / Deputy Collector) & Rent Tribunal, Uttar Pradesh',
      code: 'UP-RUPTA-2021',
      level: 'state',
      department: 'Housing and Urban Planning Department, Uttar Pradesh',
      officeRole: 'Rent Authority (Deputy Collector/ADM) -> Rent Tribunal (ADJ) u/s 35',
      statutoryMandate: 'UP Regulation of Urban Premises Tenancy Act, 2021 (Sections 11, 14, 33, 35)',
      portalName: 'Government of Uttar Pradesh Official Portal',
      portalUrl: 'https://up.gov.in/',
      legalAidHelpline: '15100 (UPSLSA / NALSA)',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-UP',
      state: 'Uttar Pradesh',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '2021-08-24',
      lastVerifiedAt: '2026-12-07',
      expiresAt: '2027-12-07',
      supersededBy: null,
      supersedes: 'state-up-1972-act-superseded',
    },
    officialSource: {
      title: 'UP Regulation of Urban Premises Tenancy Act, 2021 (UP Act 16 of 2021)',
      citation: 'U.P. Act No. 16 of 2021 (Sections 11, 14, 33(2), 35)',
      publisher: 'Government of Uttar Pradesh',
      url: 'https://up.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-07',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'Max 2 months rent (residential) / 6 months rent (non-residential) u/s 11 UP Act 16 of 2021.',
    refundTimelineDays: 1,
    appealWindowDays: 30,
    feeInfo: 'Verify District Collectorate Rent Authority filing fee; Rent Tribunal appeal requires 50% pre-deposit of payable adjudicated amount u/s 35(1).',
    eligibilityCriteria: 'Applies to urban premises tenancies executed or brought under UP Act 16 of 2021.',
    appealForum: 'Rent Tribunal (Additional District Judge) within 30 days u/s 35 UP Act 16 of 2021',
    noticesSequence: [
      'Handover vacant possession & record meter readings',
      'Written demand citing Section 11 refund on possession return',
      'File before District Rent Authority (60-day directory disposal target u/s 33(2))',
      'Appeal to Rent Tribunal within 30 days u/s 35 (mindful of 50% pre-deposit proviso)',
    ],
    legalAidRoute: {
      authorityName: 'UP State Legal Services Authority (UPSLSA) / District DLSA',
      helpline: '15100',
      portalUrl: 'https://nalsa.gov.in/',
      mediationChannel: 'District Court ADR / DLSA Lok Adalat',
    },
    conflictsWith: [],
  },
  {
    id: 'state-up-1972-act-superseded',
    scopeTier: RULE_SCOPE_TIER.STATE,
    category: 'AUTHORITY_ROUTING',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'UP Urban Buildings (Regulation of Letting, Rent and Eviction) Act, 1972 (Superseded)',
    ruleSummary:
      'The 1972 UP Rent Act has been repealed/superseded for new urban tenancies by the Uttar Pradesh Regulation of Urban Premises Tenancy Act, 2021 (UP Act 16 of 2021).',
    plainSummary:
      'Old 1972 UP Rent Act — replaced for new urban tenancies by the UP Tenancy Act, 2021.',
    authority: {
      name: 'Government of Uttar Pradesh (Legacy Rent Control)',
      code: 'UP-ACT13-1972-LEGACY',
      level: 'state',
      department: 'Housing & Urban Planning Dept., UP',
      officeRole: 'Legacy Prescribed Authority (Superseded)',
      statutoryMandate: 'UP Act 13 of 1972 (Repealed by UP Act 16 of 2021)',
      portalName: 'UP Government Portal',
      portalUrl: 'https://up.gov.in/',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-UP',
      state: 'Uttar Pradesh',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '1972-07-15',
      lastVerifiedAt: '2026-11-25',
      expiresAt: '2021-08-23',
      supersededBy: 'state-up-tenancy-act-2021',
      supersedes: null,
    },
    officialSource: {
      title: 'UP Legislative Repeal & Savings — UP Act 16 of 2021',
      citation: 'UP Act 13 of 1972 (Repealed u/s 46 UP Act 16 of 2021)',
      publisher: 'Government of Uttar Pradesh',
      url: 'https://up.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-11-25',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CHANGED_SUPERSEDED,
    depositCapInfo: null,
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: null,
    eligibilityCriteria: null,
    appealForum: null,
    noticesSequence: [],
    legalAidRoute: null,
    conflictsWith: [],
  },
  {
    id: 'local-up-lucknow-ra-dlsa',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'AUTHORITY_ROUTING',
    pathway: 'ALL',
    disputeClassification: 'STATUTORY_RENT_AUTHORITY',
    title: 'Lucknow District — Collectorate Rent Authority Desk & DLSA Lucknow',
    ruleSummary:
      'In Lucknow district, tenancy agreement filings and Section 11/14 Rent Authority petitions are routed through the ADM / Collectorate Rent Authority bench; pre-litigation legal aid is available via DLSA Lucknow at the District Court Campus.',
    plainSummary:
      'In Lucknow, verify your tenancy filing with the District Collectorate Rent Authority desk or visit DLSA Lucknow for free legal aid.',
    authority: {
      name: 'Rent Authority Lucknow (Collectorate) & DLSA Lucknow',
      code: 'UP-LKO-RA-DLSA',
      level: 'local',
      department: 'Lucknow District Administration',
      officeRole: 'ADM / Rent Authority Bench & DLSA Front Office',
      statutoryMandate: 'UP Act 16 of 2021 & LSA Act 1987',
      portalName: 'Lucknow District Portal',
      portalUrl: 'https://lucknow.nic.in/',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-UP-LKO',
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      localBody: 'Lucknow Municipal Corporation',
    },
    effectivePeriod: {
      effectiveDate: '2021-08-24',
      lastVerifiedAt: '2026-12-07',
      expiresAt: '2027-12-07',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Lucknow District Administration — Collectorate Services',
      citation: 'Lucknow District Rent Authority Routing Notice',
      publisher: 'District Administration, Lucknow',
      url: 'https://lucknow.nic.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-07',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: null,
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Verify stamp/filing schedule at Lucknow Collectorate Rent Authority counter.',
    eligibilityCriteria: null,
    appealForum: 'Rent Tribunal (ADJ), Lucknow',
    noticesSequence: ['Confirm ADM Rent Authority filing counter hours', 'Carry agreement & handover receipt copies'],
    legalAidRoute: {
      authorityName: 'District Legal Services Authority (DLSA), Lucknow',
      helpline: '15100',
      portalUrl: 'https://nalsa.gov.in/',
      mediationChannel: 'Lucknow District Court ADR Centre',
    },
    conflictsWith: [],
  },

  // ---------------- STATE RULES: MAHARASHTRA (Includes Conflict + Expiring Soon fixtures) ----------------
  {
    id: 'state-mh-rent-control-1999',
    scopeTier: RULE_SCOPE_TIER.STATE,
    jurisdictionLayer: JURISDICTION_LAYER.STATE,
    guidanceType: SOURCE_GUIDANCE_TYPE.VERIFIED_OFFICIAL_SOURCE,
    version: '2000.1',
    amendmentHistory: [
      {
        version: '2000.1',
        date: '2000-03-31',
        summary: 'Maharashtra Rent Control Act, 1999 enforced requiring written registration under Section 55.',
        sourceCitation: 'Maharashtra Act 18 of 2000',
      },
    ],
    category: 'AUTHORITY_ROUTING',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'Maharashtra Rent Control Act, 1999 — Compulsory Registration (Sec 55) & Leave-and-Licence Scope',
    ruleSummary:
      'Under Section 55 of the Maharashtra Rent Control Act, 1999, tenancy and Leave & Licence agreements must be in writing and registered (commonly via IGR Maharashtra e-Registration). The Competent Authority (Sec 24/40–43) handles summary possession matters; purely contractual security deposit recovery after vacating typically proceeds via Civil / Small Causes Court or DLSA pre-litigation mediation.',
    plainSummary:
      'In Maharashtra, Leave & Licence agreements must be registered via IGR Maharashtra; while Competent Authority handles possession recovery, post-move-out deposit recovery usually goes through written demand, DLSA Lok Adalat, or Small Causes / Civil Court.',
    authority: {
      name: 'IGR Maharashtra (Registration) / Competent Authority / Small Causes & Civil Courts',
      code: 'MH-MRC-1999',
      level: 'state',
      department: 'Housing Department & Registration/Stamps (IGR), Maharashtra',
      officeRole: 'Competent Authority (Possession u/s 24) / Small Causes or Civil Court (Deposit Recovery)',
      statutoryMandate: 'Maharashtra Rent Control Act, 1999 (Sections 24, 40–44, 55)',
      portalName: 'IGR Maharashtra (igrmaharashtra.gov.in)',
      portalUrl: 'https://www.igrmaharashtra.gov.in/',
      legalAidHelpline: '15100 (Maharashtra SLSA)',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-MH',
      state: 'Maharashtra',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '2000-03-31',
      lastVerifiedAt: '2026-12-04',
      expiresAt: '2027-12-04',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'IGR Maharashtra — Leave & Licence e-Registration & Maharashtra Rent Control Act, 1999',
      citation: 'Maharashtra Act 18 of 2000 (Sections 24, 40–44, 55)',
      publisher: 'Department of Registration and Stamps, Government of Maharashtra',
      url: 'https://www.igrmaharashtra.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-04',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'No flat statutory deposit month-cap under MRC Act 1999 Leave & Licence — governed by registered agreement terms.',
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Verify IGR registration copy fees on igrmaharashtra.gov.in; Civil/Small Causes court fees depend on claim amount.',
    eligibilityCriteria: 'Applies across Maharashtra; Competent Authority covers registered Leave & Licence possession; monetary recovery goes to Small Causes / Civil Court or DLSA mediation.',
    appealForum: 'Divisional Commissioner (Revision u/s 44 for Competent Authority orders) / Appellate Civil/Small Causes Bench (for money suits)',
    noticesSequence: [
      'Retrieve registered Leave & Licence Index-II / e-Registration copy from IGR Maharashtra',
      'Issue written deposit refund demand with move-out photos & utility receipts',
      'Explore Maharashtra SLSA / DLSA Pre-Litigation Lok Adalat mediation',
      'File civil recovery suit in Small Causes / Civil Court if unresolved',
    ],
    legalAidRoute: {
      authorityName: 'Maharashtra State Legal Services Authority (MSLSA)',
      helpline: '15100',
      portalUrl: 'https://legalservices.maharashtra.gov.in/',
      mediationChannel: 'DLSA Pre-Litigation Lok Adalat / Small Causes ADR',
    },
    conflictsWith: [],
  },
  {
    id: 'local-mh-mumbai-expiring',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'LEGAL_AID_ELIGIBILITY',
    pathway: 'ALL',
    disputeClassification: 'CIVIL_OR_PRE_LITIGATION_MEDIATION',
    title: 'Mumbai City — DLSA Pre-Litigation Lok Adalat & Small Causes ADR Schedule (Expiring Soon)',
    ruleSummary:
      'Mumbai DLSA pre-litigation housing & deposit conciliation schedule at Old City Civil & Sessions Court Complex, Fort; verification is approaching the 90-day re-check window.',
    plainSummary:
      'Mumbai DLSA pre-litigation conciliation desk info — verification expires soon, confirm current Lok Adalat sitting dates before visiting.',
    authority: {
      name: 'District Legal Services Authority, Mumbai City',
      code: 'MH-MUM-DLSA',
      level: 'local',
      department: 'Maharashtra State Legal Services Authority',
      officeRole: 'DLSA Front Office, Old City Civil & Sessions Court, Fort',
      statutoryMandate: 'Legal Services Authorities Act, 1987',
      portalName: 'Maharashtra SLSA Portal',
      portalUrl: 'https://legalservices.maharashtra.gov.in/',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-MH-MUM',
      state: 'Maharashtra',
      district: 'Mumbai City',
      localBody: 'Brihanmumbai Municipal Corporation',
    },
    effectivePeriod: {
      effectiveDate: '2026-01-01',
      lastVerifiedAt: '2026-10-01',
      expiresAt: '2027-01-15',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Maharashtra SLSA — Mumbai DLSA Conciliation Desk',
      citation: 'MSLSA Mumbai DLSA Schedule (Verified Oct 2026)',
      publisher: 'Maharashtra State Legal Services Authority',
      url: 'https://legalservices.maharashtra.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-10-01',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: null,
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Zero fee for pre-litigation DLSA mediation intake.',
    eligibilityCriteria: 'Available for pre-litigation civil/deposit conciliation via Mumbai DLSA.',
    appealForum: 'Consent settlement in Lok Adalat (non-appealable)',
    noticesSequence: ['Confirm Mumbai DLSA sitting calendar', 'Bring Index-II and deposit trail'],
    legalAidRoute: {
      authorityName: 'DLSA Mumbai City',
      helpline: '15100',
      portalUrl: 'https://legalservices.maharashtra.gov.in/',
      mediationChannel: 'Fort Court Complex Pre-Litigation Desk',
    },
    conflictsWith: [],
  },
  {
    id: 'local-mh-pune-conflict-a',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'PROCEDURE_NOTICE',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'Pune District — Pre-Filing Mediation Notice Period (Circular A: 15 Days & Rs. 100 Fee)',
    ruleSummary:
      'Local Pune mediation facilitation note A citing a 15-day pre-filing demand waiting window and a Rs. 100 facilitation fee; conflicts with Circular B.',
    plainSummary:
      'Conflicting Pune local note A mentions a 15-day wait window and Rs. 100 facilitation fee — flagged for human verification.',
    authority: {
      name: 'Pune Local Tenancy Facilitation Desk (Source A)',
      code: 'MH-PUN-CONFLICT-A',
      level: 'local',
      department: 'Pune District Administration',
      officeRole: 'District ADR / Facilitation Counter',
      statutoryMandate: 'Local Circular A (Disputed)',
      portalName: 'Pune District Portal',
      portalUrl: 'https://pune.gov.in/',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-MH-PUN',
      state: 'Maharashtra',
      district: 'Pune',
      localBody: 'Pune Municipal Corporation',
    },
    effectivePeriod: {
      effectiveDate: '2025-04-01',
      lastVerifiedAt: '2026-12-01',
      expiresAt: '2027-12-01',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Pune District ADR Facilitation Circular A',
      citation: 'Pune ADR Memo A (Conflicting)',
      publisher: 'Pune District Administration',
      url: 'https://pune.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-01',
    },
    verificationStatus: VERIFICATION_STATUS.CONFLICTING,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: null,
    refundTimelineDays: 15,
    appealWindowDays: 30,
    feeInfo: 'Rs. 100 conflicting facilitation fee (hidden pending review)',
    eligibilityCriteria: null,
    appealForum: 'Pune DLSA / Civil Court',
    noticesSequence: ['Conflicting local waiting period requires verification'],
    legalAidRoute: null,
    conflictsWith: ['local-mh-pune-conflict-b'],
  },
  {
    id: 'local-mh-pune-conflict-b',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'PROCEDURE_NOTICE',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'Pune District — DLSA / Civil Conciliation Notice Period (Circular B: 30 Days & Zero Fee)',
    ruleSummary:
      'Alternative Pune conciliation circular B citing a 30-day advance notice window and zero facilitation fee; conflicts with Circular A.',
    plainSummary:
      'Conflicting Pune local note B mentions a 30-day notice period and zero fee — flagged for human verification.',
    authority: {
      name: 'Pune District Legal Services Authority (Source B)',
      code: 'MH-PUN-CONFLICT-B',
      level: 'local',
      department: 'Maharashtra SLSA / Pune DLSA',
      officeRole: 'Pune DLSA Front Office',
      statutoryMandate: 'Local Circular B (Disputed)',
      portalName: 'Maharashtra SLSA Portal',
      portalUrl: 'https://legalservices.maharashtra.gov.in/',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-MH-PUN',
      state: 'Maharashtra',
      district: 'Pune',
      localBody: 'Pune Municipal Corporation',
    },
    effectivePeriod: {
      effectiveDate: '2025-06-15',
      lastVerifiedAt: '2026-12-01',
      expiresAt: '2027-12-01',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Pune DLSA Pre-Litigation Conciliation Circular B',
      citation: 'Pune DLSA Memo B (Conflicting)',
      publisher: 'Maharashtra State Legal Services Authority',
      url: 'https://legalservices.maharashtra.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-01',
    },
    verificationStatus: VERIFICATION_STATUS.CONFLICTING,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: null,
    refundTimelineDays: 30,
    appealWindowDays: 30,
    feeInfo: 'Zero fee conflicting circular (hidden pending review)',
    eligibilityCriteria: null,
    appealForum: 'Pune DLSA / Small Causes Court',
    noticesSequence: ['Conflicting local waiting period requires verification'],
    legalAidRoute: null,
    conflictsWith: ['local-mh-pune-conflict-a'],
  },

  // ---------------- STATE RULES: DELHI ----------------
  {
    id: 'state-dl-drc-1958',
    scopeTier: RULE_SCOPE_TIER.STATE,
    category: 'RENT_DEPOSIT_SAFEGUARD',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'Delhi Rent Control Act, 1958 (Sec 5, Sec 27) & Rent Threshold / Civil Court Boundary',
    ruleSummary:
      'Under Section 3(c) of the Delhi Rent Control Act, 1958, premises with monthly rent above Rs. 3,500 are outside the Act and governed by the Transfer of Property Act / Civil Courts. For tenancies within DRC Act scope, Section 27 permits depositing rent with the Rent Controller when a landlord refuses rent or receipts, and Section 5 bars unlawful premiums.',
    plainSummary:
      'In Delhi, tenancies above Rs. 3,500 monthly rent generally fall outside the Delhi Rent Control Act (using contract/Civil Court or DSLSA mediation), while covered tenancies can use the Rent Controller u/s 27 for rent deposits.',
    authority: {
      name: 'Rent Controller (District Courts) / Civil Courts & Delhi State Legal Services Authority (DSLSA)',
      code: 'DL-DRC-1958',
      level: 'state',
      department: 'Delhi District Judiciary / DSLSA',
      officeRole: 'Additional Rent Controller (DRC covered) / Civil Judge & DSLSA (above threshold)',
      statutoryMandate: 'Delhi Rent Control Act, 1958 (Sections 3(c), 5, 27, 45)',
      portalName: 'DSLSA & India Code Portal',
      portalUrl: 'https://dslsa.org/',
      legalAidHelpline: '1516 (DSLSA) / 15100 (NALSA)',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-DL',
      state: 'Delhi',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '1959-02-09',
      lastVerifiedAt: '2026-12-05',
      expiresAt: '2027-12-05',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Delhi Rent Control Act, 1958 & DSLSA Official Legal Services Portal',
      citation: 'Act 59 of 1958 (Sections 3(c), 5, 27, 45) & DSLSA',
      publisher: 'Legislative Department / Delhi State Legal Services Authority',
      url: 'https://dslsa.org/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-05',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'No modern percentage cap for agreements above Rs. 3,500/month (governed by written agreement); Sec 5 prohibits unlawful pagri/premium under DRC scope.',
    refundTimelineDays: null,
    appealWindowDays: 30,
    feeInfo: 'Verify Delhi District Court / Rent Controller court-fee slab; DSLSA legal aid is free for eligible applicants.',
    eligibilityCriteria: 'DRC Act applies to notified Delhi urban areas with monthly rent up to Rs. 3,500; higher rents use Civil Court / DSLSA ADR.',
    appealForum: 'Rent Control Tribunal (u/s 38 DRC Act, within 30 days) or Appellate Civil Court for non-DRC suits',
    noticesSequence: [
      'Check whether monthly rent is <= Rs. 3,500 (DRC Act) or > Rs. 3,500 (Civil / Contract)',
      'Serve written deposit demand notice with handover & meter log',
      'Approach DSLSA Front Office (helpline 1516) for pre-litigation mediation',
      'File before Rent Controller (DRC) or Civil Court',
    ],
    legalAidRoute: {
      authorityName: 'Delhi State Legal Services Authority (DSLSA)',
      helpline: '1516 / 15100',
      portalUrl: 'https://dslsa.org/',
      mediationChannel: 'DSLSA Pre-Litigation Conciliation & Lok Adalat',
    },
    conflictsWith: [],
  },
  {
    id: 'local-dl-newdelhi-dlsa',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'LEGAL_AID_ELIGIBILITY',
    pathway: 'ALL',
    disputeClassification: 'CIVIL_OR_PRE_LITIGATION_MEDIATION',
    title: 'New Delhi District — Patiala House NDDLSA Front Office & Lok Adalat Route',
    ruleSummary:
      'New Delhi District Legal Services Authority (NDDLSA) operates at Patiala House Courts Complex with helpline 1516 for legal aid screening and pre-litigation Lok Adalat conciliation.',
    plainSummary:
      'For New Delhi district, visit Patiala House Courts NDDLSA Front Office or call 1516 for pre-litigation mediation and free legal aid screening.',
    authority: {
      name: 'New Delhi District Legal Services Authority (NDDLSA)',
      code: 'DL-ND-DLSA',
      level: 'local',
      department: 'Delhi State Legal Services Authority',
      officeRole: 'NDDLSA Front Office, Patiala House Courts Complex',
      statutoryMandate: 'Legal Services Authorities Act, 1987',
      portalName: 'DSLSA Portal',
      portalUrl: 'https://dslsa.org/',
      legalAidHelpline: '1516',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-DL-ND',
      state: 'Delhi',
      district: 'New Delhi',
      localBody: 'New Delhi Municipal Council',
    },
    effectivePeriod: {
      effectiveDate: '2026-01-01',
      lastVerifiedAt: '2026-12-05',
      expiresAt: '2027-12-05',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'DSLSA — New Delhi District Legal Services Authority Contact & Services',
      citation: 'DSLSA District Directory (Patiala House)',
      publisher: 'Delhi State Legal Services Authority',
      url: 'https://dslsa.org/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-05',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: null,
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Zero fee for DSLSA legal-aid intake and pre-litigation Lok Adalat.',
    eligibilityCriteria: 'Available to New Delhi district residents / cause-of-action disputes subject to Sec 12 criteria for free counsel.',
    appealForum: 'Consent Lok Adalat settlement',
    noticesSequence: ['Call 1516 or visit Patiala House NDDLSA Front Office', 'Bring written demand and handover evidence summary'],
    legalAidRoute: {
      authorityName: 'New Delhi District Legal Services Authority (NDDLSA)',
      helpline: '1516',
      portalUrl: 'https://dslsa.org/',
      mediationChannel: 'Patiala House Courts ADR / Lok Adalat',
    },
    conflictsWith: [],
  },

  // ---------------- STATE RULES: KARNATAKA (Current State + Stale Local Link) ----------------
  {
    id: 'state-ka-rent-act-1999',
    scopeTier: RULE_SCOPE_TIER.STATE,
    category: 'RENT_DEPOSIT_SAFEGUARD',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'Karnataka Rent Act, 1999 (Sec 17 Rent Deposit) & Contract / KSLSA Route',
    ruleSummary:
      'Under Section 17 of the Karnataka Rent Act, 1999, tenants covered by the Act may deposit rent with the Rent Controller if a landlord refuses rent or receipts. Tenancies above Karnataka Rent Act thresholds rely on written rental agreements, Civil/Small Causes Courts, or KSLSA pre-litigation Lok Adalat conciliation.',
    plainSummary:
      'In Karnataka, statutory Rent Act coverage has threshold exemptions, so most modern residential deposit recovery disputes proceed via written demand, KSLSA/DLSA Lok Adalat mediation, or Civil/Small Causes Court.',
    authority: {
      name: 'Rent Controller / Civil & Small Causes Court / Karnataka SLSA (KSLSA)',
      code: 'KA-KRA-1999',
      level: 'state',
      department: 'Law & Parliamentary Affairs / Karnataka State Legal Services Authority',
      officeRole: 'Rent Controller (u/s 17 KRA) / City Civil or Small Causes Court / KSLSA DLSA',
      statutoryMandate: 'Karnataka Rent Act, 1999 (Sections 2, 11, 17, 45) & LSA Act 1987',
      portalName: 'Karnataka State Legal Services Authority (kslsa.kar.nic.in)',
      portalUrl: 'https://kslsa.kar.nic.in/',
      legalAidHelpline: '15100 (KSLSA / NALSA)',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-KA',
      state: 'Karnataka',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '2001-12-31',
      lastVerifiedAt: '2026-12-03',
      expiresAt: '2027-12-03',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'KSLSA Portal & Karnataka Rent Act, 1999 (Section 17 & Pre-Litigation Mediation)',
      citation: 'Karnataka Act 34 of 2001 (Sections 2, 17, 45) & KSLSA',
      publisher: 'Karnataka State Legal Services Authority',
      url: 'https://kslsa.kar.nic.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-03',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'No flat statutory deposit cap in Karnataka Rent Act 1999 — verify agreement terms & Section 11 prohibition on unlawful charges.',
    refundTimelineDays: null,
    appealWindowDays: null,
    feeInfo: 'Verify Small Causes / Civil Court fee schedule; KSLSA pre-litigation mediation is free for eligible applicants.',
    eligibilityCriteria: 'Applies to covered urban tenancies; excluded higher-rent tenancies pursue contractual Civil recovery or KSLSA Lok Adalat.',
    appealForum: 'Appellate Court u/s 46 KRA (for Rent Court orders) or High Court/District Appellate Court (for civil suits)',
    noticesSequence: [
      'Compile move-in/move-out meter & photo baseline',
      'Send dated written refund demand notice',
      'Seek KSLSA / District DLSA pre-litigation Lok Adalat mediation',
      'File Small Causes / Civil recovery claim if mediation fails',
    ],
    legalAidRoute: {
      authorityName: 'Karnataka State Legal Services Authority (KSLSA)',
      helpline: '15100',
      portalUrl: 'https://kslsa.kar.nic.in/',
      mediationChannel: 'KSLSA / District DLSA Pre-Litigation Lok Adalat',
    },
    conflictsWith: [],
  },
  {
    id: 'local-ka-bengaluru-stale-link',
    scopeTier: RULE_SCOPE_TIER.LOCAL,
    category: 'AUTHORITY_ROUTING',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'Bengaluru Urban — Legacy Rent Controller Counter Schedule (Stale Verification & Broken Link)',
    ruleSummary:
      'Legacy Bengaluru Urban Rent Controller & Tahsildar counter notice schedule; last verified over 90 days ago and the deep link returned a 404 during link verification.',
    plainSummary:
      'Warning: This Bengaluru Urban local counter link and schedule are stale and require human re-verification before relying on timings or fees.',
    authority: {
      name: 'Bengaluru Urban Rent Controller Desk (Legacy Circular)',
      code: 'KA-BLR-STALE',
      level: 'local',
      department: 'Bengaluru Urban District Administration',
      officeRole: 'Legacy Rent Controller Counter',
      statutoryMandate: 'Local District Circular (Needs Re-verification)',
      portalName: 'Bengaluru Urban Legacy Link',
      portalUrl: 'https://bengaluruurban.nic.in/legacy-rent-desk-2024',
    },
    geography: {
      jurisdictionLevel: 'district',
      jurisdictionCode: 'IN-KA-BLR',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      localBody: 'BBMP',
    },
    effectivePeriod: {
      effectiveDate: '2024-02-01',
      lastVerifiedAt: '2026-06-15',
      expiresAt: '2026-09-15',
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'Bengaluru Urban Legacy Rent Controller Schedule',
      citation: 'District Rent Memo (Unconfirmed Deep Link)',
      publisher: 'Bengaluru Urban District Administration',
      url: 'https://bengaluruurban.nic.in/legacy-rent-desk-2024',
      linkHealth: LINK_HEALTH_STATUS.STALE_LINK,
      lastCheckedAt: '2026-12-10',
    },
    verificationStatus: VERIFICATION_STATUS.STALE,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'Unverified local deposit ceiling claim — hidden pending verification',
    refundTimelineDays: 14,
    appealWindowDays: 30,
    feeInfo: 'Rs. 150 unverified counter fee (must not be surfaced)',
    eligibilityCriteria: null,
    appealForum: 'Bengaluru City Civil / Small Causes Court',
    noticesSequence: ['Stale local schedule — verify directly at City Civil Court / KSLSA'],
    legalAidRoute: null,
    conflictsWith: [],
  },

  // ---------------- STATE RULES: WEST BENGAL (Incomplete Source Fixture) ----------------
  {
    id: 'state-wb-premises-1997-incomplete',
    scopeTier: RULE_SCOPE_TIER.STATE,
    category: 'RENT_DEPOSIT_SAFEGUARD',
    pathway: 'ALL',
    disputeClassification: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    title: 'West Bengal Premises Tenancy Act, 1997 — Rent Controller Routing (Incomplete Fee/Deadline Metadata)',
    ruleSummary:
      'Under the West Bengal Premises Tenancy Act, 1997 (Sections 16, 21, 38), the State-appointed Rent Controller handles fair rent, Section 21 rent deposits, and Section 16 illegal premium refund applications, while eviction suits lie before Civil Courts. Current district counter fee slabs and statutory waiting days require human verification against a dated WB gazette circular.',
    plainSummary:
      'In West Bengal, Rent Controllers handle Section 21 rent deposits and Section 16 unlawful premium complaints; exact fee amounts and refund timelines are marked incomplete pending dated circular verification.',
    authority: {
      name: 'Rent Controller / Additional Rent Controller & WBSLSA, West Bengal',
      code: 'WB-WBPT-1997',
      level: 'state',
      department: 'Land & Land Reforms / Judicial Department, West Bengal',
      officeRole: 'Rent Controller (Sec 38) / Civil Judge & WBSLSA',
      statutoryMandate: 'West Bengal Premises Tenancy Act, 1997 (Sections 16, 21, 38)',
      portalName: 'India Code — West Bengal Premises Tenancy Act',
      portalUrl: 'https://www.indiacode.nic.in/',
    },
    geography: {
      jurisdictionLevel: 'state',
      jurisdictionCode: 'IN-WB',
      state: 'West Bengal',
      district: null,
      tehsilOrTaluk: null,
    },
    effectivePeriod: {
      effectiveDate: '2001-07-10',
      lastVerifiedAt: '2026-12-01',
      expiresAt: null,
      supersededBy: null,
      supersedes: null,
    },
    officialSource: {
      title: 'West Bengal Premises Tenancy Act, 1997 (Fee Circular Incomplete)',
      citation: 'WB Act XXXVII of 1997 (Fee schedule circular date incomplete)',
      publisher: 'Government of West Bengal',
      url: 'https://www.indiacode.nic.in/',
      linkHealth: LINK_HEALTH_STATUS.ACTIVE,
      lastCheckedAt: '2026-12-01',
    },
    verificationStatus: VERIFICATION_STATUS.INCOMPLETE,
    lifecycleStatus: EFFECTIVE_LIFECYCLE_STATUS.CURRENT,
    depositCapInfo: 'Unverified deposit cap detail — requires dated WB rule confirmation',
    refundTimelineDays: 30,
    appealWindowDays: 30,
    feeInfo: 'Unverified WB Rent Controller fee slab',
    eligibilityCriteria: null,
    appealForum: 'West Bengal Land Reforms and Tenancy Tribunal / Appellate Civil Court',
    noticesSequence: ['Confirm Rent Controller jurisdiction with WBSLSA or District Court'],
    legalAidRoute: null,
    conflictsWith: [],
  },
]);

export const REVIEW_QUEUE_FIXTURES = Object.freeze([
  {
    id: 'rev-3807-1',
    type: REVIEW_QUEUE_TYPE.CONFLICT,
    status: REVIEW_QUEUE_STATUS.PENDING_REVIEW,
    targetRuleId: 'local-mh-pune-conflict-a',
    state: 'Maharashtra',
    district: 'Pune',
    summary:
      'Conflicting 15-day (Rs. 100 fee) vs 30-day (zero fee) pre-litigation notice requirements between Pune local memos A and B.',
    submittedByRole: 'citizen',
    submittedAt: '2026-12-10T10:15:00+05:30',
    reviewerNotes: [
      {
        at: '2026-12-10T12:00:00+05:30',
        actorRole: 'reviewer',
        note: 'Metrics masked pending confirmation of latest Pune DLSA / district circular.',
      },
    ],
    auditHistory: [
      {
        at: '2026-12-10T10:15:00+05:30',
        actorRole: 'citizen',
        action: 'FLAGGED_CONFLICT',
        rationale: 'Two local circulars show different waiting days and facilitation fee expectations.',
      },
    ],
  },
  {
    id: 'rev-3807-2',
    type: REVIEW_QUEUE_TYPE.BROKEN_LINK,
    status: REVIEW_QUEUE_STATUS.PENDING_REVIEW,
    targetRuleId: 'local-ka-bengaluru-stale-link',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    summary:
      'Bengaluru Urban legacy Rent Controller URL returned 404 and last-verified date exceeded 90 days.',
    submittedByRole: 'reviewer',
    submittedAt: '2026-12-11T14:20:00+05:30',
    auditHistory: [
      {
        at: '2026-12-11T14:20:00+05:30',
        actorRole: 'reviewer',
        action: 'FLAGGED_STALE_LINK',
        rationale: 'Automated link check flagged stale verification > 90 days and broken deep link.',
      },
    ],
  },
  {
    id: 'rev-3807-3',
    type: REVIEW_QUEUE_TYPE.MISSING_RULE,
    status: REVIEW_QUEUE_STATUS.PENDING_REVIEW,
    targetRuleId: 'state-wb-premises-1997-incomplete',
    state: 'West Bengal',
    district: '',
    summary:
      'West Bengal Rent Controller filing fee schedule and statutory waiting-day circular lacks a dated official gazette citation.',
    submittedByRole: 'reviewer',
    submittedAt: '2026-12-12T09:00:00+05:30',
    auditHistory: [
      {
        at: '2026-12-12T09:00:00+05:30',
        actorRole: 'reviewer',
        action: 'FLAGGED_INCOMPLETE',
        rationale: 'Fee circular date missing; metrics suppressed pending verified source.',
      },
    ],
  },
]);
