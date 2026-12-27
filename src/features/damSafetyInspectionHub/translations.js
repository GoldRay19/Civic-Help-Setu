/**
 * Multilingual UI strings for the Public Dam Safety Inspection Notice &
 * Downstream Preparedness Hub (#6210).
 * Supports English (en) and Hindi (hi).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
];

export const COPY = {
  en: {
    backToLearn: 'Back to Civic Learning Tools',
    kicker: 'Public Dam Safety & Downstream Preparedness',
    title: 'Public Dam Safety Inspection Notice & Downstream Preparedness Hub',
    lead: 'Check publicly approved dam safety inspection notices, keep routine maintenance separate from emergency warnings, find official flood bulletins, and print a preparedness card.',
    languageLabel: 'Language',
    referenceDateLabel: 'Reference date (for staleness check)',
    lowBandwidthOn: 'Switch to standard view',
    lowBandwidthOff: 'Low-bandwidth text mode',
    reloadBtn: 'Reload notices',
    simulateErrorBtn: 'Test offline fallback',

    sampleBannerTitle: 'Illustrative demonstration dataset',
    sampleBannerBody:
      'Dam names, notice numbers, dates, and schedules in this workspace are illustrative sample records for demonstrating verification, conflict, staleness, and safety workflows. Official portal links point to real HTTPS government domains. Never rely on sample records for live flood or evacuation decisions.',
    safetyBannerTitle: 'Public-release & operational safety policy',
    safetyBannerBody:
      'Only notices marked approved for public release are displayed. Operational vulnerabilities, control-system details, restricted structural defect coordinates, and personal identifiers are excluded or redacted.',

    statEmergency: 'Emergency warnings',
    statRoutine: 'Routine maintenance',
    statStale: 'Stale advisories',
    statWithdrawn: 'Withdrawn notices',
    statConflicts: 'Active conflicts',
    statMultiState: 'Multi-state basins',
    statDuplicateNames: 'Duplicate dam names',
    statUnavailable: 'Unavailable sources',

    filtersHeading: 'Filter dams and notices',
    searchLabel: 'Search dam name, ID, notice, basin, or district',
    searchPlaceholder: 'e.g. Surya, DAM-KA-KRI-204, Krishna, Satara',
    authorityLabel: 'Responsible authority',
    basinLabel: 'River basin',
    stateLabel: 'State / jurisdiction',
    districtLabel: 'District',
    categoryLabel: 'Notice type',
    statusLabel: 'Status',
    allOption: 'All',
    categoryRoutine: 'Routine maintenance & inspection',
    categoryEmergency: 'Emergency warning',
    statusActive: 'Active / current',
    statusScheduled: 'Scheduled',
    statusCorrected: 'Corrected',
    statusSuperseded: 'Superseded',
    statusWithdrawn: 'Withdrawn',
    staleOnlyLabel: 'Show stale advisories only',
    includeHistoryLabel: 'Include superseded & withdrawn notices',
    resetFilters: 'Reset filters',
    resultsCount: '{count} notice(s) match your filters',

    loadingTitle: 'Loading dam safety notices…',
    loadingBody:
      'Retrieving publicly approved inspection notices and bulletin verification dates. If you need urgent flood information, call 112 or check official NDMA SACHET alerts.',
    errorTitle: 'Could not retrieve dam safety notices',
    errorRecovery:
      'Try reloading the feed below. When the feed is unavailable, consult official Central Water Commission (CWC) flood bulletins, NDMA SACHET alerts, your District Disaster Management Authority (DDMA), or call 112 for emergencies.',
    retryBtn: 'Retry loading notices',
    emptyTitle: 'No dam safety notices match these filters',
    emptyBody:
      'Try clearing your search text, widening the state/basin filter, or enabling superseded & withdrawn notices. An empty list does NOT mean downstream areas are free of advisories — verify directly with your district authority.',

    emergencySectionTitle: 'Emergency warnings (separate from routine maintenance)',
    emergencySectionLead:
      'Emergency warnings require immediate confirmation from official district disaster authorities, NDMA SACHET, or emergency helpline 112.',
    noEmergencyMatch: 'No emergency warnings match the current filters.',

    routineSectionTitle: 'Routine maintenance & scheduled inspection notices',
    routineSectionLead:
      'Planned inspections and routine pre-/post-monsoon advisories. Do not confuse scheduled maintenance with an emergency release or evacuation order.',
    noRoutineMatch: 'No routine maintenance notices match the current filters.',

    historySectionTitle: 'Corrected, superseded & withdrawn notice archive',
    historySectionLead:
      'Kept for transparency and auditability. Do not act on superseded or withdrawn notices.',

    detailHeading: 'Selected notice details',
    sourceRecordTag: 'Official source record (approved for public release)',
    editorialTag: 'Editorial explanation (not an official order)',

    duplicateWarningTitle: 'Duplicate dam name detected across jurisdictions',
    duplicateWarningBody:
      'More than one dam shares this name. Always confirm the unique Dam ID ({damId}), district, state, and responsible authority before acting on a notice.',
    multiStateTitle: 'Multi-state river basin coordination note',
    multiStateBody:
      'This dam sits in the {basin}, which spans multiple states ({states}). Downstream effects can cross district and state boundaries — check bulletins from all relevant state water departments and CWC.',
    conflictTitle: 'Conflicting active notices flagged for this Dam ID',
    conflictBody:
      'Two or more active notices exist for {damId} with differing categories, status, or advisories. Do not assume one overrides the other without checking the latest official authority bulletin.',
    staleTitle: 'Stale verification warning',
    staleBody:
      'This notice has not been re-verified within the review window ({ageLabel}). Treat it as potentially outdated and verify directly with the issuing authority or official bulletin.',
    futureDateTitle: 'Future or unconfirmed date flag',
    futureDateBody:
      'The verification or publication date is ahead of the selected reference date. Confirm the effective timestamp with the issuing authority.',
    missingDateTitle: 'Missing verification timestamp',
    missingDateBody:
      'No valid last-verified date is recorded for this notice. Verify directly with the issuing authority before relying on it.',
    withdrawnTitle: 'Notice withdrawn by issuing authority',
    withdrawnBody:
      'This notice was formally withdrawn and MUST NOT be acted upon. Review the withdrawal reason and check for newer official notices below.',
    supersededTitle: 'Superseded notice — do not use as current guidance',
    supersededBody:
      'A newer official notice replaces this record. Follow the linked superseding notice instead.',
    unavailableSourceTitle: 'Official source / bulletin currently unavailable',
    unavailableSourceBody:
      'The issuing authority source link or flood bulletin is marked unavailable. Check the parent department portal, CWC flood forecasting, or your District Disaster Control Room (1077).',

    metaDamId: 'Unique Dam ID',
    metaAuthority: 'Responsible authority',
    metaBasin: 'River basin',
    metaDistrictState: 'District & state',
    metaJurisdiction: 'Jurisdiction',
    metaApproval: 'Approval status',
    metaCategory: 'Notice category',
    metaStatus: 'Notice status',
    metaEffective: 'Effective date',
    metaPublished: 'Publication date',
    metaInspection: 'Inspection / notice date',
    metaVerified: 'Last verified date',
    metaNextReview: 'Next scheduled review',
    metaSourceStatus: 'Source availability',
    metaSourceUrl: 'Official notice source',
    metaBulletin: 'Official reservoir / flood bulletin',
    metaViewSuperseding: 'View superseding notice',
    metaViewPrevious: 'View superseded notice',

    revisionHeading: 'Revision & source-change history',
    revisionSourceChanged: 'Source URL changed',

    printCardHeading: 'Printable emergency information card',
    printCardLead:
      'Print or copy a plain-language summary with official contacts, Dam ID, verification date, and staleness status.',
    printBtn: 'Print emergency card',
    previewToggleShow: 'Show plain-text preview',
    previewToggleHide: 'Hide plain-text preview',
    copyBtn: 'Copy card text',
    copiedStatus: 'Emergency card text copied to clipboard.',
    copyFailedStatus: 'Clipboard unavailable. Use the plain-text preview to copy manually.',

    contactsHeading: 'Official emergency contacts & non-emergency grievance channels',
    emergencyContactsSub: 'Emergency & official alert channels',
    grievanceContactsSub: 'District & non-emergency enquiry / grievance channels',
    grievanceNote:
      'For non-emergency enquiries about inspection schedules, maintenance notices, or public records, use official grievance portals or your district office. Never use public grievance forms during a life-threatening emergency — call 112.',

    preparednessHeading: 'Where to find official evacuation & emergency instructions',
    preparednessBadge: 'Editorial explanation',

    glossaryHeading: 'Plain-language dam safety glossary',
    glossaryBadge: 'Editorial explanation',
    glossarySearchLabel: 'Filter glossary terms',
    glossarySearchPlaceholder: 'e.g. spillway, FRL, stale',

    flagHeading: 'Flag an issue for local editorial review',
    flagNoteLabel: 'Short review note (stored only on this device)',
    flagReasonLabel: 'Issue type',
    flagSubmitBtn: 'Save local review flag',
    flagSavedMsg: 'Review flag saved locally on this device.',
    flagRedactedMsg: 'Personal or sensitive operational details were automatically redacted before saving.',
    flagEmptyMsg: 'No local review flags saved yet.',
    flagReasonOptions: {
      stale_advisory: 'Stale or outdated advisory',
      broken_source_link: 'Broken or unavailable source link',
      conflicting_notice: 'Conflicting active notice',
      duplicate_name_confusion: 'Duplicate dam name confusion',
      withdrawn_still_circulating: 'Withdrawn notice still circulating',
      possible_restricted_detail: 'Possible restricted or sensitive detail',
    },
    freshnessLabels: {
      fresh: 'Within review window',
      stale: 'Stale — re-verify',
      missing_date: 'Missing verification date',
      future_date: 'Future date — verify',
      expired: 'Past validity window',
      withdrawn: 'Withdrawn',
    },
    statusLabels: {
      active: 'Active',
      scheduled: 'Scheduled',
      corrected: 'Corrected',
      superseded: 'Superseded',
      withdrawn: 'Withdrawn',
    },
    approvalLabels: {
      approved_for_public_release: 'Approved for public release',
      pending_review: 'Pending review',
      internal_only: 'Internal only',
      restricted: 'Restricted',
    },
  },
  hi: {
    backToLearn: 'नागरिक शिक्षण टूल्स पर वापस जाएं',
    kicker: 'सार्वजनिक बांध सुरक्षा एवं निचले क्षेत्र की तैयारी',
    title: 'सार्वजनिक बांध सुरक्षा निरीक्षण सूचना एवं निचला क्षेत्र तैयारी हब',
    lead: 'सार्वजनिक रूप से स्वीकृत बांध सुरक्षा निरीक्षण सूचनाएं देखें, नियमित रखरखाव और आपातकालीन चेतावनियों को अलग पहचानें, आधिकारिक बाढ़ बुलेटिन खोजें और तैयारी कार्ड प्रिंट करें।',
    languageLabel: 'भाषा',
    referenceDateLabel: 'संदर्भ तिथि (पुरानी सूचना जांच हेतु)',
    lowBandwidthOn: 'सामान्य दृश्य पर जाएं',
    lowBandwidthOff: 'लो-बैंडविड्थ टेक्स्ट मोड',
    reloadBtn: 'सूचनाएं पुनः लोड करें',
    simulateErrorBtn: 'ऑफ़लाइन फ़ॉलबैक जांचें',

    sampleBannerTitle: 'उदाहरण डेटासेट (प्रदर्शन हेतु)',
    sampleBannerBody:
      'इस कार्यक्षेत्र में बांधों के नाम, सूचना संख्या, तिथियां और समय-सारणी केवल सत्यापन, टकराव, पुरानी सूचना और सुरक्षा कार्यप्रणाली दिखाने हेतु उदाहरण हैं। आधिकारिक पोर्टल लिंक वास्तविक HTTPS सरकारी डोमेन पर जाते हैं। वास्तविक बाढ़ या निकासी निर्णय के लिए उदाहरण डेटा पर निर्भर न रहें।',
    safetyBannerTitle: 'सार्वजनिक जारी एवं सुरक्षा नीति',
    safetyBannerBody:
      'केवल सार्वजनिक रूप से जारी करने हेतु स्वीकृत सूचनाएं दिखाई जाती हैं। संचालन संबंधी कमजोरियां, नियंत्रण-प्रणाली विवरण, प्रतिबंधित ढांचागत दोष और व्यक्तिगत जानकारी हटा दी जाती है या छुपा दी जाती है।',

    statEmergency: 'आपातकालीन चेतावनियां',
    statRoutine: 'नियमित रखरखाव',
    statStale: 'पुरानी सूचनाएं',
    statWithdrawn: 'वापस ली गई सूचनाएं',
    statConflicts: 'सक्रिय टकराव',
    statMultiState: 'बहु-राज्य बेसिन',
    statDuplicateNames: 'समान नाम वाले बांध',
    statUnavailable: 'अनुपलब्ध स्रोत',

    filtersHeading: 'बांध और सूचनाएं फ़िल्टर करें',
    searchLabel: 'बांध नाम, आईडी, सूचना, बेसिन या जिला खोजें',
    searchPlaceholder: 'उदा. सूर्य, DAM-KA-KRI-204, कृष्णा, सातारा',
    authorityLabel: 'ज़िम्मेदार प्राधिकरण',
    basinLabel: 'नदी बेसिन',
    stateLabel: 'राज्य / अधिकार क्षेत्र',
    districtLabel: 'जिला',
    categoryLabel: 'सूचना प्रकार',
    statusLabel: 'स्थिति',
    allOption: 'सभी',
    categoryRoutine: 'नियमित रखरखाव एवं निरीक्षण',
    categoryEmergency: 'आपातकालीन चेतावनी',
    statusActive: 'सक्रिय / वर्तमान',
    statusScheduled: 'निर्धारित',
    statusCorrected: 'संशोधित',
    statusSuperseded: 'अधिक्रमित (पुरानी)',
    statusWithdrawn: 'वापस ली गई',
    staleOnlyLabel: 'केवल पुरानी सूचनाएं दिखाएं',
    includeHistoryLabel: 'अधिक्रमित एवं वापस ली गई सूचनाएं शामिल करें',
    resetFilters: 'फ़िल्टर रीसेट करें',
    resultsCount: 'आपके फ़िल्टर से {count} सूचना(एं) मिलीं',

    loadingTitle: 'बांध सुरक्षा सूचनाएं लोड हो रही हैं…',
    loadingBody:
      'सार्वजनिक रूप से स्वीकृत निरीक्षण सूचनाएं और बुलेटिन सत्यापन तिथियां प्राप्त की जा रही हैं। आपातकालीन बाढ़ जानकारी के लिए 112 पर कॉल करें या NDMA SACHET अलर्ट देखें।',
    errorTitle: 'बांध सुरक्षा सूचनाएं प्राप्त नहीं हो सकीं',
    errorRecovery:
      'नीचे दिए गए बटन से पुनः प्रयास करें। फ़ीड अनुपलब्ध होने पर केंद्रीय जल आयोग (CWC) के बुलेटिन, NDMA SACHET अलर्ट, अपने जिला आपदा प्रबंधन प्राधिकरण (DDMA) से संपर्क करें या आपात स्थिति में 112 डायल करें।',
    retryBtn: 'पुनः प्रयास करें',
    emptyTitle: 'इन फ़िल्टर से कोई सूचना मेल नहीं खाती',
    emptyBody:
      'खोज शब्द साफ़ करें, राज्य/बेसिन फ़िल्टर चौड़ा करें, या अधिक्रमित और वापस ली गई सूचनाएं शामिल करें। खाली सूची का अर्थ यह नहीं है कि कोई आधिकारिक चेतावनी जारी नहीं है।',

    emergencySectionTitle: 'आपातकालीन चेतावनियां (नियमित रखरखाव से अलग)',
    emergencySectionLead:
      'आपातकालीन चेतावनियों की पुष्टि तुरंत जिला आपदा प्राधिकरण, NDMA SACHET या हेल्पलाइन 112 से करें।',
    noEmergencyMatch: 'वर्तमान फ़िल्टर में कोई आपातकालीन चेतावनी नहीं है।',

    routineSectionTitle: 'नियमित रखरखाव एवं निर्धारित निरीक्षण सूचनाएं',
    routineSectionLead:
      'नियोजित निरीक्षण और मानसून-पूर्व/पश्चात रखरखाव सूचनाएं। इन्हें आपातकालीन जल निकासी आदेश न समझें।',
    noRoutineMatch: 'वर्तमान फ़िल्टर में कोई नियमित रखरखाव सूचना नहीं है।',

    historySectionTitle: 'संशोधित, अधिक्रमित एवं वापस ली गई सूचनाओं का इतिहास',
    historySectionLead:
      'पारदर्शिता के लिए सुरक्षित। अधिक्रमित या वापस ली गई सूचनाओं पर कार्रवाई न करें।',

    detailHeading: 'चयनित सूचना का विवरण',
    sourceRecordTag: 'आधिकारिक स्रोत रिकॉर्ड (सार्वजनिक जारी हेतु स्वीकृत)',
    editorialTag: 'संपादकीय स्पष्टीकरण (आधिकारिक आदेश नहीं)',

    duplicateWarningTitle: 'विभिन्न अधिकार क्षेत्रों में समान बांध नाम मिला',
    duplicateWarningBody:
      'एक से अधिक बांधों का नाम समान है। किसी भी कार्रवाई से पहले हमेशा अद्वितीय बांध आईडी ({damId}), जिला, राज्य और ज़िम्मेदार प्राधिकरण की पुष्टि करें।',
    multiStateTitle: 'बहु-राज्य नदी बेसिन समन्वय टिप्पणी',
    multiStateBody:
      'यह बांध {basin} में स्थित है, जो कई राज्यों ({states}) में फैला है। निचले क्षेत्रों का प्रभाव राज्य सीमाओं के पार जा सकता है — संबंधित सभी राज्यों और CWC बुलेटिन देखें।',
    conflictTitle: 'इस बांध आईडी के लिए परस्पर विरोधी सक्रिय सूचनाएं चिह्नित',
    conflictBody:
      '{damId} के लिए दो या अधिक सक्रिय सूचनाओं में अलग स्थिति या सलाह है। नवीनतम आधिकारिक बुलेटिन देखे बिना किसी को अंतिम न मानें।',
    staleTitle: 'पुरानी सत्यापन तिथि चेतावनी',
    staleBody:
      'इस सूचना का पुनः सत्यापन समीक्षा अवधि में नहीं हुआ है ({ageLabel})। इसे संभवतः पुरानी मानें और जारीकर्ता प्राधिकरण से पुष्टि करें।',
    futureDateTitle: 'भविष्य की या अपुष्ट तिथि चिह्न',
    futureDateBody:
      'सत्यापन या प्रकाशन तिथि चयनित संदर्भ तिथि से आगे है। कृपया जारीकर्ता प्राधिकरण से प्रभावी समय की पुष्टि करें।',
    missingDateTitle: 'सत्यापन तिथि उपलब्ध नहीं',
    missingDateBody:
      'इस सूचना के लिए कोई मान्य अंतिम-सत्यापित तिथि दर्ज नहीं है। उपयोग से पहले सीधे जारीकर्ता प्राधिकरण से जांच करें।',
    withdrawnTitle: 'जारीकर्ता प्राधिकरण द्वारा सूचना वापस ली गई',
    withdrawnBody:
      'यह सूचना औपचारिक रूप से वापस ले ली गई है और इस पर कोई कार्रवाई नहीं की जानी चाहिए।',
    supersededTitle: 'अधिक्रमित सूचना — वर्तमान मार्गदर्शन के रूप में उपयोग न करें',
    supersededBody:
      'एक नई आधिकारिक सूचना ने इसे प्रतिस्थापित किया है। कृपया नई सूचना देखें।',
    unavailableSourceTitle: 'आधिकारिक स्रोत / बुलेटिन वर्तमान में अनुपलब्ध',
    unavailableSourceBody:
      'इस सूचना का स्रोत लिंक या बाढ़ बुलेटिन अनुपलब्ध चिह्नित है। मूल विभाग पोर्टल, CWC बाढ़ पूर्वानुमान या जिला आपदा नियंत्रण कक्ष (1077) देखें।',

    metaDamId: 'अद्वितीय बांध आईडी',
    metaAuthority: 'ज़िम्मेदार प्राधिकरण',
    metaBasin: 'नदी बेसिन',
    metaDistrictState: 'जिला एवं राज्य',
    metaJurisdiction: 'अधिकार क्षेत्र',
    metaApproval: 'स्वीकृति स्थिति',
    metaCategory: 'सूचना श्रेणी',
    metaStatus: 'सूचना स्थिति',
    metaEffective: 'प्रभावी तिथि',
    metaPublished: 'प्रकाशन तिथि',
    metaInspection: 'निरीक्षण / सूचना तिथि',
    metaVerified: 'अंतिम सत्यापन तिथि',
    metaNextReview: 'अगली निर्धारित समीक्षा',
    metaSourceStatus: 'स्रोत उपलब्धता',
    metaSourceUrl: 'आधिकारिक सूचना स्रोत',
    metaBulletin: 'आधिकारिक जलाशय / बाढ़ बुलेटिन',
    metaViewSuperseding: 'नई (अधिक्रमित करने वाली) सूचना देखें',
    metaViewPrevious: 'पिछली सूचना देखें',

    revisionHeading: 'संशोधन एवं स्रोत-परिवर्तन इतिहास',
    revisionSourceChanged: 'स्रोत URL बदला गया',

    printCardHeading: 'प्रिंट करने योग्य आपातकालीन जानकारी कार्ड',
    printCardLead:
      'आधिकारिक संपर्कों, बांध आईडी, सत्यापन तिथि और अद्यतन स्थिति के साथ सरल सारांश प्रिंट या कॉपी करें।',
    printBtn: 'आपातकालीन कार्ड प्रिंट करें',
    previewToggleShow: 'सादा-टेक्स्ट पूर्वावलोकन दिखाएं',
    previewToggleHide: 'सादा-टेक्स्ट पूर्वावलोकन छुपाएं',
    copyBtn: 'कार्ड टेक्स्ट कॉपी करें',
    copiedStatus: 'आपातकालीन कार्ड टेक्स्ट क्लिपबोर्ड पर कॉपी हो गया।',
    copyFailedStatus: 'क्लिपबोर्ड उपलब्ध नहीं। कृपया पूर्वावलोकन से मैन्युअल रूप से कॉपी करें।',

    contactsHeading: 'आधिकारिक आपातकालीन संपर्क एवं गैर-आपातकालीन शिकायत माध्यम',
    emergencyContactsSub: 'आपातकालीन एवं आधिकारिक चेतावनी माध्यम',
    grievanceContactsSub: 'जिला एवं गैर-आपातकालीन पूछताछ / शिकायत माध्यम',
    grievanceNote:
      'निरीक्षण समय-सारणी, रखरखाव सूचना या सार्वजनिक रिकॉर्ड से संबंधित गैर-आपातकालीन पूछताछ के लिए आधिकारिक शिकायत पोर्टल या जिला कार्यालय का उपयोग करें। जीवन-घातक आपात स्थिति में शिकायत फॉर्म के बजाय तुरंत 112 पर कॉल करें।',

    preparednessHeading: 'आधिकारिक निकासी एवं आपातकालीन निर्देश कहां खोजें',
    preparednessBadge: 'संपादकीय स्पष्टीकरण',

    glossaryHeading: 'सरल भाषा में बांध सुरक्षा शब्दावली',
    glossaryBadge: 'संपादकीय स्पष्टीकरण',
    glossarySearchLabel: 'शब्दावली खोजें',
    glossarySearchPlaceholder: 'उदा. स्पिलवे, FRL, पुरानी सूचना',

    flagHeading: 'स्थानीय संपादकीय समीक्षा हेतु समस्या चिह्नित करें',
    flagNoteLabel: 'संक्षिप्त टिप्पणी (केवल इस डिवाइस पर सहेजी जाती है)',
    flagReasonLabel: 'समस्या का प्रकार',
    flagSubmitBtn: 'स्थानीय समीक्षा फ़्लैग सहेजें',
    flagSavedMsg: 'समीक्षा फ़्लैग केवल इस डिवाइस पर सहेजा गया।',
    flagRedactedMsg: 'व्यक्तिगत या संवेदनशील संचालन विवरण स्वतः हटा दिए गए।',
    flagEmptyMsg: 'अभी कोई स्थानीय समीक्षा फ़्लैग सहेजा नहीं गया है।',
    flagReasonOptions: {
      stale_advisory: 'पुरानी या असत्यापित सूचना',
      broken_source_link: 'टूटा या अनुपलब्ध स्रोत लिंक',
      conflicting_notice: 'परस्पर विरोधी सक्रिय सूचना',
      duplicate_name_confusion: 'समान बांध नाम का भ्रम',
      withdrawn_still_circulating: 'वापस ली गई सूचना अभी भी प्रचलित',
      possible_restricted_detail: 'संभावित प्रतिबंधित या संवेदनशील विवरण',
    },
    freshnessLabels: {
      fresh: 'समीक्षा अवधि के भीतर',
      stale: 'पुरानी — पुनः जांचें',
      missing_date: 'सत्यापन तिथि अनुपलब्ध',
      future_date: 'भविष्य की तिथि — जांचें',
      expired: 'वैधता समाप्त',
      withdrawn: 'वापस ली गई',
    },
    statusLabels: {
      active: 'सक्रिय',
      scheduled: 'निर्धारित',
      corrected: 'संशोधित',
      superseded: 'अधिक्रमित',
      withdrawn: 'वापस ली गई',
    },
    approvalLabels: {
      approved_for_public_release: 'सार्वजनिक जारी हेतु स्वीकृत',
      pending_review: 'समीक्षाधीन',
      internal_only: 'केवल आंतरिक',
      restricted: 'प्रतिबंधित',
    },
  },
};

export function getCopy(language = 'en') {
  return COPY[language] || COPY.en;
}
