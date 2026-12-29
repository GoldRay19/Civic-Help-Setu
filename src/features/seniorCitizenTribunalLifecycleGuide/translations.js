/**
 * @file translations.js
 * @description Bilingual UI copy (English and Hindi) for the Senior Citizen
 * Maintenance Tribunal Case Lifecycle Guide (#7292).
 */

export const COPY = Object.freeze({
  en: {
    eyebrow: 'Senior Citizen Legal Rights & Tribunal Workflow',
    badge: 'Independent Guide · #7292',
    title: 'Senior Citizen Maintenance Tribunal Case Lifecycle Guide',
    subtitle:
      'State-aware guide to application preparation, tribunal jurisdiction, notice and hearing stages, interim support, appeals, accessible forms, representative support, and verified official sources.',
    safeguardTitle: 'Independent Informational Platform',
    safeguardBody:
      'Civic Help Setu is not affiliated with any government department or Maintenance Tribunal. This guide never predicts case outcomes, shows live tribunal status, or submits applications. Do not enter Aadhaar, PAN, phone, or bank details.',
    offlineBanner:
      'You appear to be offline. Saved notes and static statutory guidance remain available, but external government portals cannot be opened.',
    tabs: {
      route: '1. Route & Jurisdiction',
      lifecycle: '2. Lifecycle & Appeals',
      forms: '3. Forms & Support',
      checklist: '4. Checklist & Export',
      timeline: '5. Dates & Diary',
      sources: '6. Official Sources',
      admin: '7. Admin Maintenance',
    },
    labels: {
      state: 'State / Union Territory',
      role: 'Your Role / Party',
      claimType: 'Stage or Relief Needed',
      residence: 'Jurisdiction Basis (Section 6)',
      parallelClaim: 'Parallel BNSS Sec. 144 / CrPC 125 Case?',
      safetyRisk: 'Immediate safety threat, abuse, or abandonment risk',
      referenceDate: 'Source Review Reference Date',
      resetBtn: 'Reset Saved Local Data',
    },
    roles: {
      senior_citizen: 'Senior citizen (aged 60 or above)',
      parent_under_60: 'Parent (under 60 years)',
      authorised_rep: 'Authorised person / registered NGO filing on behalf',
      child_or_relative: 'Child / relative checking procedure or appeal note',
    },
    claims: {
      monthly_maintenance: 'New monthly maintenance application (Sec. 4–5)',
      interim_support: 'Urgent interim support while case is pending (Sec. 5(2))',
      property_transfer_revocation: 'Conditional property transfer revocation (Sec. 23)',
      order_enforcement: 'Enforce an existing unpaid order (Sec. 11)',
      appeal_against_order: 'Appeal against a Tribunal order (Sec. 16)',
    },
    residenceOptions: {
      applicant_current: 'Where senior citizen / parent currently resides',
      applicant_last_resided: 'Where senior citizen / parent last resided',
      respondent_resides: 'Where child / relative currently resides',
      uncertain: 'Unsure which sub-division applies',
    },
    parallelOptions: {
      none: 'No parallel maintenance case',
      bnss_144_pending: 'Yes — BNSS Sec. 144 / CrPC 125 case is active',
      unsure: 'Unsure — need to verify',
    },
    stateToggles: {
      previewLoading: 'Preview Loading',
      previewError: 'Preview Error',
      returnReady: 'Return to Guide',
    },
  },
  hi: {
    eyebrow: 'वरिष्ठ नागरिक अधिकार और अधिकरण मार्गदर्शिका',
    badge: 'स्वतंत्र जानकारी · #7292',
    title: 'वरिष्ठ नागरिक भरण-पोषण अधिकरण केस जीवनचक्र मार्गदर्शिका',
    subtitle:
      'आवेदन तैयारी, अधिकरण क्षेत्राधिकार, नोटिस और सुनवाई चरण, अंतरिम सहायता, अपील विकल्प, सुलभ फॉर्म, प्रतिनिधि सहायता और आधिकारिक स्रोतों की राज्य-वार मार्गदर्शिका।',
    safeguardTitle: 'स्वतंत्र सूचनात्मक मंच',
    safeguardBody:
      'सिविक हेल्प सेतु किसी सरकारी विभाग या भरण-पोषण अधिकरण से संबद्ध नहीं है। यह किसी निर्णय की गारंटी नहीं देता, लाइव स्थिति नहीं दिखाता और कोई आवेदन जमा नहीं करता। कृपया आधार, पैन, फ़ोन या बैंक विवरण दर्ज न करें।',
    offlineBanner:
      'आप ऑफ़लाइन दिखाई दे रहे हैं। सहेजे गए नोट्स और स्थिर कानूनी मार्गदर्शन उपलब्ध हैं, परंतु बाहरी सरकारी पोर्टल अभी नहीं खुलेंगे।',
    tabs: {
      route: '1. क्षेत्राधिकार और मार्ग',
      lifecycle: '2. केस चरण और अपील',
      forms: '3. फॉर्म और सहायता',
      checklist: '4. दस्तावेज़ सूची',
      timeline: '5. समय-सीमा और डायरी',
      sources: '6. आधिकारिक स्रोत',
      admin: '7. व्यवस्थापक रखरखाव',
    },
    labels: {
      state: 'राज्य / केंद्र शासित प्रदेश',
      role: 'आपकी भूमिका',
      claimType: 'आवश्यक राहत या चरण',
      residence: 'क्षेत्राधिकार आधार (धारा 6)',
      parallelClaim: 'क्या BNSS धारा 144 / CrPC 125 मामला लंबित है?',
      safetyRisk: 'तत्काल सुरक्षा ख़तरा, दुर्व्यवहार या परित्याग की स्थिति',
      referenceDate: 'स्रोत समीक्षा संदर्भ तिथि',
      resetBtn: 'स्थानीय डेटा रीसेट करें',
    },
    roles: {
      senior_citizen: 'वरिष्ठ नागरिक (60 वर्ष या अधिक)',
      parent_under_60: 'माता-पिता (60 वर्ष से कम)',
      authorised_rep: 'अधिकृत प्रतिनिधि / पंजीकृत संस्था',
      child_or_relative: 'संतान / रिश्तेदार (प्रक्रिया या अपील जानकारी)',
    },
    claims: {
      monthly_maintenance: 'नया मासिक भरण-पोषण आवेदन (धारा 4–5)',
      interim_support: 'लंबित मामले के दौरान अंतरिम सहायता (धारा 5(2))',
      property_transfer_revocation: 'संपत्ति हस्तांतरण निरस्तीकरण (धारा 23)',
      order_enforcement: 'मौजूदा आदेश का प्रवर्तन / वसूली (धारा 11)',
      appeal_against_order: 'अधिकरण आदेश के विरुद्ध अपील (धारा 16)',
    },
    residenceOptions: {
      applicant_current: 'जहाँ वरिष्ठ नागरिक / माता-पिता वर्तमान में रहते हैं',
      applicant_last_resided: 'जहाँ वे अंतिम बार रहे थे',
      respondent_resides: 'जहाँ संतान / रिश्तेदार रहते हैं',
      uncertain: 'स्पष्ट नहीं है',
    },
    parallelOptions: {
      none: 'कोई समानांतर मामला नहीं',
      bnss_144_pending: 'हाँ — BNSS धारा 144 / CrPC 125 मामला चल रहा है',
      unsure: 'पुष्टि आवश्यक है',
    },
    stateToggles: {
      previewLoading: 'लोडिंग देखें',
      previewError: 'त्रुटि स्थिति देखें',
      returnReady: 'मार्गदर्शिका पर लौटें',
    },
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
