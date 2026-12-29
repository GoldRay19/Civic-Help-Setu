/**
 * Bilingual UI copy (English & Hindi) and plain-language glossary for the
 * Road Accident Victim Emergency Support and Compensation Navigator (#7288).
 */

export const COPY = {
  en: {
    eyebrow: 'Civic Help Guide · Independent & Offline-First',
    title: 'Road Accident Victim Emergency Support & Compensation Navigator',
    subtitle:
      'Emergency-first guidance covering Golden Hour care, police/medical documentation, PM-RAHAT cashless treatment, Hit-and-Run 2022, MACT routes, and verified official helplines.',
    languageLabel: 'Language',
    disclaimerStrong: 'NOT a government portal, insurer, hospital, or law firm.',
    disclaimerBody:
      'Nothing entered here is sent anywhere or submitted on your behalf. This tool does not diagnose injuries, guarantee eligibility, or provide definitive legal advice.',
    emergencyStripTitle: 'Immediate Emergency? Call First — Do Not Delay Care for Paperwork',
    offlineBanner: '[OFFLINE] You appear to be offline. Saved guidance works locally, but external official links require an internet connection.',
    loadingTitle: 'Loading road accident guidance catalog',
    loadingText: 'Preparing official source metadata and jurisdiction rules…',
    errorTitle: 'Could not load navigator view',
    errorText: 'An unexpected error prevented displaying the workspace. Your browser data was not sent anywhere.',
    retryBtn: 'Retry',
    tabs: {
      route: '1. Emergency & Route',
      docs: '2. Documents',
      compare: '3. Compare Routes',
      timeline: '4. Deadlines',
      channels: '5. Assistance',
      sources: '6. Sources',
      privacy: '7. Privacy & Gaps',
    },
    consentLabel: 'Allow saving my non-identifying scenario choices & checklist ticks in this browser only',
    saveBtn: 'Save local draft',
    clearBtn: 'Withdraw consent & clear saved data',
    printBtn: 'Print offline sheet',
    glossaryTitle: 'Plain-Language Glossary',
  },
  hi: {
    eyebrow: 'नागरिक सहायता मार्गदर्शिका · स्वतंत्र एवं ऑफ़लाइन-अनुकूल',
    title: 'सड़क दुर्घटना पीड़ित आपातकालीन सहायता और मुआवज़ा नेविगेटर',
    subtitle:
      'गोल्डन आवर देखभाल, पुलिस/चिकित्सा दस्तावेज़, PM-RAHAT कैशलेस उपचार, हिट-एंड-रन 2022, MACT मार्ग और सत्यापित आधिकारिक हेल्पलाइन की जानकारी।',
    languageLabel: 'भाषा',
    disclaimerStrong: 'यह सरकारी पोर्टल, बीमा कंपनी, अस्पताल या कानूनी फर्म नहीं है।',
    disclaimerBody:
      'यहाँ दर्ज कोई भी जानकारी कहीं भेजी या जमा नहीं की जाती। यह टूल चिकित्सा निदान, पात्रता गारंटी या अंतिम कानूनी सलाह नहीं देता।',
    emergencyStripTitle: 'आपातकालीन स्थिति? पहले कॉल करें — काग़ज़ात के लिए इलाज न रोकें',
    offlineBanner: '[OFFLINE] आप ऑफ़लाइन हैं। मार्गदर्शिका स्थानीय रूप से उपलब्ध है, परंतु बाहरी आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'सड़क दुर्घटना मार्गदर्शन सूची लोड हो रही है',
    loadingText: 'आधिकारिक स्रोत विवरण और राज्य नियम तैयार किए जा रहे हैं…',
    errorTitle: 'नेविगेटर दृश्य लोड नहीं हो सका',
    errorText: 'अप्रत्याशित त्रुटि के कारण यह पेज नहीं खुल सका। आपका कोई डेटा कहीं नहीं भेजा गया।',
    retryBtn: 'पुनः प्रयास करें',
    tabs: {
      route: '1. आपातकाल व मार्ग',
      docs: '2. दस्तावेज़',
      compare: '3. मार्ग तुलना',
      timeline: '4. समय-सीमा',
      channels: '5. सहायता चैनल',
      sources: '6. स्रोत',
      privacy: '7. गोपनीयता व सुधार',
    },
    consentLabel: 'केवल इस ब्राउज़र में मेरे गैर-पहचान वाले विकल्प और चेकलिस्ट को सहेजने की अनुमति दें',
    saveBtn: 'स्थानीय ड्राफ्ट सहेजें',
    clearBtn: 'सहमति वापस लें व डेटा मिटाएँ',
    printBtn: 'ऑफ़लाइन शीट प्रिंट करें',
    glossaryTitle: 'सरल भाषा शब्दावली',
  },
};

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Golden Hour',
    meaning: 'The critical first hour after traumatic injury when rapid medical care greatly improves survival and recovery.',
  },
  {
    term: 'PM-RAHAT (formerly Cashless Treatment Scheme, 2025)',
    meaning: 'Central scheme notified under Section 162 MV Act providing up to ₹1.5 lakh / 7 days of cashless emergency trauma care at designated hospitals (amended S.O. 952(E), Feb 2026).',
  },
  {
    term: 'Rah-Veer (Good Samaritan)',
    meaning: 'Any bystander who rushes a road-accident victim to hospital. Protected under Section 134A MV Act from civil/criminal liability and forced payment or harassment.',
  },
  {
    term: 'MLC (Medico-Legal Case)',
    meaning: 'Hospital entry recording an injury caused by an accident for medical and legal documentation. Treatment must never wait for paper FIRs.',
  },
  {
    term: 'eDAR / FAR / IAR / DAR',
    meaning: 'Electronic Detailed Accident Report system linking police (First, Interim, Detailed Accident Reports), hospitals (TMS 2.0), insurers, and MACT.',
  },
  {
    term: 'TMS 2.0',
    meaning: 'National Health Authority Transaction Management System used by PM-JAY / designated hospitals to log PM-RAHAT cashless trauma treatment.',
  },
  {
    term: 'MVAF (Motor Vehicle Accident Fund)',
    meaning: 'Statutory fund used to settle PM-RAHAT hospital reimbursements and Hit-and-Run 2022 compensation payouts.',
  },
  {
    term: 'Hit-and-Run Motor Accident',
    meaning: 'An accident involving a motor vehicle whose identity cannot be ascertained despite reasonable police efforts (Section 161 MV Act).',
  },
  {
    term: 'MACT (Motor Accidents Claims Tribunal)',
    meaning: 'Specialized Tribunal adjudicating motor-vehicle accident compensation claims (Sections 164 & 166 MV Act).',
  },
  {
    term: 'Claims Enquiry Officer',
    meaning: 'State-notified revenue authority (commonly SDM / Sub-Divisional Magistrate) handling verification of Hit-and-Run 2022 compensation claims.',
  },
  {
    term: 'DLSA / SLSA / NALSA (15100)',
    meaning: 'District, State, and National Legal Services Authorities providing free legal advice and representation to eligible victims and families.',
  },
]);
