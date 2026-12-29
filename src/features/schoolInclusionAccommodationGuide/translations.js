/**
 * Bilingual UI strings (English & Hindi) and plain-language glossary for #7303.
 */

export const GLOSSARY = [
  {
    term: 'RPwD Act, 2016',
    plain:
      'Rights of Persons with Disabilities Act, 2016 — India’s national law requiring funded and recognized schools (including recognized private schools) to provide inclusive education and reasonable accommodation (Sections 16 & 17).',
  },
  {
    term: 'Reasonable Accommodation',
    plain:
      'Practical adjustments tailored to a student’s access needs (like extra time, scribe, Braille/large print, flexible seating, ground-floor classroom, or assistive software) that do not impose an undue burden.',
  },
  {
    term: 'Statutory Policy vs. Local Implementation',
    plain:
      'Statutory policy is what national law requires across jurisdictions. Local implementation is how a specific school, board, block, or district delivers it (forms, staff availability, timelines, and local circulars).',
  },
  {
    term: 'CWSN',
    plain:
      'Children with Special Needs — the education-system term used in Samagra Shiksha, CBSE, NIOS, and State departments for learners requiring disability-related support or accommodations.',
  },
  {
    term: 'UDID Card',
    plain:
      'Unique Disability ID issued through swavlambancard.gov.in. Never enter a student’s UDID number into Civic Help Setu; keep it only for official school or board portals.',
  },
  {
    term: 'PRASHAST',
    plain:
      'NCERT’s school-based preliminary screening checklist for teachers and special educators. It supports early identification and referral — it is NOT a medical diagnosis.',
  },
  {
    term: 'BRC / CRC',
    plain:
      'Block Resource Centre / Cluster Resource Centre under Samagra Shiksha — local public offices that coordinate special educators, assistive devices, and resource support for schools.',
  },
  {
    term: 'DAISY / Accessible Formats',
    plain:
      'Digital Talking Books (DAISY), Braille, large print, ePub, captioned video, and Indian Sign Language (ISL) resources made available through platforms like DIKSHA and Sugamya Pustakalaya.',
  },
  {
    term: 'Scribe & Compensatory Time',
    plain:
      'Board-exam accommodations such as a reader/writer (scribe) or extra time per hour of exam. Eligibility and approval windows vary by examination board — always confirm the active board circular.',
  },
  {
    term: 'CCPD / SCPD',
    plain:
      'Chief Commissioner for Persons with Disabilities (Central) and State Commissioners for Persons with Disabilities — statutory authorities empowered under the RPwD Act to hear rights-deprivation complaints.',
  },
  {
    term: 'e-Baal Nidan',
    plain:
      'NCPCR’s official online grievance portal for child-rights issues including school access, RTE, and inclusion concerns.',
  },
];

export const UI_STRINGS = {
  en: {
    eyebrow: 'Inclusive Education · RPwD Act 2016 & RTE',
    title: 'School Inclusion & Reasonable Accommodation Request Guide',
    subtitle:
      'Plan privacy-safe accommodation requests, accessible learning materials, support services, and escalation steps across school boards and states — while keeping national law distinct from local implementation.',
    disclaimerTitle: 'Independent Informational Guide — Not a Government Portal',
    disclaimerBody:
      'Civic Help Setu is an independent, non-government civic-tech resource. Nothing entered here is submitted to any school, board, or government office, and no outcome is guaranteed. There is no live portal-status integration.',
    privacyTitle: 'Student Privacy Safeguard (Zero-PII Workspace)',
    privacyBody:
      'Do NOT enter a student’s name, roll/admission number, UDID, Aadhaar, medical diagnosis, phone, or email. All local drafts and logs are redacted before saving in your browser.',
    modeCitizen: 'Family / Citizen Guide',
    modeAdmin: 'Local Admin Maintenance',
    langToggle: 'हिंदी में देखें',
    tabs: {
      routing: '1. Route & Rules',
      materials: '2. Checklist & Materials',
      draft: '3. Draft & Follow-Up Log',
      escalation: '4. Escalation Ladder',
      sources: '5. Official Sources & Freshness',
      report: '6. Report Data Gap',
      glossary: '7. Glossary',
    },
  },
  hi: {
    eyebrow: 'समावेशी शिक्षा · दिव्यांगजन अधिकार अधिनियम 2016',
    title: 'स्कूल समावेशन और उचित समायोजन अनुरोध मार्गदर्शिका',
    subtitle:
      'विभिन्न राज्यों और शिक्षा बोर्डों में दिव्यांगता-संबंधित समायोजन, सुलभ अध्ययन सामग्री, सहायक सेवाओं और शिकायत निवारण की गोपनीयता-सुरक्षित योजना बनाएं।',
    disclaimerTitle: 'स्वतंत्र सूचना मार्गदर्शिका — सरकारी पोर्टल नहीं',
    disclaimerBody:
      'Civic Help Setu एक स्वतंत्र सूचना मंच है। यहाँ दर्ज कोई भी जानकारी किसी स्कूल, बोर्ड या सरकारी कार्यालय को नहीं भेजी जाती और किसी परिणाम की गारंटी नहीं है। कोई लाइव स्थिति एकीकरण नहीं है।',
    privacyTitle: 'छात्र गोपनीयता सुरक्षा (व्यक्तिगत जानकारी न भरें)',
    privacyBody:
      'कृपया छात्र का नाम, रोल/प्रवेश संख्या, UDID, आधार, चिकित्सीय निदान, फोन या ईमेल दर्ज न करें। सभी स्थानीय ड्राफ़्ट सहेजने से पहले रेडैक्ट किए जाते हैं।',
    modeCitizen: 'परिवार / नागरिक मार्गदर्शिका',
    modeAdmin: 'स्थानीय व्यवस्थापक रखरखाव',
    langToggle: 'View in English',
    tabs: {
      routing: '1. मार्ग और नियम',
      materials: '2. चेकलिस्ट और सामग्री',
      draft: '3. ड्राफ़्ट और फॉलो-अप लॉग',
      escalation: '4. शिकायत सोपान',
      sources: '5. आधिकारिक स्रोत और ताज़गी',
      report: '6. डेटा कमी रिपोर्ट करें',
      glossary: '7. शब्दावली',
    },
  },
};
