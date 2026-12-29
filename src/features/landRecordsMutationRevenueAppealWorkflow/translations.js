/**
 * @file translations.js
 * @description Plain-language bilingual UI strings (English + Hindi) for core
 * headings, safeguards, and navigation in the Land Records Mutation and Revenue
 * Appeal Workflow (#7275).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Key terms)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    pageTitle: 'Land Records Mutation and Revenue Appeal Workflow',
    pageSubtitle:
      'Step-by-step citizen guide for mutation after inheritance, sale, or partition — with state-specific terminology, official records, objection periods, hearing prep, and appeal routes.',
    disclaimerTitle: 'Independent civic guide — not a government portal',
    disclaimerBody:
      'Civic Help Setu is not affiliated with any land revenue department or court. This tool does not submit applications, check live RoR/Bhulekh databases, confer legal title, or guarantee any order. Always verify deadlines, fees, and notice requirements directly on your state’s official portal.',
    titleBoundaryTitle: 'Mutation is NOT legal title adjudication',
    titleBoundaryBody:
      'Revenue mutation updates fiscal records to identify who pays land revenue. It does not create, transfer, or extinguish ownership title. Contested Wills, deed cancellations, fraud claims, or declaration of ownership must be decided by a competent Civil Court.',
    localOnlyNotice:
      'All notes and checkboxes stay strictly inside this browser. Sensitive identifiers (Aadhaar, PAN, phone, deed/survey/case numbers, bank/UPI details, emails) are automatically redacted before saving or exporting.',
  },
  hi: {
    pageTitle: 'भूमि अभिलेख नामांतरण (म्यूटेशन) एवं राजस्व अपील मार्गदर्शिका',
    pageSubtitle:
      'उत्तराधिकार, विक्रय (बिक्री) या बंटवारे के बाद नामांतरण के लिए चरणबद्ध मार्गदर्शिका — राज्य-विशिष्ट शब्दावली, अभिलेख प्राप्ति, आपत्ति अवधि, सुनवाई तैयारी और अपील मार्ग सहित।',
    disclaimerTitle: 'स्वतंत्र नागरिक मार्गदर्शिका — यह सरकारी पोर्टल नहीं है',
    disclaimerBody:
      'Civic Help Setu किसी भी राजस्व विभाग या न्यायालय से संबद्ध नहीं है। यह टूल आवेदन जमा नहीं करता, लाइव भूलेख डेटा नहीं खींचता, स्वामित्व (टाइटल) तय नहीं करता और किसी निर्णय की गारंटी नहीं देता। कृपया समय-सीमा, शुल्क और नोटिस नियम हमेशा आधिकारिक राज्य पोर्टल पर सत्यापित करें।',
    titleBoundaryTitle: 'नामांतरण (Mutation) कानूनी स्वामित्व (Title) का निर्णय नहीं है',
    titleBoundaryBody:
      'राजस्व नामांतरण केवल कर/लगान वसूली (वित्तीय उद्देश्य) के लिए अभिलेख अद्यतन करता है। यह स्वामित्व अधिकार उत्पन्न या समाप्त नहीं करता। विवादित वसीयत, बैनामा रद्दीकरण या मालिकाना हक के विवाद सक्षम दीवानी न्यायालय (Civil Court) द्वारा ही तय होते हैं।',
    localOnlyNotice:
      'सभी नोट्स और चेकलिस्ट केवल इसी ब्राउज़र में सुरक्षित रहती हैं। संवेदनशील विवरण (आधार, पैन, फ़ोन, खाता/खसरा/वाद संख्या, बैंक/UPI, ईमेल) सेव या एक्सपोर्ट से पहले स्वतः छिपाए जाते हैं।',
  },
});
