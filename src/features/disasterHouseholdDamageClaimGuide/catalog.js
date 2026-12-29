/**
 * @file catalog.js
 * @description Bundled static catalog for the Disaster Relief Household Damage
 * Assessment and Claim Guide (#7322).
 *
 * Safeguards & Accuracy Policy:
 * - Every rule, fee statement, deadline statement, and authority detail links
 *   to an official HTTPS `.gov.in` / `.nic.in` source record via `sourceId`.
 * - Never invent rupee relief amounts, state-specific filing deadlines, office
 *   phone numbers, officer names, or live claim statuses.
 * - Missing, conflicting, expired (>180 days), or unavailable information is
 *   surfaced transparently via `freshnessState`.
 * - Non-live illustrative scenarios are strictly tagged `dataKind: 'illustrative_demo'`.
 */

export const GUIDE_META = Object.freeze({
  id: 'disaster-relief-household-damage-claim-guide',
  issueNumber: 7322,
  referenceDate: '2026-12-29',
  staleThresholdDays: 180,
  emergencyNumber: '112',
  disclaimerShort:
    'Independent informational guide only — not a government portal, not live claim tracking, and not a guarantee of relief eligibility or payment.',
  version: '2026.12.1',
});

export const FRESHNESS_LABELS = Object.freeze({
  verified: Object.freeze({
    code: '[VERIFIED]',
    label: 'Verified official reference',
    description: 'Official HTTPS .gov.in/.nic.in URL reviewed within the last 180 days.',
  }),
  outdated: Object.freeze({
    code: '[OUTDATED]',
    label: 'Needs re-verification',
    description: 'Last verified more than 180 days ago. Confirm active circular before relying.',
  }),
  conflicting: Object.freeze({
    code: '[CONFLICT]',
    label: 'Conflicting official guidance',
    description: 'Multiple official pages/mirrors differ or state circulars may override older orders.',
  }),
  unavailable: Object.freeze({
    code: '[UNAVAILABLE]',
    label: 'Public data unavailable',
    description: 'No uniform live public status feed or consolidated schedule is available here.',
  }),
  incomplete: Object.freeze({
    code: '[INCOMPLETE]',
    label: 'Incomplete local coverage',
    description: 'State or district notification details vary locally and are not hardcoded here.',
  }),
});

export const TIER_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'central',
    label: 'Central / National Framework',
    shortLabel: 'Central',
    authorityName: 'Ministry of Home Affairs (Disaster Management Division) & NDMA',
    roleSummary:
      'Sets the national disaster management framework, SACHET hazard alerts, and broad SDRF/NDRF relief norm guidance.',
    feeRule:
      'No central citizen fee is listed in this guide for reading norms; confirm state/UT orders before paying any fee for copies or certificates.',
    deadlineRule:
      'Broad national norms do not set one uniform household filing deadline across all states; check the active State/District notification.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'state',
    label: 'State / UT Revenue & Relief Department / SDMA',
    shortLabel: 'State / SDMA',
    authorityName: 'State Disaster Management Authority (SDMA) / Relief Commissioner',
    roleSummary:
      'Issues state-specific relief circulars, approved disaster notifications, top-up assistance rules, portal notices, and appeal forums.',
    feeRule:
      'Fee rules for relief applications or certified record copies depend on the active State/UT notification; do not pay unauthorized agents.',
    deadlineRule:
      'State circulars define intimation windows and re-verification timelines; verify the latest notified circular for your disaster event.',
    sourceId: 'src_india_states',
  }),
  Object.freeze({
    id: 'district',
    label: 'District Administration / DDMA / Collectorate',
    shortLabel: 'District / DDMA',
    authorityName: 'District Disaster Management Authority (DDMA) / District Collector / SDM',
    roleSummary:
      'Coordinates emergency shelters, authorizes field assessment teams, reviews panchnama files, approves relief sanctions, and hears district objections.',
    feeRule:
      'Statutory district relief disbursement carries no brokerage; confirm any certified-copy fee solely at the official Collectorate/SDM counter.',
    deadlineRule:
      'Assessment camp dates and objection windows are announced per disaster event by the District Collector/DDMA; no universal day count is hardcoded.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'local_body',
    label: 'Tehsil / Patwari / Gram Panchayat / ULB Ward',
    shortLabel: 'Local / Field',
    authorityName: 'Tehsildar / Revenue Inspector / Patwari / Municipal Ward Office',
    roleSummary:
      'First point for logging household damage intimation, coordinating joint field inspection (panchnama), and forwarding verified lists to the district.',
    feeRule:
      'Do not pay unofficial charges for field visits or listing. Verify official receipt requirements with the Tehsil or Ward office.',
    deadlineRule:
      'Report damage as soon as it is safe to do so; local survey drives close according to the active district/tehsil notice.',
    sourceId: 'src_ndmindia',
  }),
]);

export const HAZARD_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'flood_inundation',
    label: 'Flood / Flash Flood / Waterlogging',
    emergencyNote:
      'Move to higher ground or a designated relief shelter first. Avoid wading through moving floodwater or near downed power lines. Call 112 for immediate rescue.',
    assessmentNuance:
      'Officials typically inspect water-level marks, foundation/wall softening, duration of inundation, and damage to essential household articles once water recedes.',
    variationWarning:
      'Temporary waterlogging without structural or essential-article loss is treated differently from notified flood house-damage claims depending on state orders.',
    sourceId: 'src_sachet',
  }),
  Object.freeze({
    id: 'cyclone_storm',
    label: 'Cyclone / Severe Storm / Gale Wind',
    emergencyNote:
      'Prioritize evacuation advisories and SACHET alerts before staying to guard property. Call 112 for trapped persons or blocked emergency access.',
    assessmentNuance:
      'Common assessment points include roof loss (sheets/tiles/thatch), wall cracks, uprooted-tree impact, and secondary rain damage.',
    variationWarning:
      'Coastal and non-coastal states issue separate post-cyclone circulars; tenant and temporary-shed eligibility varies by active notification.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'earthquake_collapse',
    label: 'Earthquake / Structural Collapse',
    emergencyNote:
      'Do not re-enter cracked or tilted buildings until cleared for safety. Move to open ground away from walls and power lines. Call 112 for rescue.',
    assessmentNuance:
      'Structural stability checks are normally distinct from compensation measurement. Never disturb unsafe rubble merely to photograph items.',
    variationWarning:
      'Only notified disaster events and structural assessments sanctioned by the competent authority determine relief categories; private repairs before inspection may affect verification.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'landslide_debris',
    label: 'Landslide / Mudslide / Debris Flow',
    emergencyNote:
      'Evacuate immediately if ground cracks, leaning poles, or rumbling slopes appear. Do not return during heavy rain alerts. Call 112.',
    assessmentNuance:
      'Field teams generally check debris ingress, plot stability, retaining-wall failure, and whether the dwelling remains habitable.',
    variationWarning:
      'In hilly states, relocation orders and house-damage relief may follow separate state/DDMA proceedings. Check both orders before concluding eligibility.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'drought_heatwave',
    label: 'Severe Drought / Extreme Heatwave',
    emergencyNote:
      'If anyone shows heatstroke, fainting, confusion, or severe dehydration, seek emergency medical care or call 112 immediately.',
    assessmentNuance:
      'Drought and extreme heat typically involve water-supply, medical, livelihood, or notified scarcity measures rather than sudden structural house-damage panchnamas.',
    variationWarning:
      'Structural house-damage norms usually do NOT apply to drought or heatwave complaints unless a specific state notification covers the loss.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'fire_lightning',
    label: 'Accidental Fire / Lightning',
    emergencyNote:
      'Evacuate people first, shut off gas/power only if safely accessible, and call 112 for fire and medical emergency response.',
    assessmentNuance:
      'State relief offices commonly request a fire-service incident report, police GD/report (if applicable), and revenue panchnama before processing claims.',
    variationWarning:
      'Whether an individual accidental fire qualifies under State Disaster Relief funds vs. a separate state discretionary/ex-gratia order varies strictly by state notification.',
    sourceId: 'src_ndmindia',
  }),
]);

export const PATHWAY_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'report_damage',
    label: 'Report Household Damage',
    summary: 'Log damage safely after emergency needs are met, without treating it as an approved claim.',
  }),
  Object.freeze({
    id: 'assessment_visit',
    label: 'Prepare for Assessment Visit',
    summary: 'Understand joint inspection / panchnama visits, safe evidence, and discrepancy notes.',
  }),
  Object.freeze({
    id: 'eligibility_evidence',
    label: 'Eligibility Factors & Evidence',
    summary: 'Review indicative eligibility factors, tenant/owner variations, and document checklists.',
  }),
  Object.freeze({
    id: 'appeal_rejection',
    label: 'Appeal After Rejection / Short Award',
    summary: 'Follow structured re-inspection, grievance, RTI, and official appeal pathways.',
  }),
]);

export const DAMAGE_TYPE_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'kutcha_or_pucca_house',
    label: 'House Structure Damage (Kutcha / Pucca)',
    summary: 'Minor cracks, partial wall/roof damage, severe damage, or fully destroyed dwelling.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'household_belongings',
    label: 'Essential Household Articles',
    summary: 'Clothing, utensils, bedding, or basic essentials lost inside an affected home.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'livelihood_livestock_shed',
    label: 'Cattle Shed / Tools / Livelihood Loss',
    summary: 'Auxiliary shed, small artisan tools, or livelihood equipment affected by the event.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'rental_or_informal_home',
    label: 'Tenant / Shared / Informal Dwelling',
    summary: 'Rented rooms, joint-family portions, or dwellings without conventional title deeds.',
    sourceId: 'src_india_states',
  }),
]);

export const OUTCOME_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'none_yet',
    label: 'Not reported yet',
    recommendedAction: 'Start with safe emergency shelter/aid if needed, then log intimation at the Tehsil, Ward, or notified State portal.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'awaiting_visit',
    label: 'Reported — awaiting assessment visit',
    recommendedAction: 'Keep your official acknowledgement reference safely (do NOT enter it here) and verify the scheduled survey drive with the local office.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'partial_award',
    label: 'Assessed lower than actual damage',
    recommendedAction: 'Request a written copy of the assessment/panchnama summary and submit a factual re-verification request to the SDM / Collectorate.',
    sourceId: 'src_pgportal',
  }),
  Object.freeze({
    id: 'rejected_eligibility',
    label: 'Rejected (eligibility / document / residency)',
    recommendedAction: 'Ask for the specific rejection reason in writing before filing a state grievance, review appeal, or RTI request for inspection records.',
    sourceId: 'src_rtionline',
  }),
  Object.freeze({
    id: 'bank_dbt_failed',
    label: 'Sanctioned but bank / DBT credit failed',
    recommendedAction: 'Verify bank account seeding and payment status strictly on official PFMS / DBT Bharat channels or your bank branch — never share OTPs or full account numbers here.',
    sourceId: 'src_pfms',
  }),
]);

export const OFFICIAL_SOURCES = Object.freeze([
  Object.freeze({
    id: 'src_ndmindia',
    title: 'MHA Disaster Management Division (NDMIndia)',
    authority: 'Ministry of Home Affairs, Government of India',
    sourceUrl: 'https://ndmindia.mha.gov.in/',
    lastVerifiedAt: '2026-12-20',
    geography: 'All India',
    ruleVersion: 'DM-MHA-2026.1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official portal for national disaster management coordination and SDRF/NDRF framework references.',
  }),
  Object.freeze({
    id: 'src_ndma',
    title: 'National Disaster Management Authority (NDMA)',
    authority: 'National Disaster Management Authority',
    sourceUrl: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-12-20',
    geography: 'All India',
    ruleVersion: 'NDMA-GUIDE-2026.1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Hazard preparedness guidelines, multi-hazard safety advisories, and national framework notices.',
  }),
  Object.freeze({
    id: 'src_sachet',
    title: 'NDMA SACHET Common Alerting Protocol Portal',
    authority: 'National Disaster Management Authority',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    lastVerifiedAt: '2026-12-20',
    geography: 'All India',
    ruleVersion: 'SACHET-2026.1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official emergency hazard warnings and alerts. Use for live safety advisories — NOT for household damage claims.',
  }),
  Object.freeze({
    id: 'src_indiacode',
    title: 'India Code — Disaster Management Statutes Repository',
    authority: 'Legislative Department, Ministry of Law and Justice',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'All India',
    ruleVersion: 'STATUTE-DM-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official central statutory text repository including the Disaster Management Act framework.',
  }),
  Object.freeze({
    id: 'src_india_states',
    title: 'National Portal of India — States & UTs Directory',
    authority: 'National Informatics Centre (NIC)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-18',
    geography: 'All States & UTs',
    ruleVersion: 'IN-STATES-2026',
    tier: 'state',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote: 'Directory to locate your state/UT portal. Individual claim deadlines, forms, and relief top-ups must be checked on the state portal itself.',
  }),
  Object.freeze({
    id: 'src_ksdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    authority: 'Kerala State Disaster Management Authority',
    sourceUrl: 'https://sdma.kerala.gov.in/',
    lastVerifiedAt: '2026-12-15',
    geography: 'Kerala',
    ruleVersion: 'KSDMA-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'State disaster management notices and district reference links for Kerala.',
  }),
  Object.freeze({
    id: 'src_ernakulam',
    title: 'Ernakulam District Administration Portal',
    authority: 'District Collectorate, Ernakulam (Kerala)',
    sourceUrl: 'https://ernakulam.nic.in/',
    lastVerifiedAt: '2026-12-10',
    geography: 'Ernakulam District, Kerala',
    ruleVersion: 'KL-EKM-2026',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Representative district portal showing where local notices and Collectorate contact updates appear.',
  }),
  Object.freeze({
    id: 'src_asdma',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    authority: 'Assam State Disaster Management Authority',
    sourceUrl: 'https://asdma.assam.gov.in/',
    lastVerifiedAt: '2026-12-15',
    geography: 'Assam',
    ruleVersion: 'ASDMA-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'State flood/disaster guidance and revenue-circle coordination notices for Assam.',
  }),
  Object.freeze({
    id: 'src_wbdmd',
    title: 'Dept. of Disaster Management & Civil Defence, West Bengal',
    authority: 'Government of West Bengal',
    sourceUrl: 'https://wbdmd.gov.in/',
    lastVerifiedAt: '2026-12-12',
    geography: 'West Bengal',
    ruleVersion: 'WBDMD-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official West Bengal disaster management department notices and relief circulars.',
  }),
  Object.freeze({
    id: 'src_odisha',
    title: 'Government of Odisha Official Portal',
    authority: 'Government of Odisha',
    sourceUrl: 'https://odisha.gov.in/',
    lastVerifiedAt: '2026-12-12',
    geography: 'Odisha',
    ruleVersion: 'OD-GOV-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official state portal hosting department links and notified relief orders.',
  }),
  Object.freeze({
    id: 'src_janasunani_od',
    title: 'Odisha Janasunani Grievance Portal',
    authority: 'Government of Odisha',
    sourceUrl: 'https://janasunani.odisha.gov.in/',
    lastVerifiedAt: '2026-12-12',
    geography: 'Odisha',
    ruleVersion: 'OD-JS-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official state grievance redressal channel for escalating delayed or disputed civic/relief matters in Odisha.',
  }),
  Object.freeze({
    id: 'src_balasore',
    title: 'Balasore District Disaster Management Page',
    authority: 'District Administration, Balasore (Odisha)',
    sourceUrl: 'https://balasore.nic.in/disaster-management/',
    lastVerifiedAt: '2026-12-08',
    geography: 'Balasore District, Odisha',
    ruleVersion: 'OD-BLS-2026',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Representative coastal district disaster-management page for local notices and orders.',
  }),
  Object.freeze({
    id: 'src_rahat_up',
    title: 'UP Rahat (Relief Commissioner) Portal',
    authority: 'Office of the Relief Commissioner, Uttar Pradesh',
    sourceUrl: 'https://rahat.up.gov.in/',
    lastVerifiedAt: '2026-12-10',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-RAHAT-2026',
    tier: 'state',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    coverageNote: 'Primary UP Relief portal. Older official references also point to rahat.up.nic.in — verify which URL the active district circular names.',
  }),
  Object.freeze({
    id: 'src_rahat_up_mirror',
    title: 'UP Rahat Legacy Mirror Reference',
    authority: 'Government of Uttar Pradesh',
    sourceUrl: 'https://rahat.up.nic.in/',
    lastVerifiedAt: '2026-08-15',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-RAHAT-MIRROR',
    tier: 'state',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    coverageNote: 'Alternate domain referenced in older orders; confirm active filing host before submitting details.',
  }),
  Object.freeze({
    id: 'src_jansunwai_up',
    title: 'UP Jansunwai (Samadhan) Grievance Portal',
    authority: 'Government of Uttar Pradesh',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-10',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-JS-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official grievance redressal portal for escalating pending inspections or rejected relief orders in Uttar Pradesh.',
  }),
  Object.freeze({
    id: 'src_delhi_dm',
    title: 'NCT of Delhi Disaster Management Portal',
    authority: 'Revenue Department / DDMA, Government of NCT of Delhi',
    sourceUrl: 'https://delhi.gov.in/disaster-management',
    lastVerifiedAt: '2026-04-10',
    geography: 'NCT of Delhi',
    ruleVersion: 'DL-DDMA-2025.2',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Intentionally retained with an older verification date (>180 days) so users see an automatic [OUTDATED] prompt to re-check current orders.',
  }),
  Object.freeze({
    id: 'src_maharashtra',
    title: 'Government of Maharashtra Official Portal',
    authority: 'Government of Maharashtra',
    sourceUrl: 'https://maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-05',
    geography: 'Maharashtra',
    ruleVersion: 'MH-GOV-2026',
    tier: 'state',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote: 'State umbrella portal; district-specific relief panchnama schedules and circular deadlines are issued per event and are not consolidated here.',
  }),
  Object.freeze({
    id: 'src_mcgm',
    title: 'Brihanmumbai Municipal Corporation (BMC) Portal',
    authority: 'Municipal Corporation of Greater Mumbai',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-05',
    geography: 'Mumbai, Maharashtra',
    ruleVersion: 'MH-BMC-2026',
    tier: 'local_body',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote: 'Municipal ward portal for Mumbai; verify ward-level monsoon/disaster relief notices separately from state Revenue orders.',
  }),
  Object.freeze({
    id: 'src_pfms',
    title: 'Public Financial Management System (PFMS)',
    authority: 'Controller General of Accounts, Ministry of Finance',
    sourceUrl: 'https://pfms.nic.in/',
    lastVerifiedAt: '2026-12-16',
    geography: 'All India',
    ruleVersion: 'PFMS-2026.1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official portal for checking government DBT payment flow concepts. This guide does NOT connect live to PFMS.',
  }),
  Object.freeze({
    id: 'src_dbtbharat',
    title: 'DBT Bharat Mission Portal',
    authority: 'Direct Benefit Transfer Mission, Government of India',
    sourceUrl: 'https://dbtbharat.gov.in/',
    lastVerifiedAt: '2026-12-16',
    geography: 'All India',
    ruleVersion: 'DBT-2026.1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official guidance on bank-account seeding and Direct Benefit Transfer failures.',
  }),
  Object.freeze({
    id: 'src_pgportal',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Government of India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'All India',
    ruleVersion: 'CPGRAMS-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official grievance portal for escalating systemic delays or unresolved administrative grievances (state subjects are forwarded to the concerned state).',
  }),
  Object.freeze({
    id: 'src_rtionline',
    title: 'RTI Online Portal (Central)',
    authority: 'DoPT, Government of India',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'Central Public Authorities (check state portal for state offices)',
    ruleVersion: 'RTI-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official central RTI portal. For district/tehsil panchnama copies held by state authorities, use your state RTI portal or offline PIO application.',
  }),
  Object.freeze({
    id: 'src_nalsa',
    title: 'National Legal Services Authority (NALSA)',
    authority: 'National Legal Services Authority',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-15',
    geography: 'All India',
    ruleVersion: 'NALSA-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Free legal-aid information for eligible residents facing wrongful rejection or procedural barriers after a disaster.',
  }),
  Object.freeze({
    id: 'src_demo_live_feed_gap',
    title: 'Illustrative Example: Unverified Live Claim Status Feed',
    authority: 'Civic Help Setu (Non-Government Informational Note)',
    sourceUrl: 'https://ndmindia.mha.gov.in/',
    lastVerifiedAt: '2026-12-20',
    geography: 'All India (Illustrative Scenario)',
    ruleVersion: 'DEMO-GAP-2026',
    tier: 'district',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    coverageNote: 'Demonstrates how unavailable live status is disclosed: Civic Help Setu has no live API to check household inspection or payout status.',
  }),
  Object.freeze({
    id: 'src_demo_tenant_rule_conflict',
    title: 'Illustrative Example: Tenant vs. Owner Documentation Notice',
    authority: 'Civic Help Setu (Non-Government Informational Note)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-18',
    geography: 'Selected States / Urban Wards (Illustrative)',
    ruleVersion: 'DEMO-TENANT-2026',
    tier: 'local_body',
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    coverageNote: 'Illustrative case highlighting that some circulars pay structural relief to owners while tenants may only claim lost belongings — verify the exact local order.',
  }),
]);

export const JURISDICTION_PROFILES = Object.freeze([
  Object.freeze({
    id: 'national_central',
    label: 'All India (Central Framework Reference)',
    sdmaName: 'Select your State/UT SDMA via National Portal',
    primarySourceId: 'src_ndmindia',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_ndma',
    freshnessState: 'verified',
    feeDisclosure:
      'National framework references carry no reading fee. Do not assume zero state-copy fees — check the active State/District order.',
    deadlineDisclosure:
      'No single nationwide filing deadline is hardcoded; follow the notified disaster event circular in your district.',
    caveat:
      'Use this mode for general structure and terminology, then switch to your State/UT portal for active notifications, portals, and appeal rules.',
  }),
  Object.freeze({
    id: 'kerala',
    label: 'Kerala',
    sdmaName: 'Kerala State Disaster Management Authority (KSDMA)',
    primarySourceId: 'src_ksdma',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_ernakulam',
    freshnessState: 'verified',
    feeDisclosure:
      'Verify any certificate or copy fee directly from the KSDMA / District Collectorate order; unofficial fees are not authorized.',
    deadlineDisclosure:
      'Intimation and re-verification dates are published per notified event on district and KSDMA portals; no static day count is invented here.',
    caveat:
      'Representative district link points to Ernakulam for demonstration; switch to your actual district Collectorate site for local notices.',
  }),
  Object.freeze({
    id: 'assam',
    label: 'Assam',
    sdmaName: 'Assam State Disaster Management Authority (ASDMA)',
    primarySourceId: 'src_asdma',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_india_states',
    freshnessState: 'verified',
    feeDisclosure:
      'Confirm any administrative copy fee solely from the active ASDMA / District Circle notice.',
    deadlineDisclosure:
      'Flood/erosion damage surveys follow district revenue-circle schedules announced during each event.',
    caveat:
      'Riverbank erosion and seasonal flood relief categories can follow distinct state circulars — verify which order applies to your plot.',
  }),
  Object.freeze({
    id: 'west_bengal',
    label: 'West Bengal',
    sdmaName: 'Dept. of Disaster Management & Civil Defence (WBDMD)',
    primarySourceId: 'src_wbdmd',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_india_states',
    freshnessState: 'verified',
    feeDisclosure:
      'Confirm official fee/exemption rules from the active WBDMD / District Magistrate order.',
    deadlineDisclosure:
      'Survey camps and objection timelines vary by notified event and Block/ULB office circular.',
    caveat:
      'Cyclone and flood special drives may publish separate beneficiary verification lists at the Block / Municipality level.',
  }),
  Object.freeze({
    id: 'odisha',
    label: 'Odisha',
    sdmaName: 'Government of Odisha (Disaster Relief / Janasunani)',
    primarySourceId: 'src_odisha',
    grievanceSourceId: 'src_janasunani_od',
    localSourceId: 'src_balasore',
    freshnessState: 'verified',
    feeDisclosure:
      'Confirm official fee rules from active district/state relief notifications; filing a grievance on Janasunani should be checked on the official portal.',
    deadlineDisclosure:
      'Damage assessment and objection windows follow the active Special Relief / Collectorate circular for the disaster event.',
    caveat:
      'Representative district link points to Balasore; always confirm your own district portal for event-specific camp notices.',
  }),
  Object.freeze({
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh',
    sdmaName: 'Office of the Relief Commissioner (Rahat) / Jansunwai',
    primarySourceId: 'src_rahat_up',
    grievanceSourceId: 'src_jansunwai_up',
    localSourceId: 'src_rahat_up_mirror',
    freshnessState: 'conflicting',
    feeDisclosure:
      'Confirm fee/exemption rules inside the active UP Relief circular; never pay middlemen for listing.',
    deadlineDisclosure:
      'No static day count is shown here because active portal links (rahat.up.gov.in vs rahat.up.nic.in) and district camp notices may differ.',
    caveat:
      'Conflicting domain notice: older circulars reference rahat.up.nic.in while primary references list rahat.up.gov.in. Confirm the active domain in your Tehsil/DM notice.',
  }),
  Object.freeze({
    id: 'delhi',
    label: 'NCT of Delhi',
    sdmaName: 'Revenue Department / DDMA, NCT of Delhi',
    primarySourceId: 'src_delhi_dm',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_ndma',
    freshnessState: 'outdated',
    feeDisclosure:
      'Last verified more than 180 days ago — re-check the current Revenue Dept. / DDMA order before assuming fee details.',
    deadlineDisclosure:
      'Last verified more than 180 days ago — confirm active event deadlines with the concerned SDM/DDMA office.',
    caveat:
      'Automatic expiry warning: this state record needs re-verification against the latest NCT of Delhi disaster management notice.',
  }),
  Object.freeze({
    id: 'maharashtra',
    label: 'Maharashtra',
    sdmaName: 'Government of Maharashtra (District Collectorate / ULB)',
    primarySourceId: 'src_maharashtra',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_mcgm',
    freshnessState: 'incomplete',
    feeDisclosure:
      'State-wide uniform copy/fee schedule is not consolidated in this guide; confirm with your Tehsil / Collectorate office.',
    deadlineDisclosure:
      'Panchnama intimation windows depend on the active Government Resolution (GR) and district notice for the specific event.',
    caveat:
      'Incomplete local coverage: municipal ward emergency help (e.g., BMC for Mumbai) is separate from district Revenue panchnama claims.',
  }),
  Object.freeze({
    id: 'other_state_ut',
    label: 'Other State / Union Territory',
    sdmaName: 'State/UT Disaster Management Authority (via india.gov.in)',
    primarySourceId: 'src_india_states',
    grievanceSourceId: 'src_pgportal',
    localSourceId: 'src_ndmindia',
    freshnessState: 'incomplete',
    feeDisclosure:
      'Unknown for your selected State/UT in this static guide. Confirm solely via your official State/UT portal.',
    deadlineDisclosure:
      'Unknown for your selected State/UT in this static guide. Do not rely on deadlines from other states.',
    caveat:
      'Because local rules vary significantly, open the official States & UTs directory link to verify your active SDMA and Revenue department circular.',
  }),
]);

export const CHECKLIST_ITEMS = Object.freeze([
  Object.freeze({
    id: 'doc_safety_first',
    label: 'Confirm household safety & emergency needs first',
    note: 'Do not enter unsafe structures just to collect papers or photographs.',
    requirement: 'mandatory',
    hazards: ['all'],
    damageTypes: ['all'],
    pathways: ['report_damage', 'assessment_visit', 'eligibility_evidence'],
    sourceId: 'src_sachet',
  }),
  Object.freeze({
    id: 'doc_intimation_summary',
    label: 'Brief written intimation note (event date, hazard, rough damage)',
    note: 'Keep a plain copy of what you submitted and ask for a diary/acknowledgement slip (do NOT enter reference numbers into this tool).',
    requirement: 'mandatory',
    hazards: ['all'],
    damageTypes: ['all'],
    pathways: ['report_damage', 'assessment_visit'],
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'doc_damage_photos',
    label: 'Safe date-stamped photos of visible damage (if safe to capture)',
    note: 'Take wide-angle and close-up photos from outside unsafe zones. Do NOT upload photos to Civic Help Setu.',
    requirement: 'recommended',
    hazards: ['flood_inundation', 'cyclone_storm', 'earthquake_collapse', 'landslide_debris', 'fire_lightning'],
    damageTypes: ['kutcha_or_pucca_house', 'household_belongings', 'livelihood_livestock_shed', 'rental_or_informal_home'],
    pathways: ['report_damage', 'assessment_visit', 'eligibility_evidence', 'appeal_rejection'],
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'doc_identity_residency',
    label: 'Proof of identity & local residency (per active state list)',
    note: 'If originals were lost in the disaster, ask the local office about alternate attestation or emergency camp records.',
    requirement: 'mandatory',
    hazards: ['all'],
    damageTypes: ['all'],
    pathways: ['assessment_visit', 'eligibility_evidence', 'appeal_rejection'],
    sourceId: 'src_india_states',
  }),
  Object.freeze({
    id: 'doc_ownership_or_occupancy',
    label: 'House ownership OR tenancy/occupancy evidence',
    note: 'Owners may be asked for property/tax/revenue records; tenants or informal residents should ask what alternate occupancy proof applies.',
    requirement: 'conditional',
    hazards: ['all'],
    damageTypes: ['kutcha_or_pucca_house', 'rental_or_informal_home'],
    pathways: ['assessment_visit', 'eligibility_evidence'],
    sourceId: 'src_demo_tenant_rule_conflict',
  }),
  Object.freeze({
    id: 'doc_fire_police_report',
    label: 'Fire-service / police incident report (if applicable)',
    note: 'Often requested for accidental fire, lightning, or structural collapse incidents.',
    requirement: 'conditional',
    hazards: ['fire_lightning', 'earthquake_collapse'],
    damageTypes: ['kutcha_or_pucca_house', 'household_belongings', 'livelihood_livestock_shed'],
    pathways: ['report_damage', 'eligibility_evidence', 'appeal_rejection'],
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'doc_water_health_record',
    label: 'Local water-scarcity / health advisory or medical slip (if applicable)',
    note: 'Drought and heatwave relief commonly uses separate health, livelihood, or water-department records rather than house-damage files.',
    requirement: 'conditional',
    hazards: ['drought_heatwave'],
    damageTypes: ['all'],
    pathways: ['report_damage', 'eligibility_evidence'],
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'doc_lost_articles_inventory',
    label: 'Simple list of lost essential items / tools / shed damage',
    note: 'List item category and approximate count plainly; keep any purchase receipts if they survived.',
    requirement: 'recommended',
    hazards: ['all'],
    damageTypes: ['household_belongings', 'livelihood_livestock_shed', 'rental_or_informal_home'],
    pathways: ['report_damage', 'assessment_visit', 'eligibility_evidence'],
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'doc_bank_dbt_ready',
    label: 'Active bank account & DBT seeding confirmation (checked directly with bank)',
    note: 'Never share full account numbers, IFSC, OTPs, or passbook photos in this informational tool.',
    requirement: 'mandatory',
    hazards: ['all'],
    damageTypes: ['all'],
    pathways: ['eligibility_evidence', 'appeal_rejection'],
    sourceId: 'src_dbtbharat',
  }),
  Object.freeze({
    id: 'doc_panchnama_copy',
    label: 'Copy / acknowledgement of field panchnama or joint inspection note',
    note: 'Essential when disputing a lower damage category or missing item during appeal.',
    requirement: 'mandatory',
    hazards: ['all'],
    damageTypes: ['all'],
    pathways: ['assessment_visit', 'appeal_rejection'],
    sourceId: 'src_rtionline',
  }),
  Object.freeze({
    id: 'doc_rejection_order',
    label: 'Written rejection or sanction-category notice',
    note: 'Ask the office to specify the exact ground (residency, document gap, duplicate household, or non-notified event).',
    requirement: 'mandatory',
    hazards: ['all'],
    damageTypes: ['all'],
    pathways: ['appeal_rejection'],
    sourceId: 'src_pgportal',
  }),
  Object.freeze({
    id: 'doc_lost_docs_declaration',
    label: 'Note listing any identity/property documents destroyed in the disaster',
    note: 'Ask the Tehsil/Camp officer about secondary verification procedures before assuming you are barred.',
    requirement: 'conditional',
    hazards: ['flood_inundation', 'cyclone_storm', 'fire_lightning', 'landslide_debris'],
    damageTypes: ['all'],
    pathways: ['report_damage', 'assessment_visit', 'eligibility_evidence', 'appeal_rejection'],
    sourceId: 'src_india_states',
  }),
]);

export const ASSESSMENT_STAGES = Object.freeze([
  Object.freeze({
    id: 'stage_1_safety',
    step: 1,
    title: 'Immediate Emergency Safety (No Claim Needed)',
    description:
      'Life safety, rescue, evacuation shelters, food/water distribution, and urgent medical care operate separately from damage claims. Call 112 in immediate danger and check SACHET alerts.',
    isEmergencyOnly: true,
    timingNote: 'Immediate — do not wait for paperwork.',
    sourceId: 'src_sachet',
  }),
  Object.freeze({
    id: 'stage_2_intimation',
    step: 2,
    title: 'Log Household Damage Intimation',
    description:
      'Once safe, submit a concise damage intimation at the Tehsil/Patwari/Ward office, relief camp desk, or notified official State portal. Request a written acknowledgement or diary slip.',
    isEmergencyOnly: false,
    timingNote: 'As soon as safe; follow active event circular window (no static deadline hardcoded).',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'stage_3_field_visit',
    step: 3,
    title: 'Joint Field Assessment / Panchnama Visit',
    description:
      'Authorized officials inspect affected rooms, roof/wall damage, and lost essentials. Point out hidden or secondary damage politely and note discrepancies before signing.',
    isEmergencyOnly: false,
    timingNote: 'Scheduled by local Tehsil / DDMA drive — check local notices directly.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'stage_4_verification',
    step: 4,
    title: 'District Verification & Sanction Review',
    description:
      'The SDM / District Collectorate / DDMA reviews field lists against notified SDRF/NDRF/State eligibility norms. Being inspected does NOT guarantee approval or a specific amount.',
    isEmergencyOnly: false,
    timingNote: 'Varies by event volume and state sanction process.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'stage_5_dbt',
    step: 5,
    title: 'DBT / Bank Transfer & Receipt Check',
    description:
      'Approved amounts are typically sent through Direct Benefit Transfer (DBT). Verify bank seeding and credit status solely with your bank or official PFMS/DBT channels.',
    isEmergencyOnly: false,
    timingNote: 'Check official bank/PFMS channels; this site has no live payout tracking.',
    sourceId: 'src_pfms',
  }),
  Object.freeze({
    id: 'stage_6_appeal',
    step: 6,
    title: 'Re-Inspection, Objection or Appeal',
    description:
      'If omitted, assessed below actual damage, or rejected, obtain the written reason and escalate sequentially through SDM/Collectorate, State Grievance Portal, RTI for records, or free legal aid.',
    isEmergencyOnly: false,
    timingNote: 'Follow the appeal window stated on your written order or state circular.',
    sourceId: 'src_pgportal',
  }),
]);

export const ESCALATION_LADDER = Object.freeze([
  Object.freeze({
    level: 1,
    title: 'Local Re-Verification (Patwari / Revenue Inspector / Ward Office)',
    whenToUse: 'Typo in name/address, missed room during survey, or no visit yet during an active survey drive.',
    action: 'Submit a factual written request attaching your intimation copy and safe photos. Ask for a stamped receipt.',
    outcomes: ['awaiting_visit', 'partial_award'],
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    level: 2,
    title: 'Sub-Divisional Magistrate (SDM) / Tehsildar Review',
    whenToUse: 'Field panchnama was inaccurate, or written copy/acknowledgement was refused at the village/ward level.',
    action: 'Request a written copy of the recorded damage category and a re-inspection by a senior officer.',
    outcomes: ['awaiting_visit', 'partial_award', 'rejected_eligibility'],
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    level: 3,
    title: 'District Collector / DDMA Grievance Desk',
    whenToUse: 'No resolution from Tehsil/SDM, disputed tenant/owner exclusion, or delayed sanction list.',
    action: 'Submit a concise representation quoting only your official acknowledgement reference directly to the official district portal or public hearing desk.',
    outcomes: ['partial_award', 'rejected_eligibility', 'bank_dbt_failed'],
    sourceId: 'src_india_states',
  }),
  Object.freeze({
    level: 4,
    title: 'State Relief Commissioner / State Grievance Portal (or Bank/PFMS Check)',
    whenToUse: 'State-level policy conflict, prolonged delay, or DBT bank credit failure after approval.',
    action: 'For DBT failures, verify bank account seeding and PFMS rejection reason directly with your bank first. For administrative disputes, use your State grievance portal (e.g., Janasunani / Jansunwai) or CPGRAMS.',
    outcomes: ['rejected_eligibility', 'bank_dbt_failed', 'partial_award'],
    sourceId: 'src_pgportal',
  }),
  Object.freeze({
    level: 5,
    title: 'Records Request (RTI) & Free Legal Aid (NALSA / SLSA / DLSA)',
    whenToUse: 'You cannot obtain the inspection report or rejection order, or need free legal guidance for an unlawful exclusion.',
    action: 'Request certified copies of your inspection sheet/rejection order under your State RTI process (or rtionline.gov.in for central bodies). Check free legal-aid eligibility via NALSA/DLSA.',
    outcomes: ['rejected_eligibility', 'partial_award'],
    sourceId: 'src_nalsa',
  }),
]);

export const ELIGIBILITY_FACTORS = Object.freeze([
  Object.freeze({
    id: 'elig_notified_event',
    factor: 'Event notification status',
    explanation: 'Relief rules generally apply to disasters notified by Central or State authorities for the affected area.',
    guaranteeStatus: 'Indicative only — verify active State/District notification.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    id: 'elig_primary_residence',
    factor: 'Primary affected dwelling',
    explanation: 'Assessments typically check whether the damaged structure was an actually occupied primary home vs. vacant or commercial property.',
    guaranteeStatus: 'Indicative only — decided by competent authority.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    id: 'elig_owner_vs_tenant',
    factor: 'Owner vs. tenant / informal occupancy',
    explanation: 'Some circulars restrict structural house-repair assistance to owners while offering lost-belongings aid to occupying tenants. Check the exact order.',
    guaranteeStatus: 'Varies by State — check conflicting local notices.',
    sourceId: 'src_demo_tenant_rule_conflict',
  }),
  Object.freeze({
    id: 'elig_duplicate_check',
    factor: 'One claim per household / duplication review',
    explanation: 'Offices cross-check ration/family/address lists to prevent duplicate claims for the same event.',
    guaranteeStatus: 'Indicative only — joint families should ask how separate kitchens are treated.',
    sourceId: 'src_india_states',
  }),
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'outdated_url', label: 'Broken or changed official URL' }),
  Object.freeze({ id: 'conflicting_circular', label: 'Conflicting State / District circular' }),
  Object.freeze({ id: 'outdated_verification', label: 'Stale verification date / rule version' }),
  Object.freeze({ id: 'authority_change', label: 'Changed competent authority or department' }),
  Object.freeze({ id: 'accessibility_issue', label: 'Keyboard, screen-reader or mobile barrier' }),
  Object.freeze({ id: 'privacy_concern', label: 'Privacy or data-minimization concern' }),
]);

export const GLOSSARY_TERMS = Object.freeze([
  Object.freeze({
    term: 'SDRF / NDRF',
    meaning: 'State Disaster Response Fund and National Disaster Response Fund — statutory public funds used by governments for immediate notified disaster relief norms, not private insurance.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    term: 'SDMA / DDMA',
    meaning: 'State and District Disaster Management Authorities — statutory bodies coordinating preparedness, emergency response, and disaster management plans.',
    sourceId: 'src_ndma',
  }),
  Object.freeze({
    term: 'Panchnama / Joint Assessment',
    meaning: 'An on-site inspection record describing visible damage, usually prepared by local revenue/field officials after a disaster.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    term: 'Kutcha / Pucca House',
    meaning: 'Classification terms often used in government surveys to describe wall/roof construction materials (e.g., mud/thatch vs. brick/concrete). Exact criteria depend on the active order.',
    sourceId: 'src_ndmindia',
  }),
  Object.freeze({
    term: 'DBT / PFMS',
    meaning: 'Direct Benefit Transfer via Public Financial Management System — the electronic government payment rail into a beneficiary bank account.',
    sourceId: 'src_pfms',
  }),
  Object.freeze({
    term: 'SACHET',
    meaning: 'NDMA’s official multi-hazard alerting portal for emergency warnings (distinct from post-event relief claim portals).',
    sourceId: 'src_sachet',
  }),
  Object.freeze({
    term: 'Ex-gratia Relief',
    meaning: 'Assistance granted under government norms out of policy/compassion — NOT an automatic contractual payout like private insurance.',
    sourceId: 'src_indiacode',
  }),
  Object.freeze({
    term: 'CPGRAMS / RTI',
    meaning: 'Official grievance escalation (CPGRAMS) and Right to Information (RTI) record-request pathways for delayed, missing, or disputed government files.',
    sourceId: 'src_pgportal',
  }),
]);
