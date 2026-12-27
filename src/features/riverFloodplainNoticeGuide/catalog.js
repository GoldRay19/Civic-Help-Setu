/**
 * @file catalog.js
 * @description Source-linked public reference catalog for the River Floodplain Development
 * Notice and Public-Objection Preparation Guide (#3313).
 *
 * PROVENANCE & SAFETY GUARDRAILS:
 * - Official portal reference records (`isIllustrativeDemo: false`) link ONLY to real HTTPS
 *   `.gov.in` / `.nic.in` authority portals vetted in this repository and keep unverified
 *   notice numbers, hearing dates, and parcel statuses explicitly `null`.
 * - Illustrative workflow demo records (`isIllustrativeDemo: true`) demonstrate draft vs.
 *   corrigendum vs. notified vs. withdrawn stages, consultation timeline changes, and map
 *   scale/survey-date uncertainty limitations without claiming any parcel is legally
 *   restricted or predicting flood hazard/safety.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_FIELD_LABEL = 'Unavailable / Confirm on Linked Official Portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const SURVEY_STALE_YEARS = 5;

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'jalshakti-dowr.gov.in',
  'cwc.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
  'mohua.gov.in',
  'tcpo.gov.in',
  'dda.gov.in',
  'parivesh.nic.in',
  'moef.gov.in',
  'greentribunal.gov.in',
  'indiacode.gov.in',
  'lgdirectory.gov.in',
  'pgportal.gov.in',
  'nalsa.gov.in',
  'wrd.maharashtra.gov.in',
  'irrigation.up.gov.in',
  'waterresources.karnataka.gov.in',
  'irrigation.punjab.gov.in',
  'bhulekh.mahabhumi.gov.in',
  'mahabhunakasha.mahabhumi.gov.in',
  'upbhulekh.gov.in',
  'upbhunaksha.gov.in',
  'services.india.gov.in',
  'igod.gov.in',
]);

export const EMERGENCY_CALLOUT = Object.freeze({
  title: 'Active Flooding, River-Bank Breach, or Evacuation Alert? Contact Emergency Services',
  numbers: [
    '112 (National Emergency)',
    '1077 (District Emergency Operations Centre / DDMA)',
    '1070 (State Emergency Operations Centre)',
  ],
  sachetUrl: 'https://sachet.ndma.gov.in/',
  instruction:
    'This guide helps you read published floodplain zoning proposals and prepare public consultation representations. It does NOT provide live flood forecasts, flood-depth predictions, or evacuation advice. During rising water or active flood warnings, follow official District Magistrate / DDMA / CWC / NDMA SACHET alerts immediately.',
});

export const NON_DETERMINATION_GUARDRAIL =
  'Important Boundary & Safety Guardrail: A published draft floodplain zoning notice or consultation map is a planning proposal — it does NOT by itself establish that a parcel is legally restricted, prohibited, or permitted, nor does this guide predict flood depth, inundation probability, or structural safety. Always verify the operative gazette notification, official demarcation on cadastral records, and competent authority confirmation before taking land-use or legal decisions.';

export const NOTICE_STAGES = Object.freeze([
  {
    id: 'draft_proposal',
    label: 'Draft Zoning Proposal (Open / Proposed — Not Final)',
    isOperativeRestriction: false,
    explanation:
      'Published to invite public objections and suggestions. Prior approved land-use rules normally continue to apply unless separately notified by a competent authority.',
  },
  {
    id: 'corrigendum_amended',
    label: 'Amended Draft / Corrigendum (Consultation Updated)',
    isOperativeRestriction: false,
    explanation:
      'Modifies dates, map sheets, or text of an earlier draft notice. Always read alongside the parent notice and verify which deadline or map version supersedes earlier drafts.',
  },
  {
    id: 'final_notified',
    label: 'Final Notified Plan / Statutory Order (Verify Parcel Demarcation)',
    isOperativeRestriction: null,
    explanation:
      'Published as an approved plan or statutory order. Even when a plan is notified, parcel-level applicability still requires official ground/cadastral demarcation and verification of later amendments or court orders.',
  },
  {
    id: 'withdrawn_superseded',
    label: 'Withdrawn / Superseded Notice (Do Not Rely On Alone)',
    isOperativeRestriction: false,
    explanation:
      'Replaced by a newer notice or withdrawn by the issuing authority. Check the superseding publication before citing boundaries or deadlines.',
  },
  {
    id: 'portal_directory',
    label: 'Official Portal / Policy Reference (Verify Local Docket)',
    isOperativeRestriction: null,
    explanation:
      'Links to the competent Ministry, Commission, Planning Authority, or State Department portal where active local notifications and consultation notices are published.',
  },
]);

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const STATUTORY_AND_PLANNING_CONCEPTS = Object.freeze([
  {
    id: 'cwc_model_bill',
    title: 'CWC / Ministry of Jal Shakti Flood Plain Zoning Framework',
    citation: 'Model Bill for Flood Plain Zoning & CWC Guidelines',
    authorityScope: 'National advisory framework; enacted and notified only at State/UT level where adopted',
    plainMeaning:
      'Describes conceptual flood-frequency zones (often grouped as prohibited, restricted, and regulated zones based on flood return periods such as 25-year or 100-year HFL). A central model guideline is NOT legally enforceable on a parcel unless the State legislature/authority has enacted and notified an operative law or statutory order covering that river reach.',
  },
  {
    id: 'river_authorities_order',
    title: 'River Basin / Ganga Authorities Floodplain Orders',
    citation: 'River Ganga (Rejuvenation, Protection and Management) Authorities Order, 2016 (Environment (Protection) Act, 1986)',
    authorityScope: 'Notified Ganga basin districts and designated tributaries under Ministry of Jal Shakti / NMCG',
    plainMeaning:
      'Requires demarcation and protection of active floodplains and restriction of specified permanent structures inside demarcated floodplain boundaries as notified by competent district/state committees.',
  },
  {
    id: 'master_plan_zoning',
    title: 'Master Plan / Town & Country Planning Riverfront & Floodplain Zones',
    citation: 'State Town & Country Planning Acts / Development Authority Acts & MoHUA URDPFI Guidelines',
    authorityScope: 'Urban Development Authorities, Municipal Corporations, and Regional Planning Boards',
    plainMeaning:
      'Draft Master Plans or Zonal Development Plans commonly designate river zones (such as Zone "O" / Floodplain Buffer / No-Development Zone) and invite public objections and Board of Enquiry hearings prior to final gazette notification.',
  },
  {
    id: 'eia_ngt_directions',
    title: 'Environmental Clearance Consultation & Tribunal Directions',
    citation: 'EIA Notification, 2006 & National Green Tribunal (NGT) Act, 2010',
    authorityScope: 'MoEF&CC / SEIAA / State PCBs and NGT benches',
    plainMeaning:
      'Riverfront, embankment, or floodplain infrastructure projects may trigger statutory EIA public hearings or NGT floodplain demarcation directions. Public hearing minutes and demarcation committee reports are key consultation records.',
  },
]);

export const MAP_SCALE_GUIDANCE = Object.freeze([
  {
    id: 'scale_50k',
    scaleLabel: '1 : 50,000 (Toposheet / Basin Index)',
    scaleDenominator: 50000,
    groundPerMmMetres: 50,
    lineWeightBandMetres: 25,
    appropriateUse: 'Macro river-basin orientation and identifying which district or taluk falls in a corridor.',
    cannotDetermine:
      'Cannot resolve individual survey/khasra numbers, village parcel boundaries, or small embankments. A 0.5 mm printed boundary line covers 25 m on the ground.',
  },
  {
    id: 'scale_25k',
    scaleLabel: '1 : 25,000 (Sub-Basin / Regional Planning Map)',
    scaleDenominator: 25000,
    groundPerMmMetres: 25,
    lineWeightBandMetres: 12.5,
    appropriateUse: 'Regional corridor review and comparing sub-basin reach extents.',
    cannotDetermine:
      'Cannot determine whether a specific residential plot or narrow agricultural strip lies inside or outside a line; 0.5 mm ink equals 12.5 m on the ground.',
  },
  {
    id: 'scale_10k',
    scaleLabel: '1 : 10,000 (Draft Zonal / Floodplain Proposal Map)',
    scaleDenominator: 10000,
    groundPerMmMetres: 10,
    lineWeightBandMetres: 5,
    appropriateUse: 'Draft Master Plan / Zonal Development Plan corridor display for public comments.',
    cannotDetermine:
      'Boundary stroke (0.5–1.0 mm) spans 5–10 m on the ground and lacks cadastral survey edges; requires overlay onto certified village cadastral sheets and ground pillars.',
  },
  {
    id: 'scale_4k',
    scaleLabel: '1 : 4,000 (Village Cadastral / Bhunaksha Overlay)',
    scaleDenominator: 4000,
    groundPerMmMetres: 4,
    lineWeightBandMetres: 2,
    appropriateUse: 'Comparing draft floodplain lines against numbered khasra / survey parcels.',
    cannotDetermine:
      'Still depends on projection/datum match (WGS-84 vs local revenue grid), georeferencing accuracy, and whether post-survey river meandering or embankments changed ground conditions.',
  },
  {
    id: 'scale_1k',
    scaleLabel: '1 : 1,000 (Detailed Engineering / Pillar Demarcation Survey)',
    scaleDenominator: 1000,
    groundPerMmMetres: 1,
    lineWeightBandMetres: 0.5,
    appropriateUse: 'Site-level demarcation when backed by dated GTS/MSL benchmarks and field survey coordinates.',
    cannotDetermine:
      'Even 1:1,000 sheets do not establish legal restriction unless formally adopted in a valid statutory notification and verified against current mutation/revenue records.',
  },
]);

export const SURVEY_UNCERTAINTY_FACTORS = Object.freeze([
  {
    id: 'survey_date_age',
    title: 'Survey Date & Post-Survey River Morphology',
    riskSummary:
      'Rivers shift channels, erode banks, and accumulate silt across monsoon seasons. A topographic survey or satellite image older than 5 years—or predating a major flood—may no longer match the active channel or bank edge.',
    whatToCheckInNotice:
      'Check the map legend for survey year, satellite imagery date, and whether the hydrological dataset precedes recent floods.',
  },
  {
    id: 'datum_dem_vertical',
    title: 'Elevation Datum (MSL / GTS) & DEM Vertical Error',
    riskSummary:
      'Coarse satellite elevation models (e.g., 30 m SRTM/ASTER) can have multi-metre vertical errors compared to ground levelling or LiDAR surveys, shifting modeled inundation lines dramatically on flat plains.',
    whatToCheckInNotice:
      'Verify whether High Flood Level (HFL) contours cite Mean Sea Level (MSL) / Survey of India GTS benchmarks or an unstated local datum.',
  },
  {
    id: 'works_not_reflected',
    title: 'Unreflected Embankments, Spurs, Barrages & Urban Drains',
    riskSummary:
      'Floodwalls, marginal embankments, ring bunds, bridge approaches, or stormwater pumping works built after the base survey change local flow paths—yet draft zoning maps frequently omit recent works.',
    whatToCheckInNotice:
      'Compare the survey date against completion dates of sanctioned Irrigation/PWD flood-protection works.',
  },
  {
    id: 'projection_crs_mismatch',
    title: 'Map Projection / CRS & Cadastral Overlay Shift',
    riskSummary:
      'Overlaying a hydrological GIS polygon (WGS-84 / UTM) onto scanned cloth/paper village tippan maps without rubber-sheeting control points can shift parcel borders by 10–40 metres.',
    whatToCheckInNotice:
      'Inspect the legend for EPSG/CRS (e.g., EPSG:4326, UTM zone 43N–46N, or local sheet grid) and ground control pillars.',
  },
  {
    id: 'return_period_assumption',
    title: 'Hydrological Return-Period & Discharge Assumptions',
    riskSummary:
      'Whether a line represents a 1-in-25-year, 1-in-50-year, or 1-in-100-year flood depends on upstream dam/barrage release assumptions and gauge records—and never guarantees that areas outside the line will stay dry.',
    whatToCheckInNotice:
      'Look for the cited gauge station, return period, and technical study annexure; treat any unverified "safe zone" claim with caution.',
  },
]);

export const OBJECTION_EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'ev_notice_gazette',
    category: '1. Official Notice & Consultation Copy',
    label: 'Complete published notice, corrigenda, and Gazette/authority citation',
    detail:
      'Save the exact PDF/notice number, issuing authority name, publication date, statutory section cited, and any deadline-extension corrigendum.',
  },
  {
    id: 'ev_submission_window',
    category: '1. Official Notice & Consultation Copy',
    label: 'Verified objection deadline, permitted submission mode, and hearing notice',
    detail:
      'Check whether objections require physical counter submission, registered post, or portal upload, and confirm the cutoff date and time.',
  },
  {
    id: 'ev_ror_extract',
    category: '2. Revenue & Cadastral Parcel Records',
    label: 'Current Record of Rights (RoR / Khatauni / 7/12 / Jamabandi) extract',
    detail:
      'Use official Bhulekh / revenue copies showing village, taluk/tehsil, and survey/khasra/plot reference without publishing unnecessary Aadhaar or bank numbers.',
  },
  {
    id: 'ev_cadastral_map',
    category: '2. Revenue & Cadastral Parcel Records',
    label: 'Certified Village Cadastral Map / Bhunaksha / FMB sheet',
    detail:
      'Retain the official village map showing neighbouring survey numbers, road/canal boundaries, and existing river/nala alignment.',
  },
  {
    id: 'ev_map_scale_datum',
    category: '3. Map Scale, Survey Date & Datum Notes',
    label: 'Published zoning map sheet showing scale, legend, survey date, and CRS',
    detail:
      'Note if the zoning map is 1:50,000 or 1:10,000 without cadastral boundaries, or if survey year, legend key, or coordinate datum is missing.',
  },
  {
    id: 'ev_overlay_mismatch',
    category: '3. Map Scale, Survey Date & Datum Notes',
    label: 'Documented plotting, survey-number, or georeferencing discrepancy',
    detail:
      'List exact mismatches (e.g., parcel plotted across an existing public road, wrong village name, or sub-division 142/1 merged with 142/2).',
  },
  {
    id: 'ev_ground_elevation',
    category: '4. Ground Topography, Hydrology & Works',
    label: 'Dated elevation / benchmark or post-survey civil-works documentation',
    detail:
      'Where available, attach licensed survey spot levels linked to GTS/MSL benchmarks or official Irrigation/PWD records of embankments/drains built after the survey year.',
  },
  {
    id: 'ev_historical_hfl_context',
    category: '4. Ground Topography, Hydrology & Works',
    label: 'Dated site photographs or local drainage observations (factual only)',
    detail:
      'Note dates and landmarks factually; never assert that land is "permanently flood-proof" or cite unverified rumours.',
  },
  {
    id: 'ev_prior_sanctions',
    category: '5. Prior Sanctions & Submission Proof',
    label: 'Prior sanctioned building plans, NA conversion, or existing lawful use approvals',
    detail:
      'If seeking saving/transition recognition for existing lawful structures, attach dated municipal/planning sanction numbers (keep originals private).',
  },
  {
    id: 'ev_acknowledgement',
    category: '5. Prior Sanctions & Submission Proof',
    label: 'Stamped counter receipt, postal tracking, or portal acknowledgement ID',
    detail:
      'Preserve dated proof of filing within the consultation period and any notice of personal/public hearing.',
  },
]);

export const HEARING_PREPARATION_NOTES = Object.freeze([
  {
    id: 'hp_forum_statute',
    step: 1,
    title: 'Confirm the Competent Authority & Statutory Provision Before Speaking',
    note: 'Verify whether the hearing is a Master Plan Board of Enquiry, a Floodplain Zoning Authority hearing, an EIA public hearing panel, or a Revenue demarcation enquiry. Address only the questions within that forum’s legal mandate.',
  },
  {
    id: 'hp_separate_counsel',
    step: 2,
    title: 'Separate Factual Map/Survey Objections from Title or Compensation Claims',
    note: 'Factual errors (missing survey numbers, scale ambiguity, outdated survey year, unmapped embankments) can be raised clearly in public representations. Disputes over ownership title, compensation, or statutory limitation periods should be reviewed with qualified legal counsel.',
  },
  {
    id: 'hp_three_minute_script',
    step: 3,
    title: 'Prepare a 2–3 Minute Oral Summary + One-Page Factual Index',
    note: 'Hearings often give each objector 3–5 minutes. State: (a) Notice & sheet number, (b) Village & survey/khasra reference, (c) Specific map-scale/survey-date or factual record gap, and (d) Specific relief requested (e.g., joint ground demarcation, map re-plotting, or updated survey).',
  },
  {
    id: 'hp_inspect_annexures',
    step: 4,
    title: 'Request Inspection of Underlying Base Maps, Survey Dates & HFL Annexures',
    note: 'If the published PDF omits the scale bar, hydrological study, return period, or cadastral overlay, formally ask the hearing officer to record the request for public inspection or RTI disclosure before finalization.',
  },
  {
    id: 'hp_docket_minutes',
    step: 5,
    title: 'Record Panel Quorum, Hearing Minutes & Objection Docket Number',
    note: 'Note the date, venue, presiding officer designation, and your written submission docket/diary number. Confirm how and when draft minutes or reasoned speaking orders will be published.',
  },
  {
    id: 'hp_no_unsafe_claims',
    step: 6,
    title: 'Avoid Speculative Flood Forecasts or Unverified Accusations',
    note: 'Do not claim a site "will never flood" or assert legal immunity without official orders. Stick to verifiable survey dates, official maps, engineering records, and statutory procedures.',
  },
]);

export const OBJECTION_GROUNDS = Object.freeze([
  {
    id: 'map_scale_ambiguity',
    label: 'Coarse map scale / boundary line-width spans multiple plots (no cadastral overlay)',
  },
  {
    id: 'outdated_survey_date',
    label: 'Outdated survey date / post-survey river shift or embankment works not shown',
  },
  {
    id: 'parcel_plotting_mismatch',
    label: 'Survey / khasra plotting, village boundary, or sub-division mismatch',
  },
  {
    id: 'missing_datum_hfl_study',
    label: 'Missing elevation datum (MSL/GTS), CRS/projection, or HFL technical annexure',
  },
  {
    id: 'existing_sanctioned_use',
    label: 'Existing sanctioned building plan / prior lawful land-use or conversion order omitted',
  },
  {
    id: 'consultation_procedure_gap',
    label: 'Unreadable map sheet, missing consultation minutes, or unclear submission channel',
  },
]);

/**
 * Floodplain notification, zoning portal, and consultation record entries.
 */
export const FLOODPLAIN_RECORDS = Object.freeze([
  // -------------------------------------------------------------------------
  // Official Verified Portal & Consultation References (isIllustrativeDemo: false)
  // -------------------------------------------------------------------------
  {
    id: 'official-jalshakti-cwc-floodplain',
    title: 'Ministry of Jal Shakti (DoWR, RD & GR) & Central Water Commission (CWC) — Flood Plain Zoning Framework',
    jurisdiction: 'National (All States & UTs)',
    basinOrZone: 'National River Basins & Ganga Authorities Order Framework',
    issuingAuthority: 'Ministry of Jal Shakti (DoWR, RD & GR) & Central Water Commission (CWC)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: null,
    gazetteReference: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'National guidelines and Model Bill are advisory until enacted or notified for a specific river stretch by the State Government or competent River Authority. Check state water resources notices for operative orders.',
    sourceUrl: 'https://jalshakti-dowr.gov.in/',
    consultationRecordUrl: 'https://cwc.gov.in/',
    secondaryLinks: [
      { label: 'Central Water Commission (CWC)', url: 'https://cwc.gov.in/' },
      { label: 'India Code (Central & State Acts)', url: 'https://indiacode.gov.in/' },
      { label: 'NDMA Flood Guidelines', url: 'https://ndma.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Varies by State / Basin Notification (Verify local sheet)',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: 'Check state-specific technical notification (e.g., 25-yr / 100-yr HFL)',
      datumOrCrs: null,
      fileStatus: 'verify_on_portal',
      uncertaintyNote:
        'Basin-level portals describe policy frameworks; parcel-level demarcation requires checking the state Irrigation/WRD and district Revenue cadastral overlay.',
    },
    consultationRecords: [
      {
        id: 'cwc-policy-check',
        eventType: 'Official Portal Reference',
        eventDate: null,
        revisedDate: null,
        summary:
          'Verify state adoption of Flood Plain Zoning legislation, River Ganga Authorities Order 2016 notifications, and basin floodplain demarcation circulars via DoWR/CWC.',
        sourceUrl: 'https://jalshakti-dowr.gov.in/',
      },
    ],
    submissionChannel:
      'Consult the State Water Resources / Irrigation Department or District Ganga / Collectorate Committee named in the local notification.',
  },
  {
    id: 'official-dda-mpd2041-zone-o',
    title: 'Delhi Development Authority (DDA) — Draft Master Plan 2041 & River Yamuna (Zone "O") Consultation Archive',
    jurisdiction: 'Delhi (NCT)',
    basinOrZone: 'River Yamuna Planning Zone / Master Plan Consultation',
    issuingAuthority: 'Delhi Development Authority (DDA)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: 'DDA Board of Enquiry & Hearing Public Notice (MPD-2041 Archive)',
    gazetteReference: null,
    publicationDate: '2021-10-12',
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'Historical public-notice archive for Draft MPD-2041 and Board of Enquiry hearing procedures. Confirm the latest notified Master Plan, Zone "O" orders, and current DDA notices before relying on draft clauses.',
    sourceUrl: 'https://www.dda.gov.in/public-notice-draft-master-plan-delhi-mpd-2041',
    consultationRecordUrl:
      'https://dda.gov.in/sites/default/files/planning%20files/DDA_8_12_English_12-10-2113102021.pdf',
    secondaryLinks: [
      { label: 'DDA Official Portal', url: 'https://dda.gov.in/' },
      { label: 'MoHUA Urban Planning Portal', url: 'https://mohua.gov.in/' },
      { label: 'National Green Tribunal (NGT)', url: 'https://greentribunal.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Master Plan / Zonal Plan Reference (Verify active notified sheet)',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: 'Verify against Yamuna floodplain demarcation orders and DDA Zone "O" annexures',
      datumOrCrs: null,
      fileStatus: 'available',
      uncertaintyNote:
        'Draft Master Plan zoning maps and Board hearing notices require checking whether subsequent final notifications, corrigenda, or NGT/court directions modified Zone "O" boundaries.',
    },
    consultationRecords: [
      {
        id: 'dda-2021-notice',
        eventType: 'Board of Enquiry & Hearing Notice (Historical)',
        eventDate: '2021-10-12',
        revisedDate: null,
        summary:
          'Published notice explaining the Board of Enquiry & Hearing process for public objections and suggestions on Draft MPD-2041.',
        sourceUrl:
          'https://dda.gov.in/sites/default/files/planning%20files/DDA_8_12_English_12-10-2113102021.pdf',
      },
    ],
    submissionChannel:
      'Check DDA’s active public-notice portal for current objection/hearing procedures and Board of Enquiry schedules.',
  },
  {
    id: 'official-mohua-tcpo-urdpfi',
    title: 'MoHUA & TCPO — Urban Master Plan Zoning, Riverfront Buffers & Objection Procedures',
    jurisdiction: 'National / State Urban Planning Authorities',
    basinOrZone: 'Municipal Master Plans & Riverfront / Drainage Buffers',
    issuingAuthority: 'Ministry of Housing & Urban Affairs (MoHUA) & Town and Country Planning Organisation (TCPO)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: null,
    gazetteReference: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'URDPFI and TCPO guidance explain urban Master Plan preparation, public objection windows, and eco-sensitive/floodplain zoning categories; statutory force comes from State Town & Country Planning notifications.',
    sourceUrl: 'https://tcpo.gov.in/',
    consultationRecordUrl: 'https://mohua.gov.in/',
    secondaryLinks: [
      { label: 'MoHUA Official Portal', url: 'https://mohua.gov.in/' },
      { label: 'Local Government Directory (LGD)', url: 'https://lgdirectory.gov.in/' },
      { label: 'CPGRAMS Public Grievance Portal', url: 'https://pgportal.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Varies (City Master Plan 1:10,000–1:25,000 vs Zonal/Ward sheets)',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: null,
      datumOrCrs: null,
      fileStatus: 'verify_on_portal',
      uncertaintyNote:
        'City-level Master Plan land-use maps are frequently published at 1:10,000–1:25,000; always verify parcel identity against municipal ward sheets and Revenue maps.',
    },
    consultationRecords: [
      {
        id: 'tcpo-guideline-check',
        eventType: 'Planning Authority Reference',
        eventDate: null,
        revisedDate: null,
        summary:
          'Locate your Urban Development Authority or State Town Planning Department notification to confirm statutory objection windows (commonly 30–60 days under state Acts).',
        sourceUrl: 'https://tcpo.gov.in/',
      },
    ],
    submissionChannel:
      'Submit representations to the Town Planning Officer / Development Authority named in the Draft Development Plan notice.',
  },
  {
    id: 'official-parivesh-moef-ngt',
    title: 'MoEF&CC PARIVESH & NGT — Riverine Development Public Hearing & Floodplain Orders',
    jurisdiction: 'National / State EIA & NGT Jurisdictions',
    basinOrZone: 'EIA Public Consultation & Tribunal Floodplain Demarcation Records',
    issuingAuthority: 'MoEF&CC / PARIVESH & National Green Tribunal (NGT)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: null,
    gazetteReference: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'Use PARIVESH for environmental clearance public hearing notices/minutes and NGT portal for published tribunal orders relating to floodplain demarcation or riverfront projects.',
    sourceUrl: 'https://parivesh.nic.in/',
    consultationRecordUrl: 'https://greentribunal.gov.in/',
    secondaryLinks: [
      { label: 'MoEF&CC Portal', url: 'https://moef.gov.in/' },
      { label: 'National Green Tribunal', url: 'https://greentribunal.gov.in/' },
      { label: 'NALSA Free Legal Aid (Helpline 15100)', url: 'https://nalsa.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Project-specific EIA / Demarcation Annexure (Verify on PARIVESH)',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: 'Check project EIA hydrology chapter and State PCB hearing annexure',
      datumOrCrs: null,
      fileStatus: 'verify_on_portal',
      uncertaintyNote:
        'Project proponent maps in draft EIAs are proposal documents; check whether the State Water Resources/Irrigation Department certified the floodline.',
    },
    consultationRecords: [
      {
        id: 'parivesh-eia-hearing',
        eventType: 'Public Hearing & Order Search Portal',
        eventDate: null,
        revisedDate: null,
        summary:
          'Search PARIVESH for EIA public hearing notices, executive summaries, and minutes, and check NGT order archives by river/case title.',
        sourceUrl: 'https://parivesh.nic.in/',
      },
    ],
    submissionChannel:
      'Submit written EIA hearing comments to the State Pollution Control Board / District Magistrate panel or follow tribunal filing procedures.',
  },
  {
    id: 'official-maharashtra-wrd-bhulekh',
    title: 'Maharashtra Water Resources Department & Mahabhulekh — Floodline & Cadastral Records',
    jurisdiction: 'Maharashtra',
    basinOrZone: 'State River Basins (Blue Line / Red Line & Village Cadastral Maps)',
    issuingAuthority: 'Water Resources Department, Maharashtra & Revenue Department',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: null,
    gazetteReference: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'Verify official Blue Line / Red Line demarcation publications with the concerned Irrigation Division and Urban Local Body, and cross-check Gat/Survey boundaries on Mahabhulekh / Mahabhunakasha.',
    sourceUrl: 'https://wrd.maharashtra.gov.in/',
    consultationRecordUrl: 'https://mahabhunakasha.mahabhumi.gov.in/27/',
    secondaryLinks: [
      { label: 'Mahabhulekh 7/12 Portal', url: 'https://bhulekh.mahabhumi.gov.in/' },
      { label: 'Mahabhunakasha Cadastral Maps', url: 'https://mahabhunakasha.mahabhumi.gov.in/27/' },
      { label: 'National Services Portal', url: 'https://services.india.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Check WRD floodline sheet vs 1:4,000 / village Bhunaksha scale',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: 'Verify whether Blue/Red lines reference 25-year vs 100-year discharge studies',
      datumOrCrs: null,
      fileStatus: 'verify_on_portal',
      uncertaintyNote:
        'Floodline maps and village cadastral sheets may use different scales and survey years; confirm joint demarcation with WRD & TILR/Revenue office.',
    },
    consultationRecords: [
      {
        id: 'mh-wrd-check',
        eventType: 'State Portal & Cadastral Reference',
        eventDate: null,
        revisedDate: null,
        summary:
          'Check Maharashtra WRD circulars and local Municipal/Regional Plan notices for floodline consultations and Bhunakasha for survey/gat geometry.',
        sourceUrl: 'https://wrd.maharashtra.gov.in/',
      },
    ],
    submissionChannel:
      'Verify filing address with the concerned Executive Engineer (WRD) or Planning Authority.',
  },
  {
    id: 'official-up-irrigation-bhulekh',
    title: 'Uttar Pradesh Irrigation & Water Resources Dept. & UP Bhulekh — River Floodplain & Khasra Portals',
    jurisdiction: 'Uttar Pradesh',
    basinOrZone: 'Ganga / Yamuna / State River Reaches & Cadastral Records',
    issuingAuthority: 'Irrigation & Water Resources Department, UP & Board of Revenue, UP',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: null,
    gazetteReference: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'Verify district floodplain demarcation notifications, marginal embankment alignments, and Development Authority zoning notices directly from official UP portals.',
    sourceUrl: 'https://irrigation.up.gov.in/',
    consultationRecordUrl: 'https://upbhunaksha.gov.in/',
    secondaryLinks: [
      { label: 'UP Bhulekh RoR Portal', url: 'https://upbhulekh.gov.in/' },
      { label: 'UP Bhunaksha Village Maps', url: 'https://upbhunaksha.gov.in/' },
      { label: 'Ministry of Jal Shakti (DoWR)', url: 'https://jalshakti-dowr.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Verify Irrigation floodplain strip map vs village Sajra/Bhunaksha sheet',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: null,
      datumOrCrs: null,
      fileStatus: 'verify_on_portal',
      uncertaintyNote:
        'Alluvial rivers in Uttar Pradesh exhibit frequent channel migration; verify survey date against recent monsoon satellite/revenue records.',
    },
    consultationRecords: [
      {
        id: 'up-irr-check',
        eventType: 'State Department & Revenue Portal',
        eventDate: null,
        revisedDate: null,
        summary:
          'Check UP Irrigation circulars and UP Bhunaksha for village khasra plots before drafting site-specific factual observations.',
        sourceUrl: 'https://irrigation.up.gov.in/',
      },
    ],
    submissionChannel:
      'Confirm competent office (District Ganga Committee, Irrigation Division, or Development Authority) from the published local notice.',
  },
  {
    id: 'official-karnataka-punjab-wrd',
    title: 'Karnataka & Punjab Water Resources Departments — Basin Circulars & Public Notices',
    jurisdiction: 'Karnataka / Punjab (State WRD Examples)',
    basinOrZone: 'State River & Canal Flood-Zone Disclosures',
    issuingAuthority: 'Water Resources Department (Karnataka) & Dept. of Water Resources (Punjab)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    stage: 'portal_directory',
    noticeNumber: null,
    gazetteReference: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    submissionDeadline: null,
    legalStatusNote:
      'Official state Water Resources portals for public notices and basin engineering divisions. Other states/UTs can locate their department via IGOD.',
    sourceUrl: 'https://waterresources.karnataka.gov.in/',
    consultationRecordUrl: 'https://irrigation.punjab.gov.in/',
    secondaryLinks: [
      { label: 'Punjab Dept. of Water Resources', url: 'https://irrigation.punjab.gov.in/' },
      { label: 'IGOD Government Directory', url: 'https://igod.gov.in/' },
      { label: 'NDMA SACHET Alerts', url: 'https://sachet.ndma.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Verify local division notice map scale and survey year',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: null,
      datumOrCrs: null,
      fileStatus: 'verify_on_portal',
      uncertaintyNote:
        'State portals publish high-level tenders and circulars; detailed floodplain sheets may be inspected at division offices or local development authorities.',
    },
    consultationRecords: [
      {
        id: 'ka-pb-wrd-check',
        eventType: 'State Portal Reference',
        eventDate: null,
        revisedDate: null,
        summary:
          'Locate relevant state water-resources notices or use IGOD to identify the competent State Irrigation / Planning authority.',
        sourceUrl: 'https://igod.gov.in/',
      },
    ],
    submissionChannel:
      'Follow the submission channel stated in the applicable State gazette or district notice.',
  },

  // -------------------------------------------------------------------------
  // Illustrative Workflow Demos (isIllustrativeDemo: true)
  // -------------------------------------------------------------------------
  {
    id: 'demo-draft-floodplain-zoning-2026',
    title: '[Illustrative Demo] Draft River Corridor Floodplain Zoning Proposal — North Reach Sheet 4',
    jurisdiction: 'Illustrative State Basin Authority (Demo)',
    basinOrZone: 'Proposed Floodplain Zone B (Draft — Not In Force)',
    issuingAuthority: 'Illustrative River Basin & Town Planning Committee (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    stage: 'draft_proposal',
    noticeNumber: 'DEMO-FPZ-2026-041 (Illustrative)',
    gazetteReference: 'Draft Notice No. DEMO/2026/FPZ-41 (For Public Objections Only)',
    publicationDate: '2026-12-01',
    lastVerifiedDate: '2026-12-20',
    submissionDeadline: '2027-01-30',
    legalStatusNote:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Draft proposal inviting public representations. It does NOT impose a confirmed legal restriction on any parcel; existing approved land-use rules continue until a statutory final notification is duly published.',
    sourceUrl: 'https://jalshakti-dowr.gov.in/',
    consultationRecordUrl: 'https://tcpo.gov.in/',
    secondaryLinks: [
      { label: 'Model Flood Plain Zoning Reference (DoWR)', url: 'https://jalshakti-dowr.gov.in/' },
      { label: 'URDPFI Planning Reference (TCPO)', url: 'https://tcpo.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: '1 : 10,000 Draft Zonal Sheet (No Cadastral Survey Boundaries)',
      scaleDenominator: 10000,
      surveyYear: 2017,
      hflReturnPeriod: '25-year & 100-year modelled HFL (2017 DEM)',
      datumOrCrs: 'WGS-84 / UTM Zone 44N (GTS MSL datum)',
      fileStatus: 'available',
      postSurveyWorksOrChannelShift:
        'A 2.4 km marginal flood-protection embankment was completed in 2021; this 2017 base map does not show the embankment or revised drainage outfall.',
      uncertaintyNote:
        'At 1:10,000, a 0.5 mm printed line covers 5 m on the ground, and the 2017 survey precedes 2021 embankment works. Parcel boundaries cannot be determined from this sheet alone.',
    },
    consultationRecords: [
      {
        id: 'demo-41-pub',
        eventType: 'Draft Notification Published',
        eventDate: '2026-12-01',
        revisedDate: null,
        summary:
          'Draft floodplain proposal and 1:10,000 zonal map opened for 60-day public inspection and written objections.',
        sourceUrl: 'https://jalshakti-dowr.gov.in/',
      },
      {
        id: 'demo-41-hearing',
        eventType: 'Scheduled Public Consultation Hearing',
        eventDate: '2027-01-22',
        revisedDate: null,
        summary:
          'Scheduled District Collectorate Hearing Hall session (11:00 AM, wheelchair-accessible ground-floor room; 3-minute oral slot per registered objector).',
        sourceUrl: 'https://tcpo.gov.in/',
      },
    ],
    submissionChannel:
      'Submit written objection quoting sheet ID and survey reference via notified authority portal or stamped counter receipt (demo workflow).',
  },
  {
    id: 'demo-corrigendum-cadastral-overlay',
    title: '[Illustrative Demo] Corrigendum Notice & Extended Consultation with 1:4,000 Cadastral Overlay',
    jurisdiction: 'Illustrative Urban Development Authority (Demo)',
    basinOrZone: 'Draft Riverfront Buffer Corrigendum (Proposed — Amended)',
    issuingAuthority: 'Illustrative Metropolitan Planning Authority (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    stage: 'corrigendum_amended',
    noticeNumber: 'DEMO-MPA-2026-118-CORR1 (Illustrative)',
    gazetteReference: 'Corrigendum I to Draft Plan Notice DEMO-MPA-2026-118',
    publicationDate: '2026-12-10',
    lastVerifiedDate: '2026-12-22',
    submissionDeadline: '2027-02-15',
    legalStatusNote:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Demonstrates an amended draft corrigendum extending the consultation deadline and adding a 1:4,000 village map overlay. Still a proposed draft — NOT a final legal restriction.',
    sourceUrl: 'https://mohua.gov.in/',
    consultationRecordUrl: 'https://dda.gov.in/',
    secondaryLinks: [
      { label: 'MoHUA Planning Portal', url: 'https://mohua.gov.in/' },
      { label: 'CWC Technical Guidance', url: 'https://cwc.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: '1 : 4,000 Cadastral Overlay Sheet',
      scaleDenominator: 4000,
      surveyYear: 2023,
      hflReturnPeriod: '100-year modelled HFL (2023 LiDAR survey)',
      datumOrCrs: 'Missing / Unstated on Sheet Legend (Verify Datum)',
      fileStatus: 'available',
      postSurveyWorksOrChannelShift:
        'Legend omits EPSG/CRS code and shows two overlapping sub-division labels (142/1 vs 142/2) along the western boundary.',
      uncertaintyNote:
        'Even at 1:4,000 scale, an unstated CRS/projection creates georeferencing shift risk against scanned revenue sheets; confirm field pillars before relying on the overlay.',
    },
    consultationRecords: [
      {
        id: 'demo-118-ext',
        eventType: 'Objection Deadline Extended (Corrigendum I)',
        eventDate: '2027-01-05',
        revisedDate: '2027-02-15',
        summary:
          'Original 2027-01-05 deadline extended to 2027-02-15 after residents reported missing village sheet numbers in the initial publication.',
        sourceUrl: 'https://mohua.gov.in/',
      },
      {
        id: 'demo-118-venue',
        eventType: 'Hearing Rescheduled & Venue Updated',
        eventDate: '2027-01-12',
        revisedDate: '2027-02-04',
        summary:
          'Hearing moved from Town Hall Annex to Municipal Auditorium (accessible entrance + bilingual summary handout available).',
        sourceUrl: 'https://dda.gov.in/',
      },
    ],
    submissionChannel:
      'Registered post, official email, or counter filing with stamped acknowledgement quoting Corrigendum I (demo workflow).',
  },
  {
    id: 'demo-final-notified-master-plan',
    title: '[Illustrative Demo] Notified Master Plan River-Buffer Zone & Consultation Minutes Archive',
    jurisdiction: 'Illustrative State Urban Planning Dept. (Demo)',
    basinOrZone: 'Notified River Conservation Zone (Verify Parcel Demarcation)',
    issuingAuthority: 'Illustrative State Town & Country Planning Board (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    stage: 'final_notified',
    noticeNumber: 'DEMO-STCP-2025-809-FINAL (Illustrative)',
    gazetteReference: 'Illustrative State Gazette Notification S.O. 809 (2025)',
    publicationDate: '2025-08-18',
    lastVerifiedDate: '2026-04-10',
    submissionDeadline: null,
    legalStatusNote:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Shows a notified plan record alongside published consultation minutes. Even for notified plans, verify whether later corrigenda exist and obtain official site-level demarcation before assuming a specific parcel is restricted or exempt.',
    sourceUrl: 'https://tcpo.gov.in/',
    consultationRecordUrl: 'https://indiacode.gov.in/',
    secondaryLinks: [
      { label: 'TCPO Planning Guidance', url: 'https://tcpo.gov.in/' },
      { label: 'India Code Statutory Search', url: 'https://indiacode.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: '1 : 25,000 Regional Plan Map (Stale Verification Date)',
      scaleDenominator: 25000,
      surveyYear: 2014,
      hflReturnPeriod: '50-year HFL (2014 survey)',
      datumOrCrs: 'Local Survey Sheet Grid (Not WGS-84)',
      fileStatus: 'available',
      postSurveyWorksOrChannelShift:
        'Source verification date (2026-04-10) is >180 days old; 2014 survey predates 2020 channel braiding and 2022 bridge works.',
      uncertaintyNote:
        '1:25,000 scale (0.5 mm = 12.5 m) plus 12-year survey age means boundary uncertainty is high; check for post-2025 demarcation orders or court rulings.',
    },
    consultationRecords: [
      {
        id: 'demo-809-minutes',
        eventType: 'Published Consultation Minutes & Board Summary',
        eventDate: '2025-05-14',
        revisedDate: null,
        summary:
          'Board of Enquiry summary documented 112 public objections requesting 1:4,000 village demarcation before individual building permissions are decided.',
        sourceUrl: 'https://tcpo.gov.in/',
      },
      {
        id: 'demo-809-final',
        eventType: 'Final Gazette Publication (Re-Check for Amendments)',
        eventDate: '2025-08-18',
        revisedDate: null,
        summary:
          'Published final plan referencing a separate post-notification ground-pillar demarcation process.',
        sourceUrl: 'https://indiacode.gov.in/',
      },
    ],
    submissionChannel:
      'Consultation closed for the 2025 draft; post-notification demarcation queries or RTI requests go to the Town Planning Office (demo workflow).',
  },
  {
    id: 'demo-withdrawn-missing-map',
    title: '[Illustrative Demo] Withdrawn Draft Flood-Zone Alignment (Missing Map Sheet Annexure)',
    jurisdiction: 'Illustrative District Water & Planning Cell (Demo)',
    basinOrZone: 'Withdrawn Draft Alignment (Superseded)',
    issuingAuthority: 'Illustrative District Floodplain Committee (Demo)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    stage: 'withdrawn_superseded',
    noticeNumber: 'DEMO-DFC-2024-12 (Withdrawn)',
    gazetteReference: 'Withdrawn by Public Notice DEMO-DFC-2026-03',
    publicationDate: '2024-06-15',
    lastVerifiedDate: '2026-12-15',
    submissionDeadline: null,
    legalStatusNote:
      'ILLUSTRATIVE WORKFLOW DEMO ONLY: Demonstrates a withdrawn draft notice with a missing map sheet annexure. Never rely on a withdrawn draft or unreadable scan to assert either legal restriction or exemption.',
    sourceUrl: 'https://cwc.gov.in/',
    consultationRecordUrl: 'https://pgportal.gov.in/',
    secondaryLinks: [
      { label: 'CWC Flood Management Reference', url: 'https://cwc.gov.in/' },
      { label: 'CPGRAMS Official Portal', url: 'https://pgportal.gov.in/' },
    ],
    mapMetadata: {
      scaleLabel: 'Unstated / Missing Map Sheet Annexure',
      scaleDenominator: null,
      surveyYear: null,
      hflReturnPeriod: null,
      datumOrCrs: null,
      fileStatus: 'missing',
      postSurveyWorksOrChannelShift:
        'Original Annexure-B map PDF failed to upload; committee withdrew the draft pending fresh LiDAR and cadastral reconciliation.',
      uncertaintyNote:
        'Map sheet is missing and notice is withdrawn. Request the superseding public notice before preparing any representation.',
    },
    consultationRecords: [
      {
        id: 'demo-12-withdrawn',
        eventType: 'Notice Withdrawn / Superseded',
        eventDate: '2024-06-15',
        revisedDate: '2026-02-10',
        summary:
          'Committee withdrew the 2024 alignment draft after objectors flagged missing scale bars and unreadable annexure pages.',
        sourceUrl: 'https://cwc.gov.in/',
      },
    ],
    submissionChannel:
      'Do not file against withdrawn notice; check portal or RTI for any newly published replacement draft (demo workflow).',
  },
]);
