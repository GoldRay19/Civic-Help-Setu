/**
 * @file translations.js
 * @description Multilingual UI copy and technical aviation noise terminology glossary
 * (en, hi, bn, ta) for the Civil Aviation Noise Monitoring Report and Community Query
 * Navigator (#6226).
 */

export const NOISE_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
]);

export const NOISE_METRIC_GLOSSARY = Object.freeze([
  {
    id: 'laeq',
    symbol: 'LAeq',
    unit: 'dB(A)',
    timeWindow: 'Day (06:00–22:00) or Night (22:00–06:00)',
    labels: {
      en: {
        name: 'A-weighted Equivalent Continuous Sound Level',
        explanation:
          'Energy-averaged steady sound level representing the same total sound energy as fluctuating noise over a defined period.',
        caveat:
          'Averages dilute short loud flyovers. A single brief event does not equal a full-period LAeq exceedance.',
      },
      hi: {
        name: 'ए-वेटेड समतुल्य निरंतर ध्वनि स्तर',
        explanation:
          'एक निश्चित अवधि में बदलते शोर की कुल ध्वनि ऊर्जा के बराबर एक स्थिर औसत ध्वनि स्तर।',
        caveat:
          'औसत मान छोटे तेज़ ओवरफ़्लाइट को कम दिखा सकता है। एक अकेली तेज़ घटना से अवधि-आधारित LAeq उल्लंघन सिद्ध नहीं होता।',
      },
      bn: {
        name: 'এ-ওয়েটেড সমতুল্য নিরবচ্ছিন্ন শব্দ স্তর',
        explanation:
          'নির্দিষ্ট সময়ের মধ্যে পরিবর্তিত শব্দের মোট শক্তির সমান একটি স্থির গড় শব্দ স্তর।',
        caveat:
          'গড় মান অল্প সময়ের তীব্র বিমানের শব্দকে হালকা করে দেখাতে পারে। একটিমাত্র ঘটনা পূর্ণ সময়ের LAeq সীমা লঙ্ঘন প্রমাণ করে না।',
      },
      ta: {
        name: 'ஏ-எடையிடப்பட்ட சமமான தொடர் ஒலி நிலை',
        explanation:
          'ஒரு குறிப்பிட்ட காலத்தில் மாறுபடும் சத்தத்தின் மொத்த ஆற்றலுக்குச் சமமான சராசரி ஒலி நிலை.',
        caveat:
          'குறுகிய நேர அதிக சத்தத்தைச் சராசரி குறைத்துக்காட்டலாம். ஒரு தனி நிகழ்வு முழு கால LAeq விதிமீறலை நிரூபிக்காது.',
      },
    },
  },
  {
    id: 'lmax',
    symbol: 'Lmax',
    unit: 'dB(A)',
    timeWindow: 'Single event / peak sample',
    labels: {
      en: {
        name: 'Maximum Sound Pressure Level',
        explanation:
          'The highest instantaneous A-weighted sound level recorded during an aircraft pass-by or monitoring interval.',
        caveat:
          'Peak values capture brief bursts (including non-aircraft sounds if unscreened) and cannot be compared directly to LAeq averages.',
      },
      hi: {
        name: 'अधिकतम ध्वनि दाब स्तर',
        explanation:
          'विमान गुज़रने या निगरानी अवधि के दौरान रिकॉर्ड किया गया उच्चतम तात्कालिक ए-वेटेड ध्वनि स्तर।',
        caveat:
          'शीर्ष मान बहुत छोटे क्षण को पकड़ते हैं (जाँच के बिना अन्य स्रोत भी शामिल हो सकते हैं) और इनकी सीधी तुलना LAeq औसत से नहीं होती।',
      },
      bn: {
        name: 'সর্বোচ্চ শব্দ চাপ স্তর',
        explanation:
          'বিমান চলাচল বা পর্যবেক্ষণ সময়ে রেকর্ড হওয়া সর্বোচ্চ তাৎক্ষণিক এ-ওয়েটেড শব্দ স্তর।',
        caveat:
          'শীর্ষ মান ক্ষণস্থায়ী শব্দ ধরে (যাচাই না হলে অ-বিমান শব্দও থাকতে পারে) এবং LAeq গড়ের সাথে সরাসরি তুলনীয় নয়।',
      },
      ta: {
        name: 'அதிகபட்ச ஒலி அழுத்த நிலை',
        explanation:
          'விமானம் கடக்கும் போது அல்லது கண்காணிப்பு காலத்தில் பதிவான உயர்ந்தபட்ச உடனடி ஒலி நிலை.',
        caveat:
          'குறுகிய உச்ச அளவுகள் (வடிகட்டப்படாவிட்டால் பிற ஒலிகளும் சேரலாம்) LAeq சராசரியுடன் நேரடியாக ஒப்பிட முடியாது.',
      },
    },
  },
  {
    id: 'db_a',
    symbol: 'dB(A)',
    unit: 'Logarithmic scale',
    timeWindow: 'All A-weighted acoustic metrics',
    labels: {
      en: {
        name: 'A-weighted Decibel',
        explanation:
          'Logarithmic unit adjusted to reflect human ear sensitivity at typical conversational frequencies.',
        caveat:
          'Decibels are logarithmic, not linear: adding 10 dB(A) represents roughly ten times the sound energy and is perceived by many listeners as roughly twice as loud.',
      },
      hi: {
        name: 'ए-वेटेड डेसिबल',
        explanation:
          'लघुगणकीय इकाई जिसे सामान्य श्रवण आवृत्तियों के प्रति मानव कान की संवेदनशीलता के अनुसार समायोजित किया गया है।',
        caveat:
          'डेसिबल रैखिक नहीं है: 10 dB(A) की वृद्धि लगभग दस गुना ध्वनि ऊर्जा को दर्शाती है।',
      },
      bn: {
        name: 'এ-ওয়েটেড ডেসিবেল',
        explanation:
          'লগারিদমিক একক যা মানুষের কানের সাধারণ শ্রবণ সংবেদনশীলতা অনুযায়ী সামঞ্জস্য করা হয়।',
        caveat:
          'ডেসিবেল রৈখিক নয়: ১০ dB(A) বৃদ্ধি মানে প্রায় দশ গুণ শব্দ শক্তি।',
      },
      ta: {
        name: 'ஏ-எடையிடப்பட்ட டெசிபல்',
        explanation:
          'மனிதக் காதின் கேட்கும் உணர்திறனுக்கு ஏற்ப சரிசெய்யப்பட்ட மடக்கை (logarithmic) அலகு.',
        caveat:
          'டெசிபல் நேரியல் அளவு அல்ல: 10 dB(A) உயர்வு சுமார் பத்து மடங்கு ஒலி ஆற்றலைக் குறிக்கும்.',
      },
    },
  },
  {
    id: 'lden',
    symbol: 'Lden',
    unit: 'dB(A)',
    timeWindow: '24-hour weighted (Day +5 Evening +10 Night)',
    labels: {
      en: {
        name: 'Day–Evening–Night Noise Indicator',
        explanation:
          '24-hour indicator used in many international noise maps that adds weighting penalties to evening and night noise.',
        caveat:
          'Indian airport standards under G.S.R. 568(E) specify separate Day (06:00–22:00) and Night (22:00–06:00) LAeq limits — do not mix Lden directly with LAeq_day or LAeq_night.',
      },
      hi: {
        name: 'दिन–संध्या–रात्रि शोर सूचक',
        explanation:
          '24 घंटे का संकेतक जिसमें शाम और रात के शोर पर अतिरिक्त भारांक (पेनल्टी) जोड़ा जाता है।',
        caveat:
          'भारत के G.S.R. 568(E) मानक अलग दिन और रात LAeq सीमाएँ तय करते हैं — Lden की सीधी तुलना LAeq से न करें।',
      },
      bn: {
        name: 'দিন–সন্ধ্যা–রাত শব্দ সূচক',
        explanation:
          '২৪ ঘণ্টার সূচক যেখানে সন্ধ্যা ও রাতের শব্দের ওপর অতিরিক্ত ওজন যোগ করা হয়।',
        caveat:
          'ভারতের G.S.R. 568(E) মানে দিন ও রাতের পৃথক LAeq সীমা রয়েছে — Lden সরাসরি LAeq-এর সাথে মেলাবেন না।',
      },
      ta: {
        name: 'பகல்–மாலை–இரவு ஒலி குறியீடு',
        explanation:
          'மாலை மற்றும் இரவு சத்தத்திற்குக் கூடுதல் எடை சேர்க்கும் 24 மணி நேர ஒலி குறியீடு.',
        caveat:
          'இந்திய G.S.R. 568(E) தரநிலைகள் தனித்தனி பகல்/இரவு LAeq வரம்புகளைப் பயன்படுத்துகின்றன — Lden ஐ நேரடியாக LAeq உடன் ஒப்பிட வேண்டாம்.',
      },
    },
  },
  {
    id: 'sel',
    symbol: 'SEL',
    unit: 'dB(A)',
    timeWindow: 'Single event compressed to 1 second',
    labels: {
      en: {
        name: 'Sound Exposure Level',
        explanation:
          'Total acoustic energy of a single flyover normalized into a 1-second duration so events of different lengths can be compared.',
        caveat:
          'SEL numbers are typically higher than Lmax for the same event because they compress multi-second sound into one second.',
      },
      hi: {
        name: 'ध्वनि एक्सपोज़र स्तर',
        explanation:
          'किसी एक उड़ान की कुल ध्वनि ऊर्जा को 1 सेकंड की अवधि में समेटकर निकाला गया मान ताकि अलग अवधि की घटनाओं की तुलना हो सके।',
        caveat:
          'SEL अक्सर उसी घटना के Lmax से अधिक होता है क्योंकि यह कई सेकंड की ऊर्जा को एक सेकंड में दर्शाता है।',
      },
      bn: {
        name: 'শব্দ এক্সপোজার স্তর',
        explanation:
          'একটি বিমানের মোট শব্দ শক্তিকে ১ সেকেন্ডে রূপান্তরিত করে প্রকাশ করা হয় যাতে ভিন্ন দৈর্ঘ্যের ঘটনা তুলনা করা যায়।',
        caveat:
          'SEL সাধারণত একই ঘটনার Lmax-এর চেয়ে বেশি হয় কারণ এটি কয়েক সেকেন্ডের শক্তি ১ সেকেন্ডে সংকুচিত করে।',
      },
      ta: {
        name: 'ஒலி வெளிப்பாடு நிலை',
        explanation:
          'ஒரு விமானக் கடப்பின் மொத்த ஒலி ஆற்றலை 1 விநாடிக்குச் சமன்படுத்திக் காட்டும் அளவீடு.',
        caveat:
          'பல விநாடிகளின் ஆற்றலை 1 விநாடியாகச் சுருக்குவதால் SEL பொதுவாக Lmax ஐ விட அதிகமாக இருக்கும்.',
      },
    },
  },
  {
    id: 'nmt',
    symbol: 'NMT',
    unit: 'Fixed monitoring terminal',
    timeWindow: 'Continuous (subject to uptime/calibration)',
    labels: {
      en: {
        name: 'Noise Monitoring Terminal',
        explanation:
          'Permanent or semi-permanent outdoor microphone station installed at locations published in official airport reports.',
        caveat:
          'Stations may go offline for calibration, maintenance, or power outages. Always check data-completeness percentages and relocation notes.',
      },
      hi: {
        name: 'नॉइज़ मॉनिटरिंग टर्मिनल (शोर निगरानी केंद्र)',
        explanation:
          'आधिकारिक हवाईअड्डा रिपोर्ट में प्रकाशित स्थानों पर लगाया गया स्थायी या अस्थायी माइक्रोफ़ोन स्टेशन।',
        caveat:
          'कैलिब्रेशन या रखरखाव के दौरान स्टेशन ऑफ़लाइन हो सकता है। डेटा पूर्णता और स्थान परिवर्तन की टिप्पणी अवश्य देखें।',
      },
      bn: {
        name: 'নয়েজ মনিটরিং টার্মিনাল',
        explanation:
          'অফিশিয়াল বিমানবন্দর প্রতিবেদনে প্রকাশিত স্থানে বসানো স্থায়ী বা অস্থায়ী মাইক্রোফোন স্টেশন।',
        caveat:
          'ক্যালিব্রেশন বা রক্ষণাবেক্ষণের কারণে স্টেশন অফলাইন থাকতে পারে। ডেটা সম্পূর্ণতা ও স্থানান্তর নোট দেখুন।',
      },
      ta: {
        name: 'ஒலி கண்காணிப்பு முனையம் (NMT)',
        explanation:
          'அதிகாரப்பூர்வ விமான நிலைய அறிக்கைகளில் வெளியிடப்பட்ட இடங்களில் நிறுவப்பட்ட மைக்ரோஃபோன் நிலையம்.',
        caveat:
          'அளவுத்திருத்தம் அல்லது பராமரிப்பால் நிலையம் தற்காலிகமாக நிறுத்தப்படலாம். தரவு முழுமை மற்றும் இடமாற்றக் குறிப்புகளைச் சரிபார்க்கவும்.',
      },
    },
  },
  {
    id: 'contour',
    symbol: 'Noise Contour',
    unit: 'Modeled dB(A) bands',
    timeWindow: 'Annual / seasonal projection',
    labels: {
      en: {
        name: 'Modeled Noise Contour Map',
        explanation:
          'Computer-modeled lines connecting points predicted to share the same average noise level based on flight tracks, fleet mix, and runway usage.',
        caveat:
          'Contours are modeled estimates, NOT direct ground microphone measurements. Local terrain, buildings, and weather cause real-world variation.',
      },
      hi: {
        name: 'मॉडल्ड शोर कॉन्टूर मानचित्र',
        explanation:
          'उड़ान मार्ग, विमान प्रकार और रनवे उपयोग के आधार पर कंप्यूटर मॉडल से अनुमानित समान औसत शोर स्तर वाली रेखाएँ।',
        caveat:
          'कॉन्टूर अनुमानित मॉडल हैं, ज़मीनी माइक्रोफ़ोन से सीधी माप नहीं। भू-आकृति, इमारतें और मौसम वास्तविक अनुभव बदल सकते हैं।',
      },
      bn: {
        name: 'মডেলকৃত শব্দ কন্টুর মানচিত্র',
        explanation:
          'ফ্লাইট রুট, বিমানের ধরন ও রানওয়ে ব্যবহারের ভিত্তিতে কম্পিউটার মডেলে অনুমিত সমান গড় শব্দ স্তরের রেখা।',
        caveat:
          'কন্টুর হলো অনুমান, সরাসরি মাইক্রোফোন পরিমাপ নয়। ভবন, ভূপ্রকৃতি ও আবহাওয়ার কারণে বাস্তব পার্থক্য হতে পারে।',
      },
      ta: {
        name: 'மாதிரி ஒலி கோட்டுப் படம் (Noise Contour)',
        explanation:
          'விமானப் பாதைகள், விமான வகை மற்றும் ஓடுபாதை பயன்பாட்டின் அடிப்படையில் கணினி மாதிரியால் கணிக்கப்பட்ட சம ஒலி நிலை கோடுகள்.',
        caveat:
          'இவை நேரடி மைக்ரோஃபோன் அளவீடுகள் அல்ல, மாதிரி கணிப்புகள் மட்டுமே. கட்டிடங்கள் மற்றும் வானிலையால் நிஜ அளவு மாறுபடலாம்.',
      },
    },
  },
  {
    id: 'nadp',
    symbol: 'NADP',
    unit: 'Operational procedure',
    timeWindow: 'Take-off / departure climb',
    labels: {
      en: {
        name: 'Noise Abatement Departure Procedure',
        explanation:
          'Published flight-crew thrust and climb profile designed to reduce community noise exposure subject to flight safety and ATC clearance.',
        caveat:
          'Flight safety, weather, wind shear, and ATC instructions always override noise abatement procedures.',
      },
      hi: {
        name: 'शोर न्यूनीकरण प्रस्थान प्रक्रिया (NADP)',
        explanation:
          'सुरक्षा और ATC अनुमति के अधीन आसपास के क्षेत्रों में शोर कम करने के लिए तय उड़ान-चढ़ाई प्रक्रिया।',
        caveat:
          'उड़ान सुरक्षा, मौसम और ATC निर्देश हमेशा शोर न्यूनीकरण प्रक्रियाओं से ऊपर रहते हैं।',
      },
      bn: {
        name: 'শব্দ হ্রাস উড্ডয়ন পদ্ধতি (NADP)',
        explanation:
          'নিরাপত্তা ও ATC অনুমতির অধীনে আশেপাশের এলাকায় শব্দ কমাতে নির্ধারিত উড্ডয়ন ও আরোহণ পদ্ধতি।',
        caveat:
          'ফ্লাইট নিরাপত্তা, আবহাওয়া ও ATC নির্দেশ সর্বদা শব্দ হ্রাস পদ্ধতির ওপরে থাকে।',
      },
      ta: {
        name: 'ஒலி குறைப்பு புறப்பாட்டு நடைமுறை (NADP)',
        explanation:
          'விமானப் பாதுகாப்பு மற்றும் ATC அனுமதிக்கு உட்பட்டு சுற்றுப்புறச் சத்தத்தைக் குறைக்க வடிவமைக்கப்பட்ட ஏறுமுக நடைமுறை.',
        caveat:
          'விமானப் பாதுகாப்பு, வானிலை மற்றும் ATC அறிவுறுத்தல்கள் எப்போதும் முன்னுரிமை பெறும்.',
      },
    },
  },
]);

export const NOISE_UI_COPY = Object.freeze({
  en: {
    kicker: 'Source-Linked Aviation Noise Guide · Issue #6226',
    title: 'Civil Aviation Noise Monitoring Report & Community Query Navigator',
    subtitle:
      'Browse airport noise monitoring reports, separate measured station readings from modeled contours and community concerns, compare periods safely, and prepare a privacy-safe query for official channels.',
    backToLearn: 'Back to Civic Learning Tools',
    languageLabel: 'Language & glossary',
    nonComplianceTitle: 'Non-compliance disclaimer',
    nonComplianceBody:
      'A single measurement, peak reading, or community log does NOT prove regulatory non-compliance. Airport noise standards under MoEFCC G.S.R. 568(E) apply to defined Airport Noise Zones, annual movement bands, and full-period LAeq averages, excluding defence aircraft and landing/take-off exclusions where specified. Always verify current rules and findings with the competent official authority.',
    demoBadge: 'Illustrative demo records',
    officialBadge: 'Official regulatory reference',
    demoTransparencyNote:
      'Regulatory citations and portal links below reference published Indian authorities. Sample station readings, modeled contour bands, and community concern summaries are clearly labeled illustrative demonstration records — NOT live or certified official readings.',
    filtersHeading: 'Index & filter reports',
    airportLabel: 'Airport',
    periodLabel: 'Monitoring period',
    authorityLabel: 'Publishing authority',
    statusLabel: 'Revision / availability',
    searchLabel: 'Search station, locality, or report ID',
    allOption: 'All',
    resetFilters: 'Reset filters',
    stateSimulatorLabel: 'Preview UI state',
    tabs: {
      reports: 'Reports & Stations',
      compare: 'Compare Periods',
      glossary: 'Metrics & Notices',
      query: 'Query Checklist & Channels',
    },
    sectionMeasured: '1. Measured data (Noise Monitoring Terminals — NMT)',
    sectionModeled: '2. Modeled noise contours (projected estimates, not readings)',
    sectionCommunity: '3. Community-submitted concerns (anonymized, unverified summaries)',
    glossaryHeading: 'Multilingual noise metrics & technical caveats',
    noticesHeading: 'Published operating & monitoring notice changes',
    compareHeading: 'Cross-period comparison (consistent metrics only)',
    checklistHeading: 'Location- & time-specific query preparation checklist',
    channelsHeading: 'Official response & escalation channels',
    emptyTitle: 'No matching reports found',
    emptyBody: 'No reports match the current airport, period, authority, status, or search filter.',
    errorTitle: 'Unable to retrieve monitoring report catalog',
    errorBody:
      'A temporary retrieval failure prevented loading report metadata. Check your connection or try again. Official portals remain listed below for direct verification.',
    loadingTitle: 'Loading noise monitoring report index…',
    loadingBody: 'Validating source URLs, publication timestamps, and revision chains.',
    unavailableTitle: 'Source currently unavailable',
    unavailableBody:
      'The selected airport operator does not have an indexed monitoring report in this dataset yet, or the official source is temporarily offline. Absence of a report here is NOT proof of compliance or absence of monitoring.',
    retryBtn: 'Retry loading',
    openPortalBtn: 'Inspect official source portals',
    staleBannerTitle: 'Stale verification warning',
  },
  hi: {
    kicker: 'स्रोत-लिंकित विमानन शोर मार्गदर्शिका · इश्यू #6226',
    title: 'नागरिक विमानन शोर निगरानी रिपोर्ट एवं सामुदायिक प्रश्न नेविगेटर',
    subtitle:
      'हवाईअड्डा शोर निगरानी रिपोर्ट देखें, मापी गई रीडिंग, मॉडल्ड कॉन्टूर और सामुदायिक चिंताओं को अलग रखें, अवधियों की सुरक्षित तुलना करें और आधिकारिक चैनलों के लिए गोपनीयता-सुरक्षित प्रश्न तैयार करें।',
    backToLearn: 'सिविक लर्निंग टूल्स पर लौटें',
    languageLabel: 'भाषा एवं शब्दावली',
    nonComplianceTitle: 'गैर-अनुपालन अस्वीकरण',
    nonComplianceBody:
      'एक अकेली माप, उच्चतम रीडिंग या सामुदायिक लॉग नियामक उल्लंघन (non-compliance) सिद्ध नहीं करता। MoEFCC G.S.R. 568(E) मानक तय हवाईअड्डा शोर क्षेत्रों और पूर्ण-अवधि LAeq औसत पर लागू होते हैं। हमेशा सक्षम आधिकारिक प्राधिकरण से सत्यापित करें।',
    demoBadge: 'उदाहरण / डेमो रिकॉर्ड',
    officialBadge: 'आधिकारिक नियामक संदर्भ',
    demoTransparencyNote:
      'नियामक संदर्भ और पोर्टल लिंक प्रकाशित भारतीय प्राधिकरणों से हैं। नमूना स्टेशन रीडिंग, कॉन्टूर और सामुदायिक सारांश स्पष्ट रूप से चिह्नित डेमो रिकॉर्ड हैं — लाइव आधिकारिक रीडिंग नहीं।',
    filtersHeading: 'रिपोर्ट सूची एवं फ़िल्टर',
    airportLabel: 'हवाईअड्डा',
    periodLabel: 'निगरानी अवधि',
    authorityLabel: 'प्रकाशक प्राधिकरण',
    statusLabel: 'संशोधन / उपलब्धता',
    searchLabel: 'स्टेशन, क्षेत्र या रिपोर्ट आईडी खोजें',
    allOption: 'सभी',
    resetFilters: 'फ़िल्टर रीसेट करें',
    stateSimulatorLabel: 'UI स्थिति पूर्वावलोकन',
    tabs: {
      reports: 'रिपोर्ट एवं स्टेशन',
      compare: 'अवधि तुलना',
      glossary: 'मेट्रिक्स एवं नोटिस',
      query: 'प्रश्न चेकलिस्ट एवं चैनल',
    },
    sectionMeasured: '1. मापा गया डेटा (नॉइज़ मॉनिटरिंग टर्मिनल — NMT)',
    sectionModeled: '2. मॉडल्ड शोर कॉन्टूर (अनुमानित, प्रत्यक्ष माप नहीं)',
    sectionCommunity: '3. सामुदायिक चिंताएं (अनाम, असत्यापित सारांश)',
    glossaryHeading: 'बहुभाषी शोर मेट्रिक्स एवं तकनीकी सावधानियाँ',
    noticesHeading: 'प्रकाशित परिचालन एवं निगरानी नोटिस परिवर्तन',
    compareHeading: 'अवधियों के बीच तुलना (केवल समान मेट्रिक्स)',
    checklistHeading: 'स्थान और समय-विशिष्ट प्रश्न तैयारी चेकलिस्ट',
    channelsHeading: 'आधिकारिक प्रतिक्रिया एवं एस्केलेशन चैनल',
    emptyTitle: 'कोई मेल खाने वाली रिपोर्ट नहीं मिली',
    emptyBody: 'वर्तमान फ़िल्टर के लिए कोई रिपोर्ट उपलब्ध नहीं है।',
    errorTitle: 'निगरानी रिपोर्ट सूची लोड नहीं हो सकी',
    errorBody: 'अस्थायी त्रुटि के कारण रिपोर्ट मेटाडेटा लोड नहीं हुआ। पुनः प्रयास करें या सीधे आधिकारिक पोर्टल देखें।',
    loadingTitle: 'शोर निगरानी रिपोर्ट सूची लोड हो रही है…',
    loadingBody: 'स्रोत URL, प्रकाशन तिथि और संशोधन क्रम की जाँच हो रही है।',
    unavailableTitle: 'स्रोत वर्तमान में अनुपलब्ध',
    unavailableBody:
      'इस हवाईअड्डे की रिपोर्ट अभी सूचीबद्ध नहीं है या आधिकारिक स्रोत अस्थायी रूप से अनुपलब्ध है। रिपोर्ट न होना अनुपालन या निगरानी न होने का प्रमाण नहीं है।',
    retryBtn: 'पुनः प्रयास करें',
    openPortalBtn: 'आधिकारिक पोर्टल देखें',
    staleBannerTitle: 'पुराने सत्यापन की चेतावनी',
  },
  bn: {
    kicker: 'উৎস-সংযুক্ত বিমানবন্দর শব্দ নির্দেশিকা · ইস্যু #6226',
    title: 'বেসামরিক বিমান চলাচল শব্দ পর্যবেক্ষণ প্রতিবেদন ও কমিউনিটি প্রশ্ন নেভিগেটর',
    subtitle:
      'বিমানবন্দরের শব্দ পর্যবেক্ষণ প্রতিবেদন দেখুন, পরিমাপিত ডেটা, মডেলকৃত কন্টুর ও কমিউনিটি উদ্বেগ আলাদা রাখুন, সময়কাল তুলনা করুন এবং অফিশিয়াল চ্যানেলের জন্য গোপনীয়তা-নিরাপদ প্রশ্ন তৈরি করুন।',
    backToLearn: 'সিভিক লার্নিং টুলসে ফিরুন',
    languageLabel: 'ভাষা ও পরিভাষা',
    nonComplianceTitle: 'বিধি-লঙ্ঘন সংক্রান্ত দাবিত্যাগ',
    nonComplianceBody:
      'একটি একক পরিমাপ বা কমিউনিটি লগ কখনোই বিধি লঙ্ঘন প্রমাণ করে না। MoEFCC G.S.R. 568(E) মানদণ্ড নির্ধারিত এয়ারপোর্ট নয়েজ জোন ও পূর্ণ সময়ের LAeq গড়ের ওপর প্রযোজ্য। সর্বদা উপযুক্ত কর্তৃপক্ষের কাছ থেকে যাচাই করুন।',
    demoBadge: 'উদাহরণ / ডেমো রেকর্ড',
    officialBadge: 'অফিশিয়াল নিয়ামক তথ্যসূত্র',
    demoTransparencyNote:
      'নিয়ামক তথ্যসূত্র ও পোর্টাল লিংকগুলো প্রকাশিত ভারতীয় কর্তৃপক্ষের। নমুনা স্টেশন রিডিং, কন্টুর ও কমিউনিটি সারসংক্ষেপ স্পষ্টভাবে চিহ্নিত ডেমো রেকর্ড — লাইভ অফিশিয়াল রিডিং নয়।',
    filtersHeading: 'প্রতিবেদন সূচি ও ফিল্টার',
    airportLabel: 'বিমানবন্দর',
    periodLabel: 'পর্যবেক্ষণ সময়কাল',
    authorityLabel: 'প্রকাশক কর্তৃপক্ষ',
    statusLabel: 'সংশোধন / প্রাপ্যতা',
    searchLabel: 'স্টেশন, এলাকা বা রিপোর্ট আইডি খুঁজুন',
    allOption: 'সব',
    resetFilters: 'ফিল্টার রিসেট করুন',
    stateSimulatorLabel: 'UI অবস্থা প্রিভিউ',
    tabs: {
      reports: 'প্রতিবেদন ও স্টেশন',
      compare: 'সময়কাল তুলনা',
      glossary: 'মেট্রিক্স ও নোটিশ',
      query: 'প্রশ্ন চেকলিস্ট ও চ্যানেল',
    },
    sectionMeasured: '১. পরিমাপিত ডেটা (নয়েজ মনিটরিং টার্মিনাল — NMT)',
    sectionModeled: '২. মডেলকৃত শব্দ কন্টুর (অনুমান, সরাসরি পরিমাপ নয়)',
    sectionCommunity: '৩. কমিউনিটি-জমা দেওয়া উদ্বেগ (বেনামী, অযাচাইকৃত সারসংক্ষেপ)',
    glossaryHeading: 'বহুভাষিক শব্দ মেট্রিক্স ও প্রযুক্তিগত সতর্কতা',
    noticesHeading: 'প্রকাশিত পরিচালনা ও পর্যবেক্ষণ নোটিশ পরিবর্তন',
    compareHeading: 'একাধিক সময়কালের তুলনা (শুধু সামঞ্জস্যপূর্ণ মেট্রিক্স)',
    checklistHeading: 'স্থান ও সময়-নির্দিষ্ট প্রশ্ন প্রস্তুতি চেকলিস্ট',
    channelsHeading: 'অফিশিয়াল প্রতিক্রিয়া ও এসকেলেশন চ্যানেল',
    emptyTitle: 'কোনো মিল থাকা প্রতিবেদন পাওয়া যায়নি',
    emptyBody: 'বর্তমান ফিল্টারে কোনো প্রতিবেদন নেই।',
    errorTitle: 'পর্যবেক্ষণ প্রতিবেদনের সূচি লোড করা যায়নি',
    errorBody: 'সাময়িক ত্রুটির কারণে ডেটা লোড হয়নি। আবার চেষ্টা করুন বা অফিশিয়াল পোর্টাল দেখুন।',
    loadingTitle: 'শব্দ পর্যবেক্ষণ প্রতিবেদনের সূচি লোড হচ্ছে…',
    loadingBody: 'উৎস URL, প্রকাশের তারিখ ও সংশোধন ইতিহাস যাচাই করা হচ্ছে।',
    unavailableTitle: 'উৎস বর্তমানে অনুপলব্ধ',
    unavailableBody:
      'এই বিমানবন্দরের প্রতিবেদন এখনও সূচিভুক্ত নয় বা অফিশিয়াল উৎস সাময়িকভাবে অফলাইন। অনুপস্থিতি মানে সম্মতি বা পর্যবেক্ষণ না থাকার প্রমাণ নয়।',
    retryBtn: 'আবার চেষ্টা করুন',
    openPortalBtn: 'অফিশিয়াল পোর্টাল দেখুন',
    staleBannerTitle: 'পুরনো যাচাই সতর্কতা',
  },
  ta: {
    kicker: 'ஆதார-இணைக்கப்பட்ட விமான ஒலி வழிகாட்டி · சிக்கல் #6226',
    title: 'சிவில் விமானப் போக்குவரத்து ஒலி கண்காணிப்பு அறிக்கை & சமூக கேள்வி வழிகாட்டி',
    subtitle:
      'விமான நிலைய ஒலி கண்காணிப்பு அறிக்கைகளைப் பார்க்கவும், அளவிடப்பட்ட தரவு, மாதிரி கோடுகள் மற்றும் சமூகக் கவலைகளைப் பிரித்து ஆராயவும், காலங்களை ஒப்பிடவும், பாதுகாப்பான கேள்வி தயாரிக்கவும்.',
    backToLearn: 'கற்றல் கருவிகளுக்குத் திரும்பு',
    languageLabel: 'மொழி & கலைச்சொற்கள்',
    nonComplianceTitle: 'விதிமீறல் மறுப்பு அறிவிப்பு',
    nonComplianceBody:
      'ஒரு தனி அளவீடு அல்லது சமூகப் பதிவு விதிமீறலை நிரூபிக்காது. MoEFCC G.S.R. 568(E) தரநிலைகள் வரையறுக்கப்பட்ட விமான நிலைய ஒலி மண்டலங்களுக்கும் முழு-கால LAeq சராசரிகளுக்கும் பொருந்தும். எப்போதும் அதிகாரப்பூர்வ அமைப்பில் சரிபார்க்கவும்.',
    demoBadge: 'எடுத்துக்காட்டு / டெமோ பதிவுகள்',
    officialBadge: 'அதிகாரப்பூர்வ ஒழுங்குமுறை ஆதாரம்',
    demoTransparencyNote:
      'ஒழுங்குமுறை மேற்கோள்கள் மற்றும் இணையதள இணைப்புகள் உண்மையான இந்திய அதிகார அமைப்புகளின்வை. மாதிரி நிலைய அளவீடுகள், கோடுகள் மற்றும் சமூகச் சுருக்கங்கள் டெமோ பதிவுகள் மட்டுமே.',
    filtersHeading: 'அறிக்கை அட்டவணை & வடிகட்டிகள்',
    airportLabel: 'விமான நிலையம்',
    periodLabel: 'கண்காணிப்பு காலம்',
    authorityLabel: 'வெளியிடும் அதிகாரம்',
    statusLabel: 'திருத்தம் / கிடைக்கும் நிலை',
    searchLabel: 'நிலையம், பகுதி அல்லது அறிக்கை எண் தேடவும்',
    allOption: 'அனைத்தும்',
    resetFilters: 'வடிகட்டிகளை மீட்டமை',
    stateSimulatorLabel: 'UI நிலை முன்னோட்டம்',
    tabs: {
      reports: 'அறிக்கைகள் & நிலையங்கள்',
      compare: 'கால ஒப்பீடு',
      glossary: 'அளவீடுகள் & அறிவிப்புகள்',
      query: 'கேள்வி பட்டியல் & சேனல்கள்',
    },
    sectionMeasured: '1. அளவிடப்பட்ட தரவு (ஒலி கண்காணிப்பு முனையங்கள் — NMT)',
    sectionModeled: '2. மாதிரி ஒலி கோடுகள் (கணிப்புகள், நேரடி அளவீடுகள் அல்ல)',
    sectionCommunity: '3. சமூகக் கவலைகள் (பெயர் மறைக்கப்பட்ட, சரிபார்க்கப்படாத சுருக்கங்கள்)',
    glossaryHeading: 'பன்மொழி ஒலி அளவீடுகள் & தொழில்நுட்ப எச்சரிக்கைகள்',
    noticesHeading: 'வெளியிடப்பட்ட இயக்க & கண்காணிப்பு அறிவிப்பு மாற்றங்கள்',
    compareHeading: 'காலங்களுக்கிடையேயான ஒப்பீடு (சீரான அளவீடுகள் மட்டும்)',
    checklistHeading: 'இடம் & நேரம் சார்ந்த கேள்வி தயாரிப்பு பட்டியல்',
    channelsHeading: 'அதிகாரப்பூர்வ பதில் & மேல்முறையீட்டு வழிகள்',
    emptyTitle: 'பொருந்தும் அறிக்கைகள் இல்லை',
    emptyBody: 'தற்போதைய வடிகட்டிகளுக்குப் பொருந்தும் அறிக்கை எதுவும் கிடைக்கவில்லை.',
    errorTitle: 'கண்காணிப்பு அறிக்கை பட்டியலைப் பெற முடியவில்லை',
    errorBody: 'தற்காலிக பிழையால் அறிக்கைத் தரவு ஏற்றப்படவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது அதிகாரப்பூர்வ தளத்தைப் பார்க்கவும்.',
    loadingTitle: 'ஒலி கண்காணிப்பு அறிக்கை பட்டியல் ஏற்றப்படுகிறது…',
    loadingBody: 'ஆதார இணைப்புகள், வெளியீட்டுத் தேதிகள் மற்றும் திருத்த வரிசை சரிபார்க்கப்படுகின்றன.',
    unavailableTitle: 'ஆதாரம் தற்போது கிடைக்கவில்லை',
    unavailableBody:
      'இந்த விமான நிலையத்திற்கான அறிக்கை இன்னும் இணைக்கப்படவில்லை அல்லது தற்காலிகமாக ஆஃப்லைனில் உள்ளது. அறிக்கை இல்லாதது விதி ஏற்பின் சான்று அல்ல.',
    retryBtn: 'மீண்டும் முயற்சிக்கவும்',
    openPortalBtn: 'அதிகாரப்பூர்வ தளங்களைப் பார்க்கவும்',
    staleBannerTitle: 'பழைய சரிபார்ப்பு எச்சரிக்கை',
  },
});

export function getNoiseCopy(language = 'en') {
  return NOISE_UI_COPY[language] || NOISE_UI_COPY.en;
}
