/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) copy and glossary
 * for Issue #7276: Rural Land Boundary Demarcation and Survey Objection Navigator.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Rural Land & Revenue Guide',
    badge: 'Informational Only',
    title: 'Rural Land Boundary Demarcation & Survey Objection Navigator',
    subtitle:
      'Step-by-step civic guide for requesting official boundary demarcation, finding survey records, preparing hearing evidence, and checking verified objection timelines across Indian states. Not a government portal and not a title determination.',
    bannerHeading: 'Important safeguard: Not a title determination or government portal',
    bannerBody:
      'Civic Help Setu cannot file demarcation applications, connect to live Bhulekh/RCMS/e-Mojni APIs, decide ownership or boundary lines, or guarantee outcomes. Everything you enter stays in your browser only.',
    offlineNotice:
      'You appear to be offline. Local guidance and saved notes remain available; official portal links require an internet connection.',
    tabs: {
      routing: '1. Office Routing',
      records: '2. Records & Sources',
      evidence: '3. Evidence & Hearing',
      objections: '4. Timelines & Objections',
      log: '5. Local Log & Export',
    },
    glossaryTitle: 'Plain-Language Glossary',
    glossary: [
      {
        term: 'Demarcation (Hadbandi / Seemankan / Mojni / Phodi / Seemagyan)',
        meaning:
          'Official measurement and marking of a parcel’s physical boundary on the ground by a revenue or survey officer using village maps and field records.',
      },
      {
        term: 'Record of Rights (RoR)',
        meaning:
          'Revenue register extract such as Khatauni, 7/12, RTC (Pahani), Patta/Chitta, or Jamabandi. It reflects revenue entries, not conclusive legal title.',
      },
      {
        term: 'Panchnama / Mahazar',
        meaning:
          'Written on-site inspection memo recording who attended, what reference mark was measured, and any objections raised during the survey.',
      },
      {
        term: 'Ex parte proceeding',
        meaning:
          'A survey or hearing conducted in the absence of an affected neighbour or co-sharer, which can often be challenged if notice was never properly served.',
      },
      {
        term: 'Title Determination',
        meaning:
          'A binding legal decision about who owns the land. Only a competent Civil Court can adjudicate contested ownership/title — not a revenue map or this app.',
      },
    ],
  },
  hi: {
    eyebrow: 'ग्रामीण भूमि एवं राजस्व मार्गदर्शिका',
    badge: 'केवल जानकारी हेतु',
    title: 'ग्रामीण भूमि सीमांकन एवं सर्वेक्षण आपत्ति मार्गदर्शक',
    subtitle:
      'सरकारी भूमि सीमांकन (हदबंदी / सीमांकन / मोजणी / फोडी) के आवेदन, सर्वे रिकॉर्ड प्राप्त करने, सुनवाई साक्ष्य तैयार करने और सत्यापित आपत्ति समय-सीमा देखने हेतु सरल मार्गदर्शिका। यह सरकारी पोर्टल या स्वामित्व (टाइटल) निर्धारण उपकरण नहीं है।',
    bannerHeading: 'महत्वपूर्ण चेतावनी: यह स्वामित्व निर्धारण या सरकारी पोर्टल नहीं है',
    bannerBody:
      'सिविक हेल्प सेतु कोई आवेदन जमा नहीं करता, किसी लाइव भूलेख/RCMS/e-Mojni API से जुड़ा नहीं है, और मालिकाना हक या सीमा रेखा तय नहीं करता। आपके द्वारा दर्ज जानकारी केवल आपके ब्राउज़र में सुरक्षित रहती है।',
    offlineNotice:
      'आप ऑफ़लाइन दिखाई दे रहे हैं। स्थानीय मार्गदर्शन और सहेजे गए नोट्स उपलब्ध हैं; आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    tabs: {
      routing: '1. कार्यालय मार्गदर्शन',
      records: '2. रिकॉर्ड व स्रोत',
      evidence: '3. साक्ष्य व सुनवाई',
      objections: '4. समय-सीमा व आपत्ति',
      log: '5. स्थानीय लॉग व निर्यात',
    },
    glossaryTitle: 'सरल शब्दावली',
    glossary: [
      {
        term: 'सीमांकन / हदबंदी / मोजणी / फोडी',
        meaning:
          'राजस्व या सर्वे अधिकारी द्वारा आधिकारिक नक्शे और अभिलेखों के आधार पर खेत या भूखंड की ज़मीन पर सीमा नापना और चिन्हित करना।',
      },
      {
        term: 'अधिकार अभिलेख (RoR)',
        meaning:
          'खतौनी, 7/12, RTC (पहाणी), पट्टा/चिट्टा या जमाबंदी। यह राजस्व प्रविष्टि दिखाता है, अंतिम कानूनी स्वामित्व का प्रमाण नहीं।',
      },
      {
        term: 'पंचनामा / महज़र',
        meaning:
          'मौके पर की गई नापजोख का लिखित विवरण जिसमें उपस्थित लोग, नाप का आधार बिंदु और दर्ज की गई आपत्तियाँ शामिल होती हैं।',
      },
      {
        term: 'एकपक्षीय (Ex parte) कार्यवाही',
        meaning:
          'किसी प्रभावित पड़ोसी या सह-खातेदार की अनुपस्थिति में की गई नाप या सुनवाई। यदि नोटिस नहीं मिला हो तो इसे चुनौती दी जा सकती है।',
      },
      {
        term: 'टाइटल / स्वामित्व निर्धारण',
        meaning:
          'भूमि के कानूनी मालिक का अंतिम निर्णय। विवादित मालिकाना हक केवल सक्षम सिविल कोर्ट तय कर सकता है।',
      },
    ],
  },
});
