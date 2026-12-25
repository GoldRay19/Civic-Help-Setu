/**
 * Multilingual UI strings (`en`, `hi`, `bn`, `ta`), plain-language explanations,
 * and contextual terminology for Issue #4900:
 * Public Childcare Service Quality, Capacity and Inspection Record Explorer.
 *
 * Authoritative statutory texts remain in English and are flagged via
 * `getServiceFallbackStatus`.
 */

export const CHILDCARE_LOCALES = {
  en: {
    title: 'Public Childcare Service Quality, Capacity & Inspection Record Explorer',
    subtitle:
      'Compare publicly supported childcare and crèche facilities using verified capacity, age range, operating authority, accessibility, legally-published inspection records, and official complaint pathways.',
    plainToggle: 'Plain Language',
    standardLabel: 'Standard',
    lowBandwidth: 'Low-Bandwidth Mode',
    standardView: 'Standard View',
    offlineBanner:
      'Offline / low-bandwidth mode active: displaying embedded official snapshots. Drafts and comparison notes remain on your device only.',
    privacyBanner:
      'Zero child-level data: Children\'s names, photographs/videos, dates of birth, and individual attendance records are never collected, stored, or displayed.',
    sourceSeparationBanner:
      'Official .gov.in / .nic.in inspection & compliance findings are strictly separated from user-submitted, human-moderated community feedback.',
    tabs: {
      explorer: 'Facility Explorer & Compare',
      inspections: 'Inspection Records & Community Feedback',
      pathways: 'Responsible Authority & Concern Packet',
      feedback: 'Report Correction / Feedback & Audit Log',
    },
    filters: {
      state: 'State / UT',
      district: 'District',
      authorityLevel: 'Authority Level',
      facilityType: 'Facility Type',
      ageGroup: 'Age Range',
      accessibility: 'Accessibility Feature',
      freshness: 'Source Freshness',
      search: 'Search facility, scheme, city, or authority',
      reset: 'Reset Filters',
      all: 'All',
    },
    freshnessBadges: {
      current: 'Verified Current Source',
      changed: 'Updated / Superseded Notice',
      expired: 'Expired Window',
      stale: 'Stale Check — Re-verify',
      broken_link: 'Broken Official Link',
      unverified: 'Unverified Timestamp',
      conflicting: 'Conflicting Official Records',
      missing: 'Unpublished / Missing Online',
      unavailable: 'Service Unavailable',
    },
  },
  hi: {
    title: 'सार्वजनिक बाल देखभाल सेवा गुणवत्ता, क्षमता और निरीक्षण रिकॉर्ड एक्सप्लोरर',
    subtitle:
      'सत्यापित क्षमता, आयु सीमा, संचालन प्राधिकरण, सुगम्यता, प्रकाशित निरीक्षण सारांश और आधिकारिक शिकायत मार्गों के साथ सार्वजनिक बाल देखभाल केंद्रों की तुलना करें।',
    plainToggle: 'सरल भाषा',
    standardLabel: 'मानक',
    lowBandwidth: 'लो-बैंडविड्थ मोड',
    standardView: 'सामान्य दृश्य',
    offlineBanner:
      'ऑफ़लाइन / लो-बैंडविड्थ मोड सक्रिय: एम्बेडेड सत्यापित सरकारी स्नैपशॉट दिखाए जा रहे हैं। निजी नोट्स केवल आपके डिवाइस पर रहते हैं।',
    privacyBanner:
      'शून्य बाल-स्तरीय डेटा: बच्चों के नाम, फ़ोटो/वीडियो, जन्मतिथि या व्यक्तिगत उपस्थिति रजिस्टर कभी एकत्र या प्रदर्शित नहीं किए जाते।',
    sourceSeparationBanner:
      'आधिकारिक .gov.in / .nic.in निरीक्षण निष्कर्षों को उपयोगकर्ता द्वारा प्रस्तुत व मॉडरेट की गई सामुदायिक प्रतिक्रिया से सख्ती से अलग रखा गया है।',
    tabs: {
      explorer: 'केंद्र एक्सप्लोरर व तुलना',
      inspections: 'निरीक्षण रिकॉर्ड व सामुदायिक प्रतिक्रिया',
      pathways: 'जिम्मेदार प्राधिकरण व शिकायत पैकेट',
      feedback: 'सुधार रिपोर्ट, प्रतिक्रिया व ऑडिट लॉग',
    },
    filters: {
      state: 'राज्य / केंद्र शासित प्रदेश',
      district: 'ज़िला',
      authorityLevel: 'प्राधिकरण स्तर',
      facilityType: 'सुविधा प्रकार',
      ageGroup: 'आयु वर्ग',
      accessibility: 'सुगम्यता सुविधा',
      freshness: 'स्रोत ताज़गी',
      search: 'केंद्र, योजना, शहर या प्राधिकरण खोजें',
      reset: 'फ़िल्टर रीसेट करें',
      all: 'सभी',
    },
    freshnessBadges: {
      current: 'सत्यापित वर्तमान स्रोत',
      changed: 'संशोधित / अद्यतन सूचना',
      expired: 'समाप्त अवधि',
      stale: 'पुरानी जाँच — पुनः सत्यापित करें',
      broken_link: 'टूटा आधिकारिक लिंक',
      unverified: 'असत्यापित समयचिह्न',
      conflicting: 'परस्पर विरोधी आधिकारिक रिकॉर्ड',
      missing: 'ऑनलाइन अप्रकाशित / अनुपलब्ध',
      unavailable: 'सेवा अनुपलब्ध',
    },
  },
  bn: {
    title: 'সরকারি শিশু যত্ন পরিষেবা মান, ধারণক্ষমতা ও পরিদর্শন নথি এক্সপ্লোরার',
    subtitle:
      'যাচাইকৃত ধারণক্ষমতা, বয়সসীমা, পরিচালন কর্তৃপক্ষ, প্রবেশগম্যতা, সরকারি পরিদর্শন সারসংক্ষেপ ও অভিযোগের পথসহ সরকারি শিশু যত্ন কেন্দ্র তুলনা করুন।',
    plainToggle: 'সহজ ভাষা',
    standardLabel: 'মানক',
    lowBandwidth: 'লো-ব্যান্ডউইথ মোড',
    standardView: 'সাধারণ দৃশ্য',
    offlineBanner:
      'অফলাইন / লো-ব্যান্ডউইথ মোড সক্রিয়: সংরক্ষিত সরকারি স্ন্যাপশট দেখানো হচ্ছে। আপনার খসড়া কেবল আপনার ডিভাইসেই থাকে।',
    privacyBanner:
      'কোনো শিশু-স্তরের তথ্য নয়: শিশুর নাম, ছবি/ভিডিও, জন্মতারিখ বা ব্যক্তিগত উপস্থিতি তালিকা কখনোই সংগ্রহ বা প্রদর্শন করা হয় না।',
    sourceSeparationBanner:
      'সরকারি .gov.in / .nic.in পরিদর্শন তথ্য ও ব্যবহারকারী-প্রদত্ত মডারেশনযুক্ত মতামত সম্পূর্ণ আলাদা রাখা হয়েছে।',
    tabs: {
      explorer: 'কেন্দ্র এক্সপ্লোরার ও তুলনা',
      inspections: 'পরিদর্শন নথি ও নাগরিক মতামত',
      pathways: 'দায়িত্বপ্রাপ্ত কর্তৃপক্ষ ও অভিযোগ প্যাক',
      feedback: 'সংশোধন রিপোর্ট, মতামত ও অডিট ইতিহাস',
    },
    filters: {
      state: 'রাজ্য / কেন্দ্রশাসিত অঞ্চল',
      district: 'জেলা',
      authorityLevel: 'কর্তৃপক্ষ স্তর',
      facilityType: 'কেন্দ্রের ধরন',
      ageGroup: 'বয়সসীমা',
      accessibility: 'প্রবেশগম্যতা সুবিধা',
      freshness: 'উৎসের সাম্প্রতিকতা',
      search: 'কেন্দ্র, প্রকল্প, শহর বা কর্তৃপক্ষ খুঁজুন',
      reset: 'ফিল্টার রিসেট করুন',
      all: 'সব',
    },
    freshnessBadges: {
      current: 'যাচাইকৃত সাম্প্রতিক উৎস',
      changed: 'সংশোধিত / হালনাগাদ বিজ্ঞপ্তি',
      expired: 'মেয়াদোত্তীর্ণ',
      stale: 'পুরনো যাচাই — পুনরায় পরীক্ষা করুন',
      broken_link: 'অকার্যকর সরকারি লিঙ্ক',
      unverified: 'অযাচাইকৃত সময়',
      conflicting: 'পরস্পরবিরোধী সরকারি তথ্য',
      missing: 'অনলাইনে অপ্রকাশিত',
      unavailable: 'পরিষেবা অনুপলব্ধ',
    },
  },
  ta: {
    title: 'பொது குழந்தை பராமரிப்பு சேவை தரம், திறன் & ஆய்வு பதிவு எக்ஸ்ப்ளோரர்',
    subtitle:
      'சரிபார்க்கப்பட்ட இடத்திறன், வயது வரம்பு, இயக்கும் ஆணையம், அணுகல்தன்மை, வெளியிடப்பட்ட ஆய்வுச் சுருக்கங்கள் மற்றும் புகார் வழிகளுடன் பொது குழந்தை பராமரிப்பு மையங்களை ஒப்பிடுங்கள்.',
    plainToggle: 'எளிய மொழி',
    standardLabel: 'தரநிலை',
    lowBandwidth: 'குறைந்த அலைவரிசை நிலை',
    standardView: 'இயல்பான பார்வை',
    offlineBanner:
      'ஆஃப்லைன் / குறைந்த அலைவரிசை நிலை: சேமிக்கப்பட்ட அரசு தரவுகள் காட்டப்படுகின்றன. உங்கள் குறிப்புகள் உங்கள் சாதனத்தில் மட்டுமே இருக்கும்.',
    privacyBanner:
      'குழந்தை-நிலை தரவு இல்லை: குழந்தைகளின் பெயர்கள், புகைப்படங்கள்/வீடியோக்கள் அல்லது தனிப்பட்ட வருகை பதிவுகள் ஒருபோதும் சேகரிக்கப்படவோ காட்டப்படவோ மாட்டாது.',
    sourceSeparationBanner:
      'அதிகாரப்பூர்வ .gov.in / .nic.in ஆய்வுத் தகவல்களும் பயனர் சமர்ப்பித்த மதிப்பாய்வு செய்யப்பட்ட கருத்துகளும் தெளிவாக பிரிக்கப்பட்டுள்ளன.',
    tabs: {
      explorer: 'மையங்கள் & ஒப்பீடு',
      inspections: 'ஆய்வு பதிவுகள் & பொதுமக்கள் கருத்துகள்',
      pathways: 'பொறுப்பு ஆணையம் & புகார் தொகுப்பு',
      feedback: 'திருத்தப் புகார், கருத்து & தணிக்கை வரலாறு',
    },
    filters: {
      state: 'மாநிலம் / யூனியன் பிரதேசம்',
      district: 'மாவட்டம்',
      authorityLevel: 'ஆணைய நிலை',
      facilityType: 'மைய வகை',
      ageGroup: 'வயது வரம்பு',
      accessibility: 'அணுகல்தன்மை வசதி',
      freshness: 'ஆதாரப் புதுப்பிப்பு',
      search: 'மையம், திட்டம், நகரம் அல்லது ஆணையம் தேடுங்கள்',
      reset: 'வடிகட்டிகளை மீட்டமை',
      all: 'அனைத்தும்',
    },
    freshnessBadges: {
      current: 'சரிபார்க்கப்பட்ட நடப்பு ஆதாரம்',
      changed: 'புதுப்பிக்கப்பட்ட அறிவிப்பு',
      expired: 'காலாவதியானது',
      stale: 'பழைய சரிபார்ப்பு — மீண்டும் உறுதிப்படுத்தவும்',
      broken_link: 'செயல்படாத அரசு இணைப்பு',
      unverified: 'சரிபார்க்கப்படாத நேரம்',
      conflicting: 'முரண்பட்ட அரசு பதிவுகள்',
      missing: 'இணையத்தில் வெளியிடப்படவில்லை',
      unavailable: 'சேவை கிடைக்கவில்லை',
    },
  },
};

export const CHILDCARE_TERMINOLOGY = [
  {
    term: 'Palna Anganwadi-cum-Crèche (AWCC)',
    plain: 'An existing Anganwadi centre upgraded under Mission Shakti to run full-day crèche care (typically 7.5 hours) for children aged 6 months to 6 years.',
  },
  {
    term: 'Sanctioned Capacity vs. Live Vacancy',
    plain: 'Sanctioned capacity is the maximum approved seats published by the authority. Live daily seat openings and individual child attendance are never guessed or published here.',
  },
  {
    term: 'CDPO / DPO (Child Development Project Officer / District Programme Officer)',
    plain: 'The local government supervisory officers responsible for inspecting Anganwadi and Palna crèche facilities and resolving service or safety complaints.',
  },
  {
    term: 'Statutory Workplace / BOCW Crèche',
    plain: 'A crèche mandated under the Maternity Benefit Act (Section 11A) or BOCW Act (Section 35), supervised by the Labour Department alongside WCD guidelines.',
  },
  {
    term: 'SCPCR / NCPCR',
    plain: 'State and National Commissions for Protection of Child Rights — statutory child-protection authorities for escalating unresolved safety or rights concerns.',
  },
];

export function getChildcareLocale(langCode = 'en') {
  return CHILDCARE_LOCALES[langCode] || CHILDCARE_LOCALES.en;
}
