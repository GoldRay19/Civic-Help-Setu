/**
 * Plain-language bilingual UI copy (English / Hindi) and discreet-mode labels (#7290).
 */

export const COPY = Object.freeze({
  en: {
    eyebrow: 'Safety-First Civic Resource',
    title: 'Child Protection & Missing Child Reporting Resource',
    discreetTitle: 'Public Helpline & Directory Reference',
    subtitle:
      'Immediate routing to official child protection authorities (112, 1098, CWC, DCPU, SJPU), Mission Vatsalya portals, and non-identifying preparation checklists. Never enter or upload a child’s name, photo, or personal details.',
    discreetSubtitle:
      'Neutral reference view for official public directories and statutory timelines. Use Quick Exit to clear session state and leave this page.',
    nonAffiliation:
      'Independent informational platform: Civic Help Setu is NOT affiliated with any government agency, police station, CWC, DCPU, or court. It cannot file FIRs, track live cases, or guarantee outcomes.',
    section74Banner:
      'Section 74, JJ Act 2015: Publishing or uploading a minor’s name, photograph, address, or school publicly is a punishable offence (up to 6 months imprisonment / ₹2 lakh fine / both).',
    emergencyHeading: 'Need immediate help?',
    quickExit: 'Quick Exit',
    clearSession: 'Clear Data',
    discreetOn: 'Discreet Mode: ON',
    discreetOff: 'Discreet Mode: OFF',
    langToggle: 'हिंदी',
    tabs: {
      route: 'Route & Next Steps',
      rules: 'Rules & Sources',
      checklist: 'Checklist & Export',
      sources: 'Official Directory',
      safety: 'Safety & Glossary',
      admin: 'Admin Maintenance',
    },
    form: {
      heading: 'Find the right official channel (no personal data asked)',
      situation: 'Situation category',
      urgency: 'Urgency level',
      reporterRole: 'Your role (broad category only)',
      stateId: 'State / UT',
      submit: 'Show Official Next Steps',
      reset: 'Reset Selection',
      persistLabel: 'Remember non-identifying selections on this device (unchecked = session only)',
    },
    situations: {
      missing_child_urgent: 'Missing child (immediate FIR + tracking)',
      found_or_unaccompanied_child: 'Found or unaccompanied child',
      immediate_safety_or_abuse: 'Immediate safety concern, neglect, or abuse',
      online_child_safety_csam: 'Online harassment, grooming, or CSAM',
      railway_station_or_train: 'Child in distress at railway station or on train',
      cwc_dcpu_care_guidance: 'CWC / DCPU care & legal aid guidance',
      fir_refusal_or_escalation: 'Police refused / delayed missing-child FIR',
    },
    urgencies: {
      immediate_danger: 'Immediate danger / emergency right now',
      urgent_same_day: 'Urgent — action needed today',
      non_emergency_guidance: 'Information / statutory follow-up guidance',
    },
    roles: {
      parent_or_guardian: 'Parent or legal guardian',
      relative_or_friend: 'Relative or trusted family friend',
      bystander_or_citizen: 'Bystander or concerned citizen',
      school_or_community_worker: 'School / Anganwadi / community worker',
      child_seeking_help: 'I am a child/teen seeking help',
    },
  },
  hi: {
    eyebrow: 'सुरक्षा-प्रथम नागरिक संसाधन',
    title: 'बाल संरक्षण एवं लापता बच्चा रिपोर्टिंग संसाधन',
    discreetTitle: 'सार्वजनिक हेल्पलाइन एवं निर्देशिका संदर्भ',
    subtitle:
      'आधिकारिक बाल संरक्षण अधिकारियों (112, 1098, CWC, DCPU, SJPU), मिशन वात्सल्य पोर्टल और गैर-पहचान वाली तैयारी सूची तक त्वरित मार्गदर्शन। किसी बच्चे का नाम, फोटो या व्यक्तिगत विवरण यहाँ कभी न डालें।',
    discreetSubtitle:
      'आधिकारिक सार्वजनिक निर्देशिकाओं और वैधानिक समय-सीमा का तटस्थ दृश्य। सत्र डेटा हटाने और पृष्ठ छोड़ने के लिए त्वरित निकास का उपयोग करें।',
    nonAffiliation:
      'स्वतंत्र सूचना मंच: सिविक हेल्प सेतु किसी भी सरकारी एजेंसी, पुलिस स्टेशन, CWC, DCPU या न्यायालय से संबद्ध नहीं है। यह FIR दर्ज नहीं करता, लाइव स्थिति नहीं दिखाता और परिणाम की गारंटी नहीं देता।',
    section74Banner:
      'धारा 74, किशोर न्याय अधिनियम 2015: किसी नाबालिग का नाम, फोटो, पता या स्कूल सार्वजनिक रूप से प्रकाशित करना दंडनीय अपराध है (6 माह तक की कैद / ₹2 लाख जुर्माना / दोनों)।',
    emergencyHeading: 'क्या तुरंत मदद चाहिए?',
    quickExit: 'त्वरित निकास',
    clearSession: 'डेटा हटाएँ',
    discreetOn: 'गोपनीय मोड: चालू',
    discreetOff: 'गोपनीय मोड: बंद',
    langToggle: 'English',
    tabs: {
      route: 'मार्ग और अगले कदम',
      rules: 'नियम और स्रोत',
      checklist: 'चेकलिस्ट और निर्यात',
      sources: 'आधिकारिक निर्देशिका',
      safety: 'सुरक्षा व शब्दावली',
      admin: 'प्रशासक रखरखाव',
    },
    form: {
      heading: 'सही आधिकारिक चैनल चुनें (कोई व्यक्तिगत जानकारी नहीं माँगी जाती)',
      situation: 'स्थिति श्रेणी',
      urgency: 'तात्कालिकता स्तर',
      reporterRole: 'आपकी भूमिका (केवल सामान्य श्रेणी)',
      stateId: 'राज्य / केंद्र शासित प्रदेश',
      submit: 'आधिकारिक अगले कदम दिखाएँ',
      reset: 'चयन रीसेट करें',
      persistLabel: 'इस डिवाइस पर गैर-पहचान वाले चयन याद रखें (अनचेक = केवल इस सत्र में)',
    },
    situations: {
      missing_child_urgent: 'लापता बच्चा (तत्काल FIR + ट्रैकिंग)',
      found_or_unaccompanied_child: 'मिला हुआ या अकेला बच्चा',
      immediate_safety_or_abuse: 'तत्काल सुरक्षा चिंता, उपेक्षा या दुर्व्यवहार',
      online_child_safety_csam: 'ऑनलाइन उत्पीड़न, ग्रूमिंग या CSAM',
      railway_station_or_train: 'रेलवे स्टेशन या ट्रेन में संकटग्रस्त बच्चा',
      cwc_dcpu_care_guidance: 'CWC / DCPU देखभाल एवं निःशुल्क कानूनी सहायता',
      fir_refusal_or_escalation: 'पुलिस ने लापता बच्चे की FIR दर्ज करने से मना किया / देरी की',
    },
    urgencies: {
      immediate_danger: 'तत्काल खतरा / अभी आपातकाल',
      urgent_same_day: 'अति आवश्यक — आज कार्रवाई ज़रूरी',
      non_emergency_guidance: 'सूचना / वैधानिक फ़ॉलो-अप मार्गदर्शन',
    },
    roles: {
      parent_or_guardian: 'माता-पिता या कानूनी अभिभावक',
      relative_or_friend: 'रिश्तेदार या विश्वसनीय मित्र',
      bystander_or_citizen: 'नागरिक / प्रत्यक्षदर्शी',
      school_or_community_worker: 'स्कूल / आंगनवाड़ी / सामुदायिक कार्यकर्ता',
      child_seeking_help: 'मैं मदद चाहने वाला बच्चा/किशोर हूँ',
    },
  },
});
