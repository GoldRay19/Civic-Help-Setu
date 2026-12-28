/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) interface copy
 * and coastal/CRZ/fisheries civic glossary for Issue #6956.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Coastal Governance & Fisher Rights Guide',
    badge: 'Information Aid Only',
    title: 'CRZ Permission & Fisher Community Grievance Guide',
    subtitle:
      'Identify the right central, state, district, or local authority; prepare documents privately; understand process stages; verify source freshness; and find safe escalation routes — without implying government approval or service delivery.',
    skipLink: 'Skip to guide workspace',
    tabs: {
      guide: '1. Authority Guide',
      documents: '2. Documents',
      stages: '3. Stages & Escalation',
      sources: '4. Sources & Data Quality',
      tracker: '5. Private Case Prep',
      correction: '6. Report Correction',
    },
    offlineBanner:
      'You appear to be offline. Cached guidance, checklists, and private local notes remain available on this device, but live official portal links cannot be verified until you reconnect.',
    boundaryLabel: 'Important Scope Boundary',
    sourceMeta: {
      authority: 'Authority',
      geography: 'Geography',
      ruleVersion: 'Rule Version',
      lastVerified: 'Last Verified',
      openOfficial: 'Open official portal',
    },
    freshness: {
      fresh: 'Verified recently',
      aging: 'Aging — re-verify soon',
      stale: 'Stale (>180 days) — re-verify on portal',
      unknown: 'Verification date unconfirmed',
      invalid_date: 'Invalid verification date',
    },
    glossaryHeading: 'Plain-Language Coastal Glossary',
    controls: {
      stateLabel: 'Coastal State / Union Territory',
      districtLabel: 'District (optional)',
      allDistricts: 'All coastal districts / general guidance',
      trackLabel: 'What do you need help navigating?',
      localBodyLabel: 'Local-body context',
      urgencyLabel: 'Situation urgency',
      ruleVersionLabel: 'Rule version note',
    },
    urgencyOptions: {
      routine: 'Routine planning or inquiry',
      time_sensitive_notice: 'Time-sensitive public notice / hearing deadline',
      active_violation_risk: 'Ongoing violation / blocked livelihood access',
      immediate_safety_emergency: 'Immediate life-safety / cyclone / sea emergency',
    },
    localBodyOptions: {
      gram_panchayat: 'Gram Panchayat (Rural)',
      municipal_urban: 'Municipality / Municipal Corporation (Urban)',
      harbour_village_sabha: 'Fishing Harbour / Traditional Village Sabha',
      island_council: 'Island Council / Backwater Island Ward',
    },
    ruleOptions: {
      auto_latest_verified: 'Show applicable verified rule note (recommended)',
      crz_2019_gsr_37e: 'Focus on CRZ Notification 2019 (G.S.R. 37(E))',
      crz_2011_transitional: 'Check transitional 2011 CZMP rules',
    },
  },
  hi: {
    eyebrow: 'तटीय शासन एवं मछुआरा अधिकार मार्गदर्शिका',
    badge: 'केवल सूचना सहायता',
    title: 'सीआरजेड अनुमति एवं मछुआरा समुदाय शिकायत मार्गदर्शिका',
    subtitle:
      'सही केंद्रीय, राज्य, जिला या स्थानीय प्राधिकरण की पहचान करें; दस्तावेज़ निजी रूप से तैयार करें; प्रक्रिया के चरण समझें; स्रोत की ताज़गी जांचें; और सुरक्षित शिकायत/अपील मार्ग खोजें। यह सरकारी सेवा या अनुमति प्रदान नहीं करता।',
    skipLink: 'मार्गदर्शिका कार्यक्षेत्र पर जाएं',
    tabs: {
      guide: '1. प्राधिकरण गाइड',
      documents: '2. दस्तावेज़ सूची',
      stages: '3. चरण व अपील',
      sources: '4. स्रोत व डेटा गुणवत्ता',
      tracker: '5. निजी केस नोट्स',
      correction: '6. सुधार रिपोर्ट',
    },
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। पहले से लोड मार्गदर्शिका, दस्तावेज़ सूची और निजी स्थानीय नोट्स उपलब्ध हैं, लेकिन आधिकारिक पोर्टल लिंक की लाइव पुष्टि के लिए इंटरनेट आवश्यक है।',
    boundaryLabel: 'महत्वपूर्ण सीमा सूचना',
    sourceMeta: {
      authority: 'प्राधिकरण',
      geography: 'क्षेत्र',
      ruleVersion: 'नियम संस्करण',
      lastVerified: 'अंतिम सत्यापन',
      openOfficial: 'आधिकारिक पोर्टल खोलें',
    },
    freshness: {
      fresh: 'हाल ही में सत्यापित',
      aging: 'पुराना हो रहा — पुनः जांचें',
      stale: 'पुराना (>180 दिन) — पोर्टल पर पुष्टि करें',
      unknown: 'सत्यापन तिथि उपलब्ध नहीं',
      invalid_date: 'अमान्य सत्यापन तिथि',
    },
    glossaryHeading: 'सरल तटीय शब्दावली',
    controls: {
      stateLabel: 'तटीय राज्य / केंद्र शासित प्रदेश',
      districtLabel: 'जिला (वैकल्पिक)',
      allDistricts: 'सभी तटीय जिले / सामान्य मार्गदर्शन',
      trackLabel: 'आपको किस विषय में मार्गदर्शन चाहिए?',
      localBodyLabel: 'स्थानीय निकाय प्रकार',
      urgencyLabel: 'स्थिति की तात्कालिकता',
      ruleVersionLabel: 'नियम संस्करण नोट',
    },
    urgencyOptions: {
      routine: 'सामान्य योजना या जानकारी',
      time_sensitive_notice: 'समय-सीमित जन सूचना / जनसुनवाई',
      active_violation_risk: 'चल रहा उल्लंघन / आजीविका पहुंच में बाधा',
      immediate_safety_emergency: 'तत्काल जीवन-सुरक्षा / चक्रवात / समुद्री आपातकाल',
    },
    localBodyOptions: {
      gram_panchayat: 'ग्राम पंचायत (ग्रामीण)',
      municipal_urban: 'नगर पालिका / नगर निगम (शहरी)',
      harbour_village_sabha: 'फिशिंग हार्बर / पारंपरिक ग्राम सभा',
      island_council: 'द्वीप परिषद / बैकवाटर द्वीप वार्ड',
    },
    ruleOptions: {
      auto_latest_verified: 'लागू सत्यापित नियम नोट दिखाएं (सुझाया गया)',
      crz_2019_gsr_37e: 'सीआरजेड अधिसूचना 2019 (G.S.R. 37(E)) पर ध्यान दें',
      crz_2011_transitional: 'संक्रमणकालीन 2011 सीज़ेडएमपी नियम जांचें',
    },
  },
});

export const COASTAL_GLOSSARY = Object.freeze([
  {
    term: 'CRZ (Coastal Regulation Zone)',
    meaning:
      'Regulated coastal land and tidal-water zone notified by MoEF&CC to protect coastal ecosystems and traditional fishing communities.',
  },
  {
    term: 'CZMP (Coastal Zone Management Plan)',
    meaning:
      'Approved official map showing High Tide Line (HTL), Low Tide Line (LTL), CRZ categories, and No Development Zones. CRZ 2019 rules apply in full once a State/UT 2019 CZMP is approved.',
  },
  {
    term: 'NDZ (No Development Zone)',
    meaning:
      'Buffer strip landward of HTL in CRZ-III areas where new commercial construction is generally barred (50 m in CRZ-IIIA under approved 2019 CZMP; 200 m in CRZ-IIIB or legacy 2011 CZMP).',
  },
  {
    term: 'SCZMA / DCZMA',
    meaning:
      'State Coastal Zone Management Authority (SCZMA) and District Coastal Zone Management Authority/Committee (DCZMA/DCZMC) that scrutinise coastal proposals and violations.',
  },
  {
    term: 'CVCA (Critically Vulnerable Coastal Area)',
    meaning:
      'Special ecologically sensitive stretches (such as Sundarbans, Gulf of Kutch, Gulf of Mannar, Vembanad, Bhitarkanika, Coringa, Karwar/Kundapur) managed with Integrated Management Plans.',
  },
  {
    term: 'CPGRAMS / RTI / NGT',
    meaning:
      'CPGRAMS is the central public grievance portal, RTI requests official government records, and NGT is the statutory environmental tribunal (legal advice recommended before filing).',
  },
]);
