/**
 * @file guideData.js
 * @description Plain-language multilingual content, urgency classification,
 * authority routing logic, safe evidence checklist, and follow-up template
 * builders for the Government School Building Damage Reporting and Repair
 * Follow-up Guide (Issue #8352).
 */

import { OFFICIAL_SOURCES, STATE_PORTALS, isSafeOfficialUrl } from './sources.js';

export const LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Service Guide · Government Schools',
    badgeText: 'Independent · No Personal Data Required',
    title: 'Government School Building Damage Reporting & Repair Follow-up Guide',
    subtitle:
      'Step-by-step help for parents, students, and community members to report visible school building damage, distinguish urgent hazards from routine repairs, protect children’s privacy, and follow up until a reply is received.',
    languageLabel: 'Language',
    disclaimerTitle: 'Independent guidance page — not an official government portal',
    disclaimerBody:
      'Civic Help Setu does not file complaints on your behalf or store your personal details. Use the official school, local education office, or verified government portal links below to submit your report.',
    urgentBannerTitle: 'Immediate safety danger? Do not wait for an online form',
    urgentBannerBody:
      'If a roof section is sagging/falling, a wall is cracking rapidly, a live wire is exposed, or an entrance is dangerously blocked, alert the Head Teacher or nearest adult right away to keep students clear of the area. For immediate life-safety emergencies call 112 (emergency) or 108 (ambulance). For urgent child-safety concerns, call 1098 (Childline).',
    stepsHeading: '5-Step Reporting Pathway',
    stepsIntro: 'Follow these five steps in order so your report reaches the right office with safe, clear facts.',
    urgencyHeading: 'Urgent Safety Hazard vs. Routine Maintenance',
    urgencyIntro: 'Choose the right track before you write. Urgent hazards need immediate area isolation and in-person/phone notice first.',
    urgentCardTitle: 'Urgent Safety Concern',
    urgentCardAction: 'Act today: warn school head, keep students away, call emergency services if danger is active, then file a written record.',
    routineCardTitle: 'Routine Maintenance Request',
    routineCardAction: 'Use the standard track: log the concern with SMC / school office, request an acknowledgement, and follow up if ignored.',
    concernsHeading: 'Step 2 · Pick the Building Concern',
    concernsIntro: 'Select the visible problem that best matches what you saw to see its usual urgency level and specific checklist items.',
    defaultUrgencyLabel: 'Typical level',
    urgentBadge: 'Urgent Safety',
    routineBadge: 'Routine Maintenance',
    eitherBadge: 'Check Severity',
    overridePrompt: 'Does this pose an immediate risk to students today?',
    overrideUrgent: 'Yes — treat as Urgent Safety',
    overrideRoutine: 'No — treat as Routine Maintenance',
    authorityHeading: 'Step 3 · Find the Likely Reporting Channel',
    authorityIntro: 'Use location and school management details to see who usually handles repairs first and where to escalate next.',
    stateLabel: 'State / Union Territory',
    areaLabel: 'School Area Type',
    schoolTypeLabel: 'School Management Type',
    firstContactLabel: '1. Likely First Contact',
    secondContactLabel: '2. Local Education Authority',
    escalationLabel: '3. Next Escalation / Online Portal',
    udiseTip: 'Unsure which authority manages the school? Check the public school listing on Know Your School (UDISE+) using only the school name or village/ward.',
    checklistHeading: 'Step 4 · Safe Evidence & Document Checklist',
    checklistIntro:
      'No personal identity document is required to start reporting visible building damage. Check off only safe, practical details.',
    privacyNoPiiBadge: 'No personal info required',
    checklistProgressPrefix: 'Ready:',
    resetChecklist: 'Reset Checklist',
    photoRulesTitle: 'Safe Photo Guidance (Protect Children’s Privacy)',
    photoRulesDoTitle: 'Do',
    photoRulesDontTitle: 'Do NOT',
    followUpHeading: 'Step 5 · Ask for Acknowledgement & Follow Up',
    followUpIntro:
      'Always request a dated receipt or reference number when reporting. If no reply arrives, use the calm, factual follow-up builder below.',
    ackTipsTitle: 'How to Request an Acknowledgement',
    timelineTitle: 'What to Do When No Response Is Received',
    builderTitle: 'Build a Short Copy-Ready Note (Optional, Stays on This Device Only)',
    builderHint:
      'Leave personal details blank. Only add general building location, date seen, and a reference number if you already have one.',
    roomLabel: 'Building / Block / Room Label (general only)',
    roomPlaceholder: 'Example: Ground floor corridor near East gate',
    observedLabel: 'Date Observed',
    refLabel: 'Existing Receipt / Reference No. (optional)',
    refPlaceholder: 'Example: DDE-2026-0412 (if already issued)',
    stageLabel: 'Message Stage',
    piiWarning:
      'Privacy check: This note appears to contain a phone number, email, or long ID number. Remove personal details before copying or sharing.',
    copyButton: 'Copy Note',
    printButton: 'Print Guide',
    copiedText: 'Copied the plain-language note to your clipboard.',
    copyFailedText: 'Could not copy automatically. Select the text in the box and copy it manually.',
    previewLabel: 'Copy-ready message preview',
    sourcesHeading: 'Official Authority Links & Guidance Sources',
    sourcesIntro:
      'Every external link below is HTTPS on an official Indian government (.gov.in or .nic.in) domain and reviewed inside one maintainable source file.',
    lastCheckedLabel: 'Last checked',
    jurisdictionLabel: 'Jurisdiction',
    authorityLabel: 'Authority',
    openOfficialLabel: 'Open official portal',
    maintenanceHeading: 'Maintainer Note',
    skipToSteps: 'Skip to reporting steps',
  },
  hi: {
    eyebrow: 'नागरिक सेवा मार्गदर्शिका · सरकारी स्कूल',
    badgeText: 'स्वतंत्र · व्यक्तिगत जानकारी आवश्यक नहीं',
    title: 'सरकारी स्कूल भवन क्षति रिपोर्टिंग और मरम्मत फॉलो-अप मार्गदर्शिका',
    subtitle:
      'माता-पिता, छात्रों और समुदाय के सदस्यों के लिए सरल चरण-दर-चरण मदद: भवन की खराबी की रिपोर्ट करें, तत्काल खतरे और सामान्य मरम्मत में अंतर समझें, बच्चों की गोपनीयता सुरक्षित रखें, और जवाब न मिलने पर फॉलो-अप करें।',
    languageLabel: 'भाषा',
    disclaimerTitle: 'स्वतंत्र मार्गदर्शन पृष्ठ — आधिकारिक सरकारी पोर्टल नहीं',
    disclaimerBody:
      'Civic Help Setu आपकी ओर से शिकायत दर्ज नहीं करता और न ही आपका व्यक्तिगत डेटा संग्रहित करता है। रिपोर्ट दर्ज करने के लिए नीचे दिए गए आधिकारिक स्कूल, स्थानीय शिक्षा कार्यालय या सत्यापित सरकारी पोर्टल लिंक का उपयोग करें।',
    urgentBannerTitle: 'तत्काल सुरक्षा खतरा? ऑनलाइन फॉर्म का इंतज़ार न करें',
    urgentBannerBody:
      'यदि छत झुक/गिर रही हो, दीवार में तेज़ी से दरार बढ़ रही हो, खुले बिजली के तार हों, या मुख्य प्रवेश द्वार खतरनाक रूप से बंद हो, तो तुरंत प्रधानाध्यापक या पास के वयस्क को सूचित करें और बच्चों को उस जगह से दूर रखें। आपातकाल में 112 या 108 (एम्बुलेंस) और बाल सुरक्षा के लिए 1098 (चाइल्डलाइन) पर कॉल करें।',
    stepsHeading: '5-चरणीय रिपोर्टिंग मार्ग',
    stepsIntro: 'इन पाँच चरणों का क्रम से पालन करें ताकि आपकी रिपोर्ट सुरक्षित और स्पष्ट तथ्यों के साथ सही कार्यालय तक पहुँचे।',
    urgencyHeading: 'तत्काल सुरक्षा खतरा बनाम सामान्य मरम्मत',
    urgencyIntro: 'लिखने से पहले सही श्रेणी चुनें। तत्काल खतरों में पहले स्थान को सुरक्षित करें और तुरंत मौखिक/फोन सूचना दें।',
    urgentCardTitle: 'तत्काल सुरक्षा चिंता',
    urgentCardAction: 'आज ही कार्रवाई करें: स्कूल प्रमुख को बताएं, बच्चों को दूर रखें, सक्रिय खतरा होने पर आपातकालीन नंबर पर कॉल करें, फिर लिखित रिकॉर्ड दर्ज करें।',
    routineCardTitle: 'सामान्य मरम्मत अनुरोध',
    routineCardAction: 'सामान्य मार्ग अपनाएं: SMC / स्कूल कार्यालय में सूचना दें, पावती मांगें, और जवाब न मिलने पर फॉलो-अप करें।',
    concernsHeading: 'चरण 2 · भवन संबंधी समस्या चुनें',
    concernsIntro: 'जो दिखाई दिया उससे सबसे मेल खाने वाली समस्या चुनें ताकि उसका सामान्य स्तर और ज़रूरी चेकलिस्ट दिख सके।',
    defaultUrgencyLabel: 'सामान्य स्तर',
    urgentBadge: 'तत्काल सुरक्षा',
    routineBadge: 'सामान्य मरम्मत',
    eitherBadge: 'गंभीरता जांचें',
    overridePrompt: 'क्या इससे आज छात्रों को तुरंत चोट लगने का खतरा है?',
    overrideUrgent: 'हाँ — तत्काल सुरक्षा मानें',
    overrideRoutine: 'नहीं — सामान्य मरम्मत मानें',
    authorityHeading: 'चरण 3 · संभावित रिपोर्टिंग चैनल खोजें',
    authorityIntro: 'स्थान और स्कूल प्रबंधन प्रकार के आधार पर जानें कि पहली शिकायत कहाँ दें और आगे कहाँ बढ़ाएं।',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    areaLabel: 'स्कूल क्षेत्र का प्रकार',
    schoolTypeLabel: 'स्कूल प्रबंधन प्रकार',
    firstContactLabel: '1. संभावित पहला संपर्क',
    secondContactLabel: '2. स्थानीय शिक्षा प्राधिकरण',
    escalationLabel: '3. अगला स्तर / ऑनलाइन पोर्टल',
    udiseTip: 'यदि प्रबंधन प्रकार स्पष्ट न हो, तो Know Your School (UDISE+) पर केवल स्कूल के नाम या गाँव/वार्ड से विवरण देखें।',
    checklistHeading: 'चरण 4 · सुरक्षित साक्ष्य और दस्तावेज़ चेकलिस्ट',
    checklistIntro:
      'दिख रही भवन क्षति की रिपोर्ट शुरू करने के लिए किसी व्यक्तिगत पहचान पत्र की ज़रूरत नहीं है। केवल सुरक्षित और व्यावहारिक बिंदु जांचें।',
    privacyNoPiiBadge: 'व्यक्तिगत जानकारी ज़रूरी नहीं',
    checklistProgressPrefix: 'तैयारी:',
    resetChecklist: 'चेकलिस्ट रीसेट करें',
    photoRulesTitle: 'सुरक्षित फोटो मार्गदर्शन (बच्चों की गोपनीयता बचाएं)',
    photoRulesDoTitle: 'ऐसा करें',
    photoRulesDontTitle: 'ऐसा न करें',
    followUpHeading: 'चरण 5 · पावती मांगें और फॉलो-अप करें',
    followUpIntro:
      'शिकायत देते समय हमेशा दिनांकित रसीद या संदर्भ संख्या मांगें। यदि जवाब न मिले, तो नीचे दिए गए शांत और तथ्यात्मक संदेश का उपयोग करें।',
    ackTipsTitle: 'पावती (रसीद) कैसे मांगें',
    timelineTitle: 'जवाब न मिलने पर क्या करें',
    builderTitle: 'छोटा कॉपी-योग्य संदेश बनाएं (वैकल्पिक, केवल इस स्क्रीन पर)',
    builderHint:
      'व्यक्तिगत जानकारी खाली छोड़ें। केवल भवन का सामान्य स्थान, दिखने की तारीख और यदि पहले से हो तो संदर्भ संख्या लिखें।',
    roomLabel: 'भवन / ब्लॉक / कक्ष (केवल सामान्य स्थान)',
    roomPlaceholder: 'उदाहरण: पूर्वी गेट के पास भूतल का बरामदा',
    observedLabel: 'देखने की तारीख',
    refLabel: 'मौजूदा रसीद / संदर्भ संख्या (वैकल्पिक)',
    refPlaceholder: 'उदाहरण: DDE-2026-0412 (यदि मिली हो)',
    stageLabel: 'संदेश का चरण',
    piiWarning:
      'गोपनीयता चेतावनी: इस संदेश में फोन नंबर, ईमेल या लंबी पहचान संख्या जैसा विवरण दिख रहा है। कॉपी या साझा करने से पहले व्यक्तिगत जानकारी हटा दें।',
    copyButton: 'संदेश कॉपी करें',
    printButton: 'मार्गदर्शिका प्रिंट करें',
    copiedText: 'सरल भाषा का संदेश क्लिपबोर्ड पर कॉपी हो गया।',
    copyFailedText: 'अपने आप कॉपी नहीं हो सका। बॉक्स में मौजूद टेक्स्ट को चुनकर कॉपी करें।',
    previewLabel: 'कॉपी करने के लिए संदेश पूर्वावलोकन',
    sourcesHeading: 'आधिकारिक प्राधिकरण लिंक और मार्गदर्शन स्रोत',
    sourcesIntro:
      'नीचे दिया गया हर बाहरी लिंक आधिकारिक भारतीय सरकारी (.gov.in या .nic.in) डोमेन पर HTTPS के रूप में उपलब्ध है और एक ही फ़ाइल में संधारित है।',
    lastCheckedLabel: 'अंतिम जाँच',
    jurisdictionLabel: 'क्षेत्राधिकार',
    authorityLabel: 'प्राधिकरण',
    openOfficialLabel: 'आधिकारिक पोर्टल खोलें',
    maintenanceHeading: 'अनुरक्षण नोट (Maintainer Note)',
    skipToSteps: 'रिपोर्टिंग चरणों पर जाएं',
  },
});

export const REPORTING_STEPS = Object.freeze([
  Object.freeze({
    id: 'step-safety',
    number: 1,
    title: { en: 'Check immediate safety', hi: 'तत्काल सुरक्षा जांचें' },
    detail: {
      en: 'Decide if students face danger today. Clear the spot and call emergency help first if anything can fall, shock, or trap someone.',
      hi: 'तय करें कि क्या आज छात्रों को तुरंत खतरा है। गिरने, करंट या फँसने का खतरा हो तो पहले स्थान खाली कराएं और आपात सहायता बुलाएं।',
    },
  }),
  Object.freeze({
    id: 'step-concern',
    number: 2,
    title: { en: 'Pick the concern type', hi: 'समस्या का प्रकार चुनें' },
    detail: {
      en: 'Describe visible damage plainly (for example: leaking classroom roof, broken door latch, blocked ramp, or unusable toilet).',
      hi: 'दिखने वाली क्षति को सरल शब्दों में बताएं (जैसे: टपकती कक्षा की छत, टूटी कुंडी, अवरुद्ध रैंप या खराब शौचालय)।',
    },
  }),
  Object.freeze({
    id: 'step-channel',
    number: 3,
    title: { en: 'Find the right authority', hi: 'सही कार्यालय पहचानें' },
    detail: {
      en: 'Start with the School Head / SMC for quick repairs, then use your local education office (BEO/DEO/Municipal wing) or official portal.',
      hi: 'त्वरित मरम्मत के लिए स्कूल प्रमुख / SMC से शुरू करें, फिर स्थानीय शिक्षा कार्यालय (BEO/DEO/नगर निगम) या आधिकारिक पोर्टल का उपयोग करें।',
    },
  }),
  Object.freeze({
    id: 'step-evidence',
    number: 4,
    title: { en: 'Gather safe evidence', hi: 'सुरक्षित साक्ष्य जुटाएं' },
    detail: {
      en: 'Keep only building-only photos (no faces or records), the general room/wing label, and the date observed. No personal ID is needed.',
      hi: 'केवल भवन की फोटो (बिना चेहरों या रिकॉर्ड के), सामान्य कक्ष/ब्लॉक का नाम और देखने की तारीख रखें। कोई पहचान पत्र आवश्यक नहीं है।',
    },
  }),
  Object.freeze({
    id: 'step-followup',
    number: 5,
    title: { en: 'Get receipt & follow up', hi: 'पावती लें और फॉलो-अप करें' },
    detail: {
      en: 'Ask for a dated acknowledgement or diary/reference number. Follow up politely if there is no update, and escalate with that reference.',
      hi: 'दिनांकित पावती या डायरी/संदर्भ संख्या मांगें। अपडेट न मिलने पर विनम्रता से फॉलो-अप करें और उसी संदर्भ से आगे बढ़ाएं।',
    },
  }),
]);

export const URGENCY_COMPARISON = Object.freeze({
  urgent: Object.freeze([
    {
      en: 'Falling plaster, sagging ceiling, or deep widening cracks',
      hi: 'गिरता प्लास्टर, झुकती छत या तेज़ी से बढ़ती गहरी दरारें',
    },
    {
      en: 'Exposed live wires, sparking switches, or water touching wiring',
      hi: 'खुले बिजली के तार, चिंगारी देते स्विच या तारों तक पहुँचता पानी',
    },
    {
      en: 'Shattered glass, collapsing door frame, or unsafe staircase rail',
      hi: 'टूटा काँच, गिरता दरवाज़ा फ्रेम या असुरक्षित सीढ़ी रेलिंग',
    },
    {
      en: 'Completely blocked main exit / ramp trapping mobility-aid users',
      hi: 'पूरी तरह बंद मुख्य निकास / रैंप जिससे आवाजाही बाधित हो',
    },
  ]),
  routine: Object.freeze([
    {
      en: 'Small damp patch or peeling paint without falling plaster',
      hi: 'छोटा सीलन का धब्बा या उखड़ा पेंट बिना गिरते प्लास्टर के',
    },
    {
      en: 'Stiff hinge, loose latch, or missing door stopper (non-sharp)',
      hi: 'अटकता कब्ज़ा, ढीली कुंडी या गायब डोर स्टॉपर (बिना नुकीले किनारे के)',
    },
    {
      en: 'Slow flush, missing tap handle, or single out-of-service toilet',
      hi: 'धीमा फ्लश, गायब नल हैंडल या एक बंद शौचालय',
    },
    {
      en: 'Faded ramp paint, missing signage, or minor drainage ponding after rain',
      hi: 'फीका रैंप पेंट, गायब संकेत बोर्ड या बारिश के बाद हल्का जलभराव',
    },
  ]),
});

export const CONCERN_CATEGORIES = Object.freeze([
  Object.freeze({
    id: 'classroom-roof',
    label: { en: 'Damaged classroom roof', hi: 'क्षतिग्रस्त कक्षा की छत' },
    defaultUrgency: 'urgent',
    examples: {
      en: 'Sagging slab, falling plaster chunks, broken roof sheets, or ceiling cracks.',
      hi: 'झुकती स्लैब, गिरता प्लास्टर, टूटी छत की चादरें या छत की दरारें।',
    },
    specificChecklist: [
      {
        id: 'roof-cordoned',
        label: {
          en: 'Flagged to the school head to shift students out if plaster or water is falling',
          hi: 'प्लास्टर या पानी गिरने पर छात्रों को सुरक्षित कक्ष में शिफ्ट करने की सूचना स्कूल प्रमुख को दी गई',
        },
      },
      {
        id: 'roof-span',
        label: {
          en: 'Noted whether damage is in one corner or across the main ceiling span',
          hi: 'दर्ज किया गया कि क्षति एक कोने में है या मुख्य छत के बड़े हिस्से में',
        },
      },
    ],
  }),
  Object.freeze({
    id: 'unsafe-doors',
    label: { en: 'Unsafe doors & windows', hi: 'असुरक्षित दरवाज़े और खिड़कियाँ' },
    defaultUrgency: 'either',
    examples: {
      en: 'Detached hinges, sharp jagged metal/glass, jammed exit doors, or broken latches.',
      hi: 'उखड़े कब्ज़े, नुकीली धातु/काँच, जाम निकास द्वार या टूटी कुंडी।',
    },
    specificChecklist: [
      {
        id: 'door-exit-risk',
        label: {
          en: 'Noted whether the door blocks an exit route or has sharp edges / loose glass',
          hi: 'दर्ज किया गया कि दरवाज़ा निकास मार्ग रोक रहा है या उसमें नुकीले किनारे/ढीला काँच है',
        },
      },
      {
        id: 'door-latch-type',
        label: {
          en: 'Specified door, window, lock, or shutter location (without naming staff/students)',
          hi: 'दरवाज़ा, खिड़की, कुंडी या शटर का स्थान लिखा (किसी व्यक्ति का नाम लिए बिना)',
        },
      },
    ],
  }),
  Object.freeze({
    id: 'broken-toilets',
    label: { en: 'Broken toilets & water points', hi: 'खराब शौचालय और पेयजल स्थल' },
    defaultUrgency: 'routine',
    examples: {
      en: 'Non-working flush/taps, broken doors/bolts, choked drains, or missing soap/water.',
      hi: 'बंद फ्लश/नल, टूटे दरवाज़े/चिटकनी, चोक नाली या पानी की अनुपलब्धता।',
    },
    specificChecklist: [
      {
        id: 'toilet-wing',
        label: {
          en: 'Marked boys/girls/accessible block count (no photos of occupied areas)',
          hi: 'बालक/बालिका/सुगम्य ब्लॉक की संख्या लिखी (उपयोग में होने की कोई फोटो नहीं)',
        },
      },
      {
        id: 'toilet-continuity',
        label: {
          en: 'Noted if usable alternative toilets or drinking water remain open on site',
          hi: 'दर्ज किया गया कि स्कूल में अन्य चालू शौचालय या पेयजल व्यवस्था उपलब्ध है या नहीं',
        },
      },
    ],
  }),
  Object.freeze({
    id: 'water-leakage',
    label: { en: 'Water leakage & dampness', hi: 'पानी का रिसाव और सीलन' },
    defaultUrgency: 'either',
    examples: {
      en: 'Dripping ceiling after rain, wall seepage, burst pipe, or slippery wet corridor.',
      hi: 'बारिश में टपकती छत, दीवार में सीलन, फटी पाइप या फिसलन भरा बरामदा।',
    },
    specificChecklist: [
      {
        id: 'leak-electrical',
        label: {
          en: 'Checked safely from a distance whether water is near switches, lights, or sockets',
          hi: 'सुरक्षित दूरी से जांचा गया कि पानी स्विच, लाइट या सॉकेट के पास तो नहीं है',
        },
      },
      {
        id: 'leak-pattern',
        label: {
          en: 'Noted whether leakage happens continuously or only during/after rain',
          hi: 'दर्ज किया गया कि रिसाव लगातार होता है या केवल बारिश के दौरान/बाद में',
        },
      },
    ],
  }),
  Object.freeze({
    id: 'inaccessible-entrances',
    label: { en: 'Inaccessible entrances & ramps', hi: 'दुर्गम प्रवेश द्वार और रैंप' },
    defaultUrgency: 'routine',
    examples: {
      en: 'Missing or steep ramp, broken handrail, uneven steps, or narrow/blocked threshold.',
      hi: 'गायब या बहुत ढलान वाला रैंप, टूटी रेलिंग, ऊबड़-खाबड़ सीढ़ियाँ या अवरुद्ध दहलीज़।',
    },
    specificChecklist: [
      {
        id: 'access-barrier',
        label: {
          en: 'Described the physical barrier only (no student medical or disability records needed)',
          hi: 'केवल भौतिक बाधा का विवरण लिखा (किसी छात्र का मेडिकल या दिव्यांगता रिकॉर्ड आवश्यक नहीं)',
        },
      },
      {
        id: 'access-route',
        label: {
          en: 'Noted whether main gate, classroom doorway, or toilet path is affected',
          hi: 'दर्ज किया गया कि मुख्य गेट, कक्षा द्वार या शौचालय मार्ग में से कौन प्रभावित है',
        },
      },
    ],
  }),
  Object.freeze({
    id: 'electrical-stairs',
    label: { en: 'Electrical or stair safety', hi: 'बिजली या सीढ़ी सुरक्षा' },
    defaultUrgency: 'urgent',
    examples: {
      en: 'Exposed wiring, loose ceiling fan/fixture, dark stairwells, or broken stair railing.',
      hi: 'खुले तार, ढीला पंखा/लाइट, अंधेरी सीढ़ियाँ या टूटी सीढ़ी रेलिंग।',
    },
    specificChecklist: [
      {
        id: 'elec-distance',
        label: {
          en: 'Kept clear distance — did NOT touch exposed wires or loose fixtures to take a photo',
          hi: 'सुरक्षित दूरी रखी — फोटो के लिए खुले तारों या ढीले उपकरणों को नहीं छुआ',
        },
      },
      {
        id: 'elec-power',
        label: {
          en: 'Asked school staff to isolate the circuit/room until checked by a qualified electrician',
          hi: 'स्कूल स्टाफ से प्रशिक्षित इलेक्ट्रिशियन की जाँच तक बिजली/कक्ष बंद करने को कहा गया',
        },
      },
    ],
  }),
]);

export const AREA_TYPES = Object.freeze([
  { id: 'rural', label: { en: 'Rural / Village (Panchayat)', hi: 'ग्रामीण / गाँव (पंचायत)' } },
  { id: 'urban', label: { en: 'Urban / Town / City (Municipal)', hi: 'शहरी / कस्बा / शहर (नगर निकाय)' } },
  { id: 'unsure', label: { en: 'Not sure', hi: 'निश्चित नहीं' } },
]);

export const SCHOOL_MANAGEMENT_TYPES = Object.freeze([
  {
    id: 'state-govt',
    label: { en: 'State / Local Body Government School', hi: 'राज्य / स्थानीय निकाय सरकारी स्कूल' },
  },
  {
    id: 'aided',
    label: { en: 'Government-Aided School', hi: 'सरकारी सहायता प्राप्त स्कूल' },
  },
  {
    id: 'central-govt',
    label: { en: 'Central Govt School (KVS / NVS / EMRS)', hi: 'केंद्र सरकार का स्कूल (KVS / NVS / EMRS)' },
  },
  {
    id: 'unsure',
    label: { en: 'Not sure of management type', hi: 'प्रबंधन प्रकार निश्चित नहीं' },
  },
]);

export function resolveAuthorityPathway({ stateCode = 'OTHER', areaType = 'rural', schoolType = 'state-govt' } = {}) {
  const state = STATE_PORTALS[stateCode] || STATE_PORTALS.OTHER;
  const udise = OFFICIAL_SOURCES.find((s) => s.id === 'udise-kys');
  const cpgrams = OFFICIAL_SOURCES.find((s) => s.id === 'cpgrams');

  if (schoolType === 'central-govt') {
    return Object.freeze({
      firstContact: {
        en: 'School Principal & Vidyalaya Management Committee (VMC) — request a written/email diary entry.',
        hi: 'प्रधानाचार्य और विद्यालय प्रबंधन समिति (VMC) — लिखित या ईमेल डायरी संख्या मांगें।',
      },
      secondContact: {
        en: 'Regional Office (KVS / NVS) or Society Office (EMRS) overseeing your district.',
        hi: 'आपके ज़िले का क्षेत्रीय कार्यालय (KVS / NVS) या सोसायटी कार्यालय (EMRS)।',
      },
      escalation: {
        en: 'File online with your school code and earlier reference number through CPGRAMS.',
        hi: 'स्कूल कोड और पहले के संदर्भ नंबर के साथ CPGRAMS पर ऑनलाइन शिकायत दर्ज करें।',
      },
      links: [cpgrams, udise].filter((item) => item && isSafeOfficialUrl(item.url)),
      stateNote: {
        en: 'Central schools follow their own regional engineering wings rather than state BEO offices.',
        hi: 'केंद्रीय स्कूल राज्य के BEO कार्यालय के बजाय अपने क्षेत्रीय अभियांत्रिकी प्रभाग के अधीन होते हैं।',
      },
    });
  }

  const localBodySuffix =
    areaType === 'urban'
      ? {
          en: ' (plus Municipal Corporation / Ward Education Wing for civic-run schools).',
          hi: ' (नगर निकाय संचालित स्कूलों के लिए नगर निगम / वार्ड शिक्षा विभाग सहित)।',
        }
      : areaType === 'rural'
        ? {
            en: ' (plus Gram Panchayat / Village Education Committee for water & drainage coordination).',
            hi: ' (पानी व नाली समन्वय के लिए ग्राम पंचायत / ग्राम शिक्षा समिति सहित)।',
          }
        : {
            en: ' (confirm urban municipal vs. rural panchayat oversight on the school notice board).',
            hi: ' (स्कूल नोटिस बोर्ड पर शहरी नगर निकाय या ग्रामीण पंचायत की जिम्मेदारी की पुष्टि करें)।',
          };

  const firstContact =
    schoolType === 'aided'
      ? {
          en: 'Head Teacher / School Management Trust or Committee — ask for a signed inward entry.',
          hi: 'प्रधानाध्यापक / स्कूल प्रबंधन ट्रस्ट या समिति — हस्ताक्षरित आवक संख्या मांगें।',
        }
      : schoolType === 'unsure'
        ? {
            en: 'Head Teacher & School Management Committee (SMC), and verify management type on Know Your School (UDISE+).',
            hi: 'प्रधानाध्यापक और विद्यालय प्रबंधन समिति (SMC), तथा Know Your School (UDISE+) पर प्रबंधन प्रकार सत्यापित करें।',
          }
        : {
            en: 'Head Teacher & School Management Committee (SMC) — log the repair need in the SMC/complaint register.',
            hi: 'प्रधानाध्यापक और विद्यालय प्रबंधन समिति (SMC) — SMC / शिकायत रजिस्टर में मरम्मत की आवश्यकता दर्ज कराएं।',
          };

  const portalLink =
    state.portalId && isSafeOfficialUrl(state.url)
      ? {
          id: state.portalId,
          title: state.title,
          authority: state.authority,
          url: state.url,
          lastChecked: state.lastChecked,
        }
      : null;

  return Object.freeze({
    firstContact,
    secondContact: {
      en: `${state.localOfficeHint.en}${localBodySuffix.en}`,
      hi: `${state.localOfficeHint.hi}${localBodySuffix.hi}`,
    },
    escalation: portalLink
      ? {
          en: `If no written action follows, submit with your earlier receipt number on ${state.title} or escalate to the District Collector / Education Officer.`,
          hi: `यदि कोई लिखित कार्रवाई न हो, तो अपनी पिछली रसीद संख्या के साथ ${state.title} पर दर्ज करें या ज़िला अधिकारी / शिक्षा अधिकारी तक बढ़ाएं।`,
        }
      : {
          en: 'If no written action follows, submit in writing to the District Education Officer (DEO) / District Collector grievance desk and keep a stamped copy.',
          hi: 'यदि कोई लिखित कार्रवाई न हो, तो ज़िला शिक्षा अधिकारी (DEO) / ज़िला जनसुनवाई पटल पर लिखित आवेदन दें और मुहर लगी प्रति रखें।',
        },
    links: [portalLink, udise].filter((item) => item && isSafeOfficialUrl(item.url)),
    stateNote: {
      en: state.note,
      hi: state.note,
    },
  });
}

export const CORE_EVIDENCE_CHECKLIST = Object.freeze([
  Object.freeze({
    id: 'core-location',
    label: {
      en: 'General school name, village/ward/area, and building wing or room label',
      hi: 'स्कूल का नाम, गाँव/वार्ड/क्षेत्र और भवन ब्लॉक या कक्ष का सामान्य नाम',
    },
  }),
  Object.freeze({
    id: 'core-date',
    label: {
      en: 'Date (and rough time/weather if rain-related) when damage was last seen',
      hi: 'क्षति दिखने की अंतिम तारीख (और बारिश से जुड़ी हो तो समय/मौसम)',
    },
  }),
  Object.freeze({
    id: 'core-plain-fact',
    label: {
      en: 'Short factual description of what is broken (avoid blame or personal names)',
      hi: 'क्या खराब है उसका छोटा तथ्यात्मक विवरण (आरोप या व्यक्तिगत नाम से बचें)',
    },
  }),
  Object.freeze({
    id: 'core-photo-safe',
    label: {
      en: 'Optional building-only photo checked to exclude children’s faces, name tags, and registers',
      hi: 'वैकल्पिक केवल भवन की फोटो जांच ली गई कि उसमें बच्चों के चेहरे, नाम पट्टी या रजिस्टर न हों',
    },
  }),
  Object.freeze({
    id: 'core-no-id',
    label: {
      en: 'Confirmed no Aadhaar, birth certificate, student roll number, or medical paper is attached',
      hi: 'पुष्टि की गई कि कोई आधार, जन्म प्रमाण पत्र, रोल नंबर या मेडिकल दस्तावेज़ संलग्न नहीं है',
    },
  }),
]);

export function getChecklistItems(concernId) {
  const concern = CONCERN_CATEGORIES.find((item) => item.id === concernId) || CONCERN_CATEGORIES[0];
  return Object.freeze([...CORE_EVIDENCE_CHECKLIST, ...concern.specificChecklist]);
}

export const SAFE_PHOTO_RULES = Object.freeze({
  doItems: Object.freeze([
    {
      en: 'Take wide + close photos of the damaged surface only when standing in a safe spot.',
      hi: 'सुरक्षित स्थान पर खड़े होकर केवल क्षतिग्रस्त हिस्से की दूर और पास से फोटो लें।',
    },
    {
      en: 'Shoot outside class hours or when the room/toilet is empty.',
      hi: 'कक्षा समय के बाहर या खाली कक्ष/शौचालय की ही फोटो लें।',
    },
    {
      en: 'Crop out faces, uniforms with school roll/ID badges, and notice-board phone lists.',
      hi: 'फोटो में दिख रहे चेहरे, आईडी/रोल नंबर बैज और नोटिस बोर्ड के फोन नंबर क्रॉप कर दें।',
    },
  ]),
  dontItems: Object.freeze([
    {
      en: 'Do NOT photograph children, parents, or teachers’ faces.',
      hi: 'बच्चों, माता-पिता या शिक्षकों के चेहरे की फोटो न लें।',
    },
    {
      en: 'Do NOT photograph attendance registers, admission files, marksheets, or health records.',
      hi: 'उपस्थिति रजिस्टर, प्रवेश फाइल, अंकसूची या स्वास्थ्य रिकॉर्ड की फोटो न लें।',
    },
    {
      en: 'Do NOT step under falling plaster, enter flooded rooms, or touch exposed wiring for proof.',
      hi: 'सबूत के लिए गिरते प्लास्टर के नीचे न जाएं, पानी भरे कक्ष में प्रवेश न करें और न खुले तार छुएं।',
    },
  ]),
});

export const ACKNOWLEDGEMENT_TIPS = Object.freeze([
  {
    en: 'Hand-delivered letter: bring two copies and ask the office to stamp/sign one with date and inward diary number.',
    hi: 'हाथ से दिया गया आवेदन: दो प्रतियाँ लाएं और एक पर कार्यालय की मुहर, तारीख और आवक डायरी संख्या लगवाएं।',
  },
  {
    en: 'Online portal: save a screenshot or printout of the confirmation screen showing the reference number and submission date.',
    hi: 'ऑनलाइन पोर्टल: संदर्भ संख्या और जमा करने की तारीख वाले कन्फर्मेशन पेज का स्क्रीनशॉट या प्रिंट सुरक्षित रखें।',
  },
  {
    en: 'SMC meeting: ask for the defect and proposed repair action to be noted in the meeting minutes.',
    hi: 'SMC बैठक: खराबी और प्रस्तावित मरम्मत कार्रवाई को बैठक की कार्यवृत्त (मिनट्स) में दर्ज करने का अनुरोध करें।',
  },
]);

export const FOLLOW_UP_STAGES = Object.freeze([
  Object.freeze({
    id: 'initial',
    label: { en: 'First written report', hi: 'पहली लिखित रिपोर्ट' },
    when: { en: 'Day 0 — when reporting', hi: 'दिन 0 — रिपोर्ट करते समय' },
    action: {
      en: 'Describe only visible damage, location, and safety level. Politely ask for a dated receipt or reference number.',
      hi: 'केवल दिख रही क्षति, स्थान और सुरक्षा स्तर बताएं। विनम्रता से दिनांकित पावती या संदर्भ संख्या मांगें।',
    },
  }),
  Object.freeze({
    id: 'reminder',
    label: { en: 'Polite reminder (no reply)', hi: 'विनम्र स्मरण पत्र (जवाब नहीं मिला)' },
    when: {
      en: 'Next working days (urgent) or ~7–14 days later (routine)',
      hi: 'अगले कार्य दिवस (तत्काल) या ~7–14 दिन बाद (सामान्य)',
    },
    action: {
      en: 'Quote your original date and receipt number. Ask whether an inspection is scheduled and when students can use the area safely.',
      hi: 'मूल तारीख और रसीद संख्या का उल्लेख करें। पूछें कि निरीक्षण कब तय है और छात्र उस स्थान का सुरक्षित उपयोग कब कर सकेंगे।',
    },
  }),
  Object.freeze({
    id: 'escalate',
    label: { en: 'Escalate to next office', hi: 'अगले उच्च कार्यालय को भेजें' },
    when: {
      en: 'If still unresolved after reminder (check your state’s citizen charter)',
      hi: 'स्मरण पत्र के बाद भी समाधान न होने पर (अपने राज्य के नागरिक चार्टर की जाँच करें)',
    },
    action: {
      en: 'Write to the Block/District Education Officer or official state portal attaching the earlier reference number and safe building-only photo summary.',
      hi: 'खंड/ज़िला शिक्षा अधिकारी या आधिकारिक राज्य पोर्टल पर पिछली संदर्भ संख्या और सुरक्षित भवन फोटो सारांश के साथ लिखें।',
    },
  }),
]);

export function detectPossiblePersonalInfo(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const hasPhone = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/.test(text);
  const hasLongId = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text);
  return hasEmail || hasPhone || hasLongId;
}

export function buildFollowUpNote({
  lang = 'en',
  concernId = 'classroom-roof',
  urgency = 'urgent',
  roomLabel = '',
  observedDate = '',
  referenceCode = '',
  stageId = 'initial',
} = {}) {
  const concern = CONCERN_CATEGORIES.find((item) => item.id === concernId) || CONCERN_CATEGORIES[0];
  const isUrgent = urgency === 'urgent';
  const cleanRoom = roomLabel.trim() || (lang === 'hi' ? '[भवन भाग / कक्ष लिखें]' : '[General building wing / room]');
  const cleanDate = observedDate.trim() || (lang === 'hi' ? '[देखने की तारीख]' : '[Date observed]');
  const cleanRef = referenceCode.trim();

  if (lang === 'hi') {
    const urgencyText = isUrgent ? 'तत्काल सुरक्षा प्राथमिकता' : 'सामान्य मरम्मत अनुरोध';
    const refLine = cleanRef ? `पिछली संदर्भ/पावती संख्या: ${cleanRef}\n` : '';
    const opening =
      stageId === 'reminder'
        ? 'विषय: पूर्व में दी गई स्कूल भवन मरम्मत सूचना का स्मरण पत्र'
        : stageId === 'escalate'
          ? 'विषय: अनसुलझी स्कूल भवन क्षति पर उच्च स्तर पर कार्रवाई का अनुरोध'
          : 'विषय: सरकारी स्कूल भवन क्षति की सूचना एवं पावती का अनुरोध';
    const closing =
      stageId === 'reminder'
        ? 'अभी तक इस विषय पर कोई अपडेट प्राप्त नहीं हुआ है। कृपया निरीक्षण या मरम्मत की वर्तमान स्थिति और अपेक्षित समय की जानकारी दें।'
        : stageId === 'escalate'
          ? 'पूर्व सूचना के बावजूद समस्या का समाधान नहीं हुआ है। कृपया सुरक्षित निरीक्षण कराएं और की जा रही कार्रवाई की लिखित सूचना दें।'
          : 'कृपया इस सूचना की दिनांकित पावती या डायरी/संदर्भ संख्या प्रदान करें। (गोपनीयता हेतु केवल भवन संबंधी विवरण शामिल है; बच्चों के चेहरे या व्यक्तिगत रिकॉर्ड संलग्न नहीं हैं।)';

    return `${opening}\nश्रेणी: ${concern.label.hi} (${urgencyText})\nसामान्य स्थान: ${cleanRoom}\nदेखी गई तारीख: ${cleanDate}\n${refLine}\n${closing}`;
  }

  const urgencyText = isUrgent ? 'Urgent safety priority' : 'Routine maintenance request';
  const refLine = cleanRef ? `Previous reference / receipt: ${cleanRef}\n` : '';
  const opening =
    stageId === 'reminder'
      ? 'Subject: Follow-up on earlier school building repair report'
      : stageId === 'escalate'
        ? 'Subject: Escalation request for unresolved school building damage'
        : 'Subject: Report of visible government school building damage & acknowledgement request';
  const closing =
    stageId === 'reminder'
      ? 'No response or update has been received yet. Please share the inspection/repair status and when the area is expected to be safe for regular use.'
      : stageId === 'escalate'
        ? 'The concern remains unresolved after the earlier report. Please arrange a safety check and share a written reference and action update.'
        : 'Please provide a dated acknowledgement or diary/reference number for this report. (Building details only — no children’s faces or personal records are attached.)';

  return `${opening}\nConcern: ${concern.label.en} (${urgencyText})\nGeneral location: ${cleanRoom}\nDate observed: ${cleanDate}\n${refLine}\n${closing}`;
}
