/**
 * @file translations.js
 * @description English (en) and Hindi (hi) multilingual UI copy with plain-language
 * toggles for Municipal Stormwater Asset Inventory and Catchment-Level Desilting
 * Prioritization Model (#5794). Official legal/source citations remain in their
 * published form and are never presented as authoritative machine translations.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Stormwater Asset Transparency',
    badge: 'Citizen Information Aid',
    pageTitle: 'Municipal Stormwater Asset Inventory & Catchment Desilting Prioritization',
    pageSubtitlePlain:
      'Find out which municipal office cares for your local rainwater drains, compare public notices side by side, check why missing data stops a ranking, and prepare a private local enquiry note before visiting an official portal.',
    pageSubtitleStandard:
      'Source-linked transparency workspace integrating municipal stormwater asset inventories, jurisdiction-isolated catchment desilting prioritization rules, document provenance version diffs, local-only preparation packets, and role-aware public info review.',
    disclaimerTitle: 'Important boundary: not a government portal, live sensor feed, or approval system',
    disclaimerBody:
      'Civic Help Setu does NOT approve applications, verify government records, issue work orders, dispatch field crews, predict live flooding, or submit complaints to municipal authorities. Always verify current schedules, ownership, and tender notices on the official government website.',
    languageLabel: 'Language',
    plainLanguageLabel: 'Plain language explanations',
    printPreviewLabel: 'Print-Friendly View',
    exitPrintLabel: 'Exit Print View',
    printNowLabel: 'Print Page',
    sessionOnlyLabel: 'Session-only mode (do not save to browser)',
    purgeDataLabel: 'Delete Saved Local Data',
    purgeConfirmHeading: 'Confirm deleting all saved local drafts and history?',
    purgeConfirmBody:
      'This removes your local draft, saved enquiry packets, local correction proposals, and local review log from this browser. Published reference notices are unaffected.',
    purgeConfirmBtn: 'Yes, Delete Local Data',
    purgeCancelBtn: 'Cancel',
    offlineTitle: 'Offline / Poor Network Detected',
    offlineBody:
      'You can keep browsing bundled reference records and editing your local draft. Live official government links require a working connection and cannot be verified while offline.',
    recoveryTitle: 'Resume Saved Draft',
    recoveryBody:
      'An interrupted draft was found on this device. Resume where you left off or start fresh.',
    recoveryResume: 'Resume Draft',
    recoveryDiscard: 'Start Fresh',
    corruptRecovered:
      'A damaged local draft payload was cleared safely so this workspace could open cleanly.',
    loadingTitle: 'Loading stormwater inventory',
    loadingMessage: 'Preparing jurisdiction-isolated catchment, asset, and source provenance records...',
    errorTitle: 'Could not load stormwater inventory',
    tabs: {
      overview: '1. Overview & Journeys',
      directory: '2. Assets & Priority Model',
      workflow: '3. Preparation Workflow',
      documents: '4. Notices & Versions',
      review: '5. Updates & Admin Review',
    },
    unavailableText: 'Unavailable — not published by official source',
    noCrossMixWarning:
      'Mixed-authority notice: your current view includes records from multiple municipal or national authorities. Filter to a single State, District, and Municipality before comparing priorities or preparing an enquiry.',
    translationNote:
      'Interface labels switch between English and Hindi. Statutory notices, tender references, and official government URLs remain in their original published form.',
  },
  hi: {
    eyebrow: 'स्टॉर्मवॉटर परिसंपत्ति पारदर्शिता',
    badge: 'नागरिक सूचना सहायता',
    pageTitle: 'नगरपालिका स्टॉर्मवॉटर परिसंपत्ति सूची और कैचमेंट डिसिल्टिंग प्राथमिकता मॉडल',
    pageSubtitlePlain:
      'जानें कि आपके इलाके की बरसाती नालियों की ज़िम्मेदारी किस विभाग की है, सरकारी सूचनाओं के पुराने व नए संस्करण मिलाएँ, अधूरे आँकड़ों की चेतावनी समझें, और आधिकारिक पोर्टल पर जाने से पहले निजी नोट तैयार करें।',
    pageSubtitleStandard:
      'नगरपालिका स्टॉर्मवॉटर परिसंपत्ति सूची, क्षेत्राधिकार-पृथक कैचमेंट डिसिल्टिंग प्राथमिकता मॉडल, दस्तावेज़ संस्करण तुलना, स्थानीय तैयारी कार्यप्रवाह और भूमिका-आधारित समीक्षा के लिए पारदर्शिता कार्यस्थल।',
    disclaimerTitle: 'महत्वपूर्ण सीमा: यह सरकारी पोर्टल, लाइव सेंसर फ़ीड या स्वीकृति प्रणाली नहीं है',
    disclaimerBody:
      'Civic Help Setu आवेदन स्वीकृत नहीं करता, सरकारी रिकॉर्ड सत्यापित नहीं करता, कार्य आदेश जारी नहीं करता, लाइव बाढ़ पूर्वानुमान नहीं देता और न ही किसी विभाग को शिकायत भेजता है। कृपया वर्तमान जानकारी आधिकारिक सरकारी वेबसाइट पर अवश्य जाँचें।',
    languageLabel: 'भाषा',
    plainLanguageLabel: 'सरल भाषा व्याख्या',
    printPreviewLabel: 'प्रिंट-अनुकूल दृश्य',
    exitPrintLabel: 'प्रिंट दृश्य बंद करें',
    printNowLabel: 'पेज प्रिंट करें',
    sessionOnlyLabel: 'केवल सत्र मोड (ब्राउज़र में सहेजें नहीं)',
    purgeDataLabel: 'सहेजा गया स्थानीय डेटा हटाएँ',
    purgeConfirmHeading: 'क्या सभी स्थानीय ड्राफ़्ट और इतिहास हटाएँ?',
    purgeConfirmBody:
      'इससे इस ब्राउज़र से आपका स्थानीय ड्राफ़्ट, सहेजे गए नोट्स, स्थानीय सुधार प्रस्ताव और स्थानीय समीक्षा लॉग हट जाएँगे। प्रकाशित संदर्भ सूचनाएँ अप्रभावित रहेंगी।',
    purgeConfirmBtn: 'हाँ, स्थानीय डेटा हटाएँ',
    purgeCancelBtn: 'रद्द करें',
    offlineTitle: 'ऑफ़लाइन / कमजोर नेटवर्क',
    offlineBody:
      'आप पहले से उपलब्ध संदर्भ रिकॉर्ड देख सकते हैं और स्थानीय ड्राफ़्ट संपादित कर सकते हैं। आधिकारिक सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    recoveryTitle: 'सहेजा गया ड्राफ़्ट फिर से खोलें',
    recoveryBody:
      'इस डिवाइस पर एक अधूरा ड्राफ़्ट मिला है। वहीं से आगे बढ़ें या नया ड्राफ़्ट शुरू करें।',
    recoveryResume: 'ड्राफ़्ट जारी रखें',
    recoveryDiscard: 'नया शुरू करें',
    corruptRecovered:
      'क्षतिग्रस्त स्थानीय ड्राफ़्ट को सुरक्षित रूप से हटा दिया गया ताकि यह पेज ठीक से खुल सके।',
    loadingTitle: 'स्टॉर्मवॉटर सूची लोड हो रही है',
    loadingMessage: 'क्षेत्राधिकार-पृथक कैचमेंट, परिसंपत्ति और स्रोत रिकॉर्ड तैयार किए जा रहे हैं...',
    errorTitle: 'स्टॉर्मवॉटर सूची लोड नहीं हो सकी',
    tabs: {
      overview: '1. परिचय और यात्राएँ',
      directory: '2. परिसंपत्तियाँ और प्राथमिकता',
      workflow: '3. तैयारी कार्यप्रवाह',
      documents: '4. सूचनाएँ और संस्करण',
      review: '5. अपडेट और एडमिन समीक्षा',
    },
    unavailableText: 'अनुपलब्ध — आधिकारिक स्रोत द्वारा प्रकाशित नहीं',
    noCrossMixWarning:
      'मिश्रित-प्राधिकरण चेतावनी: वर्तमान दृश्य में अलग-अलग प्राधिकरणों के रिकॉर्ड शामिल हैं। प्राथमिकताओं की तुलना या पूछताछ तैयार करने से पहले एक राज्य, ज़िला और नगरपालिका चुनें।',
    translationNote:
      'इंटरफ़ेस लेबल अंग्रेज़ी और हिन्दी में बदलते हैं। आधिकारिक नोटिस, टेंडर संदर्भ और सरकारी URL अपने मूल प्रकाशित रूप में रहते हैं।',
  },
});
