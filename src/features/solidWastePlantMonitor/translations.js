/**
 * @file translations.js
 * @description Plain-language bilingual strings (English & Hindi) and SWM glossary
 * for the District Solid Waste Processing Plant Capacity, Legacy Waste and
 * Remediation Monitor (#6477).
 */

export const SUPPORTED_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

export const SWM_GLOSSARY = [
  {
    term: 'TPD (Tonnes Per Day)',
    plain: 'Metric tonnes of waste a facility is designed to handle or receives in one day. Always compare design TPD with actual operational TPD for the same reporting period.',
  },
  {
    term: 'Mass-Balance Reconciliation',
    plain: 'A simple check comparing waste entering a plant (received) against everything leaving it (compost, RDF, recyclables, rejects/inerts, and disclosed moisture/process loss).',
  },
  {
    term: 'MRF (Material Recovery Facility)',
    plain: 'A dry-waste sorting unit where paper, plastics, metals, and glass are separated for recycling or diverted to RDF.',
  },
  {
    term: 'RDF (Refuse Derived Fuel)',
    plain: 'Processed high-calorific dry waste (often shredded non-recyclable plastics/textiles) sent to cement kilns or waste-to-energy boilers.',
  },
  {
    term: 'WtE (Waste-to-Energy)',
    plain: 'A thermal plant burning processed waste or RDF to generate electricity or steam, regulated for stack emissions and fly-ash disposal.',
  },
  {
    term: 'Legacy Waste',
    plain: 'Old, mixed waste accumulated over years in open dumpsites before modern segregated processing began.',
  },
  {
    term: 'Bio-mining / Bio-remediation',
    plain: 'Excavating, stabilizing, and screening legacy dumpsite mounds into soil-like bio-earth, recyclable/RDF fractions, and inert debris to reclaim land.',
  },
  {
    term: 'Inerts / Rejects',
    plain: 'Non-recyclable, non-compostable residue (stones, silt, glass fines, processing rejects) that should go to an engineered sanitary landfill.',
  },
  {
    term: 'SLF (Sanitary Landfill)',
    plain: 'A lined, engineered disposal site with leachate collection and drainage — distinct from an unlined open dumpsite.',
  },
  {
    term: 'Form IV Annual Return',
    plain: 'Annual municipal solid waste report submitted by an Urban Local Body (ULB) to its State Pollution Control Board (SPCB/PCC) under the SWM Rules.',
  },
  {
    term: 'ULB / SPCB / CPCB / NGT',
    plain: 'ULB = City civic body (runs/contracts collection and plants); SPCB/PCC = State regulator; CPCB = Central regulator; NGT = Environmental tribunal issuing compliance orders.',
  },
  {
    term: 'Missing vs. Zero',
    plain: 'A blank or unavailable entry means the municipality did not publish that number — it must never be treated as 0 tonnes.',
  },
];

const COPY = {
  en: {
    eyebrow: 'Environment & Municipal Data Transparency',
    badge: 'Illustrative Sample Data · Not a Live Feed',
    title: 'District Solid Waste Processing Plant Capacity, Legacy Waste and Remediation Monitor',
    subtitle:
      'Compare published facility capacity, waste received, processing outcomes, legacy waste remediation milestones, and inspection findings — with source provenance, reporting periods, and clear handling of missing or inconsistent municipal data.',
    disclaimerTitle: 'Important notice: informational monitor only',
    disclaimerBody:
      'This tool uses fictional illustrative facility records alongside verified links to official government portals. It does NOT connect to a live government feed, does NOT issue legal compliance verdicts, and does NOT submit grievances, RTI requests, or applications. Always verify current figures on the linked official ULB, SPCB, SBM-Urban, or CPCB portal.',
    languageLabel: 'Language',
    simulateOffline: 'Simulate offline',
    printSummary: 'Print / Save PDF',
    offlineBanner: 'You are viewing offline/cached guidance. Official external links require an internet connection to open.',
    tabs: {
      monitor: 'Plants & Legacy Data',
      inspections: 'Inspection Findings',
      authority: 'Authority & Steps',
      rules: 'Rules & Variations',
      sources: 'Official Sources',
      glossary: 'Plain Glossary',
    },
    metrics: {
      activeRecords: 'Active records',
      designCapacity: 'Published capacity (active)',
      legacyRemediated: 'Legacy waste cleared (reported)',
      attentionNeeded: 'Stale / missing / conflicting',
    },
    filters: {
      search: 'Search facility, ULB, zone, or note',
      state: 'State',
      district: 'District',
      facilityType: 'Facility type',
      verificationStatus: 'Data status',
      onlyFlagged: 'Only inconsistent / flagged records',
      reset: 'Reset filters',
      all: 'All',
    },
    emptyTitle: 'No matching facility records',
    emptyMessage: 'Try clearing one or more filters or switching back to all states to review sample plant and dumpsite disclosures.',
    loadingTitle: 'Loading facility disclosures',
    loadingMessage: 'Preparing local illustrative dataset and running mass-balance checks...',
    errorTitle: 'Could not load facility view',
    errorMessage: 'The local dataset could not be displayed right now. Retry below or inspect the official source links directly.',
    retry: 'Retry',
    sourceLastVerified: 'Last verified',
    reportingPeriod: 'Reporting period',
    notDisclosed: 'Not disclosed',
    noSourceLink: 'Primary source URL unavailable',
    draftHeading: 'Local Non-Submitting Note / Disclosure Request Draft',
    draftSub:
      'Draft questions for a ULB SWM cell or SPCB desk about missing, stale, or inconsistent figures. Personal IDs, phones, emails, OTPs, bank details, vehicle plates, GPS coordinates, and grievance/RTI reference numbers are automatically redacted before local save or print.',
  },
  hi: {
    eyebrow: 'पर्यावरण और नगर निकाय डेटा पारदर्शिता',
    badge: 'उदाहरण डेटा · लाइव फ़ीड नहीं',
    title: 'जिला ठोस कचरा प्रसंस्करण संयंत्र क्षमता, लिगेसी कचरा और सुधार मॉनिटर',
    subtitle:
      'प्रकाशित संयंत्र क्षमता, प्राप्त कचरा, प्रसंस्करण परिणाम, लिगेसी कचरा सुधार मील के पत्थर और निरीक्षण निष्कर्ष देखें — स्रोत प्रमाण, रिपोर्टिंग अवधि और अधूरे या असंगत डेटा की स्पष्ट पहचान के साथ।',
    disclaimerTitle: 'महत्वपूर्ण सूचना: केवल जानकारी हेतु मॉनिटर',
    disclaimerBody:
      'यह उपकरण आधिकारिक सरकारी पोर्टलों के सत्यापित लिंक के साथ काल्पनिक उदाहरण रिकॉर्ड दिखाता है। यह किसी लाइव सरकारी फ़ीड से नहीं जुड़ा है, कोई कानूनी अनुपालन निर्णय नहीं देता, और कोई शिकायत, RTI या आवेदन जमा नहीं करता। वर्तमान आँकड़ों के लिए हमेशा आधिकारिक ULB, SPCB, SBM-Urban या CPCB पोर्टल देखें।',
    languageLabel: 'भाषा',
    simulateOffline: 'ऑफ़लाइन मोड जाँचें',
    printSummary: 'प्रिंट / PDF सहेजें',
    offlineBanner: 'आप ऑफ़लाइन मार्गदर्शन देख रहे हैं। बाहरी आधिकारिक लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    tabs: {
      monitor: 'संयंत्र और लिगेसी डेटा',
      inspections: 'निरीक्षण निष्कर्ष',
      authority: 'अधिकारी और चरण',
      rules: 'नियम और अंतर',
      sources: 'आधिकारिक स्रोत',
      glossary: 'सरल शब्दावली',
    },
    metrics: {
      activeRecords: 'सक्रिय रिकॉर्ड',
      designCapacity: 'प्रकाशित क्षमता (सक्रिय)',
      legacyRemediated: 'निस्तारित लिगेसी कचरा',
      attentionNeeded: 'पुराने / अधूरे / विरोधाभासी',
    },
    filters: {
      search: 'संयंत्र, ULB, ज़ोन या टिप्पणी खोजें',
      state: 'राज्य',
      district: 'ज़िला',
      facilityType: 'संयंत्र प्रकार',
      verificationStatus: 'डेटा स्थिति',
      onlyFlagged: 'केवल असंगत / चिह्नित रिकॉर्ड',
      reset: 'फ़िल्टर रीसेट करें',
      all: 'सभी',
    },
    emptyTitle: 'कोई मिलता-जुलता रिकॉर्ड नहीं मिला',
    emptyMessage: 'कृपया फ़िल्टर हटाएँ या सभी राज्यों को चुनकर नमूना संयंत्र और डंपसाइट विवरण देखें।',
    loadingTitle: 'संयंत्र विवरण लोड हो रहा है',
    loadingMessage: 'स्थानीय उदाहरण डेटा और मास-बैलेंस जाँच तैयार की जा रही है...',
    errorTitle: 'डेटा दृश्य लोड नहीं हो सका',
    errorMessage: 'स्थानीय डेटा अभी प्रदर्शित नहीं किया जा सका। पुनः प्रयास करें या आधिकारिक स्रोत लिंक देखें।',
    retry: 'पुनः प्रयास करें',
    sourceLastVerified: 'अंतिम सत्यापन',
    reportingPeriod: 'रिपोर्टिंग अवधि',
    notDisclosed: 'उपलब्ध नहीं',
    noSourceLink: 'मुख्य स्रोत लिंक अनुपलब्ध',
    draftHeading: 'स्थानीय नोट / जानकारी अनुरोध ड्राफ्ट (जमा नहीं होता)',
    draftSub:
      'अधूरे, पुराने या विरोधाभासी आँकड़ों के लिए ULB SWM विभाग या SPCB हेतु प्रश्न लिखें। आधार, PAN, फ़ोन, ईमेल, OTP, बैंक विवरण, वाहन नंबर, GPS निर्देशांक और शिकायत/RTI संदर्भ संख्या स्वतः छिपा दी जाती हैं।',
  },
};

export function getCopy(locale = 'en') {
  return COPY[locale] || COPY.en;
}
