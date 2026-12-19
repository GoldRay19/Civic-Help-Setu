/**
 * @file publicHealthEntitlementData.js
 * @description Structured, jurisdiction-aware scheme rules, state implementation
 * differences, certification-vs-insurance distinctions, and grievance routes for
 * the Accessible Public Health Insurance and Government Treatment Entitlement Guide (#3745).
 *
 * Truthfulness & provenance rules:
 * - Every factual rule carries issuingAuthority, officialSourceUrl, publicationDate
 *   (or null if unprinted on source), effectiveDate (or null if unprinted), jurisdiction,
 *   lastVerifiedAt, and status ('active' | 'expired' | 'paused' | 'unavailable' | 'awaiting_verification').
 * - Disability certification (UDID / RPwD Certificate) is strictly distinguished from
 *   health-insurance eligibility; disability alone never automatically qualifies an applicant.
 * - Never invent rupee amounts, deadlines, local contacts, or guaranteed outcomes.
 */

export const PUBLIC_HEALTH_ENTITLEMENT_SCHEMA_VERSION = 1;

export const ENTITLEMENT_STATUSES = Object.freeze([
  'active',
  'expired',
  'paused',
  'unavailable',
  'awaiting_verification',
]);

export const STALE_SOURCE_MAX_AGE_DAYS = 180;

export const NON_AUTOMATIC_ELIGIBILITY_NOTICE =
  'Disability certification (UDID card or RPwD Disability Certificate) proves disability status—it does NOT automatically qualify you for Ayushman Bharat PM-JAY, ESIC, CGHS, or state health insurance. Each scheme applies its own household, income, disability-category, or employment eligibility rules.';

export const NON_GUARANTEE_DISCLAIMER =
  'Informational guidance only. Civic Help Setu does not determine eligibility, enrol beneficiaries, issue health cards, pre-authorise hospital care, or guarantee treatment or reimbursement. Final decisions rest solely with the designated government authority, State Health Agency (SHA), insurer, or TPA.';

const nationalJurisdiction = () => ({
  level: 'national',
  states: [],
  districts: [],
  localBody: '',
});

const stateJurisdiction = (stateName) => ({
  level: 'state',
  states: [stateName],
  districts: [],
  localBody: '',
});

export const DISABILITY_CERTIFICATION_LEVELS = Object.freeze([
  {
    id: 'unknown',
    label: 'Not sure yet',
    translations: {
      hi: { label: 'अभी निश्चित नहीं है' },
      bn: { label: 'এখনও নিশ্চিত নই' },
      ta: { label: 'இன்னும் உறுதியாகத் தெரியவில்லை' },
    },
  },
  {
    id: 'udid_40_plus',
    label: 'Have UDID Card / Disability Certificate (40% or above benchmark disability)',
    translations: {
      hi: { label: 'यूडीआईडी कार्ड / दिव्यांगता प्रमाणपत्र (40% या अधिक बेंचमार्क दिव्यांगता) उपलब्ध है' },
      bn: { label: 'ইউডিআইডি কার্ড / প্রতিবন্ধী শংসাপত্র (৪০% বা তার বেশি) আছে' },
      ta: { label: 'UDID அட்டை / மாற்றுத்திறனாளி சான்றிதழ் (40% அல்லது அதற்கு மேல்) உள்ளது' },
    },
  },
  {
    id: 'udid_under_40',
    label: 'Have Disability Certificate below 40% or assessment pending',
    translations: {
      hi: { label: '40% से कम दिव्यांगता प्रमाणपत्र या मूल्यांकन लंबित है' },
      bn: { label: '৪০%-এর কম শংসাপত্র বা মূল্যায়ন প্রক্রিয়াধীন' },
      ta: { label: '40% க்கும் குறைவான சான்றிதழ் அல்லது மதிப்பீடு நிலுவையில் உள்ளது' },
    },
  },
  {
    id: 'no_certificate',
    label: 'No Disability Certificate / UDID Card yet',
    translations: {
      hi: { label: 'अभी तक कोई दिव्यांगता प्रमाणपत्र / यूडीआईडी कार्ड नहीं है' },
      bn: { label: 'এখনও কোনো প্রতিবন্ধী শংসাপত্র / ইউডিআইডি কার্ড নেই' },
      ta: { label: 'இதுவரை மாற்றுத்திறனாளி சான்றிதழ் / UDID அட்டை இல்லை' },
    },
  },
]);

export const DISABILITY_GROUPS = Object.freeze([
  {
    id: 'national_trust_4',
    label: 'Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities (National Trust Act, 1999)',
    translations: {
      hi: { label: 'ऑटिज़्म, सेरेब्रल पाल्सी, बौद्धिक दिव्यांगता या बहु-दिव्यांगता (नेशनल ट्रस्ट अधिनियम)' },
      bn: { label: 'অটিজম, সেরিব্রাল পালসি, বুদ্ধিবৃত্তিক প্রতিবন্ধকতা বা বহু-প্রতিবন্ধকতা' },
      ta: { label: 'ஆட்டிசம், செரிப்ரல் பால்சி, அறிவுசார் குறைபாடு அல்லது பலவகை குறைபாடுகள்' },
    },
  },
  {
    id: 'other_rpwd_21',
    label: 'Other RPwD Act 2016 disability (locomotor, visual, hearing, speech, mental illness, neurological, etc.)',
    translations: {
      hi: { label: 'अन्य आरपीडब्ल्यूडी अधिनियम 2016 दिव्यांगता (लोकोमोटर, दृष्टि, श्रवण, वाक्, मानसिक आदि)' },
      bn: { label: 'অন্যান্য আরপিডব্লিউডি আইন ২০১৬ প্রতিবন্ধকতা (চলন, দৃষ্টি, শ্রবণ, বাক, মানসিক ইত্যাদি)' },
      ta: { label: 'பிற RPwD சட்டம் 2016 குறைபாடுகள் (இயக்கம், பார்வை, செவித்திறன், பேச்சு, மனநலம் முதலியன)' },
    },
  },
  {
    id: 'rare_or_blood_disorder',
    label: 'Notified rare condition or RPwD blood disorder (Haemophilia, Thalassemia, Sickle Cell Disease)',
    translations: {
      hi: { label: 'अधिसूचित दुर्लभ रोग या आरपीडब्ल्यूडी रक्त विकार (हीमोफीलिया, थैलेसीमिया, सिकल सेल)' },
      bn: { label: 'বিজ্ঞপ্তিভুক্ত বিরল রোগ বা রক্তজনিত প্রতিবন্ধকতা (হিমোফিলিয়া, থ্যালাসেমিয়া, সিকেল সেল)' },
      ta: { label: 'அறிவிக்கப்பட்ட அரிய நோய் அல்லது இரத்தக் குறைபாடு (ஹீமோபிலியா, தலசீமியா, சிக்கிள் செல்)' },
    },
  },
  {
    id: 'unsure_group',
    label: 'Not sure / prefer not to specify category',
    translations: {
      hi: { label: 'निश्चित नहीं / श्रेणी बताना नहीं चाहते' },
      bn: { label: 'নিশ্চিত নই / বিভাগ উল্লেখ করতে চাই না' },
      ta: { label: 'உறுதியாகத் தெரியவில்லை / வகையைக் குறிப்பிட விரும்பவில்லை' },
    },
  },
]);

export const HOUSEHOLD_COVERAGE_CONTEXTS = Object.freeze([
  {
    id: 'unknown',
    label: 'Not sure of household/employment scheme category',
    translations: {
      hi: { label: 'पारिवारिक / रोजगार योजना श्रेणी के बारे में निश्चित नहीं' },
      bn: { label: 'পরিবার বা কর্মসংস্থান প্রকল্পের ধরন নিশ্চিত নয়' },
      ta: { label: 'குடும்ப / வேலைவாய்ப்புத் திட்ட வகை உறுதியாகத் தெரியவில்லை' },
    },
  },
  {
    id: 'secc_or_state_ration',
    label: 'Household listed in SECC 2011 / Priority or Antyodaya Ration / State Health Card list',
    translations: {
      hi: { label: 'SECC 2011 / प्राथमिकता या अंत्योदय राशन कार्ड / राज्य स्वास्थ्य कार्ड सूची में परिवार' },
      bn: { label: 'SECC ২০১১ / রেশন কার্ড / রাজ্য স্বাস্থ্য কার্ড তালিকায় অন্তর্ভুক্ত পরিবার' },
      ta: { label: 'SECC 2011 / முன்னுரிமை ரேஷன் / மாநில சுகாதார அட்டைப் பட்டியலில் உள்ள குடும்பம்' },
    },
  },
  {
    id: 'bpl_low_income',
    label: 'Below Poverty Line (BPL) / Low-income family (checking subsidized aids or state cover)',
    translations: {
      hi: { label: 'बीपीएल (गरीबी रेखा से नीचे) / कम आय वाला परिवार' },
      bn: { label: 'দারিদ্র্যসীমার নিচে (BPL) / স্বল্প আয়ের পরিবার' },
      ta: { label: 'வறுமைக் கோட்டிற்குக் கீழ் (BPL) / குறைந்த வருமான குடும்பம்' },
    },
  },
  {
    id: 'esic_or_cghs',
    label: 'ESIC Insured Person / CGHS employee or pensioner (or eligible dependent)',
    translations: {
      hi: { label: 'ईएसआईसी बीमित व्यक्ति / सीजीएचएस कर्मचारी या पेंशनभोगी (या पात्र आश्रित)' },
      bn: { label: 'ESIC বিমাকৃত ব্যক্তি / CGHS কর্মচারী বা পেনশনভোগী (বা যোগ্য নির্ভরশীল)' },
      ta: { label: 'ESIC காப்பீடு பெற்றவர் / CGHS பணியாளர் அல்லது ஓய்வூதியதாரர் (அல்லது சார்ந்தவர்)' },
    },
  },
  {
    id: 'senior_70_plus',
    label: 'Person aged 70 years or above (verify current AB-PMJAY senior expansion rollout)',
    translations: {
      hi: { label: '70 वर्ष या उससे अधिक आयु के वरिष्ठ नागरिक (AB-PMJAY वरिष्ठ विस्तार जांचें)' },
      bn: { label: '৭০ বছর বা তার বেশি বয়সী প্রবীণ নাগরিক' },
      ta: { label: '70 வயது அல்லது அதற்கு மேற்பட்ட மூத்த குடிமக்கள்' },
    },
  },
  {
    id: 'none_of_above',
    label: 'General / none of the above lists apply',
    translations: {
      hi: { label: 'सामान्य / उपरोक्त में से कोई लागू नहीं' },
      bn: { label: 'সাধারণ / উপরের কোনোটিই প্রযোজ্য নয়' },
      ta: { label: 'பொது / மேற்கண்டவை எதுவும் பொருந்தாது' },
    },
  },
]);

export const CERTIFICATION_VS_INSURANCE_MATRIX = Object.freeze([
  {
    id: 'udid-disability-certificate',
    concept: 'Disability Certification (UDID Card / Disability Certificate)',
    legalBasis: 'Rights of Persons with Disabilities (RPwD) Act, 2016 & Rules, 2017',
    purpose: 'Certifies disability type and clinical percentage (benchmark threshold is 40%+) through a notified Government Medical Board.',
    grantsHealthInsuranceByItself: false,
    whatItUnlocks:
      'Required prerequisite for disability-specific schemes (like National Trust Niramaya for the 4 NT disabilities or DEPwD ADIP assistive aids), reservations, and disability pensions—but does NOT enrol you into AB-PMJAY, ESIC, CGHS, or State health assurance by itself.',
    officialSourceUrl: 'https://www.swavlambancard.gov.in/',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    existingGuideRoute: '/udid-journey-navigator',
    existingGuideLabel: 'Open UDID Journey Navigator',
  },
  {
    id: 'public-health-insurance-cover',
    concept: 'Public Health Insurance / Assurance (AB-PMJAY, State Schemes, ESIC, CGHS)',
    legalBasis: 'Scheme-specific Government Notifications, NHA Guidelines, State Orders, ESI Act 1948 / CGHS Orders',
    purpose: 'Finances cashless inpatient packages (or comprehensive medical care for contributory ESIC/CGHS members) based on household, income, employment, or age criteria.',
    grantsHealthInsuranceByItself: null,
    whatItUnlocks:
      'Covers eligible inpatient hospitalisations (and specific statutory packages) whether or not the beneficiary holds a UDID card—provided the beneficiary is verified in that scheme’s own database.',
    officialSourceUrl: 'https://pmjay.gov.in/',
    issuingAuthority: 'National Health Authority (NHA) & State Health Agencies (SHAs)',
    existingGuideRoute: '/services/ayushman-bharat-card',
    existingGuideLabel: 'Open Ayushman Card Guide',
  },
  {
    id: 'niramaya-disability-insurance',
    concept: 'Niramaya Health Insurance (National Trust Statutory Scheme)',
    legalBasis: 'The National Trust Act, 1999 (4 specified developmental/intellectual disabilities only)',
    purpose: 'Reimbursement health insurance (up to ₹1,00,000/year across sub-limits) specifically for Autism, Cerebral Palsy, Intellectual Disability, and Multiple Disabilities.',
    grantsHealthInsuranceByItself: false,
    whatItUnlocks:
      'Requires BOTH a qualifying National Trust Act disability AND UDID/Certificate plus annual registration & contribution (₹250 BPL / ₹500 APL). Other 17 RPwD disabilities are excluded.',
    officialSourceUrl: 'https://thenationaltrust.gov.in/content/scheme/niramaya.php',
    issuingAuthority: 'The National Trust, Ministry of Social Justice & Empowerment',
    existingGuideRoute: '/niramaya-guide',
    existingGuideLabel: 'Open Dedicated Niramaya Guide',
  },
  {
    id: 'public-hospital-treatment-entitlements',
    concept: 'Public Hospital Treatment, Free Drugs, Diagnostics & Early Intervention (NHM / RBSK / ADIP)',
    legalBasis: 'National Health Mission (NHM) FDSI / Free Diagnostics, RBSK DEIC, and DEPwD ADIP Guidelines',
    purpose: 'Provides zero-user-fee essential medicines/diagnostics at public hospitals (per State EDL & tier), DEIC therapy for children, and subsidized assistive devices.',
    grantsHealthInsuranceByItself: false,
    whatItUnlocks:
      'Public hospital OPD medicines and diagnostics do not require private or PM-JAY insurance cards, though formulary tier and live counter stock vary locally. ADIP devices additionally require >=40% certification and income-tier checks.',
    officialSourceUrl: 'https://nhm.gov.in/',
    issuingAuthority: 'Ministry of Health & Family Welfare (MoHFW) & DEPwD',
    existingGuideRoute: '/early-intervention-directory',
    existingGuideLabel: 'Open Early Intervention & ADIP Directory',
  },
]);

export const PUBLIC_HEALTH_SCHEMES = Object.freeze([
  {
    id: 'ab-pmjay',
    name: 'Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB-PMJAY)',
    shortName: 'AB-PMJAY',
    coverageType: 'Cashless inpatient hospitalisation cover (up to ₹5,00,000/family/year)',
    doesDisabilityAutoQualify: false,
    autoQualifyNote:
      'Holding a Disability Certificate or UDID card does NOT automatically qualify a person for AB-PMJAY. Eligibility depends on SECC 2011 criteria, state-extended family categories, or notified senior citizen (70+) rules.',
    eligibilityBasis:
      'Pre-identified SECC 2011 rural/urban deprivation households, state-notified beneficiary categories (e.g., Antyodaya/priority ration lists where adopted), and notified 70+ senior citizen expansion (verify state implementation).',
    benefitsSummary:
      'Cashless secondary and tertiary inpatient hospitalisation packages (including pre-authorisation, inpatient drugs/diagnostics, and defined post-hospitalisation window) at empanelled public and private hospitals.',
    enrolmentRoute:
      'Check household record and complete Aadhaar e-KYC at beneficiary.nha.gov.in, a Common Service Centre (CSC), or an empanelled hospital Ayushman Mitra desk. No open individual self-enrolment if household is not in an eligible category.',
    exclusions:
      'Standalone outpatient (OPD) visits, routine OPD therapies/medicines outside inpatient packages, non-empanelled private facilities, and non-package consumables.',
    portability:
      'National portability across AB-PMJAY empanelled hospitals nationwide, subject to Transaction Management System (TMS) verification and State Health Agency (SHA) rules. Standalone non-converged state schemes (e.g. West Bengal Swasthya Sathi) are not nationally portable under PM-JAY.',
    grievanceRoute:
      'Raise complaints at grievance.pmjay.gov.in, call NHA Helpline 14555, contact the hospital Ayushman Mitra desk for written query reasons, or escalate to your State Health Agency.',
    issuingAuthority: 'National Health Authority (NHA), Ministry of Health & Family Welfare, Government of India',
    officialSourceUrl: 'https://pmjay.gov.in/',
    grievanceUrl: 'https://grievance.pmjay.gov.in/',
    publicationDate: null,
    effectiveDate: '2018-09-23',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    existingGuideRoute: '/services/ayushman-bharat-card',
    existingGuideLabel: 'Ayushman Card & e-KYC Guide',
    translations: {
      hi: {
        name: 'आयुष्मान भारत प्रधानमंत्री जन आरोग्य योजना (AB-PMJAY)',
        benefitsSummary:
          'सूचीबद्ध सरकारी और निजी अस्पतालों में पात्र परिवारों को प्रति वर्ष ₹5,00,000 तक का कैशलेस भर्ती (इनपेशेंट) उपचार कवरेज।',
      },
    },
  },
  {
    id: 'niramaya',
    name: 'Niramaya Health Insurance Scheme (The National Trust)',
    shortName: 'Niramaya',
    coverageType: 'Reimbursement health cover (up to ₹1,00,000/year across sub-limits)',
    doesDisabilityAutoQualify: false,
    autoQualifyNote:
      'Covers ONLY 4 disabilities under the National Trust Act, 1999 (Autism, Cerebral Palsy, Intellectual Disability, Multiple Disabilities) with valid UDID/Certificate and annual enrolment/renewal—other 17 RPwD disabilities do not qualify.',
    eligibilityBasis:
      'Valid UDID Card / Disability Certificate specifically for Autism, Cerebral Palsy, Intellectual Disability (Mental Retardation), or Multiple Disabilities. No age cap, no income exclusion, no pre-insurance medical test.',
    benefitsSummary:
      'Reimbursement cover up to ₹1,00,000/year split across sub-limits for hospitalization/corrective surgery, OPD medicines/diagnostics, preventive dental care, and ongoing therapies (requires doctor prescription every 6 months). Pre-existing conditions covered from day one.',
    enrolmentRoute:
      'Enable UDID data-sharing consent and enrol/renew online at thenationaltrust.gov.in or via a National Trust Registered Organisation (RO). Annual contribution: ₹250 (BPL) / ₹500 (APL) — confirm current policy-year fee before paying.',
    exclusions:
      'Not cashless at hospital counters (reimbursement only with original bills within 30 days); non-National Trust disabilities excluded; expenses exceeding category sub-limits or missing original receipts/prescriptions are inadmissible.',
    portability:
      'Pan-India coverage: treatment may be availed anywhere in India and claimed through the appointed TPA (Medi Assist) regardless of home state.',
    grievanceRoute:
      'Contact the appointed TPA grievance desk (mediassisttpa.in / 1800 572 9792 as currently listed on National Trust portal), National Trust RO / Local Level Committee, or CPGRAMS (pgportal.gov.in).',
    issuingAuthority: 'The National Trust, Ministry of Social Justice & Empowerment, Government of India',
    officialSourceUrl: 'https://thenationaltrust.gov.in/content/scheme/niramaya.php',
    grievanceUrl: 'https://www.mediassisttpa.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    existingGuideRoute: '/niramaya-guide',
    existingGuideLabel: 'Dedicated Niramaya Guide & Claim Checklist',
    translations: {
      hi: {
        name: 'निरामया स्वास्थ्य बीमा योजना (नेशनल ट्रस्ट)',
        benefitsSummary:
          'ऑटिज़्म, सेरेब्रल पाल्सी, बौद्धिक दिव्यांगता और बहु-दिव्यांगता के लिए प्रति वर्ष ₹1,00,000 तक प्रतिपूर्ति (रीइंबर्समेंट) स्वास्थ्य बीमा।',
      },
    },
  },
  {
    id: 'adip',
    name: 'ADIP Scheme — Assistance to Disabled Persons for Aids & Appliances',
    shortName: 'ADIP Scheme',
    coverageType: 'Assistive devices, mobility aids, hearing aids, prosthetics & implants',
    doesDisabilityAutoQualify: false,
    autoQualifyNote:
      'Requires at least 40% certified disability AND meeting DEPwD monthly family income ceilings for full or 50% subsidy. Certification alone without income eligibility does not grant free aids.',
    eligibilityBasis:
      'Indian citizens of any age with >=40% certified disability (UDID / Disability Certificate) meeting active DEPwD monthly income thresholds and medical/audiological suitability.',
    benefitsSummary:
      'Provides standard assistive devices (wheelchairs, tricycles, hearing aids, Braille/low-vision aids, calipers, prosthetics, and eligible cochlear implants/motorised tricycles under notified guidelines) through ALIMCO, National Institutes, CRCs, and DDRCs.',
    enrolmentRoute:
      'Register at notified District assessment camps, ALIMCO, DEPwD National Institutes, Composite Regional Centres (CRCs), or DDRCs with UDID/Disability Certificate and income proof.',
    exclusions:
      'Does not reimburse private retail device purchases made outside approved implementing agencies; repeat-issue cooling periods and cost ceilings apply per active DEPwD guidelines.',
    portability:
      'National scheme implemented through central National Institutes, CRCs, ALIMCO, and District DDRCs across India; check local camp schedule and verification requirements before visiting.',
    grievanceRoute:
      'Escalate through the implementing agency (ALIMCO/CRC/National Institute), DEPwD (disabilityaffairs.gov.in), Chief Commissioner for Persons with Disabilities (ccdisabilities.nic.in), or CPGRAMS.',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD), Government of India',
    officialSourceUrl: 'https://disabilityaffairs.gov.in/content/page/adip.php',
    grievanceUrl: 'https://ccdisabilities.nic.in/',
    publicationDate: null,
    effectiveDate: '2022-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    existingGuideRoute: '/early-intervention-directory',
    existingGuideLabel: 'Early Intervention & ADIP Centres',
    translations: {
      hi: {
        name: 'एडिप (ADIP) योजना — सहायक उपकरण एवं यंत्र सहायता',
        benefitsSummary:
          'पात्र 40%+ दिव्यांग व्यक्तियों को आय सीमा के अनुसार व्हीलचेयर, श्रवण यंत्र, कृत्रिम अंग और अन्य सहायक उपकरण।',
      },
    },
  },
  {
    id: 'nhm-free-care',
    name: 'Public Hospital Free Drugs, Diagnostics & RBSK Early Intervention (NHM / MoHFW)',
    shortName: 'NHM Public Care & RBSK',
    coverageType: 'Free essential OPD/IPD medicines, diagnostics & child DEIC therapies at public hospitals',
    doesDisabilityAutoQualify: false,
    autoQualifyNote:
      'Public hospital treatment entitlements are tied to attending government health facilities (and age 0–18 / 0–6 DEIC rules under RBSK)—not insurance membership—and depend on State Essential Drugs/Diagnostics lists and live facility availability.',
    eligibilityBasis:
      'Patients accessing public facilities (SHC-AAM, PHC, CHC, District Hospital, Medical College) under NHM Free Drugs / Free Diagnostics; children aged 0–6 (DEIC) and 0–18 (RBSK screening/referral).',
    benefitsSummary:
      'Zero-user-fee essential medicines on the State EDL, notified pathology/imaging tests per facility tier, and multi-disciplinary developmental therapy (speech, physiotherapy, vision, audiology) at District Early Intervention Centres (DEICs).',
    enrolmentRoute:
      'Walk-in government hospital OPD registration or RBSK / ASHA / Anganwadi / school health team referral slip; no insurance card needed for basic public hospital OPD.',
    exclusions:
      'Does not cover private clinics/pharmacies; listing on an Essential Drugs or Diagnostics List does not guarantee live stock or specialist availability at a specific counter on a given day.',
    portability:
      'Public hospital OPD care is open nationwide, though State-notified free-drug/diagnostic formularies and specialist staffing differ across States and hospital tiers.',
    grievanceRoute:
      'Hospital Medical Superintendent / Rogi Kalyan Samiti desk, State Health Helpline (104), State Health grievance portal, or CPGRAMS (pgportal.gov.in).',
    issuingAuthority: 'Ministry of Health & Family Welfare (MoHFW) — National Health Mission & RBSK',
    officialSourceUrl: 'https://nhm.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    existingGuideRoute: '/early-intervention-directory',
    existingGuideLabel: 'DEIC & Public Health Navigation',
    translations: {
      hi: {
        name: 'सरकारी अस्पताल निःशुल्क दवा, जांच एवं आरबीएसके (NHM / MoHFW)',
        benefitsSummary:
          'सरकारी अस्पतालों में राज्य आवश्यक दवा सूची के अनुसार निःशुल्क दवाएं, जांच और बच्चों के लिए DEIC थेरेपी।',
      },
    },
  },
  {
    id: 'esic-cghs',
    name: 'ESIC & CGHS — Statutory Employment & Dependent Coverage',
    shortName: 'ESIC / CGHS',
    coverageType: 'Comprehensive OPD, IPD, medicines, referrals & appliances (contributory/service-linked)',
    doesDisabilityAutoQualify: false,
    autoQualifyNote:
      'Disability status alone NEVER creates ESIC or CGHS eligibility. Coverage requires an active ESIC Insured Person contribution history or CGHS Central Government service/pensioner status; certified permanent disability may extend dependent child coverage where statutory rules apply.',
    eligibilityBasis:
      'Employees in ESIC-covered establishments within notified wage limits (and eligible dependents), or Central Government employees/pensioners and eligible family dependents under CGHS orders.',
    benefitsSummary:
      'Cashless/direct medical care across ESIC dispensaries/hospitals or CGHS Wellness Centres and empanelled tie-up hospitals, including specialist consultations, inpatient care, and approved appliances.',
    enrolmentRoute:
      'Employer/employee registration via esic.gov.in (Pehchan card) or Central Government department / pensioner application via cghs.gov.in with dependent disability documentation where applicable.',
    exclusions:
      'General citizens without ESIC or CGHS contributory/service linkage are excluded; non-emergency private hospital treatment without prior referral permission is generally not admissible.',
    portability:
      'ESIC benefits operate across ESIC hospitals/dispensaries nationwide; CGHS operates across notified CGHS Wellness Centre cities (CS(MA)/FMA rules apply outside CGHS cities).',
    grievanceRoute:
      'ESIC Samadhan / helpline 1800-11-2526 (esic.gov.in), CGHS Wellness Centre CMO / Additional Director (cghs.gov.in), or CPGRAMS.',
    issuingAuthority: 'Employees’ State Insurance Corporation (ESIC) & Central Government Health Scheme (CGHS)',
    officialSourceUrl: 'https://www.esic.gov.in/',
    grievanceUrl: 'https://cghs.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    existingGuideRoute: null,
    existingGuideLabel: null,
    translations: {
      hi: {
        name: 'ईएसआईसी (ESIC) एवं सीजीएचएस (CGHS) — रोजगार एवं आश्रित स्वास्थ्य कवर',
        benefitsSummary:
          'बीमित श्रमिकों और केंद्र सरकार कर्मचारियों/पेंशनभोगियों तथा उनके पात्र दिव्यांग आश्रितों के लिए ओपीडी, भर्ती और उपचार सहायता।',
      },
    },
  },
  {
    id: 'nprd-ran',
    name: 'National Policy for Rare Diseases (NPRD) & Rashtriya Arogya Nidhi (RAN)',
    shortName: 'NPRD / RAN',
    coverageType: 'Tertiary hospital treatment & rare-disease financial support via Centres of Excellence',
    doesDisabilityAutoQualify: false,
    autoQualifyNote:
      'Having a Disability Certificate (including for blood disorders or muscular dystrophy) does NOT guarantee automatic drug funding. Clinical evaluation at a notified Centre of Excellence (CoE) or BPL tertiary referral under RAN is required.',
    eligibilityBasis:
      'Patients clinically diagnosed with notified rare disease groups evaluated by a designated Centre of Excellence (NPRD), or indigent/BPL patients requiring life-saving tertiary treatment at notified government hospitals (RAN).',
    benefitsSummary:
      'Treatment assistance routed directly to designated Centres of Excellence / government hospitals per active MoHFW disease-group and financial guidelines (verify exact approved caps and crowdfunding linkage on rarediseases.mohfw.gov.in).',
    enrolmentRoute:
      'Clinical referral to a notified Centre of Excellence (listed on rarediseases.mohfw.gov.in) or application through the Medical Superintendent of a notified government tertiary hospital.',
    exclusions:
      'Private hospital care outside CoE/RAN sanction, non-notified conditions, or direct cash payouts to individuals.',
    portability:
      'Patients from any state may be clinically referred to a notified Centre of Excellence under NPRD.',
    grievanceRoute:
      'Centre of Excellence Nodal Officer, MoHFW Rare Disease Cell (rarediseases.mohfw.gov.in), or CPGRAMS (pgportal.gov.in).',
    issuingAuthority: 'Ministry of Health & Family Welfare (MoHFW), Government of India',
    officialSourceUrl: 'https://rarediseases.mohfw.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: '2021-03-30',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    existingGuideRoute: null,
    existingGuideLabel: null,
    translations: {
      hi: {
        name: 'राष्ट्रीय दुर्लभ रोग नीति (NPRD) एवं राष्ट्रीय आरोग्य निधि (RAN)',
        benefitsSummary:
          'नामित उत्कृष्टता केंद्रों (CoE) और सरकारी तृतीयक अस्पतालों के माध्यम से दुर्लभ रोग व गंभीर उपचार सहायता।',
      },
    },
  },
]);

export const PUBLIC_HEALTH_SCHEME_RULES = Object.freeze([
  {
    id: 'rule-certification-not-insurance',
    schemeId: 'certification-vs-insurance',
    category: 'certification_vs_insurance',
    title: 'UDID / Disability Certificate Is Statutory Identity—Not Health Insurance',
    summary:
      'A UDID Card or RPwD Disability Certificate (>=40% benchmark or otherwise) establishes disability status under the RPwD Act, 2016, but does not by itself enrol a citizen into AB-PMJAY, ESIC, CGHS, or State health assurance schemes.',
    plainLanguage:
      'Having a UDID card or Disability Certificate does not automatically give you free health insurance. You must still meet the separate eligibility rules of each health scheme (income/ration/SECC list, 4 National Trust disabilities for Niramaya, or ESIC/CGHS work linkage).',
    status: 'active',
    issuingAuthority: 'DEPwD & National Health Authority (Statutory Framework)',
    officialSourceUrl: 'https://www.swavlambancard.gov.in/',
    grievanceUrl: 'https://ccdisabilities.nic.in/',
    publicationDate: '2016-12-27',
    effectiveDate: '2017-04-19',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'यूडीआईडी / दिव्यांगता प्रमाणपत्र पहचान है—स्वास्थ्य बीमा नहीं',
        plainLanguage:
          'यूडीआईडी कार्ड या दिव्यांगता प्रमाणपत्र होने से स्वास्थ्य बीमा अपने आप नहीं मिलता। हर योजना (PM-JAY, निरामया, राज्य योजना, ESIC/CGHS) की अपनी अलग पात्रता शर्तें पूरी करनी होती हैं।',
      },
      bn: {
        title: 'ইউডিআইডি / প্রতিবন্ধী শংসাপত্র পরিচয়পত্র—স্বাস্থ্য বিমা নয়',
        plainLanguage:
          'ইউডিআইডি কার্ড বা প্রতিবন্ধী শংসাপত্র থাকলেই স্বয়ংক্রিয়ভাবে স্বাস্থ্য বিমা পাওয়া যায় না। প্রতিটি প্রকল্পের আলাদা যোগ্যতার নিয়ম পূরণ করতে হয়।',
      },
      ta: {
        title: 'UDID / மாற்றுத்திறனாளி சான்றிதழ் அடையாள ஆவணம் மட்டுமே—மருத்துவக் காப்பீடு அல்ல',
        plainLanguage:
          'UDID அட்டை வைத்திருப்பதால் மட்டுமே இலவச மருத்துவக் காப்பீடு தானாகக் கிடைக்காது. ஒவ்வொரு திட்டத்திற்கும் தனித்தனி தகுதி விதிகள் உள்ளன.',
      },
    },
  },
  {
    id: 'rule-pmjay-eligibility-exclusions',
    schemeId: 'ab-pmjay',
    category: 'eligibility',
    title: 'AB-PMJAY Family Eligibility, Inpatient Scope & OPD Exclusion',
    summary:
      'AB-PMJAY provides cashless inpatient hospitalisation up to ₹5,00,000 per eligible family per year based on SECC 2011 / state-notified family lists (plus notified 70+ senior expansion). Standalone OPD visits and outpatient therapies are excluded.',
    plainLanguage:
      'Ayushman Bharat covers hospital admission (inpatient treatment) up to ₹5 lakh/year only if your family is in the official SECC/state list (or eligible 70+ senior category). It does not pay for routine outpatient visits or regular OPD therapy sessions.',
    status: 'active',
    issuingAuthority: 'National Health Authority (NHA), MoHFW, Government of India',
    officialSourceUrl: 'https://pmjay.gov.in/',
    grievanceUrl: 'https://grievance.pmjay.gov.in/',
    publicationDate: null,
    effectiveDate: '2018-09-23',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'AB-PMJAY पात्रता, भर्ती कवरेज और ओपीडी अपवाद',
        plainLanguage:
          'आयुष्मान भारत केवल पात्र परिवारों (या अधिसूचित 70+ वरिष्ठों) के लिए अस्पताल में भर्ती होने पर ₹5 लाख/वर्ष तक कैशलेस कवर देता है। सामान्य ओपीडी जांच या नियमित थेरेपी इसमें शामिल नहीं हैं।',
      },
    },
  },
  {
    id: 'rule-pmjay-portability-grievance',
    schemeId: 'ab-pmjay',
    category: 'portability',
    title: 'AB-PMJAY National Portability & Denial Grievance Escalation',
    summary:
      'Eligible PM-JAY beneficiaries can seek cashless inpatient treatment at any empanelled hospital across participating states under national portability. Denials or overcharging can be escalated via the hospital Ayushman Mitra, 14555 helpline, or grievance.pmjay.gov.in.',
    plainLanguage:
      'You can use your verified Ayushman Card at empanelled hospitals in other participating states. If a hospital denies cashless care or demands extra money, ask the Ayushman Mitra for a written reason and complain at grievance.pmjay.gov.in or 14555.',
    status: 'active',
    issuingAuthority: 'National Health Authority (NHA), MoHFW, Government of India',
    officialSourceUrl: 'https://hospitals.pmjay.gov.in/',
    grievanceUrl: 'https://grievance.pmjay.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'AB-PMJAY राष्ट्रीय पोर्टेबिलिटी और शिकायत निवारण',
        plainLanguage:
          'पात्र आयुष्मान कार्ड धारक भाग लेने वाले राज्यों के सूचीबद्ध अस्पतालों में इलाज करा सकते हैं। कैशलेस से मना करने या अतिरिक्त शुल्क मांगने पर 14555 या grievance.pmjay.gov.in पर शिकायत करें।',
      },
    },
  },
  {
    id: 'rule-niramaya-scope-and-exclusions',
    schemeId: 'niramaya',
    category: 'exclusions',
    title: 'Niramaya Covers Only 4 National Trust Disabilities & Operates by Reimbursement',
    summary:
      'Niramaya provides up to ₹1,00,000/year health cover strictly for Autism, Cerebral Palsy, Intellectual Disability, and Multiple Disabilities under the National Trust Act, 1999. Claims are reimbursement-based (not cashless at counters) within category sub-limits.',
    plainLanguage:
      'Niramaya covers OPD medicines, dental, therapies, and hospitalisation up to ₹1 lakh/year—but ONLY for Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities, and you pay first then claim reimbursement with original bills.',
    status: 'active',
    issuingAuthority: 'The National Trust, Ministry of Social Justice & Empowerment, GoI',
    officialSourceUrl: 'https://thenationaltrust.gov.in/content/scheme/niramaya.php',
    grievanceUrl: 'https://www.mediassisttpa.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'निरामया केवल 4 नेशनल ट्रस्ट दिव्यांगताओं के लिए (प्रतिपूर्ति आधारित)',
        plainLanguage:
          'निरामया केवल ऑटिज़्म, सेरेब्रल पाल्सी, बौद्धिक दिव्यांगता और बहु-दिव्यांगता के लिए ₹1 लाख/वर्ष तक कवर देता है, और यह कैशलेस नहीं बल्कि मूल बिलों पर प्रतिपूर्ति (reimbursement) योजना है।',
      },
    },
  },
  {
    id: 'rule-adip-assistive-devices',
    schemeId: 'adip',
    category: 'benefits',
    title: 'ADIP Assistive Devices, Income Thresholds & Cooling Periods',
    summary:
      'Under DEPwD’s ADIP scheme, citizens with >=40% certified disability meeting active monthly income ceilings receive aids/appliances via ALIMCO, National Institutes, CRCs, or DDRCs. Private retail purchases are not reimbursed and repeat-issue intervals apply.',
    plainLanguage:
      'ADIP provides wheelchairs, hearing aids, prosthetics, and low-vision/Braille kits through approved government agencies/camps—only if you have >=40% disability certification AND meet the income limit. Buying privately first is not reimbursed.',
    status: 'active',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD), GoI',
    officialSourceUrl: 'https://disabilityaffairs.gov.in/content/page/adip.php',
    grievanceUrl: 'https://ccdisabilities.nic.in/',
    publicationDate: null,
    effectiveDate: '2022-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'ADIP सहायक उपकरण, आय सीमा और पुनर्प्राप्ति अंतराल',
        plainLanguage:
          '40%+ दिव्यांगता और निर्धारित आय सीमा पूरी करने पर ALIMCO, CRC या DDRC के माध्यम से सहायक उपकरण मिलते हैं। निजी दुकान से खरीदकर बिल की प्रतिपूर्ति नहीं मिलती।',
      },
    },
  },
  {
    id: 'rule-nhm-free-drugs-diagnostics-rbsk',
    schemeId: 'nhm-free-care',
    category: 'benefits',
    title: 'Public Hospital Free Drugs, Diagnostics & RBSK DEICs (Subject to Tier & Stock)',
    summary:
      'Government hospitals provide free essential medicines (State EDL / NHM FDSI) and notified diagnostic tests per facility tier, and RBSK DEICs provide multi-disciplinary child therapy (0–6 years). Policy listing does not confirm live daily counter stock.',
    plainLanguage:
      'You do not need an insurance card to receive free medicines, lab tests, or child DEIC therapy at government hospitals, though available medicines and specialists vary by hospital tier and daily stock.',
    status: 'active',
    issuingAuthority: 'Ministry of Health & Family Welfare (MoHFW) — NHM & RBSK',
    officialSourceUrl: 'https://nhm.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'सरकारी अस्पताल निःशुल्क दवा, जांच और RBSK-DEIC (अस्पताल स्तर के अनुसार)',
        plainLanguage:
          'सरकारी अस्पतालों में निःशुल्क दवा, जांच और बच्चों की DEIC थेरेपी के लिए बीमा कार्ड अनिवार्य नहीं है, लेकिन उपलब्धता अस्पताल के स्तर और दैनिक स्टॉक पर निर्भर करती है।',
      },
    },
  },
  {
    id: 'rule-esic-cghs-dependency',
    schemeId: 'esic-cghs',
    category: 'enrolment',
    title: 'ESIC & CGHS Require Employment/Contributory Status (Not Disability Alone)',
    summary:
      'ESIC and CGHS cover insured workers, Central Government employees/pensioners, and eligible dependents; certified permanent disability may preserve dependent coverage beyond standard age limits only where statutory family/service eligibility exists.',
    plainLanguage:
      'ESIC and CGHS are linked to covered employment or Central Government service/pension. Disability alone never gives ESIC/CGHS access unless the parent/spouse/worker is already covered.',
    status: 'active',
    issuingAuthority: 'ESIC & Central Government Health Scheme (MoHFW / MoLE)',
    officialSourceUrl: 'https://www.esic.gov.in/',
    grievanceUrl: 'https://cghs.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'ESIC और CGHS के लिए रोजगार/सेवा पात्रता आवश्यक (केवल दिव्यांगता पर्याप्त नहीं)',
        plainLanguage:
          'ESIC और CGHS का लाभ केवल बीमित कर्मचारी या केंद्र सरकार सेवा/पेंशन से जुड़े परिवारों को मिलता है। केवल दिव्यांगता प्रमाणपत्र से ये योजनाएं लागू नहीं होतीं।',
      },
    },
  },
  {
    id: 'rule-legacy-rsby-schis-expired',
    schemeId: 'ab-pmjay',
    category: 'enrolment',
    title: 'Legacy RSBY & Pre-2018 SCHIS Cards Are Expired / Subsumed into AB-PMJAY',
    summary:
      'The earlier Rashtriya Swasthya Bima Yojana (RSBY) and standalone Senior Citizen Health Insurance Scheme (SCHIS) have been subsumed into AB-PMJAY; legacy RSBY cards are expired and cannot be used without verifying current AB-PMJAY / SHA eligibility.',
    plainLanguage:
      'Old RSBY health cards are expired and replaced by Ayushman Bharat PM-JAY or state health schemes. Always verify your current household card on beneficiary.nha.gov.in or your State Health Agency portal.',
    status: 'expired',
    issuingAuthority: 'Ministry of Health & Family Welfare / National Health Authority',
    officialSourceUrl: 'https://pmjay.gov.in/',
    grievanceUrl: 'https://grievance.pmjay.gov.in/',
    publicationDate: null,
    effectiveDate: '2018-09-23',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    translations: {
      hi: {
        title: 'पुराने RSBY और 2018-पूर्व SCHIS कार्ड समाप्त (AB-PMJAY में समाहित)',
        plainLanguage:
          'पुराने RSBY स्मार्ट कार्ड अब समाप्त हो चुके हैं। वर्तमान पात्रता की जांच beneficiary.nha.gov.in या राज्य स्वास्थ्य एजेंसी पोर्टल पर करें।',
      },
    },
  },
  {
    id: 'rule-adip-camp-windows-paused',
    schemeId: 'adip',
    category: 'enrolment',
    title: 'District ADIP Assessment Camps Between Official Schedules Are Paused',
    summary:
      'ADIP assessment camps run on district-notified schedules coordinated by ALIMCO, DDRCs, and District Administration; walk-in camp slots are paused between notified schedules and must be confirmed with the implementing agency.',
    plainLanguage:
      'ADIP camp dates are announced district by district. Between official camp windows, local camp registration is paused—confirm active dates with your nearest DDRC, CRC, or National Institute.',
    status: 'paused',
    issuingAuthority: 'DEPwD / ALIMCO / District Disability Rehabilitation Centres',
    officialSourceUrl: 'https://disabilityaffairs.gov.in/content/page/adip.php',
    grievanceUrl: 'https://ccdisabilities.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'rule-live-facility-stock-unavailable',
    schemeId: 'nhm-free-care',
    category: 'benefits',
    title: 'Live Hospital Bed Vacancy, Therapy Slots & Counter Medicine Stock Are Unavailable Here',
    summary:
      'This informational guide cannot verify real-time hospital bed availability, DEIC therapist rosters, empanelled private clinic waitlists, or daily pharmacy counter drug stocks.',
    plainLanguage:
      'Real-time hospital bed availability, live medicine stock, and today’s therapist slots are unavailable in this guide. Call the hospital helpdesk, Ayushman Mitra, or State Health Helpline (104) before travelling.',
    status: 'unavailable',
    issuingAuthority: 'Civic Help Setu Data Scope Disclosure (MoHFW / NHA Live Facility Verification Required)',
    officialSourceUrl: 'https://hospitals.pmjay.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'rule-niramaya-policy-year-alt-caps',
    schemeId: 'niramaya',
    category: 'benefits',
    title: 'Niramaya Current Policy-Year Alternative Medicine & Transport Caps (Unverified Pending Circular)',
    summary:
      'Exact current policy-year sub-limits for alternative medicine, transportation allowances, and any revised TPA mailing addresses require checking the active National Trust circular before claiming.',
    plainLanguage:
      'Current-year Niramaya sub-limits for transport and alternative medicine are awaiting verification against the latest circular—check thenationaltrust.gov.in before mailing original bills.',
    status: 'awaiting_verification',
    issuingAuthority: 'The National Trust, Ministry of Social Justice & Empowerment, GoI',
    officialSourceUrl: 'https://thenationaltrust.gov.in/content/scheme/niramaya.php',
    grievanceUrl: 'https://www.mediassisttpa.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
  },
]);

export const STATE_IMPLEMENTATION_RECORDS = Object.freeze([
  {
    id: 'state-tn-cmchis-pmjay',
    stateName: 'Tamil Nadu',
    schemeName: 'Chief Minister’s Comprehensive Health Insurance Scheme (CMCHIS) + AB-PMJAY & TNMSC Free Drugs',
    implementationModel: 'Converged State + AB-PMJAY Assurance & Dedicated Differently Abled Welfare Department',
    eligibilityDifference:
      'CMCHIS applies Tamil Nadu family ration-card and annual income criteria alongside AB-PMJAY SECC lists; separate state medical/assistive grants operate through the Welfare of Differently Abled Persons Department.',
    portabilityNote:
      'AB-PMJAY-eligible beneficiaries have national portability across participating states; state-specific CMCHIS top-up packages follow Tamil Nadu SHA empanelment rules.',
    grievanceRoute:
      'CMCHIS Grievance Cell / Helpline on cmchistn.com, TNMSC / State Health Helpline 104, and State Commissioner for Welfare of Differently Abled.',
    issuingAuthority: 'Tamil Nadu Health Systems Project (CMCHIS) & Tamil Nadu Medical Services Corporation (TNMSC)',
    officialSourceUrl: 'https://www.cmchistn.com/',
    secondarySourceUrl: 'https://tnmsc.tn.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Tamil Nadu'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'Tamil Nadu runs CMCHIS alongside AB-PMJAY using state ration/income criteria, plus TNMSC free medicines at government hospitals. Verify whether your family card falls under CMCHIS or PM-JAY before admission.',
  },
  {
    id: 'state-kl-kasp-kmscl',
    stateName: 'Kerala',
    schemeName: 'Karunya Arogya Suraksha Padhathi (KASP) + AB-PMJAY & KMSCL Free Medicines',
    implementationModel: 'Converged State Health Agency (SHA Kerala) + KMSCL Public Hospital Supply',
    eligibilityDifference:
      'KASP integrates eligible state beneficiary lists with AB-PMJAY inpatient coverage; non-KASP families needing critical care may check separate Karunya Benevolent Fund / Social Justice disability support rules on official state portals.',
    portabilityNote:
      'Eligible KASP/PM-JAY beneficiaries can use national PM-JAY portability at empanelled hospitals; state-funded benevolent/social justice schemes apply only within Kerala rules.',
    grievanceRoute:
      'State Health Agency Kerala (sha.kerala.gov.in), Kerala Social Justice Dept (sjd.kerala.gov.in), and Health Helpline 1056 / 104.',
    issuingAuthority: 'State Health Agency (SHA) Kerala & Kerala Medical Services Corporation Ltd. (KMSCL)',
    officialSourceUrl: 'https://sha.kerala.gov.in/',
    secondarySourceUrl: 'https://kmscl.kerala.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Kerala'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'Kerala integrates AB-PMJAY with KASP via sha.kerala.gov.in and supplies free essential drugs through KMSCL at government hospitals. Social Justice disability support has separate eligibility.',
  },
  {
    id: 'state-mh-mjpjay-pmjay',
    stateName: 'Maharashtra',
    schemeName: 'Mahatma Jyotirao Phule Jan Arogya Yojana (MJPJAY) + AB-PMJAY',
    implementationModel: 'Co-implemented State Assurance + AB-PMJAY & Public Health Free Care',
    eligibilityDifference:
      'MJPJAY covers eligible Maharashtra ration-card/domicile categories alongside AB-PMJAY SECC lists (verify current state GR on jeevandayee.gov.in for expanded family coverage rules and co-pay/category conditions).',
    portabilityNote:
      'AB-PMJAY component supports national portability; MJPJAY state-specific categories are valid primarily at MJPJAY-empanelled hospitals in Maharashtra.',
    grievanceRoute:
      'State Health Assurance Society (jeevandayee.gov.in), Maharashtra Grievance Portal (grievances.maharashtra.gov.in), and Helpline 104.',
    issuingAuthority: 'State Health Assurance Society, Public Health Department, Govt. of Maharashtra',
    officialSourceUrl: 'https://www.jeevandayee.gov.in/',
    secondarySourceUrl: 'https://arogya.maharashtra.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Maharashtra'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'Maharashtra co-implements MJPJAY with AB-PMJAY. Check jeevandayee.gov.in for active Maharashtra ration/domicile rules before assuming national portability.',
  },
  {
    id: 'state-ka-ab-ark',
    stateName: 'Karnataka',
    schemeName: 'Ayushman Bharat – Arogya Karnataka (AB-ArK)',
    implementationModel: 'Co-branded State + PM-JAY Assurance with Public-Hospital Referral Norms',
    eligibilityDifference:
      'Covers BPL/SECC categories with cashless care and APL residents under notified co-payment/percentage sharing norms; non-emergency private tertiary care often requires referral from a public hospital.',
    portabilityNote:
      'Eligible SECC/PM-JAY families have national portability; Karnataka APL state entitlement rules do not automatically extend outside Karnataka.',
    grievanceRoute:
      'Suvarna Arogya Suraksha Trust (arogya.karnataka.gov.in), State Helpline 104, and State Commissioner for Persons with Disabilities.',
    issuingAuthority: 'Suvarna Arogya Suraksha Trust, Govt. of Karnataka',
    officialSourceUrl: 'https://arogya.karnataka.gov.in/',
    secondarySourceUrl: null,
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Karnataka'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'Karnataka combines AB-PMJAY and Arogya Karnataka. BPL and APL categories have different coverage/co-pay rules, and non-emergency private care generally needs a government hospital referral.',
  },
  {
    id: 'state-rj-maa-mndy',
    stateName: 'Rajasthan',
    schemeName: 'Mukhyamantri Ayushman Arogya Yojana (MAA) & MNDY Free Medicines',
    implementationModel: 'Converged State Assurance + Free DDC Essential Medicines (RMSCL)',
    eligibilityDifference:
      'Covers NFSA/SECC/socio-economic/free categories and paid-registration categories per Rajasthan SHA rules, alongside Mukhyamantri Nishulk Dava Yojana (MNDY) free medicines at government Drug Distribution Centres.',
    portabilityNote:
      'PM-JAY-eligible households retain national portability; Rajasthan state-enrolled paid/non-SECC categories are valid within Rajasthan-empanelled network rules.',
    grievanceRoute:
      'Rajasthan State Health Assurance Agency (maa.rajasthan.gov.in), Rajasthan Sampark (181), and Health Helpline 104.',
    issuingAuthority: 'Rajasthan State Health Assurance Agency & RMSCL, Govt. of Rajasthan',
    officialSourceUrl: 'https://maa.rajasthan.gov.in/',
    secondarySourceUrl: 'https://rmsc.health.rajasthan.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Rajasthan'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'Rajasthan provides inpatient assurance via MAA (converged with PM-JAY) and free outpatient essential medicines at government hospital DDCs under MNDY.',
  },
  {
    id: 'state-wb-swasthya-sathi',
    stateName: 'West Bengal',
    schemeName: 'Swasthya Sathi (Standalone State Health Assurance Scheme)',
    implementationModel: 'Independent State-Funded Scheme (Separate from AB-PMJAY)',
    eligibilityDifference:
      'West Bengal operates Swasthya Sathi independently of AB-PMJAY; coverage applies to enrolled Swasthya Sathi families at empanelled hospitals under state rules rather than central PM-JAY beneficiary lists.',
    portabilityNote:
      'Not integrated with AB-PMJAY national portability; check swasthyasathi.gov.in for empanelled hospital coverage (including select notified out-of-state empanelled centres).',
    grievanceRoute:
      'Swasthya Sathi Grievance Desk on swasthyasathi.gov.in and State Health Department channels.',
    issuingAuthority: 'Department of Health & Family Welfare, Government of West Bengal',
    officialSourceUrl: 'https://swasthyasathi.gov.in/',
    secondarySourceUrl: null,
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('West Bengal'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'West Bengal runs Swasthya Sathi separately from Ayushman Bharat PM-JAY. An AB-PMJAY card and Swasthya Sathi card are different and follow separate hospital empanelment lists.',
  },
  {
    id: 'state-dl-free-drugs-and-assurance-status',
    stateName: 'Delhi',
    schemeName: 'Delhi Govt Hospital & Mohalla Clinic Free Essential Drugs + Unverified State Assurance Add-Ons',
    implementationModel: 'Active State Public Hospital Free Care; State Assurance / PM-JAY Rollout Status Awaiting Verification',
    eligibilityDifference:
      'Free essential medicines and diagnostics are available at Delhi Government hospitals and Mohalla Clinics (central hospitals like AIIMS/Safdarjung follow central formularies). State-level AB-PMJAY rollout/Delhi Arogya Kosh disability eligibility add-ons require live portal verification.',
    portabilityNote:
      'Delhi Govt free OPD care is local to Delhi facilities; confirm active Delhi health-assurance rollout status on health.delhi.gov.in before assuming PM-JAY card usage in Delhi state schemes.',
    grievanceRoute:
      'Delhi Public Grievance Monitoring System (pgms.delhi.gov.in) and Delhi Health Helpline 1031.',
    issuingAuthority: 'Directorate General of Health Services (DGHS), Govt. of NCT of Delhi',
    officialSourceUrl: 'https://health.delhi.gov.in/',
    secondarySourceUrl: 'https://pgms.delhi.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Delhi'),
    lastVerifiedAt: '2026-12-19',
    status: 'awaiting_verification',
    plainLanguage:
      'Delhi government hospitals and Mohalla Clinics provide free essential medicines (active), while current Delhi-specific AB-PMJAY / state health-assurance rollout rules are marked awaiting verification—check health.delhi.gov.in directly.',
  },
  {
    id: 'state-od-niramaya-and-convergence',
    stateName: 'Odisha',
    schemeName: 'OSMCL Niramaya Free Drugs (Active) & State Health Assurance Convergence Rules (Awaiting Verification)',
    implementationModel: 'Active State Free Essential Drugs; Converged Health Assurance Disability Riders Pending Check',
    eligibilityDifference:
      'Odisha provides free essential medicines via OSMCL Niramaya at government hospitals (active). Updated state health-assurance convergence circulars between state assurance and AB-PMJAY require confirmation on health.odisha.gov.in.',
    portabilityNote:
      'Check health.odisha.gov.in and pmjay.gov.in for live empanelment and out-of-state portability terms under current convergence orders.',
    grievanceRoute:
      'Health & Family Welfare Dept Odisha (health.odisha.gov.in) and Helpline 104.',
    issuingAuthority: 'Health & Family Welfare Department & OSMCL, Government of Odisha',
    officialSourceUrl: 'https://health.odisha.gov.in/',
    secondarySourceUrl: 'https://osmcl.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Odisha'),
    lastVerifiedAt: '2026-12-19',
    status: 'awaiting_verification',
    plainLanguage:
      'Free government-hospital medicines under OSMCL are active, while updated Odisha state health-assurance / PM-JAY convergence circulars are flagged awaiting verification on health.odisha.gov.in.',
  },
  {
    id: 'state-up-pmjay-upmscl',
    stateName: 'Uttar Pradesh',
    schemeName: 'AB-PMJAY (SACHIS) & UPMSCL Free Essential Medicine Supply',
    implementationModel: 'AB-PMJAY Implementation via SACHIS + UPMSCL Public Hospital Free Medicines',
    eligibilityDifference:
      'Inpatient health assurance follows AB-PMJAY / state-notified Antyodaya and labour categories; UDID disability certification alone does not qualify a household without SECC/notified category eligibility.',
    portabilityNote:
      'AB-PMJAY portability applies at empanelled hospitals nationwide; UPMSCL free OPD drugs apply at Uttar Pradesh government hospitals.',
    grievanceRoute:
      'PM-JAY Grievance Portal (grievance.pmjay.gov.in), Jan Sunwai UP (jansunwai.up.nic.in), and Health Helpline 104.',
    issuingAuthority: 'State Agency for Comprehensive Health & Integrated Services (SACHIS) & UPMSCL, Govt. of UP',
    officialSourceUrl: 'https://uphealth.up.gov.in/',
    secondarySourceUrl: 'https://upmscl.up.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Uttar Pradesh'),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
    plainLanguage:
      'Uttar Pradesh implements AB-PMJAY via SACHIS alongside free public-hospital medicines via UPMSCL. Having a UDID card does not add automatic PM-JAY eligibility without household listing.',
  },
]);

export const GRIEVANCE_ROUTES = Object.freeze([
  {
    id: 'grievance-pmjay-denial',
    issueType: 'Cashless denial, pre-authorisation rejection, or extra billing under AB-PMJAY',
    firstStep: 'Request written rejection/query details from the empanelled hospital Ayushman Mitra desk.',
    officialPortalLabel: 'PM-JAY Grievance Redressal Portal (NHA)',
    officialSourceUrl: 'https://grievance.pmjay.gov.in/',
    helplineOrDesk: '14555 (National Health Authority Helpline) / State Health Agency (SHA)',
    issuingAuthority: 'National Health Authority (NHA)',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
  },
  {
    id: 'grievance-niramaya-claim',
    issueType: 'Niramaya enrolment, renewal, or reimbursement claim delay/rejection',
    firstStep: 'Keep scanned copies of Claim Form Part A, original receipt logs, and TPA query letters.',
    officialPortalLabel: 'Medi Assist TPA / National Trust Portal',
    officialSourceUrl: 'https://thenationaltrust.gov.in/content/scheme/niramaya.php',
    helplineOrDesk: 'Appointed TPA desk (mediassisttpa.in) / National Trust LLC / CPGRAMS (pgportal.gov.in)',
    issuingAuthority: 'The National Trust & Appointed TPA',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
  },
  {
    id: 'grievance-udid-certification',
    issueType: 'UDID application delay, disability percentage dispute, or Medical Board appeal',
    firstStep: 'Follow Civic Help Setu UDID Appeal Preparation checklist before approaching the State Appellate Medical Authority.',
    officialPortalLabel: 'Swavlamban UDID Portal & CCPD',
    officialSourceUrl: 'https://www.swavlambancard.gov.in/',
    helplineOrDesk: 'State Commissioner for Persons with Disabilities / Chief Commissioner (ccdisabilities.nic.in)',
    issuingAuthority: 'DEPwD / Chief Commissioner for Persons with Disabilities',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
  },
  {
    id: 'grievance-public-hospital-care',
    issueType: 'Free medicine stock-out, diagnostic refusal, or physical/communication barrier at government hospital',
    firstStep: 'Escalate to the Hospital Medical Superintendent / Rogi Kalyan Samiti counter with date and OPD slip details (never share private PII publicly).',
    officialPortalLabel: 'CPGRAMS (Centralised Public Grievance Portal)',
    officialSourceUrl: 'https://pgportal.gov.in/',
    helplineOrDesk: 'State Health Helpline (104) / State Health Dept Portal / CPGRAMS',
    issuingAuthority: 'DARPG & Ministry of Health & Family Welfare',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    status: 'active',
  },
]);

export const ENTITLEMENT_PREPARATION_CHECKLIST = Object.freeze([
  {
    id: 'separate_udid_and_insurance',
    step: 'Confirm UDID/Disability Certificate status separately from health insurance eligibility',
    detail: 'Do not assume a UDID card alone grants cashless PM-JAY or State health cover; verify both independently.',
    required: true,
  },
  {
    id: 'verify_household_on_official_portal',
    step: 'Check household/beneficiary listing on beneficiary.nha.gov.in or your State Health Agency portal',
    detail: 'Never use third-party look-up websites or share OTPs with informal agents.',
    required: true,
  },
  {
    id: 'check_disability_category_match',
    step: 'Verify whether your certified condition falls under National Trust Niramaya (4 disabilities) or other schemes',
    detail: 'Autism, CP, Intellectual Disability, and Multiple Disabilities may qualify for Niramaya; other RPwD disabilities rely on PM-JAY, State schemes, ESIC/CGHS, ADIP, or public hospitals.',
    required: true,
  },
  {
    id: 'verify_empanelment_and_portability',
    step: 'Check hospital empanelment and out-of-state portability rules before admission',
    detail: 'Confirm with the hospital Ayushman Mitra or State Health Agency whether your specific card is active in that hospital and state.',
    required: false,
  },
  {
    id: 'prepare_grievance_log',
    step: 'Note written denial reasons and official reference IDs offline in case an appeal is needed',
    detail: 'Keep sensitive IDs (Aadhaar, full UDID number, bank details) out of public notes or share links.',
    required: false,
  },
]);
