/**
 * @file catalog.js
 * @description Grounded multi-tier jurisdiction catalog for Issue #6916:
 * Groundwater Extraction Permission and Borewell Compliance Guide.
 *
 * Covers Central, State, District, and Local-Body tiers across India.
 * Every non-null `url` uses verified HTTPS `.gov.in` / `.nic.in` domains.
 * Unverified or non-digitized local rules explicitly keep `url: null` and
 * `availability: 'unavailable'` rather than inventing links or hiding gaps.
 *
 * Pure ESM with no browser globals.
 */

export const CATALOG_METADATA = Object.freeze({
  ruleVersion: '2026.12.1',
  maintainerTeam: 'Civic Help Setu Water & Environment Content Maintainers',
  reviewCadence: 'Quarterly, or immediately upon gazette/portal circular changes',
  lastCatalogReview: '2026-12-23',
});

export const SOURCE_REGISTRY = Object.freeze([
  // --- CENTRAL ---
  {
    id: 'central-cgwa-bhuneer',
    tier: 'central',
    authorityName: 'Central Ground Water Authority (CGWA), Ministry of Jal Shakti',
    title: 'Bhu-Neer Online Portal (Groundwater Abstraction NOC)',
    url: 'https://cgwa-bhuneer.mowr.gov.in/',
    applicableGeography: 'All India (industrial, infrastructure, mining & CGWA-regulated states/UTs)',
    stateCodes: ['ALL'],
    lastVerified: '2026-12-23',
    effectiveDate: '2024-09-19',
    validTo: null,
    ruleVersion: 'Bhu-Neer Portal (post-NOCAP transition)',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Confirm whether your state operates its own State Ground Water Authority portal instead of CGWA.',
    notes:
      'Primary national portal for filing, tracking, and verifying QR-enabled groundwater extraction NOCs where CGWA regulates extraction.',
  },
  {
    id: 'central-cgwa-so-3289',
    tier: 'central',
    authorityName: 'Ministry of Jal Shakti / Central Ground Water Authority (CGWA)',
    title: 'Groundwater Extraction Guidelines — S.O. 3289(E) (Base Notification)',
    url: 'https://www.mpcb.gov.in/sites/default/files/water-quality/standards-protocols/Ground_Water_NewGuidelinesNotifiedeng24092021102020.pdf',
    applicableGeography: 'All India (baseline CGWA framework where state acts do not supersede)',
    stateCodes: ['ALL'],
    lastVerified: '2026-12-23',
    effectiveDate: '2020-09-24',
    validTo: null,
    ruleVersion: 'S.O. 3289(E) — Base 2020 Notification',
    availability: 'conflict_review',
    hasConflict: true,
    conflictSummary:
      'Amended by S.O. 1509(E) (2023-03-29). Exemption limits, residential housing rules, bulk tanker norms, and audit rules must be read together with the amendment and current Bhu-Neer circulars.',
    pairedSourceId: 'central-cgwa-so-1509',
    dataGapNote: '',
    notes:
      'Sets assessment-unit categories (Safe, Semi-Critical, Critical, Over-Exploited), metering, piezometer, and recharge mandates.',
  },
  {
    id: 'central-cgwa-so-1509',
    tier: 'central',
    authorityName: 'Ministry of Jal Shakti / Central Ground Water Authority (CGWA)',
    title: 'Amendment Notification to Groundwater Guidelines — S.O. 1509(E)',
    url: 'https://cgwb.gov.in/cgwbpnm/public/uploads/documents/168682522245941330file.pdf',
    applicableGeography: 'All India (read alongside S.O. 3289(E))',
    stateCodes: ['ALL'],
    lastVerified: '2026-12-23',
    effectiveDate: '2023-03-29',
    validTo: null,
    ruleVersion: 'S.O. 1509(E) — 2023 Amendment',
    availability: 'conflict_review',
    hasConflict: true,
    conflictSummary:
      'Modifies provisions of S.O. 3289(E) (including select domestic/drinking thresholds, apartment/GHS terms, bulk tanker supply, and water audits). Confirm latest consolidated text on Bhu-Neer.',
    pairedSourceId: 'central-cgwa-so-3289',
    dataGapNote: '',
    notes:
      'Always cross-check base and amendment notifications rather than relying on a single PDF copy.',
  },
  {
    id: 'central-cgwb-assessment',
    tier: 'central',
    authorityName: 'Central Ground Water Board (CGWB)',
    title: 'CGWB National Groundwater Assessment & Technical Advisories',
    url: 'https://cgwb.gov.in/',
    applicableGeography: 'All India (block / taluk / mandal assessment unit classifications)',
    stateCodes: ['ALL'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'Latest published Dynamic Ground Water Resources cycle',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Dynamic assessment cycles update periodically; verify block reclassification for the current year.',
    notes:
      'Technical reference for Safe, Semi-Critical, Critical, Over-Exploited, and Saline assessment units.',
  },
  {
    id: 'central-cpgrams',
    tier: 'central',
    authorityName: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    url: 'https://pgportal.gov.in/',
    applicableGeography: 'All India (central ministries/departments and participating states)',
    stateCodes: ['ALL'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'Active portal',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Submit grievances only on the official portal; never share personal IDs in public threads.',
    notes:
      'Official escalation route for unresolved administrative delays or procedural grievances involving central bodies.',
  },

  // --- STATE ---
  {
    id: 'state-ka-kgwa',
    tier: 'state',
    authorityName: 'Karnataka Ground Water Authority (KGWA)',
    title: 'KGWA Antharjala Portal — State Groundwater Permission & Rig Rules',
    url: 'https://antharjala.karnataka.gov.in/',
    applicableGeography: 'Karnataka (all districts; stricter rules in notified taluks)',
    stateCodes: ['KA'],
    lastVerified: '2026-12-23',
    effectiveDate: '2025-02-10',
    validTo: null,
    ruleVersion: 'KGWA Antharjala Guidelines (Form 1A/1B pathways)',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Fee schedules and notified taluk lists update via state gazette; verify directly on Antharjala.',
    notes:
      'State-act regime covering notified-area permissions, existing-well registration, and drilling-rig agency registration.',
  },
  {
    id: 'state-up-upgwd',
    tier: 'state',
    authorityName: 'Uttar Pradesh Ground Water Department (UPGWD)',
    title: 'UPGWD Portal — Registration, Authorization & NOC under UP Act',
    url: 'https://upgwd.gov.in/',
    applicableGeography: 'Uttar Pradesh (all districts; notified urban & rural blocks)',
    stateCodes: ['UP'],
    lastVerified: '2026-12-23',
    effectiveDate: '2024-11-18',
    validTo: null,
    ruleVersion: 'UP Ground Water Management & Regulation Rules',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Local block classification and District Council meeting calendars vary by district.',
    notes:
      'Coordinates with District Ground Water Management Councils (DGWMC) for registration, NOC, and rig licensing.',
  },
  {
    id: 'state-mh-gsda',
    tier: 'state',
    authorityName: 'Groundwater Surveys and Development Agency (GSDA), Government of Maharashtra',
    title: 'GSDA Maharashtra — State Hydrogeology & Drinking-Water Protection',
    url: 'https://gsda.maharashtra.gov.in/',
    applicableGeography: 'Maharashtra (statewide surveys; dual-check with CGWA Bhu-Neer)',
    stateCodes: ['MH'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'State survey & Maharashtra Groundwater Act context',
    availability: 'conflict_review',
    hasConflict: true,
    conflictSummary:
      'Jurisdiction overlap: commercial, industrial, infrastructure, and mining NOCs often route through CGWA Bhu-Neer, while watershed, drinking-water protection, and notified-area notices involve GSDA/District authorities. Confirm the exact receiving authority before applying.',
    pairedSourceId: 'central-cgwa-bhuneer',
    dataGapNote:
      'Verify active Maharashtra watershed/taluk notifications directly with the GSDA district office.',
    notes:
      'Provides hydrogeological assessments and rural drinking-water source protection oversight alongside central NOC workflows.',
  },
  {
    id: 'state-dl-djb',
    tier: 'state',
    authorityName: 'Delhi Jal Board (DJB) & Revenue Department, GNCTD',
    title: 'DJB Ground Water Extraction Forms & Restricted-Zone Notifications',
    url: 'https://delhijalboard.delhi.gov.in/',
    applicableGeography: 'National Capital Territory of Delhi (notified restricted zones)',
    stateCodes: ['DL'],
    lastVerified: '2026-12-23',
    effectiveDate: '2024-06-15',
    validTo: null,
    ruleVersion: 'DJB / GNCTD Borewell Permission Framework',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Voluntary disclosure windows and sealing orders change via GNCTD/NGT directions; check District Magistrate notices.',
    notes:
      'In notified zones of Delhi, prior written permission routed via District Advisory Committee / DJB is critical.',
  },
  {
    id: 'state-pb-pwrda',
    tier: 'state',
    authorityName: 'Punjab Water Regulation and Development Authority (PWRDA)',
    title: 'PWRDA Groundwater Extraction & Conservation Directions',
    url: 'https://pwrda.punjab.gov.in/',
    applicableGeography: 'Punjab (statewide non-agricultural groundwater extraction directions)',
    stateCodes: ['PB'],
    lastVerified: '2026-12-23',
    effectiveDate: '2020-11-12',
    validTo: null,
    ruleVersion: 'PWRDA Groundwater Directions (verify latest amendment)',
    availability: 'partial',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Charge slabs and exemption thresholds are revised periodically by PWRDA circulars; confirm on portal.',
    notes:
      'State statutory authority governing permission, metering, and conservation charges for non-exempt extraction in Punjab.',
  },
  {
    id: 'state-ga-wrd',
    tier: 'state',
    authorityName: 'Water Resources Department (WRD), Government of Goa',
    title: 'Goa Ground Water Regulation Act (2002) & Rules (2003)',
    url: 'https://goawrd.gov.in/sites/default/files/The%20Goa%20Ground%20Water%20Regulation%20Act%2C%202002.pdf',
    applicableGeography: 'Goa (scheduled / regulated areas)',
    stateCodes: ['GA'],
    lastVerified: '2026-12-23',
    effectiveDate: '2003-01-01',
    validTo: null,
    ruleVersion: 'Goa Act 2002 & Rules 2003 (check latest amendments)',
    availability: 'partial',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Subsequent amendments and updated registration forms may not appear in this archived Act PDF.',
    notes:
      'State-specific statutory framework requiring registration of existing wells and permission in scheduled areas.',
  },
  {
    id: 'state-tn-wrd',
    tier: 'state',
    authorityName:
      'Water Resources Department (WRD) / State Ground & Surface Water Resources Data Centre, Tamil Nadu',
    title: 'Tamil Nadu WRD — Groundwater Oversight & Resource Information',
    url: 'https://www.tn.gov.in/',
    applicableGeography: 'Tamil Nadu (statewide; check Chennai Metro / municipal zone variations)',
    stateCodes: ['TN'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'State G.O. & WRD circular (online deep link not pinned)',
    availability: 'partial',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Commercial NOC filing channel varies between WRD, e-Sevai, and CMWSSB; verify active circular directly.',
    notes:
      'Links to the official Tamil Nadu gateway because sub-portal URLs periodically migrate.',
  },
  {
    id: 'state-rj-stale-ref',
    tier: 'state',
    authorityName: 'Central Ground Water Authority (CGWA) — Rajasthan Regional Oversight',
    title: 'Rajasthan Regulated Extraction Reference (Needs Re-Verification)',
    url: 'https://cgwa-bhuneer.mowr.gov.in/',
    applicableGeography: 'Rajasthan (regional reference — older verification date)',
    stateCodes: ['RJ'],
    lastVerified: '2025-11-10',
    effectiveDate: '2023-03-29',
    validTo: null,
    ruleVersion: 'CGWA S.O. 1509(E) reference (last checked 2025-11-10)',
    availability: 'partial',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'This entry is outdated (>180 days since last verification). State-specific water department notifications must be re-verified before relying on it.',
    notes:
      'Transparently flags an aging/stale record instead of presenting outdated information as current.',
  },
  {
    id: 'state-gj-cgwa-fallback',
    tier: 'state',
    authorityName: 'Central Ground Water Authority (CGWA) — Gujarat Fallback Reference',
    title: 'Gujarat Groundwater Abstraction Reference (Local Rules Pending)',
    url: 'https://cgwa-bhuneer.mowr.gov.in/',
    applicableGeography: 'Gujarat (central CGWA fallback; local bylaws uncataloged)',
    stateCodes: ['GJ'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'Bhu-Neer fallback (local notice uncataloged)',
    availability: 'partial',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'District/municipal-level circulars and coastal salinity ingress rules are not yet cataloged here.',
    notes:
      'Verify district and coastal/salinity restrictions directly with the District Collector and CGWB regional office.',
  },

  // --- DISTRICT ---
  {
    id: 'district-ka-bengaluru-dsc',
    tier: 'district',
    authorityName: 'District Screening Committee (Bengaluru Urban) — KGWA',
    title: 'Bengaluru Urban District Screening & Notified-Area Verification',
    url: 'https://antharjala.karnataka.gov.in/',
    applicableGeography: 'Bengaluru Urban District, Karnataka',
    stateCodes: ['KA'],
    districtIds: ['ka-bengaluru-urban'],
    lastVerified: '2026-12-23',
    effectiveDate: '2025-02-10',
    validTo: null,
    ruleVersion: 'KGWA District Screening Pathway',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Meeting calendars and agenda timelines are published locally; track acknowledgement on Antharjala.',
    notes:
      'Screens domestic/non-bulk and bulk commercial applications in notified Bengaluru Urban taluks.',
  },
  {
    id: 'district-up-lucknow-dgwmc',
    tier: 'district',
    authorityName: 'District Ground Water Management Council (DGWMC), Lucknow',
    title: 'Lucknow District Ground Water Council Compliance & Hearing Pathway',
    url: 'https://upgwd.gov.in/',
    applicableGeography: 'Lucknow District, Uttar Pradesh',
    stateCodes: ['UP'],
    districtIds: ['up-lucknow'],
    lastVerified: '2026-12-23',
    effectiveDate: '2024-11-18',
    validTo: null,
    ruleVersion: 'UPGWD DGWMC Operational Rules',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Counter hours and physical inspection slots are confirmed only through official district notices.',
    notes:
      'Reviews existing-well registrations, commercial NOCs, and rainwater-harvesting verification.',
  },
  {
    id: 'district-dl-south-dac',
    tier: 'district',
    authorityName: 'District Advisory Committee / District Magistrate (South Delhi)',
    title: 'South Delhi Restricted-Zone Borewell Permission & Sealing Safeguards',
    url: 'https://delhijalboard.delhi.gov.in/',
    applicableGeography: 'South Delhi District, NCT of Delhi',
    stateCodes: ['DL'],
    districtIds: ['dl-south-delhi'],
    lastVerified: '2026-12-23',
    effectiveDate: '2024-06-15',
    validTo: null,
    ruleVersion: 'GNCTD District Advisory Procedure',
    availability: 'partial',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Sub-division notices and DJB feasibility letters are case-specific and not indexed publicly here.',
    notes:
      'Prior written clearance is required in restricted zones; unauthorized drilling may trigger sealing orders.',
  },
  {
    id: 'district-generic-collector',
    tier: 'district',
    authorityName: 'District Collector / District Magistrate / Tahsildar Office',
    title: 'District Revenue Oversight & Open-Borewell Safety Coordination',
    url: null,
    applicableGeography: 'District level (verify your specific district NIC portal)',
    stateCodes: ['ALL'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'Supreme Court / NDMA safety directives (district circular varies)',
    availability: 'unavailable',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Individual district portal URLs are not pinned for every district. Check your official district NIC site or visit the Collectorate/Tahsildar office; call 112 for urgent open-borewell hazards.',
    notes:
      'Coordinates inspection notices, abandoned-borewell capping directives, and emergency safety response.',
  },

  // --- LOCAL BODY ---
  {
    id: 'local-ka-bwssb',
    tier: 'local',
    authorityName: 'Bangalore Water Supply and Sewerage Board (BWSSB)',
    title: 'BWSSB Utility Context, RWH Norms & Consumer Service Desk',
    url: 'https://www.bwssb.karnataka.gov.in',
    applicableGeography: 'BBMP / BWSSB service area, Bengaluru Urban, Karnataka',
    stateCodes: ['KA'],
    districtIds: ['ka-bengaluru-urban'],
    lastVerified: '2026-12-23',
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'BWSSB RWH & urban water bylaws (confirm current circular)',
    availability: 'available',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Check BWSSB and KGWA side-by-side when piped-water availability or rainwater-harvesting mandates apply.',
    notes:
      'Municipal utility context for Bengaluru Urban; does not replace KGWA drilling/extraction permission where required.',
  },
  {
    id: 'local-urban-municipal',
    tier: 'local',
    authorityName: 'Municipal Corporation / Urban Local Body (Water Supply Department)',
    title: 'Local Municipal Bylaws & Piped-Water Non-Availability Verification',
    url: null,
    applicableGeography: 'Urban municipal wards (city-specific bylaws vary)',
    stateCodes: ['MH', 'UP', 'TN', 'DL', 'PB', 'GA', 'RJ', 'GJ', 'KA'],
    lastVerified: null,
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'City-specific bylaw (not cataloged)',
    availability: 'unavailable',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Municipal bylaws and non-availability certificate formats vary by city and are not uniformly digitized. Verify directly at the ward/zone water office.',
    notes:
      'Many authorities ask whether municipal piped water is available before evaluating a new urban borewell request.',
  },
  {
    id: 'local-rural-gram-panchayat',
    tier: 'local',
    authorityName: 'Gram Panchayat / Village Water & Sanitation Committee (VWSC)',
    title: 'Local Drinking-Water Source Protection & Panchayat NOC Practice',
    url: null,
    applicableGeography: 'Rural Gram Panchayat jurisdictions (state Panchayati Raj rules vary)',
    stateCodes: ['ALL'],
    lastVerified: null,
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'Village-level resolution (not centrally digitized)',
    availability: 'unavailable',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Drinking-water distance norms (buffers around public handpumps/wells) are offline local resolutions; confirm with the Panchayat Secretary.',
    notes:
      'Check whether Gram Panchayat intimation, drinking-water buffer verification, or source clearance applies before drilling.',
  },
  {
    id: 'local-gj-bylaw-unavailable',
    tier: 'local',
    authorityName: 'Gujarat Municipal / Panchayat Water Authority (Uncataloged Local Layer)',
    title: 'Local Body Groundwater Circulars — Data Unavailable',
    url: null,
    applicableGeography: 'Gujarat urban & rural local bodies',
    stateCodes: ['GJ'],
    districtIds: ['gj-ahmedabad'],
    lastVerified: null,
    effectiveDate: null,
    validTo: null,
    ruleVersion: 'Not verified',
    availability: 'unavailable',
    hasConflict: false,
    conflictSummary: '',
    dataGapNote:
      'Local-body circular URL and effective date are unavailable in this dataset. Do not assume exemption; consult the municipal corporation or taluka office directly.',
    notes:
      'Surfaces missing local-body coverage honestly so residents never mistake an incomplete catalog for zero regulation.',
  },
]);

export const STATES_CATALOG = Object.freeze([
  {
    code: 'KA',
    name: 'Karnataka',
    regimeType: 'State Act (KGWA)',
    stateSourceId: 'state-ka-kgwa',
    districts: [
      {
        id: 'ka-bengaluru-urban',
        name: 'Bengaluru Urban',
        defaultZone: 'over_exploited',
        districtSourceId: 'district-ka-bengaluru-dsc',
        urbanLocalSourceId: 'local-ka-bwssb',
        note: 'Notified taluks follow strict KGWA rules alongside BWSSB piped-water and RWH norms.',
      },
      {
        id: 'ka-mysuru',
        name: 'Mysuru',
        defaultZone: 'semi_critical',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Check current taluk notification status on Antharjala before drilling.',
      },
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    regimeType: 'Hybrid (CGWA Bhu-Neer + State GSDA)',
    stateSourceId: 'state-mh-gsda',
    hasOverlapConflict: true,
    districts: [
      {
        id: 'mh-pune',
        name: 'Pune',
        defaultZone: 'semi_critical',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Confirm whether CGWA Bhu-Neer or GSDA/District authority receives your category of application.',
      },
      {
        id: 'mh-nagpur',
        name: 'Nagpur',
        defaultZone: 'safe',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Even in Safe zones, industrial/bulk extraction and notified watersheds require confirmation.',
      },
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    regimeType: 'State Act (UPGWD / DGWMC)',
    stateSourceId: 'state-up-upgwd',
    districts: [
      {
        id: 'up-lucknow',
        name: 'Lucknow',
        defaultZone: 'over_exploited',
        districtSourceId: 'district-up-lucknow-dgwmc',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Commercial, industrial, and bulk users route through DGWMC and UPGWD portals.',
      },
      {
        id: 'up-varanasi',
        name: 'Varanasi',
        defaultZone: 'critical',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Check district council circulars for urban/peri-urban block limits.',
      },
    ],
  },
  {
    code: 'DL',
    name: 'NCT of Delhi',
    regimeType: 'Strict Restricted Urban Regime (DJB / DM / CGWA)',
    stateSourceId: 'state-dl-djb',
    districts: [
      {
        id: 'dl-south-delhi',
        name: 'South Delhi',
        defaultZone: 'notified_restricted',
        districtSourceId: 'district-dl-south-dac',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Prior written permission is typically mandatory; do not assume domestic exemption.',
      },
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    regimeType: 'State Authority (PWRDA)',
    stateSourceId: 'state-pb-pwrda',
    districts: [
      {
        id: 'pb-ludhiana',
        name: 'Ludhiana',
        defaultZone: 'over_exploited',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Non-agricultural extraction directions and conservation charges are governed by PWRDA.',
      },
    ],
  },
  {
    code: 'GA',
    name: 'Goa',
    regimeType: 'State Act (Goa WRD)',
    stateSourceId: 'state-ga-wrd',
    districts: [
      {
        id: 'ga-north-goa',
        name: 'North Goa',
        defaultZone: 'safe',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Scheduled-area registration rules and coastal salinity buffers apply; verify latest amendments.',
      },
    ],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    regimeType: 'State WRD / Metro Utility Context',
    stateSourceId: 'state-tn-wrd',
    districts: [
      {
        id: 'tn-chennai',
        name: 'Chennai',
        defaultZone: 'over_exploited',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Check Chennai Metro / WRD active circulars; deep-link sub-portals rotate periodically.',
      },
    ],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    regimeType: 'CGWA Regional Fallback (Stale Entry)',
    stateSourceId: 'state-rj-stale-ref',
    districts: [
      {
        id: 'rj-jaipur',
        name: 'Jaipur',
        defaultZone: 'over_exploited',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'Catalog entry is >180 days old; re-verify Rajasthan & CGWA circulars directly before acting.',
      },
    ],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    regimeType: 'CGWA Fallback (Local Bylaw Unavailable)',
    stateSourceId: 'state-gj-cgwa-fallback',
    districts: [
      {
        id: 'gj-ahmedabad',
        name: 'Ahmedabad',
        defaultZone: 'critical',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-gj-bylaw-unavailable',
        note: 'Local municipal/panchayat circular is unavailable in this guide; verify offline.',
      },
    ],
  },
  {
    code: 'OTHER',
    name: 'Other State / Union Territory (Not Yet Cataloged)',
    regimeType: 'Central Fallback — Uncataloged State Layer',
    stateSourceId: 'central-cgwa-bhuneer',
    districts: [
      {
        id: 'other-district',
        name: 'District Not Listed',
        defaultZone: 'unknown',
        districtSourceId: 'district-generic-collector',
        urbanLocalSourceId: 'local-urban-municipal',
        note: 'State-specific rules are not yet cataloged; verify CGWA Bhu-Neer AND your State Water Department.',
      },
    ],
  },
]);

export const DECISION_OPTIONS = Object.freeze({
  localAreaTypes: [
    { id: 'urban_municipal', label: 'Urban Municipal Corporation / Municipality' },
    { id: 'peri_urban', label: 'Peri-urban / Developing Outskirts' },
    { id: 'rural_gram_panchayat', label: 'Rural Gram Panchayat' },
    { id: 'industrial_estate', label: 'Industrial Estate / SEZ / MIDC / KIADB' },
    { id: 'cantonment_or_special', label: 'Cantonment / Special Planning Area' },
  ],
  zoneCategories: [
    { id: 'safe', label: 'Safe' },
    { id: 'semi_critical', label: 'Semi-Critical' },
    { id: 'critical', label: 'Critical' },
    { id: 'over_exploited', label: 'Over-Exploited' },
    { id: 'notified_restricted', label: 'Notified / Restricted Zone' },
    { id: 'saline', label: 'Saline / Coastal Quality-Sensitive' },
    { id: 'unknown', label: 'Unknown — needs CGWB / State check' },
  ],
  activityTypes: [
    { id: 'domestic_existing_check', label: 'Check existing domestic borewell compliance' },
    { id: 'domestic_new_borewell', label: 'Proposed new domestic borewell' },
    { id: 'agricultural_irrigation', label: 'Agricultural / irrigation borewell' },
    { id: 'commercial_bulk_supply', label: 'Commercial / tanker / bulk water supply' },
    { id: 'industrial_infrastructure_mining', label: 'Industrial / infrastructure / mining' },
    { id: 'noc_renewal_or_expansion', label: 'NOC renewal, transfer, or yield expansion' },
    { id: 'drilling_rig_verification', label: 'Verify registered drilling rig operator' },
    { id: 'meter_telemetry_rwh_compliance', label: 'Flow meter, telemetry, piezometer & RWH' },
    { id: 'open_abandoned_borewell_safety', label: 'Open / uncovered / abandoned borewell hazard' },
  ],
  extractionScales: [
    { id: 'single_household_low', label: 'Single household / low domestic draw' },
    { id: 'apartment_rwa_society', label: 'Apartment / RWA / group housing society' },
    { id: 'medium_or_commercial', label: 'Medium / commercial establishment' },
    { id: 'large_or_bulk', label: 'Large / bulk / continuous abstraction' },
    { id: 'unknown', label: 'Unknown / not measured yet' },
  ],
  wellStatuses: [
    { id: 'proposed_new', label: 'Proposed new borewell (not yet drilled)' },
    { id: 'existing_unregistered', label: 'Existing borewell (unregistered / no NOC)' },
    { id: 'existing_registered', label: 'Existing borewell with active registration / NOC' },
    { id: 'renewal_due', label: 'Renewal due or nearing expiry' },
    { id: 'unknown', label: 'Unknown status' },
  ],
  contextFlags: [
    { id: 'notified_area', label: 'Located in a notified / banned taluk or block' },
    { id: 'wetland_or_coastal_buffer', label: 'Near wetland, river, lake, or CRZ buffer' },
    { id: 'conflicting_local_notice', label: 'Local notice appears to conflict with portal rules' },
    { id: 'uncertain_zone_map', label: 'Unsure which block / ward boundary applies' },
    { id: 'open_unsafe_borewell', label: 'Open, collapsing, or abandoned borewell hazard nearby' },
  ],
});

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage_jurisdiction_check',
    step: 1,
    label: '1. Verify jurisdiction & official notices',
    summary:
      'Confirm whether central (CGWA), state authority, district council, and local municipal/panchayat rules apply to your exact plot/ward.',
    sourceId: 'central-cgwb-assessment',
  },
  {
    id: 'stage_rig_and_site_check',
    step: 2,
    label: '2. Site buffer & registered rig check',
    summary:
      'Verify distance from public drinking-water sources, check notified-area restrictions, and confirm drilling rig registration where mandated.',
    sourceId: 'state-ka-kgwa',
  },
  {
    id: 'stage_document_pack',
    step: 3,
    label: '3. Assemble application document pack',
    summary:
      'Gather land/occupancy proof, piped-water availability note, RWH layout, and hydrogeological reports strictly as asked on the official portal.',
    sourceId: 'central-cgwa-bhuneer',
  },
  {
    id: 'stage_official_filing',
    step: 4,
    label: '4. Submit on official government portal',
    summary:
      'File directly through the relevant `.gov.in` / `.nic.in` portal or designated counter and keep the official acknowledgement number safely offline.',
    sourceId: 'central-cgwa-bhuneer',
  },
  {
    id: 'stage_inspection_screening',
    step: 5,
    label: '5. Technical screening & inspection',
    summary:
      'Respond only to official authority queries or district committee inspection notices; retain stamped copies of clarifications.',
    sourceId: 'central-cgwa-so-1509',
  },
  {
    id: 'stage_post_noc_compliance',
    step: 6,
    label: '6. Post-permission metering, RWH & renewal',
    summary:
      'Maintain digital flow meters, telemetry/piezometers (where mandated), recharge structures, annual returns, and timely renewal tracking.',
    sourceId: 'central-cgwa-so-3289',
  },
]);

export const CHECKLIST_GROUPS = Object.freeze([
  {
    id: 'grp-core-jurisdiction',
    title: 'Core Jurisdiction & Identity Pack (Keep Offline)',
    sourceId: 'central-cgwa-bhuneer',
    applicability: 'all',
    items: [
      {
        id: 'chk-verify-block-zone',
        label: 'Latest CGWB / State assessment-unit category printout for your block or taluk',
        requirementTag: 'Required',
      },
      {
        id: 'chk-land-occupancy-proof',
        label: 'Property ownership, lease, or society authorization proof (do NOT upload here)',
        requirementTag: 'Required',
      },
      {
        id: 'chk-site-sketch',
        label: 'Simple site sketch showing borewell location & distance from public water points',
        requirementTag: 'Recommended',
      },
    ],
  },
  {
    id: 'grp-local-municipal',
    title: 'Urban Municipal & Piped-Water Context',
    sourceId: 'local-urban-municipal',
    applicability: 'urban',
    items: [
      {
        id: 'chk-piped-non-avail',
        label: 'Check if municipal piped-water non-availability certificate is required',
        requirementTag: 'Verify locally',
      },
      {
        id: 'chk-rwh-plan',
        label: 'Existing or proposed Rainwater Harvesting (RWH) layout/photographs',
        requirementTag: 'Usually required',
      },
    ],
  },
  {
    id: 'grp-rural-panchayat',
    title: 'Rural Gram Panchayat Drinking-Water Safeguards',
    sourceId: 'local-rural-gram-panchayat',
    applicability: 'rural',
    items: [
      {
        id: 'chk-gp-buffer-check',
        label: 'Confirm Gram Panchayat / VWSC buffer distance from public handpumps & wells',
        requirementTag: 'Verify locally',
      },
      {
        id: 'chk-gp-intimation',
        label: 'Check whether prior Panchayat resolution or Secretary intimation applies',
        requirementTag: 'Verify locally',
      },
    ],
  },
  {
    id: 'grp-commercial-industrial',
    title: 'Commercial, Apartment / Bulk & Industrial Pack',
    sourceId: 'central-cgwa-so-1509',
    applicability: 'non_domestic_or_bulk',
    items: [
      {
        id: 'chk-water-balance',
        label: 'Daily water-requirement breakup (drinking, process, cooling, recycle/reuse)',
        requirementTag: 'Required',
      },
      {
        id: 'chk-flow-meter-telemetry',
        label: 'Digital flow meter (and telemetry if mandated) specification & calibration plan',
        requirementTag: 'Required where NOC applies',
      },
      {
        id: 'chk-piezometer-audit',
        label: 'Piezometer / hydrogeological impact report & water-audit schedule (if above threshold)',
        requirementTag: 'Threshold-dependent',
      },
      {
        id: 'chk-consent-copy',
        label: 'State Pollution Control Board Consent to Establish/Operate (if applicable)',
        requirementTag: 'Conditional',
      },
    ],
  },
  {
    id: 'grp-rig-and-safety',
    title: 'Drilling Rig & Public Safety Checks',
    sourceId: 'district-generic-collector',
    applicability: 'drilling_or_safety',
    items: [
      {
        id: 'chk-rig-registration',
        label: 'Verify drilling rig agency registration number under state groundwater rules',
        requirementTag: 'Required in regulated states',
      },
      {
        id: 'chk-capping-plan',
        label: 'Plan immediate steel casing/bolted cap if a test bore fails or is abandoned',
        requirementTag: 'Mandatory safety',
      },
      {
        id: 'chk-barricade-112',
        label: 'Do NOT enter or cover an open hazardous borewell yourself — call 112 immediately',
        requirementTag: 'Emergency safety',
      },
    ],
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    id: 'st-exempt-check',
    code: 'Exempt? (Verify)',
    meaning:
      'Certain single-household domestic or agricultural uses may be exempt under specific thresholds, but exemptions do NOT automatically apply in notified zones (e.g. Delhi, parts of Bengaluru) or to apartments/commercial use.',
    nextAction: 'Check both central amendment S.O. 1509(E) and your state/local authority notices.',
    sourceId: 'central-cgwa-so-1509',
  },
  {
    id: 'st-draft-not-filed',
    code: 'Draft / Preparing Docs',
    meaning:
      'Documents are only being gathered locally. Preparation inside Civic Help Setu does NOT notify any government authority or reserve permission.',
    nextAction: 'Complete your offline document checklist and file directly on the official portal.',
    sourceId: 'central-cgwa-bhuneer',
  },
  {
    id: 'st-submitted-pending',
    code: 'Submitted — Under Scrutiny',
    meaning:
      'Application is logged on the official portal with an acknowledgement reference. Technical screening may take weeks depending on zone criticality.',
    nextAction: 'Monitor official portal messages and never pay unreceipted intermediary fees.',
    sourceId: 'central-cgwa-bhuneer',
  },
  {
    id: 'st-query-raised',
    code: 'Query / Deficiency Raised',
    meaning:
      'Authority asked for missing documents (site sketch, RWH plan, water balance, or piped-water certificate) before clearing scrutiny.',
    nextAction: 'Respond within the stated official window using the official portal upload channel.',
    sourceId: 'state-ka-kgwa',
  },
  {
    id: 'st-committee-review',
    code: 'District Committee Screening',
    meaning:
      'Case is queued before a District Screening Committee / DGWMC / District Advisory Committee for local aquifer review or inspection.',
    nextAction: 'Track official hearing/inspection notices and keep stamped acknowledgement copies.',
    sourceId: 'district-up-lucknow-dgwmc',
  },
  {
    id: 'st-approved-conditions',
    code: 'Approved with Conditions (NOC)',
    meaning:
      'Permission is typically conditional on flow metering, extraction caps, RWH maintenance, piezometers, or periodic returns — non-compliance risks cancellation.',
    nextAction: 'Set calendar reminders for calibration, returns, and renewal well before expiry.',
    sourceId: 'central-cgwa-so-3289',
  },
  {
    id: 'st-rejected-appeal',
    code: 'Refused / Sealing Notice',
    meaning:
      'Application was denied or an unauthorized borewell received a sealing/show-cause notice. Reasons should cite the governing Act or notified-area restriction.',
    nextAction:
      'Review the statutory appeal path stated in the order, seek District Legal Services guidance if needed, and avoid drilling without written clearance.',
    sourceId: 'central-cpgrams',
  },
]);

export const ESCALATION_CHANNELS = Object.freeze([
  {
    id: 'esc-112',
    level: 'Immediate Life Safety',
    channel: 'Emergency Response Support System — Call 112',
    whenToUse:
      'Uncovered, open, collapsing, or abandoned borewell posing an immediate physical danger, or acute hazardous water contamination.',
    safeAction: 'Keep bystanders/children away, do not enter the pit, and call 112 immediately.',
    sourceId: 'district-generic-collector',
    urgent: true,
  },
  {
    id: 'esc-district-collector',
    level: 'District Administration',
    channel: 'District Collector / District Magistrate / SDM / Tahsildar',
    whenToUse:
      'Unregistered rig drilling, illegal bulk extraction, open-borewell capping inaction, or conflicting district/local notices.',
    safeAction: 'Submit factual written notice with public site description (avoid publishing private IDs).',
    sourceId: 'district-generic-collector',
    urgent: false,
  },
  {
    id: 'esc-state-authority',
    level: 'State Groundwater Authority / Department',
    channel: 'KGWA / UPGWD / GSDA / DJB / PWRDA / WRD Official Grievance Desk',
    whenToUse:
      'Delayed application scrutiny, portal glitches, rig-license verification, or state notification ambiguity.',
    safeAction: 'Quote your official acknowledgement number only on the official `.gov.in` desk.',
    sourceId: 'state-ka-kgwa',
    urgent: false,
  },
  {
    id: 'esc-cpgrams',
    level: 'Central Grievance Redress',
    channel: 'CPGRAMS (Centralised Public Grievance Redress & Monitoring System)',
    whenToUse:
      'Unresolved delays or procedural grievances involving CGWA / Ministry of Jal Shakti or participating state bodies.',
    safeAction: 'File directly on pgportal.gov.in; Civic Help Setu cannot file or track grievances for you.',
    sourceId: 'central-cpgrams',
    urgent: false,
  },
]);
