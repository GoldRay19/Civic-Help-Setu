/**
 * @file catalog.js
 * @description Verified static catalog for the Anganwadi Centre Service
 * Information and Grievance Navigator (#7865).
 *
 * Grounded in publicly documented Government of India sources (Ministry of
 * Women and Child Development / Mission Saksham Anganwadi & Poshan 2.0,
 * Press Information Bureau, ISRO NRSC Bhuvan Anganwadi Geoportal, Poshan
 * Tracker, NFSA 2013, CPGRAMS, SHe-Box, and official State/UT WCD portals).
 *
 * Important boundaries:
 * - No live centre opening hours, stock counts, staff names, or ward-level
 *   street addresses are fabricated or fetched live here.
 * - Outdated, conflicting, incomplete, and unavailable information is labeled
 *   explicitly with non-color-only text tags.
 * - Helpline update: per PIB release, MoWCD transitioned the POSHAN/PMMVY
 *   toll-free helpline from 14408 to 1515 effective 2025-11-01.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7865,
  slug: 'anganwadi-centre-service-information-grievance-navigator',
  title: 'Anganwadi Centre Service Information and Grievance Navigator',
  subtitle:
    'Locate official Anganwadi service directories, understand the six core publicly documented service categories, and prepare facility-level grievances without sharing unnecessary personal information.',
  referenceDate: '2026-12-30',
  freshnessWindowDays: 180,
  disclaimer:
    'Independent public-interest information guide. Civic Help Setu is not a government portal, does not submit complaints on your behalf, cannot guarantee response timelines or outcomes, and has no live feed of centre opening hours or stock.',
  helplineCurrent: '1515',
  helplinePrevious: '14408',
  helplineEffectiveDate: '2025-11-01',
  helplineNote:
    'Per PIB (MoWCD), toll-free helpline 1515 replaced 14408 for POSHAN and PMMVY support effective 2025-11-01. If 1515 does not connect during transition, verify locally whether 14408 or a state helpline is active.',
});

export const STATUS_META = Object.freeze({
  verified: {
    code: 'verified',
    tag: '[VERIFIED]',
    label: 'Verified within 180 days',
    summary: 'Authoritative HTTPS government source checked within the current review window.',
  },
  outdated: {
    code: 'outdated',
    tag: '[OUTDATED]',
    label: 'Re-verification needed',
    summary: 'Last check is older than 180 days. Confirm current rules directly on the official portal or at the block CDPO office.',
  },
  conflicting: {
    code: 'conflicting',
    tag: '[CONFLICT]',
    label: 'Conflicting or differing local notices',
    summary: 'Published state and local notices may differ or the source date is inconsistent. Verify with the local CDPO office.',
  },
  incomplete: {
    code: 'incomplete',
    tag: '[INCOMPLETE]',
    label: 'Jurisdiction details incomplete',
    summary: 'No verified state-specific portal or facility-level detail is recorded here yet. Use the national directory or local office.',
  },
  unavailable: {
    code: 'unavailable',
    tag: '[UNAVAILABLE]',
    label: 'Not available live',
    summary: 'Real-time centre hours, daily attendance, meal stock, or officer contacts are not connected to this guide.',
  },
});

export const SOURCE_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All categories' },
  { id: 'locate', label: 'Locate centres' },
  { id: 'services', label: 'Service categories' },
  { id: 'grievance', label: 'Grievances & support' },
  { id: 'helpline', label: 'Helpline updates' },
  { id: 'directory', label: 'State/UT directory' },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_wcd_poshan2',
    title: 'Ministry of Women and Child Development — Saksham Anganwadi & Poshan 2.0',
    authority: 'Ministry of Women and Child Development (MoWCD), Government of India',
    sourceUrl: 'https://wcd.gov.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'services',
    ruleVersion: 'Mission Saksham Anganwadi & Poshan 2.0',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Documents the integrated package of six core Anganwadi services (subsuming erstwhile ICDS), Saksham Anganwadi upgrades, and links to official grievance portals.',
  },
  {
    id: 'src_pib_helpline_1515',
    title: 'PIB — POSHAN & PMMVY Toll-Free Helpline Transition (14408 to 1515)',
    authority: 'Press Information Bureau (PIB), Ministry of Women and Child Development',
    sourceUrl: 'https://pib.gov.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'helpline',
    ruleVersion: 'Effective 2025-11-01',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Announced transition of the toll-free helpline for POSHAN and PMMVY support from 14408 to 1515 effective 1 November 2025, with 14408 noted during transition.',
  },
  {
    id: 'src_bhuvan_anganwadi',
    title: 'ISRO NRSC Bhuvan — Anganwadi Geoportal',
    authority: 'National Remote Sensing Centre (ISRO) & MoWCD',
    sourceUrl: 'https://bhuvan-app1.nrsc.gov.in/anganwadi/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'locate',
    ruleVersion: 'Geospatial Asset Mapping',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official geospatial map for locating geo-tagged Anganwadi Centres. Map visibility shows recorded asset location only — not live daily opening hours or stock.',
  },
  {
    id: 'src_poshan_tracker',
    title: 'Poshan Tracker Official Portal',
    authority: 'Ministry of Women and Child Development (MoWCD)',
    sourceUrl: 'https://www.poshantracker.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'services',
    ruleVersion: 'Poshan 2.0 ICT Platform',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official ICT governance platform under Mission Poshan 2.0 covering Anganwadi Centre monitoring and beneficiary service delivery.',
  },
  {
    id: 'src_poshan_tracker_support',
    title: 'Poshan Tracker Technical Helpdesk & Support',
    authority: 'Ministry of Women and Child Development (MoWCD)',
    sourceUrl: 'https://support.poshantracker.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'grievance',
    ruleVersion: 'Official Support Ticketing',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official ticketing portal for Poshan Tracker app login, OTP, Aadhaar verification, and technical issues.',
  },
  {
    id: 'src_cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'DARPG, Government of India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'grievance',
    ruleVersion: '24x7 Online Grievance Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official central portal to lodge and track unresolved administrative or scheme-delivery grievances online.',
  },
  {
    id: 'src_mission_shakti',
    title: 'Mission Shakti Portal (Feedback & Scheme Support)',
    authority: 'Ministry of Women and Child Development (MoWCD)',
    sourceUrl: 'https://shakti.gov.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'grievance',
    ruleVersion: 'Official Scheme Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official WCD scheme portal providing feedback/grievance links for Mission Shakti initiatives (including Palna creche references where applicable).',
  },
  {
    id: 'src_she_box',
    title: 'SHe-Box — Workplace Sexual Harassment Complaint Portal',
    authority: 'Ministry of Women and Child Development (MoWCD)',
    sourceUrl: 'https://shebox.wcd.gov.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'grievance',
    ruleVersion: 'Workplace Complaints Only',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Dedicated official portal specifically for registering workplace sexual harassment complaints. Not for routine meal or infrastructure complaints.',
  },
  {
    id: 'src_indiacode_nfsa',
    title: 'National Food Security Act, 2013 (India Code)',
    authority: 'Legislative Department, Government of India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'services',
    ruleVersion: 'Statutory Act Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official repository for the National Food Security Act, 2013, which establishes statutory nutrition entitlements and grievance mechanisms implemented through states.',
  },
  {
    id: 'src_nfsa_portal',
    title: 'NFSA Official Portal',
    authority: 'Department of Food & Public Distribution, Government of India',
    sourceUrl: 'https://nfsa.gov.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'services',
    ruleVersion: 'National Food Security Framework',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary:
      'Official NFSA portal referencing nutrition support and state-level grievance redressal frameworks.',
  },
  {
    id: 'src_mh_wcd',
    title: 'Maharashtra Women and Child Development Department',
    authority: 'WCD Department, Government of Maharashtra',
    sourceUrl: 'https://womenchild.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Maharashtra',
    jurisdictionId: 'maharashtra',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State WCD Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Maharashtra WCD department website for state notices and contact links.',
  },
  {
    id: 'src_mh_icds',
    title: 'Maharashtra ICDS Commissionerate',
    authority: 'ICDS Commissionerate, Government of Maharashtra',
    sourceUrl: 'https://icds.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Maharashtra',
    jurisdictionId: 'maharashtra',
    tier: 'state',
    category: 'locate',
    ruleVersion: 'State ICDS Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Maharashtra ICDS portal for Anganwadi administration and circulars.',
  },
  {
    id: 'src_up_balvikas',
    title: 'Uttar Pradesh Bal Vikas Seva Evam Pushtahar Vibhag',
    authority: 'ICDS Department, Government of Uttar Pradesh',
    sourceUrl: 'https://balvikasup.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Uttar Pradesh',
    jurisdictionId: 'uttar_pradesh',
    tier: 'state',
    category: 'locate',
    ruleVersion: 'State ICDS Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official UP Anganwadi and nutrition department portal for state-level updates.',
  },
  {
    id: 'src_ka_dwcd',
    title: 'Karnataka Department of Women and Child Development',
    authority: 'DWCD, Government of Karnataka',
    sourceUrl: 'https://dwcd.karnataka.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Karnataka',
    jurisdictionId: 'karnataka',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State WCD Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Karnataka DWCD portal for child development and Anganwadi services.',
  },
  {
    id: 'src_tg_awc',
    title: 'Telangana Anganwadi Information System',
    authority: 'Women Development & Child Welfare Dept., Government of Telangana',
    sourceUrl: 'https://awc.tgwdcw.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'Telangana',
    jurisdictionId: 'telangana',
    tier: 'state',
    category: 'locate',
    ruleVersion: 'State Anganwadi Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Telangana portal for Anganwadi centre information; confirm live hours directly at the centre or project office.',
  },
  {
    id: 'src_gj_wcd',
    title: 'Gujarat Women and Child Development Department',
    authority: 'WCD Department, Government of Gujarat',
    sourceUrl: 'https://wcd.gujarat.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Gujarat',
    jurisdictionId: 'gujarat',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State WCD Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Gujarat WCD portal for Anganwadi and nutrition programmes.',
  },
  {
    id: 'src_rj_wcd',
    title: 'Rajasthan Women and Child Development Department',
    authority: 'WCD Department, Government of Rajasthan',
    sourceUrl: 'https://wcd.rajasthan.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Rajasthan',
    jurisdictionId: 'rajasthan',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State WCD Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Rajasthan WCD portal for state Anganwadi guidance and notices.',
  },
  {
    id: 'src_kl_wcd',
    title: 'Kerala Women and Child Development Department',
    authority: 'WCD Department, Government of Kerala',
    sourceUrl: 'https://wcd.kerala.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Kerala',
    jurisdictionId: 'kerala',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State WCD Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Kerala WCD portal for Anganwadi service notices and contacts.',
  },
  {
    id: 'src_od_wcd',
    title: 'Odisha Women and Child Development Department',
    authority: 'WCD Department, Government of Odisha',
    sourceUrl: 'https://wcd.odisha.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Odisha',
    jurisdictionId: 'odisha',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State WCD Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Odisha WCD portal for state Anganwadi and nutrition updates.',
  },
  {
    id: 'src_dl_wcd',
    title: 'NCT of Delhi Department of Women and Child Development',
    authority: 'WCD Department, Government of NCT of Delhi',
    sourceUrl: 'https://wcd.delhi.gov.in/',
    lastVerifiedAt: '2025-11-10',
    geography: 'NCT of Delhi',
    jurisdictionId: 'delhi',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'Legacy verification snapshot (>180 days)',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    summary:
      'Official Delhi WCD portal, but this guide’s last review is older than 180 days. Re-check links, timings, and grievance instructions on the portal directly.',
  },
  {
    id: 'src_br_swd',
    title: 'Bihar Social Welfare Department (ICDS Oversight)',
    authority: 'Social Welfare Department, Government of Bihar',
    sourceUrl: 'https://state.bihar.gov.in/socialwelfare',
    lastVerifiedAt: '2026-12-29',
    geography: 'Bihar',
    jurisdictionId: 'bihar',
    tier: 'state',
    category: 'directory',
    ruleVersion: 'State Portal vs District Circulars',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    summary:
      'Flagged [CONFLICT]: statewide portal guidance and some district circulars may list differing local distribution or complaint steps. Confirm with the block CDPO office.',
  },
  {
    id: 'src_india_gov_states',
    title: 'National Portal of India — State and UT Official Websites Directory',
    authority: 'National Informatics Centre (NIC), Government of India',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-29',
    geography: 'Other State / Union Territory',
    jurisdictionId: 'other',
    tier: 'national',
    category: 'directory',
    ruleVersion: 'Directory Fallback',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    summary:
      'Use this directory to find the verified .gov.in or .nic.in WCD/ICDS portal for States and UTs not yet profiled individually in this guide.',
  },
  {
    id: 'src_live_centre_status_unavailable',
    title: 'Live Centre Opening Hours, Meal Stock & Worker Contacts',
    authority: 'No live API integration in Civic Help Setu',
    sourceUrl: 'https://www.poshantracker.in/',
    lastVerifiedAt: '2026-12-30',
    geography: 'All India (Per-Centre)',
    jurisdictionId: 'national',
    tier: 'national',
    category: 'locate',
    ruleVersion: 'Not Connected',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    summary:
      'This guide intentionally does not show guessed centre timings, daily stock availability, or personal phone numbers. Confirm locally at the centre, Gram Panchayat/Ward office, or block CDPO.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national',
    label: 'All India (National baseline)',
    scopeNote: 'National Mission Saksham Anganwadi & Poshan 2.0 framework; local schedules are set by each State/UT.',
    sourceIds: ['src_wcd_poshan2', 'src_bhuvan_anganwadi', 'src_poshan_tracker', 'src_pib_helpline_1515', 'src_cpgrams'],
    localStatus: 'unavailable',
    localGapNote: 'National sources do not publish live hours, daily stock, or ward-level grievance SLAs for individual centres.',
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra',
    scopeNote: 'State WCD & ICDS Commissionerate portals reviewed; verify ward/block schedules locally.',
    sourceIds: ['src_mh_wcd', 'src_mh_icds', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'District/block office phone numbers and daily meal schedules are not listed here to avoid stale contacts.',
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh',
    scopeNote: 'State Bal Vikas Seva Evam Pushtahar portal reviewed; confirm local Anganwadi centre code offline.',
    sourceIds: ['src_up_balvikas', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'Centre opening hours and block CDPO addresses must be confirmed at the block office or portal.',
  },
  {
    id: 'karnataka',
    label: 'Karnataka',
    scopeNote: 'State DWCD portal reviewed; local Taluk/CDPO notices govern centre-level schedules.',
    sourceIds: ['src_ka_dwcd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'Local distribution dates and facility contact numbers are not stored in this guide.',
  },
  {
    id: 'telangana',
    label: 'Telangana',
    scopeNote: 'State Anganwadi Information System portal reviewed; confirm current centre hours directly.',
    sourceIds: ['src_tg_awc', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'Availability of individual centre services and timings is not checked live.',
  },
  {
    id: 'gujarat',
    label: 'Gujarat',
    scopeNote: 'State WCD portal reviewed; confirm district/block office details directly.',
    sourceIds: ['src_gj_wcd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'No ward-level hours, stock, or officer directory is fabricated here.',
  },
  {
    id: 'rajasthan',
    label: 'Rajasthan',
    scopeNote: 'State WCD portal reviewed; confirm local sector supervisor or CDPO office directly.',
    sourceIds: ['src_rj_wcd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'Individual centre status and local grievance timelines are not verified live.',
  },
  {
    id: 'kerala',
    label: 'Kerala',
    scopeNote: 'State WCD portal reviewed; confirm local panchayat/ward ICDS notices directly.',
    sourceIds: ['src_kl_wcd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'Daily timings and individual centre availability must be confirmed locally.',
  },
  {
    id: 'odisha',
    label: 'Odisha',
    scopeNote: 'State WCD portal reviewed; check local district/block notices for current menus or schedules.',
    sourceIds: ['src_od_wcd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'verified',
    localGapNote: 'Archival menus and notices may change; confirm current schedule at the centre or CDPO office.',
  },
  {
    id: 'delhi',
    label: 'NCT of Delhi',
    scopeNote: 'Official WCD portal recorded, but last verification snapshot is older than 180 days.',
    sourceIds: ['src_dl_wcd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'outdated',
    localGapNote: 'Marked [OUTDATED] until re-checked. Verify current helpline, hours, and complaint channel directly on wcd.delhi.gov.in.',
  },
  {
    id: 'bihar',
    label: 'Bihar',
    scopeNote: 'State portal recorded, with a [CONFLICT] flag for potential differences between state and district notices.',
    sourceIds: ['src_br_swd', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'conflicting',
    localGapNote: 'Confirm the active schedule and grievance route directly with your block CDPO office before acting on dates.',
  },
  {
    id: 'other',
    label: 'Other State / Union Territory',
    scopeNote: 'No state-specific portal profiled in this guide yet. Use the official National Portal of India directory.',
    sourceIds: ['src_india_gov_states', 'src_bhuvan_anganwadi', 'src_cpgrams'],
    localStatus: 'incomplete',
    localGapNote: 'Marked [INCOMPLETE]: do not assume another state’s portal, meal menu, or timeline applies in your area.',
  },
]);

export const DELIVERY_MODES = Object.freeze([
  { id: 'all', label: 'All delivery modes' },
  { id: 'direct_awc', label: 'Delivered via Anganwadi Centre' },
  { id: 'nhm_convergence', label: 'Delivered in convergence with NHM / Health' },
]);

export const BENEFICIARY_GROUPS = Object.freeze([
  { id: 'all', label: 'All groups' },
  { id: 'children_under_6', label: 'Children under 6 years' },
  { id: 'pregnant_lactating', label: 'Pregnant women & lactating mothers' },
  { id: 'adolescent_girls', label: 'Adolescent girls (14–18, specified areas)' },
  { id: 'community_household', label: 'Households & caregivers' },
]);

export const SERVICE_CATEGORIES = Object.freeze([
  {
    id: 'supplementary_nutrition',
    title: 'Supplementary Nutrition',
    deliveryMode: 'direct_awc',
    deliveryLabel: 'Anganwadi Centre (Mission Poshan 2.0)',
    beneficiaries: ['children_under_6', 'pregnant_lactating', 'adolescent_girls'],
    plainSummary:
      'Nutrition support provided through Anganwadi Centres (such as hot cooked meals or take-home rations depending on category and state implementation).',
    scopeNote:
      'Exact menu, meal days, and eligible adolescent-girl districts (e.g., Aspirational Districts / NER under Poshan 2.0) depend on State/UT guidelines and verified eligibility. Do not assume unverified items.',
    whatToAskLocally: [
      'Which days supplementary nutrition or take-home ration is scheduled at this centre?',
      'Which beneficiary categories are covered in this block/district?',
      'Where is the current notice or grievance contact displayed?',
    ],
    sourceIds: ['src_wcd_poshan2', 'src_indiacode_nfsa', 'src_nfsa_portal'],
  },
  {
    id: 'preschool_education',
    title: 'Pre-school Non-formal Education',
    deliveryMode: 'direct_awc',
    deliveryLabel: 'Anganwadi Centre (incl. Poshan Bhi Padhai Bhi)',
    beneficiaries: ['children_under_6'],
    plainSummary:
      'Early childhood care and joyful, play-based non-formal pre-school learning for young children before primary school.',
    scopeNote:
      'Learning materials, language of instruction, and session hours vary by State/UT and whether the centre is upgraded as a Saksham Anganwadi.',
    whatToAskLocally: [
      'When are pre-school sessions held on working days?',
      'Are basic seating, safe space, and learning aids currently functioning?',
    ],
    sourceIds: ['src_wcd_poshan2'],
  },
  {
    id: 'nutrition_health_education',
    title: 'Nutrition and Health Education',
    deliveryMode: 'direct_awc',
    deliveryLabel: 'Anganwadi Centre',
    beneficiaries: ['pregnant_lactating', 'adolescent_girls', 'community_household'],
    plainSummary:
      'Guidance for families, mothers, and caregivers on balanced diets, hygiene, infant and young child feeding, and preventive health practices.',
    scopeNote:
      'Educational information only; for medical concerns always consult a qualified health worker or public health facility.',
    whatToAskLocally: [
      'When is the next community nutrition or Village Health, Sanitation and Nutrition session?',
      'Who coordinates local health counselling visits in this ward or village?',
    ],
    sourceIds: ['src_wcd_poshan2'],
  },
  {
    id: 'immunization',
    title: 'Immunization',
    deliveryMode: 'nhm_convergence',
    deliveryLabel: 'NHM & Public Health Infrastructure (convergence)',
    beneficiaries: ['children_under_6', 'pregnant_lactating'],
    plainSummary:
      'Vaccination sessions coordinated at or alongside Anganwadi Centres by National Health Mission (NHM) / public health staff such as ANMs.',
    scopeNote:
      'Vaccination scheduling and clinical delivery belong to the Health Department / NHM, not solely to the Anganwadi Worker.',
    whatToAskLocally: [
      'Which weekday or monthly date is assigned for immunization sessions here?',
      'Which nearest Primary Health Centre (PHC) or sub-centre manages missed doses?',
    ],
    sourceIds: ['src_wcd_poshan2'],
  },
  {
    id: 'health_checkup',
    title: 'Health Check-up',
    deliveryMode: 'nhm_convergence',
    deliveryLabel: 'NHM & Public Health Infrastructure (convergence)',
    beneficiaries: ['children_under_6', 'pregnant_lactating'],
    plainSummary:
      'Basic preventive check-ups and growth monitoring coordinated with public health infrastructure (AWC + ANM/ASHA/PHC).',
    scopeNote:
      'Do not record private medical results, child names, or growth measurements in this guide. Seek urgent care directly at a hospital/PHC for emergencies.',
    whatToAskLocally: [
      'When does the next health check-up camp take place?',
      'Are weighing scales and basic growth-monitoring checks operating?',
    ],
    sourceIds: ['src_wcd_poshan2', 'src_poshan_tracker'],
  },
  {
    id: 'referral_services',
    title: 'Referral Services',
    deliveryMode: 'nhm_convergence',
    deliveryLabel: 'NHM & Public Health Infrastructure (convergence)',
    beneficiaries: ['children_under_6', 'pregnant_lactating'],
    plainSummary:
      'Linking beneficiaries who need follow-up medical or nutrition care to nearby PHCs, Community Health Centres, or higher public health facilities.',
    scopeNote:
      'Civic Help Setu does not provide medical advice or verify bed/doctor availability at referral facilities.',
    whatToAskLocally: [
      'Which public health facility handles referrals from this centre?',
      'What non-digital steps apply if a family needs urgent referral support?',
    ],
    sourceIds: ['src_wcd_poshan2'],
  },
]);

export const SAKSHAM_UPGRADE_FEATURES = Object.freeze([
  'Digital aids (such as LED screens / connectivity where sanctioned and rolled out)',
  'Clean drinking water infrastructure (water purifiers / RO where installed)',
  'Child-friendly learning equipment, seating, and artwork',
]);

export const LOCATE_STEPS = Object.freeze([
  {
    id: 'step_bhuvan',
    mode: 'digital',
    title: 'Check the official Bhuvan Anganwadi map',
    plainText:
      'Open ISRO/NRSC Bhuvan Anganwadi Geoportal to browse geo-tagged centre locations by state and district. Note that map pins indicate recorded assets, not live opening hours.',
    sourceId: 'src_bhuvan_anganwadi',
  },
  {
    id: 'step_state_portal',
    mode: 'digital',
    title: 'Verify your State/UT WCD or ICDS directory',
    plainText:
      'Check your State/UT portal listed above (or the National Portal of India directory if your state is marked [INCOMPLETE]) for official circulars and district/block office addresses.',
    sourceId: 'src_india_gov_states',
  },
  {
    id: 'step_offline_local',
    mode: 'low_bandwidth',
    title: 'Offline / low-bandwidth verification',
    plainText:
      'Ask at your Gram Panchayat office, Municipal Ward office, nearest Primary Health Centre (PHC), or Block Child Development Project Officer (CDPO) office for the active Anganwadi Centre code, working hours, and supervisor contact.',
    sourceId: 'src_wcd_poshan2',
  },
  {
    id: 'step_helpline',
    mode: 'low_bandwidth',
    title: 'Phone verification option (no internet required)',
    plainText:
      'Call the MoWCD toll-free helpline 1515 (replaced 14408 effective 1 November 2025 per PIB) for POSHAN / PMMVY guidance when online portals are unreachable.',
    sourceId: 'src_pib_helpline_1515',
  },
]);

export const GRIEVANCE_ISSUES = Object.freeze([
  {
    id: 'centre_closed_timings',
    label: 'Centre closed or irregular working hours',
    channelType: 'administrative',
    summary: 'Use for repeated unexpected closures, locked premises during expected working hours, or missing displayed schedule.',
    checklist: [
      'Date(s) and approximate time range observed (no child names needed).',
      'General location (State, District, Block/Ward, optional AWC name/code if publicly displayed).',
      'Short factual note of what service was unavailable.',
      'Whether the Sector Supervisor or CDPO office was already contacted.',
    ],
  },
  {
    id: 'supplementary_nutrition',
    label: 'Supplementary nutrition / ration gap or quality concern',
    channelType: 'administrative',
    summary: 'Use when scheduled nutrition service is unavailable, visibly spoiled, or inconsistent with displayed notices.',
    checklist: [
      'Date(s) of the issue (avoid uploading photos of children or private cards).',
      'Whether the concern is about missed supply, quantity mismatch, or hygiene/quality.',
      'General centre location (State, District, Block/Ward).',
      'Keep any acknowledgement date/reference privately if you file on an official portal.',
    ],
  },
  {
    id: 'preschool_learning',
    label: 'Pre-school session or learning space issue',
    channelType: 'administrative',
    summary: 'Use for missing non-formal pre-school sessions or unavailable basic learning materials/seating.',
    checklist: [
      'Date(s) observed and whether sessions were cancelled or lacked safe space.',
      'General location (State, District, Block/Ward).',
      'Note if a written request was previously shared with the Supervisor/CDPO.',
    ],
  },
  {
    id: 'facility_water_sanitation',
    label: 'Drinking water, toilet, seating, or building safety issue',
    channelType: 'administrative',
    summary: 'Use for broken water supply, unusable sanitation, unsafe walls/roofing, or lack of basic facility upkeep.',
    checklist: [
      'Short plain-language description of the facility defect.',
      'Whether the issue appears to pose a physical safety hazard (report urgent danger immediately to local authorities/CDPO).',
      'General location (State, District, Block/Ward).',
    ],
  },
  {
    id: 'health_convergence_referral',
    label: 'Immunization, health check-up, or referral coordination gap',
    channelType: 'health_convergence',
    summary: 'Coordinated between Anganwadi and NHM/Health staff. Do not enter personal health records or symptoms here.',
    checklist: [
      'Date of the missed session or coordination problem (no medical details or child names).',
      'Whether the issue relates to the AWC session schedule or PHC/ANM coordination.',
      'Keep clinical emergencies strictly with the nearest public hospital/PHC.',
    ],
  },
  {
    id: 'portal_registration_record',
    label: 'Poshan Tracker app, OTP, login, or record issue',
    channelType: 'technical',
    summary: 'Technical/portal concerns belong first with the official Poshan Tracker Helpdesk (support.poshantracker.in) or block supervisor.',
    checklist: [
      'Type of technical error (e.g., OTP not received, login blocked, portal unavailable) — never enter your OTP or password.',
      'Date/time the error happened and general State/District.',
      'Do NOT type Aadhaar numbers, RCH/MCTS IDs, or phone numbers in this guide.',
    ],
  },
  {
    id: 'workplace_harassment_note',
    label: 'Workplace sexual harassment complaint (special route)',
    channelType: 'she_box',
    summary: 'Do NOT write incident details in this guide. Use the dedicated official SHe-Box portal (shebox.wcd.gov.in) directly.',
    checklist: [
      'Do not enter names, incident narratives, or personal identifiers into Civic Help Setu.',
      'Open the official SHe-Box portal directly in a private session if safe to do so.',
    ],
  },
  {
    id: 'other_facility_grievance',
    label: 'Other facility-level service concern',
    channelType: 'administrative',
    summary: 'General non-sensitive preparation guide for other Anganwadi facility-level concerns.',
    checklist: [
      'Date(s) observed and general location (State, District, Block/Ward).',
      'Objective summary of the service barrier without personal IDs or accusations.',
    ],
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    id: 'centre_supervisor',
    level: 'Centre / Sector Level',
    authority: 'Anganwadi Centre Notice / Sector Supervisor (Mukhya Sevika)',
    howToApproach:
      'Start with a factual query or short written note at the centre or sector supervisor. Ask for the date received so you have your own record.',
    slaNote: 'No fixed response time is guaranteed in this guide; local rules vary by State/UT.',
  },
  {
    step: 2,
    id: 'cdpo',
    level: 'Block / Project Level',
    authority: 'Child Development Project Officer (CDPO)',
    howToApproach:
      'Raise facility closures, recurring service gaps, or unresolved centre concerns with the block CDPO office in person or via your state portal.',
    slaNote: 'Confirm office hours and official address via your State/UT WCD portal or Panchayat/Ward office.',
  },
  {
    step: 3,
    id: 'dpo_state',
    level: 'District & State Level',
    authority: 'District Programme Officer (DPO) / State WCD or ICDS Department',
    howToApproach:
      'If unresolved at the block level, escalate to the District Programme Officer or your State/UT WCD department grievance channel listed on its official .gov.in portal.',
    slaNote: 'Portal availability and timelines vary by State/UT; do not assume another state’s SLA applies.',
  },
  {
    step: 4,
    id: 'national_channels',
    level: 'National Channels (Unresolved / Escalation)',
    authority: 'Toll-free Helpline 1515 & CPGRAMS (pgportal.gov.in)',
    howToApproach:
      'Call 1515 (replaced 14408 effective 1 Nov 2025 per PIB) for POSHAN/PMMVY support, or file an administrative grievance directly on CPGRAMS (pgportal.gov.in). Use support.poshantracker.in for technical/app errors.',
    slaNote: 'Submitting a grievance does not guarantee a specific outcome; track reference numbers only on the official portal.',
  },
]);
