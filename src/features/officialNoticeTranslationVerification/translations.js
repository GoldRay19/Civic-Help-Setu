/**
 * @file translations.js
 * @description Complete English (en) and Hindi (hi) UI copy for Issue #7337:
 * Official Notice Translation and Plain-Language Verification Workflow.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    eyebrow: 'Editorial Verification Workflow · Issue #7337',
    title: 'Official Notice Translation & Plain-Language Verification Workflow',
    subtitle:
      'Convert complex government notices into accessible English and Hindi summaries while retaining legal meaning, source links, bilingual review, version history, and original-notice precedence.',
    independentBadge: 'Independent Informational Tool — Not a Government Portal',
    staticSnapshotBannerTitle: 'Static Reference Snapshot (No Live Integration)',
    staticSnapshotBannerBody:
      'Civic Help Setu does not pull live gazette feeds or official status APIs. Dates, statuses, and illustrative notice templates reflect the snapshot below and must be verified on the linked official portal before acting.',
    precedenceTitle: 'Original-Notice Precedence Rule',
    precedenceBody:
      'The published official notice in its authoritative language on the issuing government portal or gazette ALWAYS prevails over any plain-language summary or translation. Summaries are informational aids only and cannot alter legal rights, deadlines, fees, or obligations.',
    offlineTitle: 'Offline Mode Active',
    offlineBody:
      'Local checklists, bilingual comparisons, and draft validation remain available offline. Opening external .gov.in/.nic.in source links requires an internet connection.',
    languageLabel: 'Display language',
    referenceDateLabel: 'Snapshot date',
    controls: {
      state: 'State / Union Territory',
      tier: 'Governance tier',
      category: 'Notice category',
      notice: 'Sample notice template',
      viewState: 'View state preview',
      ready: 'Normal workflow',
      loading: 'Loading state',
      empty: 'Empty state',
      error: 'Error state',
      restore: 'Restore workflow',
    },
    tabs: {
      route: '1. Route & Precedence',
      clauses: '2. Plain-Language Clauses',
      review: '3. Bilingual Review & Draft',
      history: '4. Version History',
      checklist: '5. Checklists & Follow-Up',
      sources: '6. Official Sources',
      glossary: '7. Glossary',
    },
    states: {
      loadingTitle: 'Loading notice verification workflow…',
      loadingBody: 'Preparing jurisdiction routing, bilingual clauses, and source metadata.',
      emptyTitle: 'No matching notices or sources',
      emptyBody: 'No records match the active filters. Reset filters to inspect all entries.',
      emptyAction: 'Reset filters',
      errorTitle: 'Unable to render this workflow view',
      errorBody: 'A display error occurred while loading the local preview. No data was transmitted or deleted.',
    },
    metrics: {
      linkedClaims: 'Linked claims',
      flaggedSources: 'Flagged sources',
      bilingualReady: 'Bilingual reviewed',
      versionsLogged: 'Versions logged',
    },
    draft: {
      heading: 'Editorial Bilingual Draft & Verification Form',
      privacyNotice:
        'Privacy safeguard: Do not paste Aadhaar, PAN, phone numbers, email addresses, bank/IFSC details, OTPs, or private party names. File uploads are disabled. Sensitive patterns are automatically redacted before local save.',
      consentLabel:
        'I consent to storing redacted editorial drafts and checklist ticks ONLY in this browser (localStorage). Nothing is sent to any server.',
      noticeRef: 'Masked notice reference',
      noticeRefPlaceholder: 'e.g. GAZ-2026-XX01',
      sourceUrl: 'Official source URL (.gov.in / .nic.in HTTPS)',
      sourceUrlPlaceholder: 'https://egazette.gov.in/',
      lastVerified: 'Last-verified date (YYYY-MM-DD)',
      targetStatus: 'Target review status',
      plainEn: 'Plain-language English summary',
      plainHi: 'Plain-language Hindi summary',
      changeNote: 'Version change summary',
      changeNotePlaceholder: 'e.g. Preserved "shall not" negation in Clause 2',
      precedenceAck:
        'I confirm the original official notice prevails over this summary and no legal outcomes are guaranteed.',
      saveBtn: 'Validate & Save Local Draft',
      clearBtn: 'Clear Local Data & Withdraw Consent',
      exportTxt: 'Export Summary (.txt)',
      exportJson: 'Export Record (.json)',
      exportCsv: 'Export CSV (.csv)',
    },
    common: {
      illustrativeBadge: 'ILLUSTRATIVE SAMPLE — NOT AN OFFICIAL ORDER',
      authority: 'Issuing authority',
      geography: 'Jurisdiction',
      ruleVersion: 'Rule / gazette version',
      lastVerified: 'Last verified',
      expiryDate: 'Effective expiry',
      openOfficial: 'Open official portal',
      unverifiedHost: 'No verified official URL available',
      originalText: 'Original clause (authoritative framing)',
      plainEnText: 'Plain-language English',
      plainHiText: 'Plain-language Hindi',
      claimsHeading: 'Traceable rules, fees, deadlines & authorities',
      noFileUploads: 'File uploads are intentionally disabled to avoid collecting sensitive personal documents.',
      resetFilters: 'Reset filters',
    },
  },
  hi: {
    eyebrow: 'संपादकीय सत्यापन कार्यप्रवाह · अंक #7337',
    title: 'आधिकारिक नोटिस अनुवाद एवं सरल-भाषा सत्यापन कार्यप्रवाह',
    subtitle:
      'जटिल सरकारी नोटिसों को सरल अंग्रेज़ी और हिन्दी सारांशों में बदलें, जबकि कानूनी अर्थ, आधिकारिक स्रोत लिंक, द्विभाषी समीक्षा, संस्करण इतिहास और मूल नोटिस की प्राथमिकता सुरक्षित रहे।',
    independentBadge: 'स्वतंत्र सूचनात्मक उपकरण — सरकारी पोर्टल नहीं',
    staticSnapshotBannerTitle: 'स्थिर संदर्भ स्नैपशॉट (कोई लाइव एकीकरण नहीं)',
    staticSnapshotBannerBody:
      'Civic Help Setu लाइव गज़ट फ़ीड या सरकारी स्थिति API से जुड़ा नहीं है। तिथियाँ, स्थितियाँ और उदाहरण नोटिस नीचे दिए स्नैपशॉट को दर्शाते हैं—कार्रवाई से पहले संबद्ध आधिकारिक पोर्टल पर सत्यापन करें।',
    precedenceTitle: 'मूल नोटिस प्राथमिकता नियम',
    precedenceBody:
      'सरकारी पोर्टल या गज़ट पर अपनी प्राधिकृत भाषा में प्रकाशित मूल नोटिस हमेशा किसी भी सरल-भाषा सारांश या अनुवाद से ऊपर रहेगा। सारांश केवल सूचनात्मक सहायता के लिए हैं और अधिकारों, समय-सीमाओं, शुल्कों या दायित्वों को नहीं बदल सकते।',
    offlineTitle: 'ऑफ़लाइन मोड सक्रिय',
    offlineBody:
      'स्थानीय जाँच-सूचियाँ, द्विभाषी तुलना और प्रारूप सत्यापन ऑफ़लाइन उपलब्ध रहते हैं। बाहरी .gov.in/.nic.in लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    languageLabel: 'प्रदर्शन भाषा',
    referenceDateLabel: 'स्नैपशॉट तिथि',
    controls: {
      state: 'राज्य / केंद्र शासित प्रदेश',
      tier: 'शासन स्तर',
      category: 'नोटिस श्रेणी',
      notice: 'उदाहरण नोटिस टेम्पलेट',
      viewState: 'दृश्य स्थिति पूर्वावलोकन',
      ready: 'सामान्य कार्यप्रवाह',
      loading: 'लोडिंग स्थिति',
      empty: 'खाली स्थिति',
      error: 'त्रुटि स्थिति',
      restore: 'कार्यप्रवाह पुनः खोलें',
    },
    tabs: {
      route: '1. रूटिंग व प्राथमिकता',
      clauses: '2. सरल-भाषा खंड',
      review: '3. द्विभाषी समीक्षा व प्रारूप',
      history: '4. संस्करण इतिहास',
      checklist: '5. जाँच-सूची व अगले कदम',
      sources: '6. आधिकारिक स्रोत',
      glossary: '7. शब्दावली',
    },
    states: {
      loadingTitle: 'नोटिस सत्यापन कार्यप्रवाह लोड हो रहा है…',
      loadingBody: 'क्षेत्राधिकार रूटिंग, द्विभाषी खंड और स्रोत विवरण तैयार किए जा रहे हैं।',
      emptyTitle: 'कोई मिलता-जुलता नोटिस या स्रोत नहीं',
      emptyBody: 'वर्तमान फ़िल्टर से कोई रिकॉर्ड नहीं मिला। सभी रिकॉर्ड देखने के लिए फ़िल्टर रीसेट करें।',
      emptyAction: 'फ़िल्टर रीसेट करें',
      errorTitle: 'इस कार्यप्रवाह दृश्य को दिखाने में असमर्थ',
      errorBody: 'स्थानीय पूर्वावलोकन रेंडर करते समय त्रुटि हुई। कोई डेटा भेजा या हटाया नहीं गया।',
    },
    metrics: {
      linkedClaims: 'संबद्ध दावे',
      flaggedSources: 'चिह्नित स्रोत',
      bilingualReady: 'द्विभाषी समीक्षा पूर्ण',
      versionsLogged: 'दर्ज संस्करण',
    },
    draft: {
      heading: 'संपादकीय द्विभाषी प्रारूप व सत्यापन फ़ॉर्म',
      privacyNotice:
        'गोपनीयता सुरक्षा: आधार, पैन, फ़ोन, ईमेल, बैंक/IFSC विवरण, OTP या निजी नाम न लिखें। फ़ाइल अपलोड बंद है। स्थानीय सेव से पहले संवेदनशील पैटर्न स्वतः छुपा दिए जाते हैं।',
      consentLabel:
        'मैं संशोधित संपादकीय प्रारूप और जाँच-सूची केवल इस ब्राउज़र (localStorage) में सहेजने की सहमति देता/देती हूँ। कोई डेटा सर्वर पर नहीं भेजा जाता।',
      noticeRef: 'मास्क किया गया नोटिस संदर्भ',
      noticeRefPlaceholder: 'उदा. GAZ-2026-XX01',
      sourceUrl: 'आधिकारिक स्रोत URL (.gov.in / .nic.in HTTPS)',
      sourceUrlPlaceholder: 'https://egazette.gov.in/',
      lastVerified: 'अंतिम सत्यापन तिथि (YYYY-MM-DD)',
      targetStatus: 'लक्षित समीक्षा स्थिति',
      plainEn: 'सरल-भाषा अंग्रेज़ी सारांश',
      plainHi: 'सरल-भाषा हिन्दी सारांश',
      changeNote: 'संस्करण परिवर्तन विवरण',
      changeNotePlaceholder: 'उदा. खंड 2 में नकारात्मक शर्त सुरक्षित रखी गई',
      precedenceAck:
        'मैं पुष्टि करता/करती हूँ कि मूल आधिकारिक नोटिस इस सारांश से ऊपर है और किसी कानूनी परिणाम की गारंटी नहीं है।',
      saveBtn: 'सत्यापित करें व स्थानीय सेव करें',
      clearBtn: 'स्थानीय डेटा हटाएँ व सहमति वापस लें',
      exportTxt: 'सारांश निर्यात (.txt)',
      exportJson: 'रिकॉर्ड निर्यात (.json)',
      exportCsv: 'CSV निर्यात (.csv)',
    },
    common: {
      illustrativeBadge: 'उदाहरण नमूना — आधिकारिक आदेश नहीं',
      authority: 'जारी करने वाला प्राधिकारी',
      geography: 'क्षेत्राधिकार',
      ruleVersion: 'नियम / गज़ट संस्करण',
      lastVerified: 'अंतिम सत्यापन',
      expiryDate: 'प्रभावी समाप्ति',
      openOfficial: 'आधिकारिक पोर्टल खोलें',
      unverifiedHost: 'सत्यापित आधिकारिक URL उपलब्ध नहीं',
      originalText: 'मूल खंड (प्राधिकृत स्वरूप)',
      plainEnText: 'सरल-भाषा अंग्रेज़ी',
      plainHiText: 'सरल-भाषा हिन्दी',
      claimsHeading: 'स्रोत-संबद्ध नियम, शुल्क, समय-सीमाएँ और प्राधिकारी',
      noFileUploads: 'संवेदनशील दस्तावेज़ एकत्र न हों, इसके लिए फ़ाइल अपलोड जानबूझकर बंद है।',
      resetFilters: 'फ़िल्टर रीसेट करें',
    },
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
