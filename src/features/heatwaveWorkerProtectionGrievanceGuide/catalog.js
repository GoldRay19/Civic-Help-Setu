/**
 * Heatwave Public Facility & Worker Protection Grievance Guide Catalog (#7323).
 *
 * Data-integrity & provenance rules:
 * - `official_reference`: Reuses verified HTTPS `.gov.in` / `.nic.in` portals already catalogued
 *   in Civic Help Setu. Any fee, statutory deadline, shift-hour cutoff, or helpline not directly
 *   verified from an issuing order in this bundle is kept explicitly `null`
 *   ("Not confirmed — verify with issuing authority"), never fabricated.
 * - `illustrative_demo`: Clearly labelled synthetic records demonstrating how the guide handles
 *   outdated/stale, conflicting, incomplete, unavailable, and superseded rules. Every
 *   `illustrative_demo` entry strictly enforces `sourceUrl: null`.
 *
 * Safeguard: Informational navigation aid only. Not affiliated with any government agency,
 * not legal advice, not emergency dispatch, and never guarantees grievance outcomes.
 */

export const CATALOG_LAST_VERIFIED = '2026-12-26';

export const ISSUE_CATEGORIES = Object.freeze({
  unsafe_work_hours: {
    key: 'unsafe_work_hours',
    en: 'Unsafe Peak-Heat Work Hours or Missing Rest Breaks',
    hi: 'असुरक्षित तेज़ गर्मी कार्य समय या विश्राम अंतराल की कमी',
    plainSummary: {
      en: 'Forced outdoor or unventilated work during peak afternoon heat alerts, or denied shaded rest breaks.',
      hi: 'गर्मी अलर्ट के दौरान दोपहर में जबरदस्ती खुला काम या छायादार विश्राम अंतराल न मिलना।',
    },
    primaryAuthorityType: 'labour',
    defaultTier: 'district',
    feeStatus: {
      amount: null,
      note: {
        en: 'Not confirmed in this guide — verify whether any filing fee applies on the official labour portal (public grievance portals generally show current rules during filing).',
        hi: 'इस गाइड में शुल्क की पुष्टि नहीं की गई है — आधिकारिक श्रम पोर्टल पर वर्तमान नियम देखें।',
      },
    },
    deadlineStatus: {
      days: null,
      note: {
        en: 'Not confirmed — response timelines vary by state labour order and district heat alert.',
        hi: 'पुष्टि नहीं — निवारण समय-सीमा राज्य श्रम आदेश और जिला गर्मी अलर्ट के अनुसार बदलती है।',
      },
    },
  },
  missing_drinking_water: {
    key: 'missing_drinking_water',
    en: 'Missing or Unusable Drinking Water / ORS',
    hi: 'पीने के पानी / ORS की कमी या खराब व्यवस्था',
    plainSummary: {
      en: 'No cool, clean drinking water, empty public piyau/water kiosk, or missing ORS at a public worksite or civic facility.',
      hi: 'सार्वजनिक कार्यस्थल या नागरिक सुविधा में साफ-ठंडा पानी, प्याऊ या ORS न होना।',
    },
    primaryAuthorityType: 'dual',
    defaultTier: 'local_body',
    feeStatus: {
      amount: null,
      note: {
        en: 'Not confirmed — verify current filing requirements on the municipal or labour grievance portal.',
        hi: 'पुष्टि नहीं — नगर निगम या श्रम शिकायत पोर्टल पर वर्तमान नियम देखें।',
      },
    },
    deadlineStatus: {
      days: null,
      note: {
        en: 'Not confirmed — municipal charters and labour rules set separate timelines by city/state.',
        hi: 'पुष्टि नहीं — नगर चार्टर और श्रम नियम शहर/राज्य के अनुसार अलग समय-सीमा तय करते हैं।',
      },
    },
  },
  missing_shade_rest: {
    key: 'missing_shade_rest',
    en: 'Lack of Shade, Cooling Space, or Rest Area',
    hi: 'छाया, ठंडी जगह या विश्राम स्थल की कमी',
    plainSummary: {
      en: 'Outdoor workers, street vendors, or public queues left without shade nets, canopies, seating, or ventilation.',
      hi: 'बाहरी कामगारों, रेहड़ी-पटरी वालों या सार्वजनिक कतारों के लिए छाया, पंखे या विश्राम स्थान का न होना।',
    },
    primaryAuthorityType: 'dual',
    defaultTier: 'local_body',
    feeStatus: {
      amount: null,
      note: {
        en: 'Not confirmed — check the target municipal or labour authority portal before paying any amount.',
        hi: 'पुष्टि नहीं — कोई भी राशि देने से पहले संबंधित आधिकारिक पोर्टल पर जाँचें।',
      },
    },
    deadlineStatus: {
      days: null,
      note: {
        en: 'Not confirmed — confirm local escalation SLA with the municipal ward or district labour desk.',
        hi: 'पुष्टि नहीं — स्थानीय वार्ड या जिला श्रम कार्यालय से समय-सीमा की पुष्टि करें।',
      },
    },
  },
  heat_facility_gap: {
    key: 'heat_facility_gap',
    en: 'Closed, Broken, or Inaccessible Heat-Relief Facility',
    hi: 'बंद, खराब या असुगम गर्मी-राहत सुविधा',
    plainSummary: {
      en: 'A public cooling centre, transit/bus shelter, public toilet water line, or clinic waiting area lacks water, fans, lighting, or step-free access.',
      hi: 'कूलिंग सेंटर, बस शेल्टर, सार्वजनिक शौचालय में पानी या क्लिनिक प्रतीक्षा क्षेत्र में पंखे/रैंप/सुविधा की कमी।',
    },
    primaryAuthorityType: 'municipal',
    defaultTier: 'local_body',
    feeStatus: {
      amount: null,
      note: {
        en: 'Not confirmed — verify on your local municipal corporation/ULB grievance portal.',
        hi: 'पुष्टि नहीं — स्थानीय नगर निगम/निकाय शिकायत पोर्टल पर नियम देखें।',
      },
    },
    deadlineStatus: {
      days: null,
      note: {
        en: 'Not confirmed — local public service timelines differ across municipalities.',
        hi: 'पुष्टि नहीं — स्थानीय निकायों में सेवा समय-सीमा भिन्न होती है।',
      },
    },
  },
  sanitation_heat_exposure: {
    key: 'sanitation_heat_exposure',
    en: 'Sanitation / Public-Works Heat Safety & PPE Gap',
    hi: 'सफाई / लोक-निर्माण गर्मी सुरक्षा और PPE की कमी',
    plainSummary: {
      en: 'Municipal sanitation, waste, drain, or road-repair workers working in extreme heat without hydration access, protective gear, or shift adjustments.',
      hi: 'सफाई, कचरा या सड़क कार्य कर्मियों को तेज़ गर्मी में पानी, सुरक्षा उपकरण या शिफ्ट राहत न मिलना।',
    },
    primaryAuthorityType: 'dual',
    defaultTier: 'local_body',
    feeStatus: {
      amount: null,
      note: {
        en: 'Not confirmed — verify applicable rules via the municipal body or state labour portal.',
        hi: 'पुष्टि नहीं — नगर निकाय या राज्य श्रम पोर्टल से नियम सत्यापित करें।',
      },
    },
    deadlineStatus: {
      days: null,
      note: {
        en: 'Not confirmed — confirm local departmental redressal timelines with the issuing office.',
        hi: 'पुष्टि नहीं — संबंधित विभाग से निवारण समय-सीमा की पुष्टि करें।',
      },
    },
  },
  retaliation_wage_risk: {
    key: 'retaliation_wage_risk',
    en: 'Wage Cut, Forced Heat Work, or Fear of Retaliation',
    hi: 'वेतन कटौती, जबरदस्ती गर्मी में काम या प्रतिशोध का डर',
    plainSummary: {
      en: 'Pay deducted for taking heat-safety rest breaks, threats for asking for water/shade, or fear of job loss when complaining.',
      hi: 'विश्राम लेने पर वेतन काटना, पानी/छाया माँगने पर धमकी या शिकायत करने पर काम खोने का डर।',
    },
    primaryAuthorityType: 'labour',
    defaultTier: 'state',
    feeStatus: {
      amount: null,
      note: {
        en: 'Not confirmed — verify current filing details directly on official state labour or MoLE portals.',
        hi: 'पुष्टि नहीं — राज्य श्रम या श्रम मंत्रालय पोर्टल पर सीधे नियम जाँचें।',
      },
    },
    deadlineStatus: {
      days: null,
      note: {
        en: 'Not confirmed — statutory wage/grievance windows depend on the applicable labour statute and jurisdiction.',
        hi: 'पुष्टि नहीं — कानूनी समय-सीमा लागू श्रम कानून और राज्य के अनुसार बदलती है।',
      },
    },
  },
});

export const WORKER_SETTINGS = Object.freeze({
  construction_site: {
    key: 'construction_site',
    en: 'Construction / Infrastructure Site (BOCW)',
    hi: 'निर्माण / बुनियादी ढाँचा स्थल (BOCW)',
    note: {
      en: 'State Labour Office inspects site conditions; State BOCW Welfare Boards handle registered construction-worker welfare benefits.',
      hi: 'राज्य श्रम कार्यालय साइट निरीक्षण करता है; पंजीकृत निर्माण श्रमिक कल्याण के लिए राज्य BOCW बोर्ड संपर्क करें।',
    },
  },
  municipal_sanitation: {
    key: 'municipal_sanitation',
    en: 'Municipal Sanitation / Public Works / Road Crew',
    hi: 'नगर सफाई / लोक-निर्माण / सड़क कार्य दल',
    note: {
      en: 'File facility/shift issues with the Municipal/ULB engineering or health wing; file workplace rights/wage issues with Labour.',
      hi: 'सुविधा/शिफ्ट मुद्दों के लिए नगर निकाय से और कार्य-अधिकार/वेतन मुद्दों के लिए श्रम विभाग से संपर्क करें।',
    },
  },
  factory_industrial: {
    key: 'factory_industrial',
    en: 'Factory / Workshop / Warehouse / Heat-Generating Unit',
    hi: 'कारखाना / वर्कशॉप / गोदाम / औद्योगिक इकाई',
    note: {
      en: 'Contact the State Labour / Factories Directorate (DGFASLI publishes national industrial safety guidance).',
      hi: 'राज्य श्रम / कारखाना निदेशालय से संपर्क करें (DGFASLI राष्ट्रीय औद्योगिक सुरक्षा मार्गदर्शन प्रकाशित करता है)।',
    },
  },
  unorganised_gig: {
    key: 'unorganised_gig',
    en: 'Gig / Delivery / Street Vendor / Informal Outdoor Worker',
    hi: 'गिग / डिलीवरी / रेहड़ी-पटरी / असंगठित बाहरी कामगार',
    note: {
      en: 'Use e-Shram Grievance Management System (for e-Shram issues), state labour offices, and municipal desks for public water/shade.',
      hi: 'ई-श्रम शिकायत प्रणाली, राज्य श्रम कार्यालय और सार्वजनिक पानी/छाया के लिए नगर निकाय पोर्टल का उपयोग करें।',
    },
  },
  rural_public_works: {
    key: 'rural_public_works',
    en: 'Rural Public Works / Panchayat Site (e.g., MGNREGA)',
    hi: 'ग्रामीण सार्वजनिक कार्य / पंचायत स्थल (जैसे मनरेगा)',
    note: {
      en: 'Raise worksite shade/water gaps at Gram Panchayat / Block office and verify public MGNREGA social-audit records where applicable.',
      hi: 'ग्राम पंचायत / ब्लॉक कार्यालय में पानी-छाया की कमी दर्ज कराएँ और जहाँ लागू हो, सामाजिक अंकेक्षण रिकॉर्ड देखें।',
    },
  },
  public_visitor: {
    key: 'public_visitor',
    en: 'Public Facility Visitor / Commuter / Resident',
    hi: 'सार्वजनिक सुविधा आगंतुक / यात्री / निवासी',
    note: {
      en: 'Report broken piyau, locked cooling centres, or bus-stop/clinic heat gaps to the local Municipal/ULB or District DDMA desk.',
      hi: 'खराब प्याऊ, बंद कूलिंग सेंटर या बस स्टॉप/क्लिनिक गर्मी की कमी नगर निकाय या जिला DDMA को रिपोर्ट करें।',
    },
  },
});

export const LOCAL_BODY_TYPES = Object.freeze({
  municipal_corporation: { key: 'municipal_corporation', en: 'Municipal Corporation (City)', hi: 'नगर निगम (शहर)' },
  municipality_ulb: { key: 'municipality_ulb', en: 'Municipality / Nagar Palika / Town', hi: 'नगर पालिका / कस्बा' },
  gram_panchayat: { key: 'gram_panchayat', en: 'Gram Panchayat / Rural Block', hi: 'ग्राम पंचायत / ग्रामीण ब्लॉक' },
  unsure: { key: 'unsure', en: 'Not sure which local body applies', hi: 'निश्चित नहीं कि कौन सा निकाय लागू है' },
});

export const EMERGENCY_SIGNPOST = Object.freeze({
  lastVerified: CATALOG_LAST_VERIFIED,
  sourceUrl: 'https://112.gov.in/',
  healthAdvisoryUrl: 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf',
  ndmaUrl: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
  numbers: [
    {
      code: '112',
      label: { en: 'National Emergency Response (ERSS)', hi: 'राष्ट्रीय आपातकालीन सेवा (ERSS)' },
      url: 'https://112.gov.in/',
    },
    {
      code: '108',
      label: { en: 'Ambulance / Medical Emergency (check state availability)', hi: 'एम्बुलेंस / चिकित्सा आपातकाल (राज्य उपलब्धता जाँचें)' },
      url: 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf',
    },
  ],
  warningSigns: {
    en: [
      'Fainting, dizziness, confusion, slurred speech, or seizures',
      'Hot, dry, flushed skin or very high body temperature',
      'Severe headache, nausea, vomiting, or rapid weak pulse',
      'Heavy sweating turning cold/clammy with extreme weakness',
    ],
    hi: [
      'बेहोशी, चक्कर आना, भ्रम, बोलने में दिक्कत या दौरे पड़ना',
      'गर्म, सूखी, लाल त्वचा या शरीर का बहुत अधिक तापमान',
      'तेज़ सिरदर्द, जी मिचलाना, उल्टी या तेज़ कमज़ोर नाड़ी',
      'अधिक पसीना आकर त्वचा का ठंडा पड़ना और अत्यधिक कमज़ोरी',
    ],
  },
  immediateSteps: {
    en: [
      'Call 112 or 108 first — do not wait to file a grievance during a medical emergency.',
      'Move the person to shade or a cooler area and loosen tight clothing.',
      'Apply cool wet cloths / fanning and give sips of clean water or ORS only if fully conscious and able to swallow.',
      'Keep the person supervised until medical professionals take over.',
    ],
    hi: [
      'चिकित्सा आपातकाल में शिकायत का इंतज़ार न करें — सबसे पहले 112 या 108 पर कॉल करें।',
      'व्यक्ति को छाया या ठंडी जगह ले जाएँ और तंग कपड़े ढीले करें।',
      'गीले ठंडे कपड़े से पोंछें/हवा करें; यदि व्यक्ति पूरी तरह होश में हो तभी पानी या ORS के घूँट दें।',
      'चिकित्सा सहायता आने तक व्यक्ति को अकेला न छोड़ें।',
    ],
  },
});

export const VERIFIED_NATIONAL_RESOURCES = Object.freeze([
  {
    id: 'res-ndma-heat',
    title: { en: 'NDMA Heat Wave Guidelines & Portal', hi: 'NDMA हीट वेव दिशा-निर्देश एवं पोर्टल' },
    authority: 'National Disaster Management Authority (NDMA)',
    tier: 'central',
    geography: 'All India',
    url: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Official national heatwave preparedness, Heat Action Plan references, and public precautions.',
      hi: 'राष्ट्रीय हीट वेव तैयारी, हीट एक्शन प्लान संदर्भ और सार्वजनिक सावधानियाँ।',
    },
  },
  {
    id: 'res-ndma-sachet',
    title: { en: 'NDMA SACHET Alert Portal', hi: 'NDMA SACHET अलर्ट पोर्टल' },
    authority: 'National Disaster Management Authority (NDMA)',
    tier: 'central',
    geography: 'All India',
    url: 'https://sachet.ndma.gov.in/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 30,
    summary: {
      en: 'Official public portal for disaster and weather alerts issued by authorised agencies. (Check live alerts directly — not integrated here.)',
      hi: 'सरकारी एजेंसियों द्वारा जारी आपदा व मौसम अलर्ट के लिए आधिकारिक पोर्टल। (यहाँ लाइव डेटा नहीं जुड़ता — सीधे पोर्टल पर देखें।)',
    },
  },
  {
    id: 'res-imd-nowcast',
    title: { en: 'IMD District-Wise Weather & Heat Nowcast', hi: 'IMD जिला-वार मौसम और गर्मी पूर्वानुमान' },
    authority: 'India Meteorological Department (IMD)',
    tier: 'central',
    geography: 'All India (Districts)',
    url: 'https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 30,
    summary: {
      en: 'Check official district-level weather warnings before documenting peak-heat alert days.',
      hi: 'गर्मी अलर्ट वाले दिनों के संदर्भ के लिए आधिकारिक जिला-वार मौसम चेतावनी देखें।',
    },
  },
  {
    id: 'res-ncdc-heat-pdf',
    title: { en: 'NCDC / MoHFW National Heat Health Advisory (PDF)', hi: 'NCDC / MoHFW राष्ट्रीय गर्मी स्वास्थ्य सलाह (PDF)' },
    authority: 'NCDC, Ministry of Health & Family Welfare',
    tier: 'central',
    geography: 'All India',
    url: 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'National public health advisory covering heat-related illness signs, prevention, and basic response guidance.',
      hi: 'गर्मी से होने वाली बीमारी के लक्षण, रोकथाम और प्राथमिक देखभाल पर राष्ट्रीय स्वास्थ्य सलाह।',
    },
  },
  {
    id: 'res-dgfasli',
    title: { en: 'DGFASLI Occupational Safety & Health Portal', hi: 'DGFASLI व्यावसायिक सुरक्षा एवं स्वास्थ्य पोर्टल' },
    authority: 'Directorate General Factory Advice Service & Labour Institutes',
    tier: 'central',
    geography: 'All India (Industrial / Factory)',
    url: 'https://dgfasli.gov.in/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'National technical guidance on workplace safety, ventilation, hydration, and heat-stress management in factories and docks.',
      hi: 'कारखानों और गोदियों में सुरक्षा, वेंटिलेशन, पेयजल और गर्मी-तनाव प्रबंधन पर तकनीकी मार्गदर्शन।',
    },
  },
  {
    id: 'res-clc-directory',
    title: { en: 'CLC State Labour Departments Directory', hi: 'CLC राज्य श्रम विभाग निर्देशिका' },
    authority: 'Chief Labour Commissioner (Central)',
    tier: 'central',
    geography: 'All States & UTs',
    url: 'https://clc.gov.in/state-labour-departments/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Authoritative directory to locate your State/UT Labour Department website and regional office contacts.',
      hi: 'अपने राज्य/केंद्र शासित प्रदेश के श्रम विभाग की वेबसाइट और क्षेत्रीय कार्यालय खोजने की आधिकारिक निर्देशिका।',
    },
  },
  {
    id: 'res-mole-samadhan',
    title: { en: 'MoLE SAMADHAN State Routing Portal', hi: 'श्रम मंत्रालय SAMADHAN पोर्टल (राज्य मार्ग)' },
    authority: 'Ministry of Labour & Employment (MoLE)',
    tier: 'central',
    geography: 'All India (State-routed)',
    url: 'https://apps.labour.gov.in/state-samadhan/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Central entry point listing state-wise SAMADHAN/labour grievance portals.',
      hi: 'राज्य-वार SAMADHAN / श्रम शिकायत पोर्टलों की केंद्रीय सूची।',
    },
  },
  {
    id: 'res-mole-bocw',
    title: { en: 'MoLE BOCW Welfare Board Portal', hi: 'श्रम मंत्रालय BOCW कल्याण बोर्ड पोर्टल' },
    authority: 'Ministry of Labour & Employment (MoLE)',
    tier: 'central',
    geography: 'All India (Construction Workers)',
    url: 'https://apps.labour.gov.in/bocw/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Information hub for Building & Other Construction Workers (BOCW) welfare boards.',
      hi: 'भवन एवं अन्य निर्माण श्रमिक कल्याण बोर्ड (BOCW) से जुड़ी जानकारी का पोर्टल।',
    },
  },
  {
    id: 'res-eshram-gms',
    title: { en: 'e-Shram Grievance Management System', hi: 'ई-श्रम शिकायत प्रबंधन प्रणाली' },
    authority: 'Ministry of Labour & Employment (e-Shram)',
    tier: 'central',
    geography: 'All India (Unorganised Workers)',
    url: 'https://gms.eshram.gov.in/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Official portal for unorganised-worker e-Shram grievances and updates.',
      hi: 'असंगठित कामगारों की ई-श्रम संबंधी शिकायतों के लिए आधिकारिक पोर्टल।',
    },
  },
  {
    id: 'res-mole-grievance',
    title: { en: 'Ministry of Labour Grievance Redressal', hi: 'श्रम मंत्रालय शिकायत निवारण पृष्ठ' },
    authority: 'Ministry of Labour & Employment (MoLE)',
    tier: 'central',
    geography: 'All India',
    url: 'https://labour.gov.in/grievance-redressal',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Overview of official grievance channels under the Ministry of Labour & Employment.',
      hi: 'श्रम और रोजगार मंत्रालय के अंतर्गत आधिकारिक शिकायत माध्यमों का विवरण।',
    },
  },
  {
    id: 'res-cpgrams',
    title: { en: 'CPGRAMS Central Public Grievance Portal', hi: 'CPGRAMS केंद्रीय लोक शिकायत पोर्टल' },
    authority: 'DARPG, Government of India',
    tier: 'central',
    geography: 'All India (Central / Escalation)',
    url: 'https://pgportal.gov.in/',
    lastVerified: '2026-12-25',
    maxAgeDays: 90,
    summary: {
      en: 'National public grievance portal for central ministries and routed escalations (do not assume instant resolution).',
      hi: 'केंद्रीय मंत्रालयों और आगे भेजी गई शिकायतों के लिए राष्ट्रीय लोक शिकायत पोर्टल।',
    },
  },
  {
    id: 'res-indiacode',
    title: { en: 'India Code — Official Acts & Rules Repository', hi: 'इंडिया कोड — आधिकारिक अधिनियम और नियम' },
    authority: 'Ministry of Law & Justice',
    tier: 'central',
    geography: 'All India',
    url: 'https://indiacode.gov.in/',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Look up current central and state labour/safety statutes directly rather than relying on summaries.',
      hi: 'सारांश पर निर्भर रहने के बजाय लागू केंद्रीय व राज्य श्रम/सुरक्षा कानून सीधे यहाँ देखें।',
    },
  },
  {
    id: 'res-mgnrega-audit',
    title: { en: 'MGNREGA Social Audit Reports Portal', hi: 'मनरेगा सामाजिक अंकेक्षण रिपोर्ट पोर्टल' },
    authority: 'Ministry of Rural Development',
    tier: 'central',
    geography: 'All India (Rural Works)',
    url: 'https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    summary: {
      en: 'Public portal for rural works social audit records where worksite facility gaps may be reviewed.',
      hi: 'ग्रामीण कार्य स्थलों की सामाजिक अंकेक्षण रिपोर्ट देखने के लिए आधिकारिक पोर्टल।',
    },
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    stateCode: 'DL',
    stateName: 'NCT of Delhi',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Labour Department, Govt. of NCT of Delhi / DBOCWWB',
    municipalAuthority: 'MCD / NDMC / DCB & Delhi Jal Board (DJB)',
    districtAuthority: 'District Disaster Management Authority (DDMA Delhi)',
    links: [
      { label: 'Delhi DDMA Portal', authority: 'DDMA Delhi', tier: 'state', kind: 'disaster', url: 'https://ddma.delhi.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Delhi Labour Department', authority: 'Labour Dept, Delhi', tier: 'state', kind: 'labour', url: 'https://labour.delhi.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Delhi BOCW Welfare Board', authority: 'DBOCWWB', tier: 'state', kind: 'bocw', url: 'https://bocw.delhi.gov.in/bocw/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Delhi Jal Board Grievance', authority: 'DJB', tier: 'local_body', kind: 'water', url: 'https://delhijalboard.delhi.gov.in/grievance', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'MCD Online Civic Portal', authority: 'MCD', tier: 'local_body', kind: 'municipal', url: 'https://mcdonline.nic.in/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Site supervisor / ward desk or DJB/MCD → District DDMA or District Labour Office → Delhi Labour Dept / DBOCWWB → MoLE SAMADHAN / CPGRAMS.',
      hi: 'साइट पर्यवेक्षक / वार्ड डेस्क या DJB/MCD → जिला DDMA या जिला श्रम कार्यालय → दिल्ली श्रम विभाग / DBOCWWB → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'MH',
    stateName: 'Maharashtra',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Maharashtra Labour Department (Mahakamgar)',
    municipalAuthority: 'Local Municipal Corporation / ULB (e.g., NMC Nagpur)',
    districtAuthority: 'District Collectorate / DDMA',
    links: [
      { label: 'Maharashtra Labour Dept (Mahakamgar)', authority: 'Labour Dept, MH', tier: 'state', kind: 'labour', url: 'https://mahakamgar.maharashtra.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Maharashtra State Grievance Portal', authority: 'Govt. of Maharashtra', tier: 'state', kind: 'grievance', url: 'https://grievances.maharashtra.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Aaple Sarkar Citizen Portal', authority: 'Govt. of Maharashtra', tier: 'state', kind: 'municipal', url: 'https://aaplesarkar.mahaonline.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Nagpur Municipal Corporation (NMC)', authority: 'NMC Nagpur', tier: 'local_body', kind: 'municipal', url: 'https://www.nmcnagpur.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Municipal ward office / site supervisor → District Labour Officer or DDMA → Mahakamgar / State Grievance Portal → MoLE SAMADHAN / CPGRAMS.',
      hi: 'नगर वार्ड कार्यालय / पर्यवेक्षक → जिला श्रम अधिकारी या DDMA → महाकामगार / राज्य शिकायत पोर्टल → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'UP Labour Dept (confirm district portal via CLC Directory)',
    municipalAuthority: 'Nagar Nigam / ULB (e-NagarSewa)',
    districtAuthority: 'District Magistrate / DDMA (e.g., Lucknow DDMA)',
    links: [
      { label: 'UP JanSunwai (IGRS) Grievance Portal', authority: 'Govt. of UP', tier: 'state', kind: 'grievance', url: 'https://jansunwai.up.nic.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'UP e-NagarSewa Portal', authority: 'Urban Development Dept, UP', tier: 'state', kind: 'municipal', url: 'https://e-nagarsewaup.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Lucknow DDMA Portal', authority: 'Lucknow DDMA', tier: 'district', kind: 'disaster', url: 'https://lucknow.nic.in/disaster-management/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'IMD Lucknow Regional Forecast', authority: 'IMD Lucknow', tier: 'central', kind: 'disaster', url: 'https://mausam.imd.gov.in/lucknow/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Municipal zonal office / e-NagarSewa → District DDMA or District Labour Office → JanSunwai (IGRS) → MoLE SAMADHAN / CPGRAMS.',
      hi: 'नगर ज़ोनल कार्यालय / ई-नगरसेवा → जिला DDMA या श्रम कार्यालय → जनसुनवाई (IGRS) → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'GJ',
    stateName: 'Gujarat',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Gujarat Labour Dept (via CLC Directory) / BOCWWB Gujarat',
    municipalAuthority: 'Municipal Corporation / ULB (e.g., AMC Ahmedabad)',
    districtAuthority: 'District Collectorate / DDMA',
    links: [
      { label: 'Gujarat BOCW Welfare Board', authority: 'BOCWWB Gujarat', tier: 'state', kind: 'bocw', url: 'https://bocwwb.gujarat.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Ahmedabad Municipal Corporation (AMC)', authority: 'AMC', tier: 'local_body', kind: 'municipal', url: 'https://ahmedabadcity.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Ward civic centre / site supervisor → City Disaster Cell or Collectorate → BOCWWB / State Labour (via CLC) → MoLE SAMADHAN / CPGRAMS.',
      hi: 'वार्ड नागरिक केंद्र / पर्यवेक्षक → शहर आपदा सेल या कलेक्ट्रेट → BOCWWB / राज्य श्रम (CLC के माध्यम से) → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'KA',
    stateName: 'Karnataka',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Karnataka Labour Dept (via CLC) / KBOCWWB',
    municipalAuthority: 'BBMP / Local ULB & BWSSB (Bengaluru water)',
    districtAuthority: 'District Administration / DDMA',
    links: [
      { label: 'Karnataka BOCW Welfare Board', authority: 'KBOCWWB', tier: 'state', kind: 'bocw', url: 'https://karbocwwb.karnataka.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Karnataka IPGRS Public Grievance', authority: 'Govt. of Karnataka', tier: 'state', kind: 'grievance', url: 'https://ipgrs.karnataka.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'BBMP Civic Portal (Bengaluru)', authority: 'BBMP', tier: 'local_body', kind: 'municipal', url: 'https://bbmp.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'BWSSB Water Helpline', authority: 'BWSSB', tier: 'local_body', kind: 'water', url: 'https://bwssb.karnataka.gov.in/helpline', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'BWSSB / BBMP / ULB desk → District DDMA or Labour Officer → IPGRS / KBOCWWB → MoLE SAMADHAN / CPGRAMS.',
      hi: 'BWSSB / BBMP / स्थानीय निकाय → जिला DDMA या श्रम अधिकारी → IPGRS / KBOCWWB → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Tamil Nadu Labour Dept (verify latest portal via CLC Directory)',
    municipalAuthority: 'GCC / Local ULB & CMWSSB (Chennai water)',
    districtAuthority: 'District Collectorate / DDMA',
    links: [
      { label: 'TN CM Special Cell Grievance', authority: 'Govt. of Tamil Nadu', tier: 'state', kind: 'grievance', url: 'https://cmcell.tn.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Greater Chennai Corporation (GCC)', authority: 'GCC', tier: 'local_body', kind: 'municipal', url: 'https://chennaicorporation.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'GCC Public Grievance Redressal', authority: 'GCC', tier: 'local_body', kind: 'municipal', url: 'https://erp.chennaicorporation.gov.in/pgr/', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'CMWSSB Water Grievance', authority: 'CMWSSB', tier: 'local_body', kind: 'water', url: 'https://cmwssb.tn.gov.in/grievance', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'CMWSSB / GCC / ULB desk → District Collectorate or Labour Office → CM Special Cell → MoLE SAMADHAN / CPGRAMS.',
      hi: 'CMWSSB / GCC / स्थानीय निकाय → जिला कलेक्ट्रेट या श्रम कार्यालय → CM स्पेशल सेल → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'OD',
    stateName: 'Odisha',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Odisha Labour Dept (verify latest portal via CLC Directory)',
    municipalAuthority: 'Municipality / ULB / Gram Panchayat (Jal Chhatra)',
    districtAuthority: 'District Administration / DDMA',
    links: [
      { label: 'Dhenkanal Heat Wave Action Plan (p. 20)', authority: 'Dhenkanal DDMA', tier: 'district', kind: 'disaster', url: 'https://dhenkanal.odisha.gov.in/sites/default/files/2023-06/2023041943.pdf#page=20', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Sambalpur Disaster Management Directory', authority: 'Sambalpur DDMA', tier: 'district', kind: 'disaster', url: 'https://sambalpur.odisha.gov.in/en/directory/disaster-management', lastVerified: CATALOG_LAST_VERIFIED },
      { label: 'Odisha Health & Family Welfare', authority: 'Health Dept, Odisha', tier: 'state', kind: 'health', url: 'https://health.odisha.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Ward / Panchayat office → District Administration / DDMA or Labour Office → State Portal → MoLE SAMADHAN / CPGRAMS.',
      hi: 'वार्ड / पंचायत कार्यालय → जिला प्रशासन / DDMA या श्रम कार्यालय → राज्य पोर्टल → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'HR',
    stateName: 'Haryana',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Haryana Labour Department',
    municipalAuthority: 'Municipal Corporation / ULB / Gram Panchayat',
    districtAuthority: 'District Magistrate / DDMA',
    links: [
      { label: 'Haryana Labour Department', authority: 'Labour Dept, Haryana', tier: 'state', kind: 'labour', url: 'https://hrylabour.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Local ULB / site supervisor → District Labour Officer or DDMA → Haryana Labour Dept → MoLE SAMADHAN / CPGRAMS.',
      hi: 'स्थानीय निकाय / पर्यवेक्षक → जिला श्रम अधिकारी या DDMA → हरियाणा श्रम विभाग → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'BR',
    stateName: 'Bihar',
    lastVerified: CATALOG_LAST_VERIFIED,
    labourAuthority: 'Bihar Labour Dept (via CLC) / Bihar BOCW Welfare Board',
    municipalAuthority: 'Local Municipal Corporation / ULB / Gram Panchayat',
    districtAuthority: 'District Magistrate / DDMA',
    links: [
      { label: 'Bihar BOCW Welfare Board', authority: 'BBOCWWB', tier: 'state', kind: 'bocw', url: 'https://bocw.bihar.gov.in/', lastVerified: CATALOG_LAST_VERIFIED },
    ],
    escalationNote: {
      en: 'Ward / Panchayat office → District Labour Office or DDMA → BBOCWWB / State Labour (via CLC) → MoLE SAMADHAN / CPGRAMS.',
      hi: 'वार्ड / पंचायत कार्यालय → जिला श्रम कार्यालय या DDMA → BBOCWWB / राज्य श्रम (CLC) → MoLE SAMADHAN / CPGRAMS।',
    },
  },
]);

export const EVIDENCE_CHECKLISTS = Object.freeze({
  unsafe_work_hours: [
    { id: 'uwh-1', required: true, label: { en: 'Date, time window, and general area/ward where peak-heat work occurred', hi: 'तारीख, समय और सामान्य क्षेत्र/वार्ड जहाँ तेज़ गर्मी में काम हुआ' } },
    { id: 'uwh-2', required: true, label: { en: 'Reference to official IMD/DDMA heat warning for that date (screenshot/link if public)', hi: 'उस दिन की आधिकारिक IMD/DDMA गर्मी चेतावनी का संदर्भ' } },
    { id: 'uwh-3', required: false, label: { en: 'Type of work (e.g., road repair, construction, sanitation) without naming private individuals', hi: 'काम का प्रकार (सड़क, निर्माण, सफाई) बिना किसी व्यक्ति का निजी नाम लिखे' } },
    { id: 'uwh-4', required: false, label: { en: 'Copy of any public site notice or work-timing order if posted publicly', hi: 'यदि कोई सार्वजनिक समय-आदेश या नोटिस लगा हो तो उसकी प्रति' } },
  ],
  missing_drinking_water: [
    { id: 'mdw-1', required: true, label: { en: 'Location landmark / ward number of the empty or broken water point', hi: 'खाली या खराब पेयजल बिंदु का लैंडमार्क / वार्ड नंबर' } },
    { id: 'mdw-2', required: true, label: { en: 'Date & approximate time you checked the facility', hi: 'जाँच की तारीख और अनुमानित समय' } },
    { id: 'mdw-3', required: false, label: { en: 'Non-identifying photo of the dry tap/empty dispenser (avoid capturing faces)', hi: 'सूखे नल/खाली टैंक की फोटो (लोगों के चेहरे न आएँ)' } },
    { id: 'mdw-4', required: false, label: { en: 'Previous complaint/ticket reference (keep masked in public notes)', hi: 'पुरानी शिकायत संदर्भ संख्या (सार्वजनिक नोट में छिपाकर रखें)' } },
  ],
  missing_shade_rest: [
    { id: 'msr-1', required: true, label: { en: 'Site or public queue location (landmark, ward, or facility name)', hi: 'स्थल या सार्वजनिक कतार का स्थान (लैंडमार्क, वार्ड या सुविधा का नाम)' } },
    { id: 'msr-2', required: true, label: { en: 'Date, time of peak sun exposure, and approximate duration without shade', hi: 'तारीख, तेज़ धूप का समय और बिना छाया के अनुमानित अवधि' } },
    { id: 'msr-3', required: false, label: { en: 'Photo of the exposed waiting/work area with bystanders blurred/excluded', hi: 'खुले स्थान की फोटो जिसमें लोगों की पहचान न दिखे' } },
  ],
  heat_facility_gap: [
    { id: 'hfg-1', required: true, label: { en: 'Official facility name / ward (cooling centre, bus shelter, clinic, toilet)', hi: 'सुविधा का नाम / वार्ड (कूलिंग सेंटर, बस शेल्टर, क्लिनिक, शौचालय)' } },
    { id: 'hfg-2', required: true, label: { en: 'Specific gap (locked door, broken fan/cooler, no water, blocked ramp)', hi: 'सटीक कमी (ताला बंद, पंखा/कूलर खराब, पानी नहीं, रैंप अवरुद्ध)' } },
    { id: 'hfg-3', required: false, label: { en: 'Displayed operating-hours board photo (if present and outdated)', hi: 'लगे हुए समय-बोर्ड की फोटो (यदि पुराना या गलत हो)' } },
    { id: 'hfg-4', required: false, label: { en: 'Accessibility impact note (e.g., wheelchair, senior citizen, child access)', hi: 'सुगम्यता प्रभाव (जैसे व्हीलचेयर, बुज़ुर्ग या बच्चों की पहुँच)' } },
  ],
  sanitation_heat_exposure: [
    { id: 'she-1', required: true, label: { en: 'Ward/zone and shift time when exposure occurred', hi: 'वार्ड/ज़ोन और शिफ्ट का समय' } },
    { id: 'she-2', required: true, label: { en: 'Missing safeguard (water access, shade stop, ORS, shift break, protective gear)', hi: 'कमी का विवरण (पानी, छाया, ORS, विश्राम, सुरक्षा उपकरण)' } },
    { id: 'she-3', required: false, label: { en: 'Contractor or municipal department name (never store personal supervisor phones here)', hi: 'ठेकेदार या नगर विभाग का नाम (यहाँ निजी फोन नंबर न रखें)' } },
  ],
  retaliation_wage_risk: [
    { id: 'rwr-1', required: true, label: { en: 'Neutral factual log: dates, shift hours, and policy/break requested', hi: 'तथ्यात्मक विवरण: तारीख, शिफ्ट समय और माँगी गई राहत/विश्राम' } },
    { id: 'rwr-2', required: false, label: { en: 'Pay slip or wage discrepancy summary (store originals safely offline, NOT in this browser)', hi: 'वेतन पर्ची/कटौती सारांश (मूल दस्तावेज़ सुरक्षित ऑफलाइन रखें, यहाँ अपलोड न करें)' } },
    { id: 'rwr-3', required: false, label: { en: 'Whether you prefer collective/union/legal-aid support before filing individually', hi: 'क्या आप व्यक्तिगत शिकायत से पहले संघ/कानूनी सहायता की मदद लेना चाहते हैं' } },
  ],
});

export const FOLLOW_UP_STAGES = Object.freeze([
  {
    step: 1,
    key: 'document_safely',
    title: { en: 'Prepare a safe factual record', hi: 'सुरक्षित तथ्यात्मक रिकॉर्ड बनाएँ' },
    detail: {
      en: 'Write down what is missing, date/time, ward/landmark, and any official heat alert. Keep Aadhaar, phone numbers, bank details, and worker faces out of shared notes.',
      hi: 'क्या कमी है, तारीख/समय, वार्ड/लैंडमार्क और आधिकारिक अलर्ट नोट करें। साझा नोट में आधार, फोन, बैंक विवरण या चेहरे न रखें।',
    },
  },
  {
    step: 2,
    key: 'initial_authority',
    title: { en: 'Submit on the official primary portal', hi: 'आधिकारिक प्राथमिक पोर्टल पर दर्ज करें' },
    detail: {
      en: 'Use the jurisdiction-matched Labour, Municipal/ULB, or Water desk listed above. Save the official acknowledgement number securely offline.',
      hi: 'ऊपर दिखाए गए संबंधित श्रम, नगर निकाय या जल पोर्टल का उपयोग करें। आधिकारिक पावती संख्या सुरक्षित ऑफलाइन रखें।',
    },
  },
  {
    step: 3,
    key: 'track_followup',
    title: { en: 'Follow up with neutral evidence', hi: 'निष्पक्ष साक्ष्य के साथ फॉलो-अप करें' },
    detail: {
      en: 'If no action is taken within the timeline shown on your official receipt (or if no timeline is published), reference your acknowledgement number when writing a calm follow-up.',
      hi: 'आधिकारिक पावती में दी समय-सीमा के बाद कार्रवाई न होने पर अपनी पावती संख्या का संदर्भ देते हुए संक्षिप्त फॉलो-अप करें।',
    },
  },
  {
    step: 4,
    key: 'escalate_next_tier',
    title: { en: 'Escalate to District, State, or Central portal', hi: 'जिला, राज्य या केंद्रीय पोर्टल पर बढ़ाएँ' },
    detail: {
      en: 'Escalate unresolved facility gaps to the District DDMA / Municipal Commissioner / state portal, and labour or retaliation risks to the District Labour Officer, MoLE SAMADHAN, or CPGRAMS.',
      hi: 'असुलझी सुविधा कमियाँ जिला DDMA / नगर आयुक्त / राज्य पोर्टल पर और श्रम/प्रतिशोध मामले जिला श्रम अधिकारी, MoLE SAMADHAN या CPGRAMS पर बढ़ाएँ।',
    },
  },
]);

/**
 * Combined provenance ledger:
 * - `official_reference`: real verified `.gov.in` / `.nic.in` portals
 * - `illustrative_demo`: clearly labelled synthetic edge-case fixtures (`sourceUrl: null`)
 *   demonstrating outdated, conflicting, incomplete, unavailable, and superseded handling.
 */
export const RULE_PROVENANCE_RECORDS = Object.freeze([
  {
    id: 'ref-ndma-heat-framework',
    origin: 'official_reference',
    status: 'current',
    title: { en: 'NDMA National Heat Wave Guidelines', hi: 'NDMA राष्ट्रीय हीट वेव दिशा-निर्देश' },
    authority: 'NDMA',
    tier: 'central',
    stateCode: 'ALL',
    category: 'missing_shade_rest',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    ruleVersion: 'NDMA-HW-ref',
    sourceUrl: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    fee: null,
    deadlineDays: null,
    note: {
      en: 'National advisory framework; binding orders are issued separately by State/District authorities.',
      hi: 'राष्ट्रीय सलाह फ्रेमवर्क; बाध्यकारी आदेश राज्य/जिला प्रशासन अलग से जारी करता है।',
    },
    history: [
      { version: 'NDMA-HW-ref', date: CATALOG_LAST_VERIFIED, status: 'current', summary: 'Official NDMA reference URL re-verified from repository catalog.' },
    ],
  },
  {
    id: 'ref-mole-samadhan-routing',
    origin: 'official_reference',
    status: 'current',
    title: { en: 'MoLE SAMADHAN State Labour Routing', hi: 'श्रम मंत्रालय SAMADHAN राज्य मार्ग' },
    authority: 'Ministry of Labour & Employment',
    tier: 'central',
    stateCode: 'ALL',
    category: 'unsafe_work_hours',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    ruleVersion: 'MoLE-SAMADHAN-ref',
    sourceUrl: 'https://apps.labour.gov.in/state-samadhan/',
    fee: null,
    deadlineDays: null,
    note: {
      en: 'Routes workers to state-specific labour grievance systems. Exact filing fees and timelines are not hardcoded.',
      hi: 'कामगारों को राज्य-विशिष्ट श्रम शिकायत पोर्टल तक पहुँचाता है। सटीक शुल्क और समय-सीमा यहाँ अनुमानित नहीं की गई है।',
    },
    history: [
      { version: 'MoLE-SAMADHAN-ref', date: CATALOG_LAST_VERIFIED, status: 'current', summary: 'Verified central routing hub URL.' },
    ],
  },
  {
    id: 'ref-dl-labour-bocw',
    origin: 'official_reference',
    status: 'current',
    title: { en: 'Delhi Labour Dept & DBOCWWB Reference', hi: 'दिल्ली श्रम विभाग एवं DBOCWWB संदर्भ' },
    authority: 'Labour Dept, NCT of Delhi',
    tier: 'state',
    stateCode: 'DL',
    category: 'retaliation_wage_risk',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    ruleVersion: 'DL-LAB-ref',
    sourceUrl: 'https://labour.delhi.gov.in/',
    fee: null,
    deadlineDays: null,
    note: {
      en: 'Use the official Delhi Labour portal for current seasonal heat circulars and workplace inspection details.',
      hi: 'मौसमी गर्मी परिपत्र और कार्यस्थल निरीक्षण विवरण के लिए आधिकारिक दिल्ली श्रम पोर्टल देखें।',
    },
    history: [
      { version: 'DL-LAB-ref', date: CATALOG_LAST_VERIFIED, status: 'current', summary: 'Verified Delhi Labour Dept portal link.' },
    ],
  },
  {
    id: 'ref-mh-mahakamgar',
    origin: 'official_reference',
    status: 'current',
    title: { en: 'Maharashtra Mahakamgar Portal Reference', hi: 'महाराष्ट्र महाकामगार पोर्टल संदर्भ' },
    authority: 'Labour Dept, Maharashtra',
    tier: 'state',
    stateCode: 'MH',
    category: 'sanitation_heat_exposure',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    ruleVersion: 'MH-LAB-ref',
    sourceUrl: 'https://mahakamgar.maharashtra.gov.in/',
    fee: null,
    deadlineDays: null,
    note: {
      en: 'Check latest Maharashtra heat advisories and district labour office listings directly on Mahakamgar.',
      hi: 'नवीनतम महाराष्ट्र गर्मी सलाह और जिला श्रम कार्यालय सूची सीधे महाकामगार पर देखें।',
    },
    history: [
      { version: 'MH-LAB-ref', date: CATALOG_LAST_VERIFIED, status: 'current', summary: 'Verified Mahakamgar portal link.' },
    ],
  },
  {
    id: 'ref-ncdc-health',
    origin: 'official_reference',
    status: 'current',
    title: { en: 'NCDC Heat Health Advisory (PDF)', hi: 'NCDC गर्मी स्वास्थ्य सलाह (PDF)' },
    authority: 'NCDC / MoHFW',
    tier: 'central',
    stateCode: 'ALL',
    category: 'missing_drinking_water',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 90,
    ruleVersion: 'NCDC-2026-05-13',
    sourceUrl: 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf',
    fee: null,
    deadlineDays: null,
    note: {
      en: 'Official public-health advisory covering hydration, cooling, and emergency signs.',
      hi: 'पेयजल, ठंडक और आपातकालीन लक्षणों पर आधिकारिक जन-स्वास्थ्य सलाह।',
    },
    history: [
      { version: 'NCDC-2026-05-13', date: CATALOG_LAST_VERIFIED, status: 'current', summary: 'Verified PDF reference link.' },
    ],
  },
  {
    id: 'demo-outdated-advisory',
    origin: 'illustrative_demo',
    status: 'current', // intentionally aged past maxAgeDays to exercise staleness detection
    title: { en: '[Demo] Outdated Seasonal Shift Timing Notice', hi: '[डेमो] पुराना मौसमी कार्य-समय नोटिस' },
    authority: 'Synthetic Example District Office',
    tier: 'district',
    stateCode: 'UP',
    category: 'unsafe_work_hours',
    lastVerified: '2026-03-10',
    maxAgeDays: 30,
    ruleVersion: 'DEMO-2026-03',
    sourceUrl: null,
    fee: null,
    deadlineDays: null,
    note: {
      en: 'DEMO ONLY: Shows how an entry older than its 30-day review window is automatically flagged outdated.',
      hi: 'केवल डेमो: दिखाता है कि 30 दिन की समीक्षा अवधि से पुरानी प्रविष्टि को स्वचालित रूप से "पुराना" कैसे चिह्नित किया जाता है।',
    },
    history: [
      { version: 'DEMO-2026-03', date: '2026-03-10', status: 'outdated', summary: 'Sample record exceeding 30-day freshness threshold.' },
    ],
  },
  {
    id: 'demo-conflicting-water-rule',
    origin: 'illustrative_demo',
    status: 'conflicting',
    title: { en: '[Demo] Conflicting Drinking-Water Restoral Window', hi: '[डेमो] विरोधाभासी पेयजल बहाली समय-सीमा' },
    authority: 'Synthetic Example ULB / State Memo',
    tier: 'local_body',
    stateCode: 'MH',
    category: 'missing_drinking_water',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 14,
    ruleVersion: 'DEMO-CONFLICT-v1',
    sourceUrl: null,
    fee: null,
    deadlineDays: null,
    conflictNote: {
      en: 'DEMO ONLY: Two synthetic notices disagree on water-point restoration hours. Civic Help Setu refuses to pick one and tells users to confirm with the issuing office.',
      hi: 'केवल डेमो: दो काल्पनिक नोटिस में समय-सीमा पर विरोधाभास है। यह गाइड किसी एक का अनुमान नहीं लगाती।',
    },
    note: {
      en: 'Illustrates honest conflict disclosure instead of hiding discrepancies.',
      hi: 'विसंगति छिपाने के बजाय पारदर्शी रूप से दिखाने का उदाहरण।',
    },
    history: [
      { version: 'DEMO-CONFLICT-v1', date: CATALOG_LAST_VERIFIED, status: 'conflicting', summary: 'Synthetic conflict flagged pending issuing-authority clarification.' },
    ],
  },
  {
    id: 'demo-incomplete-cooling-center',
    origin: 'illustrative_demo',
    status: 'incomplete',
    title: { en: '[Demo] Cooling Centre With Unconfirmed Hours & Ramp Status', hi: '[डेमो] अपुष्ट समय व रैंप वाला कूलिंग सेंटर' },
    authority: 'Synthetic Example Municipal Ward',
    tier: 'local_body',
    stateCode: 'GJ',
    category: 'heat_facility_gap',
    lastVerified: null,
    maxAgeDays: 14,
    ruleVersion: 'DEMO-INCOMPLETE',
    sourceUrl: null,
    fee: null,
    deadlineDays: null,
    missingFields: ['lastVerified', 'operatingHours', 'wheelchairAccess'],
    note: {
      en: 'DEMO ONLY: Demonstrates how missing verification dates, hours, or accessibility details remain explicitly unconfirmed.',
      hi: 'केवल डेमो: दिखाता है कि अनुपलब्ध सत्यापन तारीख, समय और सुगम्यता जानकारी स्पष्ट रूप से अपुष्ट रखी जाती है।',
    },
    history: [],
  },
  {
    id: 'demo-unavailable-portal',
    origin: 'illustrative_demo',
    status: 'unavailable',
    title: { en: '[Demo] Temporarily Unavailable Ward Feed', hi: '[डेमो] अस्थायी रूप से अनुपलब्ध वार्ड फ़ीड' },
    authority: 'Synthetic Example Feed',
    tier: 'district',
    stateCode: 'KA',
    category: 'sanitation_heat_exposure',
    lastVerified: CATALOG_LAST_VERIFIED,
    maxAgeDays: 14,
    ruleVersion: 'DEMO-UNAVAIL',
    sourceUrl: null,
    fee: null,
    deadlineDays: null,
    note: {
      en: 'DEMO ONLY: Live ward heat/facility status is not connected. Use verified central/state portals directly.',
      hi: 'केवल डेमो: लाइव वार्ड स्थिति जुड़ी नहीं है। सीधे आधिकारिक पोर्टल देखें।',
    },
    history: [
      { version: 'DEMO-UNAVAIL', date: CATALOG_LAST_VERIFIED, status: 'unavailable', summary: 'Upstream status feed intentionally unavailable (no live integration).' },
    ],
  },
  {
    id: 'demo-superseded-order',
    origin: 'illustrative_demo',
    status: 'superseded',
    title: { en: '[Demo] Superseded Early-Summer Rest Circular', hi: '[डेमो] निरस्त पूर्व-ग्रीष्म विश्राम परिपत्र' },
    authority: 'Synthetic Example Labour Office',
    tier: 'state',
    stateCode: 'DL',
    category: 'unsafe_work_hours',
    lastVerified: '2026-04-02',
    maxAgeDays: 30,
    ruleVersion: 'DEMO-SUP-v1',
    supersededBy: 'ref-dl-labour-bocw',
    sourceUrl: null,
    fee: null,
    deadlineDays: null,
    note: {
      en: 'DEMO ONLY: Replaced circular kept for transparency with explicit pointer to the current official reference.',
      hi: 'केवल डेमो: पुराना निरस्त परिपत्र पारदर्शिता के लिए वर्तमान आधिकारिक संदर्भ लिंक सहित दिखाया गया है।',
    },
    history: [
      { version: 'DEMO-SUP-v1', date: '2026-04-02', status: 'superseded', summary: 'Superseded by newer official labour portal reference.' },
    ],
  },
]);
