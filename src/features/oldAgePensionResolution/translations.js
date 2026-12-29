/**
 * @file translations.js
 * @description Bilingual (English / Hindi) interface labels and plain-language
 * glossary for Old Age Pension Life Certificate and Payment Failure Resolution
 * (#7293).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    eyebrow: 'Civic Service Workflow • #7293',
    badge: 'Independent Guide',
    title: 'Old Age Pension Life Certificate & Payment Failure Resolution',
    subtitle:
      'Find official life-certificate channels, troubleshoot authentication and bank/DBT failures, prepare evidence safely, and route grievances to the verified authority for your scheme and state.',
    offlineBanner:
      'Offline mode: cached guidance and your local browser tracker remain usable, but external official portals cannot be opened until reconnected.',
    liveStatusWarning:
      'No live integration: this guide does not fetch live pension, Jeevan Pramaan, PFMS, or NPCI status. Always verify live records directly on official .gov.in / .nic.in portals.',
    tabs: {
      route: '1. Route & Channels',
      troubleshoot: '2. Auth & Bank Fix',
      checklist: '3. Checklist & Draft',
      followup: '4. Follow-Up Log',
      escalation: '5. Escalation',
      sources: '6. Official Sources',
      admin: '7. Admin Maintenance',
      glossary: '8. Glossary',
    },
    formHeading: 'Jurisdiction & Issue Selector',
    schemeLabel: 'Pension Scheme / Administering Type',
    stateLabel: 'State / UT',
    problemLabel: 'What do you need help with?',
    ageLabel: 'Age Band',
    mobilityLabel: 'Preferred Submission Mode / Mobility',
    authFailureLabel: 'Authentication Failure Type',
    paymentIssueLabel: 'Payment Delay / Bank Issue Type',
    monthsDelayedLabel: 'Months Delayed (0–120)',
    bankDaysLabel: 'Days Since Written Bank Complaint (optional)',
    bankRejectedLabel: 'Bank rejected complaint or gave an unsatisfactory reply',
    refDateLabel: 'Reference Date for Freshness Check',
    resetBtn: 'Reset Saved Local Data',
    clearConfirmMsg: 'Local browser notes, selections, and admin overrides cleared.',
    problemOptions: {
      life_certificate_channel: 'Life-certificate submission channel / offline option',
      auth_failure: 'Authentication failure (face / fingerprint / OTP / wrong PDA)',
      delayed_credit: 'Delayed or stopped pension credit',
      bank_correction: 'Bank correction / NPCI-DBT / PFMS rejection',
      escalation: 'Escalate unresolved grievance / Ombudsman check',
    },
    ageOptions: {
      '60_79': '60–79 years',
      '80_plus': '80+ years (Super-senior rules where applicable)',
      under_60_check: 'Under 60 (Check eligibility / different scheme)',
    },
    mobilityOptions: {
      self_digital: 'Self-service smartphone / online',
      assisted_centre: 'Assisted kiosk (CSC / e-Seva) or bank branch',
      home_doorstep: 'Doorstep visit (IPPB / PSB Alliance)',
      bedridden_exception: 'Bedridden / hospitalised / medical exception',
    },
  },
  hi: {
    eyebrow: 'नागरिक सेवा कार्यप्रवाह • #7293',
    badge: 'स्वतंत्र मार्गदर्शिका',
    title: 'वृद्धावस्था पेंशन जीवन प्रमाण पत्र एवं भुगतान विफलता समाधान',
    subtitle:
      'आधिकारिक जीवन प्रमाण पत्र चैनल खोजें, प्रमाणीकरण व बैंक/DBT समस्याओं का समाधान समझें, दस्तावेज़ सुरक्षित रूप से तैयार करें और सही शिकायत प्राधिकरण चुनें।',
    offlineBanner:
      'ऑफ़लाइन मोड: सहेजी गई मार्गदर्शिका और स्थानीय ट्रैकर उपलब्ध हैं, लेकिन बाहरी आधिकारिक पोर्टल इंटरनेट जुड़ने पर ही खुलेंगे।',
    liveStatusWarning:
      'कोई लाइव एकीकरण नहीं: यह गाइड लाइव पेंशन, जीवन प्रमाण, PFMS या NPCI स्थिति नहीं दिखाती। लाइव स्थिति हमेशा आधिकारिक .gov.in / .nic.in पोर्टल पर जांचें।',
    tabs: {
      route: '1. रूट व चैनल',
      troubleshoot: '2. प्रमाणीकरण व बैंक सुधार',
      checklist: '3. चेकलिस्ट व ड्राफ्ट',
      followup: '4. फॉलो-अप लॉग',
      escalation: '5. शिकायत व एस्केलेशन',
      sources: '6. आधिकारिक स्रोत',
      admin: '7. एडमिन रखरखाव',
      glossary: '8. शब्दावली',
    },
    formHeading: 'योजना, राज्य एवं समस्या चयन',
    schemeLabel: 'पेंशन योजना / प्रशासन प्रकार',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    problemLabel: 'आपको किस सहायता की आवश्यकता है?',
    ageLabel: 'आयु वर्ग',
    mobilityLabel: 'जीवन प्रमाण पत्र जमा करने की सुविधा / गतिशीलता',
    authFailureLabel: 'प्रमाणीकरण विफलता का प्रकार',
    paymentIssueLabel: 'भुगतान विलंब / बैंक समस्या का प्रकार',
    monthsDelayedLabel: 'विलंबित महीने (0–120)',
    bankDaysLabel: 'बैंक को लिखित शिकायत के बाद बीते दिन (वैकल्पिक)',
    bankRejectedLabel: 'बैंक ने शिकायत अस्वीकार कर दी या असंतोषजनक जवाब दिया',
    refDateLabel: 'स्रोत ताज़गी जांच हेतु संदर्भ तिथि',
    resetBtn: 'सहेजा गया स्थानीय डेटा रीसेट करें',
    clearConfirmMsg: 'स्थानीय ब्राउज़र नोट्स, चयन और एडमिन ओवरराइड हटा दिए गए।',
    problemOptions: {
      life_certificate_channel: 'जीवन प्रमाण पत्र जमा चैनल / ऑफ़लाइन विकल्प',
      auth_failure: 'प्रमाणीकरण विफलता (चेहरा / फिंगरप्रिंट / OTP / गलत PDA)',
      delayed_credit: 'विलंबित या रुकी हुई पेंशन',
      bank_correction: 'बैंक सुधार / NPCI-DBT / PFMS अस्वीकृति',
      escalation: 'लंबित शिकायत का एस्केलेशन / लोकपाल जांच',
    },
    ageOptions: {
      '60_79': '60–79 वर्ष',
      '80_plus': '80+ वर्ष (अति-वरिष्ठ नियम जहां लागू हों)',
      under_60_check: '60 वर्ष से कम (पात्रता / अन्य योजना जांचें)',
    },
    mobilityOptions: {
      self_digital: 'स्वयं स्मार्टफोन / ऑनलाइन',
      assisted_centre: 'सहायता केंद्र (CSC / ई-सेवा) या बैंक शाखा',
      home_doorstep: 'घर पर सेवा (IPPB / PSB डोरस्टेप)',
      bedridden_exception: 'शय्याग्रस्त / अस्पताल में भर्ती / चिकित्सा अपवाद',
    },
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'NSAP / IGNOAPS',
    plain:
      'National Social Assistance Programme — Indira Gandhi National Old Age Pension Scheme. A Central-plus-State scheme providing a baseline central pension for BPL citizens aged 60+, often topped up by states.',
  },
  {
    term: 'DLC (Jeevan Pramaan)',
    plain:
      'Digital Life Certificate generated electronically using Aadhaar Face Authentication or a registered biometric device when your Pension Disbursing Authority is onboarded.',
  },
  {
    term: 'PDA (Pension Disbursing Authority)',
    plain:
      'The office or agency responsible for paying your pension (for example, CPAO/bank, SPARSH, State Treasury, District Social Welfare Office, or EPFO). Selecting the wrong PDA causes sync failure.',
  },
  {
    term: 'PPO / Sanction ID',
    plain:
      'Pension Payment Order or state sanction reference identifying your pension file. Keep the actual number off public or third-party helper tools.',
  },
  {
    term: 'NPCI / BASE (Aadhaar-DBT Mapping)',
    plain:
      'National Payments Corporation of India mapper that tells Direct Benefit Transfer (DBT) systems which single bank account should receive Aadhaar-based credits. BASE is NPCI’s official consumer tool to check or request seeding.',
  },
  {
    term: 'PFMS (Know Your Payment)',
    plain:
      'Public Financial Management System portal used by governments to validate bank accounts and release DBT funds. Use pfms.nic.in directly to inspect rejections or credit status.',
  },
  {
    term: 'CPENGRAMS vs CPGRAMS vs EPFiGMS',
    plain:
      'CPENGRAMS serves Central Government pensioners; EPFiGMS serves EPFO EPS-95 pensioners; CPGRAMS handles general public grievances including routed state issues. Picking the right portal prevents rerouting delays.',
  },
  {
    term: 'RBI Integrated Ombudsman (CMS)',
    plain:
      'Free Reserve Bank of India escalation portal (cms.rbi.org.in, helpline 14448) for bank-side deficiencies. You must usually complain to your bank in writing first and wait 30 days unless rejected or answered unsatisfactorily.',
  },
  {
    term: 'Dormant / Re-KYC Block',
    plain:
      'A bank restriction triggered by inactivity or expired KYC documents. It can bounce pension credits back to the government pool until reactivated at the branch.',
  },
  {
    term: 'Mustering / Varshik Satyapan',
    plain:
      'Annual proof-of-life verification used by several state old-age pension schemes (such as Kerala LSGD mustering or Rajasthan RajSSP verification).',
  },
]);
