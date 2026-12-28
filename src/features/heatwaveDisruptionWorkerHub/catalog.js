/**
 * Heatwave Public Service Disruption & Worker Protection Information Hub Catalog (#6962).
 *
 * Provenance rules:
 * - `official_reference`: Reuses verified HTTPS government URLs already catalogued in Civic Help Setu.
 *   Unknown publication dates, operating hours, or shift thresholds are kept explicitly `null`
 *   ("Not confirmed — verify with issuing authority"), never fabricated.
 * - `illustrative_demo`: Clearly labeled synthetic records exercising outdated/stale, incomplete,
 *   conflicting, unavailable, and superseded rule versions. Always uses `sourceUrl: null`.
 *
 * Scope boundary: Information and navigation aid only. Not a government service, legal determination,
 * emergency dispatch system, or guarantee of outcome.
 */

export const GOVERNANCE_TIERS = Object.freeze({
  central: {
    key: 'central',
    order: 1,
    en: 'Central Government',
    hi: 'केंद्र सरकार',
    scopeNote: {
      en: 'Sets national advisories, weather alerts, model heat guidelines, worker grievance portals, and CPGRAMS routing.',
      hi: 'राष्ट्रीय सलाह, मौसम अलर्ट, मॉडल हीट दिशा-निर्देश, कामगार शिकायत पोर्टल और CPGRAMS मार्ग तय करती है।',
    },
  },
  state: {
    key: 'state',
    order: 2,
    en: 'State / UT Government',
    hi: 'राज्य / केंद्र शासित प्रदेश सरकार',
    scopeNote: {
      en: 'Issues binding state heat action plans, labour department orders, BOCW welfare rules, and utility policies.',
      hi: 'राज्य हीट एक्शन प्लान, श्रम विभाग आदेश, BOCW कल्याण नियम और उपयोगिता नीतियाँ जारी करती है।',
    },
  },
  district: {
    key: 'district',
    order: 3,
    en: 'District Administration (DM / DDMA)',
    hi: 'जिला प्रशासन (DM / DDMA)',
    scopeNote: {
      en: 'Issues local heat-alert orders, school/work timing directions, relief monitoring, and district labour inspections.',
      hi: 'स्थानीय हीट-अलर्ट आदेश, स्कूल/कार्य समय निर्देश, राहत निगरानी और जिला श्रम निरीक्षण करती है।',
    },
  },
  local_body: {
    key: 'local_body',
    order: 4,
    en: 'Local Body (ULB / Municipal / Panchayat)',
    hi: 'स्थानीय निकाय (नगर निगम / नगर पालिका / पंचायत)',
    scopeNote: {
      en: 'Operates public water points (piyau/Jal Chhatra), shaded spaces, cooling halls, sanitation shift schedules, and ward response.',
      hi: 'सार्वजनिक पेयजल केंद्र (प्याऊ/जल छत्र), छायादार स्थल, कूलिंग हॉल, सफाई कर्मी शिफ्ट और वार्ड राहत संचालित करती है।',
    },
  },
});

export const ISSUE_CATEGORIES = Object.freeze({
  water_supply: {
    key: 'water_supply',
    en: 'Drinking Water Supply & Tanker Disruption',
    hi: 'पेयजल आपूर्ति एवं टैंकर व्यवधान',
    defaultTier: 'local_body',
  },
  power_outage: {
    key: 'power_outage',
    en: 'Power / Electricity Outage Affecting Cooling',
    hi: 'कूलिंग प्रभावित करने वाली बिजली कटौती',
    defaultTier: 'state',
  },
  outdoor_work_safety: {
    key: 'outdoor_work_safety',
    en: 'Outdoor Worker Heat Safety (Shade, Water, Rest)',
    hi: 'बाहरी कामगार गर्मी सुरक्षा (छाया, पानी, विश्राम)',
    defaultTier: 'district',
  },
  wage_shift_dispute: {
    key: 'wage_shift_dispute',
    en: 'Wage Deduction, Shift Rule or Retaliation Concern',
    hi: 'वेतन कटौती, शिफ्ट नियम या प्रतिशोध चिंता',
    defaultTier: 'state',
  },
  transit_school_health: {
    key: 'transit_school_health',
    en: 'School Timing, Transit Shelter or Public Clinic Disruption',
    hi: 'स्कूल समय, ट्रांजिट शेल्टर या क्लिनिक व्यवधान',
    defaultTier: 'district',
  },
  cooling_shelter: {
    key: 'cooling_shelter',
    en: 'Closed, Unverified or Inaccessible Cooling Centre',
    hi: 'बंद, अपुष्ट या असुगम कूलिंग सेंटर',
    defaultTier: 'local_body',
  },
});

export const USER_ROLES = Object.freeze({
  resident: { key: 'resident', en: 'Resident / Household', hi: 'निवासी / परिवार' },
  outdoor_worker: {
    key: 'outdoor_worker',
    en: 'Outdoor / Construction / Gig / Sanitation Worker',
    hi: 'बाहरी / निर्माण / गिग / सफाई कामगार',
  },
  employer_supervisor: {
    key: 'employer_supervisor',
    en: 'Employer / Site Supervisor / Contractor',
    hi: 'नियोक्ता / साइट पर्यवेक्षक / ठेकेदार',
  },
  community_volunteer: {
    key: 'community_volunteer',
    en: 'Community Helper / Union / Ward Volunteer',
    hi: 'सामुदायिक सहायक / संघ / वार्ड स्वयंसेवक',
  },
});

export const LOCAL_BODY_TYPES = Object.freeze({
  municipal_corporation: { key: 'municipal_corporation', en: 'Municipal Corporation (Metro / Large City)', hi: 'नगर निगम (बड़ा शहर)' },
  municipality_ulb: { key: 'municipality_ulb', en: 'Municipality / Nagar Palika / Town', hi: 'नगर पालिका / कस्बा' },
  gram_panchayat: { key: 'gram_panchayat', en: 'Gram Panchayat / Rural Block', hi: 'ग्राम पंचायत / ग्रामीण ब्लॉक' },
  unsure: { key: 'unsure', en: 'Not sure which local body applies', hi: 'निश्चित नहीं कि कौन सा स्थानीय निकाय लागू है' },
});

export const NATIONAL_OFFICIAL_LINKS = Object.freeze([
  {
    id: 'ndma-heat',
    label: { en: 'NDMA Heat Wave Guidelines & Hub', hi: 'NDMA हीट वेव दिशा-निर्देश एवं पोर्टल' },
    authority: 'National Disaster Management Authority (NDMA)',
    tier: 'central',
    geography: 'All India',
    ruleVersion: 'NDMA-HW-ref',
    url: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    lastVerified: '2026-12-26',
  },
  {
    id: 'ndma-sachet',
    label: { en: 'NDMA SACHET Official Alert Portal', hi: 'NDMA SACHET आधिकारिक अलर्ट पोर्टल' },
    authority: 'National Disaster Management Authority (NDMA)',
    tier: 'central',
    geography: 'All India',
    ruleVersion: 'SACHET-live-portal',
    url: 'https://sachet.ndma.gov.in/',
    lastVerified: '2026-12-26',
  },
  {
    id: 'imd-nowcast',
    label: { en: 'IMD District-Wise Weather & Heat Nowcast', hi: 'IMD जिला-वार मौसम एवं गर्मी पूर्वानुमान' },
    authority: 'India Meteorological Department (IMD)',
    tier: 'central',
    geography: 'All India (Districts)',
    ruleVersion: 'IMD-portal-ref',
    url: 'https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php',
    lastVerified: '2026-12-26',
  },
  {
    id: 'ncdc-heat',
    label: { en: 'NCDC / MoHFW National Heat Health Advisory (PDF)', hi: 'NCDC / MoHFW राष्ट्रीय गर्मी स्वास्थ्य सलाह (PDF)' },
    authority: 'NCDC, Ministry of Health & Family Welfare',
    tier: 'central',
    geography: 'All India',
    ruleVersion: 'NCDC-2026-05-13',
    url: 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf',
    lastVerified: '2026-12-26',
  },
  {
    id: 'mole-samadhan',
    label: { en: 'Ministry of Labour SAMADHAN Portal (State Routing)', hi: 'श्रम मंत्रालय SAMADHAN पोर्टल (राज्य मार्ग)' },
    authority: 'Ministry of Labour & Employment (MoLE)',
    tier: 'central',
    geography: 'All India (State-routed)',
    ruleVersion: 'MoLE-SAMADHAN-ref',
    url: 'https://apps.labour.gov.in/state-samadhan/',
    lastVerified: '2026-12-26',
  },
  {
    id: 'mole-grievance',
    label: { en: 'Ministry of Labour Grievance Redressal', hi: 'श्रम मंत्रालय शिकायत निवारण पृष्ठ' },
    authority: 'Ministry of Labour & Employment (MoLE)',
    tier: 'central',
    geography: 'All India',
    ruleVersion: 'MoLE-GRV-ref',
    url: 'https://labour.gov.in/grievance-redressal',
    lastVerified: '2026-12-26',
  },
  {
    id: 'clc-state-depts',
    label: { en: 'CLC State Labour Departments Directory', hi: 'CLC राज्य श्रम विभाग निर्देशिका' },
    authority: 'Chief Labour Commissioner (Central)',
    tier: 'central',
    geography: 'All States & UTs',
    ruleVersion: 'CLC-DIR-ref',
    url: 'https://clc.gov.in/state-labour-departments/',
    lastVerified: '2026-12-26',
  },
  {
    id: 'eshram-grievance',
    label: { en: 'e-Shram Grievance Management System (Unorganised Workers)', hi: 'ई-श्रम शिकायत प्रबंधन प्रणाली (असंगठित कामगार)' },
    authority: 'Ministry of Labour & Employment (e-Shram)',
    tier: 'central',
    geography: 'All India',
    ruleVersion: 'eShram-GMS-ref',
    url: 'https://gms.eshram.gov.in/',
    lastVerified: '2026-12-26',
  },
  {
    id: 'cpgrams',
    label: { en: 'CPGRAMS Central Public Grievance Portal', hi: 'CPGRAMS केंद्रीय लोक शिकायत पोर्टल' },
    authority: 'DARPG, Govt. of India',
    tier: 'central',
    geography: 'All India (Central / routed grievances)',
    ruleVersion: 'CPGRAMS-ref',
    url: 'https://pgportal.gov.in/',
    lastVerified: '2026-12-25',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    stateCode: 'DL',
    stateName: 'NCT of Delhi',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply across NCT of Delhi.',
      state: 'DDMA publishes the Delhi Heat Action Plan; Delhi BOCW Board handles registered construction worker welfare.',
      district: 'District Disaster Management Authorities (DDMA) monitor alerts and coordinate district compliance.',
      local_body: 'MCD / NDMC / DCB handle shade, cooling points & sanitation shifts; Delhi Jal Board (DJB) handles water & tankers.',
    },
    links: [
      { label: 'Delhi DDMA Portal', authority: 'DDMA', tier: 'state', url: 'https://ddma.delhi.gov.in/', lastVerified: '2026-12-26' },
      { label: 'Delhi Jal Board Grievance', authority: 'DJB', tier: 'local_body', url: 'https://delhijalboard.delhi.gov.in/grievance', lastVerified: '2026-12-26' },
      { label: 'Delhi Jal Board Tanker Booking', authority: 'DJB', tier: 'local_body', url: 'https://delhijalboard.delhi.gov.in/water-tanker-booking', lastVerified: '2026-12-26' },
      { label: 'Delhi BOCW Welfare Board', authority: 'DBOCWWB', tier: 'state', url: 'https://bocw.delhi.gov.in/bocw/', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Local ULB / DJB grievance desk → District DDMA Control Room or Labour Office → State DDMA / BOCW → MoLE SAMADHAN / CPGRAMS.',
      hi: 'स्थानीय निकाय / DJB शिकायत डेस्क → जिला DDMA नियंत्रण कक्ष / श्रम कार्यालय → राज्य DDMA / BOCW → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'MH',
    stateName: 'Maharashtra',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, CLC directory, e-Shram GMS, and CPGRAMS apply statewide.',
      state: 'Maharashtra Labour Department (Mahakamgar) issues workplace advisories and labour compliance portals.',
      district: 'District Collectorate / DDMA coordinates district heat warnings, school timings, and relief orders.',
      local_body: 'Municipal Corporations (e.g., NMC Nagpur) and local ULBs manage ward water kiosks, cooling halls, and public shade.',
    },
    links: [
      { label: 'Maharashtra Labour Dept (Mahakamgar)', authority: 'Labour Dept, Maharashtra', tier: 'state', url: 'https://mahakamgar.maharashtra.gov.in/', lastVerified: '2026-12-26' },
      { label: 'Nagpur Municipal Corporation (NMC)', authority: 'NMC Nagpur', tier: 'local_body', url: 'https://www.nmcnagpur.gov.in/', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Municipal Ward Office / Site Supervisor → District Labour Officer or DDMA → Mahakamgar / State Disaster Cell → MoLE SAMADHAN / CPGRAMS.',
      hi: 'नगर वार्ड कार्यालय / पर्यवेक्षक → जिला श्रम अधिकारी या DDMA → महाकामगार / राज्य आपदा सेल → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'OD',
    stateName: 'Odisha',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply across Odisha.',
      state: 'State Disaster Management and Labour agencies set summer work-hour and Jal Chhatra policy frameworks.',
      district: 'District Administrations (e.g., Dhenkanal, Sambalpur) publish district Heat Wave Management Plans.',
      local_body: 'Municipalities and Gram Panchayats deploy local Jal Chhatra water kiosks and conduct ward meetings.',
    },
    links: [
      { label: 'Dhenkanal Heat Wave Action Plan (p. 20)', authority: 'Dhenkanal DDMA', tier: 'district', url: 'https://dhenkanal.odisha.gov.in/sites/default/files/2023-06/2023041943.pdf#page=20', lastVerified: '2026-12-26' },
      { label: 'Sambalpur Disaster Management Directory', authority: 'Sambalpur DDMA', tier: 'district', url: 'https://sambalpur.odisha.gov.in/en/directory/disaster-management', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Ward Office / Panchayat → District Administration / DDMA → State Labour / Disaster Management → CPGRAMS.',
      hi: 'वार्ड कार्यालय / पंचायत → जिला प्रशासन / DDMA → राज्य श्रम / आपदा प्रबंधन → CPGRAMS।',
    },
  },
  {
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD Lucknow / NCDC advisories, e-Shram GMS, and CPGRAMS apply.',
      state: 'State disaster orders and e-NagarSewa govern municipal services and state-notified calamity updates.',
      district: 'District Disaster Management Authorities (e.g., Lucknow DDMA) coordinate local heat alerts and cooling plans.',
      local_body: 'Nagar Nigam / Jal Works manage piyau, cooling halls, shaded bus stops, and sanitation shift timings.',
    },
    links: [
      { label: 'Lucknow DDMA Portal', authority: 'Lucknow DDMA', tier: 'district', url: 'https://lucknow.nic.in/disaster-management/', lastVerified: '2026-12-26' },
      { label: 'IMD Lucknow Forecast', authority: 'IMD Lucknow', tier: 'central', url: 'https://mausam.imd.gov.in/lucknow/', lastVerified: '2026-12-26' },
      { label: 'UP e-NagarSewa Portal', authority: 'Urban Development Dept, UP', tier: 'state', url: 'https://e-nagarsewaup.gov.in', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Municipal Zonal Office / e-NagarSewa → District DDMA Control Room → State Emergency / Labour Dept → CPGRAMS.',
      hi: 'नगर ज़ोनल कार्यालय / ई-नगरसेवा → जिला DDMA नियंत्रण कक्ष → राज्य आपदा / श्रम विभाग → CPGRAMS।',
    },
  },
  {
    stateCode: 'GJ',
    stateName: 'Gujarat',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply.',
      state: 'Gujarat BOCWWB handles registered construction worker welfare; state health/labour guidelines govern heat exposure.',
      district: 'District Collectorates coordinate non-municipal towns and rural panchayat advisories.',
      local_body: 'Municipal Corporations (e.g., AMC Ahmedabad) maintain city Heat Action Plan pages, cooling points, and water points.',
    },
    links: [
      { label: 'Ahmedabad Municipal Corporation (AMC)', authority: 'AMC', tier: 'local_body', url: 'https://ahmedabadcity.gov.in/', lastVerified: '2026-12-26' },
      { label: 'Gujarat BOCW Welfare Board', authority: 'BOCWWB Gujarat', tier: 'state', url: 'https://bocwwb.gujarat.gov.in/', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Ward Civic Centre → City Disaster Cell / Collectorate → BOCWWB / State Labour → CPGRAMS.',
      hi: 'वार्ड नागरिक केंद्र → शहर आपदा सेल / कलेक्ट्रेट → BOCWWB / राज्य श्रम → CPGRAMS।',
    },
  },
  {
    stateCode: 'KA',
    stateName: 'Karnataka',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply.',
      state: 'State utilities such as BESCOM (power) handle feeder outages; confirm district-specific labour orders via CLC directory.',
      district: 'District administrations coordinate rural water scarcity and heat warnings.',
      local_body: 'BWSSB (Bengaluru water) and ULBs/GPs handle water helpline, tanker booking, and public water points.',
    },
    links: [
      { label: 'BESCOM Electricity Portal', authority: 'BESCOM', tier: 'state', url: 'https://bescom.karnataka.gov.in/', lastVerified: '2026-12-26' },
      { label: 'BWSSB Helpline & Contacts', authority: 'BWSSB', tier: 'local_body', url: 'https://bwssb.karnataka.gov.in/helpline', lastVerified: '2026-12-26' },
      { label: 'BWSSB Tanker Booking', authority: 'BWSSB', tier: 'local_body', url: 'https://bwssb.karnataka.gov.in/water-tanker-booking', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Utility Helpline (BWSSB / BESCOM) or Ward Office → District DDMA / Labour Officer → State Portal → CPGRAMS.',
      hi: 'उपयोगिता हेल्पलाइन (BWSSB / BESCOM) या वार्ड कार्यालय → जिला DDMA / श्रम अधिकारी → राज्य पोर्टल → CPGRAMS।',
    },
  },
  {
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply.',
      state: 'State Labour Department orders govern workplace heat protections (check CLC state directory for latest link).',
      district: 'District Collectorates oversee summer drinking-water reviews and school timing advisories.',
      local_body: 'CMWSSB (Chennai) and ULBs/Panchayats handle water grievances and Dial-for-Water services.',
    },
    links: [
      { label: 'CMWSSB Water Grievance', authority: 'CMWSSB Chennai', tier: 'local_body', url: 'https://cmwssb.tn.gov.in/grievance', lastVerified: '2026-12-26' },
      { label: 'CMWSSB Dial for Water', authority: 'CMWSSB Chennai', tier: 'local_body', url: 'https://cmwssb.tn.gov.in/dial-for-water', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'CMWSSB / Local ULB Desk → District Collectorate / Labour Officer → State Portal → CPGRAMS.',
      hi: 'CMWSSB / स्थानीय निकाय डेस्क → जिला कलेक्ट्रेट / श्रम अधिकारी → राज्य पोर्टल → CPGRAMS।',
    },
  },
  {
    stateCode: 'HR',
    stateName: 'Haryana',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply.',
      state: 'Haryana Labour Department handles workplace inspections, labour laws, and BOCW worker welfare.',
      district: 'District Magistrates / DDMA publish local heat-alert orders and school modifications.',
      local_body: 'Municipal Corporations / Panchayats run local water kiosks, shade, and ward outreach.',
    },
    links: [
      { label: 'Haryana Labour Department', authority: 'Labour Dept, Haryana', tier: 'state', url: 'https://hrylabour.gov.in/', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'Local Ward Office → District Labour Officer / DDMA → Haryana Labour Dept → MoLE SAMADHAN / CPGRAMS.',
      hi: 'स्थानीय वार्ड कार्यालय → जिला श्रम अधिकारी / DDMA → हरियाणा श्रम विभाग → MoLE SAMADHAN / CPGRAMS।',
    },
  },
  {
    stateCode: 'JK',
    stateName: 'Jammu & Kashmir',
    lastVerified: '2026-12-26',
    tierSummary: {
      central: 'NDMA / IMD / NCDC advisories, e-Shram GMS, and CPGRAMS apply.',
      state: 'UT disaster management & labour portals coordinate seasonal heat instructions.',
      district: 'District Administrations supervise local alerts and relief coordination.',
      local_body: 'Jammu Municipal Corporation (JMC) publishes public cooling station announcements (verify hours before travel).',
    },
    links: [
      { label: 'JMC Tawi Riverfront Cooling Station Notice', authority: 'JMC', tier: 'local_body', url: 'https://jmc.jk.gov.in/newsdetail.aspx?id=716', lastVerified: '2026-12-26' },
    ],
    escalationNote: {
      en: 'JMC Relief Wing / Local Body → District DDMA → UT Labour / Disaster Cell → CPGRAMS.',
      hi: 'JMC राहत प्रभाग / स्थानीय निकाय → जिला DDMA → केंद्रशासित प्रदेश श्रम / आपदा सेल → CPGRAMS।',
    },
  },
]);

export const DOCUMENT_CHECKLISTS = Object.freeze({
  water_supply: [
    {
      id: 'water_ward',
      required: true,
      en: 'Ward number / locality / nearest public landmark (avoid exact home door number in public notes).',
      hi: 'वार्ड संख्या / मोहल्ला / नज़दीकी सार्वजनिक लैंडमार्क (सार्वजनिक नोट में घर का पूरा नंबर न लिखें)।',
    },
    {
      id: 'water_time',
      required: true,
      en: 'Date and duration of outage or empty tanker/piyau observation.',
      hi: 'पेयजल कटौती या खाली टैंकर/प्याऊ की तिथि और अवधि।',
    },
    {
      id: 'water_consumer_ref',
      required: false,
      en: 'Optional: Consumer/connection reference code (only submit on the official utility portal — keep masked locally).',
      hi: 'वैकल्पिक: उपभोक्ता/कनेक्शन संख्या (केवल आधिकारिक पोर्टल पर दें — यहाँ केवल मास्क करके सहेजें)।',
    },
    {
      id: 'water_prev_ticket',
      required: false,
      en: 'Optional: Previous official complaint ticket number for escalation.',
      hi: 'वैकल्पिक: उच्च स्तर की शिकायत के लिए पिछला आधिकारिक टिकट नंबर।',
    },
  ],
  power_outage: [
    {
      id: 'power_feeder',
      required: true,
      en: 'Area / landmark / distribution zone name and approximate outage start time.',
      hi: 'क्षेत्र / लैंडमार्क / वितरण ज़ोन और बिजली कटौती शुरू होने का अनुमानित समय।',
    },
    {
      id: 'power_critical',
      required: false,
      en: 'Note if public clinic, cooling room, or community water pump is impacted (no patient names or diagnoses).',
      hi: 'यदि क्लिनिक, कूलिंग रूम या सामुदायिक पंप प्रभावित है तो उल्लेख करें (रोगी नाम या बीमारी न लिखें)।',
    },
    {
      id: 'power_ref',
      required: false,
      en: 'Optional: Utility consumer number or prior fault ticket (submit only on official DISCOM portal).',
      hi: 'वैकल्पिक: उपभोक्ता संख्या या पूर्व शिकायत नंबर (केवल आधिकारिक DISCOM पोर्टल पर दर्ज करें)।',
    },
  ],
  outdoor_work_safety: [
    {
      id: 'work_site',
      required: true,
      en: 'Work-site type (construction, vending, sanitation, delivery, agriculture) and ward/district.',
      hi: 'कार्यस्थल का प्रकार (निर्माण, रेहड़ी, सफाई, डिलीवरी, कृषि) और वार्ड/जिला।',
    },
    {
      id: 'work_missing',
      required: true,
      en: 'Specific missing safeguards observed (no drinking water, no shade, no afternoon break, locked toilets).',
      hi: 'देखी गई सुरक्षा कमियाँ (पेयजल नहीं, छाया नहीं, दोपहर विश्राम नहीं, शौचालय बंद)।',
    },
    {
      id: 'work_advisory',
      required: false,
      en: 'Published official advisory or rule version in force (if available).',
      hi: 'लागू आधिकारिक सलाह या नियम संस्करण का संदर्भ (यदि उपलब्ध हो)।',
    },
    {
      id: 'work_privacy',
      required: true,
      en: 'Privacy check: keep coworker names, phone numbers, Aadhaar, and health details OUT of local browser notes.',
      hi: 'गोपनीयता जाँच: सहकर्मियों के नाम, फ़ोन, आधार और स्वास्थ्य विवरण ब्राउज़र नोट से बाहर रखें।',
    },
  ],
  wage_shift_dispute: [
    {
      id: 'wage_period',
      required: true,
      en: 'Work dates, expected vs adjusted shift hours, and nature of deduction/threat (no sensitive bank numbers).',
      hi: 'कार्य तिथियाँ, सामान्य बनाम संशोधित शिफ्ट समय और कटौती/दबाव का प्रकार (बैंक खाता संख्या न लिखें)।',
    },
    {
      id: 'wage_order',
      required: false,
      en: 'Copy or link of any District Magistrate / State Labour Department heat advisory order.',
      hi: 'जिला मजिस्ट्रेट / राज्य श्रम विभाग के गर्मी सलाह आदेश का लिंक या प्रति।',
    },
    {
      id: 'wage_registration',
      required: false,
      en: 'Optional: e-Shram / BOCW registration status (do NOT store raw Aadhaar or full card numbers here).',
      hi: 'वैकल्पिक: ई-श्रम / BOCW पंजीकरण स्थिति (यहाँ पूरा आधार या कार्ड नंबर न सहेजें)।',
    },
    {
      id: 'wage_safe_channel',
      required: true,
      en: 'If retaliation is feared, review official central/state labour helpline options before sharing identity.',
      hi: 'यदि प्रतिशोध का डर हो, तो पहचान साझा करने से पहले केंद्रीय/राज्य श्रम हेल्पलाइन विकल्प देखें।',
    },
  ],
  transit_school_health: [
    {
      id: 'tsh_facility',
      required: true,
      en: 'Public facility category (school, bus stand, railway platform, PHC) and ward/district.',
      hi: 'सार्वजनिक सुविधा का प्रकार (स्कूल, बस स्टॉप, स्टेशन, PHC) और वार्ड/जिला।',
    },
    {
      id: 'tsh_gap',
      required: true,
      en: 'Observed issue (outdoor assembly during alert, missing water, shuttered cooling area, power outage).',
      hi: 'देखी गई समस्या (अलर्ट में खुले में सभा, पानी की कमी, बंद कूलिंग क्षेत्र, बिजली कटौती)।',
    },
    {
      id: 'tsh_order',
      required: false,
      en: 'Reference to official Ministry of Education, DDMA, or health advisory URL.',
      hi: 'शिक्षा मंत्रालय, DDMA या स्वास्थ्य सलाह के आधिकारिक लिंक का संदर्भ।',
    },
  ],
  cooling_shelter: [
    {
      id: 'cs_location',
      required: true,
      en: 'Listed centre name, ward, and date/time you checked it.',
      hi: 'सूचीबद्ध केंद्र का नाम, वार्ड और जाँच की तिथि/समय।',
    },
    {
      id: 'cs_barrier',
      required: true,
      en: 'Status issue (locked, no step-free ramp, no water/ORS, outdated hours, or safety concern).',
      hi: 'स्थिति समस्या (ताला बंद, रैंप नहीं, पानी/ORS नहीं, पुराना समय या सुरक्षा चिंता)।',
    },
    {
      id: 'cs_alternative',
      required: false,
      en: 'Note an accessible nearby alternative if travelling with elders, children, or mobility aids.',
      hi: 'बुज़ुर्ग, बच्चे या व्हीलचेयर के साथ यात्रा करते समय पास का सुलभ विकल्प नोट करें।',
    },
  ],
});

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage_safety',
    step: 1,
    en: 'Immediate safety check',
    hi: 'तात्कालिक सुरक्षा जाँच',
    detail: {
      en: 'Rule out medical emergencies first. Signs like confusion, fainting, hot dry skin, or rapid pulse need 108 / 112 immediately — not a civic portal.',
      hi: 'पहले चिकित्सा आपातकाल जाँचें। भ्रम, बेहोशी, तेज़ नाड़ी या गर्म सूखी त्वचा होने पर तुरंत 108 / 112 पर कॉल करें।',
    },
  },
  {
    id: 'stage_jurisdiction',
    step: 2,
    en: 'Confirm jurisdiction & rule version',
    hi: 'क्षेत्राधिकार और नियम संस्करण की पुष्टि',
    detail: {
      en: 'Match the issue across central, state, district, and local-body layers and check whether the rule is current, outdated, conflicting, or unavailable.',
      hi: 'केंद्र, राज्य, जिला और स्थानीय निकाय स्तर पर ज़िम्मेदार प्राधिकरण और नियम की ताज़गी/विरोधाभास जाँचें।',
    },
  },
  {
    id: 'stage_prepare',
    step: 3,
    en: 'Prepare minimal evidence',
    hi: 'न्यूनतम साक्ष्य तैयार करें',
    detail: {
      en: 'Collect only ward/landmark, time, missing safeguard, and advisory reference. Keep Aadhaar, health data, and personal identifiers minimized.',
      hi: 'केवल वार्ड/लैंडमार्क, समय, कमी और सलाह संदर्भ रखें। आधार, स्वास्थ्य विवरण और निजी पहचान न्यूनतम रखें।',
    },
  },
  {
    id: 'stage_official',
    step: 4,
    en: 'Use verified official channel',
    hi: 'सत्यापित आधिकारिक माध्यम का उपयोग करें',
    detail: {
      en: 'Submit requests directly on the linked .gov.in/.nic.in authority portal or helpline. Civic Help Setu never files or approves complaints.',
      hi: 'सीधे दिए गए .gov.in/.nic.in आधिकारिक पोर्टल या हेल्पलाइन पर आवेदन करें। Civic Help Setu आवेदन जमा या स्वीकृत नहीं करता।',
    },
  },
  {
    id: 'stage_escalate',
    step: 5,
    en: 'Track status & escalate safely',
    hi: 'स्थिति ट्रैक करें और सुरक्षित एस्केलेशन करें',
    detail: {
      en: 'Store only a masked reference code locally. If unresolved after reasonable notice, follow the tier escalation ladder or submit a CPGRAMS/SAMADHAN grievance.',
      hi: 'यहाँ केवल मास्क किया गया टिकट नंबर सहेजें। समाधान न होने पर अगले स्तर या CPGRAMS/SAMADHAN पर एस्केलेट करें।',
    },
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    key: 'current',
    label: { en: 'Current (within review window)', hi: 'अद्यतन (समीक्षा अवधि में)' },
    meaning: {
      en: 'Source link was last checked within its review interval (14d local / 30d advisory / 90d plan). Still verify live conditions directly with the authority.',
      hi: 'स्रोत लिंक हाल ही में जाँचा गया है। फिर भी वर्तमान स्थिति की पुष्टि सीधे प्राधिकरण से करें।',
    },
  },
  {
    key: 'outdated',
    label: { en: 'Outdated / Stale', hi: 'पुराना / बासी' },
    meaning: {
      en: 'Past its review window. Do not rely on timings, locations, or thresholds without checking the issuing agency portal.',
      hi: 'समीक्षा अवधि समाप्त हो चुकी है। जारीकर्ता पोर्टल देखे बिना समय या स्थान पर निर्भर न रहें।',
    },
  },
  {
    key: 'conflicting',
    label: { en: 'Conflicting sources', hi: 'विरोधाभासी स्रोत' },
    meaning: {
      en: 'Two official passages or editions disagree (for example, seasonal start/end months). Confirm with the district/state office before acting.',
      hi: 'दो आधिकारिक दस्तावेज़ या पृष्ठों में अंतर है। कार्रवाई से पहले जिला/राज्य कार्यालय से पुष्टि करें।',
    },
  },
  {
    key: 'incomplete',
    label: { en: 'Incomplete metadata', hi: 'अधूरा मेटाडेटा' },
    meaning: {
      en: 'Publication date, operating hours, or exact ward list was not confirmed in the source. Missing values remain blank — never guessed.',
      hi: 'प्रकाशन तिथि, समय या वार्ड सूची स्रोत में स्पष्ट नहीं है। अज्ञात मान अनुमानित नहीं किए जाते।',
    },
  },
  {
    key: 'unavailable',
    label: { en: 'Unavailable source', hi: 'अनुपलब्ध स्रोत' },
    meaning: {
      en: 'No verified ward/order feed is currently indexed. Use the fallback official directory or national SACHET/IMD alerts.',
      hi: 'अभी सत्यापित सूची उपलब्ध नहीं है। वैकल्पिक आधिकारिक निर्देशिका या SACHET/IMD अलर्ट देखें।',
    },
  },
  {
    key: 'superseded',
    label: { en: 'Superseded version', hi: 'प्रतिस्थापित संस्करण' },
    meaning: {
      en: 'Replaced by a newer published rule version. Shown only for transparency and audit history.',
      hi: 'नए नियम संस्करण द्वारा बदल दिया गया है। केवल पारदर्शिता और इतिहास के लिए दिखाया गया है।',
    },
  },
  {
    key: 'offline_cached',
    label: { en: 'Offline / browser copy', hi: 'ऑफ़लाइन / ब्राउज़र कॉपी' },
    meaning: {
      en: 'Your device is offline or viewing locally saved checklist notes. External official links require internet access to verify.',
      hi: 'डिवाइस ऑफ़लाइन है या सहेजे गए नोट दिख रहे हैं। आधिकारिक लिंक की पुष्टि हेतु इंटरनेट आवश्यक है।',
    },
  },
  {
    key: 'external_submission',
    label: { en: 'Submitted externally (not via Setu)', hi: 'बाहरी पोर्टल पर जमा (सेतु से नहीं)' },
    meaning: {
      en: 'Civic Help Setu cannot read government ticket status, make legal determinations, or guarantee relief outcomes.',
      hi: 'Civic Help Setu सरकारी टिकट स्थिति नहीं पढ़ सकता, कानूनी निर्णय नहीं देता और परिणाम की गारंटी नहीं देता।',
    },
  },
]);

export const RULE_CATALOG = [
  // ---- VERIFIED OFFICIAL REFERENCES ----
  {
    id: 'central-ndma-heat',
    category: 'cooling_shelter',
    tier: 'central',
    dataOrigin: 'official_reference',
    stateCode: 'IN',
    state: 'All India (National)',
    district: 'All Districts',
    localBody: 'National Framework',
    authority: 'National Disaster Management Authority (NDMA)',
    ruleVersion: 'NDMA-HW-ref',
    status: 'current',
    sourceUrl: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    extraLinks: [
      { label: 'NDMA SACHET alerts', url: 'https://sachet.ndma.gov.in/' },
      { label: 'IMD District Nowcast', url: 'https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 90,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'NDMA National Heat Wave Guidance Framework',
      hi: 'NDMA राष्ट्रीय हीट वेव मार्गदर्शन ढाँचा',
    },
    summary: {
      en: 'Establishes national preparedness roles for states, districts, and urban local bodies covering early warnings, public shade, drinking water, and workplace protection.',
      hi: 'पूर्व चेतावनी, सार्वजनिक छाया, पेयजल और कार्यस्थल सुरक्षा हेतु राज्य, जिला और निकाय स्तर के मार्गदर्शन भूमिकाएँ तय करता है।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Individual state orders and city shift timings must be checked locally — NDMA guidelines do not replace state/district notifications.',
      hi: 'राज्य आदेश और शहर शिफ्ट समय स्थानीय रूप से जाँचे जाने चाहिए — NDMA दिशा-निर्देश राज्य/जिला आदेश का विकल्प नहीं हैं।',
    },
    history: [
      { version: 'NDMA-HW-ref', status: 'current', lastVerified: '2026-12-26', note: 'Reference portal verified in Civic Help Setu.' },
    ],
  },
  {
    id: 'central-ncdc-worker-health',
    category: 'outdoor_work_safety',
    tier: 'central',
    dataOrigin: 'official_reference',
    stateCode: 'IN',
    state: 'All India (National)',
    district: 'All Districts',
    localBody: 'National Public Health Guidance',
    authority: 'NCDC / Ministry of Health & Family Welfare',
    ruleVersion: 'NCDC-2026-05-13',
    status: 'current',
    sourceUrl: 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf',
    extraLinks: [
      { label: 'NDMA SACHET alerts', url: 'https://sachet.ndma.gov.in/' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 30,
    effectiveFrom: '2026-05-13',
    effectiveTo: null,
    title: {
      en: 'NCDC / MoHFW Heat Health & Outdoor Worker Advisory',
      hi: 'NCDC / MoHFW गर्मी स्वास्थ्य एवं बाहरी कामगार सलाह',
    },
    summary: {
      en: 'Advises rescheduling heavy outdoor tasks to cooler hours, providing safe drinking water and shaded rest breaks, and calling 108/112 immediately for heat-stroke symptoms.',
      hi: 'भारी बाहरी कार्य ठंडे समय में करने, सुरक्षित पेयजल और छाया में विश्राम देने तथा हीट स्ट्रोक लक्षणों पर तुरंत 108/112 बुलाने की सलाह देता है।',
    },
    conflictNote: null,
    dataGapNote: null,
    history: [
      { version: 'NCDC-2026-05-13', status: 'current', lastVerified: '2026-12-26', note: 'National PDF advisory indexed; end date not specified.' },
    ],
  },
  {
    id: 'central-mole-samadhan',
    category: 'wage_shift_dispute',
    tier: 'central',
    dataOrigin: 'official_reference',
    stateCode: 'IN',
    state: 'All India (National)',
    district: 'All Districts',
    localBody: 'Central / State Labour Routing',
    authority: 'Ministry of Labour & Employment (MoLE)',
    ruleVersion: 'MoLE-SAMADHAN-ref',
    status: 'current',
    sourceUrl: 'https://apps.labour.gov.in/state-samadhan/',
    extraLinks: [
      { label: 'MoLE Grievance Redressal', url: 'https://labour.gov.in/grievance-redressal' },
      { label: 'CLC State Labour Departments', url: 'https://clc.gov.in/state-labour-departments/' },
      { label: 'e-Shram GMS', url: 'https://gms.eshram.gov.in/' },
      { label: 'BOCW Portal', url: 'https://apps.labour.gov.in/bocw/' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 90,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Central Labour Grievance & State Routing Channels',
      hi: 'केंद्रीय श्रम शिकायत एवं राज्य मार्ग माध्यम',
    },
    summary: {
      en: 'Official portals for routing wage, workplace-safety, and unorganised/construction worker grievances to the applicable central or state labour authority. This hub never makes legal determinations.',
      hi: 'वेतन, कार्यस्थल सुरक्षा और असंगठित/निर्माण कामगार शिकायतों को संबंधित केंद्रीय या राज्य श्रम प्राधिकरण तक ले जाने के आधिकारिक पोर्टल।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Jurisdiction depends on establishment category (central-sphere vs state-sphere). Confirm on SAMADHAN / CLC directory before filing.',
      hi: 'क्षेत्राधिकार संस्थान श्रेणी (केंद्रीय बनाम राज्य क्षेत्र) पर निर्भर करता है। आवेदन से पहले SAMADHAN / CLC निर्देशिका देखें।',
    },
    history: [
      { version: 'MoLE-SAMADHAN-ref', status: 'current', lastVerified: '2026-12-26', note: 'Verified routing links catalogued.' },
    ],
  },
  {
    id: 'central-moe-schools',
    category: 'transit_school_health',
    tier: 'central',
    dataOrigin: 'official_reference',
    stateCode: 'IN',
    state: 'All India (National)',
    district: 'All Districts',
    localBody: 'School Wards (Advisory)',
    authority: 'Ministry of Education, Govt. of India',
    ruleVersion: 'MoE-PRID1824489-2022',
    status: 'current',
    sourceUrl: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1824489&lang=2&reg=48',
    extraLinks: [],
    lastVerified: '2026-12-26',
    maxAgeDays: 90,
    effectiveFrom: '2022-05-11',
    effectiveTo: null,
    title: {
      en: 'Ministry of Education Heat Wave Precautions for Schools',
      hi: 'शिक्षा मंत्रालय विद्यालय गर्मी बचाव निर्देश',
    },
    summary: {
      en: 'Recommends covered short morning assemblies, drinking water points, flexible uniforms, and avoiding afternoon outdoor sports during heat waves. Check District Magistrate orders for school closures.',
      hi: 'छाया में छोटी सभा, पेयजल बिंदु, सुविधाजनक पोशाक और दोपहर में खेल न कराने की सलाह। अवकाश/समय परिवर्तन हेतु जिला मजिस्ट्रेट आदेश देखें।',
    },
    conflictNote: null,
    dataGapNote: null,
    history: [
      { version: 'MoE-PRID1824489-2022', status: 'current', lastVerified: '2026-12-26', note: 'PIB release verified; local school timing orders vary by district.' },
    ],
  },
  {
    id: 'dl-hap-conflict',
    category: 'outdoor_work_safety',
    tier: 'state',
    dataOrigin: 'official_reference',
    stateCode: 'DL',
    state: 'NCT of Delhi',
    district: 'All Delhi Districts',
    localBody: 'MCD / NDMC / DCB (NCT-wide)',
    authority: 'Delhi Disaster Management Authority (DDMA)',
    ruleVersion: 'DL-HAP-2025-v2',
    status: 'conflicting',
    sourceUrl: 'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/hap_delhi_21.4.25_1.pdf#page=47',
    extraLinks: [
      {
        label: 'Ward survey passage (p. 75)',
        url: 'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/hap_delhi_21.4.25_3.pdf#page=75',
      },
      {
        label: 'Response phase passage (p. 53)',
        url: 'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/hap_delhi_21.4.25_3.pdf#page=53',
      },
      {
        label: 'Earlier 2023 Plan (p. 51)',
        url: 'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/nidm-heat_wave_action_plan_05.07.2023_1.pdf#page=51',
      },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 30,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Delhi Heat Action Plan (2025) — Seasonal Date Conflict Flagged',
      hi: 'दिल्ली हीट एक्शन प्लान (2025) — मौसमी तिथि विरोधाभास चिह्नित',
    },
    summary: {
      en: 'Covers shaded cool-roof transit stops, worksite drinking water, and shelter planning across Delhi. Different passages cite conflicting seasonal windows.',
      hi: 'ठंडी छत वाले बस स्टॉप, कार्यस्थल पेयजल और आश्रय योजना शामिल है। अलग-अलग पृष्ठों में मौसमी अवधि को लेकर अंतर है।',
    },
    conflictNote: {
      en: 'Conflict: p. 75 mentions a March–June survey period, while p. 53 cites a March–July response phase. Confirm active dates directly with DDMA.',
      hi: 'विरोधाभास: पृ. 75 पर मार्च–जून सर्वे अवधि और पृ. 53 पर मार्च–जुलाई प्रतिक्रिया अवधि लिखी है। DDMA से पुष्टि करें।',
    },
    dataGapNote: null,
    history: [
      { version: 'DL-HAP-2023-v1', status: 'superseded', lastVerified: '2026-12-26', note: '2023 DDMA plan PDF (p. 51).' },
      { version: 'DL-HAP-2025-v2', status: 'conflicting', lastVerified: '2026-12-26', note: '2025 DDMA plan PDF with p. 75 vs p. 53 date conflict.' },
    ],
  },
  {
    id: 'dl-djb-water',
    category: 'water_supply',
    tier: 'local_body',
    dataOrigin: 'official_reference',
    stateCode: 'DL',
    state: 'NCT of Delhi',
    district: 'All Delhi Districts',
    localBody: 'Delhi Jal Board (DJB)',
    authority: 'Delhi Jal Board (DJB)',
    ruleVersion: 'DJB-portal-ref',
    status: 'current',
    sourceUrl: 'https://delhijalboard.delhi.gov.in/grievance',
    extraLinks: [
      { label: 'DJB Water Tanker Booking', url: 'https://delhijalboard.delhi.gov.in/water-tanker-booking' },
      { label: 'Delhi BOCW Welfare Board', url: 'https://bocw.delhi.gov.in/bocw/' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 14,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Delhi Jal Board Water Disruption & Tanker Request Links',
      hi: 'दिल्ली जल बोर्ड पेयजल व्यवधान एवं टैंकर अनुरोध लिंक',
    },
    summary: {
      en: 'Directs residents facing heat-time water shortages or dry public points to official DJB grievance and tanker portals. Tanker arrival times are not tracked here.',
      hi: 'पेयजल कमी या सूखे सार्वजनिक बिंदुओं के लिए आधिकारिक DJB शिकायत और टैंकर पोर्टल। टैंकर आगमन समय यहाँ ट्रैक नहीं किया जाता।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Zone-level daily tanker rosters are not published in this dataset — verify on DJB directly.',
      hi: 'ज़ोन-वार दैनिक टैंकर सूची यहाँ उपलब्ध नहीं है — सीधे DJB पर जाँचें।',
    },
    history: [
      { version: 'DJB-portal-ref', status: 'current', lastVerified: '2026-12-26', note: 'DJB grievance & tanker links confirmed.' },
    ],
  },
  {
    id: 'od-dhenkanal-water',
    category: 'water_supply',
    tier: 'district',
    dataOrigin: 'official_reference',
    stateCode: 'OD',
    state: 'Odisha',
    district: 'Dhenkanal',
    localBody: 'Every Municipal Ward (Plan Level)',
    authority: 'Dhenkanal District Administration',
    ruleVersion: 'OD-DNK-2023-p20',
    status: 'incomplete',
    sourceUrl: 'https://dhenkanal.odisha.gov.in/sites/default/files/2023-06/2023041943.pdf#page=20',
    extraLinks: [],
    lastVerified: '2026-12-26',
    maxAgeDays: 30,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Dhenkanal Heat Wave Plan — Jal Chhatra Kiosk Proposal (Incomplete)',
      hi: 'ढेंकानाल हीट वेव योजना — जल छत्र प्रस्ताव (अधूरा विवरण)',
    },
    summary: {
      en: 'Proposes drinking water kiosks (Jal Chhatra) and regular ward meetings across municipal wards. Does not provide individual street addresses or current open status.',
      hi: 'नगर वार्डों में जल छत्र और वार्ड बैठकों का प्रस्ताव है। व्यक्तिगत पते या वर्तमान खुलने की स्थिति इसमें नहीं है।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Incomplete metadata: publication date, exact kiosk locations, and operating hours are missing from this reference.',
      hi: 'अधूरा मेटाडेटा: प्रकाशन तिथि, सटीक स्थान और संचालन समय इस संदर्भ में उपलब्ध नहीं हैं।',
    },
    history: [
      { version: 'OD-DNK-2023-p20', status: 'incomplete', lastVerified: '2026-12-26', note: 'Plan-level reference only; kiosk coordinates/hours omitted.' },
    ],
  },
  {
    id: 'od-sambalpur-unavailable',
    category: 'cooling_shelter',
    tier: 'district',
    dataOrigin: 'official_reference',
    stateCode: 'OD',
    state: 'Odisha',
    district: 'Sambalpur',
    localBody: 'District-wide (Feed Unavailable)',
    authority: 'Sambalpur District Disaster Management Authority',
    ruleVersion: 'OD-SBP-unavailable',
    status: 'unavailable',
    sourceUrl: 'https://sambalpur.odisha.gov.in/en/directory/disaster-management',
    extraLinks: [
      { label: 'NDMA SACHET alerts', url: 'https://sachet.ndma.gov.in/' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 30,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Sambalpur Ward Cooling List — Source Currently Unavailable',
      hi: 'संबलपुर वार्ड कूलिंग सूची — स्रोत वर्तमान में अनुपलब्ध',
    },
    summary: {
      en: 'No verified ward-level cooling centre or disruption list is currently indexed for Sambalpur. Use the official district DDMA directory or SACHET alerts instead.',
      hi: 'संबलपुर हेतु सत्यापित वार्ड सूची अभी उपलब्ध नहीं है। आधिकारिक जिला DDMA निर्देशिका या SACHET अलर्ट का उपयोग करें।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Upstream ward-level feed unavailable; fallback directory provided.',
      hi: 'वार्ड-स्तरीय डेटा अनुपलब्ध है; वैकल्पिक आधिकारिक निर्देशिका दी गई है।',
    },
    history: [
      { version: 'OD-SBP-unavailable', status: 'unavailable', lastVerified: '2026-12-26', note: 'Marked unavailable until verified source is published.' },
    ],
  },
  {
    id: 'mh-nagpur-labour',
    category: 'outdoor_work_safety',
    tier: 'state',
    dataOrigin: 'official_reference',
    stateCode: 'MH',
    state: 'Maharashtra',
    district: 'Nagpur',
    localBody: 'Nagpur Municipal Corporation (NMC)',
    authority: 'Maharashtra Labour Department (Mahakamgar) & NMC',
    ruleVersion: 'MH-NMC-LAB-ref',
    status: 'current',
    sourceUrl: 'https://mahakamgar.maharashtra.gov.in/',
    extraLinks: [
      { label: 'NMC Nagpur Portal', url: 'https://www.nmcnagpur.gov.in/' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 30,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Maharashtra Labour & NMC Nagpur Heat Safety Portal Reference',
      hi: 'महाराष्ट्र श्रम व NMC नागपुर गर्मी सुरक्षा पोर्टल संदर्भ',
    },
    summary: {
      en: 'Links workers and employers to Mahakamgar for state labour orders and NMC for municipal cooling/water arrangements. Live shift-restriction orders are not cached here.',
      hi: 'राज्य श्रम आदेशों हेतु महाकामगार और नगर पेयजल/कूलिंग हेतु NMC से जोड़ता है। लाइव शिफ्ट आदेश यहाँ कैश नहीं हैं।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Check current season notification directly on Mahakamgar before relying on shift-hour exemptions.',
      hi: 'शिफ्ट समय छूट पर निर्भर रहने से पहले महाकामगार पर नवीनतम अधिसूचना देखें।',
    },
    history: [
      { version: 'MH-NMC-LAB-ref', status: 'current', lastVerified: '2026-12-26', note: 'Portals verified; no live orders cached.' },
    ],
  },
  {
    id: 'ka-bescom-power',
    category: 'power_outage',
    tier: 'state',
    dataOrigin: 'official_reference',
    stateCode: 'KA',
    state: 'Karnataka',
    district: 'Bengaluru & BESCOM Service Areas',
    localBody: 'State Utility (BESCOM) / BWSSB',
    authority: 'BESCOM & BWSSB',
    ruleVersion: 'KA-UTIL-ref',
    status: 'current',
    sourceUrl: 'https://bescom.karnataka.gov.in/',
    extraLinks: [
      { label: 'BWSSB Water Helpline', url: 'https://bwssb.karnataka.gov.in/helpline' },
      { label: 'BWSSB Tanker Booking', url: 'https://bwssb.karnataka.gov.in/water-tanker-booking' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 14,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Karnataka Power & Water Utility Disruption Channels (BESCOM / BWSSB)',
      hi: 'कर्नाटक बिजली व पेयजल व्यवधान पोर्टल (BESCOM / BWSSB)',
    },
    summary: {
      en: 'Official utility links for feeder outages and water shortages during extreme heat. Live outage restoration ETAs are not pulled by this hub.',
      hi: 'अत्यधिक गर्मी में बिजली कटौती और जल संकट के लिए आधिकारिक उपयोगिता लिंक। लाइव सुधार समय यहाँ प्रदर्शित नहीं होता।',
    },
    conflictNote: null,
    dataGapNote: null,
    history: [
      { version: 'KA-UTIL-ref', status: 'current', lastVerified: '2026-12-26', note: 'Utility portals confirmed.' },
    ],
  },
  {
    id: 'tn-cmwssb-water',
    category: 'water_supply',
    tier: 'local_body',
    dataOrigin: 'official_reference',
    stateCode: 'TN',
    state: 'Tamil Nadu',
    district: 'Chennai',
    localBody: 'CMWSSB (Chennai Metro Water)',
    authority: 'CMWSSB, Chennai',
    ruleVersion: 'TN-CMWSSB-ref',
    status: 'current',
    sourceUrl: 'https://cmwssb.tn.gov.in/grievance',
    extraLinks: [
      { label: 'CMWSSB Dial for Water', url: 'https://cmwssb.tn.gov.in/dial-for-water' },
    ],
    lastVerified: '2026-12-26',
    maxAgeDays: 14,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Chennai Metro Water (CMWSSB) Heat-Time Grievance & Tanker Links',
      hi: 'चेन्नई मेट्रो वाटर (CMWSSB) शिकायत एवं टैंकर लिंक',
    },
    summary: {
      en: 'Directs Chennai residents to official CMWSSB grievance and Dial-for-Water portals during supply disruptions.',
      hi: 'आपूर्ति व्यवधान के दौरान चेन्नई निवासियों को आधिकारिक CMWSSB शिकायत और डायल-फॉर-वाटर पोर्टल से जोड़ता है।',
    },
    conflictNote: null,
    dataGapNote: null,
    history: [
      { version: 'TN-CMWSSB-ref', status: 'current', lastVerified: '2026-12-26', note: 'Official links verified.' },
    ],
  },
  {
    id: 'jk-jmc-cooling',
    category: 'cooling_shelter',
    tier: 'local_body',
    dataOrigin: 'official_reference',
    stateCode: 'JK',
    state: 'Jammu & Kashmir',
    district: 'Jammu',
    localBody: 'Jammu Municipal Corporation (JMC)',
    authority: 'Jammu Municipal Corporation (JMC)',
    ruleVersion: 'JK-JMC-716',
    status: 'incomplete',
    sourceUrl: 'https://jmc.jk.gov.in/newsdetail.aspx?id=716',
    extraLinks: [],
    lastVerified: '2026-12-26',
    maxAgeDays: 14,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'JMC Tawi Riverfront Cooling Station (Hours Unconfirmed)',
      hi: 'JMC तवी रिवरफ्रंट कूलिंग स्टेशन (समय अपुष्ट)',
    },
    summary: {
      en: 'Public announcement describes a solar-powered visitor cooling room. Operating hours, drinking water, and step-free access are unconfirmed.',
      hi: 'सौर ऊर्जा आधारित कूलिंग कक्ष की घोषणा है, लेकिन संचालन समय, पेयजल और रैंप पहुँच अपुष्ट हैं।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Hours, step-free ramp status, and current operational state are not confirmed — verify with JMC before travel.',
      hi: 'समय, रैंप पहुँच और वर्तमान स्थिति अपुष्ट है — जाने से पहले JMC से पुष्टि करें।',
    },
    history: [
      { version: 'JK-JMC-716', status: 'incomplete', lastVerified: '2026-12-26', note: 'Announcement indexed without hours/accessibility confirmation.' },
    ],
  },

  // ---- ILLUSTRATIVE DEMO RECORDS (explicitly labeled, sourceUrl: null) ----
  {
    id: 'demo-gj-outdated-piyau',
    category: 'water_supply',
    tier: 'local_body',
    dataOrigin: 'illustrative_demo',
    stateCode: 'GJ',
    state: 'Gujarat',
    district: 'Ahmedabad',
    localBody: 'Sample Ward 08 — Transit Stand',
    authority: 'AMC Water Works (Illustrative Demo)',
    ruleVersion: 'sample-v1',
    status: 'current',
    sourceUrl: null,
    extraLinks: [{ label: 'AMC Official Portal', url: 'https://ahmedabadcity.gov.in/' }],
    lastVerified: '2026-11-15',
    maxAgeDays: 14,
    effectiveFrom: '2026-11-01',
    effectiveTo: '2027-05-31',
    title: {
      en: 'Sample Outdated Water Kiosk Record (Stale > 14 Days)',
      hi: 'सैंपल पुराना पेयजल केंद्र रिकॉर्ड (14 दिन से अधिक पुराना)',
    },
    summary: {
      en: 'Demonstrates automatic staleness detection when a local water-point verification exceeds the 14-day review window.',
      hi: 'जब स्थानीय पेयजल केंद्र का सत्यापन 14 दिन से अधिक पुराना हो जाए तो स्वतः चेतावनी दिखाने का सैंपल उदाहरण।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Sample demo data only — verify real kiosk status on the AMC portal.',
      hi: 'केवल सैंपल डेमो डेटा — वास्तविक स्थिति AMC पोर्टल पर जाँचें।',
    },
    history: [
      { version: 'sample-v1', status: 'current', lastVerified: '2026-11-15', note: 'Stale sample fixture.' },
    ],
  },
  {
    id: 'demo-up-superseded-shift',
    category: 'wage_shift_dispute',
    tier: 'district',
    dataOrigin: 'illustrative_demo',
    stateCode: 'UP',
    state: 'Uttar Pradesh',
    district: 'Lucknow',
    localBody: 'Sample Municipal Zone 04',
    authority: 'District Relief & Labour Desk (Illustrative Demo)',
    ruleVersion: 'sample-shift-v2',
    status: 'current',
    sourceUrl: null,
    extraLinks: [{ label: 'Lucknow DDMA Portal', url: 'https://lucknow.nic.in/disaster-management/' }],
    lastVerified: '2026-12-24',
    maxAgeDays: 30,
    effectiveFrom: '2026-12-01',
    effectiveTo: '2027-06-30',
    title: {
      en: 'Sample Versioned Shift-Advisory History (v1 → v2)',
      hi: 'सैंपल संस्करणयुक्त शिफ्ट-सलाह इतिहास (v1 → v2)',
    },
    summary: {
      en: 'Illustrative demo showing how a superseded seasonal shift circular (v1) is preserved in audit history after a revised guidance entry (v2) is issued.',
      hi: 'नए संस्करण (v2) के आने पर पुराने शिफ्ट परिपत्र (v1) को इतिहास में सहेजने का सैंपल उदाहरण।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Sample demo data — does not establish legal shift rights.',
      hi: 'केवल सैंपल डेमो डेटा — कानूनी शिफ्ट अधिकार स्थापित नहीं करता।',
    },
    history: [
      { version: 'sample-shift-v1', status: 'superseded', lastVerified: '2026-12-01', note: 'Initial illustrative draft replaced by v2.' },
      { version: 'sample-shift-v2', status: 'current', lastVerified: '2026-12-24', note: 'Updated illustrative guidance adding rest/shade documentation reminders.' },
    ],
  },
  {
    id: 'demo-hr-power-clinic',
    category: 'power_outage',
    tier: 'local_body',
    dataOrigin: 'illustrative_demo',
    stateCode: 'HR',
    state: 'Haryana',
    district: 'Sample District',
    localBody: 'Sample Ward 09 — Health Annex',
    authority: 'Municipal Utility Desk (Illustrative Demo)',
    ruleVersion: 'sample-pwr-v1',
    status: 'incomplete',
    sourceUrl: null,
    extraLinks: [{ label: 'Haryana Labour Dept', url: 'https://hrylabour.gov.in/' }],
    lastVerified: '2026-12-20',
    maxAgeDays: 14,
    effectiveFrom: null,
    effectiveTo: null,
    title: {
      en: 'Sample Power Outage Impacting Shaded Clinic (No ETA)',
      hi: 'सैंपल बिजली कटौती से प्रभावित कूलिंग क्लिनिक (ETA उपलब्ध नहीं)',
    },
    summary: {
      en: 'Demonstrates transparent handling of power outage records where restoration ETA is unconfirmed and residents should not wait indoors without ventilation.',
      hi: 'बिजली सुधार समय अपुष्ट होने पर पारदर्शी चेतावनी दर्शाने वाला सैंपल रिकॉर्ड।',
    },
    conflictNote: null,
    dataGapNote: {
      en: 'Sample demo only: restoration ETA and backup cooling capacity are unknown.',
      hi: 'केवल सैंपल डेमो: सुधार समय और वैकल्पिक कूलिंग क्षमता अज्ञात है।',
    },
    history: [
      { version: 'sample-pwr-v1', status: 'incomplete', lastVerified: '2026-12-20', note: 'Illustrative incomplete outage record.' },
    ],
  },
];
