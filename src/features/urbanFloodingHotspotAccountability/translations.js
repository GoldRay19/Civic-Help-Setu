/**
 * @file translations.js
 * @description Plain-language UI labels in English (en) and Hindi (hi) for
 * Issue #6875. Official statutory/portal text remains in published English
 * rather than being silently machine-translated.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    eyebrow: 'Civic Navigation Aid · Issue #6875',
    badge: 'Not a government portal',
    title: 'Urban Flooding Hotspot Reporting & Drainage Accountability',
    subtitle:
      'Find the right public authority across central, state, district, and local bodies; check source freshness; prepare safe, privacy-minimized drainage records; and follow official escalation routes.',
    disclaimerTitle: 'Independent Information & Navigation Aid',
    disclaimerBody:
      'Civic Help Setu does not submit complaints, confirm drain ownership, dispatch emergency responders, issue legal determinations, or guarantee redress. Always verify fees, deadlines, and contact channels directly on the linked official portal.',
    languageNotice: '',
    offlineBanner:
      'You are offline. Cached guidance and your local browser drafts remain usable, but external official links require an internet connection to open.',
    storageLabel: 'Local-only storage',
    storageExplain:
      'Checklist progress and private drafts stay strictly in this browser (localStorage, or temporary memory if blocked). Nothing is uploaded or shown in the public dashboard.',
    storageMemoryBadge: 'Temporary memory mode',
    storageLocalBadge: 'Browser-local mode',
    compactPrintOn: 'Compact print view: On',
    compactPrintOff: 'Compact print view: Off',
    clearAllBtn: 'Clear all local data',
    retryBtn: 'Retry loading catalog',
    tabs: {
      routing: 'Guided Routing',
      dashboard: 'Accountability Dashboard',
      draft: 'Private Draft & Export',
      sources: 'Sources & Report Error',
    },
    freshnessLabels: {
      verified: 'Verified',
      aging: 'Aging',
      stale: 'Stale',
      expired: 'Expired',
      conflicting: 'Conflicting',
      missing: 'Missing',
      unavailable: 'Unavailable',
    },
    recoveredNotice:
      'Previously saved browser data was unreadable or outdated and was safely reset to empty.',
  },
  hi: {
    skipLink: 'मुख्य वर्कफ़्लो पर जाएँ',
    eyebrow: 'नागरिक मार्गदर्शन · Issue #6875',
    badge: 'सरकारी पोर्टल नहीं है',
    title: 'शहरी जलभराव हॉटस्पॉट रिपोर्टिंग और नाली जवाबदेही',
    subtitle:
      'केंद्र, राज्य, ज़िला और स्थानीय निकाय स्तर पर सही सार्वजनिक विभाग पहचानें, स्रोत की ताज़गी देखें, सुरक्षित व निजी जानकारी रहित दस्तावेज़ तैयार करें और आधिकारिक अपील मार्ग समझें।',
    disclaimerTitle: 'स्वतंत्र सूचना एवं मार्गदर्शन उपकरण',
    disclaimerBody:
      'Civic Help Setu शिकायत दर्ज नहीं करता, आपातकालीन दल नहीं भेजता, कानूनी निर्णय नहीं देता और न ही समाधान की गारंटी देता है। शुल्क, समय-सीमा और संपर्क विवरण सीधे आधिकारिक पोर्टल पर जांचें।',
    languageNotice:
      'अंग्रेज़ी में प्रकाशित आधिकारिक नियम व पोर्टल विवरण बिना मशीनी अनुवाद के मूल रूप में दिखाए जाते हैं।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। सहेजा गया मार्गदर्शन और निजी ड्राफ्ट उपयोग किए जा सकते हैं, परंतु बाहरी सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    storageLabel: 'केवल स्थानीय संग्रहण',
    storageExplain:
      'चेकलिस्ट और निजी ड्राफ्ट केवल इसी ब्राउज़र में सहेजे जाते हैं। कोई डेटा सर्वर पर नहीं भेजा जाता और न ही सार्वजनिक डैशबोर्ड में दिखता है।',
    storageMemoryBadge: 'अस्थायी मेमोरी मोड',
    storageLocalBadge: 'ब्राउज़र-लोकल मोड',
    compactPrintOn: 'कॉम्पैक्ट प्रिंट दृश्य: चालू',
    compactPrintOff: 'कॉम्पैक्ट प्रिंट दृश्य: बंद',
    clearAllBtn: 'सारा स्थानीय डेटा हटाएँ',
    retryBtn: 'पुनः लोड करें',
    tabs: {
      routing: 'सही विभाग व तैयारी',
      dashboard: 'जवाबदेही डैशबोर्ड',
      draft: 'निजी ड्राफ्ट व एक्सपोर्ट',
      sources: 'स्रोत व त्रुटि सूचना',
    },
    freshnessLabels: {
      verified: 'सत्यापित',
      aging: 'पुराना हो रहा',
      stale: 'बासी / जांच आवश्यक',
      expired: 'समय-सीमा समाप्त',
      conflicting: 'परस्पर विरोधी',
      missing: 'अनुपलब्ध / गुम',
      unavailable: 'लाइव उपलब्ध नहीं',
    },
    recoveredNotice:
      'पहले सहेजा गया ब्राउज़र डेटा पढ़ा नहीं जा सका और सुरक्षित रूप से रीसेट कर दिया गया है।',
  },
});
