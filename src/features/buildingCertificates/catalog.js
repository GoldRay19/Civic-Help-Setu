import { APPROVAL_STAGE } from '../../services/buildingPlanApprovalWorkspaceService.js';

export const { PLAN_SANCTION: plan, COMPLETION_CERTIFICATE: completion, OCCUPANCY_CERTIFICATE: occupancy } = APPROVAL_STAGE;
export const stages = [plan, completion, occupancy, 'records'];
export const authorities = {
  act: { jurisdiction: 'India', state: 'India', authority: 'Parliament of India', host: 'rerait.telangana.gov.in', kind: 'law' },
  ministry: { jurisdiction: 'India', state: 'India', authority: 'Ministry of Housing and Urban Affairs', host: 'rera.mohua.gov.in', kind: 'guidance' },
  kmc: { jurisdiction: 'Kolkata', state: 'West Bengal', authority: 'Kolkata Municipal Corporation', host: 'www.kmcgov.in', kind: 'municipal' },
  mbmc: { jurisdiction: 'Mira Bhayandar', state: 'Maharashtra', authority: 'Mira Bhayandar Municipal Corporation', host: 'mbmc.gov.in', kind: 'municipal' },
};

// A listing verifies where to look. No building, address or individual certificate is imported.
function entry(id, issuer, types, title, path, checked, en, hi, published = null) {
  const { host, ...scope } = authorities[issuer];
  return {
    ...scope, issuer, id, version: 1, types, en, hi,
    source: { title, url: 'https://' + host + path, checked, published },
  };
}

export const catalog = [
  entry('rera-definitions', 'act', [plan, completion, occupancy],
    'The Real Estate (Regulation and Development) Act, 2016 · §2(q), (zf), (zq)',
    '/PDF/Real_Estate_Act_2016-26-03-2016.pdf#page=3', '2026-12-28',
    'A sanctioned plan describes what the competent authority approved. Completion concerns conformity to approved plans and specifications. Occupancy concerns permission to occupy under local law. Check sections 2(q), 2(zf) and 2(zq) on pages 3, 5 and 6.',
    'स्वीकृत नक्शा बताता है कि प्राधिकरण ने क्या मंज़ूर किया। पूर्णता का संबंध स्वीकृत नक्शे और शर्तों के अनुसार काम पूरा होने से है। अधिभोग स्थानीय कानून के तहत उपयोग की अनुमति से जुड़ा है। पृष्ठ 3, 5 और 6 पर धारा 2(q), 2(zf) और 2(zq) देखें।',
    '2016-03-26'),
  entry('mohua-faq', 'ministry', [completion, occupancy],
    'FAQs on RERA · completion and occupancy', '/new-img-rera/FAQs-on-RERA.pdf#page=7', '2026-12-28',
    'Some jurisdictions use one document for both purposes. Read the operative words and check with the issuer which functions and portions it covers.',
    'कुछ क्षेत्रों में दोनों के लिए एक दस्तावेज़ होता है। मूल शब्द पढ़ें और जारीकर्ता से पूछें कि यह किन कामों और हिस्सों पर लागू है।'),
  entry('kmc-sanction', 'kmc', [plan], 'Building Sanction Search',
    '/KMCPortal/jsp/BuildingPlanCaseSearch.jsp', '2026-12-28',
    'Open Sanctioned Plan Search in the Building Department. Match the sanction reference, date and revision on your copy. A proposal status by itself cannot confirm the sanctioned version.',
    'भवन विभाग में Sanctioned Plan Search खोलें। अपनी प्रति का स्वीकृति संदर्भ, तारीख और संशोधन मिलाएँ। केवल प्रस्ताव की स्थिति से स्वीकृत संस्करण की पुष्टि नहीं होती।'),
  entry('kmc-completion', 'kmc', [completion], 'Building Completion Certificate Search',
    '/KMCPortal/jsp/BuildingCompletionCertificateSearch.jsp', '2026-12-28',
    'Use Completion Certificate Search. Compare the document heading, issuing office and covered portion. Ask the Building Department separately about occupation if the wording is unclear.',
    'Completion Certificate Search में शीर्षक, जारीकर्ता और शामिल हिस्से का मिलान करें। उपयोग की अनुमति स्पष्ट न हो तो भवन विभाग से अलग से पूछें।'),
  entry('kmc-enquiry', 'kmc', ['records'], 'KMC · Complaint registration',
    '/KMCPortal/ComplaintFormAction.do', '2026-12-28',
    'For a municipal service concern, check the available complaint categories on KMC’s site. If you file there, keep its complaint number privately for tracking.',
    'नगर सेवा की समस्या के लिए KMC की साइट पर शिकायत की श्रेणियाँ देखें। वहाँ शिकायत करने पर उसकी संख्या निजी रूप से रखें।'),
  entry('mbmc-permit', 'mbmc', [plan], 'Building Permission Details',
    '/en/mbmc/building-permissiondetails', '2026-12-28',
    'Choose the relevant online or offline permission list and year. Compare the permit and any revised permission with the plan held by the planning office.',
    'ऑनलाइन या ऑफलाइन अनुमति की सही सूची और वर्ष चुनें। अनुमति और उसके संशोधन का मिलान नगर नियोजन कार्यालय के नक्शे से करें।'),
  entry('mbmc-occupation', 'mbmc', [occupancy], 'List of Commencement and Occupancy Certificates · 2023–24',
    '/en/mbmc/list-of-commencement-and-occupancy-certificates', '2026-12-28',
    'Historical index only. Open the 2023–24 occupancy and partial occupancy list. Check the exact wing or phase. The separate commencement list concerns starting work. Never expand “CC” without reading the title.',
    'केवल पुरानी सूची। 2023–24 की अधिभोग और आंशिक अधिभोग सूची खोलें। सही खंड या चरण जाँचें। अलग आरंभ सूची काम शुरू करने की है। “CC” का पूरा नाम शीर्षक से जाँचें।'),
  entry('mbmc-enquiry', 'mbmc', ['records'], 'Complaint Registration · My Mira Bhayander',
    '/en/complaint-registration', '2026-12-28',
    'Use the municipal complaint page to find My Mira Bhayander. Ask which planning office holds the record and how to request a correction. Keep any acknowledgement privately.',
    'नगर शिकायत पृष्ठ पर My Mira Bhayander खोलें। पूछें कि रिकॉर्ड किस नियोजन कार्यालय में है और सुधार कैसे माँगें। पावती निजी रखें।'),
];
