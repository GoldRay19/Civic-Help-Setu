/**
 * Accessible multilingual UI labels and plain-language glossary summaries
 * for technical environmental compliance terms (English, Hindi, Bengali, Tamil).
 *
 * Official notice titles and source texts are always kept verbatim in their original
 * language. Translated summaries are explanatory aids and do not replace official documents.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
]);

export const UI_COPY = Object.freeze({
  en: {
    pageTitle: 'Crematorium & Cemetery Environmental Compliance Notice Directory',
    lead: 'Index published environmental permissions, compliance notices, revisions, and authority enquiry routes for cremation and cemetery facilities — kept distinct from routine facility service discovery.',
    translationNote: 'Translated summaries explain technical terms only. Always rely on the original official source document for exact wording.',
    tabs: {
      directory: '1. Facilities & Notices',
      timeline: '2. Revision Timeline',
      enquiry: '3. Routing & Grievance Guide',
      report: '4. Missing Document Report',
      glossary: '5. Technical Glossary',
    },
    statutoryHeading: 'Statutory Conditions & Compliance Notices',
    routineHeading: 'Routine Facility Service Information',
    inspectionHeading: 'Published Inspection Date',
    noInspectionPublished: 'No inspection date published by an authorized body.',
    printReferences: 'Print Source References',
    exportCsv: 'Export CSV (Redacted)',
    exportJson: 'Export JSON (Redacted)',
    exportMarkdown: 'Export Markdown',
  },
  hi: {
    pageTitle: 'श्मशान और कब्रिस्तान पर्यावरण अनुपालन सूचना निर्देशिका',
    lead: 'श्मशान और कब्रिस्तान सुविधाओं के लिए प्रकाशित पर्यावरणीय अनुमतियाँ, अनुपालन सूचनाएँ, संशोधन और प्राधिकरण पूछताछ मार्ग देखें।',
    translationNote: 'अनुवादित सारांश केवल तकनीकी शब्दों की व्याख्या के लिए हैं। सटीक शब्दावली के लिए हमेशा मूल आधिकारिक दस्तावेज़ देखें।',
    tabs: {
      directory: '1. सुविधाएँ और सूचनाएँ',
      timeline: '2. संशोधन समयरेखा',
      enquiry: '3. मार्ग और शिकायत प्रक्रिया',
      report: '4. गुम दस्तावेज़ रिपोर्ट',
      glossary: '5. तकनीकी शब्दावली',
    },
    statutoryHeading: 'वैधानिक शर्तें और अनुपालन सूचनाएँ',
    routineHeading: 'नियमित सुविधा सेवा जानकारी',
    inspectionHeading: 'प्रकाशित निरीक्षण तिथि',
    noInspectionPublished: 'किसी अधिकृत निकाय द्वारा निरीक्षण तिथि प्रकाशित नहीं की गई है।',
    printReferences: 'स्रोत संदर्भ प्रिंट करें',
    exportCsv: 'CSV निर्यात करें (गोपनीयता सुरक्षित)',
    exportJson: 'JSON निर्यात करें (गोपनीयता सुरक्षित)',
    exportMarkdown: 'Markdown निर्यात करें',
  },
  bn: {
    pageTitle: 'শ্মশান ও কবরস্থান পরিবেশগত কমপ্লায়েন্স নোটিশ নির্দেশিকা',
    lead: 'শ্মশান ও কবরস্থান পরিষেবার প্রকাশিত পরিবেশগত অনুমতি, কমপ্লায়েন্স নোটিশ, সংশোধন ও কর্তৃপক্ষের অনুসন্ধান পথ খুঁজুন।',
    translationNote: 'অনূদিত সারাংশ কেবল প্রযুক্তিগত শব্দ বোঝার জন্য। সঠিক ভাষার জন্য সর্বদা মূল সরকারি নথি দেখুন।',
    tabs: {
      directory: '1. কেন্দ্র ও নোটিশ',
      timeline: '2. সংশোধনের সময়রেখা',
      enquiry: '3. অনুসন্ধান ও অভিযোগ নির্দেশিকা',
      report: '4. অনুপস্থিত নথির রিপোর্ট',
      glossary: '5. প্রযুক্তিগত শব্দকোষ',
    },
    statutoryHeading: 'বিধিবদ্ধ শর্তাবলি ও কমপ্লায়েন্স নোটিশ',
    routineHeading: 'সাধারণ পরিষেবা তথ্য',
    inspectionHeading: 'প্রকাশিত পরিদর্শনের তারিখ',
    noInspectionPublished: 'কোনো অনুমোদিত সংস্থা কর্তৃক পরিদর্শনের তারিখ প্রকাশিত হয়নি।',
    printReferences: 'উৎস তথ্য প্রিন্ট করুন',
    exportCsv: 'CSV রপ্তানি (গোপনীয়তা সুরক্ষিত)',
    exportJson: 'JSON রপ্তানি (গোপনীয়তা সুরক্ষিত)',
    exportMarkdown: 'Markdown রপ্তানি',
  },
  ta: {
    pageTitle: 'மின்மயானம் மற்றும் கல்லறை சுற்றுச்சூழல் இணக்க அறிவிப்பு கோப்பகம்',
    lead: 'மின்மயானம் மற்றும் கல்லறை வசதிகளுக்கான வெளியிடப்பட்ட சுற்றுச்சூழல் அனுமதிகள், இணக்க அறிவிப்புகள், திருத்தங்கள் மற்றும் அதிகாரப்பூர்வ விசாரணை வழிகளைக் கண்டறியவும்.',
    translationNote: 'மொழிபெயர்க்கப்பட்ட சுருக்கங்கள் தொழில்நுட்ப சொற்களைப் புரிந்துகொள்வதற்கே. துல்லியமான விவரங்களுக்கு மூல அரசு ஆவணத்தைப் பார்க்கவும்.',
    tabs: {
      directory: '1. வசதிகள் & அறிவிப்புகள்',
      timeline: '2. திருத்த காலவரிசை',
      enquiry: '3. வழிகாட்டல் & குறைதீர்ப்பு',
      report: '4. காணாத ஆவணப் புகார்',
      glossary: '5. தொழில்நுட்ப சொற்களஞ்சியம்',
    },
    statutoryHeading: 'சட்டப்பூர்வ நிபந்தனைகள் & இணக்க அறிவிப்புகள்',
    routineHeading: 'வழக்கமான வசதி சேவைத் தகவல்கள்',
    inspectionHeading: 'வெளியிடப்பட்ட ஆய்வுத் தேதி',
    noInspectionPublished: 'அங்கீகரிக்கப்பட்ட அமைப்பால் ஆய்வுத் தேதி வெளியிடப்படவில்லை.',
    printReferences: 'மூலக் குறிப்புகளை அச்சிடு',
    exportCsv: 'CSV ஏற்றுமதி (தனிப்பட்ட தகவல் நீக்கம்)',
    exportJson: 'JSON ஏற்றுமதி (தனிப்பட்ட தகவல் நீக்கம்)',
    exportMarkdown: 'Markdown ஏற்றுமதி',
  },
});

export const TECHNICAL_GLOSSARY = Object.freeze([
  {
    id: 'environmental-permission',
    term: 'Environmental Permission / Consent',
    category: 'Permission',
    summaries: {
      en: 'Written permission issued by a competent pollution-control or local authority listing conditions under which a facility may operate. It does not guarantee current compliance on its own.',
      hi: 'सक्षम प्रदूषण नियंत्रण या स्थानीय प्राधिकरण द्वारा जारी लिखित अनुमति जिसमें सुविधा संचालन की शर्तें लिखी होती हैं। यह अकेले वर्तमान अनुपालन की गारंटी नहीं देती।',
      bn: 'সক্ষম দূষণ নিয়ন্ত্রণ বা স্থানীয় কর্তৃপক্ষের লিখিত অনুমতি যাতে কেন্দ্র পরিচালনার শর্তাবলি থাকে। এটি একাই বর্তমান কমপ্লায়েন্স প্রমাণ করে না।',
      ta: 'ஒரு வசதி செயல்படுவதற்கான நிபந்தனைகளைக் குறிப்பிட்டு தகுதியான மாசுக் கட்டுப்பாட்டு அல்லது உள்ளாட்சி அமைப்பு வழங்கும் எழுத்துப்பூர்வ அனுமதி.',
    },
  },
  {
    id: 'emissions-controls',
    term: 'Emissions Controls / Air Monitoring',
    category: 'Air Quality',
    summaries: {
      en: 'Equipment and operating practices (such as scrubbers, filters, or stack monitoring) meant to manage smoke, odour, and airborne particles discharged during operation.',
      hi: 'धुएँ, गंध और वायु कणों को नियंत्रित करने के लिए उपयोग किए जाने वाले उपकरण (जैसे स्क्रबर, फ़िल्टर या चिमनी निगरानी) और संचालन प्रक्रियाएँ।',
      bn: 'ধোঁয়া, গন্ধ ও বায়ুকণা নিয়ন্ত্রণের জন্য ব্যবহৃত যন্ত্রপাতি (যেমন স্ক্রাবার, ফিল্টার বা চিমনি পর্যবেক্ষণ) এবং পরিচালন বিধি।',
      ta: 'புகை, துர்நாற்றம் மற்றும் காற்றுத் துகள்களைக் கட்டுப்படுத்தப் பயன்படும் வடிகட்டிகள், ஸ்க்ரப்பர்கள் மற்றும் புகைபோக்கி கண்காணிப்பு நடைமுறைகள்.',
    },
  },
  {
    id: 'wastewater',
    term: 'Wastewater / Effluent / Leachate',
    category: 'Water',
    summaries: {
      en: 'Used water, scrubber wash water, or liquid runoff (leachate) that must be collected, treated, or drained according to published environmental conditions rather than released untreated.',
      hi: 'उपयोग किया गया पानी, स्क्रबर धोने का पानी, या तरल रिसाव (लीचेट), जिसे बिना उपचार छोड़े प्रकाशित शर्तों के अनुसार एकत्र या उपचारित किया जाना चाहिए।',
      bn: 'ব্যবহৃত জল, স্ক্রাবার ধোয়া জল বা তরল নিঃসরণ (লিচেট), যা অপরিশোধিত অবস্থায় না ছেড়ে প্রকাশিত শর্ত অনুযায়ী সংগ্রহ বা পরিশোধন করা প্রয়োজন।',
      ta: 'சுத்திகரிக்கப்படாமல் வெளியேற்றப்படாமல், வெளியிடப்பட்ட நிபந்தனைகளின்படி சேகரித்து சுத்திகரிக்க வேண்டிய கழிவுநீர் அல்லது கசிவுநீர்.',
    },
  },
  {
    id: 'waste-handling',
    term: 'Waste & Ash Handling',
    category: 'Waste',
    summaries: {
      en: 'Published rules for storing, segregating, transporting, or disposing of residual ash, floral waste, wood leftovers, and maintenance consumables.',
      hi: 'बची हुई राख, फूलों के कचरे, लकड़ी के अवशेष और रखरखाव सामग्री के भंडारण, पृथक्करण और निपटान के लिए प्रकाशित नियम।',
      bn: 'অবশিষ্ট ছাই, ফুলের বর্জ্য, কাঠের অবশেষ ও রক্ষণাবেক্ষণ সামগ্রী সংরক্ষণ, পৃথকীকরণ ও নিষ্পত্তির প্রকাশিত নিয়ম।',
      ta: 'சாம்பல், பூக் கழிவுகள், மர எச்சங்கள் மற்றும் பராமரிப்புப் பொருட்களை சேமித்தல், பிரித்தல் மற்றும் அகற்றுவதற்கான வெளியிடப்பட்ட நடைமுறைகள்.',
    },
  },
  {
    id: 'statutory-vs-routine',
    term: 'Statutory Condition vs Routine Service Info',
    category: 'Governance',
    summaries: {
      en: 'Statutory conditions come from binding permissions or formal notices issued by an authorized body. Routine service info (hours, amenities, booking) is operational guidance only.',
      hi: 'वैधानिक शर्तें अधिकृत निकाय की औपचारिक अनुमति या सूचना से आती हैं। नियमित सेवा जानकारी (समय, सुविधाएँ, बुकिंग) केवल संचालन मार्गदर्शन है।',
      bn: 'বিধিবদ্ধ শর্ত অনুমোদিত সংস্থার আনুষ্ঠানিক অনুমতি বা নোটিশ থেকে আসে। সাধারণ পরিষেবা তথ্য (সময়সূচি, সুবিধা) কেবল পরিচালনামূলক তথ্য।',
      ta: 'சட்டப்பூர்வ நிபந்தனைகள் அதிகாரப்பூர்வ அனுமதிகளிலிருந்து வருகின்றன. வழக்கமான சேவைத் தகவல்கள் (நேரம், வசதிகள்) செயல்பாட்டுத் தகவல் மட்டுமே.',
    },
  },
  {
    id: 'superseded-notice',
    term: 'Amended / Superseded Notice',
    category: 'Timeline',
    summaries: {
      en: 'A previous permission or notice that has been replaced or modified by a newer dated order. Superseded records remain visible for historical traceability only.',
      hi: 'पुरानी अनुमति या सूचना जिसे एक नए दिनांकित आदेश द्वारा बदला या संशोधित किया गया है। यह केवल ऐतिहासिक रिकॉर्ड के लिए दिखाई जाती है।',
      bn: 'পূর্ববর্তী অনুমতি বা নোটিশ যা নতুন তারিখযুক্ত আদেশের মাধ্যমে পরিবর্তিত হয়েছে। এটি কেবল ঐতিহাসিক তথ্যের জন্য সংরক্ষিত থাকে।',
      ta: 'புதிய தேதியிட்ட உத்தரவால் மாற்றப்பட்ட அல்லது திருத்தப்பட்ட முந்தைய அறிவிப்பு. இது வரலாற்றுப் பதிவுக்காக மட்டுமே காட்டப்படுகிறது.',
    },
  },
  {
    id: 'grievance-vs-violation',
    term: 'Public Enquiry / Grievance (Not a Violation Finding)',
    category: 'Process',
    summaries: {
      en: 'Filing an enquiry or grievance asks an authority to check a published record or observable issue. Only the competent authority or court can determine a legal violation.',
      hi: 'पूछताछ या शिकायत का अर्थ प्राधिकरण से किसी प्रकाशित रिकॉर्ड या स्थिति की जाँच का अनुरोध करना है। कानूनी उल्लंघन का निर्णय केवल सक्षम प्राधिकरण या न्यायालय कर सकता है।',
      bn: 'অনুসন্ধান বা অভিযোগের মাধ্যমে কর্তৃপক্ষকে প্রকাশিত নথি বা পরিস্থিতি যাচাই করতে বলা হয়। আইন লঙ্ঘন কেবল সক্ষম কর্তৃপক্ষ বা আদালত নির্ধারণ করতে পারে।',
      ta: 'ஒரு புகார் அல்லது விசாரணை என்பது அதிகாரப்பூர்வ அமைப்பை சரிபார்க்கக் கோருவதாகும். சட்ட மீறலைத் தகுதியான அமைப்போ நீதிமன்றமோ மட்டுமே தீர்மானிக்க முடியும்.',
    },
  },
]);

export function getUiCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}

export function getGlossarySummary(entry, lang = 'en') {
  return entry?.summaries?.[lang] || entry?.summaries?.en || '';
}
