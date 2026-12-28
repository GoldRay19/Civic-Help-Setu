/**
 * @file translations.js
 * @description Plain-language bilingual UI copy (English and Hindi) and
 * regulatory glossary for the Air Pollution Industrial Emission Complaint
 * and Monitoring Guide (#7316).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main guide workspace',
    eyebrow: 'Environment & Civic Accountability',
    title: 'Air Pollution Industrial Emission Complaint & Monitoring Guide',
    subtitle:
      'State-aware guide to identify the right pollution regulator, understand public monitoring data and its limits, distinguish observations from verified violations, prepare privacy-safe complaints, and follow outcomes.',
    disclaimerTitle: 'Independent Informational Guide — Not a Government Portal',
    disclaimerBody:
      'Civic Help Setu is an independent informational platform. It is not affiliated with CPCB, CAQM, any SPCB/PCC, MoEFCC, or the NGT. This page does not connect to live air-quality feeds, does not submit complaints, and cannot guarantee enforcement outcomes. Fees and deadlines marked "Check official portal" are not invented.',
    offlineNotice:
      'You appear to be offline. Local checklists, routing rules, and saved drafts stay available on this device; external government portals require internet access.',
    langLabel: 'Language',
    refDateLabel: 'Reference date',
    tabs: {
      route: '1. Find Regulator',
      monitoring: '2. Monitoring & Limits',
      checklist: '3. Evidence & Checklist',
      followup: '4. Follow-Up Log',
      escalation: '5. Escalation & Appeals',
      sources: '6. Official Sources',
      correction: '7. Report Gap',
      glossary: '8. Glossary',
    },
    states: {
      loadingTitle: 'Loading guide data',
      loadingMessage: 'Preparing regulator directory, monitoring standards, and local drafts...',
      errorTitle: 'Unable to display workspace',
      errorMessage: 'A local state error occurred. Retry or reset to cached reference guidance.',
      emptyLogTitle: 'No local follow-up notes yet',
      emptyLogMessage:
        'Add a privacy-safe observation or external filing reminder below. Nothing leaves your browser.',
    },
    emergencyTitle: 'Emergency Safety First — Dial 112',
    emergencyBody:
      'If you notice a sharp chemical smell, suspected gas leak, coughing/burning eyes, or visible industrial accident: move upwind immediately to open air, keep children and older adults away, and dial 112 (Emergency) or local fire/disaster services. Do not wait to fill a complaint guide.',
  },
  hi: {
    skipLink: 'मुख्य मार्गदर्शिका पर जाएँ',
    eyebrow: 'पर्यावरण और नागरिक जवाबदेही',
    title: 'वायु प्रदूषण औद्योगिक उत्सर्जन शिकायत और निगरानी मार्गदर्शिका',
    subtitle:
      'सही प्रदूषण नियामक की पहचान करने, सार्वजनिक निगरानी डेटा और उसकी सीमाओं को समझने, अवलोकन और प्रमाणित उल्लंघन में अंतर करने, और सुरक्षित शिकायत तैयार करने के लिए राज्य-आधारित मार्गदर्शिका।',
    disclaimerTitle: 'स्वतंत्र सूचनात्मक मार्गदर्शिका — सरकारी पोर्टल नहीं',
    disclaimerBody:
      'Civic Help Setu एक स्वतंत्र सूचनात्मक मंच है। इसका CPCB, CAQM, किसी भी SPCB/PCC, MoEFCC या NGT से कोई संबंध नहीं है। यह पृष्ठ लाइव एयर-क्वालिटी डेटा से नहीं जुड़ा है, शिकायत जमा नहीं करता, और कार्रवाई की गारंटी नहीं देता। असत्यापित शुल्क या समयसीमा यहाँ गढ़ी नहीं जाती।',
    offlineNotice:
      'आप ऑफ़लाइन दिखाई दे रहे हैं। स्थानीय चेकलिस्ट, रूटिंग नियम और सहेजे गए ड्राफ्ट इस डिवाइस पर उपलब्ध रहेंगे; सरकारी पोर्टल खोलने के लिए इंटरनेट आवश्यक है।',
    langLabel: 'भाषा',
    refDateLabel: 'संदर्भ तिथि',
    tabs: {
      route: '1. नियामक खोजें',
      monitoring: '2. निगरानी और सीमाएँ',
      checklist: '3. साक्ष्य और चेकलिस्ट',
      followup: '4. फॉलो-अप लॉग',
      escalation: '5. अपील और एस्केलेशन',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. त्रुटि / अंतर बताएँ',
      glossary: '8. शब्दावली',
    },
    states: {
      loadingTitle: 'मार्गदर्शिका लोड हो रही है',
      loadingMessage: 'नियामक सूची, निगरानी मानक और स्थानीय ड्राफ्ट तैयार हो रहे हैं...',
      errorTitle: 'वर्कस्पेस लोड करने में समस्या',
      errorMessage: 'एक स्थानीय त्रुटि आई। पुनः प्रयास करें या सुरक्षित संदर्भ मोड पर लौटें।',
      emptyLogTitle: 'अभी कोई स्थानीय फॉलो-अप नोट नहीं है',
      emptyLogMessage:
        'नीचे एक गोपनीयता-सुरक्षित अवलोकन या शिकायत अनुस्मारक जोड़ें। कुछ भी आपके ब्राउज़र से बाहर नहीं भेजा जाता।',
    },
    emergencyTitle: 'आपातकालीन सुरक्षा पहले — 112 पर कॉल करें',
    emergencyBody:
      'यदि तेज़ रासायनिक गंध, संदिग्ध गैस रिसाव, आँखों/गले में जलन या औद्योगिक दुर्घटना हो: तुरंत हवा की विपरीत दिशा (upwind) में खुली जगह पर जाएँ और 112 (आपातकाल) पर कॉल करें। पहले अपनी सुरक्षा सुनिश्चित करें।',
  },
});

export function getCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Air Act, 1981',
    fullName: 'Air (Prevention and Control of Pollution) Act, 1981',
    plainExplanation:
      'India’s primary statute for preventing, controlling, and abating air pollution. Establishes CPCB and SPCBs/PCCs, requires industrial Consent to Operate, and empowers closure directions under Section 31A.',
    officialRefId: 'src-air-act-1981',
  },
  {
    term: 'NAAQS (2009)',
    fullName: 'National Ambient Air Quality Standards (2009 Notification)',
    plainExplanation:
      'Legal ambient air concentration limits for 12 pollutants (including PM2.5, PM10, SO2, NO2, CO, O3, NH3, Lead, Benzene, BaP, As, Ni) notified by CPCB under Section 16(2)(h) of the Air Act. Applies uniformly across industrial, residential, and rural areas (stricter limits apply to ecologically sensitive areas).',
    officialRefId: 'src-cpcb-naaqs',
  },
  {
    term: 'AQI',
    fullName: 'National Air Quality Index',
    plainExplanation:
      'A single summary number (0–500) combining up to 8 pollutants using the highest sub-index. It shows broad public-health risk levels, NOT which specific factory caused a spike.',
    officialRefId: 'src-cpcb-airquality',
  },
  {
    term: 'CAAQMS',
    fullName: 'Continuous Ambient Air Quality Monitoring Station',
    plainExplanation:
      'Government-operated automated reference/equivalent stations measuring ambient air continuously. Still subject to calibration drift, power/data outages, and distance from a specific plant.',
    officialRefId: 'src-cpcb-airquality',
  },
  {
    term: 'NAMP',
    fullName: 'National Air Quality Monitoring Programme (Manual Stations)',
    plainExplanation:
      'Manual gravimetric/chemical sampling stations typically run periodically (e.g., twice a week) with lab analysis lag. Useful for long-term trends, not instant plume alerts.',
    officialRefId: 'src-cpcb-main',
  },
  {
    term: 'OCEMS',
    fullName: 'Online Continuous Emission Monitoring System',
    plainExplanation:
      'Sensors installed directly on chimneys/stacks in designated polluting industries reporting continuously to CPCB/SPCB portals. Downtime or calibration issues create data gaps—not automatic proof of compliance or violation.',
    officialRefId: 'src-cpcb-ocems',
  },
  {
    term: 'CTE / CTO',
    fullName: 'Consent to Establish / Consent to Operate',
    plainExplanation:
      'Mandatory SPCB/PCC permissions before building (CTE) and running (CTO) a polluting industrial unit. CTO lists stack height, fuel, emission limits, and pollution-control equipment conditions.',
    officialRefId: 'src-air-act-1981',
  },
  {
    term: 'CAQM & GRAP',
    fullName: 'Commission for Air Quality Management & Graded Response Action Plan',
    plainExplanation:
      'Statutory regional authority for Delhi-NCR and adjoining areas (parts of Haryana, UP, Rajasthan). GRAP introduces escalating emergency restrictions on fuel, DG sets, kilns, and industries when air quality worsens.',
    officialRefId: 'src-caqm',
  },
  {
    term: 'PRANA / NCAP',
    fullName: 'Portal for Regulation of Air-pollution in Non-Attainment cities',
    plainExplanation:
      'MoEFCC/CPCB tracking portal for city-level National Clean Air Programme (NCAP) action plans and fund utilization.',
    officialRefId: 'src-prana',
  },
  {
    term: 'ATR',
    fullName: 'Action-Taken Report',
    plainExplanation:
      'An official record issued after regulator inspection or complaint review showing sampling results, findings, show-cause notices, or closure/remediation directions.',
    officialRefId: 'src-cpcb-main',
  },
  {
    term: 'Low-Cost Sensor',
    fullName: 'Indicative Optical / Electrochemical Citizen Sensor',
    plainExplanation:
      'Affordable community devices helpful for spotting patterns or timing peaks. Readings are sensitive to humidity, fog, dust clogging, and lack statutory certification—so they cannot independently prove a legal violation.',
    officialRefId: 'src-cpcb-main',
  },
  {
    term: 'NGT',
    fullName: 'National Green Tribunal',
    plainExplanation:
      'Specialized statutory tribunal under the NGT Act, 2010 for substantial environmental disputes and appeals against pollution-board directions. Filing fees, limitation periods, and procedure must be checked directly on the NGT portal.',
    officialRefId: 'src-ngt',
  },
]);
