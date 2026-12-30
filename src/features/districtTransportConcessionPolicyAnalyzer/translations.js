/**
 * @file translations.js
 * @description Bilingual UI copy (English & Hindi), explicit status labels, and
 * plain-language labels for the District Public Transport Concession Policy
 * Change & Passenger Transition Analyzer (#5621).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const STATUS_LABELS = Object.freeze({
  verified_current: 'Verified Current (≤30d)',
  aging: 'Aging (31–180d)',
  stale: 'Stale (>180d)',
  conflicting: 'Conflicting',
  unavailable: 'Unavailable',
  superseded: 'Superseded',
  withdrawn: 'Withdrawn',
  incomplete: 'Incomplete',
  awaiting_editorial_review: 'Awaiting Editorial Review',
});

export const EVENT_TYPE_LABELS = Object.freeze({
  published: 'Published',
  effective_from: 'Effective Start',
  effective_until: 'Effective End',
  withdrawn: 'Withdrawn',
  superseded: 'Superseded',
  reviewed: 'Reviewed',
  retrieved: 'Retrieved',
});

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  ordinary_bus: 'Ordinary Bus',
  express_bus: 'Express Bus',
  ac_bus: 'AC Bus',
  metro: 'Metro',
  suburban_rail: 'Suburban Rail',
  inter_district: 'Inter-District',
});

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Public Transport Policy Transparency',
    badge: 'Non-Government Reference Guide',
    title: 'District Public Transport Concession Policy Change & Passenger Transition Analyzer',
    subtitle:
      'Compare versioned operator circulars, effective dates, route exclusions, and renewal implications across districts — with explicit stale, conflicting, and unavailable states, segregated user observations, and human editorial review.',
    skipLink: 'Skip to main analyzer content',
    offlineAlert:
      'You are offline. Viewing locally cached reference snapshots only. External official links cannot be re-verified until reconnected.',
    corruptionAlert:
      'Saved local state could not be parsed and was safely reset to default reference data.',
    sessionModeOn: 'Session-only mode ON (changes stay in memory only)',
    sessionModeOff: 'Session-only mode OFF (saved locally in browser)',
    plainLanguageLabel: 'Plain-language notes',
    printLabel: 'Print view',
    deleteDataLabel: 'Delete Saved Local Data',
    tabs: {
      overview: 'Overview & Data Model',
      timeline: 'Rules & Timeline',
      compare: 'Compare & Bundles',
      ingest: 'Ingestion & Review',
    },
    boundaryHeading: 'Important Scope Boundary',
    boundaryBody:
      'This tool connects published circulars, effective periods, and official guidance for transparency only. It does NOT decide legal rights, certify compliance, infer personal eligibility from personal data, or submit official concession applications.',
    tableCaptionRules: 'Authority-published concession rules traceable to circulars and review dates',
    tableCaptionTimeline: 'Searchable timeline of circular publications, effective dates, and review events',
    tableCaptionDiff: 'Side-by-side circular version comparison citing both old and new documents',
  },
  hi: {
    eyebrow: 'सार्वजनिक परिवहन नीति पारदर्शिता',
    badge: 'गैर-सरकारी संदर्भ मार्गदर्शिका',
    title: 'जिला सार्वजनिक परिवहन रियायत नीति परिवर्तन एवं यात्री संक्रमण विश्लेषक',
    subtitle:
      'विभिन्न जिलों में ऑपरेटर परिपत्रों के संस्करणों, प्रभावी तिथियों, मार्ग अपवादों और नवीनीकरण प्रभावों की तुलना करें — स्पष्ट पुरानी, परस्पर विरोधी और अनुपलब्ध स्थितियों तथा संपादकीय समीक्षा के साथ।',
    skipLink: 'मुख्य विश्लेषक सामग्री पर जाएं',
    offlineAlert:
      'आप ऑफ़लाइन हैं। केवल स्थानीय संदर्भ डेटा दिखाई दे रहा है। पुनः कनेक्ट होने तक आधिकारिक लिंक सत्यापित नहीं किए जा सकते।',
    corruptionAlert:
      'सहेजा गया स्थानीय डेटा पढ़ा नहीं जा सका और सुरक्षित रूप से रीसेट कर दिया गया है।',
    sessionModeOn: 'केवल सत्र मोड चालू (केवल मेमोरी में)',
    sessionModeOff: 'केवल सत्र मोड बंद (ब्राउज़र में स्थानीय रूप से सहेजा गया)',
    plainLanguageLabel: 'सरल भाषा टिप्पणियां',
    printLabel: 'प्रिंट दृश्य',
    deleteDataLabel: 'सहेजा गया स्थानीय डेटा हटाएं',
    tabs: {
      overview: 'अवलोकन और डेटा मॉडल',
      timeline: 'नियम और समयरेखा',
      compare: 'तुलना और बंडल',
      ingest: 'इंजेक्शन और समीक्षा',
    },
    boundaryHeading: 'महत्वपूर्ण कार्यक्षेत्र सीमा',
    boundaryBody:
      'यह टूल केवल सूचनात्मक नीति तुलना के लिए है। यह कानूनी अधिकार तय नहीं करता, अनुपालन प्रमाणित नहीं करता, व्यक्तिगत डेटा से पात्रता तय नहीं करता, और आधिकारिक आवेदन जमा नहीं करता।',
    tableCaptionRules: 'परिपत्रों और समीक्षा तिथियों से जुड़े प्राधिकरण-प्रकाशित रियायत नियम',
    tableCaptionTimeline: 'परिपत्र प्रकाशन, प्रभावी तिथियों और समीक्षा घटनाओं की खोज योग्य समयरेखा',
    tableCaptionDiff: 'पुराने और नए दोनों परिपत्रों के संदर्भ सहित तुलनात्मक विवरण',
  },
});
