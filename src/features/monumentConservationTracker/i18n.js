/**
 * Multilingual heritage terminology and visitor guidance dictionary (#6212).
 *
 * Official legal notice text remains shown in its published source language
 * with a clear transparency note; these translations cover core UI guidance,
 * access statuses, and heritage conservation terminology so visitors and
 * school groups can interpret notices more easily.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
]);

export const TRANSLATIONS = Object.freeze({
  en: {
    pageEyebrow: 'Civic Heritage Transparency',
    pageTitle: 'Archaeological Monument Conservation Notice & Visitor Impact Tracker',
    pageSubtitle:
      'Browse published conservation work orders, emergency structural advisories, accessible diversions, amendment timelines, and verified authority contacts for reporting damaged signage.',
    sourceLanguageNote:
      'Official notice references retain their original published language. Plain-language guidance and heritage glossary terms are shown in your selected language.',
    statusLabels: {
      open: 'Open',
      partial_restriction: 'Partial restriction',
      temporary_diversion: 'Temporary diversion',
      closed: 'Closed',
      reopened: 'Reopened',
      withdrawn: 'Withdrawn',
      superseded: 'Superseded',
      unconfirmed: 'Unconfirmed',
    },
    categoryLabels: {
      routine_conservation: 'Routine Conservation Work',
      emergency_structural_advisory: 'Emergency Structural Advisory',
    },
    tabs: {
      directory: 'Directory & Notices',
      timeline: 'Amendment Timeline',
      glossary: 'Multilingual Guidance',
      report: 'Report Signage Issue',
    },
    glossary: [
      {
        term: 'Lime-mortar repointing',
        definition: 'Replacing weathered joints between historic stones using breathable traditional lime mix instead of Portland cement.',
      },
      {
        term: 'Temporary shoring',
        definition: 'Provisional timber or steel supports placed under weakened arches or beams while structural engineers inspect stability.',
      },
      {
        term: 'Desalination (paper-pulp poultice)',
        definition: 'A gentle conservation method that draws harmful salts out of stone carvings using damp absorbent pulp.',
      },
      {
        term: 'Corrigendum / Superseding notice',
        definition: 'An official correction or updated order that replaces an earlier conservation notice. Always rely on the latest active order.',
      },
      {
        term: 'Buffer zone',
        definition: 'The regulated area surrounding a protected monument where roads, vegetation, or construction may be overseen by another agency.',
      },
      {
        term: 'Step-free bypass',
        definition: 'An alternate ramped or level visitor route that keeps wheelchairs, strollers, and older visitors away from active work bays.',
      },
    ],
    visitorChecklist: [
      'Check whether the monument has an active Emergency Structural Advisory before scheduling travel.',
      'Confirm the Monument ID and district when two sites share the same name.',
      'Note the last verification date — stale or unconfirmed notices should be re-checked with the authority.',
      'Review step-free route diversions and shifted facilities for accessible or school-group visits.',
      'Print or save the site visit update before arrival in case mobile network coverage is weak.',
    ],
    unpublishedText: 'Not officially published',
  },
  hi: {
    pageEyebrow: 'नागरिक विरासत पारदर्शिता',
    pageTitle: 'पुरातत्व स्मारक संरक्षण कार्य सूचना एवं आगंतुक प्रभाव ट्रैकर',
    pageSubtitle:
      'संरक्षण कार्य आदेश, आपातकालीन संरचनात्मक परामर्श, सुगम वैकल्पिक मार्ग, संशोधन समयरेखा और क्षतिग्रस्त साइनबोर्ड की रिपोर्ट हेतु सत्यापित प्राधिकरण संपर्क देखें।',
    sourceLanguageNote:
      'आधिकारिक सूचनाओं के मूल संदर्भ अपनी प्रकाशित भाषा में सुरक्षित रखे जाते हैं। सरल मार्गदर्शन और विरासत शब्दावली आपकी चुनी हुई भाषा में दिखाई जा रही है।',
    statusLabels: {
      open: 'खुला है',
      partial_restriction: 'आंशिक प्रतिबंध',
      temporary_diversion: 'अस्थायी मार्ग परिवर्तन',
      closed: 'बंद',
      reopened: 'पुनः खोला गया',
      withdrawn: 'वापस ली गई सूचना',
      superseded: 'प्रतिस्थापित (पुरानी सूचना)',
      unconfirmed: 'अपुष्ट / स्रोत अनुपलब्ध',
    },
    categoryLabels: {
      routine_conservation: 'नियमित संरक्षण कार्य',
      emergency_structural_advisory: 'आपातकालीन संरचनात्मक परामर्श',
    },
    tabs: {
      directory: 'निर्देशिका एवं सूचनाएँ',
      timeline: 'संशोधन समयरेखा',
      glossary: 'बहुभाषी मार्गदर्शन',
      report: 'साइनबोर्ड शिकायत दर्ज करें',
    },
    glossary: [
      {
        term: 'चूना-गारा रिपॉइंटिंग (Lime-mortar repointing)',
        definition: 'सीमेंट के बजाय पारंपरिक हवादार चूना-गारे से ऐतिहासिक पत्थरों के कमजोर जोड़ों की मरम्मत।',
      },
      {
        term: 'अस्थायी टेक / शोरिंग (Temporary shoring)',
        definition: 'इंजीनियरिंग जांच के दौरान कमजोर मेहराब या बीम को सहारा देने के लिए लगाए गए अस्थायी स्तंभ।',
      },
      {
        term: 'लवण-निष्कासन (Desalination)',
        definition: 'पत्थर की नक्काशी से हानिकारक लवण निकालने के लिए गीली लुगदी (पेपर-पल्प) से की जाने वाली कोमल सफाई।',
      },
      {
        term: 'शुद्धिपत्र / प्रतिस्थापित सूचना (Corrigendum)',
        definition: 'पिछली सूचना को संशोधित या रद्द करने वाला नया आधिकारिक आदेश। हमेशा नवीनतम सक्रिय आदेश देखें।',
      },
      {
        term: 'बफर ज़ोन (Buffer zone)',
        definition: 'स्मारक के आसपास का नियंत्रित क्षेत्र, जिसकी सड़क या वन सीमा किसी अन्य विभाग के अधीन हो सकती है।',
      },
      {
        term: 'सीढ़ी-रहित वैकल्पिक मार्ग (Step-free bypass)',
        definition: 'कार्य स्थल से दूर व्हीलचेयर, बुज़ुर्गों और बच्चों के लिए समतल या रैंप वाला सुरक्षित रास्ता।',
      },
    ],
    visitorChecklist: [
      'यात्रा तय करने से पहले जांचें कि कहीं कोई आपातकालीन संरचनात्मक परामर्श सक्रिय तो नहीं है।',
      'एक जैसे नाम वाले स्मारकों में भ्रम से बचने के लिए स्मारक आईडी और ज़िले का मिलान करें।',
      'अंतिम सत्यापन तिथि देखें — पुरानी या अपुष्ट सूचना की पुष्टि सीधे संबंधित विभाग से करें।',
      'समूह या सुगम यात्रा के लिए अस्थायी रैंप और स्थानांतरित सुविधाओं की जानकारी पहले पढ़ लें।',
      'कम नेटवर्क वाले क्षेत्रों के लिए प्रस्थान से पहले विज़िट अपडेट प्रिंट कर लें।',
    ],
    unpublishedText: 'आधिकारिक रूप से प्रकाशित नहीं',
  },
  mr: {
    pageEyebrow: 'नागरी वारसा पारदर्शकता',
    pageTitle: 'पुरातत्व स्मारक संवर्धन कार्य सूचना व पर्यटक परिणाम ट्रॅकर',
    pageSubtitle:
      'प्रसिद्ध संवर्धन कार्य आदेश, तातडीच्या संरचनात्मक सूचना, सुगम पर्यायी मार्ग, सुधारणा कालरेषा आणि खराब फलकांच्या तक्रारीसाठी पडताळलेले प्राधिकरण संपर्क पहा.',
    sourceLanguageNote:
      'अधिकृत सूचनांचे मूळ संदर्भ त्यांच्या मूळ प्रसिद्ध भाषेत ठेवले जातात. सोप्या भाषेतील मार्गदर्शन आणि वारसा संज्ञा तुमच्या निवडलेल्या भाषेत दाखवल्या जातात.',
    statusLabels: {
      open: 'खुले आहे',
      partial_restriction: 'अंशतः निर्बंध',
      temporary_diversion: 'तात्पुरता पर्यायी मार्ग',
      closed: 'बंद',
      reopened: 'पुन्हा खुले',
      withdrawn: 'मागे घेतलेली सूचना',
      superseded: 'बदललेली (जुनी सूचना)',
      unconfirmed: 'अपुष्ट / स्रोत अनुपलब्ध',
    },
    categoryLabels: {
      routine_conservation: 'नियमित संवर्धन कार्य',
      emergency_structural_advisory: 'तातडीची संरचनात्मक सूचना',
    },
    tabs: {
      directory: 'निर्देशिका व सूचना',
      timeline: 'सुधारणा कालरेषा',
      glossary: 'बहुभाषिक मार्गदर्शन',
      report: 'फलक तक्रार नोंदवा',
    },
    glossary: [
      {
        term: 'चुना-मिश्रण सांधणी (Lime-mortar repointing)',
        definition: 'सिमेंटऐवजी पारंपरिक चुन्याच्या मिश्रणाने ऐतिहासिक दगडांचे झिजलेले सांधे भरण्याची पद्धत.',
      },
      {
        term: 'तात्पुरता आधार (Temporary shoring)',
        definition: 'अभियंत्यांच्या तपासणीदरम्यान कमकुवत कमानी किंवा तुळईला आधार देण्यासाठी लावलेले तात्पुरते टेकू.',
      },
      {
        term: 'क्षार निर्मूलन (Desalination)',
        definition: 'दगडी कोरीवकामातील हानिकारक क्षार ओल्या कागदी लगद्याने हळुवारपणे काढण्याची संवर्धन पद्धत.',
      },
      {
        term: 'दुरुस्ती पत्रक / नवीन आदेश (Corrigendum)',
        definition: 'पूर्वीची सूचना बदलणारा किंवा रद्द करणारा नवीन अधिकृत आदेश. नेहमी नवीनतम सक्रिय आदेश पहा.',
      },
      {
        term: 'बफर झोन (Buffer zone)',
        definition: 'संरक्षित स्मारकाभोवतीचा नियंत्रित परिसर, ज्याचे रस्ते किंवा वनमार्ग इतर विभागांकडे असू शकतात.',
      },
      {
        term: 'पायऱ्यांविना पर्यायी मार्ग (Step-free bypass)',
        definition: 'बांधकामाच्या जागेपासून दूर व्हीलचेअर, ज्येष्ठ नागरिक आणि शालेय गटांसाठी समतल किंवा रॅम्पचा मार्ग.',
      },
    ],
    visitorChecklist: [
      'प्रवास ठरवण्यापूर्वी तातडीची संरचनात्मक सूचना सक्रिय आहे का ते तपासा.',
      'समान नावाच्या स्मारकांमध्ये गोंधळ टाळण्यासाठी स्मारक ओळख क्रमांक व जिल्हा तपासा.',
      'शेवटची पडताळणी तारीख पहा — जुनी किंवा अपुष्ट सूचना संबंधित कार्यालयातून खात्री करून घ्या.',
      'शालेय सहलीसाठी आणि सुगम प्रवेशासाठी पर्यायी मार्ग व स्थलांतरित सुविधा आधीच वाचा.',
      'कमी मोबाईल नेटवर्कसाठी प्रवासापूर्वी भेटीचे अद्यतन छापून ठेवा.',
    ],
    unpublishedText: 'अधिकृतपणे प्रसिद्ध नाही',
  },
});

export function getTranslation(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
