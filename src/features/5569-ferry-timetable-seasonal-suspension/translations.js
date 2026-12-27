/**
 * Multilingual-ready UI strings and plain-language labels (#6106).
 * Supported locales: English (`en`), Hindi (`hi`), Marathi (`mr`).
 * All keys fall back to English cleanly.
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
  { id: 'mr', label: 'मराठी (Marathi)' },
]);

export const TRANSLATIONS = Object.freeze({
  en: {
    kicker: 'Public transport · Inland water & coastal safety',
    title: 'Public Ferry Service Safety Notice and Seasonal Timetable Verification',
    summary:
      'Verify official ferry authorities, seasonal schedules, safety notices, accessibility details, and rule boundaries. Civic Help Setu is an independent civic-information platform — not a government operator, ticket portal, or live departure feed.',
    disclaimerTitle: 'Independent civic-information notice (not live status):',
    disclaimerBody:
      'Never rely on old screenshots or unverified messages. Confirm sailing status, weather suspensions, and boarding instructions directly with the licensed operator or port authority before departure.',
    demoBanner:
      'Illustrative demo records are explicitly labelled below to demonstrate superseded, stale, conflicting, incomplete, and unavailable verification states. Official authority links point to real government portals.',
    tabs: {
      routes: 'Routes & Timetables',
      notices: 'Safety Notices & Versions',
      jurisdictions: 'Jurisdiction Rules',
      journey: 'Guided Journey & Checklist',
      reviewer: 'Review & Audit Desk',
      glossary: 'Glossary & Sources',
    },
    states: {
      loading: 'Loading ferry verification catalog…',
      offline: 'Offline mode: showing cached local catalog and saved drafts. Reconnect to verify live authority links.',
      error: 'Unable to load the verification feed. Showing fallback reference view.',
      retry: 'Retry',
      empty: 'No records match your current filters. Clear filters to view all entries.',
    },
    labels: {
      language: 'Language',
      roleMode: 'Preview mode',
      citizen: 'Citizen view',
      reviewer: 'Reviewer preview (local only)',
      freshness: 'Freshness',
      jurisdiction: 'Jurisdiction',
      verificationStatus: 'Verification status',
      dataKindOfficial: 'Official reference',
      dataKindDemo: 'Illustrative demo',
      dataKindUser: 'User-entered note (unverified)',
      required: 'Required',
      optional: 'Optional',
      openSource: 'Open official source',
      printSummary: 'Print summary',
      downloadSummary: 'Download travel check',
      clearDraft: 'Clear draft',
      saveNote: 'Save personal note (local only)',
    },
    backToBoard: 'Open Public Ferry Disruption Board',
  },
  hi: {
    kicker: 'सार्वजनिक परिवहन · नौका एवं अंतर्देशीय जल सुरक्षा',
    title: 'सार्वजनिक फेरी सेवा सुरक्षा सूचना और मौसमी समय-सारिणी सत्यापन',
    summary:
      'अधिकृत फेरी प्राधिकरण, मौसमी समय-सारिणी, सुरक्षा सूचनाएँ, सुगमता जानकारी और नियम स्तर जाँचें। Civic Help Setu एक स्वतंत्र नागरिक-सूचना मंच है — यह सरकारी ऑपरेटर, टिकट पोर्टल या लाइव प्रस्थान बोर्ड नहीं है।',
    disclaimerTitle: 'स्वतंत्र नागरिक-सूचना (लाइव स्थिति नहीं):',
    disclaimerBody:
      'पुराने स्क्रीनशॉट या अपुष्ट संदेशों पर भरोसा न करें। यात्रा से पहले अधिकृत ऑपरेटर या बंदरगाह प्राधिकरण से सीधी पुष्टि करें।',
    demoBanner:
      'नीचे दिए गए उदाहरण रिकॉर्ड स्पष्ट रूप से चिह्नित हैं ताकि पुराने, विवादित, अपूर्ण, बदली हुई और अनुपलब्ध स्थितियों को समझाया जा सके। आधिकारिक लिंक वास्तविक सरकारी पोर्टल की ओर जाते हैं।',
    tabs: {
      routes: 'मार्ग और समय-सारिणी',
      notices: 'सुरक्षा सूचनाएँ और संस्करण',
      jurisdictions: 'अधिकार-क्षेत्र नियम',
      journey: 'मार्गदर्शित जाँच-सूची',
      reviewer: 'समीक्षा और ऑडिट डेस्क',
      glossary: 'शब्दावली और स्रोत',
    },
    states: {
      loading: 'फेरी सत्यापन सूची लोड हो रही है…',
      offline: 'ऑफ़लाइन मोड: सहेजी गई स्थानीय जानकारी दिखाई जा रही है। लाइव स्रोत जाँचने के लिए पुनः जुड़ें।',
      error: 'सत्यापन फ़ीड लोड नहीं हो सका। संदर्भ दृश्य दिखाया जा रहा है।',
      retry: 'पुनः प्रयास करें',
      empty: 'वर्तमान फ़िल्टर से कोई रिकॉर्ड नहीं मिला। सभी देखने के लिए फ़िल्टर साफ़ करें।',
    },
    labels: {
      language: 'भाषा',
      roleMode: 'पूर्वावलोकन मोड',
      citizen: 'नागरिक दृश्य',
      reviewer: 'समीक्षक पूर्वावलोकन (केवल स्थानीय)',
      freshness: 'ताज़गी स्थिति',
      jurisdiction: 'अधिकार क्षेत्र',
      verificationStatus: 'सत्यापन स्थिति',
      dataKindOfficial: 'आधिकारिक संदर्भ',
      dataKindDemo: 'उदाहरण डेटा',
      dataKindUser: 'उपयोगकर्ता टिप्पणी (असत्यापित)',
      required: 'अनिवार्य',
      optional: 'वैकल्पिक',
      openSource: 'आधिकारिक स्रोत खोलें',
      printSummary: 'सारांश प्रिंट करें',
      downloadSummary: 'यात्रा जाँच डाउनलोड करें',
      clearDraft: 'ड्राफ़्ट साफ़ करें',
      saveNote: 'व्यक्तिगत टिप्पणी सहेजें (केवल स्थानीय)',
    },
    backToBoard: 'सार्वजनिक फेरी व्यवधान बोर्ड खोलें',
  },
  mr: {
    kicker: 'सार्वजनिक वाहतूक · फेरी व जलवाहतूक सुरक्षा',
    title: 'सार्वजनिक फेरी सेवा सुरक्षा सूचना आणि हंगामी वेळापत्रक पडताळणी',
    summary:
      'अधिकृत फेरी प्राधिकरणे, हंगामी वेळापत्रक, सुरक्षा सूचना, दिव्यांग सुगमता आणि अधिकार-क्षेत्र नियम तपासा. Civic Help Setu हे स्वतंत्र नागरिक-माहिती व्यासपीठ आहे — ते सरकारी ऑपरेटर, तिकीट पोर्टल किंवा थेट प्रस्थान बोर्ड नाही.',
    disclaimerTitle: 'स्वतंत्र नागरिक-माहिती सूचना (थेट स्थिती नाही):',
    disclaimerBody:
      'जुन्या स्क्रीनशॉट्स किंवा अपुष्ट संदेशांवर अवलंबून राहू नका. प्रवासापूर्वी अधिकृत ऑपरेटर किंवा बंदर प्राधिकरणाकडून थेट खात्री करा.',
    demoBanner:
      'खालील उदाहरण नोंदी स्पष्टपणे चिन्हांकित केल्या आहेत ज्यामुळे कालबाह्य, परस्परविरोधी, अपूर्ण, बदललेल्या आणि अनुपलब्ध स्थिती समजण्यास मदत होते. अधिकृत दुवे खऱ्या सरकारी संकेतस्थळांवर जातात.',
    tabs: {
      routes: 'मार्ग व वेळापत्रक',
      notices: 'सुरक्षा सूचना व आवृत्त्या',
      jurisdictions: 'अधिकार-क्षेत्र नियम',
      journey: 'मार्गदर्शित तपासणी यादी',
      reviewer: 'पुनरावलोकन व ऑडिट डेस्क',
      glossary: 'शब्दकोश व स्रोत',
    },
    states: {
      loading: 'फेरी पडताळणी माहिती लोड होत आहे…',
      offline: 'ऑफलाइन मोड: स्थानिक जतन केलेली माहिती दिसत आहे. थेट स्रोत तपासण्यासाठी पुन्हा जोडा.',
      error: 'पडताळणी माहिती लोड करता आली नाही. संदर्भ दृश्य दाखवत आहोत.',
      retry: 'पुन्हा प्रयत्न करा',
      empty: 'सध्याच्या फिल्टरशी जुळणाऱ्या नोंदी नाहीत. सर्व पाहण्यासाठी फिल्टर साफ करा.',
    },
    labels: {
      language: 'भाषा',
      roleMode: 'पूर्वावलोकन मोड',
      citizen: 'नागरिक दृश्य',
      reviewer: 'पुनरावलोकन पूर्वावलोकन (केवळ स्थानिक)',
      freshness: 'अद्ययावतपणा',
      jurisdiction: 'अधिकार क्षेत्र',
      verificationStatus: 'पडताळणी स्थिती',
      dataKindOfficial: 'अधिकृत संदर्भ',
      dataKindDemo: 'उदाहरण नोंद',
      dataKindUser: 'वापरकर्त्याची नोंद (अपडताळित)',
      required: 'आवश्यक',
      optional: 'ऐच्छिक',
      openSource: 'अधिकृत स्रोत उघडा',
      printSummary: 'सारांश प्रिंट करा',
      downloadSummary: 'प्रवास तपासणी डाउनलोड करा',
      clearDraft: 'मसुदा साफ करा',
      saveNote: 'वैयक्तिक नोंद जतन करा (केवळ स्थानिक)',
    },
    backToBoard: 'सार्वजनिक फेरी व्यत्यय बोर्ड उघडा',
  },
});

export function t(locale, path) {
  const dict = TRANSLATIONS[locale] || TRANSLATIONS.en;
  const fallback = TRANSLATIONS.en;
  const keys = path.split('.');
  let cur = dict;
  for (const key of keys) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, key)) {
      cur = cur[key];
    } else {
      cur = fallback;
      for (const fk of keys) {
        cur = cur && Object.prototype.hasOwnProperty.call(cur, fk) ? cur[fk] : path;
      }
      return cur;
    }
  }
  return cur;
}
