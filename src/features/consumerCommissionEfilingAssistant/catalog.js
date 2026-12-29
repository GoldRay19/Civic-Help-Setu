export const ISSUE_ID = 6880;
export const BASELINE_ISSUE_ID = 6860;
export const FEATURE_SLUG = 'consumer-commission-efiling-assistant';
export const ROUTE_PATH = `/learn/${FEATURE_SLUG}`;
export const FEATURE_TITLE = 'Consumer Commission E-Filing Readiness and Case Progress Assistant';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const EXPIRE_AFTER_DAYS = 365;

export const REPO_ISSUE_REPORT_URL =
  'https://github.com/GoldRay19/Civic-Help-Setu/issues/new';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'e-jagriti.gov.in',
  'consumerhelpline.gov.in',
  'consumeraffairs.gov.in',
  'ccpa.doca.gov.in',
  'ncdrc.nic.in',
  'nalsa.gov.in',
  'www.mahafood.gov.in',
  'edaakhil.nic.in',
  'confonet.nic.in',
]);

export const FRESHNESS_STATUSES = Object.freeze([
  'active',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'expired',
  'unverified',
  'superseded',
]);

export const LEGACY_FRESHNESS_STATUSES = Object.freeze([
  'active',
  'stale',
  'conflicting',
  'expired',
  'unverified',
]);

export const FRESHNESS_META = Object.freeze({
  active: {
    label: 'Active / Verified',
    description: 'Confirmed official source within the review window.',
  },
  stale: {
    label: 'Stale — re-verify',
    description: 'Beyond the 180-day review window or undergoing transition. Confirm live rules before acting.',
  },
  conflicting: {
    label: 'Conflicting guidance',
    description: 'Two published rules or notices disagree (for example, legacy heading labels vs amended rules).',
  },
  incomplete: {
    label: 'Incomplete details',
    description: 'Some local/state-specific fields (timelines, benches, or payment modes) are not published uniformly.',
  },
  unavailable: {
    label: 'Unavailable',
    description: 'Official HTTPS endpoint or local rule document could not be confirmed for direct linking.',
  },
  expired: {
    label: 'Expired / Review overdue',
    description: 'Last verified more than 365 days ago or past its stated validity period.',
  },
  unverified: {
    label: 'Unverified',
    description: 'Requires direct verification with the issuing authority or commission registry.',
  },
  superseded: {
    label: 'Superseded / Legacy',
    description: 'Replaced by a newer official portal or rule; retained transparently for readers citing older guides.',
  },
});

export const PUBLIC_VIEW_FORBIDDEN_FIELDS = Object.freeze([
  'complainantName',
  'oppositePartyName',
  'residentialAddress',
  'caseReference',
  'diaryNumber',
  'contactPhone',
  'contactEmail',
  'aadhaar',
  'pan',
  'bankAccount',
  'otp',
  'password',
  'evidenceNotes',
  'privateNotes',
  'rawSummary',
]);

export const SOURCE_CATALOG = Object.freeze([
  {
    id: 'ejagriti-portal',
    name: 'e-Jagriti Unified Consumer Commission Portal',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    tier: 'National',
    url: 'https://e-jagriti.gov.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (National, State & District Commissions — confirm bench onboarding)',
    ruleVersion: 'Launched 2025-01-01 (integrates e-Daakhil, OCMS, NCDRC CMS & CONFONET)',
    freshnessStatus: 'active',
    freshnessNote:
      'Unified digital filing, case-status, cause-list, and virtual hearing platform. Confirm whether your specific district commission uses any supplemental local filing instructions.',
    replacementUrl: null,
    conflictsWith: ['edaakhil-legacy', 'confonet-legacy'],
  },
  {
    id: 'nch-ingram',
    name: 'National Consumer Helpline (NCH / INGRAM — 1915)',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    tier: 'National',
    url: 'https://consumerhelpline.gov.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (Pre-litigation grievance redressal across States & UTs)',
    ruleVersion: 'Current operational portal (pre-litigation convergence framework)',
    freshnessStatus: 'active',
    freshnessNote:
      'Pre-litigation grievance channel, not a quasi-judicial commission. Registering at NCH does not pause the 2-year Section 69 limitation clock for filing before a Consumer Commission.',
    replacementUrl: null,
    conflictsWith: [],
  },
  {
    id: 'doca-rules',
    name: 'Department of Consumer Affairs — Acts, Rules & Notifications',
    issuingAuthority: 'Ministry of Consumer Affairs, Food & Public Distribution, India',
    tier: 'National',
    url: 'https://consumeraffairs.gov.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (Central statutory framework)',
    ruleVersion: 'CPA 2019 (Act 35 of 2019); CDRC Rules 2020; Jurisdiction Rules 2021 (G.S.R. 912(E))',
    freshnessStatus: 'conflicting',
    freshnessNote:
      'Rule 7 of the 2020 CDRC Rules still displays pre-2021 pecuniary tier headings (District up to ₹1 Cr, State ₹1–10 Cr, National > ₹10 Cr), while G.S.R. 912(E) (effective 2021-12-30) revised jurisdiction to ≤ ₹50 lakh / ₹50 lakh–₹2 crore / > ₹2 crore. Confirm payable fee in e-Jagriti or with the registry.',
    replacementUrl: null,
    conflictsWith: ['rule7-fee-heading-mismatch'],
  },
  {
    id: 'ccpa-authority',
    name: 'Central Consumer Protection Authority (CCPA)',
    issuingAuthority: 'Central Consumer Protection Authority, Government of India',
    tier: 'National',
    url: 'https://ccpa.doca.gov.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (Class-wide consumer rights & unfair trade practices)',
    ruleVersion: 'Consumer Protection Act, 2019 — Chapter III (Sections 10–27)',
    freshnessStatus: 'active',
    freshnessNote:
      'Handles class-wide misleading advertisements, unsafe product recalls, and unfair trade practices. Individual refund/compensation claims generally belong before a Consumer Commission.',
    replacementUrl: null,
    conflictsWith: [],
  },
  {
    id: 'ncdrc-portal',
    name: 'National Consumer Disputes Redressal Commission (NCDRC)',
    issuingAuthority: 'NCDRC, New Delhi (Apex Consumer Commission)',
    tier: 'National',
    url: 'https://ncdrc.nic.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (Original > ₹2 crore; appeals from State Commissions; revisions)',
    ruleVersion: 'CPA 2019 Sections 58–62 & NCDRC procedural circulars',
    freshnessStatus: 'active',
    freshnessNote:
      'Check published practice directions and cause lists alongside e-Jagriti when filing original complaints above ₹2 crore or appeals against State Commission orders.',
    replacementUrl: null,
    conflictsWith: [],
  },
  {
    id: 'nalsa-legal-aid',
    name: 'National Legal Services Authority (NALSA)',
    issuingAuthority: 'National Legal Services Authority, Government of India',
    tier: 'National',
    url: 'https://nalsa.gov.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (SLSA & District Legal Services Authorities — DLSA)',
    ruleVersion: 'Legal Services Authorities Act, 1987 (eligibility-based free legal aid)',
    freshnessStatus: 'active',
    freshnessNote:
      'Check whether you qualify for free legal aid through your State (SLSA) or District Legal Services Authority (DLSA). Eligibility is decided by the authority, not this tool.',
    replacementUrl: null,
    conflictsWith: [],
  },
  {
    id: 'mh-mahafood',
    name: 'Maharashtra Food, Civil Supplies & Consumer Protection Dept.',
    issuingAuthority: 'Government of Maharashtra',
    tier: 'State',
    url: 'https://www.mahafood.gov.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'Maharashtra (Mumbai Principal Bench; Nagpur & Aurangabad benches)',
    ruleVersion: 'State Consumer Protection administration (verify latest circular date)',
    freshnessStatus: 'incomplete',
    freshnessNote:
      'Department portal hosts administrative consumer-protection material, but district bench filing counters, local cause-list timings, and e-Jagriti transition circulars vary by bench. Confirm directly with the registry.',
    replacementUrl: 'https://e-jagriti.gov.in/',
    conflictsWith: [],
  },
  {
    id: 'state-direct-unavailable',
    name: 'State Commission Direct HTTPS Portal (State-Specific Notice Check)',
    issuingAuthority: 'Respective State Consumer Disputes Redressal Commission (SCDRC)',
    tier: 'State',
    url: null,
    lastVerified: '2026-12-29',
    applicableGeography: 'Delhi, Kerala, Karnataka, Uttar Pradesh, Tamil Nadu & other States/UTs',
    ruleVersion: 'State-specific filing & bench rules (HTTPS link not uniformly verified)',
    freshnessStatus: 'unavailable',
    freshnessNote:
      'Several legacy state commission domains use HTTP-only or shifting URLs. Use e-Jagriti and the Department of Consumer Affairs portal to locate the current verified notice, bench address, and local practice direction.',
    replacementUrl: 'https://e-jagriti.gov.in/',
    conflictsWith: [],
  },
  {
    id: 'edaakhil-legacy',
    name: 'e-Daakhil Legacy E-Filing Portal (Historical Reference)',
    issuingAuthority: 'National Informatics Centre / Department of Consumer Affairs',
    tier: 'National',
    url: 'https://edaakhil.nic.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (Legacy portal superseded by e-Jagriti)',
    ruleVersion: 'Pre-2025 e-Daakhil workflow (integrated into e-Jagriti from 2025-01-01)',
    freshnessStatus: 'superseded',
    freshnessNote:
      'Older guides (including baseline Issue #6860) still link to e-Daakhil. Verify current login, filing, and payment steps on e-Jagriti before starting a new filing.',
    replacementUrl: 'https://e-jagriti.gov.in/',
    conflictsWith: ['ejagriti-portal'],
  },
  {
    id: 'confonet-legacy',
    name: 'CONFONET Legacy Case Status Portal (Historical Reference)',
    issuingAuthority: 'National Informatics Centre / Consumer Commissions',
    tier: 'National',
    url: 'https://confonet.nic.in/',
    lastVerified: '2026-12-29',
    applicableGeography: 'India (Legacy case-status / cause-list portal)',
    ruleVersion: 'Legacy CONFONET system (migrating/integrated into e-Jagriti)',
    freshnessStatus: 'stale',
    freshnessNote:
      'Historical case records or older orders may still be referenced here during transition. Always cross-check active hearings and daily cause lists on e-Jagriti and the commission registry.',
    replacementUrl: 'https://e-jagriti.gov.in/',
    conflictsWith: ['ejagriti-portal'],
  },
  {
    id: 'district-registry-local',
    name: 'District Commission Registry & Local Filing Counter (Template Entry)',
    issuingAuthority: 'District Consumer Disputes Redressal Commission (DCDRC) Registry',
    tier: 'District',
    url: null,
    lastVerified: null,
    applicableGeography: 'District-level (local physical sets, affidavits & hearing mode vary)',
    ruleVersion: 'Local Registry Notice / Standing Order (verify in person or on e-Jagriti)',
    freshnessStatus: 'unverified',
    freshnessNote:
      'Hard-copy set counts, notarisation format, bilingual translation expectations, stamp/DD payment fallbacks, and virtual-hearing links differ by District Commission. Confirm directly before submission.',
    replacementUrl: 'https://e-jagriti.gov.in/',
    conflictsWith: [],
  },
]);

export const AUTHORITIES_MATRIX = Object.freeze([
  {
    level: 'Local / Field',
    body: 'Ward / Block Consumer Helpdesk, Municipal Grievance Cell, District Consumer Facilitation Counter, DLSA Front Office',
    role: 'Frontline orientation, local utility/civic pre-complaint intake, notarisation/translation logistics, physical filing counter queries (where permitted), and free legal-aid eligibility screening via DLSA.',
    sourceIds: ['nalsa-legal-aid', 'district-registry-local'],
  },
  {
    level: 'District',
    body: 'District Consumer Disputes Redressal Commission (DCDRC)',
    role: 'Original consumer complaints where consideration paid is up to ₹50 lakh (Section 34 CPA 2019 read with G.S.R. 912(E)), Consumer Mediation Cell (Section 74), review (Section 40), and execution (Sections 71–72).',
    sourceIds: ['ejagriti-portal', 'doca-rules', 'district-registry-local'],
  },
  {
    level: 'State',
    body: 'State Consumer Disputes Redressal Commission (SCDRC) & State Consumer Affairs Dept.',
    role: 'Original complaints where consideration paid exceeds ₹50 lakh up to ₹2 crore, appeals against District Commission orders within 45 days (Section 41, with 50% statutory deposit if ordered to pay), revision petitions, and regional bench notices.',
    sourceIds: ['ejagriti-portal', 'doca-rules', 'mh-mahafood', 'state-direct-unavailable'],
  },
  {
    level: 'National',
    body: 'NCDRC, Department of Consumer Affairs (e-Jagriti), NCH (1915) & CCPA',
    role: 'NCDRC handles original claims above ₹2 crore and State Commission appeals within 30 days (Section 51); e-Jagriti powers unified e-filing and tracking; NCH handles pre-litigation complaints; CCPA handles class-wide unfair trade practices.',
    sourceIds: ['ejagriti-portal', 'ncdrc-portal', 'nch-ingram', 'ccpa-authority', 'doca-rules'],
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'mh-state',
    label: 'Maharashtra (Principal Bench Mumbai / Nagpur / Aurangabad)',
    stateOrUt: 'Maharashtra',
    tierCoverage: 'State + District + Local',
    stateCommission: 'Maharashtra State Consumer Disputes Redressal Commission (Mumbai; benches at Nagpur & Aurangabad)',
    districtNote:
      'Maharashtra contains multiple district and additional district commissions (e.g., Mumbai Suburban, Pune, Thane). Verify territorial allocation by PIN code / residence (Section 34(2)(d)) and bench jurisdiction before filing.',
    localBodyNote:
      'Municipal corporations (BMC, PMC, TMC) and Gram Panchayats handle civic service grievances separately; unpaid sovereign municipal taxes or statutory duties are generally distinct from paid consumer services.',
    languageNote:
      'Verify whether annexures in Marathi or regional languages require English translation for State/National appellate benches.',
    caveats: [
      'Confirm whether the specific District Commission requires physical hard-copy sets after e-Jagriti registration.',
      'Check bench assignment (Mumbai vs Nagpur vs Aurangabad) for State Commission appeals.',
    ],
    sourceIds: ['ejagriti-portal', 'mh-mahafood', 'doca-rules', 'district-registry-local'],
    profileFreshness: 'incomplete',
  },
  {
    id: 'dl-nct',
    label: 'Delhi (NCT) — Vikas Bhawan Principal Bench & District Commissions',
    stateOrUt: 'Delhi (NCT)',
    tierCoverage: 'UT / State + District + Local',
    stateCommission: 'Delhi State Consumer Disputes Redressal Commission (Vikas Bhawan, I.P. Estate, New Delhi)',
    districtNote:
      'Delhi divides district commissions across revenue/zone jurisdictions (e.g., Central, New Delhi, South, West, East, North). Confirm exact district commission mapping on e-Jagriti before uploading.',
    localBodyNote:
      'For MCD, NDMC, or Delhi Jal Board matters, check whether the dispute is a paid metered service deficiency versus a statutory municipal/tax matter.',
    languageNote:
      'Verify current virtual/hybrid hearing link procedures and mediation cell scheduling published by the commission.',
    caveats: [
      'Legacy Delhi state commission domain is HTTP-only in several references — verify current notices through e-Jagriti and official circulars.',
      'Confirm whether physical affidavit verification or self-attested scan rules apply to your filing type.',
    ],
    sourceIds: ['ejagriti-portal', 'state-direct-unavailable', 'doca-rules', 'district-registry-local'],
    profileFreshness: 'incomplete',
  },
  {
    id: 'ka-state',
    label: 'Karnataka (Bengaluru Principal Bench & District Commissions)',
    stateOrUt: 'Karnataka',
    tierCoverage: 'State + District + Local',
    stateCommission: 'Karnataka State Consumer Disputes Redressal Commission (Bengaluru)',
    districtNote:
      'Bengaluru has multiple Urban/Additional District Commissions alongside district commissions across Karnataka. Check the exact commission mapping before uploading.',
    localBodyNote:
      'Distinguish paid consumer utilities/services (e.g., telecom, insurance, housing) from BBMP/municipal civic works or statutory assessments.',
    languageNote:
      'Confirm Kannada/English document translation requirements when escalating from a District Commission to the State Commission or NCDRC.',
    caveats: [
      'State-level HTTPS practice-direction URL is not uniformly verified; verify scrutiny checklists directly through e-Jagriti and the registry.',
      'Confirm fee payment mode accepted if e-Jagriti online payment encounters downtime.',
    ],
    sourceIds: ['ejagriti-portal', 'state-direct-unavailable', 'doca-rules', 'district-registry-local'],
    profileFreshness: 'unverified',
  },
  {
    id: 'kl-state',
    label: 'Kerala (Thiruvananthapuram SCDRC & District Commissions)',
    stateOrUt: 'Kerala',
    tierCoverage: 'State + District + Local',
    stateCommission: 'Kerala State Consumer Disputes Redressal Commission (Vazhuthacaud, Thiruvananthapuram)',
    districtNote:
      'District commissions operate across districts including Ernakulam, Kozhikode, Kollam, and Thiruvananthapuram. Verify sitting days and camp-bench schedules locally.',
    localBodyNote:
      'Local self-government institutions (Corporations, Municipalities, Panchayats) handle public civic services separately unless a specific paid commercial service relationship applies.',
    languageNote:
      'Confirm Malayalam document translation rules when filing appeals or revisions before higher commissions.',
    caveats: [
      'Legacy state CDRC site appears over HTTP in several directories; check e-Jagriti for active filings and cause lists.',
      'Verify district-level mediation cell referral schedule with the registry.',
    ],
    sourceIds: ['ejagriti-portal', 'state-direct-unavailable', 'doca-rules', 'district-registry-local'],
    profileFreshness: 'incomplete',
  },
  {
    id: 'up-state',
    label: 'Uttar Pradesh (Lucknow SCDRC & District Commissions)',
    stateOrUt: 'Uttar Pradesh',
    tierCoverage: 'State + District + Local',
    stateCommission: 'State Consumer Disputes Redressal Commission, Uttar Pradesh (Lucknow)',
    districtNote:
      'UP has high filing volume across district commissions; verify filing scrutiny timelines, defect-cure windows, and district bench assignment carefully.',
    localBodyNote:
      'Municipal Nagar Nigam / Jal Sansthan disputes and electricity billing matters may also have parallel statutory forums (e.g., Electricity CGRF/Ombudsman).',
    languageNote:
      'Confirm Hindi/English translation expectations for annexures sent to NCDRC or appellate benches.',
    caveats: [
      'Physical copy submission requirements and counter timings can differ by district commission.',
      'Always save the e-Jagriti acknowledgement number and check daily cause lists for adjournments.',
    ],
    sourceIds: ['ejagriti-portal', 'state-direct-unavailable', 'doca-rules', 'district-registry-local'],
    profileFreshness: 'unverified',
  },
  {
    id: 'tn-state',
    label: 'Tamil Nadu (Chennai SCDRC & Regional Benches)',
    stateOrUt: 'Tamil Nadu',
    tierCoverage: 'State + District + Local',
    stateCommission: 'Tamil Nadu State Consumer Disputes Redressal Commission (Chennai & Circuit Benches)',
    districtNote:
      'Check territorial coverage for Chennai (North/South) and regional circuit benches before submitting State appeals or original filings.',
    localBodyNote:
      'Municipal/local-body civic grievances are separate from consumer commission disputes unless arising from paid goods or services.',
    languageNote:
      'Confirm Tamil-to-English certified translation norms for appellate records where required.',
    caveats: [
      'Circuit bench sitting dates change by notification; verify on e-Jagriti and the State Commission registry.',
      'Do not rely on outdated e-Daakhil fee/portal screenshots.',
    ],
    sourceIds: ['ejagriti-portal', 'state-direct-unavailable', 'doca-rules', 'district-registry-local'],
    profileFreshness: 'unverified',
  },
  {
    id: 'central-ncdrc',
    label: 'Central / National — NCDRC (Original > ₹2 Cr or State Appeals)',
    stateOrUt: 'All India (Central)',
    tierCoverage: 'National',
    stateCommission: 'Not applicable — National Consumer Disputes Redressal Commission (NCDRC), New Delhi',
    districtNote:
      'Use NCDRC when consideration paid exceeds ₹2 crore, or for Section 51 appeals against State Commission orders (within 30 days) and Section 58(1)(b) revision petitions.',
    localBodyNote:
      'Do not bypass District or State Commissions for smaller claims unless a specific statutory rule or transfer order applies.',
    languageNote:
      'Confirm English translation, pagination, notarised affidavit, and certified-copy annexure requirements per NCDRC practice directions.',
    caveats: [
      'Appeals from State Commissions generally require a 50% statutory deposit of any amount ordered to be paid (Section 51 proviso).',
      'Appeals from NCDRC orders lie before the Supreme Court of India within 30 days (Section 62).',
    ],
    sourceIds: ['ejagriti-portal', 'ncdrc-portal', 'doca-rules'],
    profileFreshness: 'active',
  },
  {
    id: 'other-unconfirmed',
    label: 'Other State / UT / District (Rules Not Pre-Loaded)',
    stateOrUt: 'Other / Unconfirmed Geography',
    tierCoverage: 'Central baseline + Unconfirmed local variations',
    stateCommission: 'Confirm exact SCDRC name, bench & address on e-Jagriti',
    districtNote:
      'No state- or district-specific filing timings, copy counts, or local payment fallbacks are assumed here. Verify every local rule with the registry.',
    localBodyNote:
      'Check whether your district, autonomous council, or union territory has special circuit-bench or regional-language requirements.',
    languageNote:
      'Verify official filing language and certified translation rules before uploading annexures.',
    caveats: [
      'Central CPA 2019 thresholds and timelines are shown as baseline statutory references only — do not assume local registry practice is identical.',
      'Confirm directly with your DCDRC / SCDRC registry or local DLSA before paying fees or dispatching hard copies.',
    ],
    sourceIds: ['ejagriti-portal', 'doca-rules', 'nalsa-legal-aid', 'district-registry-local'],
    profileFreshness: 'incomplete',
  },
]);

export const DISPUTE_CATEGORIES = Object.freeze([
  {
    id: 'ecommerce-goods',
    label: 'E-commerce, retail goods & warranty defects',
    exclusionWarning: null,
    parallelForum: 'National Consumer Helpline (1915) for pre-litigation resolution; CCPA only for class-wide unfair trade practices or recalls.',
    notes: 'Keep invoice, order ID, delivery proof, photos of defect, and written grievance emails. Territorial filing under Section 34(2)(d) can be where you reside.',
  },
  {
    id: 'banking-insurance-financial',
    label: 'Banking, insurance claims & financial services',
    exclusionWarning:
      'Verify whether a sectoral Ombudsman (RBI Integrated Ombudsman / IRDAI Bima Bharosa / SEBI SCORES) offers a faster parallel path, and ensure the service was not solely for resale or commercial profit.',
    parallelForum: 'RBI / IRDAI / SEBI grievance portals (distinct from Consumer Commissions; confirm limitation clock if trying parallel channels).',
    notes: 'Never upload OTPs, card numbers, CVVs, or full bank credentials into this planning tool.',
  },
  {
    id: 'housing-realestate',
    label: 'Housing, builder delay & apartment deficiency',
    exclusionWarning:
      'Real-estate disputes may also fall under State RERA authorities. Check whether concurrent or elected remedies affect your strategy with a qualified lawyer.',
    parallelForum: 'State RERA Authority (check local state jurisdiction and election-of-remedy principles).',
    notes: 'Pecuniary jurisdiction depends on consideration actually paid — not claimed interest or compensation.',
  },
  {
    id: 'utility-telecom-transport',
    label: 'Electricity, water, telecom, airline or transport',
    exclusionWarning:
      'Electricity Act Sections 126/135 (unauthorized use / theft assessments) and certain statutory tariff challenges fall outside ordinary Consumer Commission relief.',
    parallelForum: 'Electricity CGRF/Ombudsman, TRAI/telecom appellate authority, or DGCA AirSewa as applicable.',
    notes: 'Keep bill copies, complaint dockets, outage logs, and operator responses.',
  },
  {
    id: 'medical-education-service',
    label: 'Paid healthcare, education or private service deficiency',
    exclusionWarning:
      'Free government hospital care or purely sovereign/statutory functions, and certain core university/statutory examination matters, may face maintainability objections under Supreme Court precedents. Confirm maintainability before filing.',
    parallelForum: 'State Medical Council / Clinical Establishments Authority / UGC-regulatory grievance cells where applicable.',
    notes: 'Do not enter sensitive medical diagnoses or personal health records in this browser tool.',
  },
  {
    id: 'commercial-or-employment',
    label: 'Commercial / resale purchase, employment or free sovereign service',
    exclusionWarning:
      'High exclusion risk: under Section 2(7) of CPA 2019, goods/services bought strictly for resale or commercial purpose (outside the self-employment livelihood exception), personal service/employment contracts, and free non-paid services are generally excluded from Consumer Commissions.',
    parallelForum: 'Civil court, Labour Commissioner/Tribunal, Commercial Court, or Administrative Grievance portal depending on the dispute.',
    notes: 'This tool cannot make a legal determination on whether you qualify as a "consumer". Consult a qualified lawyer or DLSA before paying filing fees.',
  },
]);

export const FILING_TYPES = Object.freeze([
  { id: 'original', label: 'New consumer complaint (original filing)' },
  { id: 'defect-cure', label: 'Defect / scrutiny objection reply' },
  { id: 'case-progress', label: 'Track ongoing case progress / cause list' },
  { id: 'appeal-district-to-state', label: 'Appeal: District order → State Commission (Sec 41)' },
  { id: 'appeal-state-to-national', label: 'Appeal: State order → NCDRC (Sec 51)' },
  { id: 'appeal-national-to-sc', label: 'Appeal: NCDRC order → Supreme Court (Sec 62)' },
  { id: 'review', label: 'Review application — error on face of record (Sec 40/50/60)' },
  { id: 'execution', label: 'Execution / non-compliance of order (Sec 71/72)' },
]);

export const RULE_7_FEE_SLABS = Object.freeze([
  { minExclusive: -1, maxInclusive: 500000, feeInr: 0, label: 'Up to ₹5 lakh', rule2020Heading: 'District', rule2021Forum: 'District' },
  { minExclusive: 500000, maxInclusive: 1000000, feeInr: 200, label: 'Above ₹5 lakh to ₹10 lakh', rule2020Heading: 'District', rule2021Forum: 'District' },
  { minExclusive: 1000000, maxInclusive: 2000000, feeInr: 400, label: 'Above ₹10 lakh to ₹20 lakh', rule2020Heading: 'District', rule2021Forum: 'District' },
  { minExclusive: 2000000, maxInclusive: 5000000, feeInr: 1000, label: 'Above ₹20 lakh to ₹50 lakh', rule2020Heading: 'District', rule2021Forum: 'District' },
  { minExclusive: 5000000, maxInclusive: 10000000, feeInr: 2000, label: 'Above ₹50 lakh to ₹1 crore', rule2020Heading: 'District', rule2021Forum: 'State' },
  { minExclusive: 10000000, maxInclusive: 20000000, feeInr: 2500, label: 'Above ₹1 crore to ₹2 crore', rule2020Heading: 'State', rule2021Forum: 'State' },
  { minExclusive: 20000000, maxInclusive: 40000000, feeInr: 3000, label: 'Above ₹2 crore to ₹4 crore', rule2020Heading: 'State', rule2021Forum: 'National' },
  { minExclusive: 40000000, maxInclusive: 60000000, feeInr: 4000, label: 'Above ₹4 crore to ₹6 crore', rule2020Heading: 'State', rule2021Forum: 'National' },
  { minExclusive: 60000000, maxInclusive: 80000000, feeInr: 5000, label: 'Above ₹6 crore to ₹8 crore', rule2020Heading: 'State', rule2021Forum: 'National' },
  { minExclusive: 80000000, maxInclusive: 100000000, feeInr: 6000, label: 'Above ₹8 crore to ₹10 crore', rule2020Heading: 'State', rule2021Forum: 'National' },
  { minExclusive: 100000000, maxInclusive: Infinity, feeInr: 7500, label: 'Above ₹10 crore', rule2020Heading: 'National', rule2021Forum: 'National' },
]);

export const CHECKLIST_GROUPS = Object.freeze([
  {
    id: 'jurisdiction-rules',
    heading: 'Jurisdiction, limitation & official rule check',
    sourceId: 'doca-rules',
    items: [
      { id: 'jr-1', text: 'Confirm you are a "consumer" (not resale/commercial outside self-employment livelihood) under Section 2(7) CPA 2019.', required: true },
      { id: 'jr-2', text: 'Calculate pecuniary forum strictly from actual consideration PAID (≤ ₹50 lakh District; > ₹50 lakh–₹2 crore State; > ₹2 crore National).', required: true },
      { id: 'jr-3', text: 'Confirm territorial filing basis (e.g., where complainant resides/works under Section 34(2)(d), or opposite party / cause of action).', required: true },
      { id: 'jr-4', text: 'Check 2-year limitation window from cause of action (Section 69); prepare delay-condonation application if overdue.', required: true },
      { id: 'jr-5', text: 'Verify current Rule 7 filing fee and accepted payment method directly on e-Jagriti or with the registry.', required: true },
    ],
  },
  {
    id: 'filing-packet',
    heading: 'Core complaint packet & e-Jagriti PDF formatting',
    sourceId: 'ejagriti-portal',
    items: [
      { id: 'fp-1', text: 'Prepare index sheet with sequential page numbers matching every PDF bookmark/exhibit.', required: true },
      { id: 'fp-2', text: 'Draft synopsis / list of dates & events (chronological, concise, factual).', required: true },
      { id: 'fp-3', text: 'Include Memo of Parties with accurate legal entity names, addresses, and contact info for notice service (keep OUT of public views).', required: true },
      { id: 'fp-4', text: 'Draft Complaint Petition stating facts, cause of action, jurisdiction clause, limitation statement, and specific relief sought.', required: true },
      { id: 'fp-5', text: 'Attach signed Affidavit verifying complaint facts (check local notarisation/self-attestation notice).', required: true },
      { id: 'fp-6', text: 'Verify PDFs are legible, searchable/OCR where needed, properly rotated, and within e-Jagriti upload size limits.', required: false },
    ],
  },
  {
    id: 'evidence-annexures',
    heading: 'Evidence annexures & pre-litigation proof',
    sourceId: 'nch-ingram',
    items: [
      { id: 'ea-1', text: 'Compile invoice, receipt, agreement, booking confirmation, or proof of consideration paid (Annexure A-1, A-2…).', required: true },
      { id: 'ea-2', text: 'Attach written prior notice / emails / grievance tickets / NCH docket proof sent to the opposite party.', required: true },
      { id: 'ea-3', text: 'Save objective defect photos, service reports, delivery logs, or technical/inspection notes.', required: false },
      { id: 'ea-4', text: 'Mask or omit unrelated sensitive identity/financial credentials (passwords, OTPs, CVV, full Aadhaar) except where legally required in the official portal.', required: true },
    ],
  },
  {
    id: 'post-filing-progress',
    heading: 'Scrutiny, hearing & escalation readiness',
    sourceId: 'ejagriti-portal',
    items: [
      { id: 'pf-1', text: 'Save the official e-Jagriti filing/diary number and payment receipt privately (never post publicly).', required: true },
      { id: 'pf-2', text: 'Check e-Jagriti scrutiny alerts regularly to cure any defect objections promptly before rejection.', required: true },
      { id: 'pf-3', text: 'Track daily cause lists, virtual-hearing links, and adjournment notices directly on e-Jagriti / Commission notice board.', required: true },
      { id: 'pf-4', text: 'Note certified-copy receipt date immediately upon disposal so appeal (45d/30d) or review (30d) deadlines are tracked safely.', required: false },
    ],
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'pre-filing',
    step: 1,
    title: 'Pre-litigation notice & NCH (1915)',
    window: 'Before filing (watch 2-year clock)',
    summary: 'Send a written grievance/notice to the opposite party and optionally lodge a pre-litigation complaint on NCH (1915). Keep proof of delivery.',
    caution: 'NCH registration does NOT stop or extend the Section 69 2-year filing deadline.',
    sourceId: 'nch-ingram',
  },
  {
    id: 'efiling-upload',
    step: 2,
    title: 'e-Jagriti account, upload & fee payment',
    window: 'Day 0',
    summary: 'Create/verify account on e-Jagriti, enter party/claim metadata, upload indexed petition + affidavit + annexures, and pay applicable Rule 7 fee.',
    caution: 'Do not assume legacy e-Daakhil credentials or screenshots reflect the current portal screen.',
    sourceId: 'ejagriti-portal',
  },
  {
    id: 'scrutiny-defect',
    step: 3,
    title: 'Registry scrutiny & defect cure',
    window: 'Varies by commission workload',
    summary: 'The Commission registry checks index, pagination, affidavit, memo of parties, jurisdiction, fee receipt, and legibility before assigning a case number.',
    caution: 'Unresolved scrutiny defects stall registration; respond directly in the official portal defect window.',
    sourceId: 'ejagriti-portal',
  },
  {
    id: 'admission',
    step: 4,
    title: 'Admission hearing (21-day rule)',
    window: 'Ordinarily within 21 days of filing (Sec 36)',
    summary: 'Commission decides whether to admit or reject the complaint. Rejection requires giving the complainant an opportunity of being heard; otherwise deemed admitted after 21 days (Sec 36(3)).',
    caution: 'Verify the actual order sheet before assuming deemed admission.',
    sourceId: 'doca-rules',
  },
  {
    id: 'notice-reply',
    step: 5,
    title: 'Notice & opposite-party written version',
    window: '30 days + max 15 days extension (Sec 38(2)(a))',
    summary: 'After admission, notice goes to the opposite party to file its written version within 30 days (extendable up to 15 extra days — 45-day cap).',
    caution: 'Check proof of notice delivery/service in the order sheet; defective service delays hearings.',
    sourceId: 'doca-rules',
  },
  {
    id: 'mediation',
    step: 6,
    title: 'Consumer Mediation Cell referral',
    window: 'Consent-based (Sec 37 / Sec 74)',
    summary: 'If settlement appears possible, both parties may consent to referral to the attached Consumer Mediation Cell.',
    caution: 'Mediation is voluntary; confirm settlement terms carefully in writing before recording closure.',
    sourceId: 'doca-rules',
  },
  {
    id: 'evidence-hearing',
    step: 7,
    title: 'Evidence affidavits, rejoinder & arguments',
    window: 'Per Commission order sheet',
    summary: 'Both sides file evidence affidavits, written arguments, and lab/expert reports if required, followed by oral/virtual hearings.',
    caution: 'Check cause list the evening before every scheduled date for bench changes or virtual links.',
    sourceId: 'ejagriti-portal',
  },
  {
    id: 'disposal-order',
    step: 8,
    title: 'Disposal & certified copy of order',
    window: '3 months target (5 months with lab testing, Sec 38(7))',
    summary: 'Statutory target disposal timelines are 3 months (no testing) or 5 months (testing required), though actual pendency varies by bench.',
    caution: 'Save the official signed order and certified-copy date — appeal clocks depend on order/receipt rules.',
    sourceId: 'ncdrc-portal',
  },
  {
    id: 'execution',
    step: 9,
    title: 'Execution / non-compliance (if order ignored)',
    window: 'After compliance period lapses',
    summary: 'Enforce unpaid/unfulfilled orders via Section 71 (civil execution under Order XXI CPC) or Section 72 (penal non-compliance: 1 month–3 years or ₹25,000–₹1 lakh fine or both).',
    caution: 'Check whether the opposite party obtained a stay order in an appeal before initiating execution.',
    sourceId: 'doca-rules',
  },
  {
    id: 'review-appeal',
    step: 10,
    title: 'Review or Appeal to higher tier',
    window: 'Review: 30d · D→S: 45d · S→N: 30d · N→SC: 30d',
    summary: 'Review (Sec 40/50/60) applies only to an error apparent on the face of the record. Appeals go District→State (Sec 41, 45 days), State→NCDRC (Sec 51, 30 days), NCDRC→Supreme Court (Sec 62, 30 days).',
    caution: 'Appellants ordered to pay money must generally deposit 50% of the awarded amount (Secs 41 & 51).',
    sourceId: 'ncdrc-portal',
  },
]);

export const PORTAL_STATUS_EXPLANATIONS = Object.freeze([
  {
    code: 'draft-saved',
    term: 'Draft / Incomplete Submission',
    stage: 'Pre-registration',
    meaning: 'The filing has been started in e-Jagriti but has not been finally submitted or paid.',
    nextStep: 'Review mandatory fields, PDF attachments, and fee receipt before clicking final submit.',
    escalation: 'None yet — filing clock is NOT met until successfully submitted.',
  },
  {
    code: 'scrutiny-defect',
    term: 'Under Scrutiny / Defect Raised',
    stage: 'Scrutiny',
    meaning: 'The registry identified a formatting, pagination, fee, affidavit, memo-of-parties, or territorial/pecuniary issue.',
    nextStep: 'Read the exact defect remark on e-Jagriti and re-upload corrected indexed PDFs within the portal window.',
    escalation: 'Ask the Commission registry helpdesk if a defect remark is unclear or contradictory.',
  },
  {
    code: 'registered-pending-admission',
    term: 'Registered / Pending Admission',
    stage: 'Admission',
    meaning: 'Scrutiny passed and a case number has been assigned, awaiting the bench admission decision.',
    nextStep: 'Monitor the next date in the daily cause list and keep proof of upload ready for virtual/physical admission hearing.',
    escalation: 'If significantly past 21 days without listing, request a status check from the Registrar.',
  },
  {
    code: 'admitted-notice-issued',
    term: 'Admitted / Notice Issued',
    stage: 'Notice & Service',
    meaning: 'The complaint was admitted and notice is being dispatched to the opposite party.',
    nextStep: 'Track service status (dasti/postal/electronic) and confirm when the 30+15 day written-version clock begins.',
    escalation: 'Request fresh notice or permitted substituted service if notice returns unserved.',
  },
  {
    code: 'written-version-awaited',
    term: 'Awaiting Written Version / Ex-Parte',
    stage: 'Pleadings',
    meaning: 'Waiting for the opposite party reply within the statutory 30-day (+ max 15-day) period; or proceeding ex-parte after default.',
    nextStep: 'Prepare rejoinder and evidence affidavit once written version is uploaded.',
    escalation: 'Ensure objections to delayed replies are recorded respectfully on the order sheet.',
  },
  {
    code: 'mediation-referred',
    term: 'Referred to Mediation Cell',
    stage: 'Mediation',
    meaning: 'Parties consented to explore settlement through the Consumer Mediation Cell (Section 74).',
    nextStep: 'Prepare acceptable settlement bounds and confirm scheduled mediation dates.',
    escalation: 'If mediation fails, the case returns to the Commission bench for adjudication.',
  },
  {
    code: 'reserved-for-orders',
    term: 'Arguments Heard / Reserved for Orders',
    stage: 'Final Order',
    meaning: 'Both sides concluded arguments and the bench is preparing the written order.',
    nextStep: 'Check the official orders/judgments tab on e-Jagriti regularly for upload and certified-copy rules.',
    escalation: 'Inquire politely with the registry if an order remains unpublished for an unusually long period.',
  },
  {
    code: 'disposed',
    term: 'Disposed (Allowed / Partly Allowed / Dismissed)',
    stage: 'Post-order',
    meaning: 'Final order passed. Note whether compliance deadline, interest, refund, or dismissal conditions apply.',
    nextStep: 'Obtain certified copy; monitor compliance period; evaluate Section 71/72 execution or Section 40/41/51/62 review/appeal.',
    escalation: 'Consider DLSA legal aid or a qualified consumer lawyer before filing an appeal.',
  },
  {
    code: 'execution-pending',
    term: 'Execution Application (EA) Pending',
    stage: 'Enforcement',
    meaning: 'Proceedings are underway under Section 71 (civil decree execution) or Section 72 (penal non-compliance).',
    nextStep: 'Verify whether any appeal stay order exists and monitor asset/recovery notices with the registry.',
    escalation: 'Confirm next EA date on cause list; consult counsel for non-bailable warrant / attachment procedures.',
  },
  {
    code: 'portal-mismatch',
    term: 'Status Missing / Conflicting / Portal Unavailable',
    stage: 'Data quality / outage',
    meaning: 'e-Jagriti and legacy CONFONET/e-Daakhil records disagree, a cause list is delayed, or the portal returns an error.',
    nextStep: 'Do NOT assume a hearing is cancelled. Save a timestamped screenshot (without exposing it publicly) and confirm with the Commission registry.',
    escalation: 'Check the official notice board or registry contact published on e-Jagriti / Commission office.',
  },
]);
