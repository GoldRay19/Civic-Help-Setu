/**
 * @file translations.js
 * @description Plain-language bilingual UI strings (`en`, `hi`) for the
 * Construction Worker Welfare Board Benefit Application Tracker (#7273).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

const COPY = {
  en: {
    eyebrow: 'Independent Informational Guide · Issue #7273',
    title: 'Construction Worker Welfare Board Benefit Application Tracker',
    subtitle:
      'Plain-language navigator for BOCW registration, renewal, education assistance, maternity support, pension, and accident-benefit claims — with official source dates, document matrices, local tracking, and appeal paths.',
    safeguardBanner:
      'Independent civic assistance only: Civic Help Setu is not affiliated with any central or state Construction Worker Welfare Board. This tool does not submit applications, verify your official record, guarantee benefit approval, or collect Aadhaar, bank details, phone numbers, or registration IDs.',
    offlineBanner:
      'Offline mode: cached guidance and your device-only tracker entries remain usable. Official portal links require an internet connection to confirm live rules.',
    languageLabel: 'Language',
    referenceDateLabel: 'Reference review date',
    tabs: {
      eligibility: '1. Eligibility & Contribution',
      documents: '2. Document Matrix',
      tracker: '3. Application Tracker',
      escalation: '4. Appeals & Escalation',
      sources: '5. Official Sources',
      gap: '6. Report Data Gap',
      glossary: '7. Plain-Language Glossary',
    },
    boardLabel: 'State / UT Welfare Board',
    benefitLabel: 'Benefit or Workflow Type',
    regStatusLabel: 'Current Registration Status',
    ageLabel: 'Age (years, optional)',
    workDaysLabel: 'Construction work days in past 12 months (optional)',
    unpaidMonthsLabel: 'Unpaid contribution months (optional)',
    checkButton: 'Check Guidance',
    resetButton: 'Reset Inputs',
    privacyNote:
      'Sensitive text (Aadhaar, PAN, phone, email, OTP, bank/IFSC/UPI, house numbers, BOCW/application IDs) is automatically redacted before saving locally or exporting.',
    verifyOnPortalNote: 'Always confirm current fees, benefit amounts, and filing deadlines on the official board portal before submitting.',
  },
  hi: {
    eyebrow: 'स्वतंत्र सूचना मार्गदर्शिका · Issue #7273',
    title: 'निर्माण श्रमिक कल्याण बोर्ड लाभ आवेदन ट्रैकर',
    subtitle:
      'BOCW पंजीकरण, नवीनीकरण, शिक्षा सहायता, मातृत्व सहायता, पेंशन और दुर्घटना लाभ दावों के लिए सरल मार्गदर्शन — आधिकारिक स्रोत तिथियों, दस्तावेज़ सूची, स्थानीय ट्रैकर और अपील मार्गों के साथ।',
    safeguardBanner:
      'केवल स्वतंत्र नागरिक सहायता: Civic Help Setu किसी भी केंद्र या राज्य निर्माण श्रमिक कल्याण बोर्ड से संबद्ध नहीं है। यह टूल आवेदन जमा नहीं करता, आधिकारिक रिकॉर्ड सत्यापित नहीं करता, लाभ स्वीकृति की गारंटी नहीं देता, और आधार, बैंक विवरण, फ़ोन नंबर या पंजीकरण आईडी एकत्र नहीं करता।',
    offlineBanner:
      'ऑफ़लाइन मोड: मार्गदर्शन और आपके डिवाइस पर सहेजे गए ट्रैकर रिकॉर्ड उपलब्ध हैं। ताज़ा नियम देखने के लिए आधिकारिक पोर्टल पर इंटरनेट आवश्यक है।',
    languageLabel: 'भाषा',
    referenceDateLabel: 'संदर्भ समीक्षा तिथि',
    tabs: {
      eligibility: '1. पात्रता और अंशदान',
      documents: '2. दस्तावेज़ सूची',
      tracker: '3. आवेदन ट्रैकर',
      escalation: '4. अपील और शिकायत',
      sources: '5. आधिकारिक स्रोत',
      gap: '6. डेटा कमी बताएं',
      glossary: '7. सरल शब्दावली',
    },
    boardLabel: 'राज्य / केंद्र शासित कल्याण बोर्ड',
    benefitLabel: 'लाभ या प्रक्रिया प्रकार',
    regStatusLabel: 'वर्तमान पंजीकरण स्थिति',
    ageLabel: 'आयु (वर्ष, वैकल्पिक)',
    workDaysLabel: 'पिछले 12 महीनों में निर्माण कार्य दिवस (वैकल्पिक)',
    unpaidMonthsLabel: 'बकाया अंशदान के महीने (वैकल्पिक)',
    checkButton: 'मार्गदर्शन देखें',
    resetButton: 'रीसेट करें',
    privacyNote:
      'संवेदनशील जानकारी (आधार, पैन, फ़ोन, ईमेल, OTP, बैंक/IFSC/UPI, मकान नंबर, BOCW/आवेदन आईडी) स्थानीय रूप से सहेजने या एक्सपोर्ट करने से पहले अपने-आप छिपा दी जाती है।',
    verifyOnPortalNote: 'आवेदन जमा करने से पहले वर्तमान शुल्क, लाभ राशि और अंतिम तिथि की पुष्टि आधिकारिक बोर्ड पोर्टल पर ज़रूर करें।',
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
