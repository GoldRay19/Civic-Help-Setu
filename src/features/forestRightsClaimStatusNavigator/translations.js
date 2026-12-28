/**
 * @file translations.js
 * @description Multilingual UI copy and review-status metadata for
 * Forest Rights Claim Status and Gram Sabha Documentation Navigator (#6954).
 *
 * Regional language strings carry explicit review status metadata so local
 * contributors know which copy still needs verification against state-issued forms.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', reviewStatus: 'verified' },
  { code: 'hi', label: 'हिन्दी (Hindi)', reviewStatus: 'needs_local_check' },
  { code: 'mr', label: 'मराठी (Marathi)', reviewStatus: 'needs_local_check' },
  { code: 'or', label: 'ଓଡ଼ିଆ (Odia)', reviewStatus: 'needs_local_check' },
]);

const UI_COPY = {
  en: {
    heading: 'Forest Rights Claim Status & Gram Sabha Documentation Navigator',
    subtitle:
      'Identify the right authority across central, state, district, and local-body tiers, prepare Gram Sabha documentation offline, understand claim statuses, verify source freshness, and draft privacy-safe follow-ups.',
    tabs: {
      guide: 'Guided Flow & Authorities',
      checklist: 'Gram Sabha Docs',
      status: 'Status & Escalation',
      sources: 'Sources & Freshness',
      drafts: 'Safe Drafts & Corrections',
    },
    plainToggle: 'Plain-language mode',
    clearLocal: 'Clear local notes',
    printButton: 'Print / Save PDF',
    skipLink: 'Skip to main navigator content',
    reviewNote: 'Statutory English baseline verified against FRA 2006 & Rules 2012.',
  },
  hi: {
    heading: 'वन अधिकार दावा स्थिति एवं ग्राम सभा दस्तावेज़ नेविगेटर',
    subtitle:
      'केंद्र, राज्य, जिला और ग्राम सभा स्तर के सही प्राधिकारी की पहचान करें, दस्तावेज़ ऑफ़लाइन तैयार करें, दावा स्थिति समझें और स्रोत की ताज़गी जांचें।',
    tabs: {
      guide: 'मार्गदर्शित प्रवाह एवं प्राधिकारी',
      checklist: 'ग्राम सभा दस्तावेज़',
      status: 'स्थिति एवं अपील',
      sources: 'स्रोत एवं अद्यतन स्थिति',
      drafts: 'सुरक्षित मसौदे एवं सुधार',
    },
    plainToggle: 'सरल भाषा मोड',
    clearLocal: 'स्थानीय नोट्स साफ़ करें',
    printButton: 'प्रिंट / पीडीएफ सहेजें',
    skipLink: 'मुख्य सामग्री पर जाएं',
    reviewNote: 'समीक्षा आवश्यक: कृपया स्थानीय राज्य प्रपत्रों के विरुद्ध हिन्दी शब्दावली का मिलान करें।',
  },
  mr: {
    heading: 'वन हक्क दावा स्थिती आणि ग्रामसभा दस्तऐवज नेव्हिगेटर',
    subtitle:
      'केंद्र, राज्य, जिल्हा आणि ग्रामसभा स्तरावरील योग्य प्राधिकारी ओळखा, दस्तऐवज ऑफलाईन तयार करा, दाव्याची स्थिती समजून घ्या आणि स्रोतांची अद्ययावतता तपासा.',
    tabs: {
      guide: 'मार्गदर्शित प्रवाह आणि प्राधिकारी',
      checklist: 'ग्रामसभा दस्तऐवज',
      status: 'स्थिती आणि अपील',
      sources: 'स्रोत आणि अद्ययावतता',
      drafts: 'सुरक्षित मसुदे आणि दुरुस्ती',
    },
    plainToggle: 'सोप्या भाषेत वाचा',
    clearLocal: 'स्थानिक नोंदी पुसा',
    printButton: 'प्रिंट / पीडीएफ जतन करा',
    skipLink: 'मुख्य मजकुरावर जा',
    reviewNote: 'पुनरावलोकन आवश्यक: कृपया राज्य शासकीय नमुन्यांशी मराठी शब्दावली तपासा.',
  },
  or: {
    heading: 'ଜଙ୍ଗଲ ଅଧିକାର ଦାବି ସ୍ଥିତି ଓ ଗ୍ରାମସଭା ନଥିପତ୍ର ନେଭିଗେଟର',
    subtitle:
      'କେନ୍ଦ୍ର, ରାଜ୍ୟ, ଜିଲ୍ଲା ଏବଂ ଗ୍ରାମସଭା ସ୍ତରର ସଠିକ୍ କର୍ତ୍ତୃପକ୍ଷ ଚିହ୍ନଟ କରନ୍ତୁ, ନଥିପତ୍ର ଅଫଲାଇନ୍ ପ୍ରସ୍ତୁତ କରନ୍ତୁ, ଦାବି ସ୍ଥିତି ବୁଝନ୍ତୁ ଏବଂ ସ୍ରୋତର ସଦ୍ୟତା ଯାଞ୍ଚ କରନ୍ତୁ ।',
    tabs: {
      guide: 'ମାର୍ଗଦର୍ଶିତ ପ୍ରବାହ ଓ କର୍ତ୍ତୃପକ୍ଷ',
      checklist: 'ଗ୍ରାମସଭା ନଥିପତ୍ର',
      status: 'ସ୍ଥିତି ଓ ଅପିଲ୍',
      sources: 'ସ୍ରୋତ ଓ ସଦ୍ୟତା',
      drafts: 'ସୁରକ୍ଷିତ ଖସଡ଼ା ଓ ସଂଶୋଧନ',
    },
    plainToggle: 'ସରଳ ଭାଷା ମୋଡ୍',
    clearLocal: 'ସ୍ଥାନୀୟ ନୋଟ୍ ହଟାନ୍ତୁ',
    printButton: 'ପ୍ରିଣ୍ଟ / ପିଡିଏଫ୍ ସେଭ୍',
    skipLink: 'ମୁଖ୍ୟ ବିଷୟବସ୍ତୁକୁ ଯାଆନ୍ତୁ',
    reviewNote: 'ସମୀକ୍ଷା ଆବଶ୍ୟକ: ଦୟାକରି ରାଜ୍ୟ ସରକାରୀ ଫର୍ମ ସହ ଓଡ଼ିଆ ଶବ୍ଦାବଳୀ ମିଳାଇ ନିଅନ୍ତୁ ।',
  },
};

export function getUiCopy(languageCode = 'en') {
  return UI_COPY[languageCode] || UI_COPY.en;
}
