/**
 * @file translations.js
 * @description Bilingual English / Hindi UI strings for Issue #7500 —
 * Apprenticeship workplace safety complaint and authority navigator.
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    skipLink: 'Skip to main navigator content',
    title: 'Apprenticeship Workplace Safety Complaint & Authority Navigator',
    subtitle:
      'Governed multi-authority workflow to prepare workplace safety complaints, verify official sources, resolve jurisdiction ambiguities, and keep sensitive data out of the browser.',
    boundaryBadge: 'Informational Guidance Only — Not an Official Submission or Decision',
    boundaryDetail:
      'This tool helps organize pathways using public sources and invented practice cases. It does not file complaints with the government, collect credentials/files, or issue legal/statutory decisions.',
    emergencyBannerTitle: 'Immediate Danger / Medical Emergency Flagged',
    emergencyBannerBody:
      'Stop using this web guide first and move to a safe place. Call 112 (Emergency), 108 (Ambulance), or 101 (Fire) immediately. This app is not an emergency dispatch service.',
    langToggleLabel: 'भाषा: हिन्दी',
    previewLabel: 'Workspace state preview',
    offlineNotice: 'You appear to be offline. Local guidance and checklist tools remain available, but external official links require internet access.',
    onlineNotice: 'Back online. Official HTTPS portal links can be opened in a new tab.',
    tabs: [
      { id: 'intake', label: '1. Safety Intake' },
      { id: 'authorities', label: '2. Authorities' },
      { id: 'workflow', label: '3. Workflow' },
      { id: 'governance', label: '4. Roles & Config' },
      { id: 'ambiguities', label: '5. Ambiguity Queue' },
      { id: 'sources', label: '6. Sources & History' },
      { id: 'privacy', label: '7. Privacy & Export' },
    ],
  },
  hi: {
    skipLink: 'मुख्य नेविगेटर सामग्री पर जाएँ',
    title: 'अप्रेंटिसशिप कार्यस्थल सुरक्षा शिकायत और प्राधिकरण नेविगेटर',
    subtitle:
      'कार्यस्थल सुरक्षा शिकायतों की तैयारी, आधिकारिक स्रोतों के सत्यापन, क्षेत्राधिकार अस्पष्टता समाधान और गोपनीयता-सुरक्षित मार्गदर्शन हेतु संरचित वर्कफ़्लो।',
    boundaryBadge: 'केवल सूचनात्मक मार्गदर्शन — आधिकारिक शिकायत या निर्णय नहीं',
    boundaryDetail:
      'यह टूल सार्वजनिक स्रोतों और काल्पनिक अभ्यास मामलों के माध्यम से सही प्राधिकरण समझने में मदद करता है। यहाँ से कोई सरकारी शिकायत दर्ज नहीं होती और न ही पहचान-पत्र या फ़ाइल अपलोड माँगे जाते हैं।',
    emergencyBannerTitle: 'तत्काल खतरा / चिकित्सा आपातकाल चिह्नित',
    emergencyBannerBody:
      'सबसे पहले सुरक्षित स्थान पर जाएँ। तुरंत 112 (आपातकाल), 108 (एम्बुलेंस), या 101 (दमकल) पर कॉल करें। यह ऐप आपातकालीन डिस्पैच सेवा नहीं है।',
    langToggleLabel: 'Language: English',
    previewLabel: 'वर्कस्पेस स्थिति पूर्वावलोकन',
    offlineNotice: 'आप ऑफ़लाइन हैं। स्थानीय मार्गदर्शन उपलब्ध है, परंतु आधिकारिक लिंक खोलने के लिए इंटरनेट आवश्यक होगा।',
    onlineNotice: 'इंटरनेट कनेक्शन पुनः उपलब्ध है। आधिकारिक HTTPS पोर्टल लिंक खोले जा सकते हैं।',
    tabs: [
      { id: 'intake', label: '1. सुरक्षा विवरण' },
      { id: 'authorities', label: '2. प्राधिकरण' },
      { id: 'workflow', label: '3. कार्यचरण' },
      { id: 'governance', label: '4. भूमिका व नियम' },
      { id: 'ambiguities', label: '5. अस्पष्टता कतार' },
      { id: 'sources', label: '6. स्रोत व इतिहास' },
      { id: 'privacy', label: '7. गोपनीयता व निर्यात' },
    ],
  },
});
