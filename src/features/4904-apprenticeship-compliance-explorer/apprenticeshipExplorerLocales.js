/**
 * Multilingual UI strings (`en`, `hi`, `bn`, `ta`), plain-language explanations,
 * and contextual apprenticeship compliance glossary for Issue #4904:
 * Public Apprenticeship Employer Compliance and Training Quality Evidence Explorer.
 *
 * Official statutory notices remain in English and are flagged via
 * `getServiceFallbackStatus` from `src/utils/translationCoverage.js`.
 */

export const APPRENTICESHIP_EXPLORER_LOCALES = {
  en: {
    title: 'Public Apprenticeship Employer Compliance & Training Quality Evidence Explorer',
    subtitle:
      'Inspect separated public apprenticeship programme facts and employer training disclosures with field-level sources, verification statuses, official guidance comparisons, notice changes, and non-accusatory discrepancy reporting.',
    plainToggle: 'Plain Language',
    standardLabel: 'Standard',
    lowBandwidth: 'Low-Bandwidth Mode',
    standardView: 'Standard View',
    offlineBanner:
      'Offline / low-bandwidth mode active: using embedded verified programme snapshots. Private checklist ticks stay on your device.',
    tabs: {
      opportunities: '1. Opportunity Evidence (6 Fields)',
      compare: '2. Compare vs. Official Guidance',
      notices: '3. Notice & Eligibility Changes',
      checklist: '4. Pre-Joining Checklist & Packet',
      reports: '5. Discrepancy Reporting & Audit',
    },
    originBadges: {
      registry_fact: 'Public Registry Fact',
      employer_claim: 'Employer Claim (Unverified)',
      missing_disclosure: 'Missing Disclosure',
    },
    verificationBadges: {
      registry_verified: 'Regulator-Verified Record',
      partially_corroborated: 'Partially Corroborated',
      employer_claimed_unverified: 'Employer Claim — NOT Regulator-Confirmed',
      discrepancy_flagged: 'Mismatch vs. Official Guidance',
      missing_disclosure: 'Not Disclosed',
      stale_record: 'Stale / Broken Source — Re-verify',
      conflicting_records: 'Conflicting Official Records',
    },
  },
  hi: {
    title: 'सार्वजनिक प्रशिक्षुता नियोक्ता अनुपालन और प्रशिक्षण गुणवत्ता साक्ष्य एक्सप्लोरर',
    subtitle:
      'सार्वजनिक प्रशिक्षुता कार्यक्रम अभिलेखों और नियोक्ता प्रकटीकरणों को अलग-अलग फ़ील्ड, स्रोत, सत्यापन स्थिति, आधिकारिक मार्गदर्शन तुलना और सूचना परिवर्तनों के साथ जांचें।',
    plainToggle: 'सरल भाषा',
    standardLabel: 'मानक',
    lowBandwidth: 'लो-बैंडविड्थ मोड',
    standardView: 'सामान्य दृश्य',
    offlineBanner:
      'ऑफ़लाइन / लो-बैंडविड्थ मोड सक्रिय: एम्बेडेड सत्यापित कार्यक्रम स्नैपशॉट दिखाए जा रहे हैं। आपकी निजी चेकलिस्ट आपके डिवाइस पर ही रहती है।',
    tabs: {
      opportunities: '1. अवसर साक्ष्य (6 अलग फ़ील्ड)',
      compare: '2. आधिकारिक मार्गदर्शन से तुलना',
      notices: '3. सूचना व पात्रता परिवर्तन',
      checklist: '4. ज्वाइनिंग पूर्व चेकलिस्ट व पैकेट',
      reports: '5. विसंगति रिपोर्ट व ऑडिट कतार',
    },
    originBadges: {
      registry_fact: 'सरकारी रजिस्ट्री तथ्य',
      employer_claim: 'नियोक्ता दावा (असत्यापित)',
      missing_disclosure: 'प्रकटीकरण अनुपस्थित',
    },
    verificationBadges: {
      registry_verified: 'नियामक-सत्यापित अभिलेख',
      partially_corroborated: 'आंशिक रूप से पुष्ट',
      employer_claimed_unverified: 'नियोक्ता दावा — नियामक-पुष्ट नहीं',
      discrepancy_flagged: 'आधिकारिक नियम से अंतर',
      missing_disclosure: 'प्रकट नहीं किया गया',
      stale_record: 'पुरानी / टूटी कड़ी — पुनः जांचें',
      conflicting_records: 'परस्पर विरोधी अभिलेख',
    },
  },
  bn: {
    title: 'পাবলিক অ্যাপ্রেন্টিসশিপ নিয়োগকর্তা সম্মতি ও প্রশিক্ষণ মান প্রমাণ এক্সপ্লোরার',
    subtitle:
      'সরকারি অ্যাপ্রেন্টিসশিপ রেকর্ড এবং নিয়োগকর্তার ঘোষণা প্রতিটি ক্ষেত্রের উৎস, যাচাইকরণ অবস্থা, সরকারি নির্দেশিকা তুলনা ও বিজ্ঞপ্তি পরিবর্তনসহ দেখুন।',
    plainToggle: 'সহজ ভাষা',
    standardLabel: 'মান',
    lowBandwidth: 'লো-ব্যান্ডউইথ মোড',
    standardView: 'সাধারণ দৃশ্য',
    offlineBanner:
      'অফলাইন / লো-ব্যান্ডউইথ মোড সক্রিয়: সংরক্ষিত যাচাইকৃত স্ন্যাপশট দেখানো হচ্ছে। ব্যক্তিগত চেকলিস্ট আপনার ডিভাইসেই থাকে।',
    tabs: {
      opportunities: '১. সুযোগের প্রমাণ (৬টি পৃথক ক্ষেত্র)',
      compare: '২. সরকারি নির্দেশিকার সাথে তুলনা',
      notices: '৩. বিজ্ঞপ্তি ও যোগ্যতার পরিবর্তন',
      checklist: '৪. যোগদানের পূর্ব চেকলিস্ট ও নথি',
      reports: '৫. অসঙ্গতি প্রতিবেদন ও অডিট',
    },
    originBadges: {
      registry_fact: 'সরকারি রেজিস্ট্রি তথ্য',
      employer_claim: 'নিয়োগকর্তার দাবি (অযাচাইকৃত)',
      missing_disclosure: 'তথ্য অপ্রকাশিত',
    },
    verificationBadges: {
      registry_verified: 'নিয়ন্ত্রক-যাচাইকৃত রেকর্ড',
      partially_corroborated: 'আংশিক যাচাইকৃত',
      employer_claimed_unverified: 'নিয়োগকর্তার দাবি — নিয়ন্ত্রক-নিশ্চিত নয়',
      discrepancy_flagged: 'সরকারি নির্দেশিকার সাথে অমিল',
      missing_disclosure: 'প্রকাশিত হয়নি',
      stale_record: 'পুরনো / অকার্যকর লিঙ্ক — পুনরায় যাচাই করুন',
      conflicting_records: 'পরস্পরবিরোধী সরকারি রেকর্ড',
    },
  },
  ta: {
    title: 'பொது தொழில்பழகுநர் முதலாளி இணக்கம் மற்றும் பயிற்சித் தர ஆதார ஆய்வுக் கருவி',
    subtitle:
      'அரசு தொழில்பழகுநர் திட்டப் பதிவுகளையும் முதலாளி வெளியீடுகளையும் தனித்தனி புலங்கள், ஆதாரங்கள், சரிபார்ப்பு நிலை மற்றும் அதிகாரப்பூர்வ வழிகாட்டுதல் ஒப்பீட்டுடன் காண்க.',
    plainToggle: 'எளிய மொழி',
    standardLabel: 'வழக்கமான',
    lowBandwidth: 'குறைந்த அலைவரிசை நிலை',
    standardView: 'வழக்கமான பார்வை',
    offlineBanner:
      'ஆஃப்லைன் / குறைந்த அலைவரிசை நிலை: சேமிக்கப்பட்ட சரிபார்க்கப்பட்ட பதிவுகள் காட்டப்படுகின்றன. தனிப்பட்ட சரிபார்ப்பு பட்டியல் உங்கள் சாதனத்தில் மட்டுமே இருக்கும்.',
    tabs: {
      opportunities: '1. வாய்ப்பு ஆதாரம் (6 தனிப் புலங்கள்)',
      compare: '2. அரசு வழிகாட்டுதலுடன் ஒப்பீடு',
      notices: '3. அறிவிப்பு & தகுதி மாற்றங்கள்',
      checklist: '4. சேரும் முன் சரிபார்ப்புப் பட்டியல்',
      reports: '5. முரண்பாடு புகார் & தணிக்கை',
    },
    originBadges: {
      registry_fact: 'அரசுப் பதிவு உண்மை',
      employer_claim: 'முதலாளி உரிமைகோரல் (சரிபார்க்கப்படாதது)',
      missing_disclosure: 'வெளியீடு இல்லை',
    },
    verificationBadges: {
      registry_verified: 'ஒழுங்குமுறை-சரிபார்க்கப்பட்ட பதிவு',
      partially_corroborated: 'பகுதியளவு உறுதிப்படுத்தப்பட்டது',
      employer_claimed_unverified: 'முதலாளி உரிமைகோரல் — ஒழுங்குமுறை உறுதி இல்லை',
      discrepancy_flagged: 'அரசு வழிகாட்டுதலுடன் முரண்பாடு',
      missing_disclosure: 'வெளிப்படுத்தப்படவில்லை',
      stale_record: 'பழைய / செயலிழந்த இணைப்பு — மீண்டும் சரிபார்க்கவும்',
      conflicting_records: 'முரண்பட்ட அரசுப் பதிவுகள்',
    },
  },
};

export const APPRENTICESHIP_GLOSSARY = Object.freeze([
  {
    term: 'Designated vs. Optional Trade',
    plain:
      'Designated trades are notified under the Apprentices Act with fixed DGT syllabi and NCVT trade tests; Optional trades are employer-configured from NCVET/SSC curricula.',
  },
  {
    term: 'Registry Fact vs. Employer Claim',
    plain:
      'Registry facts come from public .gov.in/.nic.in portals and gazettes. Employer claims (such as promised mentor ratio or stipend top-up) are self-reported and are never regulator-confirmed until approved on the portal contract.',
  },
  {
    term: 'NAPS-2 DBT Split',
    plain:
      'Under NAPS-2, the employer pays its stipend share first and the central government share (25%, up to Rs. 1,500/month) goes directly to the apprentice bank account via DBT.',
  },
  {
    term: 'Basic Training vs. On-the-Job Training (OJT)',
    plain:
      'Freshers without prior ITI/vocational qualifications must receive structured Basic Training alongside OJT; ITI pass-outs in matching trades usually receive Basic Training exemption.',
  },
  {
    term: 'Apprenticeship Adviser / RDSDE',
    plain:
      'The statutory authority under the Apprentices Act, 1961 (Central RDSDE or State Apprenticeship Adviser) empowered to register establishments and hear contract disputes.',
  },
]);

export function getApprenticeshipExplorerLocale(languageCode) {
  return APPRENTICESHIP_EXPLORER_LOCALES[languageCode] || APPRENTICESHIP_EXPLORER_LOCALES.en;
}
