/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) copy plus civic glossary
 * for Issue #6953: Public Land Encroachment Record Lookup & Lawful Complaint Pathway.
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

const COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Information & Navigation Aid',
    badge: 'Local-Only • Not a Govt Portal',
    title: 'Public Land Encroachment Record Lookup & Lawful Complaint Pathway',
    subtitle:
      'Identify the right central, state, district, or local-body authority, review official land-record sources with freshness dates, prepare documents, understand lawful process stages, and track masked notes locally.',
    nonImpersonationTitle: 'Not a Government Service or Legal Determination',
    nonImpersonationBody:
      'Civic Help Setu is an information and navigation aid only. It does not file or submit complaints, verify land ownership or encroachment legality, dispatch emergency help, or guarantee enforcement outcomes. All notes stay on this device.',
    emergencyPrefix: 'Immediate danger or structural/safety hazard?',
    emergencyBody:
      'Call 112 (National Emergency), local police, or the municipal disaster control room directly. Do not confront occupants or rely on this page for urgent dispatch.',
    offlineTitle: 'You are currently offline',
    offlineBody:
      'Saved checklists, local notes, and this reference guide remain usable offline. Official government record portals require an active internet connection.',
    corruptRecovered:
      'Corrupted local workspace data cleared safely. Fresh local storage initialized.',
    lowBandwidthLabel: 'Compact / print view',
    languageLabel: 'Language',
    tabs: {
      pathway: '1. Guided Pathway',
      sources: '2. Records & Sources',
      documents: '3. Documents & Stages',
      tracker: '4. Tracker & Corrections',
      escalation: '5. Escalation & Glossary',
    },
    loadingTitle: 'Loading land record pathway',
    loadingMessage: 'Preparing jurisdiction profiles and official source freshness metadata…',
    errorTitle: 'Could not load public land pathway catalog',
    errorMessage:
      'The reference catalog failed to load right now. You can retry without losing any locally saved notes.',
    retryLabel: 'Retry loading catalog',
  },
  hi: {
    eyebrow: 'नागरिक जानकारी एवं मार्गदर्शन सहायता',
    badge: 'केवल स्थानीय • सरकारी पोर्टल नहीं',
    title: 'सार्वजनिक भूमि अतिक्रमण अभिलेख खोज एवं वैध शिकायत मार्ग',
    subtitle:
      'केंद्र, राज्य, जिला या स्थानीय निकाय के सही प्राधिकरण की पहचान करें, सत्यापन तिथियों के साथ आधिकारिक भूमि अभिलेख स्रोत देखें, दस्तावेज़ तैयार करें, वैध प्रक्रिया के चरण समझें और मास्क्ड नोट्स केवल अपने डिवाइस पर सहेजें।',
    nonImpersonationTitle: 'यह सरकारी सेवा या कानूनी निर्णय नहीं है',
    nonImpersonationBody:
      'सिविक हेल्प सेतु केवल जानकारी और मार्गदर्शन का साधन है। यह शिकायत दर्ज नहीं करता, स्वामित्व या अतिक्रमण की वैधता तय नहीं करता, आपातकालीन सहायता नहीं भेजता और परिणाम की गारंटी नहीं देता। सभी नोट्स केवल इसी डिवाइस पर रहते हैं।',
    emergencyPrefix: 'तत्काल खतरा या संरचनात्मक/सुरक्षा आपातस्थिति?',
    emergencyBody:
      'सीधे 112 (राष्ट्रीय आपातकालीन नंबर), स्थानीय पुलिस या नगर निगम आपदा नियंत्रण कक्ष से संपर्क करें। किसी से प्रत्यक्ष विवाद न करें।',
    offlineTitle: 'आप अभी ऑफ़लाइन हैं',
    offlineBody:
      'सहेजी गई चेकलिस्ट, स्थानीय नोट्स और यह मार्गदर्शिका ऑफ़लाइन उपलब्ध हैं। आधिकारिक सरकारी पोर्टल खोलने के लिए इंटरनेट आवश्यक है।',
    corruptRecovered:
      'खराब स्थानीय डेटा सुरक्षित रूप से हटा दिया गया है और नया स्थानीय संग्रह शुरू किया गया है।',
    lowBandwidthLabel: 'सक्षिप्त / प्रिंट दृश्य',
    languageLabel: 'भाषा',
    tabs: {
      pathway: '1. निर्देशित मार्ग',
      sources: '2. अभिलेख व स्रोत',
      documents: '3. दस्तावेज़ व चरण',
      tracker: '4. ट्रैकर व सुधार',
      escalation: '5. अपील व शब्दावली',
    },
    loadingTitle: 'भूमि अभिलेख मार्ग लोड हो रहा है',
    loadingMessage: 'क्षेत्राधिकार प्रोफ़ाइल और आधिकारिक स्रोत सत्यापन जानकारी तैयार की जा रही है…',
    errorTitle: 'सार्वजनिक भूमि मार्ग कैटलॉग लोड नहीं हो सका',
    errorMessage:
      'संदर्भ कैटलॉग अभी लोड नहीं हो पाया। आप अपने सहेजे गए नोट्स खोए बिना पुनः प्रयास कर सकते हैं।',
    retryLabel: 'कैटलॉग पुनः लोड करें',
  },
});

export const LAND_GLOSSARY = Object.freeze([
  {
    term: 'RoR / Khatauni / 7-12 / RTC / Patta',
    meaning:
      'Official Record of Rights maintained by state revenue departments showing parcel classification (private vs. government), survey/khasra number, and land-use remarks. Names vary by state.',
  },
  {
    term: 'Poramboke / Gairan / Khasmahal / Sarkari',
    meaning:
      'State-specific revenue labels commonly used for government-vested or public-purpose land (roads, tanks, grazing lands, drains, institutional plots). Always confirm current status from a certified revenue extract.',
  },
  {
    term: 'Gochar / Gauchar / Shamlat / Village Commons',
    meaning:
      'Shared village land such as grazing grounds, threshing floors, burial grounds, or ponds often co-managed by the Gram Panchayat / Gram Sabha under state Panchayat or Revenue Acts.',
  },
  {
    term: 'FMB / Tippan / Shajra / Naksha',
    meaning:
      'Official survey sketch or cadastral map showing plot boundaries and measurements. Needed to compare site observations objectively before filing a demarcation request.',
  },
  {
    term: 'Panchnama / Field Inspection Report',
    meaning:
      'Written factual record prepared by a revenue or municipal officer during an official site inspection in the presence of witnesses, following statutory procedure.',
  },
  {
    term: 'Show-Cause Notice & Due Process',
    meaning:
      'A formal notice issued by the competent authority giving an occupant an opportunity to present documents before any lawful eviction or demolition order is passed.',
  },
  {
    term: 'Stay Order / Sub Judice',
    meaning:
      'A court or tribunal order temporarily pausing administrative action while a legal dispute is heard. Officers cannot bypass an active stay order.',
  },
  {
    term: 'Rule Version & Last-Verified Date',
    meaning:
      'Metadata shown beside every official link indicating when Civic Help Setu last checked the URL and which statutory/rule snapshot the pathway note reflects.',
  },
]);

export function getCopy(locale = 'en') {
  return COPY[locale] || COPY.en;
}
