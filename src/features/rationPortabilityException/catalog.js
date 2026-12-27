/**
 * Grounded, versioned catalog for the Migrant Worker Ration Portability
 * Exception Resolution Guide (#6101).
 *
 * Integrity rules:
 * - Issuing authority, jurisdiction, source URL, publication/effective dates,
 *   last-verified timestamp, and verification status are modeled on every record.
 * - `publicationDate` and `effectiveDate` are `null` when exact notification
 *   dates were not verified from a primary gazette PDF (never guessed).
 * - National, state, district, municipal, and agency rules stay strictly separated.
 * - Verified official requirements, general guidance, and maintainer notes are
 *   kept in separate fields.
 * - Zero personal data, zero fabricated local office addresses/contacts, zero
 *   fabricated fees, deadlines, approvals, or live statuses.
 */

export const GUIDE_SCHEMA_VERSION = '1.0.0';
export const GUIDE_CATALOG_VERSION = '2026.12.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-27';

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_LABELS = Object.freeze({
  national: 'National / Central',
  state: 'State / UT',
  district: 'District',
  municipal: 'Municipal / Local Body',
  agency: 'Agency / Service Point (FPS & Technical)',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'stale',
  'superseded',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified official source',
  stale: 'Stale — needs re-verification',
  superseded: 'Superseded by newer version',
  conflicting: 'Conflicting guidance — review needed',
  incomplete: 'Incomplete metadata — verify locally',
  unavailable: 'Unavailable / not yet published here',
});

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Independent civic-information guide · ONORC exceptions',
    title: 'Migrant Worker Ration Portability Exception Resolution Guide',
    plainTitle: 'What to do when ration portability fails away from home',
    subtitle:
      'Understand why inter-state or intra-state ration portability fails, how to escalate from a Fair Price Shop, which official helplines to check, and how to organize non-sensitive evidence without storing identity numbers.',
    plainLanguageOn: 'Plain language: ON',
    plainLanguageOff: 'Plain language: OFF',
    lowBandwidthOn: 'Low bandwidth: ON',
    lowBandwidthOff: 'Low bandwidth: OFF',
    disclaimerTitle: 'Independent guidance — not a government authority',
    disclaimerBody:
      'Civic Help Setu is an independent civic-information platform. It does not access live ration records, submit complaints, issue approvals, decide eligibility, or guarantee outcomes.',
    tabs: {
      failures: 'Failure Guide & Escalation',
      sources: 'Helplines & Sources',
      evidence: 'Evidence & Draft',
      summary: 'Printable Summary',
      review: 'Source Review & Audit',
    },
    englishSourceFallbackNote:
      'Interface labels reflect your selected language. Official source statements remain in English so legal/procedural wording is not replaced by an unreviewed translation.',
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक सूचना मार्गदर्शिका · ONORC अपवाद',
    title: 'प्रवासी श्रमिक राशन पोर्टेबिलिटी अपवाद समाधान मार्गदर्शिका',
    plainTitle: 'घर से बाहर राशन पोर्टेबिलिटी फेल होने पर क्या करें',
    subtitle:
      'पहचान संख्या सहेजे बिना पोर्टेबिलिटी विफलता श्रेणियों, राशन दुकान (FPS) से आगे की शिकायत सीढ़ी, आधिकारिक हेल्पलाइन और साक्ष्य संग्रह को समझें।',
    plainLanguageOn: 'सरल भाषा: चालू',
    plainLanguageOff: 'सरल भाषा: बंद',
    lowBandwidthOn: 'कम डेटा मोड: चालू',
    lowBandwidthOff: 'कम डेटा मोड: बंद',
    disclaimerTitle: 'स्वतंत्र मार्गदर्शिका — सरकारी प्राधिकरण नहीं',
    disclaimerBody:
      'Civic Help Setu एक स्वतंत्र नागरिक-सूचना मंच है। यह लाइव राशन रिकॉर्ड नहीं देखता, आवेदन जमा नहीं करता और पात्रता या परिणाम की गारंटी नहीं देता।',
    tabs: {
      failures: 'विफलता गाइड व शिकायत',
      sources: 'हेल्पलाइन व स्रोत',
      evidence: 'साक्ष्य व ड्राफ्ट',
      summary: 'प्रिंट करने योग्य सारांश',
      review: 'स्रोत समीक्षा व ऑडिट',
    },
    englishSourceFallbackNote:
      'इंटरफ़ेस लेबल चुनी गई भाषा में हैं। मूल आधिकारिक स्रोत विवरण अंग्रेज़ी में ही रखे गए हैं ताकि असमीक्षित अनुवाद आधिकारिक अर्थ न बदले।',
  },
  bn: {
    eyebrow: 'স্বাধীন নাগরিক তথ্য নির্দেশিকা · ONORC ব্যতিক্রম',
    title: 'পরিযায়ী শ্রমিক রেশন পোর্টেবিলিটি ব্যতিক্রম সমাধান নির্দেশিকা',
    plainTitle: 'বাড়ির বাইরে রেশন পোর্টেবিলিটি ব্যর্থ হলে কী করবেন',
    subtitle:
      'পরিচয় নম্বর সংরক্ষণ না করেই পোর্টেবিলিটি ব্যর্থতার ধরন, ন্যায্যমূল্যের দোকান থেকে অভিযোগের ধাপ, সরকারি হেল্পলাইন এবং প্রমাণ সংগ্রহ জানুন।',
    plainLanguageOn: 'সহজ ভাষা: চালু',
    plainLanguageOff: 'সহজ ভাষা: বন্ধ',
    lowBandwidthOn: 'লো-ব্যান্ডউইথ: চালু',
    lowBandwidthOff: 'লো-ব্যান্ডউইথ: বন্ধ',
    disclaimerTitle: 'স্বাধীন নির্দেশিকা — সরকারি কর্তৃপক্ষ নয়',
    disclaimerBody:
      'Civic Help Setu একটি স্বাধীন নাগরিক তথ্য মঞ্চ। এটি লাইভ রেশন রেকর্ড দেখে না, আবেদন জমা দেয় না বা ফলাফলের নিশ্চয়তা দেয় না।',
    tabs: {
      failures: 'ব্যর্থতা নির্দেশিকা ও অভিযোগ',
      sources: 'হেল্পলাইন ও উৎস',
      evidence: 'প্রমাণ ও খসড়া',
      summary: 'মুদ্রণযোগ্য সারাংশ',
      review: 'উৎস পর্যালোচনা ও অডিট',
    },
    englishSourceFallbackNote:
      'ইন্টারফেসের লেবেল নির্বাচিত ভাষায় দেখানো হচ্ছে। মূল সরকারি উৎসের বক্তব্য ইংরেজিতেই রাখা হয়েছে।',
  },
  ta: {
    eyebrow: 'சுயாதீன குடிமக்கள் தகவல் வழிகாட்டி · ONORC விதிவிலக்குகள்',
    title: 'புலம்பெயர் தொழிலாளர் ரேஷன் போர்டபிலிட்டி விதிவிலக்கு தீர்வு வழிகாட்டி',
    plainTitle: 'வெளியூரில் ரேஷன் போர்டபிலிட்டி தோல்வியடைந்தால் என்ன செய்ய வேண்டும்',
    subtitle:
      'அடையாள எண்களைச் சேமிக்காமல் போர்டபிலிட்டி தோல்வி வகைகள், நியாயவிலைக் கடை மேல்முறையீடு, அதிகாரப்பூர்வ உதவி எண்கள் மற்றும் ஆதாரத் தொகுப்பைப் புரிந்துகொள்ளுங்கள்.',
    plainLanguageOn: 'எளிய மொழி: இயக்கம்',
    plainLanguageOff: 'எளிய மொழி: நிறுத்தம்',
    lowBandwidthOn: 'குறைந்த தரவு: இயக்கம்',
    lowBandwidthOff: 'குறைந்த தரவு: நிறுத்தம்',
    disclaimerTitle: 'சுயாதீன வழிகாட்டி — அரசு அதிகாரம் அல்ல',
    disclaimerBody:
      'Civic Help Setu ஒரு சுயாதீன குடிமக்கள் தகவல் தளம். இது நேரடி ரேஷன் பதிவுகளை அணுகாது, விண்ணப்பங்களைச் சமர்ப்பிக்காது அல்லது முடிவுக்கு உத்தரவாதம் அளிக்காது.',
    tabs: {
      failures: 'தோல்வி வழிகாட்டி & மேல்முறையீடு',
      sources: 'உதவி எண்கள் & ஆதாரங்கள்',
      evidence: 'ஆதாரங்கள் & வரைவு',
      summary: 'அச்சிடத்தக்க சுருக்கம்',
      review: 'ஆதார மதிப்பாய்வு & தணிக்கை',
    },
    englishSourceFallbackNote:
      'முகப்புச் சொற்கள் தேர்ந்தெடுக்கப்பட்ட மொழியில் உள்ளன. அதிகாரப்பூர்வ ஆதாரக் குறிப்புகள் ஆங்கிலத்தில் பராமரிக்கப்படுகின்றன.',
  },
});

export const FAILURE_CATEGORIES = Object.freeze([
  {
    id: 'biometric_ekyc_mismatch',
    label: 'Biometric or e-KYC authentication failure',
    plainLabel: 'Fingerprint or face scan did not match',
    typicalStage: 'At the Fair Price Shop ePoS device',
    whatItUsuallyMeans:
      'The fingerprint scanner or authentication gateway could not match the member’s biometric template during the transaction attempt.',
    plainExplanation:
      'Worn fingerprints (common in manual labour), dry fingers, a dirty sensor, or incomplete member seeding can block login even when your ration card is active.',
    immediateSteps: [
      'Ask the operator to retry with another finger or clean the sensor — never let anyone record your OTP or PIN.',
      'Ask whether your State/UT supports an officially notified alternate authentication or exception-register process.',
      'Record the date, approximate time, and exact on-screen wording without writing identity numbers.',
      'Check if the issue repeats at a second participating Fair Price Shop or contact helpline 14445 to confirm seeding requirements.',
    ],
    escalationPath: ['fps_counter', 'onorc_helpline', 'block_supply_officer', 'dgro_section_15', 'state_food_commission'],
    relatedSourceIds: ['RPE-NAT-NFSA-001', 'RPE-NAT-IMPDS-002', 'RPE-NAT-HELP-004', 'RPE-AGY-FPS-012'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_error_wording'],
    optionalEvidenceIds: ['ev_shop_label', 'ev_alternate_offered', 'ev_second_shop_check'],
  },
  {
    id: 'epos_connectivity_outage',
    label: 'ePoS device, server, or network outage',
    plainLabel: 'Machine or internet was down at the shop',
    typicalStage: 'During transaction submission',
    whatItUsuallyMeans:
      'The shop’s electronic Point of Sale (ePoS) machine lost mobile/network connectivity, timed out, or the State/IM-PDS gateway returned a temporary error.',
    plainExplanation:
      'The problem may be the shop’s internet or a temporary server outage rather than your household card.',
    immediateSteps: [
      'Ask the shop operator whether a failed timeout recorded any quota deduction before leaving.',
      'Note the exact time of day and whether other customers faced the same outage.',
      'Check whether distribution resumes later or whether a nearby participating Fair Price Shop is operating.',
      'If repeated outages prevent access throughout the distribution window, escalate to the Block/Taluk/Circle Supply Officer and DGRO.',
    ],
    escalationPath: ['fps_counter', 'onorc_helpline', 'vigilance_committee', 'block_supply_officer', 'dgro_section_15'],
    relatedSourceIds: ['RPE-NAT-IMPDS-002', 'RPE-NAT-ANNA-003', 'RPE-AGY-EPOS-013', 'RPE-MUN-VIG-011'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_error_wording'],
    optionalEvidenceIds: ['ev_shop_label', 'ev_other_customers_note', 'ev_receipt_status'],
  },
  {
    id: 'interstate_mapping_mismatch',
    label: 'Inter-state card / member mapping mismatch',
    plainLabel: 'Destination shop says card is "not found" or "not portable"',
    typicalStage: 'Home-to-destination State lookup',
    whatItUsuallyMeans:
      'The destination ePoS system could not retrieve the active record from the issuing (home) State/UT database under IM-PDS.',
    plainExplanation:
      'A card issued in one State/UT may fail to appear in another State/UT if the member’s status is inactive, seeding is pending, or the State gateway is out of sync.',
    immediateSteps: [
      'Confirm both the issuing (home) State/UT and the destination State/UT separately — portability does not automatically transfer your home card.',
      'Avoid cancelling your home-state card unless your entire household is permanently relocating.',
      'Verify on the official IM-PDS or home-State portal whether portability is marked active, and call helpline 14445.',
      'If the record mismatch originates in the home State, raise a correction request with the issuing State food authority.',
    ],
    escalationPath: ['fps_counter', 'onorc_helpline', 'state_food_portal', 'dgro_section_15', 'cpgrams_central'],
    relatedSourceIds: ['RPE-NAT-IMPDS-002', 'RPE-NAT-HELP-004', 'RPE-ST-MH-007', 'RPE-ST-UP-008', 'RPE-NAT-CPGR-005'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_error_wording'],
    optionalEvidenceIds: ['ev_home_portal_check', 'ev_helpline_log'],
  },
  {
    id: 'fps_refusal_or_stock_denial',
    label: 'Fair Price Shop refusal or claimed stock shortage',
    plainLabel: 'Shop refused service or said no grain is left',
    typicalStage: 'At the Fair Price Shop counter',
    whatItUsuallyMeans:
      'The dealer declined to run a portability transaction, demanded extra fees/conditions not published officially, or stated that stock was exhausted.',
    plainExplanation:
      'Under ONORC, participating Fair Price Shops cannot refuse an eligible portability transaction simply because the card is from another State. Stock outages must be verified against official distribution/stock notices.',
    immediateSteps: [
      'Politely ask for the specific reason and, if available, written entry or acknowledgement reference.',
      'Note the displayed opening hours, public shop code (never private dealer phone numbers), and date of visit.',
      'Check public stock/distribution disclosures on the State Food Department portal or Annavitran.',
      'Escalate refusals promptly to the State toll-free helpline, Vigilance Committee, and District Grievance Redressal Officer (DGRO).',
    ],
    escalationPath: ['fps_counter', 'onorc_helpline', 'vigilance_committee', 'block_supply_officer', 'dgro_section_15', 'state_food_commission'],
    relatedSourceIds: ['RPE-NAT-DFPD-001B', 'RPE-AGY-FPS-012', 'RPE-MUN-VIG-011', 'RPE-DIS-DGRO-010', 'RPE-ST-SFC-006'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_shop_label'],
    optionalEvidenceIds: ['ev_receipt_status', 'ev_other_customers_note', 'ev_helpline_log'],
  },
  {
    id: 'split_or_partial_entitlement',
    label: 'Partial, zero, or split-family entitlement mismatch',
    plainLabel: 'Quantity shown is less than expected or already lifted',
    typicalStage: 'After authentication, before supply',
    whatItUsuallyMeans:
      'The ePoS screen shows reduced balance because another family member already lifted part of the household quota, a state-only add-on does not port across borders, or an underlying card unit error exists.',
    plainExplanation:
      'ONORC ports central NFSA foodgrain entitlement only. Extra state-funded items (like pulses, oil, or sugar) usually stay limited to the home State.',
    immediateSteps: [
      'Confirm whether family members in the home State already lifted part or all of the current month’s quota.',
      'Separate central NFSA entitlement from state-only add-on schemes — state-only items generally do not port.',
      'Record the quoted remaining quantity and transaction month without saving household identity numbers.',
      'If the shortfall appears unauthorized or inaccurate, request transaction history via the official State/IM-PDS portal and escalate to DGRO.',
    ],
    escalationPath: ['fps_counter', 'state_food_portal', 'dgro_section_15', 'state_food_commission'],
    relatedSourceIds: ['RPE-NAT-NFSA-001', 'RPE-NAT-IMPDS-002', 'RPE-ST-TN-009', 'RPE-DIS-DGRO-010'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_error_wording'],
    optionalEvidenceIds: ['ev_receipt_status', 'ev_home_portal_check'],
  },
  {
    id: 'card_inactive_or_duplicate_flag',
    label: 'Inactive, suspended, or duplicate member/card flag',
    plainLabel: 'System says the card or member is inactive or blocked',
    typicalStage: 'Eligibility validation on issuing State system',
    whatItUsuallyMeans:
      'The issuing State/UT database shows the card or member as suspended, deleted, pending e-KYC verification, or flagged for suspected duplication.',
    plainExplanation:
      'A destination Fair Price Shop cannot reactivate a blocked card. Reactivation or correction must happen through the issuing (home) State food office.',
    immediateSteps: [
      'Check status directly on your issuing State/UT official Food & Civil Supplies portal.',
      'Ask the issuing State office what specific verification step is pending — do not pay unauthorized agents.',
      'Keep masked acknowledgement numbers from any restoration/correction request.',
      'If no resolution occurs, escalate to the issuing State’s DGRO and State Food Commission.',
    ],
    escalationPath: ['state_food_portal', 'onorc_helpline', 'dgro_section_15', 'state_food_commission', 'cpgrams_central'],
    relatedSourceIds: ['RPE-NAT-NFSA-001', 'RPE-NAT-GRIEV-003B', 'RPE-DIS-DGRO-010', 'RPE-ST-SFC-006'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_error_wording'],
    optionalEvidenceIds: ['ev_home_portal_check', 'ev_helpline_log'],
  },
  {
    id: 'alternate_exception_denied',
    label: 'Alternate authentication / exception-register denial',
    plainLabel: 'Shop refused an official backup option after scan failed',
    typicalStage: 'Exception handling after failed ePoS login',
    whatItUsuallyMeans:
      'After repeated biometric or connectivity failure, the shop did not follow an officially notified alternate verification or exception-register process applicable in that State/UT.',
    plainExplanation:
      'Exact fallback options (iris scan, OTP to registered mobile on the official machine, nominee, or offline exception register) are set by each State/UT — verify current rules before claiming a specific method applies.',
    immediateSteps: [
      'Ask whether your destination State/UT currently notifies an alternate mode (iris, nominee, or exception register).',
      'Never share an OTP verbally with an unverified person or hand over your phone.',
      'Record what fallback was asked for and whether it was offered or declined.',
      'Escalate denial of notified exception procedures to the District Grievance Redressal Officer (DGRO) under NFSA Section 15.',
    ],
    escalationPath: ['fps_counter', 'onorc_helpline', 'block_supply_officer', 'dgro_section_15', 'state_food_commission'],
    relatedSourceIds: ['RPE-NAT-DFPD-001B', 'RPE-DIS-DGRO-010', 'RPE-ST-SFC-006', 'RPE-AGY-FPS-012'],
    requiredEvidenceIds: ['ev_visit_date', 'ev_jurisdictions', 'ev_failure_category', 'ev_alternate_offered'],
    optionalEvidenceIds: ['ev_shop_label', 'ev_receipt_status', 'ev_helpline_log'],
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    id: 'fps_counter',
    order: 1,
    jurisdiction: 'agency',
    title: 'Fair Price Shop (FPS) Counter',
    role: 'Immediate operational check',
    action: 'Ask for the failure wording, whether quota was deducted, and whether a notified fallback option exists. Do not share OTPs or passwords.',
    contactNote: 'Public shop identifier only — do not store private phone numbers.',
    sourceId: 'RPE-AGY-FPS-012',
  },
  {
    id: 'onorc_helpline',
    order: 2,
    jurisdiction: 'national',
    title: 'ONORC Helpline (14445) & State Toll-Free Directory',
    role: 'Triage & portability routing',
    action: 'Call published ONORC helpline 14445 for portability support, or look up your State/UT toll-free line (including 1967 where active) on the official NFSA directory.',
    contactNote: 'Availability of 1967 varies by telecom operator and State/UT routing.',
    sourceId: 'RPE-NAT-HELP-004',
  },
  {
    id: 'vigilance_committee',
    order: 3,
    jurisdiction: 'municipal',
    title: 'Ward / Village Vigilance Committee',
    role: 'Local community oversight',
    action: 'Share only anonymized patterns (outage dates, repeated stock denial) — never publish household card numbers to local groups.',
    contactNote: 'Local member rosters are not centrally published here; verify with your municipal ward office or gram panchayat.',
    sourceId: 'RPE-MUN-VIG-011',
  },
  {
    id: 'block_supply_officer',
    order: 4,
    jurisdiction: 'district',
    title: 'Block / Taluk / Circle Food & Supply Officer',
    role: 'Local shop inspection & record escalation',
    action: 'Report repeated FPS refusals, device outages, or missing receipts with date, shop code, and factual summary.',
    contactNote: 'Exact office addresses vary by block/circle; confirm via your State Food & Civil Supplies portal.',
    sourceId: 'RPE-DIS-BSO-014',
  },
  {
    id: 'state_food_portal',
    order: 5,
    jurisdiction: 'state',
    title: 'State / UT Food & Civil Supplies Grievance Portal',
    role: 'Home or destination State database & online complaint',
    action: 'File online using the issuing State portal (for card/member record issues) or destination State portal (for FPS/service issues). Save the acknowledgement reference offline.',
    contactNote: 'Use the NFSA online grievance directory if your State/UT portal is not listed below.',
    sourceId: 'RPE-NAT-GRIEV-003B',
  },
  {
    id: 'dgro_section_15',
    order: 6,
    jurisdiction: 'district',
    title: 'District Grievance Redressal Officer (DGRO — NFSA Section 15)',
    role: 'Statutory district redressal',
    action: 'Submit a formal complaint if denial, entitlement mismatch, or portability failure remains unresolved. Cite prior visit dates and acknowledgement references.',
    contactNote: 'Per-district DGRO contacts are NOT hardcoded here to avoid stale addresses; confirm via your State Food Department portal.',
    sourceId: 'RPE-DIS-DGRO-010',
  },
  {
    id: 'state_food_commission',
    order: 7,
    jurisdiction: 'state',
    title: 'State Food Commission (NFSA Section 16 Appeal)',
    role: 'Statutory appeal authority',
    action: 'If dissatisfied with the DGRO order or inaction, review the appeal process published by your State/UT Food Commission.',
    contactNote: 'Procedures and appeal formats vary by State/UT; do not assume fixed timelines not cited in official state rules.',
    sourceId: 'RPE-ST-SFC-006',
  },
  {
    id: 'cpgrams_central',
    order: 8,
    jurisdiction: 'national',
    title: 'CPGRAMS (Inter-State / Systemic Escalation)',
    role: 'Central public grievance routing',
    action: 'For systemic inter-state portability issues involving DFPD or unresolved referrals after State channels, register a grievance directly on pgportal.gov.in.',
    contactNote: 'CPGRAMS forwards state-subject FPS complaints to the State Government, which may add routing time.',
    sourceId: 'RPE-NAT-CPGR-005',
  },
]);

export const EVIDENCE_ITEMS = Object.freeze([
  {
    id: 'ev_visit_date',
    required: true,
    label: 'Date and approximate time of failed visit',
    plainHint: 'Helps confirm whether the visit fell inside the monthly distribution window.',
    examplePlaceholder: '2026-12-20, morning',
    doNotStore: 'Do not attach personal IDs or GPS coordinates.',
  },
  {
    id: 'ev_jurisdictions',
    required: true,
    label: 'Home (issuing) State/UT and destination State/UT',
    plainHint: 'Portability involves two separate State/UT systems.',
    examplePlaceholder: 'Home: Bihar · Destination: Maharashtra',
    doNotStore: 'No street address or full residential plot needed.',
  },
  {
    id: 'ev_failure_category',
    required: true,
    label: 'Portability failure category selected',
    plainHint: 'Determines whether escalation goes to technical support, shop oversight, or home State.',
    examplePlaceholder: 'Biometric authentication failure',
    doNotStore: 'No biometric images or OTP screenshots.',
  },
  {
    id: 'ev_error_wording',
    required: true,
    label: 'Exact error wording seen on ePoS screen or heard verbally',
    plainHint: 'Copy only the error message or reason code — strip any printed ID digits.',
    examplePlaceholder: 'Server timeout / Member record not found',
    doNotStore: 'Never copy Aadhaar, ration card numbers, or OTPs.',
  },
  {
    id: 'ev_shop_label',
    required: false,
    label: 'Public Fair Price Shop code or locality/ward (optional)',
    plainHint: 'Helps the Food Supply Officer locate the service point.',
    examplePlaceholder: 'Ward 12 public FPS label',
    doNotStore: 'No dealer personal mobile number or photo of faces.',
  },
  {
    id: 'ev_alternate_offered',
    required: false,
    label: 'Whether an alternate authentication / exception process was offered (optional)',
    plainHint: 'Note simply "Not offered", "Offered — failed", or "Not sure".',
    examplePlaceholder: 'Not offered after two retries',
    doNotStore: 'Never write OTP codes or phone numbers.',
  },
  {
    id: 'ev_receipt_status',
    required: false,
    label: 'Whether a printed or digital transaction slip was issued (optional)',
    plainHint: 'Note if the machine printed "failed" or deducted quota without issuing grain.',
    examplePlaceholder: 'No slip issued; asked operator to check deduction',
    doNotStore: 'Do not paste full receipt barcodes or card digits.',
  },
  {
    id: 'ev_second_shop_check',
    required: false,
    label: 'Whether you checked at a second participating shop (optional)',
    plainHint: 'Distinguishes one faulty device from a broader card or server issue.',
    examplePlaceholder: 'Not yet checked / Same error at second shop',
    doNotStore: 'No household identifiers.',
  },
  {
    id: 'ev_other_customers_note',
    required: false,
    label: 'Whether other visitors faced the same outage (optional)',
    plainHint: 'Anonymous observation only — do not collect other citizens’ names or numbers.',
    examplePlaceholder: 'Other visitors also reported server timeout',
    doNotStore: 'Never record third-party names, photos, or numbers.',
  },
  {
    id: 'ev_home_portal_check',
    required: false,
    label: 'Non-sensitive note from official home/destination portal check (optional)',
    plainHint: 'Example: "Checked official portal — active status shown".',
    examplePlaceholder: 'Checked IM-PDS portal; no outage banner visible',
    doNotStore: 'No screenshots with unredacted card digits.',
  },
  {
    id: 'ev_helpline_log',
    required: false,
    label: 'Masked helpline or complaint acknowledgement note (optional)',
    plainHint: 'Record date and masked label only (e.g., "Called 14445, ticket ****42").',
    examplePlaceholder: 'Called 14445 on 2026-12-21; advised to contact DSO',
    doNotStore: 'Never enter full confidential ticket passwords or phone numbers.',
  },
]);

export const TERMINOLOGY_GLOSSARY = Object.freeze([
  {
    term: 'ONORC',
    plainMeaning: 'One Nation One Ration Card — lets eligible NFSA families draw subsidized grain from any participating Fair Price Shop in India without cancelling their home ration card.',
  },
  {
    term: 'IM-PDS',
    plainMeaning: 'Integrated Management of Public Distribution System — the central platform coordinating inter-state ration portability transactions between States/UTs.',
  },
  {
    term: 'ePoS',
    plainMeaning: 'Electronic Point of Sale — the ration-shop machine used to authenticate beneficiaries and record grain distribution.',
  },
  {
    term: 'PHH / AAY',
    plainMeaning: 'Priority Household (PHH) and Antyodaya Anna Yojana (AAY) — the two household categories covered under the National Food Security Act, 2013.',
  },
  {
    term: 'Seeding / e-KYC',
    plainMeaning: 'Linking and verifying household members in the issuing State/UT ration database so portability lookups match accurately.',
  },
  {
    term: 'Exception Register',
    plainMeaning: 'A State-notified backup log used in some jurisdictions when ePoS authentication fails; availability and rules depend on State/UT circulars.',
  },
  {
    term: 'DGRO',
    plainMeaning: 'District Grievance Redressal Officer — the statutory officer designated under Section 15 of NFSA 2013 to hear ration-denial and entitlement complaints.',
  },
  {
    term: 'State Food Commission',
    plainMeaning: 'The statutory appeal body under Section 16 of NFSA 2013 that reviews unresolved complaints or appeals against DGRO orders.',
  },
  {
    term: 'Food Security Allowance',
    plainMeaning: 'A statutory allowance framework under Section 8 of NFSA 2013 when entitled grain is not supplied. Exact amounts and payouts are decided only by competent government authorities.',
  },
]);

export const OFFICIAL_HELPLINES = Object.freeze([
  {
    id: 'hl_onorc_14445',
    number: '14445',
    label: 'ONORC Central Portability Helpline',
    jurisdiction: 'national',
    verificationStatus: 'verified',
    availabilityNote: 'Published for ration-card portability queries. Confirm current operating hours on official DFPD/NFSA pages.',
    sourceId: 'RPE-NAT-HELP-004',
  },
  {
    id: 'hl_nfsa_1967',
    number: '1967',
    label: 'State PDS Toll-Free Number (Routing varies)',
    jurisdiction: 'state',
    verificationStatus: 'conflicting',
    availabilityNote: 'Connectivity varies by telecom operator and State/UT; some States route to separate 1800 numbers. Check the official NFSA directory if 1967 does not connect.',
    sourceId: 'RPE-NAT-HELP-004',
  },
  {
    id: 'hl_nfsa_dir',
    number: 'Official Directory',
    label: 'NFSA State-Wise Toll-Free Directory',
    jurisdiction: 'national',
    verificationStatus: 'verified',
    availabilityNote: 'Use the official directory at nfsa.gov.in to find active state-specific 1800 numbers rather than relying on search-engine ads.',
    sourceId: 'RPE-NAT-HELP-004',
  },
  {
    id: 'hl_district_dgro',
    number: 'Not listed here',
    label: 'District Grievance Redressal Officer (DGRO) Office Line',
    jurisdiction: 'district',
    verificationStatus: 'unavailable',
    availabilityNote: 'Individual district office numbers change frequently and are not hardcoded here to avoid stale contacts. Verify via your State Food Department portal.',
    sourceId: 'RPE-DIS-DGRO-010',
  },
]);

/**
 * Versioned public source registry.
 * Includes verified, conflicting, stale, superseded, incomplete, and unavailable
 * records intentionally so provenance handling, review flags, and audit trails
 * work transparently without inventing certainty.
 */
export const SOURCE_RECORDS = Object.freeze([
  {
    id: 'RPE-NAT-NFSA-001',
    version: 2,
    revision: 2,
    title: 'National Food Security Act (NFSA) Portal — Entitlement & Grievance Hub',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://nfsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    freshnessWindowDays: 180,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Provides the national statutory framework for Priority Households (PHH) and Antyodaya Anna Yojana (AAY) entitlements and links to State/UT grievance portals. Actual household eligibility and card status are administered by the issuing State/UT.',
    generalGuidance:
      'Keep both your issuing State/UT and current destination State/UT noted when searching official state links.',
    limitations: 'Does not provide live personal card lookup inside Civic Help Setu.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-08-10',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Initial NFSA portal baseline recorded; exact gazette PDF date left null until archived.',
      },
      {
        version: 2,
        at: '2026-12-20',
        actor: 'catalog-maintainer',
        action: 're-verified',
        note: 'Portal accessibility checked; verified HTTPS .gov.in destination.',
      },
    ],
  },
  {
    id: 'RPE-NAT-DFPD-001B',
    version: 1,
    revision: 1,
    title: 'DFPD — TPDS (Control) Order, 2015 & Food Security Allowance Rules, 2015',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://dfpd.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-18',
    freshnessWindowDays: 180,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'DFPD publishes statutory orders and rules governing Targeted Public Distribution System licensing, distribution, and Section 8 Food Security Allowance claims. States/UTs issue corresponding state-level control orders.',
    generalGuidance:
      'Check whether your State/UT has published an updated state circular specifying local exception registers or receipt rules.',
    limitations: 'Root portal link only; exact PDF sub-paths rotate and exact gazette dates are not pinned here.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-18',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Recorded DFPD root portal reference; gazette dates intentionally left null.',
      },
    ],
  },
  {
    id: 'RPE-NAT-IMPDS-002',
    version: 2,
    revision: 2,
    title: 'IM-PDS — One Nation One Ration Card (ONORC) Portability Portal',
    issuingAuthority: 'Department of Food and Public Distribution / NIC',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://impds.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-22',
    freshnessWindowDays: 30,
    verificationStatus: 'verified',
    supersedesId: 'RPE-NAT-IMPDS-001-OLD',
    officialStatement:
      'Central portability platform coordinating inter-state and intra-state ONORC transaction validation between issuing (home) and destination State/UT systems.',
    generalGuidance:
      'Distinguish temporary ONORC lifting (home card stays active) from permanent household relocation (which requires a separate surrender/new card process).',
    limitations: 'High-volatility portal (30-day freshness window). Cannot retry transactions from Civic Help Setu.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-09-01',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Supersedes legacy static IM-PDS guidance snapshot RPE-NAT-IMPDS-001-OLD.',
      },
      {
        version: 2,
        at: '2026-12-22',
        actor: 'catalog-maintainer',
        action: 're-verified',
        note: 'Confirmed official .nic.in portal reference and 30-day monitoring window.',
      },
    ],
  },
  {
    id: 'RPE-NAT-IMPDS-001-OLD',
    version: 1,
    revision: 1,
    title: 'Legacy ONORC Pilot Rollout Summary (Superseded)',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://impds.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2025-11-10',
    freshnessWindowDays: 90,
    verificationStatus: 'superseded',
    supersedesId: null,
    supersededById: 'RPE-NAT-IMPDS-002',
    officialStatement:
      'Historical rollout snapshot covering initial state-cluster onboarding before nationwide ONORC integration.',
    generalGuidance: 'Do not rely on this legacy cluster list; use RPE-NAT-IMPDS-002 for current portability references.',
    limitations: 'Superseded and retained solely for amendment history auditability.',
    amendmentHistory: [
      {
        version: 1,
        at: '2025-11-10',
        actor: 'catalog-maintainer',
        action: 'superseded',
        note: 'Marked superseded by RPE-NAT-IMPDS-002.',
      },
    ],
  },
  {
    id: 'RPE-NAT-ANNA-003',
    version: 1,
    revision: 1,
    title: 'Annavitran — Aggregate ePoS Distribution Reporting (via NFSA)',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://nfsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-08-15',
    freshnessWindowDays: 30,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Publishes aggregate ePoS distribution dashboards accessible through the NFSA portal.',
    generalGuidance:
      'Useful for observing district/state-level reporting gaps, not for proving an individual failed shop visit.',
    limitations: 'Last verified > 30 days ago — intentionally flagged stale for maintainer re-verification.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-08-15',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Linked via NFSA root hub because deep dashboard sub-paths rotate.',
      },
    ],
  },
  {
    id: 'RPE-NAT-GRIEV-003B',
    version: 1,
    revision: 1,
    title: 'NFSA Directory — Online Grievance Registration on State Portals',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://nfsa.gov.in/portal/online_grievance_portal.aspx',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    freshnessWindowDays: 60,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Central directory pointing citizens to each State/UT online PDS grievance registration portal.',
    generalGuidance:
      'Start here whenever your home or destination State/UT is not listed individually in this guide.',
    limitations: 'External State portals may require mobile OTP directly on the government site.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-20',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Verified official NFSA directory link.',
      },
    ],
  },
  {
    id: 'RPE-NAT-HELP-004',
    version: 1,
    revision: 1,
    title: 'NFSA Toll-Free Helplines (14445 ONORC & 1967 / State 1800 Directory)',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://nfsa.gov.in/portal/toll_free_no.aspx',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    freshnessWindowDays: 90,
    verificationStatus: 'conflicting',
    supersedesId: null,
    officialStatement:
      'ONORC helpline 14445 is published for portability assistance. Many States/UTs also list 1967 or state-specific 1800 numbers in the NFSA toll-free directory.',
    generalGuidance:
      'If 1967 does not connect on your telecom operator, check the state-specific 1800 toll-free number listed in the NFSA directory.',
    limitations: 'Flagged conflicting because 1967 routing and hours differ by telecom circle and State/UT.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-19',
        actor: 'catalog-maintainer',
        action: 'flagged_conflicting',
        note: 'Marked conflicting intentionally due to operator-dependent 1967 routing across States.',
      },
    ],
  },
  {
    id: 'RPE-NAT-CPGR-005',
    version: 1,
    revision: 1,
    title: 'CPGRAMS — Central Public Grievance Redress and Monitoring System',
    issuingAuthority: 'Department of Administrative Reforms & Public Grievances (DARPG), GoI',
    jurisdiction: 'national',
    state: 'All-India / Central',
    sourceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-15',
    freshnessWindowDays: 60,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Accepts central-ministry public grievances (including DFPD matters) and forwards state-subject referrals where supported.',
    generalGuidance:
      'Use State PDS grievance portals and DGRO first when possible, and include prior acknowledgement references if escalating.',
    limitations: 'Excludes RTI requests and sub-judice matters; state referrals may take additional routing time.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-15',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Verified official pgportal.gov.in escalation link.',
      },
    ],
  },
  {
    id: 'RPE-ST-SFC-006',
    version: 1,
    revision: 1,
    title: 'State Food Commissions — Appeal Mechanism (NFSA Section 16)',
    issuingAuthority: 'State / UT Food Commissions (constituted under NFSA Section 16)',
    jurisdiction: 'state',
    state: 'State-specific (verify via NFSA directory)',
    sourceUrl: 'https://nfsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-14',
    freshnessWindowDays: 180,
    verificationStatus: 'incomplete',
    supersedesId: null,
    officialStatement:
      'Every State/UT constitutes a State Food Commission to monitor implementation and hear appeals against District Grievance Redressal Officer orders.',
    generalGuidance:
      'Check your State Food Department portal for your State Commission’s exact filing format, email/postal address, and appeal rules.',
    limitations: 'Marked incomplete because individual State Food Commission filing URLs/addresses are not uniformly pinned here.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-14',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Per-state commission addresses intentionally omitted rather than guessed.',
      },
    ],
  },
  {
    id: 'RPE-ST-MH-007',
    version: 1,
    revision: 1,
    title: 'Maharashtra Food, Civil Supplies & AePDS Portal',
    issuingAuthority: 'Food, Civil Supplies & Consumer Protection Department, Maharashtra',
    jurisdiction: 'state',
    state: 'Maharashtra',
    sourceUrl: 'https://mahafood.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    freshnessWindowDays: 60,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Official Maharashtra portal for ration-card services, circulars, and public grievance routes. AePDS transaction reports are separately accessible via mahaepos.gov.in.',
    generalGuidance:
      'State-only supplementary items differ from central NFSA portability quotas — confirm on mahafood.gov.in.',
    limitations: 'State circulars change periodically; verify before acting.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-20',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Verified Maharashtra Food Department portal link.',
      },
    ],
  },
  {
    id: 'RPE-ST-UP-008',
    version: 1,
    revision: 1,
    title: 'Uttar Pradesh Food & Civil Supplies (FCS) Portal',
    issuingAuthority: 'Food & Civil Supplies Department, Government of Uttar Pradesh',
    jurisdiction: 'state',
    state: 'Uttar Pradesh',
    sourceUrl: 'https://fcs.up.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    freshnessWindowDays: 60,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Official UP portal for ration-card lookup, FPS distribution transparency, and grievance redressal.',
    generalGuidance:
      'When using portability out of UP, do not cancel your home card for temporary migration.',
    limitations: 'Traffic spikes during monthly distribution windows may slow portal access.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-20',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Verified fcs.up.gov.in link.',
      },
    ],
  },
  {
    id: 'RPE-ST-TN-009',
    version: 1,
    revision: 1,
    title: 'Tamil Nadu Public Distribution System (TNPDS)',
    issuingAuthority: 'Civil Supplies & Consumer Protection Department, Tamil Nadu',
    jurisdiction: 'state',
    state: 'Tamil Nadu',
    sourceUrl: 'https://www.tnpds.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    freshnessWindowDays: 60,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Official TNPDS smart-card portal covering Fair Price Shop transactions and complaints in Tamil Nadu.',
    generalGuidance:
      'Tamil Nadu operates state-specific universal PDS categories and extra commodities beyond the central NFSA baseline — verify exact portability coverage on TNPDS.',
    limitations: 'Central NFSA summaries do not cover Tamil Nadu-only state add-on items.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-20',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Verified www.tnpds.gov.in link.',
      },
    ],
  },
  {
    id: 'RPE-DIS-DGRO-010',
    version: 1,
    revision: 1,
    title: 'District Grievance Redressal Officer (DGRO — NFSA Section 15)',
    issuingAuthority: 'Designated District Officer under State / UT Food & Civil Supplies Dept',
    jurisdiction: 'district',
    state: 'District-specific (varies by State/UT)',
    sourceUrl: 'https://nfsa.gov.in/portal/online_grievance_portal.aspx',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    freshnessWindowDays: 90,
    verificationStatus: 'unavailable',
    supersedesId: null,
    officialStatement:
      'Under Section 15 of NFSA 2013, each State/UT designates a District Grievance Redressal Officer for ration denial and entitlement complaints.',
    generalGuidance:
      'Bring your dated summary, non-sensitive error wording, and any prior helpline reference.',
    limitations: 'Marked unavailable because individual district DGRO addresses, officers, and office hours are not verified centrally here.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-19',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Deliberately withheld fabricated district addresses.',
      },
    ],
  },
  {
    id: 'RPE-DIS-BSO-014',
    version: 1,
    revision: 1,
    title: 'Block / Taluk / Circle Food & Supply Officer Escalation',
    issuingAuthority: 'State / UT District Supply Administration',
    jurisdiction: 'district',
    state: 'Block / Circle specific',
    sourceUrl: 'https://nfsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    freshnessWindowDays: 90,
    verificationStatus: 'incomplete',
    supersedesId: null,
    officialStatement:
      'Local Block/Taluk/Circle Supply Offices inspect Fair Price Shops and verify local distribution complaints under State control orders.',
    generalGuidance:
      'Use your State Food portal directory to find the exact Circle or Taluk office for the Fair Price Shop locality.',
    limitations: 'Office designations (BSO, TSO, Inspector, FSO) vary by State/UT.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-19',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Documented jurisdiction variation without hardcoding local addresses.',
      },
    ],
  },
  {
    id: 'RPE-MUN-VIG-011',
    version: 1,
    revision: 1,
    title: 'Municipal Ward / Village Vigilance Committee Oversight',
    issuingAuthority: 'Municipal Body / Gram Panchayat / State Vigilance Rules',
    jurisdiction: 'municipal',
    state: 'Local body specific',
    sourceUrl: 'https://nfsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-10',
    freshnessWindowDays: 90,
    verificationStatus: 'unavailable',
    supersedesId: null,
    officialStatement:
      'NFSA promotes local vigilance committees at Fair Price Shop, ward, or village level to monitor distribution transparency.',
    generalGuidance:
      'Share only anonymized outage dates and shop patterns — never share personal ration card numbers in public ward meetings or chat groups.',
    limitations: 'Individual municipal/ward committee rosters are not centrally published here.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-10',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Marked unavailable until authoritative municipal rosters are linked.',
      },
    ],
  },
  {
    id: 'RPE-AGY-FPS-012',
    version: 1,
    revision: 1,
    title: 'Fair Price Shop (FPS) Dealer Counter Duties & Exception Recording',
    issuingAuthority: 'Licensed FPS Operator (regulated by State / UT Food Dept)',
    jurisdiction: 'agency',
    state: 'All participating ONORC States/UTs',
    sourceUrl: 'https://impds.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    freshnessWindowDays: 90,
    verificationStatus: 'verified',
    supersedesId: null,
    officialStatement:
      'Participating Fair Price Shops process portability transactions through ePoS under their State/UT licence conditions and published opening-hour rules.',
    generalGuidance:
      'Ask neutrally for the error message or reason code. Never leave identity documents, OTPs, or phones with the shop operator.',
    limitations: 'Exception-register availability and alternate auth modes vary by State/UT licence order.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-19',
        actor: 'catalog-maintainer',
        action: 'created',
        note: 'Verified agency-level counter guidance separated from statutory rules.',
      },
    ],
  },
  {
    id: 'RPE-AGY-EPOS-013',
    version: 1,
    revision: 1,
    title: 'ePoS Device & Gateway Maintenance Advisories',
    issuingAuthority: 'NIC / State AePDS Technical Support Agencies',
    jurisdiction: 'agency',
    state: 'State / UT AePDS instance',
    sourceUrl: 'https://impds.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    freshnessWindowDays: 30,
    verificationStatus: 'conflicting',
    supersedesId: null,
    officialStatement:
      'ePoS gateway endpoints and Smart PDS transitions vary by State/UT, with some States operating legacy ePoS domains alongside newer Smart PDS portals.',
    generalGuidance:
      'If a shop reports a server outage, confirm whether it is temporary or State-wide via the official State portal link.',
    limitations: 'Flagged conflicting because individual States are at different Smart PDS migration stages.',
    amendmentHistory: [
      {
        version: 1,
        at: '2026-12-20',
        actor: 'catalog-maintainer',
        action: 'flagged_conflicting',
        note: 'Transition across legacy AePDS and Smart PDS endpoints noted.',
      },
    ],
  },
]);
