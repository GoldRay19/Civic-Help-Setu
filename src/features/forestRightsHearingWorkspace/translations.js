/**
 * @file translations.js
 * @description Multilingual UI labels and source-linked local terminology glossary
 * with explicit contributor translation-review metadata (#6205).
 *
 * Notice: No fabricated personal reviewer names are stored. Review status tracks
 * whether qualified local contributors have verified regional wording.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', reviewStatus: 'verified' },
  { code: 'hi', label: 'हिन्दी (Hindi)', reviewStatus: 'needs_local_check' },
  { code: 'mr', label: 'मराठी (Marathi)', reviewStatus: 'needs_local_check' },
  { code: 'or', label: 'ଓଡ଼ିଆ (Odia)', reviewStatus: 'pending_review' },
]);

const UI_COPY = Object.freeze({
  en: {
    kicker: 'Forest Rights Act, 2006 • Local Preparation Workspace',
    title: 'Forest Rights Claim Community Hearing & Decision Record Workspace',
    lead: 'Prepare Form A (IFR), Form B (CR), and Form C (CFR) checklists, Gram Sabha meeting notes, acknowledgement requests, and masked milestone dates — with source provenance and privacy safeguards.',
    plainModeLabel: 'Plain-language mode',
    languageLabel: 'Language / local wording',
    jurisdictionLabel: 'State / Jurisdiction',
    sourceModeLabel: 'Source status preview',
    tabs: {
      pathways: 'Pathways & Stages',
      checklist: 'Checklist & Meeting',
      records: 'Dates, Notices & Overlaps',
      sources: 'Sources & Glossary',
    },
    printButton: 'Print offline checklist',
    exportMdButton: 'Download Markdown (.md)',
    exportCsvButton: 'Download Claims CSV',
    exportJsonButton: 'Download JSON',
    clearLocalButton: 'Clear local draft',
    translationNotice:
      'English baseline is aligned with statutory terminology. Regional translations require periodic review by qualified local contributors.',
  },
  hi: {
    kicker: 'वन अधिकार अधिनियम, 2006 • स्थानीय तैयारी कार्यस्थल',
    title: 'वन अधिकार दावा, ग्राम सभा सुनवाई एवं निर्णय अभिलेख तैयारी कार्यस्थल',
    lead: 'प्रपत्र क (IFR), प्रपत्र ख (CR) और प्रपत्र ग (CFR) की जाँच-सूची, ग्राम सभा बैठक तैयारी, पावती अनुरोध और बिना व्यक्तिगत जानकारी के तिथियाँ स्थानीय रूप से दर्ज करें।',
    plainModeLabel: 'सरल भाषा मोड',
    languageLabel: 'भाषा / स्थानीय शब्दावली',
    jurisdictionLabel: 'राज्य / क्षेत्राधिकार',
    sourceModeLabel: 'स्रोत स्थिति पूर्वावलोकन',
    tabs: {
      pathways: 'दावा प्रकार एवं चरण',
      checklist: 'जाँच-सूची एवं बैठक',
      records: 'तिथियाँ, नोटिस एवं ओवरलैप',
      sources: 'स्रोत एवं शब्दावली',
    },
    printButton: 'ऑफ़लाइन प्रिंट करें',
    exportMdButton: 'मार्कडाउन डाउनलोड (.md)',
    exportCsvButton: 'दावा CSV डाउनलोड',
    exportJsonButton: 'JSON डाउनलोड',
    clearLocalButton: 'स्थानीय ड्राफ़्ट हटाएँ',
    translationNotice:
      'हिन्दी शब्दावली समीक्षा हेतु चिह्नित है — कृपया अपने राज्य के अधिकृत प्रपत्रों से तुलना कर स्थानीय योगदानकर्ताओं से पुष्टि करें।',
  },
  mr: {
    kicker: 'वनहक्क कायदा, २००६ • स्थानिक पूर्वतयारी कार्यस्थळ',
    title: 'वनहक्क दावा, ग्रामसभा सुनावणी आणि निर्णय नोंद पूर्वतयारी कार्यस्थळ',
    lead: 'नमुना अ (IFR), नमुना ब (CR) आणि नमुना क (CFR) तपासणी याद्या, ग्रामसभा बैठक मसुदा, पोचपावती विनंती आणि संवेदनशील माहितीशिवाय तारखा स्थानिकरीत्या नोंदवा.',
    plainModeLabel: 'सोपी भाषा मोड',
    languageLabel: 'भाषा / स्थानिक संज्ञा',
    jurisdictionLabel: 'राज्य / अधिकारक्षेत्र',
    sourceModeLabel: 'स्रोत स्थिती पूर्वावलोकन',
    tabs: {
      pathways: 'दावा प्रकार व टप्पे',
      checklist: 'तपासणी यादी व बैठक',
      records: 'तारखा, नोटीस व परस्परव्याप्ती',
      sources: 'स्रोत व शब्दकोश',
    },
    printButton: 'ऑफलाइन प्रिंट करा',
    exportMdButton: 'मार्कडाउन डाउनलोड (.md)',
    exportCsvButton: 'दावा CSV डाउनलोड',
    exportJsonButton: 'JSON डाउनलोड',
    clearLocalButton: 'स्थानिक मसुदा साफ करा',
    translationNotice:
      'मराठी शब्दावलीची स्थानिक तज्ज्ञ योगदानकर्त्यांकडून अंतिम पडताळणी प्रलंबित आहे.',
  },
  or: {
    kicker: 'ଜଙ୍ଗଲ ଅଧିକାର ଆଇନ, ୨୦୦୬ • ସ୍ଥାନୀୟ ପ୍ରସ୍ତୁତି କ୍ଷେତ୍ର',
    title: 'ଜଙ୍ଗଲ ଅଧିକାର ଦାବି, ଗ୍ରାମସଭା ଶୁଣାଣି ଓ ନିଷ୍ପତ୍ତି ନଥି ପ୍ରସ୍ତୁତି',
    lead: 'ଫର୍ମ କ (IFR), ଫର୍ମ ଖ (CR) ଏବଂ ଫର୍ମ ଗ (CFR) ତାଲିକା, ଗ୍ରାମସଭା ବୈଠକ ଟିପ୍ପଣୀ, ପାଉତି ଅନୁରୋଧ ଓ ସୁରକ୍ଷିତ ତାରିଖ ନଥି ପ୍ରସ୍ତୁତ କରନ୍ତୁ।',
    plainModeLabel: 'ସରଳ ଭାଷା ମୋଡ୍',
    languageLabel: 'ଭାଷା / ସ୍ଥାନୀୟ ଶବ୍ଦ',
    jurisdictionLabel: 'ରାଜ୍ୟ / ଅଧିକାର କ୍ଷେତ୍ର',
    sourceModeLabel: 'ଉତ୍ସ ସ୍ଥିତି',
    tabs: {
      pathways: 'ଦାବି ପ୍ରକାର ଓ ସ୍ତର',
      checklist: 'ତାଲିକା ଓ ବୈଠକ',
      records: 'ତାରିଖ, ନୋଟିସ୍ ଓ ଓଭରଲାପ୍',
      sources: 'ଉତ୍ସ ଓ ଶବ୍ଦକୋଷ',
    },
    printButton: 'ଅଫଲାଇନ୍ ପ୍ରିଣ୍ଟ କରନ୍ତୁ',
    exportMdButton: 'Markdown (.md)',
    exportCsvButton: 'CSV ଡାଉନଲୋଡ୍',
    exportJsonButton: 'JSON ଡାଉନଲୋଡ୍',
    clearLocalButton: 'ସ୍ଥାନୀୟ ଡ୍ରାଫ୍ଟ ସଫା କରନ୍ତୁ',
    translationNotice:
      'ଓଡ଼ିଆ ଅନୁବାଦ ଯୋଗ୍ୟ ସ୍ଥାନୀୟ ଅବଦାନକାରୀଙ୍କ ସମୀକ୍ଷା ପାଇଁ ବିଚାରାଧୀନ ଅଟେ।',
  },
});

export function getUiCopy(langCode) {
  return UI_COPY[langCode] || UI_COPY.en;
}

/**
 * Local terminology glossary with translation review metadata and linked source IDs.
 */
export const TERMINOLOGY_GLOSSARY = Object.freeze([
  {
    id: 'term-gram-sabha',
    term: 'Gram Sabha',
    localVariants: {
      hi: 'ग्राम सभा',
      mr: 'ग्रामसभा',
      or: 'ଗ୍ରାମସଭା',
    },
    plainDefinition:
      'The open village assembly that initiates the process, receives claims through the FRC, reviews verification findings, and passes resolutions.',
    reviewStatus: 'verified',
    reviewerRole: 'Statutory baseline review (en); regional wording pending local contributor check',
    reviewedDate: '2026-12-27',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2007'],
  },
  {
    id: 'term-frc',
    term: 'Forest Rights Committee (FRC)',
    localVariants: {
      hi: 'वन अधिकार समिति (FRC)',
      mr: 'वनहक्क समिती (FRC)',
      or: 'ଜଙ୍ଗଲ ଅଧିକାର କମିଟି (FRC)',
    },
    plainDefinition:
      'The committee constituted by the Gram Sabha to receive claims, issue acknowledgements, conduct field verification with prior notice, and prepare findings.',
    reviewStatus: 'verified',
    reviewerRole: 'Statutory baseline review (en); regional wording pending local contributor check',
    reviewedDate: '2026-12-27',
    sourceIds: ['src-fra-rules-2007'],
  },
  {
    id: 'term-nistar',
    term: 'Nistar',
    localVariants: {
      hi: 'निस्तार (पारंपरिक सामुदायिक उपयोग)',
      mr: 'निस्तार (पारंपरिक सामूहिक हक्क)',
      or: 'ନିସ୍ତାର (ପାରମ୍ପରିକ ଅଧିକାର)',
    },
    plainDefinition:
      'Traditional community rights to forest resources used for household and village needs (claimed under Form B / Community Rights).',
    reviewStatus: 'needs_local_check',
    reviewerRole: 'Regional land-revenue wording varies by state — verify local contributor notes',
    reviewedDate: '2026-12-27',
    sourceIds: ['src-fra-act-2006'],
  },
  {
    id: 'term-mfp',
    term: 'Minor Forest Produce (MFP)',
    localVariants: {
      hi: 'लघु वन उपज',
      mr: 'गौण वनोपज',
      or: 'ଲଘୁ ବନଜାତ ଦ୍ରବ୍ୟ',
    },
    plainDefinition:
      'Non-timber forest produce of plant origin (such as bamboo, tendu, honey, wax, roots, and tubers) recognized under Section 3(1)(c).',
    reviewStatus: 'needs_local_check',
    reviewerRole: 'Check state-specific MFP notifications and regional terminology',
    reviewedDate: '2026-12-27',
    sourceIds: ['src-fra-act-2006'],
  },
  {
    id: 'term-cfr',
    term: 'Community Forest Resource (CFR)',
    localVariants: {
      hi: 'सामुदायिक वन संसाधन (CFR)',
      mr: 'सामूहिक वन संसाधन (CFR)',
      or: 'ଗୋଷ୍ଠୀ ଜଙ୍ଗଲ ସମ୍ବଳ (CFR)',
    },
    plainDefinition:
      'Customary common forest area traditionally protected or conserved by the community for sustainable use, claimed under Form C (2012 Amendment).',
    reviewStatus: 'verified',
    reviewerRole: 'Statutory baseline review (en); regional wording pending local contributor check',
    reviewedDate: '2026-12-27',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
  {
    id: 'term-rfr',
    term: 'Record of Forest Rights (Title / Patta)',
    localVariants: {
      hi: 'वन अधिकार अभिलेख (पट्टा)',
      mr: 'वनहक्क अभिलेख (पट्टा / सनद)',
      or: 'ଜଙ୍ଗଲ ଅଧିକାର ପଟ୍ଟା',
    },
    plainDefinition:
      'The official final record approved by the District Level Committee (DLC). Distinct from a submission receipt or Gram Sabha resolution.',
    reviewStatus: 'pending_review',
    reviewerRole: 'Local revenue terminology differs across states — requires qualified contributor review',
    reviewedDate: '2026-12-27',
    sourceIds: ['src-fra-act-2006', 'src-fra-rules-2012-amendment'],
  },
]);
