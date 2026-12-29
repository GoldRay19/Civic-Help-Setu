/**
 * Plain-language bilingual UI strings (en / hi) for Building Occupancy and
 * Fire Compliance Public-Record Navigator (#7486).
 */

const TRANSLATIONS = {
  en: {
    eyebrow: 'Civic Public Records',
    badge: 'Independent Guidance · No Live Portal Sync',
    title: 'Building Occupancy & Fire Compliance Public-Record Navigator',
    subtitle:
      'Trace which occupancy (OC/CC/Part-OC) and fire compliance public records apply, cross-check observed record gaps or conflicts, verify official source dates, and route follow-ups to competent authorities.',
    disclaimerHeading: 'Important boundary: Informational guidance only',
    disclaimerBody:
      'Civic Help Setu is not a government department. It does NOT certify any building as safe, compliant, or unsafe, does NOT issue legal determinations, and does NOT submit government applications, complaints, or RTI requests.',
    emergencyTitle: 'Immediate life-safety hazard?',
    emergencyBody:
      'Do not wait to check public records. If there is active fire, smoke, gas smell, electrical sparking, or a locked exit during an alarm, evacuate safely and dial 101 or 112 immediately.',
    emergencyQuestion: 'Check any active emergency condition right now:',
    privacyModeLabel: 'Session-only privacy mode (do not save in browser)',
    exportBriefBtn: 'Export Brief (.txt)',
    exportJsonBtn: 'Export JSON',
    exportCsvBtn: 'Export CSV',
    purgeBtn: 'Clear Local Data',
    printBtn: 'Print',
    offlineTag: 'Offline-first · Zero backend requests · No file uploads',
    tabs: {
      navigate: 'Record Navigator',
      crosscheck: 'Cross-Check & Conflicts',
      stages: 'Lifecycle & Authorities',
      observations: 'Unverified Notes',
      sources: 'Sources & Freshness',
      audit: 'Audit History',
      update: 'Report Source Gap',
      glossary: 'Glossary',
    },
    labels: {
      jurisdiction: 'State / UT jurisdiction',
      goal: 'What are you trying to verify?',
      occupancy: 'NBC occupancy group',
      heightBand: 'Approximate building height band',
      buildingUse: 'Current use vs. sanctioned use',
      officialBadge: 'OFFICIAL REFERENCE',
      derivedBadge: 'DERIVED GUIDANCE',
      unverifiedBadge: 'USER NOTE · UNVERIFIED',
      illustrativeBadge: 'ILLUSTRATIVE EDGE CASE',
      noLiveIntegration: 'Observed statuses are entered manually by you — never fetched from government servers.',
      emptyNotesTitle: 'No unverified local notes yet',
      emptyNotesMessage:
        'Add factual, non-personal observations about missing displays or record discrepancies. Notes stay strictly separated from official records.',
      emptyAuditTitle: 'No audit events recorded yet',
      emptyAuditMessage:
        'As you run cross-checks, review conflicts, or manage local notes, redacted audit entries appear here in chronological order.',
      emptySourcesTitle: 'No sources match these filters',
      emptySourcesMessage: 'Broaden the jurisdiction, freshness state, or search query to inspect available references.',
    },
  },
  hi: {
    eyebrow: 'नागरिक सार्वजनिक अभिलेख',
    badge: 'स्वतंत्र मार्गदर्शन · लाइव पोर्टल कनेक्शन नहीं',
    title: 'भवन अधिभोग और अग्नि अनुपालन सार्वजनिक-अभिलेख नेविगेटर',
    subtitle:
      'कौन-से अधिभोग (OC/CC/Part-OC) और अग्नि सुरक्षा (Fire NOC/FSC) अभिलेख लागू हैं, यह समझें; अभिलेखों के अंतर या विरोधाभास की जाँच करें; आधिकारिक स्रोत तिथियाँ देखें और सही प्राधिकरण तक पहुँचें।',
    disclaimerHeading: 'महत्वपूर्ण सीमा: केवल सूचनात्मक मार्गदर्शन',
    disclaimerBody:
      'Civic Help Setu कोई सरकारी विभाग नहीं है। यह किसी भवन को सुरक्षित, अनुपालित या असुरक्षित घोषित नहीं करता, न ही आधिकारिक निर्णय देता है, और न ही कोई सरकारी आवेदन, शिकायत या RTI जमा करता है।',
    emergencyTitle: 'तत्काल जीवन-सुरक्षा खतरा है?',
    emergencyBody:
      'अभिलेख जाँचने के लिए न रुकें। आग, धुआँ, गैस गंध, बिजली की चिंगारी या अलार्म के दौरान बंद निकास होने पर तुरंत सुरक्षित बाहर निकलें और 101 या 112 पर कॉल करें।',
    emergencyQuestion: 'यदि अभी कोई सक्रिय आपात स्थिति है तो चुनें:',
    privacyModeLabel: 'केवल-सत्र गोपनीयता मोड (ब्राउज़र में सहेजें नहीं)',
    exportBriefBtn: 'सारांश डाउनलोड (.txt)',
    exportJsonBtn: 'JSON निर्यात',
    exportCsvBtn: 'CSV निर्यात',
    purgeBtn: 'स्थानीय डेटा हटाएँ',
    printBtn: 'प्रिंट करें',
    offlineTag: 'ऑफ़लाइन-प्रथम · कोई बैकएंड अनुरोध नहीं · कोई फ़ाइल अपलोड नहीं',
    tabs: {
      navigate: 'अभिलेख नेविगेटर',
      crosscheck: 'क्रॉस-चेक व विरोधाभास',
      stages: 'प्रक्रिया व प्राधिकरण',
      observations: 'असत्यापित नोट्स',
      sources: 'स्रोत व ताज़गी',
      audit: 'ऑडिट इतिहास',
      update: 'स्रोत अंतर रिपोर्ट',
      glossary: 'शब्दावली',
    },
    labels: {
      jurisdiction: 'राज्य / केंद्र शासित प्रदेश',
      goal: 'आप क्या जाँचना चाहते हैं?',
      occupancy: 'NBC अधिभोग वर्ग',
      heightBand: 'अनुमानित भवन ऊँचाई',
      buildingUse: 'वर्तमान उपयोग बनाम स्वीकृत उपयोग',
      officialBadge: 'आधिकारिक संदर्भ',
      derivedBadge: 'व्युत्पन्न मार्गदर्शन',
      unverifiedBadge: 'उपयोगकर्ता नोट · असत्यापित',
      illustrativeBadge: 'उदाहरण स्थिति',
      noLiveIntegration: 'अभिलेख स्थितियाँ आपके द्वारा मैन्युअल रूप से दर्ज हैं — सरकारी सर्वर से नहीं ली जातीं।',
      emptyNotesTitle: 'अभी कोई असत्यापित स्थानीय नोट नहीं है',
      emptyNotesMessage:
        'तथ्यात्मक व गैर-व्यक्तिगत अवलोकन जोड़ें। ये नोट्स आधिकारिक अभिलेखों से पूरी तरह अलग रखे जाते हैं।',
      emptyAuditTitle: 'अभी कोई ऑडिट घटना दर्ज नहीं हुई',
      emptyAuditMessage:
        'क्रॉस-चेक, विरोधाभास समीक्षा या स्थानीय नोट बदलने पर लालिमा-रहित (redacted) ऑडिट इतिहास यहाँ दिखाई देगा।',
      emptySourcesTitle: 'इन फ़िल्टर से कोई स्रोत नहीं मिला',
      emptySourcesMessage: 'संदर्भ देखने के लिए राज्य, ताज़गी स्थिति या खोज शब्द बदलें।',
    },
  },
};

export function getTranslations(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
