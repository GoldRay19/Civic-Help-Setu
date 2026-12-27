/**
 * Structured reference data for the Stray Animal Bite Incident Referral and
 * Municipal Response Coordination workspace (extends /animal-bite-official-care-locator).
 *
 * Content integrity rules:
 * - Every authority-specific record carries issuingAuthority, jurisdictionLevel,
 *   jurisdictionScope, sourceUrl, publishedDate, effectiveDate, lastVerifiedAt,
 *   verificationStatus, version, and amendmentHistory.
 * - Never fabricate municipal helpline numbers, live clinic stock, fees,
 *   deadlines, approvals, or individual case status.
 * - Clearly distinguish general guidance from verified official sources.
 */

export const ANIMAL_BITE_REFERRAL_STORAGE_KEY = 'chs_animal_bite_referral_v1';

export const JURISDICTION_LEVELS = Object.freeze([
  { id: 'all', label: { en: 'All jurisdictions', hi: 'सभी अधिकार क्षेत्र' } },
  { id: 'national', label: { en: 'National (Union)', hi: 'राष्ट्रीय (केंद्र)' } },
  { id: 'state', label: { en: 'State / UT', hi: 'राज्य / केंद्र शासित प्रदेश' } },
  { id: 'district', label: { en: 'District Health Office', hi: 'जिला स्वास्थ्य कार्यालय' } },
  { id: 'municipal', label: { en: 'Municipal / Local Body', hi: 'नगर पालिका / स्थानीय निकाय' } },
  { id: 'agency', label: { en: 'Statutory Board / Agency', hi: 'सांविधिक बोर्ड / एजेंसी' } },
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'superseded',
  'unavailable',
  'incomplete',
]);

export const STALE_THRESHOLD_DAYS = 180;

export const FIRST_RESPONSE_STEPS = Object.freeze([
  {
    id: 'step-safety',
    order: 1,
    kind: 'general_guidance',
    title: {
      en: 'Move to a safe place and check for urgent injury',
      hi: 'सुरक्षित स्थान पर जाएँ और गंभीर चोट की जाँच करें',
    },
    detail: {
      en: 'Put distance between yourself and the animal. Do not try to capture, chase, or harm the animal. If there is heavy bleeding, a bite to the face/neck, breathing difficulty, or loss of consciousness, call local emergency medical services immediately.',
      hi: 'स्वयं को जानवर से सुरक्षित दूरी पर रखें। जानवर को पकड़ने या नुकसान पहुँचाने की कोशिश न करें। यदि भारी रक्तस्राव, चेहरे/गर्दन पर काटने या गंभीर लक्षण हों, तो तुरंत स्थानीय आपातकालीन चिकित्सा सेवा से संपर्क करें।',
    },
    sourceRefId: 'abr-nat-erss-112',
  },
  {
    id: 'step-medical',
    order: 2,
    kind: 'general_guidance',
    title: {
      en: 'Seek prompt professional medical evaluation',
      hi: 'शीघ्र योग्य चिकित्सक से जाँच कराएँ',
    },
    detail: {
      en: 'General public-health guidance advises washing minor wounds gently with soap and running water and going promptly to a licensed clinician or public health facility. Only a qualified clinician decides treatment, tetanus protection, anti-rabies vaccine (ARV), or immunoglobulin (RIG).',
      hi: 'सामान्य जन-स्वास्थ्य मार्गदर्शन के अनुसार घाव को साबुन और बहते पानी से धोएँ और शीघ्र सरकारी या पंजीकृत चिकित्सा केंद्र जाएँ। उपचार, टीके (ARV) या इम्युनोग्लोबुलिन (RIG) का निर्णय केवल चिकित्सक ही करता है।',
    },
    sourceRefId: 'abr-nat-ncdc-nrcp',
  },
  {
    id: 'step-facility',
    order: 3,
    kind: 'official_referral',
    title: {
      en: 'Locate an official public health facility',
      hi: 'आधिकारिक सरकारी स्वास्थ्य केंद्र खोजें',
    },
    detail: {
      en: 'Check your State/UT health portal, District Hospital directory, or the national ORS portal to find a public facility and confirm service hours directly before travelling if your condition is non-emergency.',
      hi: 'अपने राज्य/केंद्र शासित प्रदेश के स्वास्थ्य पोर्टल, जिला अस्पताल सूची या राष्ट्रीय ORS पोर्टल से सरकारी केंद्र देखें और गैर-आपात स्थिति में जाने से पहले समय की पुष्टि करें।',
    },
    sourceRefId: 'abr-nat-ors-portal',
  },
  {
    id: 'step-municipal',
    order: 4,
    kind: 'official_referral',
    title: {
      en: 'Report stray-animal risk to the local municipal body',
      hi: 'स्थानीय नगर निकाय को लावारिस पशु जोखिम की सूचना दें',
    },
    detail: {
      en: 'Use your municipality’s published grievance desk or veterinary cell for stray-dog vaccination, sterilisation, or public-safety follow-up. Municipal response rules are separate from medical care and vary by city.',
      hi: 'टीकाकरण, नसबंदी या सार्वजनिक सुरक्षा फॉलो-अप के लिए अपनी नगर पालिका के प्रकाशित शिकायत केंद्र या पशु चिकित्सा शाखा से संपर्क करें। नगर निकाय प्रक्रियाएँ चिकित्सा उपचार से अलग हैं।',
    },
    sourceRefId: 'abr-ag-awbi-abc',
  },
  {
    id: 'step-chronology',
    order: 5,
    kind: 'general_guidance',
    title: {
      en: 'Keep a privacy-safe incident chronology',
      hi: 'गोपनीयता-सुरक्षित घटना विवरण सुरक्षित रखें',
    },
    detail: {
      en: 'Record dates, general locality, facility name, and written acknowledgement IDs without storing Aadhaar numbers, passwords, OTPs, bank details, or unnecessary personal documents. Keep your own notes separate from official status.',
      hi: 'तिथि, सामान्य क्षेत्र, केंद्र का नाम और लिखित पावती संख्या दर्ज करें। आधार संख्या, पासवर्ड, OTP, बैंक विवरण या अनावश्यक दस्तावेज़ न रखें। अपने नोट्स को आधिकारिक स्थिति से अलग रखें।',
    },
    sourceRefId: null,
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-medical-priority',
    label: {
      en: 'Prompt medical evaluation prioritised',
      hi: 'शीघ्र चिकित्सा मूल्यांकन को प्राथमिकता दी गई',
    },
    required: true,
    category: 'first_response',
    hint: {
      en: 'Confirm the person has been directed to a licensed health facility.',
      hi: 'सुनिश्चित करें कि घायल व्यक्ति को पंजीकृत स्वास्थ्य केंद्र भेजा गया है।',
    },
  },
  {
    id: 'chk-emergency-triage',
    label: {
      en: 'Emergency symptoms routed to emergency care',
      hi: 'गंभीर लक्षणों के लिए आपातकालीन सेवा चुनी गई',
    },
    required: true,
    category: 'first_response',
    hint: {
      en: 'Use local emergency services (e.g., 112 where active) for severe bleeding or urgent trauma.',
      hi: 'भारी रक्तस्राव या गंभीर चोट में स्थानीय आपातकालीन सेवा (जहाँ लागू हो, 112) से संपर्क करें।',
    },
  },
  {
    id: 'chk-jurisdiction',
    label: {
      en: 'District and locality identified',
      hi: 'जिला और सामान्य क्षेत्र की पहचान की गई',
    },
    required: true,
    category: 'referral',
    hint: {
      en: 'Do not enter a full home address or personal ID numbers; a ward or landmark is enough.',
      hi: 'पूरा घर का पता या पहचान संख्या न लिखें; वार्ड या प्रमुख स्थान पर्याप्त है।',
    },
  },
  {
    id: 'chk-official-directory',
    label: {
      en: 'Official health facility directory checked',
      hi: 'आधिकारिक स्वास्थ्य केंद्र निर्देशिका जाँची गई',
    },
    required: true,
    category: 'referral',
    hint: {
      en: 'Check State/UT health portal or District Hospital page for the authoritative listing.',
      hi: 'आधिकारिक सूची के लिए राज्य स्वास्थ्य पोर्टल या जिला अस्पताल पृष्ठ देखें।',
    },
  },
  {
    id: 'chk-contact-verified',
    label: {
      en: 'Facility contact verified',
      hi: 'स्वास्थ्य केंद्र का संपर्क सत्यापित किया गया',
    },
    required: true,
    category: 'referral',
    hint: {
      en: 'Confirm phone numbers and OPD timings directly with the facility before relying on cached pages.',
      hi: 'पुरानी जानकारी पर निर्भर न रहें; सीधे केंद्र से समय और संपर्क सत्यापित करें।',
    },
  },
  {
    id: 'chk-access-needs',
    label: {
      en: 'Transport or access needs considered',
      hi: 'आवागमन या पहुँच संबंधी आवश्यकताएँ देखी गईं',
    },
    required: false,
    category: 'referral',
    hint: {
      en: 'Note wheelchair access, accompaniment, or language support questions to ask the facility.',
      hi: 'व्हीलचेयर पहुँच, सहायक या भाषा सहायता के बारे में केंद्र से पूछें।',
    },
  },
  {
    id: 'chk-clinical-boundary',
    label: {
      en: 'Clinical advice left to professionals',
      hi: 'चिकित्सीय निर्णय योग्य चिकित्सकों पर छोड़ा गया',
    },
    required: true,
    category: 'safety',
    hint: {
      en: 'This portal does not diagnose bites, prescribe vaccines, or guarantee outcomes.',
      hi: 'यह पोर्टल निदान या उपचार तय नहीं करता और न ही परिणाम की गारंटी देता है।',
    },
  },
  {
    id: 'chk-followup-recorded',
    label: {
      en: 'Follow-up instructions recorded',
      hi: 'फॉलो-अप निर्देश दर्ज किए गए',
    },
    required: false,
    category: 'followup',
    hint: {
      en: 'Keep only non-sensitive dates, department names, and clinician-given follow-up reminders.',
      hi: 'केवल गैर-संवेदनशील तिथि, विभाग का नाम और चिकित्सक द्वारा बताए गए फॉलो-अप नोट करें।',
    },
  },
]);

export const INITIAL_SOURCE_RECORDS = Object.freeze([
  {
    id: 'abr-nat-mohfw',
    title: 'Ministry of Health and Family Welfare (MoHFW) Portal',
    recordType: 'health_authority',
    issuingAuthority: 'Ministry of Health and Family Welfare, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'India (All States & UTs)',
    sourceUrl: 'https://mohfw.gov.in/',
    publishedDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedAt: '2026-11-15',
    verificationStatus: 'verified',
    sourceKind: 'official',
    summary: 'Central portal for national health advisories, disease-control programmes, and links to State/UT health departments.',
    limitations: 'Does not publish live district-clinic stock or individual appointment status.',
    contactNote: 'Use published links on the official portal; verify district contacts separately.',
    version: '1.1',
    amendmentHistory: [
      { version: '1.0', date: '2025-09-10', note: 'Initial catalog entry verified against official portal root.' },
      { version: '1.1', date: '2026-11-15', note: 'Re-verified HTTPS reachability and jurisdiction scope label.' },
    ],
  },
  {
    id: 'abr-nat-ncdc-nrcp',
    title: 'National Rabies Control Programme (NRCP) — NCDC',
    recordType: 'guideline',
    issuingAuthority: 'National Centre for Disease Control (NCDC), MoHFW',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'India (National Programme Guidance)',
    sourceUrl: 'https://ncdc.mohfw.gov.in/',
    publishedDate: '2024-03-01',
    effectiveDate: '2024-03-01',
    lastVerifiedAt: '2026-10-20',
    verificationStatus: 'verified',
    sourceKind: 'official',
    summary: 'Official national programme hub publishing rabies prevention frameworks and technical guidelines for States and clinicians.',
    limitations: 'Technical guidelines support clinicians; residents must follow an examining doctor’s decision.',
    contactNote: 'Public helpline availability varies by State; check State health circulars.',
    version: '1.0',
    amendmentHistory: [
      { version: '1.0', date: '2026-10-20', note: 'Catalogued NCDC programme portal as authoritative national reference.' },
    ],
  },
  {
    id: 'abr-nat-ors-portal',
    title: 'Online Registration System (ORS) — Public Hospital Directory',
    recordType: 'facility_directory',
    issuingAuthority: 'National Informatics Centre (NIC) / MoHFW',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'Participating Government Hospitals across India',
    sourceUrl: 'https://ors.gov.in/',
    publishedDate: '2023-06-01',
    effectiveDate: '2023-06-01',
    lastVerifiedAt: '2026-11-01',
    verificationStatus: 'verified',
    sourceKind: 'official',
    summary: 'Official portal listing participating public hospitals for outpatient information and registration where supported.',
    limitations: 'Not all district hospitals, CHCs, or PHCs participate; emergency bite care should not wait for online booking.',
    contactNote: 'Confirm anti-rabies clinic timing directly at the hospital.',
    version: '1.0',
    amendmentHistory: [
      { version: '1.0', date: '2026-11-01', note: 'Added participating-hospital caveat and emergency warning.' },
    ],
  },
  {
    id: 'abr-nat-nhm-portal',
    title: 'National Health Mission (NHM) Portal',
    recordType: 'health_authority',
    issuingAuthority: 'National Health Mission, MoHFW',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'India (Union Framework implemented via States/UTs)',
    sourceUrl: 'https://nhm.gov.in/',
    publishedDate: '2022-04-01',
    effectiveDate: '2022-04-01',
    lastVerifiedAt: '2025-12-10',
    verificationStatus: 'stale',
    sourceKind: 'official',
    summary: 'National mission portal referencing public primary and secondary health infrastructure frameworks across States.',
    limitations: 'Record is older than 180 days since last manual check. Confirm current links and State-level programme pages before relying on it.',
    contactNote: 'State NHM societies publish local facility directories separately.',
    version: '1.0',
    amendmentHistory: [
      { version: '1.0', date: '2025-12-10', note: 'Last verified; flagged stale pending periodic link review.' },
    ],
  },
  {
    id: 'abr-nat-erss-112',
    title: 'Emergency Response Support System (ERSS — 112)',
    recordType: 'emergency_contact',
    issuingAuthority: 'Ministry of Home Affairs, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionScope: 'India (Participating States/UTs)',
    sourceUrl: 'https://112.gov.in/',
    publishedDate: '2023-01-01',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-11-10',
    verificationStatus: 'verified',
    sourceKind: 'official',
    summary: 'Unified emergency portal for urgent medical, police, or fire distress calls across participating States and UTs.',
    limitations: 'Civic Help Setu cannot place calls, dispatch ambulances, or confirm real-time dispatch response times.',
    contactNote: 'Single emergency number 112 (confirm local ambulance 108/102 availability with your State health authority).',
    version: '1.0',
    amendmentHistory: [
      { version: '1.0', date: '2026-11-10', note: 'Verified ERSS portal link; added non-dispatch disclaimer.' },
    ],
  },
  {
    id: 'abr-ag-awbi-abc',
    title: 'Animal Welfare Board of India (AWBI) — ABC Rules, 2023',
    recordType: 'municipal_framework',
    issuingAuthority: 'Animal Welfare Board of India (Statutory Body under PCA Act, 1960)',
    jurisdictionLevel: 'agency',
    jurisdictionScope: 'India (Statutory Guidance for Local Bodies)',
    sourceUrl: 'https://awbi.gov.in/',
    publishedDate: '2023-03-10',
    effectiveDate: '2023-03-10',
    lastVerifiedAt: '2026-10-05',
    verificationStatus: 'verified',
    sourceKind: 'official',
    summary: 'Statutory board portal publishing Animal Birth Control (ABC) Rules, 2023 framework governing humane dog sterilisation and anti-rabies vaccination by local bodies.',
    limitations: 'AWBI issues rules and monitoring guidance; day-to-day field response is executed by the local municipality, not AWBI.',
    contactNote: 'Does not supersede State municipal acts or court orders applicable in a specific jurisdiction.',
    version: '1.2',
    amendmentHistory: [
      { version: '1.0', date: '2023-03-10', note: 'Referenced ABC Rules, 2023 notification.' },
      { version: '1.1', date: '2025-05-01', note: 'Separated municipal execution duties from statutory rule framing.' },
      { version: '1.2', date: '2026-10-05', note: 'Re-verified portal URL and scope caveats.' },
    ],
  },
  {
    id: 'abr-ag-abc-2001-superseded',
    title: 'Animal Birth Control (Dogs) Rules, 2001 (Superseded)',
    recordType: 'municipal_framework',
    issuingAuthority: 'Animal Welfare Board of India / MoEFCC',
    jurisdictionLevel: 'agency',
    jurisdictionScope: 'Historical — India (Superseded)',
    sourceUrl: 'https://awbi.gov.in/',
    publishedDate: '2001-12-24',
    effectiveDate: '2001-12-24',
    lastVerifiedAt: '2026-08-01',
    verificationStatus: 'superseded',
    supersededBy: 'abr-ag-awbi-abc',
    sourceKind: 'official',
    summary: 'Historical rules retained for reference and amendment comparison only. Superseded by the Animal Birth Control Rules, 2023.',
    limitations: 'Do not cite the 2001 rules as current procedure without verifying transitional notices.',
    contactNote: 'Refer to current ABC Rules, 2023 entry.',
    version: '1.0',
    amendmentHistory: [
      { version: '1.0', date: '2023-03-10', note: 'Marked superseded following ABC Rules, 2023 notification.' },
    ],
  },
  {
    id: 'abr-state-directory-placeholder',
    title: 'State / UT Health Department Bite-Care Directory',
    recordType: 'facility_directory',
    issuingAuthority: 'Respective State / UT Health & Family Welfare Department',
    jurisdictionLevel: 'state',
    jurisdictionScope: 'State / UT specific — verify your State',
    sourceUrl: 'https://mohfw.gov.in/',
    publishedDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'incomplete',
    sourceKind: 'official',
    summary: 'Placeholder pointer because clinic lists, anti-rabies stock notices, and State helpline numbers differ across every State and UT.',
    limitations: 'State-specific URL and verification date are not yet populated in this static catalog. Verify directly on your State government health portal.',
    contactNote: 'No universal State bite-care phone number is stored here to avoid inaccurate routing.',
    version: '0.1',
    amendmentHistory: [
      { version: '0.1', date: '2026-11-01', note: 'Created as explicit incomplete boundary record to prevent mixing State rules.' },
    ],
  },
  {
    id: 'abr-dist-clinic-unavailable',
    title: 'District Hospital / CHC Anti-Rabies Clinic Schedule',
    recordType: 'facility_directory',
    issuingAuthority: 'District Chief Medical Officer (CMO) / Civil Surgeon',
    jurisdictionLevel: 'district',
    jurisdictionScope: 'District specific — live schedule unavailable',
    sourceUrl: 'https://ors.gov.in/',
    publishedDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'unavailable',
    sourceKind: 'official',
    summary: 'District hospital clinic days, OPD counters, and vaccine/RIG availability change operationally and are not published through a unified live API.',
    limitations: 'Live clinic status is unavailable inside Civic Help Setu. Call or visit the district hospital directly.',
    contactNote: 'Never assume a clinic is open or stocked based on an unverified page.',
    version: '0.1',
    amendmentHistory: [
      { version: '0.1', date: '2026-11-01', note: 'Flagged unavailable to prevent fabricated live facility status.' },
    ],
  },
  {
    id: 'abr-muni-coordination-unverified',
    title: 'Local Municipal Veterinary / ABC Grievance Desk',
    recordType: 'municipal_contact',
    issuingAuthority: 'Respective Municipal Corporation / Municipality / Panchayat',
    jurisdictionLevel: 'municipal',
    jurisdictionScope: 'City / Ward specific — confirm local ULB portal',
    sourceUrl: 'https://pgportal.gov.in/',
    publishedDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-09-15',
    verificationStatus: 'conflicting',
    sourceKind: 'official',
    summary: 'Ward-level stray-dog reporting channels (e.g., municipal grievance app, veterinary cell, or State urban portal) vary by Urban Local Body. Third-party directories often list outdated helpline numbers.',
    limitations: 'Conflicting numbers frequently appear on unofficial websites. Always cross-check on your municipality’s official .gov.in/.nic.in site before submitting personal details.',
    contactNote: 'CPGRAMS (pgportal.gov.in) is a Union grievance portal; check whether your local body accepts complaints there before filing.',
    version: '0.2',
    amendmentHistory: [
      { version: '0.1', date: '2026-07-12', note: 'Initial municipal boundary placeholder.' },
      { version: '0.2', date: '2026-09-15', note: 'Flagged conflicting due to widespread outdated third-party helpline listings.' },
    ],
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    id: 'term-pep',
    term: 'PEP (Post-Exposure Prophylaxis)',
    plainLanguage: {
      en: 'Preventive medical treatment started after a suspected bite or scratch to stop rabies infection. Only a licensed clinician decides what is required.',
      hi: 'काटने या खरोंच के बाद रेबीज़ को रोकने के लिए शुरू किया जाने वाला चिकित्सा उपचार। इसकी आवश्यकता का निर्णय केवल चिकित्सक करता है।',
    },
    sourceKind: 'general_guidance',
  },
  {
    id: 'term-arv',
    term: 'ARV (Anti-Rabies Vaccine)',
    plainLanguage: {
      en: 'A series of vaccinations prescribed by a doctor after certain animal bites or scratches. Completing the doctor-assigned dates matters.',
      hi: 'चिकित्सक द्वारा निर्धारित रेबीज़-रोधी टीकों की श्रृंखला। डॉक्टर द्वारा दी गई सभी तिथियाँ पूरी करना महत्वपूर्ण है।',
    },
    sourceKind: 'general_guidance',
  },
  {
    id: 'term-rig',
    term: 'RIG (Rabies Immunoglobulin)',
    plainLanguage: {
      en: 'Ready-made antibodies given by a clinician for certain severe exposures alongside the vaccine schedule.',
      hi: 'कुछ गंभीर मामलों में टीके के साथ चिकित्सक द्वारा दी जाने वाली तैयार एंटीबॉडी खुराक।',
    },
    sourceKind: 'general_guidance',
  },
  {
    id: 'term-abc',
    term: 'ABC (Animal Birth Control)',
    plainLanguage: {
      en: 'The municipal programme under the ABC Rules, 2023 for humane sterilisation and anti-rabies vaccination of community dogs.',
      hi: 'ABC नियम, 2023 के तहत सामुदायिक कुत्तों की मानवीय नसबंदी और रेबीज़ टीकाकरण का नगर निगम कार्यक्रम।',
    },
    sourceKind: 'official',
  },
  {
    id: 'term-ulb',
    term: 'ULB (Urban Local Body)',
    plainLanguage: {
      en: 'Your city or town government — such as a Municipal Corporation, Municipal Council, or Nagar Panchayat — responsible for local animal-control coordination.',
      hi: 'आपका स्थानीय शहरी निकाय (नगर निगम, नगर पालिका या नगर पंचायत) जो स्थानीय पशु-नियंत्रण समन्वय के लिए जिम्मेदार है।',
    },
    sourceKind: 'official',
  },
  {
    id: 'term-cmo',
    term: 'CMO / Civil Surgeon',
    plainLanguage: {
      en: 'The Chief Medical Officer leading district-level public health administration and district hospital coordination.',
      hi: 'जिला स्तर पर जन-स्वास्थ्य प्रशासन और जिला अस्पताल समन्वय के प्रमुख चिकित्सा अधिकारी।',
    },
    sourceKind: 'official',
  },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Animal bite care · Citizen referral workspace',
    title: 'Animal Bite First-Response and Care Locator',
    subtitle:
      'Independent civic-information tool for first-response signposting, official health-facility links, municipal coordination channels, and a privacy-safe incident chronology.',
    disclaimerTitle: 'Independent civic-information platform (not a government authority)',
    disclaimerBody:
      'Civic Help Setu does not dispatch ambulances, submit complaints on your behalf, verify live vaccine stock, diagnose bites, make official decisions, or guarantee outcomes.',
    privacyNotice:
      'Do not enter Aadhaar numbers, OTPs, passwords, bank credentials, full account numbers, or copies of identity documents.',
    tabs: {
      overview: 'Overview',
      sources: 'Official sources',
      chronology: 'Chronology & checklist',
      followup: 'Follow-up & print',
      glossary: 'Glossary',
      review: 'Review & audit',
    },
    offlineBanner:
      'You appear to be offline. Reference links may not open until connectivity returns, but your local chronology and checklist remain editable on this device.',
    retryLabel: 'Check connection',
    loadingLabel: 'Loading verified reference catalog…',
    errorLabel: 'Unable to load the saved local workspace draft. You can continue with a fresh session or retry.',
    userNoteBadge: 'User-entered note — NOT an official case status',
    generalGuidanceBadge: 'General guidance',
    officialSourceBadge: 'Official source reference',
    companionLinksTitle: 'Related workspaces (no duplication)',
    companionAbcLabel: 'Stray Animal ABC Rules & Rabies PEP Calculator',
    companionContactsLabel: 'Municipal Sterilisation & Vaccination Contacts Checklist',
  },
  hi: {
    eyebrow: 'पशु काटने पर सहायता · नागरिक संदर्भ कार्यक्षेत्र',
    title: 'Animal Bite First-Response and Care Locator',
    subtitle:
      'प्राथमिक मार्गदर्शन, आधिकारिक स्वास्थ्य केंद्र लिंक, नगर निकाय समन्वय चैनल और गोपनीयता-सुरक्षित घटना विवरण के लिए स्वतंत्र नागरिक-सूचना मंच।',
    disclaimerTitle: 'स्वतंत्र नागरिक-सूचना मंच (सरकारी प्राधिकरण नहीं)',
    disclaimerBody:
      'Civic Help Setu एम्बुलेंस नहीं भेजता, आपकी ओर से शिकायत दर्ज नहीं करता, लाइव टीका स्टॉक सत्यापित नहीं करता, निदान नहीं करता और न ही किसी परिणाम की गारंटी देता है।',
    privacyNotice:
      'आधार संख्या, OTP, पासवर्ड, बैंक विवरण, पूर्ण खाता संख्या या पहचान दस्तावेज़ की प्रतियाँ दर्ज न करें।',
    tabs: {
      overview: 'सारांश',
      sources: 'आधिकारिक स्रोत',
      chronology: 'घटनाक्रम और सूची',
      followup: 'फॉलो-अप व प्रिंट',
      glossary: 'शब्दावली',
      review: 'समीक्षा व ऑडिट',
    },
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। इंटरनेट लौटने तक बाहरी लिंक नहीं खुलेंगे, पर आपका स्थानीय विवरण इस उपकरण पर सुरक्षित रूप से संपादित किया जा सकता है।',
    retryLabel: 'कनेक्शन जाँचें',
    loadingLabel: 'संदर्भ सूची लोड हो रही है…',
    errorLabel: 'स्थानीय ड्राफ़्ट लोड नहीं हो सका। आप पुनः प्रयास कर सकते हैं या नया सत्र शुरू कर सकते हैं।',
    userNoteBadge: 'उपयोगकर्ता टिप्पणी — आधिकारिक स्थिति नहीं',
    generalGuidanceBadge: 'सामान्य मार्गदर्शन',
    officialSourceBadge: 'आधिकारिक स्रोत संदर्भ',
    companionLinksTitle: 'संबंधित कार्यक्षेत्र (बिना दोहराव)',
    companionAbcLabel: 'लावारिस पशु ABC नियम और रेबीज़ PEP कैलकुलेटर',
    companionContactsLabel: 'नगर निकाय नसबंदी और टीकाकरण संपर्क सूची',
  },
});

export const WORKSPACE_FIELDS = Object.freeze([
  { key: 'stateOrUt', label: 'State or UT', required: true, type: 'text', maxLength: 80, help: 'Used to separate State/UT jurisdiction rules.' },
  { key: 'cityOrDistrict', label: 'City or district', required: true, type: 'text', maxLength: 80, help: 'Enter district or city only (no house number).' },
  { key: 'localityOrLandmark', label: 'Locality or landmark', required: false, type: 'text', maxLength: 100, help: 'Ward or nearby public landmark only.' },
  { key: 'facilityKnown', label: 'Public health facility known (optional)', required: false, type: 'text', maxLength: 120, help: 'Name of government hospital, CHC, or PHC if known.' },
  { key: 'facilityContactChecked', label: 'Facility contact checked', required: false, type: 'text', maxLength: 120, help: 'Confirm directly from the official directory.' },
  { key: 'careDate', label: 'Care-seeking date', required: false, type: 'date', maxLength: 20, help: 'Date you sought or plan to seek medical assessment.' },
  { key: 'accessNeeds', label: 'Transport or access question', required: false, type: 'text', maxLength: 160, help: 'Non-sensitive access or language question.' },
  { key: 'followupContact', label: 'Follow-up contact', required: false, type: 'text', maxLength: 120, help: 'Department desk or published office name (no personal phone numbers).' },
]);

export const COMMON_SCENARIOS = Object.freeze([
  {
    id: 'scen-assessment',
    title: 'Bite or scratch requires assessment',
    advice: 'Prioritise prompt evaluation at a licensed public health facility. Keep clinician instructions separate from municipal follow-up.',
  },
  {
    id: 'scen-outdated',
    title: 'Facility contact details are outdated',
    advice: 'Flag the source record for review and confirm current details through your State/UT health portal or district office.',
  },
  {
    id: 'scen-unclear',
    title: 'Public clinic availability is unclear',
    advice: 'Call the published hospital desk directly before travelling for non-emergency follow-up. Never rely on unverified third-party directories.',
  },
  {
    id: 'scen-emergency',
    title: 'Immediate emergency assistance is needed',
    advice: 'Contact your local emergency medical service (112 where active) immediately. Do not wait for this portal or a municipal desk.',
  },
]);

export const AUTHORITY_QUESTIONS = Object.freeze([
  'Which official facility provides the appropriate bite-care service in this district?',
  'Does the facility confirm that the relevant service and timing are currently available?',
  'If the injury is urgent, which local emergency service should be contacted now?',
  'Which municipal department or ward desk handles stray-animal sterilisation and vaccination separately from medical care?',
]);
