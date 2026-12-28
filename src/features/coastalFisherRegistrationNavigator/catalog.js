/**
 * @file catalog.js
 * @description Verified official references, 13 coastal State/UT profiles (+ unlisted
 * fallback), workflow tracks, vessel-class rules, document checklists, welfare &
 * seasonal fishing ban reference rules, escalation steps, and strictly separated
 * illustrative edge-case records for the Coastal Fisher Registration and Welfare
 * Scheme Navigator (#7321).
 *
 * Truthfulness rules:
 * - Every rule, deadline, and authority detail links to an official HTTPS portal.
 * - Unverified state fees, local subsidy amounts, and district timelines are NEVER
 *   invented; they are explicitly marked for direct verification on official portals.
 * - Illustrative edge-case items carry recordType: 'illustrative_demo' and are
 *   strictly separated from official_reference records.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const NON_GOVERNMENT_BOUNDARY = Object.freeze({
  title: 'Independent Informational Platform — Not a Government Service',
  body:
    'Civic Help Setu does not operate any government portal, issue fisher ID cards or vessel licences, approve welfare claims, accept official grievances, or guarantee any outcome. Always submit applications and verify current fees, rules, and deadlines directly on official .gov.in portals.',
});

export const EMERGENCY_CALLOUT = Object.freeze({
  title: 'Life-Safety or Distress at Sea?',
  body:
    'This guide cannot send rescue alerts or monitor live harbour closures. For urgent marine distress, contact the Indian Coast Guard Maritime Rescue Coordination Centre (1554), National Emergency Number (112), or check official INCOIS / IMD / NDMA SACHET advisories immediately.',
  contacts: [
    { label: 'Marine Distress (Coast Guard)', phone: '1554' },
    { label: 'National Emergency', phone: '112' },
  ],
  officialLinks: [
    { label: 'INCOIS Ocean Forecasts', url: 'https://incois.gov.in/' },
    { label: 'IMD Marine Weather', url: 'https://mausam.imd.gov.in/' },
    { label: 'NDMA SACHET Alerts', url: 'https://sachet.ndma.gov.in/' },
  ],
});

/**
 * Verified official reference sources.
 * Every sourceUrl uses HTTPS and belongs to OFFICIAL_HOST_ALLOWLIST in schema.js.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'dof-central',
    recordType: 'official_reference',
    tier: 'central',
    title: 'Department of Fisheries, Government of India (MoFAHD)',
    authority: 'Department of Fisheries, Ministry of Fisheries, Animal Husbandry & Dairying',
    geography: 'Central / All Coastal States & UTs',
    sourceUrl: 'https://dof.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'Central Fisheries Portal & Uniform Ban Orders',
    status: 'verified',
    notes:
      'Apex central portal for national fisheries schemes, uniform 61-day EEZ fishing ban orders, and policy notifications.',
  },
  {
    id: 'nfdp-portal',
    recordType: 'official_reference',
    tier: 'central',
    title: 'National Fisheries Digital Platform (NFDP)',
    authority: 'Department of Fisheries (PM-MKSSY)',
    geography: 'Central / All States & UTs',
    sourceUrl: 'https://nfdp.dof.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'PM-MKSSY Digital Registry',
    status: 'verified',
    notes:
      'Unified digital registration platform for fishers, fish workers, fish farmers, and fisheries micro-enterprises.',
  },
  {
    id: 'realcraft-portal',
    recordType: 'official_reference',
    tier: 'central',
    title: 'ReALCRaft — Registration & Licensing of Fishing Craft',
    authority: 'Department of Fisheries, Government of India & Coastal State/UT Authorities',
    geography: 'Central / All Coastal States & UTs',
    sourceUrl: 'https://realcraft.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'National Fishing Craft Registry',
    status: 'verified',
    notes:
      'Online portal for fishing vessel registration, licensing, colour coding, and renewal workflows coordinated with State/UT fisheries officers.',
  },
  {
    id: 'pmmsy-guidelines',
    recordType: 'official_reference',
    tier: 'central',
    title: 'PMMSY Operational Guidelines (2020)',
    authority: 'Department of Fisheries, Government of India',
    geography: 'Central / All Coastal States & UTs',
    sourceUrl: 'https://www.dof.gov.in/sites/default/files/2021-12/PMMSY-Guidelines24-June2020.pdf',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'PMMSY Guidelines (24 June 2020)',
    status: 'verified',
    notes:
      'Framework covering livelihood and nutritional support during fishing ban/lean periods and group accident insurance. Verify annual state-specific allocation and circulars locally.',
  },
  {
    id: 'nfdb-portal',
    recordType: 'official_reference',
    tier: 'central',
    title: 'National Fisheries Development Board (NFDB)',
    authority: 'National Fisheries Development Board, MoFAHD',
    geography: 'Central / All States & UTs',
    sourceUrl: 'https://nfdb.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'NFDB Programme Portal',
    status: 'verified',
    notes:
      'Official portal for NFDB-supported fisheries welfare, insurance, and capacity-building programmes.',
  },
  {
    id: 'cpgrams-portal',
    recordType: 'official_reference',
    tier: 'central',
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    authority: 'DARPG, Government of India (routed to Department of Fisheries)',
    geography: 'Central / All States & UTs',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'National Grievance Portal',
    status: 'verified',
    notes:
      'Official portal to lodge and track grievances relating to central fisheries schemes and central government departments.',
  },
  {
    id: 'coast-guard-nmsar',
    recordType: 'official_reference',
    tier: 'central',
    title: 'Indian Coast Guard — National Maritime Search and Rescue Manual',
    authority: 'Indian Coast Guard',
    geography: 'Central / Indian Maritime Waters',
    sourceUrl: 'https://indiancoastguard.gov.in/WriteReadData/bookpdf/202306220511264938362NMSARMANUAL2020.pdf',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'NMSAR Manual 2020',
    status: 'verified',
    notes:
      'Safety and maritime distress coordination framework referenced for crew safety documentation and emergency readiness.',
  },
  {
    id: 'gujarat-cof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Commissionerate of Fisheries, Gujarat',
    authority: 'Commissionerate of Fisheries, Government of Gujarat',
    geography: 'Gujarat (West Coast)',
    sourceUrl: 'https://cof.gujarat.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official portal for Gujarat marine fisheries registration, licensing, rules, and departmental contacts.',
  },
  {
    id: 'gujarat-ikhedut',
    recordType: 'official_reference',
    tier: 'state',
    title: 'i-Khedut Portal (Gujarat Fisheries Assistance)',
    authority: 'Agriculture, Farmers Welfare and Co-operation Department, Gujarat',
    geography: 'Gujarat (West Coast)',
    sourceUrl: 'https://i-khedut.gujarat.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Scheme Application Portal',
    status: 'verified',
    notes:
      'State application gateway often used for Gujarat fisheries subsidy and welfare schemes; check open windows each financial year.',
  },
  {
    id: 'maharashtra-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, Maharashtra',
    authority: 'Commissioner of Fisheries, Government of Maharashtra',
    geography: 'Maharashtra (West Coast)',
    sourceUrl: 'https://fisheries.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official Maharashtra portal for marine fishing vessel rules, seasonal ban orders, fisher welfare schemes, and district offices.',
  },
  {
    id: 'goa-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Directorate of Fisheries, Goa',
    authority: 'Directorate of Fisheries, Government of Goa',
    geography: 'Goa (West Coast)',
    sourceUrl: 'https://fisheries.goa.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official Goa portal covering fishing vessel registration, fisher welfare schemes, and seasonal ban notifications.',
  },
  {
    id: 'goa-contacts',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Directorate of Fisheries, Goa — Contact Directory',
    authority: 'Directorate of Fisheries, Government of Goa',
    geography: 'Goa (West Coast)',
    sourceUrl: 'https://fisheries.goa.gov.in/contact-us/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'Official Contact Directory',
    status: 'verified',
    notes:
      'Official directory of Goa fisheries offices for local verification and grievance submission.',
  },
  {
    id: 'karnataka-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, Karnataka',
    authority: 'Department of Fisheries, Government of Karnataka',
    geography: 'Karnataka (West Coast)',
    sourceUrl: 'https://fisheries.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official Karnataka portal for coastal fisheries registration, welfare programmes, and district fisheries offices.',
  },
  {
    id: 'kerala-forms',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, Kerala — Forms & Services',
    authority: 'Department of Fisheries, Government of Kerala',
    geography: 'Kerala (West Coast)',
    sourceUrl: 'https://fisheries.kerala.gov.in/en/department-forms',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'Department Forms Index',
    status: 'verified',
    notes:
      'Official Kerala department forms for fisher registration, welfare assistance, and vessel-related applications.',
  },
  {
    id: 'kerala-development',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, Kerala — Fishermen Development',
    authority: 'Department of Fisheries, Government of Kerala',
    geography: 'Kerala (West Coast)',
    sourceUrl: 'https://fisheries.kerala.gov.in/index.php/en/fishermen-development-ml',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Welfare Overview',
    status: 'verified',
    notes:
      'Official Kerala overview of fisher development and welfare support components.',
  },
  {
    id: 'tn-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries & Fishermen Welfare, Tamil Nadu',
    authority: 'Department of Fisheries & Fishermen Welfare, Government of Tamil Nadu',
    geography: 'Tamil Nadu (East Coast)',
    sourceUrl: 'https://www.fisheries.tn.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official Tamil Nadu portal for marine fisher welfare, biometric identity, fishing ban notifications, and district offices.',
  },
  {
    id: 'tn-welfare-pdf',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Tamil Nadu Fisheries Welfare Schemes Compendium (PDF)',
    authority: 'Department of Fisheries & Fishermen Welfare, Government of Tamil Nadu',
    geography: 'Tamil Nadu (East Coast)',
    sourceUrl:
      'https://www.fisheries.tn.gov.in/includes/assets/pdf/Start-A-Business/Welfare_Schemes.pdf',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'Published Welfare PDF (confirm current year amendments)',
    status: 'verified',
    notes:
      'Published summary of Tamil Nadu fisher welfare schemes; verify current-year amounts and eligibility circulars before applying.',
  },
  {
    id: 'ap-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, Andhra Pradesh',
    authority: 'Department of Fisheries, Government of Andhra Pradesh',
    geography: 'Andhra Pradesh (East Coast)',
    sourceUrl: 'https://fisheries.ap.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official Andhra Pradesh fisheries department portal for marine fisher welfare, registration, and seasonal ban updates.',
  },
  {
    id: 'odisha-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries & ARD, Odisha',
    authority: 'Directorate of Fisheries, Government of Odisha',
    geography: 'Odisha (East Coast)',
    sourceUrl: 'https://fisheries.odisha.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official Odisha fisheries portal for fisher registration, welfare schemes, and coastal ban notices.',
  },
  {
    id: 'odisha-charter',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Odisha Fisheries — Citizen’s Charter',
    authority: 'Directorate of Fisheries, Government of Odisha',
    geography: 'Odisha (East Coast)',
    sourceUrl: 'https://fisheries.odisha.gov.in/en/citizens-charter/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'Citizen’s Charter Page',
    status: 'verified',
    notes:
      'Published service standards, responsible authorities, and grievance channels for Odisha fisheries services.',
  },
  {
    id: 'wb-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, West Bengal',
    authority: 'Department of Fisheries, Government of West Bengal',
    geography: 'West Bengal (East Coast)',
    sourceUrl: 'https://wbfisheries.wb.gov.in/official/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'State Fisheries Portal',
    status: 'verified',
    notes:
      'Official West Bengal fisheries portal covering fisher ID, welfare initiatives, and seasonal conservation advisories.',
  },
  {
    id: 'puducherry-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries & Fishermen Welfare, Puducherry',
    authority: 'UT Administration of Puducherry',
    geography: 'Puducherry (UT — East Coast)',
    sourceUrl: 'https://fisheries.py.gov.in/whos-who',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'Official Who’s Who & Contact Directory',
    status: 'verified',
    notes:
      'Official officer directory for Puducherry fisheries services and local escalation contacts.',
  },
  {
    id: 'lakshadweep-dof',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Department of Fisheries, Lakshadweep',
    authority: 'UT Administration of Lakshadweep',
    geography: 'Lakshadweep (UT — West Coast Islands)',
    sourceUrl: 'https://fisheries.utl.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'UT Fisheries Portal',
    status: 'verified',
    notes:
      'Official Lakshadweep fisheries portal for island registration, craft documentation, and welfare announcements.',
  },
  {
    id: 'andaman-admin',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Andaman & Nicobar Administration Portal',
    authority: 'UT Administration of Andaman & Nicobar Islands',
    geography: 'Andaman & Nicobar Islands (UT — East Coast Islands)',
    sourceUrl: 'https://www.andaman.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'UT Administration Portal',
    status: 'verified',
    notes:
      'Parent UT administration portal; navigate to the Directorate of Fisheries link for current island-specific circulars.',
  },
  {
    id: 'dddnh-admin',
    recordType: 'official_reference',
    tier: 'state',
    title: 'Dadra & Nagar Haveli and Daman & Diu Administration Portal',
    authority: 'UT Administration of DNH & DD',
    geography: 'DNH & Daman & Diu (UT — West Coast)',
    sourceUrl: 'https://www.dddnh.gov.in/',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'UT Administration Portal',
    status: 'verified',
    notes:
      'Integrated UT portal; vessel registration is processed through regional fisheries offices and central ReALCRaft.',
  },
]);

/**
 * Uniform annual 61-day EEZ fishing ban schedules published by DoF (GoI).
 * Coastal States/UTs issue separate notifications for territorial waters (12 NM).
 */
export const FISHING_BAN_WINDOWS = Object.freeze({
  east_coast: {
    label: 'East Coast — 61-day Uniform EEZ Fishing Ban',
    dates: '15 April to 14 June (annually)',
    durationDays: 61,
    exemption:
      'Traditional non-motorized fishing units are exempt from the uniform EEZ ban beyond territorial waters.',
    territorialCaveat:
      'State/UT territorial-water bans (up to 12 nautical miles) are notified separately each year; confirm exact start/end dates and gear restrictions with your State Fisheries Department.',
    sourceId: 'dof-central',
  },
  west_coast: {
    label: 'West Coast — 61-day Uniform EEZ Fishing Ban',
    dates: '1 June to 31 July (annually)',
    durationDays: 61,
    exemption:
      'Traditional non-motorized fishing units are exempt from the uniform EEZ ban beyond territorial waters.',
    territorialCaveat:
      'State/UT territorial-water bans (up to 12 nautical miles) and monsoon harbour advisories are notified separately each year; confirm exact rules with your State Fisheries Department.',
    sourceId: 'dof-central',
  },
  island_east: {
    label: 'East Coast Island UT — EEZ Ban Reference (15 April–14 June)',
    dates: '15 April to 14 June (EEZ reference — verify UT notification)',
    durationDays: 61,
    exemption:
      'Traditional non-motorized units are exempt from the uniform central EEZ ban; verify island-specific marine reserve restrictions separately.',
    territorialCaveat:
      'Island UT notifications can carry distinct harbour or species closures. Confirm current-year orders directly on the UT administration portal.',
    sourceId: 'dof-central',
  },
  island_west: {
    label: 'West Coast Island UT — EEZ Ban Reference (1 June–31 July)',
    dates: '1 June to 31 July (EEZ reference — verify UT notification)',
    durationDays: 61,
    exemption:
      'Traditional non-motorized units are exempt from the uniform central EEZ ban; verify lagoon and island-specific exemptions with the UT Fisheries Department.',
    territorialCaveat:
      'Island UT orders may differ for tuna pole-and-line or lagoon fishing; check the latest circular from the Department of Fisheries, Lakshadweep.',
    sourceId: 'dof-central',
  },
  unlisted: {
    label: 'Seasonal Fishing Ban — Coast Not Specified',
    dates: 'Verify directly (East Coast: 15 Apr–14 Jun; West Coast: 1 Jun–31 Jul EEZ baseline)',
    durationDays: 61,
    exemption:
      'Confirm whether traditional non-motorized exemption applies in your local territorial waters notification.',
    territorialCaveat:
      'Because your State/UT is not listed in this catalog, do not rely on a default date without verifying the current-year order on dof.gov.in and your local Fisheries Department.',
    sourceId: 'dof-central',
  },
});

/**
 * Coastal States, Union Territories, and unlisted fallback profile.
 */
export const STATE_PROFILES = Object.freeze([
  {
    id: 'gujarat',
    name: 'Gujarat',
    type: 'State',
    coastZone: 'west_coast',
    stateAuthority: 'Commissionerate of Fisheries, Government of Gujarat',
    districtOfficeLabel: 'Assistant Director / Superintendent of Fisheries (District Office)',
    localPointLabel: 'Taluka Fisheries Office / Registered Marine Cooperative Society',
    primarySourceIds: ['gujarat-cof', 'gujarat-ikhedut'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Exact state registration/renewal fees and annual subsidy amounts are not hardcoded here; verify current schedule on cof.gujarat.gov.in or i-khedut.gujarat.gov.in.',
    stateDifferenceNote:
      'Many state fisheries subsidy applications route through the i-Khedut portal during open financial-year windows alongside ReALCRaft for craft registration.',
    grievanceNote:
      'Approach the District Fisheries Office first with a dated written acknowledgement; escalate to the Commissionerate of Fisheries or CPGRAMS for central scheme issues.',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    type: 'State',
    coastZone: 'west_coast',
    stateAuthority: 'Department of Fisheries, Government of Maharashtra',
    districtOfficeLabel: 'Assistant Commissioner of Fisheries (Coastal District)',
    localPointLabel: 'Fisheries Development Officer / Local Landing Centre Cooperative',
    primarySourceIds: ['maharashtra-dof'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Exact vessel licence fees, net permits, and state ban-relief circulars vary by revision; confirm directly on fisheries.maharashtra.gov.in.',
    stateDifferenceNote:
      'Coastal districts follow the Maharashtra Marine Fishing Regulation Act within territorial waters alongside the West Coast uniform EEZ ban.',
    grievanceNote:
      'File written grievances with the District Assistant Commissioner of Fisheries; escalate central PMMSY/NFDP concerns via CPGRAMS.',
  },
  {
    id: 'goa',
    name: 'Goa',
    type: 'State',
    coastZone: 'west_coast',
    stateAuthority: 'Directorate of Fisheries, Government of Goa',
    districtOfficeLabel: 'Superintendent / Fisheries Officer (North or South Goa)',
    localPointLabel: 'Block Fisheries Office / Coastal Jetty Office',
    primarySourceIds: ['goa-dof', 'goa-contacts'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Verify latest vessel registration fees, safety-gear norms, and scheme deadlines directly on fisheries.goa.gov.in.',
    stateDifferenceNote:
      'State office contact directory is published directly at fisheries.goa.gov.in/contact-us/; confirm monsoon fishing ban orders every season.',
    grievanceNote:
      'Submit written representations to the Directorate of Fisheries using the official contact directory; keep a stamped copy or acknowledgement number.',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    type: 'State',
    coastZone: 'west_coast',
    stateAuthority: 'Department of Fisheries, Government of Karnataka',
    districtOfficeLabel: 'Deputy Director / Assistant Director of Fisheries (Coastal District)',
    localPointLabel: 'Taluk Fisheries Office / Registered Fishermen Cooperative',
    primarySourceIds: ['karnataka-dof'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Current Karnataka registration fees, diesel/welfare disbursement windows, and ban-relief terms are not stored here; verify on fisheries.karnataka.gov.in.',
    stateDifferenceNote:
      'Coastal district notifications (Dakshina Kannada, Udupi, Uttara Kannada) may announce harbour-specific monsoon rules and closure orders.',
    grievanceNote:
      'Route unresolved district matters to the Directorate of Fisheries, Karnataka; use CPGRAMS for central PMMSY/NFDP matters.',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    type: 'State',
    coastZone: 'west_coast',
    stateAuthority: 'Department of Fisheries, Government of Kerala',
    districtOfficeLabel: 'Deputy Director of Fisheries (Coastal District)',
    localPointLabel: 'Matsya Bhavan / Fisheries Station Office',
    primarySourceIds: ['kerala-forms', 'kerala-development'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Verify latest forms, fees, and trawling-ban dates on fisheries.kerala.gov.in/en/department-forms before submitting.',
    stateDifferenceNote:
      'Kerala publishes downloadable department forms and maintains a fishermen development welfare portal; local Matsya Bhavan offices assist with verification.',
    grievanceNote:
      'Submit written representations at your Matsya Bhavan or Deputy Director office and retain an inward receipt; escalate to Directorate or CPGRAMS as applicable.',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    type: 'State',
    coastZone: 'east_coast',
    stateAuthority: 'Department of Fisheries & Fishermen Welfare, Tamil Nadu',
    districtOfficeLabel: 'Assistant Director / Deputy Director of Fisheries (District)',
    localPointLabel: 'Inspector of Fisheries / Coastal Village Cooperative Society',
    primarySourceIds: ['tn-dof', 'tn-welfare-pdf'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Published welfare PDF lists scheme structures, but current-year fees, allowances, and deadlines must be verified on www.fisheries.tn.gov.in.',
    stateDifferenceNote:
      'East Coast fishing ban (15 April–14 June) applies; confirm district-specific gear rules and Palk Bay/Gulf of Mannar notifications locally.',
    grievanceNote:
      'Write to the District Assistant Director of Fisheries first; keep acknowledgement details before escalating to the Commissionerate or CPGRAMS.',
  },
  {
    id: 'andhra_pradesh',
    name: 'Andhra Pradesh',
    type: 'State',
    coastZone: 'east_coast',
    stateAuthority: 'Department of Fisheries, Government of Andhra Pradesh',
    districtOfficeLabel: 'Joint Director / Assistant Director of Fisheries (District)',
    localPointLabel: 'Mandal Fisheries Development Officer / Village Secretariat',
    primarySourceIds: ['ap-dof'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Verify current state ban-relief eligibility windows, vessel fees, and scheme amounts on fisheries.ap.gov.in.',
    stateDifferenceNote:
      'Andhra Pradesh follows the East Coast 61-day ban (15 April–14 June); confirm state-notified registration deadlines for seasonal relief before the ban begins.',
    grievanceNote:
      'Escalate through District Fisheries Officers or official state grievance mechanisms; use CPGRAMS for central department schemes.',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    type: 'State',
    coastZone: 'east_coast',
    stateAuthority: 'Directorate of Fisheries, Government of Odisha',
    districtOfficeLabel: 'District Fisheries Officer (Coastal District)',
    localPointLabel: 'Block Fisheries Officer / Marine Fisheries Extension Unit',
    primarySourceIds: ['odisha-dof', 'odisha-charter'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Check Odisha’s Citizen’s Charter (fisheries.odisha.gov.in/en/citizens-charter/) for the latest published service timelines and fee rules.',
    stateDifferenceNote:
      'In addition to the East Coast 61-day uniform ban, certain coastal stretches carry turtle/ecological seasonal restrictions — confirm local forest & fisheries notifications.',
    grievanceNote:
      'Use the service standards and designated grievance officers published in Odisha’s Citizen’s Charter; escalate central schemes via CPGRAMS.',
  },
  {
    id: 'west_bengal',
    name: 'West Bengal',
    type: 'State',
    coastZone: 'east_coast',
    stateAuthority: 'Department of Fisheries, Government of West Bengal',
    districtOfficeLabel: 'Assistant Director of Fisheries (Marine / District)',
    localPointLabel: 'Block Fishery Extension Officer / Primary Fishermen Cooperative',
    primarySourceIds: ['wb-dof'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Verify current registration fees, marine pass schedules, and welfare relief deadlines on wbfisheries.wb.gov.in/official/.',
    stateDifferenceNote:
      'East Coast fishing ban (15 April–14 June) applies; verify local Sundarbans or deltaic permit rules where applicable.',
    grievanceNote:
      'Submit written representations to the District Assistant Director of Fisheries (Marine) and keep an inward receipt; escalate central schemes via CPGRAMS.',
  },
  {
    id: 'puducherry',
    name: 'Puducherry (UT)',
    type: 'Union Territory',
    coastZone: 'east_coast',
    stateAuthority: 'Department of Fisheries & Fishermen Welfare, Puducherry',
    districtOfficeLabel: 'Regional Fisheries Officer (Puducherry / Karaikal / Mahe / Yanam)',
    localPointLabel: 'Field Inspector / Registered Fishermen Society',
    primarySourceIds: ['puducherry-dof'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Verify current UT fees, welfare eligibility, and region-specific ban dates via fisheries.py.gov.in/whos-who.',
    stateDifferenceNote:
      'Puducherry spans multiple coastal enclaves (note Mahe lies on the West Coast while Puducherry/Karaikal/Yanam are on the East Coast) — verify the enclave-specific ban order!',
    grievanceNote:
      'Contact the listed regional officer in the official Who’s Who directory; central scheme grievances may also be submitted on CPGRAMS.',
  },
  {
    id: 'lakshadweep',
    name: 'Lakshadweep (UT)',
    type: 'Union Territory',
    coastZone: 'island_west',
    stateAuthority: 'Department of Fisheries, UT Administration of Lakshadweep',
    districtOfficeLabel: 'Director / Assistant Director of Fisheries (Lakshadweep)',
    localPointLabel: 'Island Fisheries Unit / Local Cooperative Society',
    primarySourceIds: ['lakshadweep-dof'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Island-specific vessel licensing fees and welfare schedules must be confirmed on fisheries.utl.gov.in.',
    stateDifferenceNote:
      'Island fisheries follow distinct lagoon/reef and pole-and-line operational rules alongside West Coast seasonal notifications.',
    grievanceNote:
      'Raise service issues in writing with the Island Fisheries Unit or Directorate of Fisheries; use CPGRAMS for central schemes.',
  },
  {
    id: 'andaman_nicobar',
    name: 'Andaman & Nicobar Islands (UT)',
    type: 'Union Territory',
    coastZone: 'island_east',
    stateAuthority: 'Directorate of Fisheries, A&N Administration',
    districtOfficeLabel: 'Zonal / Assistant Director of Fisheries',
    localPointLabel: 'Local Fisheries Sub-Centre / Landing Centre Office',
    primarySourceIds: ['andaman-admin'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Direct fisheries sub-portal URL is linked from the parent UT portal; verify current fees, deadlines, and permit rules directly on www.andaman.gov.in.',
    stateDifferenceNote:
      'Island ecological zones and tribal reserve rules impose distinct fishing boundaries — confirm UT notifications before operating.',
    grievanceNote:
      'Contact the Directorate of Fisheries via the A&N Administration portal; escalate central schemes via CPGRAMS.',
  },
  {
    id: 'dnh_dd',
    name: 'Dadra & Nagar Haveli and Daman & Diu (UT)',
    type: 'Union Territory',
    coastZone: 'west_coast',
    stateAuthority: 'Fisheries Department, UT Administration of DNH & DD',
    districtOfficeLabel: 'Assistant Director / Superintendent of Fisheries (Daman / Diu)',
    localPointLabel: 'Local Fisheries Office / Coastal Jetty Cooperative',
    primarySourceIds: ['dddnh-admin'],
    stateFeeStatus: 'missing',
    stateFeeNote:
      'Sub-page fee schedules are not hardcoded here; verify directly through www.dddnh.gov.in and central ReALCRaft.',
    stateDifferenceNote:
      'Vessel registration integrates with central ReALCRaft while West Coast seasonal ban rules apply.',
    grievanceNote:
      'Submit written representations to the regional fisheries office in Daman or Diu; central scheme issues can be escalated via CPGRAMS.',
  },
  {
    id: 'unlisted',
    name: 'Other / Unlisted Coastal Area',
    type: 'Fallback',
    coastZone: 'unlisted',
    stateAuthority: 'Your State / UT Department of Fisheries',
    districtOfficeLabel: 'District Fisheries Officer (confirm office address locally)',
    localPointLabel: 'Local Fisheries Inspector / Block Office / Cooperative',
    primarySourceIds: ['dof-central'],
    stateFeeStatus: 'unavailable',
    stateFeeNote:
      'Specific state fees, deadlines, and portal links are unavailable in this catalog for unlisted jurisdictions. Check dof.gov.in to find your State/UT department.',
    stateDifferenceNote:
      'Use central portals (NFDP, ReALCRaft, PMMSY guidelines) as the baseline reference and verify all local state rules before taking action.',
    grievanceNote:
      'Obtain a written receipt from your District Fisheries Office; use CPGRAMS (pgportal.gov.in) for central-department matters.',
  },
]);

export const TRACK_CATALOG = Object.freeze([
  {
    id: 'fisher_identity',
    label: 'Fisher Identity & Registration (NFDP / State ID)',
    shortDesc: 'Registering as an active fisher, fish worker, or updating identity records.',
    officialSourceIds: ['nfdp-portal', 'dof-central'],
    feeSummary: 'Check current portal instructions — do not pay unofficial intermediaries.',
    deadlineSummary: 'Open year-round for registration; confirm state cut-off dates before seasonal relief windows.',
    followUpSteps: [
      'Prepare basic proof of identity, active fishing/livelihood attestation, and bank account details for official portal entry only (do NOT enter them in this guide).',
      'Check whether your State/UT requires both State Fisher ID / biometric card and central NFDP registration.',
      'Download or keep a physical copy of your acknowledgement receipt (never share OTPs).',
      'If rejected or delayed, request a written deficiency memo from the District Fisheries Office.',
    ],
  },
  {
    id: 'vessel_crew',
    label: 'Vessel Registration, Licensing & Crew Records',
    shortDesc: 'Registering/renewing fishing craft on ReALCRaft and verifying crew safety docs.',
    officialSourceIds: ['realcraft-portal', 'coast-guard-nmsar'],
    feeSummary: 'State/UT fee depends on craft class & length — verify on ReALCRaft and State Fisheries portal.',
    deadlineSummary: 'Renew fishing licence before expiry; confirm state inspection schedule annually.',
    followUpSteps: [
      'Verify craft category (traditional non-motorized, motorized traditional, or mechanized) because licensing & safety requirements differ.',
      'Complete vessel application/renewal via official ReALCRaft portal or authorised State/UT fisheries office.',
      'Maintain vessel colour coding, registration markings, life-saving appliances, and crew roster details on board as required.',
      'Request an inspection schedule receipt if physical verification is pending.',
    ],
  },
  {
    id: 'welfare_schemes',
    label: 'Welfare Benefits & Insurance (PMMSY / State)',
    shortDesc: 'Ban-period saving-cum-relief, livelihood support, and accident insurance guidance.',
    officialSourceIds: ['pmmsy-guidelines', 'nfdb-portal', 'dof-central'],
    feeSummary: 'Beneficiary contribution (if any) depends on scheme guidelines and State/UT notification — verify before paying.',
    deadlineSummary: 'State enrolment windows usually close before the seasonal ban starts; confirm official circular dates.',
    followUpSteps: [
      'Confirm whether the scheme is central (PMMSY/NFDB), state-funded, or jointly funded — eligibility rules differ.',
      'Verify active-fisher registration status and bank seeding directly at your local Fisheries Office or cooperative.',
      'Ask for a dated acknowledgement or application reference and check official state portal announcements for sanction lists.',
      'Note: Civic Help Setu cannot check live payment or beneficiary status.',
    ],
  },
  {
    id: 'seasonal_restrictions',
    label: 'Seasonal Fishing Ban & Exemptions',
    shortDesc: 'East/West Coast 61-day uniform EEZ ban, territorial waters rules, and exemptions.',
    officialSourceIds: ['dof-central'],
    feeSummary: 'Not applicable (conservation and sea-safety rule).',
    deadlineSummary: 'East Coast: 15 Apr–14 Jun | West Coast: 1 Jun–31 Jul (EEZ uniform ban; verify local State/UT order annually).',
    followUpSteps: [
      'Confirm your coast zone order (and enclave-specific notification for Puducherry / Island UTs).',
      'Check State/UT territorial-water notifications (up to 12 NM), as start/end dates or gear bans can differ locally.',
      'Check whether traditional non-motorized craft exemption applies under your local Marine Fishing Regulation Act.',
      'Consult INCOIS / IMD / NDMA SACHET before resuming voyages after seasonal closure.',
    ],
  },
  {
    id: 'grievance_redressal',
    label: 'Grievance Channels & Escalation',
    shortDesc: 'Delays, missing relief, record mismatches, or service denial escalation.',
    officialSourceIds: ['cpgrams-portal', 'dof-central'],
    feeSummary: 'Official public grievance submission on CPGRAMS is free.',
    deadlineSummary: 'Keep copies of all dated representations; confirm State Citizen’s Charter response timelines locally.',
    followUpSteps: [
      'Document dates, office visited, and written/acknowledged responses without sharing sensitive personal data publicly.',
      'Submit a written representation to the local/district Fisheries Office and obtain a stamped inward receipt.',
      'Where local retaliation or community-wide issues exist, consider collective representation through a registered fisher cooperative or union.',
      'Escalate unresolved central scheme issues on CPGRAMS (pgportal.gov.in) or to the State Directorate / Ombudsman per your State’s Citizen’s Charter.',
    ],
  },
]);

export const VESSEL_CLASS_PROFILES = Object.freeze([
  {
    id: 'traditional_non_motorized',
    label: 'Traditional Non-Motorized Craft',
    banNote:
      'Exempt from the central 61-day uniform EEZ fishing ban beyond territorial waters; still verify State/UT territorial-water and weather advisories.',
    docHint: 'Basic ownership/cooperative attestation & fisher identity proof (no engine documents required).',
  },
  {
    id: 'motorized_traditional',
    label: 'Motorized Traditional Craft (OBM / IBM)',
    banNote:
      'Subject to State/UT territorial-water seasonal ban notifications; verify local engine-HP rules and exemptions each season.',
    docHint: 'ReALCRaft registration, fishing licence, engine details, and required safety gear check.',
  },
  {
    id: 'mechanized_boat',
    label: 'Mechanized Fishing Boat / Trawler',
    banNote:
      'Covered by the 61-day uniform EEZ fishing ban (East: 15 Apr–14 Jun; West: 1 Jun–31 Jul) and State MFRA rules.',
    docHint: 'Full ReALCRaft registration, valid licence, vessel colour coding, safety/communication gear, and crew roster.',
  },
  {
    id: 'shore_based_crew',
    label: 'Shore-Based Fisher / Crew Member (No Vessel Owned)',
    banNote:
      'Does not hold a vessel licence personally, but seasonal closures affect livelihoods and eligibility for ban-period relief/welfare.',
    docHint: 'Active fisher/crew certification via cooperative or boat owner attestation, identity proof, and NFDP/State Fisher ID.',
  },
]);

export const DOCUMENT_CHECKLIST = Object.freeze([
  {
    id: 'doc-id-proof',
    title: 'Government-Issued Identity & Address Proof',
    tracks: ['fisher_identity', 'vessel_crew', 'welfare_schemes', 'grievance_redressal'],
    vesselClasses: ['traditional_non_motorized', 'motorized_traditional', 'mechanized_boat', 'shore_based_crew'],
    required: true,
    note: 'Carry originals for official verification only — never upload or type ID numbers in this guide.',
    sourceId: 'nfdp-portal',
  },
  {
    id: 'doc-active-fisher-cert',
    title: 'Active Fisher / Livelihood Attestation',
    tracks: ['fisher_identity', 'welfare_schemes'],
    vesselClasses: ['traditional_non_motorized', 'motorized_traditional', 'mechanized_boat', 'shore_based_crew'],
    required: true,
    note: 'Issued via registered fisheries cooperative, Gram/local authority, or State Fisheries Officer depending on your State/UT.',
    sourceId: 'pmmsy-guidelines',
  },
  {
    id: 'doc-bank-passbook',
    title: 'Bank Account Details (for DBT / Official Portal Only)',
    tracks: ['fisher_identity', 'welfare_schemes'],
    vesselClasses: ['traditional_non_motorized', 'motorized_traditional', 'mechanized_boat', 'shore_based_crew'],
    required: true,
    note: 'Needed only on official portals for Direct Benefit Transfer; confirm account-name match locally.',
    sourceId: 'pmmsy-guidelines',
  },
  {
    id: 'doc-nfdp-state-id',
    title: 'State Fisher / Biometric Card or NFDP Registration Receipt',
    tracks: ['welfare_schemes', 'seasonal_restrictions', 'grievance_redressal'],
    vesselClasses: ['traditional_non_motorized', 'motorized_traditional', 'mechanized_boat', 'shore_based_crew'],
    required: true,
    note: 'Keep printed acknowledgement slips ready for annual welfare renewals and ban-period relief verification.',
    sourceId: 'nfdp-portal',
  },
  {
    id: 'doc-realcraft-reg',
    title: 'Fishing Craft Registration Certificate (ReALCRaft / State)',
    tracks: ['vessel_crew', 'seasonal_restrictions'],
    vesselClasses: ['traditional_non_motorized', 'motorized_traditional', 'mechanized_boat'],
    required: true,
    note: 'Verify vessel registration number and colour coding on official ReALCRaft records.',
    sourceId: 'realcraft-portal',
  },
  {
    id: 'doc-fishing-licence',
    title: 'Valid State/UT Fishing Licence & Renewal Receipt',
    tracks: ['vessel_crew', 'seasonal_restrictions', 'grievance_redressal'],
    vesselClasses: ['motorized_traditional', 'mechanized_boat'],
    required: true,
    note: 'Required before vessel sails; check renewal deadline prior to seasonal closure.',
    sourceId: 'realcraft-portal',
  },
  {
    id: 'doc-safety-equipment',
    title: 'Life-Saving & Communication Equipment Verification',
    tracks: ['vessel_crew'],
    vesselClasses: ['motorized_traditional', 'mechanized_boat'],
    required: true,
    note: 'Keep inspection receipts for life jackets, lifebuoys, and required marine communication gear.',
    sourceId: 'coast-guard-nmsar',
  },
  {
    id: 'doc-crew-attestation',
    title: 'Crew Roster / Boat-Owner Employment Attestation',
    tracks: ['fisher_identity', 'vessel_crew', 'welfare_schemes'],
    vesselClasses: ['motorized_traditional', 'mechanized_boat', 'shore_based_crew'],
    required: false,
    note: 'Helps shore-based crew and workers without vessel ownership prove active marine livelihood.',
    sourceId: 'coast-guard-nmsar',
  },
  {
    id: 'doc-grievance-dossier',
    title: 'Dated Written Representation, Receipts & Deficiency Memo',
    tracks: ['grievance_redressal'],
    vesselClasses: ['traditional_non_motorized', 'motorized_traditional', 'mechanized_boat', 'shore_based_crew'],
    required: true,
    note: 'Attach copies (not originals) of inward receipts, prior acknowledgements, or rejection letters.',
    sourceId: 'cpgrams-portal',
  },
]);

/**
 * Strictly separated ILLUSTRATIVE DEMO edge-case records demonstrating how the
 * navigator transparently flags missing, conflicting, expired, or unavailable
 * data without inventing values or implying live status.
 */
export const ILLUSTRATIVE_EDGE_CASES = Object.freeze([
  {
    id: 'demo-missing-fee',
    recordType: 'illustrative_demo',
    status: 'missing',
    title: 'Example: State Vessel Licence Fee Schedule Missing',
    jurisdiction: 'Illustrative Coastal District',
    summary:
      'When a State/UT fee schedule is not published or verified in this catalog, the navigator displays "Verify directly on official portal" instead of guessing an amount.',
    userAction: 'Check your official State Fisheries portal or ReALCRaft checkout summary before paying.',
  },
  {
    id: 'demo-conflicting-ban',
    recordType: 'illustrative_demo',
    status: 'conflicting',
    title: 'Example: Central EEZ Order vs. Local Territorial Water Notice',
    jurisdiction: 'Illustrative Enclave / Harbour',
    summary:
      'A State/UT territorial-water ban (up to 12 NM) or harbour closure may announce slightly different dates or gear rules than the uniform 61-day central EEZ ban.',
    userAction: 'Follow the stricter/latest official notification applicable to your harbour and confirm with the local Fisheries Officer.',
  },
  {
    id: 'demo-expired-circular',
    recordType: 'illustrative_demo',
    status: 'expired',
    title: 'Example: Previous-Year Welfare Enrolment Circular Expired',
    jurisdiction: 'Illustrative State Scheme Window',
    summary:
      'A welfare PDF or annual circular from an earlier financial year may remain indexed online after its application deadline closes.',
    userAction: 'Always inspect the notification date and financial year on the official portal before preparing a paid submission.',
  },
  {
    id: 'demo-unavailable-status',
    recordType: 'illustrative_demo',
    status: 'unavailable',
    title: 'Example: Live Beneficiary / Payment Status Unavailable',
    jurisdiction: 'All Jurisdictions',
    summary:
      'Civic Help Setu has no live API integration with NFDP, ReALCRaft, or state DBT treasuries. Status cannot be checked here.',
    userAction: 'Sign in only on the official .gov.in portal or visit your District Fisheries Office with your acknowledgement receipt.',
  },
]);
