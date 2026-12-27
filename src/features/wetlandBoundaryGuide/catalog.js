/**
 * @file catalog.js
 * @description Official Wetlands (Conservation and Management) Rules 2017 reference catalog,
 * State/UT Wetland Authority directory, mapped-indication vs legally-notified spectrum,
 * structured objection checklist with document/source references, and illustrative demos
 * for Issue #3311.
 *
 * Provenance policy:
 * - Official portal/notification records (`isIllustrativeDemo: false`) link ONLY to verified
 *   HTTPS `.gov.in`, `.nic.in`, SAC-ISRO `.res.in`, `indianwetlands.in`, and `upwetlands.in`
 *   authority domains, with unverified local docket/deadline fields left explicitly `null`.
 * - Illustrative workflow examples (`isIllustrativeDemo: true`) use synthetic docket IDs
 *   and explicit `[Illustrative Demo]` prefixes solely to demonstrate how to distinguish
 *   mapped indications, Rule 7 draft notifications, final notifications, and missing annexures.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_FIELD_LABEL = 'Not published in summary — verify on official authority portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const SURVEY_STALE_YEARS = 5;

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'indianwetlands.in',
  'moef.gov.in',
  'egazette.gov.in',
  'indiacode.gov.in',
  'vedas.sac.gov.in',
  'sac.gov.in',
  'bhuvan.nrsc.gov.in',
  'parivesh.nic.in',
  'environmentclearance.nic.in',
  'greentribunal.gov.in',
  'cpcb.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'swak.kerala.gov.in',
  'envt.kerala.gov.in',
  'tnswa.tn.gov.in',
  'swa.delhi.gov.in',
  'epco.mp.gov.in',
  'upwetlands.in',
  'wildlife.odisha.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
]);

export const WETLAND_EMERGENCY_CALLOUT = Object.freeze({
  title: 'Active Flooding, Toxic Effluent Spill, or Urgent Safety Risk',
  numbers: [
    '112 (National Emergency)',
    '1077 (District Disaster Control Room)',
    '1070 (State Disaster Helpline)',
    'SPCB / CPCB Pollution Control Helpline',
  ],
  instruction:
    'This guide helps citizens locate official wetland inventories and notifications and prepare factual, source-backed representations. It does NOT file complaints, grant permissions, or handle live emergencies. Report active flooding, bank breaches, or hazardous dumping immediately to District Control Room (112/1077) or the State Pollution Control Board.',
});

export const NON_ILLEGALITY_GUARDRAIL =
  'Non-Illegality & Non-Determination Notice: Map overlays (including 1:50,000 NWIA/VEDAS atlases, satellite snapshots, or GIS intersections) and unverified citizen reports do NOT establish illegality, encroachment, or statutory exemption. Only a competent State/UT Wetland Authority, District Collector, or MoEF&CC acting on verified Gazette notifications, cadastral demarcation, and official clearance/consent records can make a legal determination.';

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const BOUNDARY_RECORD_STATUSES = Object.freeze([
  {
    id: 'nwia_inventory_atlas',
    label: 'Mapped Indication / Satellite Atlas (NWIA / VEDAS — Not Legally Notified)',
    legallyNotified: false,
    operativeRestriction: false,
    typicalScale: '1 : 50,000 or 1 : 25,000 remote sensing',
    whatItShows:
      'Polygons delineated from multi-date satellite imagery (pre-/post-monsoon water spread, marsh, or aquatic vegetation) for national or state inventories.',
    legalLimitation:
      'Inventory presence does NOT mean the wetland has been notified under Rule 7 of the Wetlands Rules, 2017, nor can a 1:50,000 polygon prove plot-level encroachment or illegality.',
    citizenAction:
      'Use the inventory ID/atlas sheet to ask the State Wetland Authority whether a Brief Document, ground-truthing, or Rule 7 notification is pending or published.',
  },
  {
    id: 'brief_document_draft',
    label: 'Brief Document / Pre-Notification Technical Delineation (Rule 7(1)-(2))',
    legallyNotified: false,
    operativeRestriction: false,
    typicalScale: '1 : 10,000 to 1 : 4,000 with proposed coordinates',
    whatItShows:
      'Scientific baseline prepared by the nodal department for the State/UT Wetland Authority covering hydrology, biodiversity, Zone of Influence, and proposed activity schedule.',
    legalLimitation:
      'A Brief Document alone is a technical basis for review by the SWA/UTWA; statutory restrictions under Rule 7 become enforceable only after Gazette notification (or via separate statutory/court orders).',
    citizenAction:
      'Request a copy of the approved Brief Document and digital map coordinates under RTI or SWA disclosure portals to prepare accurate inputs before draft publication.',
  },
  {
    id: 'rule7_draft_notification',
    label: 'Draft Wetland Gazette Notification (Rule 7(3) — 60-Day Objection Window)',
    legallyNotified: false,
    operativeRestriction: false,
    typicalScale: 'Cadastral overlay + boundary coordinates + Zone of Influence',
    whatItShows:
      'Official Gazette draft publishing proposed wetland boundaries, survey/khasra schedule, Zone of Influence, and lists of prohibited/regulated activities for public objections within 60 days.',
    legalLimitation:
      'Draft boundaries and schedules remain open to revision after consideration of public objections and suggestions; final notification must follow within statutory timelines (up to 240 days).',
    citizenAction:
      'Submit a source-backed written representation within 60 days citing survey numbers, map scale/datum discrepancies, hydrological connections, or pre-existing rights/exclusions.',
  },
  {
    id: 'rule7_final_notification',
    label: 'Final Notified Wetland Boundary & Ramsar Schedule (Rule 7(4))',
    legallyNotified: true,
    operativeRestriction: null,
    typicalScale: 'Gazetted geo-coordinates, survey schedule, and field pillars',
    whatItShows:
      'Operative statutory Gazette notification declaring the wetland boundary, Zone of Influence, 50m Mean-HFL setback zone, and regulated/prohibited activities.',
    legalLimitation:
      'Even after final notification, confirming whether a specific parcel or ongoing activity violates Rule 4 requires checking official cadastral superimposition, field boundary pillars, and whether statutory permissions or Rule 3 exclusions apply.',
    citizenAction:
      'Cross-verify the exact Gazette notification number, later corrigenda, revenue khasra schedule, and PARIVESH/SPCB permission records before requesting formal inspection.',
  },
  {
    id: 'citizen_overlay_unverified',
    label: 'Unverified Citizen Overlay / Field Photo / Third-Party Map',
    legallyNotified: false,
    operativeRestriction: false,
    typicalScale: 'Variable / Consumer GPS or web map overlay',
    whatItShows:
      'Resident observations, GPS pins, satellite screenshots, or third-party GIS overlays highlighting potential earthwork, debris, or boundary discrepancies.',
    legalLimitation:
      'Consumer GPS drift, projection/CRS mismatch, and unverified visual overlays CANNOT establish illegality, encroachment, or legal boundaries.',
    citizenAction:
      'Keep private dated notes and submit a neutral, factual verification request asking the competent authority to inspect official records and field demarcation.',
  },
]);

export const WETLAND_RULES_CONCEPTS = Object.freeze([
  {
    id: 'rule3_applicability_exclusions',
    title: 'Rule 3 — Applicability & Statutory Exclusions',
    citation: 'Wetlands (Conservation and Management) Rules, 2017 — G.S.R. 1203(E), Rule 3',
    authorityScope: 'MoEF&CC & State/UT Wetland Authorities',
    plainMeaning:
      'Applies to Ramsar sites and wetlands notified by Central, State, or UT Governments. Explicitly excludes river channels, paddy fields, human-made waterbodies constructed specifically for drinking water, aquaculture, salt production, recreation, and irrigation, and areas already governed by the Indian Forest Act 1927, Wild Life (Protection) Act 1972, Forest (Conservation) Act 1980, and CRZ Notification.',
  },
  {
    id: 'rule4_prohibited_wise_use',
    title: 'Rule 4 — Prohibited Activities, 50m Mean-HFL Setback & Wise Use',
    citation: 'G.S.R. 1203(E), Rule 4(1)–(3) & MoEF&CC 2020 Guidelines',
    authorityScope: 'State/UT Wetland Authorities & District Wetland Committees',
    plainMeaning:
      'Prohibits conversion for non-wetland uses (including encroachment), setting up/expanding industries, dumping solid/hazardous/C&D/e-waste, untreated sewage/effluent discharge, poaching, and permanent construction (except boat jetties) within 50 metres from the mean high flood level observed in the past 10 years from the date of commencement of the Rules. Other activities follow site-specific Wise Use and Zone of Influence rules.',
  },
  {
    id: 'rule7_brief_doc_60day',
    title: 'Rule 7 — Brief Document, 60-Day Draft Objections & Final Notification',
    citation: 'G.S.R. 1203(E), Rule 7(1)–(4)',
    authorityScope: 'State/UT Nodal Department, SWA/UTWA & State/UT Government',
    plainMeaning:
      'Mandates a Brief Document with digital maps, Zone of Influence, and ecological baseline; publication of a draft Gazette notification inviting public objections and suggestions within 60 days; consideration of objections; and final notification within 240 days from draft publication.',
  },
  {
    id: 'nwia_vs_gazette',
    title: 'NWIA / VEDAS Satellite Inventory vs Legal Gazette Demarcation',
    citation: 'MoEF&CC 2020 Guidelines & SAC-ISRO NWIA Atlas (1:50,000)',
    authorityScope: 'SAC-ISRO / State Remote Sensing Centres vs State Gazette Authorities',
    plainMeaning:
      'NWIA atlases map waterbodies across India using remote sensing (typically 1:50,000 scale, where 0.5 mm = 25 m on the ground). An atlas polygon is a scientific indication for inventorying wetlands — NOT a legal boundary notification until surveyed, ground-truthed, mapped to cadastral records, and notified under Rule 7.',
  },
]);

export const STATE_AUTHORITY_PROFILES = Object.freeze([
  {
    id: 'national-moefcc',
    state: 'National / All States & UTs (Central Baseline)',
    authorityName: 'Ministry of Environment, Forest and Climate Change (MoEF&CC) — Wetlands Division',
    legalBasis: 'Wetlands (Conservation and Management) Rules, 2017 (G.S.R. 1203(E)) & NPCA',
    inventoryPortalLabel: 'Wetlands of India Portal (MoEF&CC)',
    inventoryPortalUrl: 'https://indianwetlands.in/',
    atlasPortalLabel: 'SAC-ISRO VEDAS Wetland Atlas (NWIA)',
    atlasPortalUrl: 'https://vedas.sac.gov.in/',
    notificationPortalLabel: 'MoEF&CC & e-Gazette Official Portal',
    notificationPortalUrl: 'https://egazette.gov.in/',
    lastVerifiedDate: '2026-12-23',
    notes:
      'Start here if your State/UT portal is unavailable or you are checking Ramsar profiles, Brief Document templates, or national inventory entries.',
  },
  {
    id: 'state-kerala',
    state: 'Kerala',
    authorityName: 'State Wetland Authority Kerala (SWAK)',
    legalBasis: 'Constituted under Rule 5 of Wetlands Rules, 2017 (DoECC, Govt. of Kerala)',
    inventoryPortalLabel: 'Wetlands of India — Ashtamudi Profile',
    inventoryPortalUrl: 'https://indianwetlands.in/view-wetland/?profile=MTI4NA%3D%3D',
    atlasPortalLabel: 'SWAK Ashtamudi Location & Notification PDF',
    atlasPortalUrl: 'https://www.swak.kerala.gov.in/images/pdf/wetland-notifications/2.Ashtamudi.pdf#page=16',
    notificationPortalLabel: 'State Wetland Authority Kerala Portal',
    notificationPortalUrl: 'https://www.swak.kerala.gov.in/',
    lastVerifiedDate: '2026-12-23',
    notes:
      'Publishes wetland brief documents, Ramsar location maps (Ashtamudi, Sasthamkotta, Vembanad-Kol), and state notification records.',
  },
  {
    id: 'state-tamil-nadu',
    state: 'Tamil Nadu',
    authorityName: 'Tamil Nadu State Wetlands Authority (TNSWA)',
    legalBasis: 'Department of Environment, Climate Change and Forests, Govt. of Tamil Nadu',
    inventoryPortalLabel: 'Wetlands of India — Pallikaranai Profile',
    inventoryPortalUrl: 'https://indianwetlands.in/view-wetland/?profile=MjA1Mg%3D%3D',
    atlasPortalLabel: 'TNSWA Pallikaranai RIS Location Record PDF',
    atlasPortalUrl: 'https://tnswa.tn.gov.in/pdf/ris_document/Pallikaranai%20Marsh%20Reserve%20Forest.pdf#page=3',
    notificationPortalLabel: 'TNSWA Ramsar & Wetland Information Portal',
    notificationPortalUrl: 'https://www.tnswa.tn.gov.in/ramsar-site-information.php?token=Pallikaranai-Marsh-Reserve-Forest',
    lastVerifiedDate: '2026-12-23',
    notes:
      'Hosts Ramsar Information Sheets, Brief Documents, and district wetland coordination records. Cross-check Reserve Forest overlaps under Forest Acts.',
  },
  {
    id: 'state-delhi',
    state: 'Delhi (GNCTD)',
    authorityName: 'State Wetland Authority, Delhi (Dept. of Environment)',
    legalBasis: 'Rule 5 SWA under Dept. of Environment, Govt. of NCT of Delhi',
    inventoryPortalLabel: 'State Wetland Authority Delhi Portal',
    inventoryPortalUrl: 'https://swa.delhi.gov.in/',
    atlasPortalLabel: 'SAC-ISRO VEDAS Wetland Inventory',
    atlasPortalUrl: 'https://vedas.sac.gov.in/',
    notificationPortalLabel: 'Wetlands of India National Portal',
    notificationPortalUrl: 'https://indianwetlands.in/',
    lastVerifiedDate: '2026-12-23',
    notes:
      'Publishes geo-mapping coordinates, technical committee meeting minutes, waterbody custodian lists across agencies (DDA/MCD/Revenue), and court-direction summaries.',
  },
  {
    id: 'state-madhya-pradesh',
    state: 'Madhya Pradesh',
    authorityName: 'Madhya Pradesh State Wetland Authority (MPSWA / EPCO)',
    legalBasis: 'Environmental Planning & Coordination Organisation (EPCO), Govt. of MP',
    inventoryPortalLabel: 'EPCO Madhya Pradesh Portal',
    inventoryPortalUrl: 'https://epco.mp.gov.in/',
    atlasPortalLabel: 'Wetlands of India National Portal',
    atlasPortalUrl: 'https://indianwetlands.in/',
    notificationPortalLabel: 'SAC-ISRO VEDAS Wetland Atlas',
    notificationPortalUrl: 'https://vedas.sac.gov.in/',
    lastVerifiedDate: '2026-11-20',
    notes:
      'Secretariat for MPSWA managing state digital inventories (>2.25 ha), Bhoj Wetland records, and integrated management plans.',
  },
  {
    id: 'state-uttar-pradesh',
    state: 'Uttar Pradesh',
    authorityName: 'Uttar Pradesh State Wetland Authority (UPSWA)',
    legalBasis: 'Department of Environment, Forest and Climate Change, Govt. of UP',
    inventoryPortalLabel: 'UP Wetland Information Portal',
    inventoryPortalUrl: 'https://upwetlands.in/',
    atlasPortalLabel: 'Wetlands of India National Portal',
    atlasPortalUrl: 'https://indianwetlands.in/',
    notificationPortalLabel: 'SAC-ISRO VEDAS Wetland Atlas',
    notificationPortalUrl: 'https://vedas.sac.gov.in/',
    lastVerifiedDate: '2026-12-23',
    notes:
      'Publishes district-wise notified wetland schedules, Zone of Influence tables, and Rule 7 draft/final Gazette notifications.',
  },
  {
    id: 'state-odisha',
    state: 'Odisha',
    authorityName: 'Odisha State Wetland Authority / Forest & Environment Dept.',
    legalBasis: 'Forest, Environment and Climate Change Department, Govt. of Odisha',
    inventoryPortalLabel: 'Odisha Wildlife & Wetland Portal',
    inventoryPortalUrl: 'https://wildlife.odisha.gov.in/',
    atlasPortalLabel: 'Wetlands of India National Portal',
    atlasPortalUrl: 'https://indianwetlands.in/',
    notificationPortalLabel: 'SAC-ISRO VEDAS Wetland Atlas',
    notificationPortalUrl: 'https://vedas.sac.gov.in/',
    lastVerifiedDate: '2026-12-14',
    notes:
      'Check Forest/Wildlife Sanctuary boundaries alongside Wetland Rules (Rule 3 excludes overlapping Forest/Wildlife protected areas from duplicate Rule 7 notification).',
  },
]);

export const WETLAND_RECORDS = Object.freeze([
  {
    id: 'official-indianwetlands-portal',
    title: 'Wetlands of India National Portal (NPCA & State Inventory)',
    jurisdiction: 'National (MoEF&CC)',
    authorityName: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'nwia_inventory_atlas',
    notificationNumber: 'National Portal (Check State Gazette for Rule 7 Notifications)',
    publicationDate: '2017-09-26',
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: null,
    imageryOrSurveyYear: null,
    hasRevenueSchedule: 'partial',
    hasGeoCoordinates: 'partial',
    seasonalCoverage: 'Varies by state profile and Brief Document',
    statutoryOverlap: 'Check State Gazette, Forest, and CRZ notifications separately',
    sourceUrl: 'https://indianwetlands.in/',
    notificationRecordUrl: 'https://moef.gov.in/',
    summary:
      'Central MoEF&CC knowledge repository linking Ramsar sites, state wetland inventories, Brief Document status, and State/UT Wetland Authority contacts. An inventory listing alone is not a Rule 7 legal notification unless a State/UT Gazette notification is also linked.',
    submissionChannel:
      'Use State/UT Wetland Authority listed on the portal or RTI Online (https://rtionline.gov.in/) to obtain certified Brief Documents and Gazette copies.',
  },
  {
    id: 'official-moefcc-rules-2017',
    title: 'Wetlands (Conservation and Management) Rules, 2017 — G.S.R. 1203(E)',
    jurisdiction: 'National (Statutory Framework)',
    authorityName: 'Ministry of Environment, Forest and Climate Change (MoEF&CC)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'rule7_final_notification',
    notificationNumber: 'G.S.R. 1203(E) (26 Sept 2017) & 2020 Implementation Guidelines',
    publicationDate: '2017-09-26',
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: null,
    imageryOrSurveyYear: null,
    hasRevenueSchedule: 'missing',
    hasGeoCoordinates: 'missing',
    seasonalCoverage: 'Uses past 10-year Mean High Flood Level (HFL) for 50m setback',
    statutoryOverlap: 'Excludes river channels, paddy fields, constructed utility tanks, Forest/Wildlife/CRZ areas (Rule 3)',
    sourceUrl: 'https://moef.gov.in/',
    notificationRecordUrl: 'https://egazette.gov.in/',
    summary:
      'Governing central subordinate legislation under the Environment (Protection) Act, 1986. Sets Rule 3 exclusions, Rule 4 prohibited/wise-use activities, Rule 5 SWA powers, and Rule 7 Brief Document + 60-day draft objection procedure.',
    submissionChannel:
      'Site-specific Rule 7 objections go to the designated State/UT Wetland Authority or nodal department named in the State draft Gazette notification.',
  },
  {
    id: 'official-vedas-nwia-atlas',
    title: 'SAC-ISRO VEDAS — National Wetland Inventory & Assessment (NWIA)',
    jurisdiction: 'National (Remote Sensing Atlas)',
    authorityName: 'Space Applications Centre (SAC), ISRO & MoEF&CC',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'nwia_inventory_atlas',
    notificationNumber: 'NWIA Satellite Inventory Atlas (Mapped Indication Only)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: 50000,
    imageryOrSurveyYear: 2018,
    hasRevenueSchedule: 'missing',
    hasGeoCoordinates: 'partial',
    seasonalCoverage: 'Pre-monsoon & post-monsoon satellite snapshots (LISS-III)',
    statutoryOverlap: 'Does not separate Rule 3 excluded tanks/paddy fields or statutory Forest/CRZ zones',
    sourceUrl: 'https://vedas.sac.gov.in/',
    notificationRecordUrl: 'https://www.sac.gov.in/',
    summary:
      'Provides 1:50,000 national and state wetland atlases and decadal change layers. Valuable as an initial screening tool, NOT as a legally notified boundary or proof of parcel-level illegality (0.5 mm line width = 25 m on the ground).',
    submissionChannel:
      'Cite atlas sheet/wetland code only as background reference when requesting SWA ground-truthing and cadastral verification.',
  },
  {
    id: 'official-kerala-ashtamudi',
    title: 'Ashtamudi Wetland — Ramsar Inventory & SWAK Notification Map Record',
    jurisdiction: 'Kerala (Kollam)',
    authorityName: 'State Wetland Authority Kerala (SWAK)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'rule7_final_notification',
    notificationNumber: 'Ramsar Site & SWAK Boundary Record (Confirm Latest Gazette)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: 25000,
    imageryOrSurveyYear: null,
    hasRevenueSchedule: 'partial',
    hasGeoCoordinates: 'available',
    seasonalCoverage: 'Estuarine/coastal tidal wetland — check CRZ/CZMP overlap',
    statutoryOverlap: 'Coastal estuarine backwater — verify CRZ Notification 2019 overlap alongside Wetland Rules',
    sourceUrl: 'https://indianwetlands.in/view-wetland/?profile=MTI4NA%3D%3D',
    notificationRecordUrl: 'https://www.swak.kerala.gov.in/images/pdf/wetland-notifications/2.Ashtamudi.pdf#page=16',
    summary:
      'Official MoEF&CC inventory profile paired with SWAK PDF notification/location sheet for Ashtamudi Wetland. Verify local cadastral survey overlap and CRZ/KCZMA status before drawing boundary conclusions.',
    submissionChannel:
      'State Wetland Authority Kerala (https://www.swak.kerala.gov.in/) and Kollam District Collectorate.',
  },
  {
    id: 'official-kerala-sasthamkotta',
    title: 'Sasthamkotta Lake — Ramsar Inventory & SWAK Notification Brief',
    jurisdiction: 'Kerala (Kollam)',
    authorityName: 'State Wetland Authority Kerala (SWAK)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'rule7_final_notification',
    notificationNumber: 'Ramsar Site & SWAK Brief Document Record',
    publicationDate: null,
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: null,
    imageryOrSurveyYear: null,
    hasRevenueSchedule: 'partial',
    hasGeoCoordinates: 'available',
    seasonalCoverage: 'Freshwater lake — verify seasonal high-water margin & ZOI',
    statutoryOverlap: 'Verify Zone of Influence and drinking-water catchment rules with SWAK',
    sourceUrl: 'https://indianwetlands.in/view-wetland/?profile=MTI4Mg%3D%3D',
    notificationRecordUrl: 'https://www.swak.kerala.gov.in/images/pdf/wetland-notifications/17.Sasthamkotta-Lake.pdf',
    summary:
      'Official MoEF&CC inventory profile paired with SWAK wetland brief PDF for Sasthamkotta Lake. Compare sheet scale, revision date, and applicable local notification with SWAK.',
    submissionChannel:
      'State Wetland Authority Kerala (https://www.swak.kerala.gov.in/).',
  },
  {
    id: 'official-tn-pallikaranai',
    title: 'Pallikaranai Marsh — Inventory & TNSWA Ramsar Information Record',
    jurisdiction: 'Tamil Nadu (Chennai)',
    authorityName: 'Tamil Nadu State Wetlands Authority (TNSWA)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'rule7_final_notification',
    notificationNumber: 'Ramsar Site & Reserve Forest / TNSWA Boundary Record',
    publicationDate: null,
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: null,
    imageryOrSurveyYear: null,
    hasRevenueSchedule: 'partial',
    hasGeoCoordinates: 'available',
    seasonalCoverage: 'Seasonal marsh expanse varies substantially between monsoon & summer',
    statutoryOverlap: 'Reserve Forest portions governed under Forest Acts (check Rule 3 exclusion boundary)',
    sourceUrl: 'https://indianwetlands.in/view-wetland/?profile=MjA1Mg%3D%3D',
    notificationRecordUrl: 'https://tnswa.tn.gov.in/pdf/ris_document/Pallikaranai%20Marsh%20Reserve%20Forest.pdf#page=3',
    summary:
      'Official inventory and TNSWA RIS boundary sheet for Pallikaranai Marsh. Highlights why citizens must check both TNSWA wetland maps and Tamil Nadu Forest Department Reserve Forest boundaries.',
    submissionChannel:
      'Tamil Nadu State Wetlands Authority (https://www.tnswa.tn.gov.in/ramsar-site-information.php?token=Pallikaranai-Marsh-Reserve-Forest) and Chennai District Wetland Committee.',
  },
  {
    id: 'official-parivesh-ngt-rti',
    title: 'PARIVESH Clearance Docket, NGT Orders & RTI Certified Record Channels',
    jurisdiction: 'National (Clearances, Orders & Disclosures)',
    authorityName: 'MoEF&CC / NGT / DoPT RTI Portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    recordStatus: 'brief_document_draft',
    notificationNumber: 'Official Clearance & Tribunal Verification Channels',
    publicationDate: null,
    lastVerifiedDate: '2026-12-23',
    objectionDeadline: null,
    scaleDenominator: null,
    imageryOrSurveyYear: null,
    hasRevenueSchedule: 'missing',
    hasGeoCoordinates: 'missing',
    seasonalCoverage: 'Check project EIA baseline season and public hearing minutes',
    statutoryOverlap: 'Check whether an activity holds prior EC/CRZ/SPCB consent before assuming violation',
    sourceUrl: 'https://parivesh.nic.in/',
    notificationRecordUrl: 'https://greentribunal.gov.in/',
    summary:
      'Before alleging an activity near a wetland is unauthorized, verify PARIVESH for environmental/CRZ clearance status, check NGT orders for site-specific demarcation directions, and request certified Gazette/Brief Documents via RTI.',
    submissionChannel:
      'PARIVESH (https://parivesh.nic.in/), NGT (https://greentribunal.gov.in/), CPGRAMS (https://pgportal.gov.in/), or RTI Online (https://rtionline.gov.in/).',
  },
  {
    id: 'demo-rule7-draft-60day',
    title: '[Illustrative Demo] Rule 7(3) Draft Wetland Notification & 60-Day Objection Docket',
    jurisdiction: 'Illustrative State Wetland Authority (Demo)',
    authorityName: 'Illustrative SWA Nodal Office (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    recordStatus: 'rule7_draft_notification',
    notificationNumber: 'DEMO-SWA-2026-014 (Draft Gazette Notification)',
    publicationDate: '2026-12-01',
    lastVerifiedDate: '2026-12-22',
    objectionDeadline: '2027-01-30',
    scaleDenominator: 10000,
    imageryOrSurveyYear: 2019,
    hasRevenueSchedule: 'partial',
    hasGeoCoordinates: 'available',
    seasonalCoverage: 'Single dry-season imagery only (monsoon high-water spread omitted)',
    statutoryOverlap: 'Proposed Zone of Influence overlaps village tank canal and agricultural margin',
    sourceUrl: 'https://indianwetlands.in/',
    notificationRecordUrl: 'https://egazette.gov.in/',
    summary:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Demonstrates an open 60-day Rule 7(3) draft notification where the published 1:10,000 map uses 2019 dry-season imagery and omits three survey plots in the text schedule. Useful for practicing factual boundary-discrepancy objections.',
    submissionChannel:
      'Written objections addressed to Member Secretary, State Wetland Authority within 60 days of Gazette publication (demo workflow).',
  },
  {
    id: 'demo-nwia-polygon-only',
    title: '[Illustrative Demo] 1:50,000 Atlas Polygon Without Rule 7 Gazette Notification',
    jurisdiction: 'Illustrative District Wetland Committee (Demo)',
    authorityName: 'Illustrative District Collectorate / DWC (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    recordStatus: 'nwia_inventory_atlas',
    notificationNumber: 'DEMO-NWIA-SHEET-45F (Inventory Entry Only — Not Notified)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-18',
    objectionDeadline: null,
    scaleDenominator: 50000,
    imageryOrSurveyYear: 2016,
    hasRevenueSchedule: 'missing',
    hasGeoCoordinates: 'missing',
    seasonalCoverage: 'Post-monsoon 2016 LISS-III polygon; no 10-year HFL survey',
    statutoryOverlap: 'Unverified whether site is a Rule 3 excluded irrigation tank or natural marsh',
    sourceUrl: 'https://vedas.sac.gov.in/',
    notificationRecordUrl: 'https://rtionline.gov.in/',
    summary:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Shows a waterbody appearing on a 1:50,000 satellite atlas without any Rule 7 Brief Document or Gazette notification. Demonstrates why an atlas overlay CANNOT be used to declare a parcel illegal, and how citizens can request official ground-truthing and Brief Document preparation.',
    submissionChannel:
      'Request District Wetland Committee / SWA verification and Brief Document status rather than asserting Rule 7 illegality (demo workflow).',
  },
  {
    id: 'demo-stale-missing-annexure',
    title: '[Illustrative Demo] Notified Wetland Schedule With Missing Map Annexure (Stale Verification)',
    jurisdiction: 'Illustrative State Environment Dept (Demo)',
    authorityName: 'Illustrative State Wetland Authority (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    recordStatus: 'rule7_final_notification',
    notificationNumber: 'DEMO-ENV-2023-218-FINAL (Re-Verify Annexure)',
    publicationDate: '2023-07-12',
    lastVerifiedDate: '2026-03-15',
    objectionDeadline: null,
    scaleDenominator: null,
    imageryOrSurveyYear: 2015,
    hasRevenueSchedule: 'available',
    hasGeoCoordinates: 'missing',
    seasonalCoverage: 'Mean 10-year HFL datum table omitted from PDF upload',
    statutoryOverlap: 'Unknown — requires certified Revenue & SWA cadastral pillar inspection',
    sourceUrl: 'https://moef.gov.in/',
    notificationRecordUrl: 'https://pgportal.gov.in/',
    summary:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Shows a stale verification entry (>180 days) where the Gazette text lists khasra numbers but the Annexure map and geo-coordinates PDF are missing/unreadable. Demonstrates requesting certified records before assessing any boundary overlap.',
    submissionChannel:
      'Request certified copy of Annexure map, boundary pillar coordinates, and 10-year mean HFL record via SWA / RTI (demo workflow).',
  },
]);

export const OBJECTION_CHECKLIST = Object.freeze([
  {
    id: 'chk_inventory_entry',
    stage: '1. Inventory & Status Screening',
    title: 'Locate the wetland name, code, and type in official national or state inventory',
    whatToCheck:
      'Record the exact wetland name, district, Wetland ID/code, and whether it is listed as a Ramsar site, notified wetland, or unnotified inventory polygon.',
    documentReference: 'Wetlands of India Inventory Profile / SAC-ISRO NWIA Atlas Sheet',
    sourceLabel: 'Wetlands of India Portal',
    sourceUrl: 'https://indianwetlands.in/',
  },
  {
    id: 'chk_rule7_stage',
    stage: '1. Inventory & Status Screening',
    title: 'Confirm whether a Rule 7 Draft or Final Gazette Notification actually exists',
    whatToCheck:
      'Distinguish a 1:50,000 atlas polygon or internal Brief Document from a published Rule 7(3) draft or Rule 7(4) final Gazette notification and check for any corrigenda.',
    documentReference: 'Wetlands Rules, 2017 — Rule 7(3)-(4) State/UT Gazette Notification',
    sourceLabel: 'e-Gazette of India / MoEF&CC',
    sourceUrl: 'https://egazette.gov.in/',
  },
  {
    id: 'chk_rule3_exclusions',
    stage: '1. Inventory & Status Screening',
    title: 'Check statutory exclusions and overlapping conservation regimes under Rule 3',
    whatToCheck:
      'Verify whether the area is excluded (river channel, paddy field, constructed drinking/irrigation/aquaculture/salt tank) or governed under Forest Act, Wildlife Protection Act, or CRZ Notification.',
    documentReference: 'Wetlands (Conservation & Management) Rules, 2017 — Rule 3',
    sourceLabel: 'MoEF&CC Statutory Rules',
    sourceUrl: 'https://moef.gov.in/',
  },
  {
    id: 'chk_brief_document',
    stage: '2. Brief Document & Map Metadata',
    title: 'Inspect the Brief Document, Zone of Influence (ZOI), and hydrological inflows',
    whatToCheck:
      'Check if the Brief Document defines wetland area, Zone of Influence boundaries, drainage feeders/outlets, and site-specific prohibited vs wise-use activities.',
    documentReference: 'Rule 7(1)-(2) Brief Document & MoEF&CC 2020 Guidelines (Annexure Format)',
    sourceLabel: 'Wetlands of India Portal',
    sourceUrl: 'https://indianwetlands.in/',
  },
  {
    id: 'chk_map_scale_datum',
    stage: '2. Brief Document & Map Metadata',
    title: 'Verify map scale, Coordinate Reference System (CRS), and seasonal imagery year',
    whatToCheck:
      'Note the denominator (e.g., 1:50,000 vs 1:4,000), CRS/datum, and whether pre-monsoon + post-monsoon boundaries or 10-year Mean HFL lines were used.',
    documentReference: 'MoEF&CC 2020 Guidelines — Digital Delineation & Ground-Truthing Standard',
    sourceLabel: 'SAC-ISRO VEDAS Atlas',
    sourceUrl: 'https://vedas.sac.gov.in/',
  },
  {
    id: 'chk_cadastral_schedule',
    stage: '3. Cadastral & 50m HFL Verification',
    title: 'Cross-check Survey / Khasra / Gat numbers in the Gazette schedule against map polygons',
    whatToCheck:
      'Compare village revenue map / Bhulekh survey numbers listed in the notification schedule with the geo-tagged boundary map to spot omitted or mismatched plots.',
    documentReference: 'Gazette Schedule of Survey/Khasra Plots & State Revenue Cadastral Sheet',
    sourceLabel: 'State Wetland Authority / e-Gazette',
    sourceUrl: 'https://egazette.gov.in/',
  },
  {
    id: 'chk_50m_hfl_pillars',
    stage: '3. Cadastral & 50m HFL Verification',
    title: 'Verify the 50m Mean High Flood Level (HFL) setback and physical boundary pillars',
    whatToCheck:
      'Check how the 10-year Mean HFL (Rule 4(2)(vi)) was calculated and whether physical demarcation pillars match the published geo-coordinates.',
    documentReference: 'Wetlands Rules, 2017 — Rule 4(2)(vi) (50m Mean-HFL Construction Setback)',
    sourceLabel: 'MoEF&CC Rules Reference',
    sourceUrl: 'https://moef.gov.in/',
  },
  {
    id: 'chk_parivesh_clearances',
    stage: '4. Activity & Permission Cross-Check',
    title: 'Search official clearance, SPCB consent, and local building permission registers',
    whatToCheck:
      'Before treating any proposed or ongoing work as unauthorized, verify PARIVESH for EC/CRZ permissions, SPCB CTE/CTO, or municipal/panchayat approvals.',
    documentReference: 'PARIVESH Clearance Portal / SPCB Consent Register / Municipal Plan Record',
    sourceLabel: 'MoEF&CC PARIVESH Portal',
    sourceUrl: 'https://parivesh.nic.in/',
  },
  {
    id: 'chk_wise_use_rule4',
    stage: '4. Activity & Permission Cross-Check',
    title: 'Distinguish Rule 4(2) prohibited acts from Rule 4(3) regulated/wise-use activities',
    whatToCheck:
      'Record exact observed facts (e.g., dumping location, pipeline outlet, earthwork) against Rule 4(2) prohibitions or the site-specific Wise Use schedule without making legal accusations.',
    documentReference: 'Wetlands Rules, 2017 — Rule 4(2) Prohibited List & Site Wise-Use Schedule',
    sourceLabel: 'MoEF&CC Statutory Rules',
    sourceUrl: 'https://moef.gov.in/',
  },
  {
    id: 'chk_ngt_court_orders',
    stage: '4. Activity & Permission Cross-Check',
    title: 'Check NGT / High Court demarcation directions affecting the wetland',
    whatToCheck:
      'Search NGT orders or SWA minutes for any judicial directions requiring demarcation, buffer enforcement, or status-quo reporting on the waterbody.',
    documentReference: 'NGT Order / SWA Technical Committee Meeting Minutes',
    sourceLabel: 'National Green Tribunal',
    sourceUrl: 'https://greentribunal.gov.in/',
  },
  {
    id: 'chk_deadline_submission',
    stage: '5. Representation Filing & Record Trail',
    title: 'Verify the 60-day Rule 7(3) deadline, recipient officer, and mode of submission',
    whatToCheck:
      'Confirm the Gazette publication date, 60-day cut-off date, and whether written objections go by Speed Post, email, or designated SWA portal.',
    documentReference: 'Rule 7(3) Draft Notice Submission Instructions & 60-Day Window',
    sourceLabel: 'Wetlands of India Portal',
    sourceUrl: 'https://indianwetlands.in/',
  },
  {
    id: 'chk_rti_receipt',
    stage: '5. Representation Filing & Record Trail',
    title: 'Retain dated acknowledgement receipt and file RTI if map/Brief Document is missing',
    whatToCheck:
      'Save Speed Post tracking, email/portal acknowledgement, and a copy of all annexed references; use RTI Online if the Brief Document or 10-year HFL map is unpublished.',
    documentReference: 'Representation Acknowledgement Receipt / RTI Act 2005 Application',
    sourceLabel: 'RTI Online Portal',
    sourceUrl: 'https://rtionline.gov.in/',
  },
]);

export const OBJECTION_GROUNDS = Object.freeze([
  {
    id: 'cadastral_schedule_mismatch',
    label: 'Survey / Khasra schedule mismatches published wetland map or geo-coordinates',
    documentRef: 'Rule 7 Gazette Schedule vs Cadastral Revenue Map',
  },
  {
    id: 'missing_brief_or_hfl_datum',
    label: 'Brief Document, digital map scale/CRS, or 10-year Mean HFL datum is missing or unreadable',
    documentRef: 'Rule 7(1)-(2) & MoEF&CC 2020 Guidelines',
  },
  {
    id: 'seasonal_margin_omission',
    label: 'Single-season snapshot omits monsoon inundation margin or feeder drainage channels',
    documentRef: 'MoEF&CC 2020 Guidelines — Pre-/Post-Monsoon Delineation',
  },
  {
    id: 'zoi_justification_gap',
    label: 'Zone of Influence (ZOI) boundary or Wise-Use matrix lacks stated hydrological/catchment basis',
    documentRef: 'Rule 7(2) & MoEF&CC 2020 Guidelines — ZOI Delineation',
  },
  {
    id: 'rule3_exclusion_overlap_check',
    label: 'Requires official verification of Rule 3 exclusions (paddy/constructed tank) or Forest/CRZ overlap',
    documentRef: 'Rule 3 Applicability & Statutory Exclusion Schedule',
  },
  {
    id: 'activity_permission_verification',
    label: 'Request official verification of proposed/observed activity permissions against Rule 4 & notified boundary',
    documentRef: 'Rule 4(2)-(3) & PARIVESH / SPCB Records',
  },
]);

export const AUTHORITY_DIRECTORY = Object.freeze([
  {
    id: 'auth-swa-utwa',
    name: 'State / UT Wetland Authority (SWA / UTWA)',
    jurisdiction: 'State / UT Level (e.g., SWAK, TNSWA, SWA Delhi, MPSWA, UPSWA)',
    roleCategory: 'notification_demarcation',
    roleSummary: 'Prepares Brief Documents, conducts Rule 7(3) objection review, defines Zone of Influence & Wise Use',
    officialUrl: 'https://indianwetlands.in/',
    whenToContact:
      'Submit Rule 7(3) written objections on draft wetland notifications, boundary discrepancies, or Brief Document omissions.',
  },
  {
    id: 'auth-dwc-collector',
    name: 'District Wetland Committee / District Collectorate',
    jurisdiction: 'District / Revenue Tehsil Level',
    roleCategory: 'notification_demarcation',
    roleSummary: 'Verifies village revenue/khasra records, oversees physical boundary demarcation pillars, and inspects site reports',
    officialUrl: 'https://pgportal.gov.in/',
    whenToContact:
      'Request revenue cadastral verification, boundary pillar demarcation checks, or field inspection of reported changes near a wetland.',
  },
  {
    id: 'auth-moefcc',
    name: 'Ministry of Environment, Forest and Climate Change (MoEF&CC — Wetlands & PARIVESH)',
    jurisdiction: 'Central / National',
    roleCategory: 'clearances_permissions',
    roleSummary: 'Issues Wetlands Rules 2017 & 2020 Guidelines, coordinates National Wetland Committee, publishes PARIVESH EC/CRZ dockets',
    officialUrl: 'https://parivesh.nic.in/',
    whenToContact:
      'Check whether a proposed project holds Environmental or CRZ Clearance and inspect public hearing notices and EIA reports.',
  },
  {
    id: 'auth-spcb-cpcb',
    name: 'State Pollution Control Board (SPCB) / CPCB',
    jurisdiction: 'State / Central Pollution Control',
    roleCategory: 'clearances_permissions',
    roleSummary: 'Issues Consent to Establish/Operate (CTE/CTO) and monitors effluent/waste discharge under Water Act & EPA',
    officialUrl: 'https://cpcb.nic.in/',
    whenToContact:
      'Request verification of industrial/STP discharge permissions or report active untreated sewage/solid waste dumping into a waterbody.',
  },
  {
    id: 'auth-sac-vedas',
    name: 'Space Applications Centre (SAC-ISRO) — VEDAS NWIA Portal',
    jurisdiction: 'National Remote Sensing Inventory',
    roleCategory: 'inventory_reference',
    roleSummary: 'Maintains 1:50,000 National Wetland Inventory and Assessment atlases and temporal wetland water-spread layers',
    officialUrl: 'https://vedas.sac.gov.in/',
    whenToContact:
      'Reference official NWIA atlas sheet codes as screening context only (never as a legal boundary determination).',
  },
  {
    id: 'auth-ngt-rti',
    name: 'National Green Tribunal (NGT) & RTI Online Appellate Channels',
    jurisdiction: 'Judicial / Statutory Transparency',
    roleCategory: 'grievance_transparency',
    roleSummary: 'NGT adjudicates environmental compliance & demarcation orders; RTI Online provides certified copies of maps and minutes',
    officialUrl: 'https://rtionline.gov.in/',
    whenToContact:
      'Obtain certified Brief Documents, geo-coordinates, or SWA minutes via RTI, or inspect NGT wetland orders at greentribunal.gov.in.',
  },
]);
