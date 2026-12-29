/**
 * @file translations.js
 * @description Bilingual (en / hi) plain-language copy and safeguards for
 * Women SHG Credit Linkage & Subsidy Navigator (#7296).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    skipLink: 'Skip to main navigator content',
    eyebrow: 'Civic Service Guide',
    badge: 'Independent · Non-Government',
    title: 'Women Self-Help Group Credit Linkage and Subsidy Navigator',
    subtitle:
      'State-aware, plain-language guide to SHG formation, bank linkage, lender differences, training, credit support, subsidy rules, and grievance channels.',
    safeguardBannerTitle: 'Important safeguards before you start',
    safeguardBannerText:
      'Civic Help Setu is an independent informational platform, not a government portal or bank. Credit, grants, and subsidies are NOT guaranteed — banks appraise every loan independently and interest subvention reduces interest rather than waiving repayment. Do not pay agents, brokers, or share Aadhaar, bank account numbers, OTPs, or PINs here.',
    modeCitizen: 'Citizen Guide',
    modeAdmin: 'Admin Maintenance (Local Preview)',
    langLabel: 'Language',
    tabs: {
      router: 'Workflow Router',
      schemes: 'Schemes & Lenders',
      checklist: 'Checklist & Follow-Up',
      grievance: 'Grievance Draft',
      sources: 'Official Sources',
    },
    adminBadge: 'Local Browser Staging Only',
    adminNotice:
      'Changes made here stay in your browser localStorage for validation and sanitized JSON/CSV export to a Pull Request. They do not publish live to citizens.',
    noLiveStatusNote:
      'No live government or bank integration is connected. Confirm current amounts, rules, and windows directly with your Block Mission Management Unit (BMMU), SRLM, or bank branch.',
    loadingTitle: 'Preparing navigator',
    loadingMessage: 'Loading source-grounded SHG guidance and verifying record freshness dates...',
    emptyTitle: 'No matching records found',
    emptyMessage: 'Try clearing filters or selecting a different state, area, or status.',
    errorTitle: 'Unable to process request',
    resetFilters: 'Reset filters',
    printGuide: 'Print guide',
  },
  hi: {
    skipLink: 'मुख्य मार्गदर्शिका सामग्री पर जाएं',
    eyebrow: 'नागरिक सेवा मार्गदर्शिका',
    badge: 'स्वतंत्र · गैर-सरकारी',
    title: 'महिला स्वयं सहायता समूह (SHG) ऋण लिंकेज एवं सब्सिडी नेविगेटर',
    subtitle:
      'SHG गठन, बैंक लिंकेज, बैंक प्रकार के अंतर, प्रशिक्षण, ऋण सहायता, सब्सिडी नियमों और शिकायत माध्यमों के लिए राज्य-आधारित सरल मार्गदर्शिका।',
    safeguardBannerTitle: 'शुरू करने से पहले महत्वपूर्ण सुरक्षा जानकारी',
    safeguardBannerText:
      'Civic Help Setu एक स्वतंत्र सूचनात्मक मंच है, न कि कोई सरकारी पोर्टल या बैंक। ऋण, फंड या सब्सिडी की कोई गारंटी नहीं है — प्रत्येक बैंक स्वतंत्र रूप से जांच करता है और ब्याज सहायता (इंटरस्ट सबवेंशन) केवल ब्याज कम करती है, ऋण माफ नहीं करती। किसी एजेंट को पैसे न दें और यहाँ आधार, बैंक खाता संख्या, OTP या PIN दर्ज न करें।',
    modeCitizen: 'नागरिक मार्गदर्शिका',
    modeAdmin: 'एडमिन रखरखाव (लोकल प्रीव्यू)',
    langLabel: 'भाषा',
    tabs: {
      router: 'कार्यप्रवाह राउटर',
      schemes: 'योजनाएं एवं बैंक',
      checklist: 'चेकलिस्ट एवं फॉलो-अप',
      grievance: 'शिकायत ड्राफ्ट',
      sources: 'आधिकारिक स्रोत',
    },
    adminBadge: 'केवल लोकल ब्राउज़र स्टेजिंग',
    adminNotice:
      'यहाँ किए गए बदलाव केवल आपके ब्राउज़र के localStorage में सुरक्षित होते हैं ताकि आप JSON/CSV निर्यात कर सकें। ये नागरिकों के लिए लाइव प्रकाशित नहीं होते।',
    noLiveStatusNote:
      'कोई लाइव सरकारी या बैंक सिस्टम जुड़ा नहीं है। वर्तमान राशि, नियम और समयसीमा की पुष्टि सीधे अपने ब्लॉक मिशन मैनेजमेंट यूनिट (BMMU), SRLM या बैंक शाखा से करें।',
    loadingTitle: 'नेविगेटर तैयार हो रहा है',
    loadingMessage: 'स्रोत-आधारित SHG मार्गदर्शन और सत्यापन तिथियां लोड हो रही हैं...',
    emptyTitle: 'कोई मिलान रिकॉर्ड नहीं मिला',
    emptyMessage: 'फ़िल्टर साफ़ करें या दूसरा राज्य, क्षेत्र या स्थिति चुनें।',
    errorTitle: 'अनुरोध संसाधित नहीं हो सका',
    resetFilters: 'फ़िल्टर रीसेट करें',
    printGuide: 'गाइड प्रिंट करें',
  },
});

export function getCopy(lang) {
  return lang === 'hi' ? TRANSLATIONS.hi : TRANSLATIONS.en;
}
