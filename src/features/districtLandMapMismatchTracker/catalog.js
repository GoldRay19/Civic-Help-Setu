/**
 * @file catalog.js
 * @description Multi-state land record discrepancy explanations, certified-copy
 * guidance, survey request stages, objection evidence checklist, revenue-office
 * escalation ladder, dated official government sources (including explicit stale,
 * conflicting, unavailable, and incomplete edge cases), and synthetic non-PII sample
 * cases (#6453).
 */

import { DEFAULT_REFERENCE_DATE } from './schema.js';

export const TRACKER_META = Object.freeze({
  issueNumber: 6453,
  title: 'District Land Record Map Boundary Mismatch & Survey Request Case Tracker',
  ruleVersion: 'LAND-BOUNDARY-2026.12',
  lastVerifiedDate: DEFAULT_REFERENCE_DATE,
  disclaimer:
    'Independent resident guide — not affiliated with any State Revenue Department, Survey & Settlement Directorate, or District Collectorate. Does NOT verify title, assert ownership, adjudicate boundaries, or submit official applications.',
});

export const RECORD_LAYER_EXPLAINERS = Object.freeze([
  {
    id: 'textual_ror',
    title: '1. Textual Land Record (RoR / Khata / 7-12 / RTC)',
    plainSummary:
      'Written register maintained by the Revenue Department showing parcel identifier, recorded extent (area), land classification, and mutation entries.',
    examples: '7/12 & 8A (MH), RTC/Pahani (KA), Khatauni (UP), Patta/Chitta (TN), Jamabandi (RJ/HR/BR), Khatian (WB/OD)',
    whatItShows:
      'Recorded parcel numbers, revenue area in official units, recorded assessment/tenure category, and mutation remarks (Ferfar / Intkal).',
    whatItDoesNotProve:
      'Does not by itself establish exact physical boundary coordinates on the ground or resolve a title/boundary dispute.',
    certifiedCopyNote:
      'Free informational web printouts are often marked "unverified" or "not for legal use"; formal survey or correction filings typically require a digitally signed or record-room certified extract.',
  },
  {
    id: 'cadastral_map',
    title: '2. Cadastral / Digitised Map (BhuNaksha / Village Map / FMB / Tippan)',
    plainSummary:
      'Scaled graphical map or measurement sketch representing parcel geometry, sub-division lines, and adjoining parcel numbers.',
    examples: 'BhuNaksha vector overlay, Village Shajra / Mouza Map, Tippan / Gunakar Book (MH), FMB / Akarbandh (TN/KA)',
    whatItShows:
      'Mapped boundary geometry, sub-division (Hissa / Phodi / Batwara) shapes, survey scale, and relative position against roads, canals, or adjoining plots.',
    whatItDoesNotProve:
      'A web-map overlay (e.g., BhuNaksha over satellite imagery) can suffer projection or digitisation drift and does not override certified original survey measurements or decide ownership.',
    certifiedCopyNote:
      'Obtain the certified original Field Measurement Book (FMB) / Tippan / Akarbandh alongside the current digitised BhuNaksha extract to separate digitisation shift from historical survey measurements.',
  },
  {
    id: 'on_ground_boundary',
    title: '3. On-Ground Physical Boundary (Bunds / Stones / Traverse Marks)',
    plainSummary:
      'Physical features on site—agricultural bunds (medh/bandh), survey boundary stones, compound walls, or road/canal edges.',
    examples: 'Survey pillars/stones, field bunds, fenced lines, road/nala margins noted during spot panchnama',
    whatItShows:
      'Current physical occupation or visible boundary markers at a specific date.',
    whatItDoesNotProve:
      'Physical possession or old bund alignment does not determine lawful title or replace a formal measurement (Mojni / Hadbandi / Demarcation) conducted after notice to adjoining holders.',
    certifiedCopyNote:
      'Document observed site features neutrally with dates and landmarks; avoid altering boundary stones or asserting encroachment without official survey measurement.',
  },
]);

export const DISCREPANCY_CATALOG = Object.freeze({
  area_mismatch_ror_vs_map: {
    id: 'area_mismatch_ror_vs_map',
    title: 'Textual RoR Area Differs from Cadastral Map Area',
    plainSummary:
      'The area printed on the textual Record of Rights (7/12, RTC, Khatauni, Patta) does not match the polygon area shown on BhuNaksha or the village map.',
    likelyCauses: [
      'Clerical unit-conversion or data-entry error when legacy acres/gunthas/bighas were digitised into hectares/sq.m.',
      'Previous sub-division (Hissa/Phodi/Batwara) or road/canal acquisition mutated in the textual register without updating the map polygon.',
      'Legacy "pot-kharab" (uncultivable portion) or shared path included in one record and excluded in the other.',
    ],
    recommendedTrack: 'survey_settlement',
    requiredCopyIds: ['copy_ror', 'copy_village_map', 'copy_fmb_tippan', 'copy_mutation_history'],
    evidenceFocus:
      'Compare certified RoR area against the original FMB/Tippan calculation sheet (Gunakar book) before applying for map/area correction.',
    nonOwnershipCaveat:
      'An area variance highlights a record inconsistency for official verification; it does not automatically enlarge or reduce lawful entitlement.',
  },
  digitisation_overlay_shift: {
    id: 'digitisation_overlay_shift',
    title: 'BhuNaksha / Digitised Map Polygon Shifted vs Ground or Village Sheet',
    plainSummary:
      'The parcel outline on the online portal appears shifted, rotated, or misaligned against satellite imagery or physical features.',
    likelyCauses: [
      'Scanning or rubber-sheeting (geo-referencing) distortion when paper village maps (Shajra/Mouza) were digitised.',
      'Edge-matching gap across adjacent village sheets or map grid tiles.',
      'Outdated map layer still published while resurvey/re-verification is pending.',
    ],
    recommendedTrack: 'survey_settlement',
    requiredCopyIds: ['copy_ror', 'copy_village_map', 'copy_fmb_tippan'],
    evidenceFocus:
      'Pair a dated BhuNaksha printout (showing full portal URL and timestamp) with a certified paper/scanned village sheet and Tippan/FMB dimensions.',
    nonOwnershipCaveat:
      'Portal satellite misalignment is often a GIS projection issue and does not prove encroachment by a neighbour or shift legal title.',
  },
  missing_subdivision_line: {
    id: 'missing_subdivision_line',
    title: 'Sub-Division (Hissa / Phodi / Batwara) Reflected in Text but Missing on Map',
    plainSummary:
      'The textual extract lists a distinct sub-division number (such as 42/1A or 108/2), but the cadastral map still displays one undivided parent survey polygon.',
    likelyCauses: [
      'Mutation/partition entry was recorded in textual RoR without completing post-mutation map sub-division (Hissa Mojni / Phodi / Tarmin).',
      'Survey sketch prepared during sub-division was not uploaded to the state BhuNaksha database.',
    ],
    recommendedTrack: 'survey_settlement',
    requiredCopyIds: ['copy_ror', 'copy_mutation_history', 'copy_fmb_tippan', 'copy_registered_deed'],
    evidenceFocus:
      'Attach the mutation order/register extract showing the sub-division along with the parent survey sketch and request formal Hissa/Phodi demarcation.',
    nonOwnershipCaveat:
      'Tracking a missing sub-division line does not determine individual co-sharer shares or validate partition validity.',
  },
  old_new_survey_correlation: {
    id: 'old_new_survey_correlation',
    title: 'Old vs New / Re-Survey / Consolidation Number Mismatch',
    plainSummary:
      'Parcel numbers or boundaries differ between old survey records, consolidation (Chakbandi / Gat), and recent digital resurvey drafts.',
    likelyCauses: [
      'Incomplete cross-mapping in the Old-to-New Survey Correlation Table (RS/LR or Consolidation conversion register).',
      'Clerical transposition during settlement or draft resurvey publication.',
    ],
    recommendedTrack: 'revenue_tehsil',
    requiredCopyIds: ['copy_ror', 'copy_correlation_table', 'copy_village_map', 'copy_mutation_history'],
    evidenceFocus:
      'Obtain a certified Old-to-New / Consolidation Correlation extract from the Record Room or Settlement Camp before seeking correction.',
    nonOwnershipCaveat:
      'Correlation discrepancies require confirmation from the Settlement/Revenue Record Room; this tool cannot map legacy numbers automatically.',
  },
  on_ground_boundary_overlap: {
    id: 'on_ground_boundary_overlap',
    title: 'On-Ground Boundary / Bund Differs from Original Survey Measurements',
    plainSummary:
      'The physical bund, fence, or stone line observed on the ground does not match the chain/ETS measurements in the FMB or Tippan.',
    likelyCauses: [
      'Historical gradual shift of earthen bunds or missing boundary survey stones over decades.',
      'Prior measurement conducted without full traverse reference points or adjoining holder presence.',
      'Mismatch between rough local measurement and official metric survey dimensions.',
    ],
    recommendedTrack: 'survey_settlement',
    requiredCopyIds: ['copy_ror', 'copy_fmb_tippan', 'copy_village_map'],
    evidenceFocus:
      'Request an official field demarcation (Mojni / Hadbandi / Demarcation) with prior notice to all adjoining parcel holders and obtain the signed Panchnama/Mahazar.',
    nonOwnershipCaveat:
      'Do not alter physical markers or accuse neighbours of encroachment based on informal measurements; rely only on competent authority demarcation.',
  },
  public_feature_alignment: {
    id: 'public_feature_alignment',
    title: 'Road, Canal, Nala, or Village-Boundary Layer Cuts Across Parcel',
    plainSummary:
      'A public road, canal, drainage channel, forest boundary, or adjacent village border appears differently on the map versus on ground.',
    likelyCauses: [
      'Unupdated land-acquisition / widening layer or missing canal/road alignment correction in revenue maps.',
      'Multi-department boundary divergence between Revenue, Public Works, Irrigation, or Forest records.',
    ],
    recommendedTrack: 'district_collectorate',
    requiredCopyIds: ['copy_ror', 'copy_village_map', 'copy_fmb_tippan', 'copy_mutation_history'],
    evidenceFocus:
      'Collect the revenue map alongside any relevant public-work/forest notification reference and request joint demarcation via Tehsil/Collectorate.',
    nonOwnershipCaveat:
      'Inter-departmental boundaries (forest, wetland, canal, public road) are governed by notified statutory boundaries and cannot be resolved locally.',
  },
  clerical_spelling_or_parcel_error: {
    id: 'clerical_spelling_or_parcel_error',
    title: 'Clerical Typo in Plot Number, Extent Digit, or Village Map Label',
    plainSummary:
      'An obvious clerical mismatch—such as transposed digits in the plot number or unit label—between the online portal and certified archive.',
    likelyCauses: [
      'Manual keyboard transcription mistake during computerisation or portal migration.',
      'Unverified provisional draft published before archival validation.',
    ],
    recommendedTrack: 'revenue_tehsil',
    requiredCopyIds: ['copy_ror', 'copy_mutation_history', 'copy_village_map'],
    evidenceFocus:
      'Compare the current online printout against the prior certified paper RoR or mutation register and apply under the state clerical-correction service.',
    nonOwnershipCaveat:
      'Only clerical errors supported by existing certified records are corrected administratively; substantive title disputes follow separate statutory channels.',
  },
});

export const LOCALITY_TIER_META = Object.freeze({
  rural_revenue_village: {
    id: 'rural_revenue_village',
    label: 'Rural Revenue Village (Agricultural / Gaothan)',
    authorityHint: 'Tehsil / Taluk / Mandal Office & Taluka/District Survey Office',
    variationNote:
      'Uses Village Revenue Map (Shajra / Mouza / Tippan) and Tehsil RoR; adjoining agricultural holders typically receive prior demarcation notice.',
  },
  urban_city_survey: {
    id: 'urban_city_survey',
    label: 'Municipal / City Survey Area (CTS / Town Survey)',
    authorityHint: 'City Survey Office (CTS) / Town Surveyor & Municipal Planning Cell',
    variationNote:
      'Urban areas may maintain Property Cards / Town Survey Land Registers (TSLR) separately from rural RoR; confirm whether Revenue or Municipal CTS holds jurisdiction.',
  },
  resurvey_settlement_block: {
    id: 'resurvey_settlement_block',
    label: 'Active Digital Resurvey / SVAMITVA / Consolidation Block',
    authorityHint: 'Resurvey Camp / Settlement Officer / Consolidation Officer',
    variationNote:
      'During notified resurvey or SVAMITVA mapping, draft maps have fixed statutory objection windows; verify camp dates before normal tehsil routes.',
  },
  forest_riverine_fringe: {
    id: 'forest_riverine_fringe',
    label: 'Forest, Wetland, Canal, or Riverine Boundary Fringe',
    authorityHint: 'Joint Revenue + Survey + Forest / Irrigation Department Committee',
    variationNote:
      'Single-department demarcation may not be accepted where parcel adjoins notified forest, FTL/waterbody, or riverine land; request joint demarcation.',
  },
});

export const DEPARTMENT_TRACK_META = Object.freeze({
  revenue_tehsil: {
    id: 'revenue_tehsil',
    label: 'Revenue / Tehsil / Taluk / Circle Office',
    scope: 'Certified textual RoR copies, clerical entry correction, mutation history, and RoR-level review.',
  },
  survey_settlement: {
    id: 'survey_settlement',
    label: 'Survey & Land Records Directorate (TILR / ADLR / Settlement)',
    scope: 'Cadastral map correction, FMB/Tippan certified copies, Hissa/Phodi sub-division, and field demarcation.',
  },
  urban_cts: {
    id: 'urban_cts',
    label: 'City Survey (CTS) / Town Survey & Municipal Land Cell',
    scope: 'Urban property cards, town survey sketches, and municipal layout vs cadastral alignment checks.',
  },
  district_collectorate: {
    id: 'district_collectorate',
    label: 'District Collector / SDO / RDO Appellate & Joint Escalation',
    scope: 'Administrative appeals against survey orders, stalled demarcation follow-up, and inter-department joint surveys.',
  },
});

export const SERVICE_VARIATION_META = Object.freeze({
  online_portal: {
    id: 'online_portal',
    label: 'Official State Portal (e-Services / BhuNaksha / e-Mojni)',
    guidance: 'Check whether the portal issues digitally signed copies or only unverified preview extracts.',
  },
  csc_lokseva: {
    id: 'csc_lokseva',
    label: 'CSC / Lok Seva Kendra / e-Mitra / MeeSeva Counter',
    guidance: 'Facilitates biometric or counter submission and issues a dated official acknowledgement receipt.',
  },
  in_person_record_room: {
    id: 'in_person_record_room',
    label: 'District / Tehsil Record Room (Physical Archive)',
    guidance: 'Essential when pre-digitisation Tippan, FMB, settlement correlation, or torn map sheets are missing online.',
  },
  hybrid_survey_camp: {
    id: 'hybrid_survey_camp',
    label: 'Notified Field Resurvey Camp / Special Grievance Day',
    guidance: 'Used in resurvey-notified villages or collectorate Jansunwai/Jana Sunani hearing days.',
  },
});

export const CERTIFIED_COPY_GUIDE = Object.freeze([
  {
    id: 'copy_ror',
    title: 'Certified Textual RoR Extract (7/12, RTC, Khatauni, Jamabandi, Patta)',
    issuingOffice: 'Tehsil / Taluk / Circle Office or Signed State e-Services Portal',
    whyNeeded: 'Establishes the current official textual extent, survey/plot number, and active mutation remarks.',
    pitfallWarning: 'Unstamped web-view printouts often carry a disclaimer saying "For information only" and may be rejected in formal objection packets.',
  },
  {
    id: 'copy_village_map',
    title: 'Certified Village Cadastral Map / Shajra / Mouza Map + BhuNaksha Printout',
    issuingOffice: 'District / Taluka Survey Office, Record Room, or Signed State Map Portal',
    whyNeeded: 'Shows the overall sheet geometry, adjoining parcel numbers, roads/waterways, and scale.',
    pitfallWarning: 'Do not crop out the sheet number, scale bar, north arrow, or portal URL/timestamp when printing.',
  },
  {
    id: 'copy_fmb_tippan',
    title: 'Certified Original Measurement Sketch (Tippan / FMB / Akarbandh / Gunakar)',
    issuingOffice: 'Taluka / District Survey & Land Records Office (TILR / ADLR / Record Room)',
    whyNeeded: 'Contains original field chain/offset measurements used to compute area and boundary lengths independently of web-map overlays.',
    pitfallWarning: 'Many residents file objections using only a BhuNaksha screenshot without checking the original Tippan/FMB measurement record.',
  },
  {
    id: 'copy_mutation_history',
    title: 'Mutation / Sub-Division Register Extract (Ferfar / Intkal / Order Copy)',
    issuingOffice: 'Tehsil / Circle Mutation Record Room or Portal Mutation Archive',
    whyNeeded: 'Explains how and when sub-division or area updates occurred so clerical omissions are easily spotted.',
    pitfallWarning: 'Ensure the relevant mutation entry number and approval date are readable on the certified page.',
  },
  {
    id: 'copy_correlation_table',
    title: 'Old-to-New Survey / Consolidation Correlation Extract (where applicable)',
    issuingOffice: 'Settlement / Consolidation Record Room or Collectorate Archive',
    whyNeeded: 'Links pre-consolidation or legacy survey numbers to current Gat / Re-Survey / LR plot numbers.',
    pitfallWarning: 'Never guess old-to-new survey mappings from informal local lists without an archival extract.',
  },
  {
    id: 'copy_registered_deed',
    title: 'Certified Registered Deed Copy & Attached Boundary Sketch (if boundary schedule is cited)',
    issuingOffice: 'Sub-Registrar Office (SRO) / State IGR Certified Copy Portal',
    whyNeeded: 'Shows the four-direction boundary description stated at registration; useful as context alongside revenue measurements.',
    pitfallWarning: 'A registered deed boundary description alone does not modify a revenue cadastral map without official survey/mutation action.',
  },
]);

export const SURVEY_STAGE_CATALOG = Object.freeze([
  {
    id: 'intake_certified_copies',
    order: 1,
    title: 'Stage 1: Gather Certified Textual & Map Extracts',
    summary:
      'Obtain dated certified RoR, FMB/Tippan, and village map extracts before filing so you know whether the issue is clerical or requires field measurement.',
    citizenActions: [
      'Collect both the textual RoR extract and the original survey measurement sheet (FMB/Tippan/Akarbandh).',
      'Check if a resurvey or consolidation correlation table applies to the locality.',
    ],
    retentionNote: 'Retain copy-application fee receipts and verify the date/seal on every extract.',
  },
  {
    id: 'application_and_fee',
    order: 2,
    title: 'Stage 2: Submit Survey / Map-Correction Request & Fee Challan',
    summary:
      'Apply through the state portal, CSC/Lok Seva Kendra, or competent revenue/survey counter for demarcation (Mojni/Hadbandi/Phodi) or clerical map correction.',
    citizenActions: [
      'Confirm whether the application belongs with Revenue (clerical RoR) or Survey & Land Records (demarcation/map correction).',
      'Pay only the official prescribed government fee/challan and save the inward/application number.',
    ],
    retentionNote: 'Record only a masked reference tag in local notes; keep the original acknowledgement receipt safely.',
  },
  {
    id: 'notice_to_adjoining_holders',
    order: 3,
    title: 'Stage 3: Pre-Survey Notice to Applicant & Adjoining Holders',
    summary:
      'Before field measurement, the surveyor/revenue office normally issues dated notice to the applicant and adjoining boundary holders.',
    citizenActions: [
      'Verify the scheduled measurement date, time, and assembly point directly with the issuing office.',
      'Confirm whether adjoining holders were listed accurately in the notice schedule.',
    ],
    retentionNote: 'Keep a copy of the survey notice and note any adjournment or rescheduled date.',
  },
  {
    id: 'field_measurement_panchnama',
    order: 4,
    title: 'Stage 4: Field Measurement & Spot Panchnama / Mahazar',
    summary:
      'Surveyor conducts field measurement (chain/ETS/rover) from fixed traverse points and prepares a factual spot record (Panchnama/Mahazar).',
    citizenActions: [
      'Observe calmly and note reference points used, witnesses present, and any factual observation recorded on site.',
      'If signing a Panchnama with reservations, record factual disagreement concisely or ask how to obtain a copy before submitting formal objections.',
    ],
    retentionNote: 'Apply for a certified copy of the measurement sheet and spot Panchnama after the survey.',
  },
  {
    id: 'draft_map_objection_window',
    order: 5,
    title: 'Stage 5: Review Draft Map / Measurement Report & File Objection Evidence',
    summary:
      'Inspect the survey measurement map/report or draft resurvey map and submit written factual objections with certified evidence within the notified window.',
    citizenActions: [
      'Cross-check calculated area, sub-division lines, and adjoining survey references against certified FMB/Tippan.',
      'File written objections citing certified records and inward receipt numbers—avoid unverified claims.',
    ],
    retentionNote: 'Always obtain a dated inward receipt or portal acknowledgement for any written objection.',
  },
  {
    id: 'final_order_or_escalation',
    order: 6,
    title: 'Stage 6: Final Order, Map Updation — or Revenue-Office Escalation',
    summary:
      'Confirm whether the correction order updated both the map and textual RoR; if delayed, unreasoned, or disputed, escalate through the published revenue hierarchy.',
    citizenActions: [
      'Verify that the final order was implemented in both BhuNaksha/cadastral sheet and textual RoR.',
      'Check the certified order text for the exact appellate authority and statutory limitation period.',
    ],
    retentionNote: 'Obtain a certified copy of the final order before filing a first appeal or grievance.',
  },
]);

export const OBJECTION_EVIDENCE_ITEMS = Object.freeze([
  {
    id: 'ev_certified_ror',
    label: 'Certified RoR / 7-12 / RTC / Khatauni extract (not an unverified web screenshot)',
    purpose: 'Proves the official recorded textual extent and parcel identifier.',
  },
  {
    id: 'ev_fmb_tippan',
    label: 'Certified original FMB / Tippan / Akarbandh / Gunakar measurement sheet',
    purpose: 'Provides primary geometric measurements to check against digitised map polygons.',
  },
  {
    id: 'ev_dated_bhunaksha',
    label: 'Dated BhuNaksha / village map printout showing full official URL and capture date',
    purpose: 'Documents the specific online layer version displaying the discrepancy.',
  },
  {
    id: 'ev_correlation',
    label: 'Old-to-New / Consolidation correlation extract & relevant mutation order copy',
    purpose: 'Resolves numbering or sub-division gaps across historical record transitions.',
  },
  {
    id: 'ev_notice_panchnama',
    label: 'Survey fee receipt, prior notice copy, and field Panchnama / Mahazar copy',
    purpose: 'Establishes procedural record of notice service and field measurement.',
  },
  {
    id: 'ev_neutral_summary',
    label: 'Factual 3-column comparison note (Textual vs Map vs On-Ground) without title assertions',
    purpose: 'Helps the reviewing officer isolate the exact clerical or survey discrepancy rapidly.',
  },
]);

export const ESCALATION_TIERS = Object.freeze([
  {
    level: 1,
    role: 'Frontline Field & Record Desk (Patwari / Talathi / VAO / Surveyor / TILR)',
    whenToApproach: 'Certified extracts, minor clerical verification, initial survey filing, or checking inward status.',
    documentsNeeded: 'Inward receipt, certified RoR extract, and printed BhuNaksha discrepancy view.',
    caveat: 'Frontline staff cannot override a formal survey order or adjudicate contested boundaries.',
  },
  {
    level: 2,
    role: 'Sub-District Revenue / Survey Authority (Tehsildar / Mamlatdar / Tahasildar / ADLR / Circle Officer)',
    whenToApproach: 'Formal clerical correction application, demarcation scheduling delay, or first-level objection on draft measurement.',
    documentsNeeded: 'Certified FMB/Tippan, certified RoR, mutation history, and written factual objection with inward receipt.',
    caveat: 'Verify exact statutory section and limitation period from the state Revenue Code or order copy.',
  },
  {
    level: 3,
    role: 'Sub-Divisional / District Appellate Authority (SDO / RDO / Deputy Collector / DDLR / Collector)',
    whenToApproach: 'Appeal against a survey/demarcation order, map-correction refusal, or inter-departmental boundary overlap.',
    documentsNeeded: 'Certified copy of impugned survey order/map, earlier certified extracts, and dated proof of filing.',
    caveat: 'Appellate limitation windows vary strictly by state statute; check the certified order and official state code.',
  },
  {
    level: 4,
    role: 'State Revenue Board / Settlement Commissioner / Official Grievance Portal',
    whenToApproach: 'Revision under state revenue law or administrative escalation for long-stalled process / missing portal sync.',
    documentsNeeded: 'Chronology of all dated inward/appeal numbers and certified copies of prior orders.',
    caveat: 'Administrative grievance portals track service delivery delays and cannot adjudicate disputed civil title.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-dolr-dilrmp',
    title: 'Department of Land Resources (DoLR) — DILRMP & Land Record Modernisation',
    authority: 'Ministry of Rural Development, Government of India',
    jurisdiction: 'All India (National Framework)',
    tier: 'national_portal',
    stateIds: ['all'],
    sourceUrl: 'https://dolr.gov.in/',
    effectiveFrom: '2016-04-01',
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'DILRMP-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'State Revenue & Land Records Directorate or District Collectorate.',
    notes: 'National policy hub for RoR computerisation, cadastral map digitisation, and ULPIN/Bhu-Aadhaar standards; actual records remain with states.',
  },
  {
    id: 'src-igod-districts',
    title: 'Integrated Government Online Directory (IGOD) — District Administrations',
    authority: 'National Informatics Centre (NIC), MeitY',
    jurisdiction: 'All India (Districts & State Departments)',
    tier: 'national_portal',
    stateIds: ['all'],
    sourceUrl: 'https://igod.gov.in/districts',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'IGOD-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'District Collectorate Public Information Counter or District NIC website.',
    notes: 'Verified directory to locate the official district administration portal and revenue contacts for any district.',
  },
  {
    id: 'src-indiacode',
    title: 'India Code — Central & State Land Revenue / Survey Statutes',
    authority: 'Legislative Department, Ministry of Law & Justice',
    jurisdiction: 'All India (Central & State Acts)',
    tier: 'national_statute',
    stateIds: ['all'],
    sourceUrl: 'https://www.indiacode.nic.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'INDIACODE-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'State Law Department Gazette or District Bar/Record Library.',
    notes: 'Official statutory text repository to check state Land Revenue Codes, limitation periods, and appellate authorities.',
  },
  {
    id: 'src-india-services',
    title: 'National Government Services Portal (Land Records & Certificates)',
    authority: 'National Informatics Centre (NIC)',
    jurisdiction: 'All India (State Service Links)',
    tier: 'national_portal',
    stateIds: ['all'],
    sourceUrl: 'https://services.india.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'NGSP-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Local CSC / e-District / Tehsil Facilitation Counter.',
    notes: 'Aggregates official state citizen services including certified copy and survey portals.',
  },
  {
    id: 'src-mh-mahabhulekh',
    title: 'Maharashtra Mahabhulekh & Mahabhumi Portal (7/12, 8A, Ferfar)',
    authority: 'Revenue & Forest Department, Government of Maharashtra',
    jurisdiction: 'Maharashtra (Districts & Talukas)',
    tier: 'state_ror_portal',
    stateIds: ['maharashtra'],
    sourceUrl: 'https://bhulekh.mahabhumi.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'MH-RO-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Talathi Sajja, Maha e-Seva Kendra, or Aaple Sarkar portal for digitally signed 7/12.',
    notes: 'Unsigned Mahabhulekh views are informational; digitally signed extracts or certified copies are used for formal filings.',
  },
  {
    id: 'src-mh-mahabhunakasha',
    title: 'Maharashtra Mahabhunakasha — Cadastral Parcel Map Viewer',
    authority: 'Settlement Commissioner & Director of Land Records, Pune',
    jurisdiction: 'Maharashtra',
    tier: 'state_map_portal',
    stateIds: ['maharashtra'],
    sourceUrl: 'https://mahabhunakasha.mahabhumi.gov.in/27/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'MH-MAP-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Taluka Inspector of Land Records (TILR) / District Land Records Record Room.',
    notes: 'Displays digitised village maps; confirm boundary measurements with certified Tippan / Gunakar book at TILR.',
  },
  {
    id: 'src-mh-emojni',
    title: 'Maharashtra e-Mojni v2 — Land Measurement & Demarcation Tracking',
    authority: 'Department of Land Records (Bhumi Abhilekh), Maharashtra',
    jurisdiction: 'Maharashtra',
    tier: 'state_survey_portal',
    stateIds: ['maharashtra'],
    sourceUrl: 'https://emojni2.mahabhumi.gov.in/web/login',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'MH-MOJNI-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Taluka Inspector of Land Records (TILR) / City Survey Office (CTS).',
    notes: 'Official portal for Regular, Urgent (Tatkal), and Hissa Mojni applications and status.',
  },
  {
    id: 'src-ka-bhoomi',
    title: 'Karnataka Bhoomi / Land Records & Mojini Portal (RTC, Phodi, Survey)',
    authority: 'Revenue Department & SSLR, Government of Karnataka',
    jurisdiction: 'Karnataka (Taluks & Districts)',
    tier: 'state_ror_portal',
    stateIds: ['karnataka'],
    sourceUrl: 'https://landrecords.karnataka.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'KA-BHOOMI-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Nadakacheri / Atalji Janasnehi Kendra or Taluk Office ADLR counter.',
    notes: 'Covers RTC (Pahani), Mutation, Mojini survey status, and certified map/Akarbandh workflows.',
  },
  {
    id: 'src-up-bhulekh',
    title: 'Uttar Pradesh UP Bhulekh — Khatauni & Land Record Portal',
    authority: 'Board of Revenue, Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh (Tehsils & Districts)',
    tier: 'state_ror_portal',
    stateIds: ['uttar_pradesh'],
    sourceUrl: 'https://upbhulekh.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'UP-ROR-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Tehsil Jan Seva Kendra / Lokvani counter for stamped certified Khatauni.',
    notes: 'Provides textual Khatauni status; correction of map/area follows UP Revenue Code procedures via Tehsil/SDM/Collectorate.',
  },
  {
    id: 'src-up-bhunaksha',
    title: 'Uttar Pradesh UP Bhunaksha — Digitised Cadastral Map Portal',
    authority: 'Board of Revenue, Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    tier: 'state_map_portal',
    stateIds: ['uttar_pradesh'],
    sourceUrl: 'https://upbhunaksha.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'UP-MAP-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'District Record Room (Moharrir / Map Section) at Tehsil or Collectorate.',
    notes: 'Web map view for Khasra plots; verify against certified Shajra sheet before filing map correction (Section 30).',
  },
  {
    id: 'src-tn-eservices',
    title: 'Tamil Nadu Land e-Services (Patta/Chitta, FMB Sketch & Town Survey)',
    authority: 'Department of Survey & Settlement, Government of Tamil Nadu',
    jurisdiction: 'Tamil Nadu (Taluks & Municipal Town Surveys)',
    tier: 'state_survey_portal',
    stateIds: ['tamil_nadu'],
    sourceUrl: 'https://eservices.tn.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'TN-FMB-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'e-Sevai Centre, Taluk Firka Surveyor, or Municipal Town Surveyor.',
    notes: 'Provides Patta/Chitta, A-Register, and FMB sketch verification services.',
  },
  {
    id: 'src-rj-apnakhata',
    title: 'Rajasthan Apna Khata & Revenue Department Portal',
    authority: 'Board of Revenue, Government of Rajasthan',
    jurisdiction: 'Rajasthan (Tehsils & Districts)',
    tier: 'state_ror_portal',
    stateIds: ['rajasthan'],
    sourceUrl: 'https://apnakhata.rajasthan.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'RJ-ROR-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'e-Mitra Kiosk or Tehsil Patwari / Record Room.',
    notes: 'Jamabandi and mutation status reference; e-Mitra signed copy required for formal use.',
  },
  {
    id: 'src-rj-bhunaksha',
    title: 'Rajasthan BhuNaksha — Digitised Village & Parcel Map',
    authority: 'Revenue Department, Government of Rajasthan',
    jurisdiction: 'Rajasthan',
    tier: 'state_map_portal',
    stateIds: ['rajasthan'],
    sourceUrl: 'https://www.bhunaksha.rajasthan.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'RJ-MAP-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Tehsil Office / District Settlement Record Room.',
    notes: 'Online parcel map reference; confirm demarcation (Tarmeem / Seemagyan) via Tehsildar.',
  },
  {
    id: 'src-wb-banglarbhumi',
    title: 'West Bengal BanglarBhumi (Khatian, Plot Map & Mouza Information)',
    authority: 'Land & Land Reforms and Refugee Relief Dept, West Bengal',
    jurisdiction: 'West Bengal (BL&LRO Blocks)',
    tier: 'state_ror_portal',
    stateIds: ['west_bengal'],
    sourceUrl: 'https://banglarbhumi.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-04-12',
    ruleVersion: 'WB-LLR-2026.04',
    dataStatus: 'stale',
    fallbackChannel: 'Block Land & Land Reforms Office (BL&LRO) or Bangla Sahayata Kendra (BSK).',
    notes: 'Marked stale (>180 days since last verification): re-check current BL&LRO certified-copy fee and Mouza map availability directly.',
  },
  {
    id: 'src-br-biharbhumi',
    title: 'Bihar Bhumi & Parimarjan Portal (Jamabandi, LPC & Rectification)',
    authority: 'Department of Revenue & Land Reforms, Government of Bihar',
    jurisdiction: 'Bihar (Anchal / Circle Offices)',
    tier: 'state_ror_portal',
    stateIds: ['bihar'],
    sourceUrl: 'https://biharbhumi.bihar.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'BR-BHUMI-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Anchal (Circle Officer) counter, DCLR office, or Special Survey Camp.',
    notes: 'Used for Jamabandi verification, Parimarjan clerical correction, and Special Survey objection tracking.',
  },
  {
    id: 'src-hr-jamabandi',
    title: 'Haryana Jamabandi Portal (RoR Nakal, Intkal & Cadastral Records)',
    authority: 'Department of Revenue & Disaster Management, Haryana',
    jurisdiction: 'Haryana (Tehsils & Districts)',
    tier: 'state_ror_portal',
    stateIds: ['haryana'],
    sourceUrl: 'https://jamabandi.nic.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'HR-JAM-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Tehsil Patwarkhana / Saral Kendra or SDM Nishandehi (demarcation) desk.',
    notes: 'Official Jamabandi copy and demarcation/Nishandehi context reference.',
  },
  {
    id: 'src-kl-entebhoomi',
    title: 'Kerala Ente Bhoomi — Integrated Land Records & Digital Resurvey',
    authority: 'Department of Revenue & Survey and Land Records, Kerala',
    jurisdiction: 'Kerala (Villages & Taluks)',
    tier: 'state_survey_portal',
    stateIds: ['kerala'],
    sourceUrl: 'https://entebhoomi.kerala.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'KL-RESURVEY-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'Village Office, Taluk Survey Office, or Digital Resurvey Camp.',
    notes: 'Tracks digital resurvey draft maps, boundary objection windows, and integrated revenue-survey sketches.',
  },
  {
    id: 'src-od-bhulekh-unavailable',
    title: 'Odisha Bhulekh Portal (RoR / Khatian & Village Map)',
    authority: 'Revenue & Disaster Management Department, Odisha',
    jurisdiction: 'Odisha (Tahasils & Districts)',
    tier: 'state_ror_portal',
    stateIds: ['odisha'],
    sourceUrl: 'https://bhulekh.ori.nic.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-05-04',
    ruleVersion: 'OD-ROR-2026.05',
    dataStatus: 'unavailable',
    fallbackChannel: 'Local Tahasil Record Room or Revenue Inspector (RI) circle office for certified RoR and village sheet copies.',
    notes: 'Portal recorded as temporarily unavailable during the last link audit; rely on Tahasil counter or Jana Sunani grievance portal.',
  },
  {
    id: 'src-od-janasunani',
    title: 'Odisha Jana Sunani — Collectorate & Tahasil Grievance Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha (District Collectorate & Tahasils)',
    tier: 'district_grievance',
    stateIds: ['odisha'],
    sourceUrl: 'https://janasunani.odisha.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'OD-JS-2026.12',
    dataStatus: 'verified',
    fallbackChannel: 'District Collectorate weekly public hearing counter.',
    notes: 'Accepts administrative follow-up grievances on stalled demarcation or record correction.',
  },
  {
    id: 'src-dl-revenue-conflict',
    title: 'NCT Delhi Revenue Department (Rural vs Urbanised Village Transition Notice)',
    authority: 'Revenue Department, Government of NCT of Delhi',
    jurisdiction: 'NCT Delhi (Sub-Divisions)',
    tier: 'state_ror_portal',
    stateIds: ['delhi'],
    sourceUrl: 'https://revenue.delhi.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: '2026-12-29',
    ruleVersion: 'DL-REV-2026.12',
    dataStatus: 'conflicting',
    fallbackChannel: 'Sub-Divisional Magistrate (SDM) Record Room; verify whether village is notified under Sec 507 DMC Act (MCD/DDA handoff).',
    notes: 'Conflicting jurisdiction notice: urbanised Delhi villages may shift record maintenance from Revenue Tehsil to MCD/DDA; confirm competent custodian before filing.',
  },
  {
    id: 'src-district-survey-incomplete-example',
    title: 'Illustrative State/District Resurvey Schedule Notice (Missing Verification Date)',
    authority: 'Illustrative District Settlement / Survey Office Reference',
    jurisdiction: 'Local Resurvey Block (Example Edge Case)',
    tier: 'state_survey_portal',
    stateIds: ['other_state_ut'],
    sourceUrl: 'https://dolr.gov.in/',
    effectiveFrom: null,
    lastVerifiedDate: null,
    ruleVersion: 'UNVERIFIED-DRAFT',
    dataStatus: 'incomplete',
    fallbackChannel: 'Confirm local resurvey notification dates directly via IGOD district portal or District Collectorate.',
    notes: 'Demonstrates safe handling when a local schedule lacks a verified publication/check date.',
  },
]);

export const STATE_PROFILES = Object.freeze({
  maharashtra: {
    id: 'maharashtra',
    name: 'Maharashtra',
    departments: {
      revenue: 'Revenue Department (Tehsildar / Sub-Divisional Officer / Talathi)',
      survey: 'Directorate of Land Records (Bhumi Abhilekh — TILR / DSLR)',
      urban: 'City Survey Office (CTS) / Municipal Town Planning',
      escalation: 'Sub-Divisional Officer (SDO) → Collector / Superintendent of Land Records (MLRC 1966)',
    },
    terminology: {
      ror: '7/12 Extract (Satbara) & 8A Khata',
      map: 'Mahabhunakasha / Village Map / Tippan & Gunakar Book',
      surveyRequest: 'Mojni (Regular / Tatkal / Hissa Mojni via e-Mojni v2)',
      parcelUnit: 'Survey No. / Gat No. / Hissa No. / CTS No.',
    },
    serviceNotes:
      'Clerical RoR errors typically go to Tehsildar/Talathi (Section 155 MLRC context), whereas physical demarcation or missing Hissa lines require Mojni at TILR/CTS.',
    primarySourceIds: ['src-mh-mahabhulekh', 'src-mh-mahabhunakasha', 'src-mh-emojni', 'src-dolr-dilrmp'],
  },
  karnataka: {
    id: 'karnataka',
    name: 'Karnataka',
    departments: {
      revenue: 'Revenue Department (Tahsildar / Village Accountant / Nadakacheri)',
      survey: 'Survey Settlement & Land Records (SSLR — Taluk ADLR / DDLR)',
      urban: 'Urban Property Ownership Records (UPOR) / Municipal CTS Cell',
      escalation: 'Assistant Commissioner (AC) / DDLR → Deputy Commissioner (DC)',
    },
    terminology: {
      ror: 'RTC (Pahani) & Mutation Register',
      map: 'Akarbandh / Tippani / FMB / Village Map',
      surveyRequest: 'Mojini (Haddubastu / Phodi / Tatkal Phodi)',
      parcelUnit: 'Survey No. / Hissa No.',
    },
    serviceNotes:
      'Mojini tracks Haddubastu (boundary fixation) and Phodi (sub-division) requests; verify Akarbandh and Tippani before filing area discrepancy petitions.',
    primarySourceIds: ['src-ka-bhoomi', 'src-dolr-dilrmp', 'src-igod-districts'],
  },
  uttar_pradesh: {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    departments: {
      revenue: 'Board of Revenue (Lekhpal / Revenue Inspector / Tehsildar / SDM)',
      survey: 'Consolidation / Tehsil Survey & Map Section',
      urban: 'Municipal / Development Authority Layout Cell (for non-agricultural urban plots)',
      escalation: 'Sub-Divisional Magistrate (SDM) / Collector (UP Revenue Code Sec 24 / Sec 30)',
    },
    terminology: {
      ror: 'Khatauni & Khasra',
      map: 'Shajra / UP Bhunaksha',
      surveyRequest: 'Medhbandi / Demarcation (Sec 24) & Map Correction (Sec 30)',
      parcelUnit: 'Gata / Khasra No. & Khata No.',
    },
    serviceNotes:
      'Demarcation of boundaries (Medhbandi) and correction of map (Naksha Durusti) are distinct processes under the UP Revenue Code; verify which applies.',
    primarySourceIds: ['src-up-bhulekh', 'src-up-bhunaksha', 'src-indiacode'],
  },
  tamil_nadu: {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    departments: {
      revenue: 'Revenue & Disaster Management (VAO / Revenue Inspector / Tahsildar)',
      survey: 'Department of Survey & Settlement (Firka Surveyor / Head Surveyor)',
      urban: 'Town Survey Office (TSLR / Municipal Surveyor)',
      escalation: 'Revenue Divisional Officer (RDO) → District Revenue Officer (DRO) / Collector',
    },
    terminology: {
      ror: 'Patta / Chitta & A-Register',
      map: 'Field Measurement Book (FMB) / Town Survey Sketch',
      surveyRequest: 'Land Survey & Boundary Fixation / Sub-Division Patta Transfer',
      parcelUnit: 'Survey No. / Sub-Division No. / Ward-Block-TS No.',
    },
    serviceNotes:
      'FMB sketches record ladder and diagonal offsets; check both Patta/Chitta and FMB in Tamil Nilam / e-Sevai before requesting boundary fixation.',
    primarySourceIds: ['src-tn-eservices', 'src-dolr-dilrmp', 'src-igod-districts'],
  },
  rajasthan: {
    id: 'rajasthan',
    name: 'Rajasthan',
    departments: {
      revenue: 'Revenue Department (Patwari / Inspector Land Records / Tehsildar)',
      survey: 'Settlement & Tehsil Survey Wing',
      urban: 'ULB / UIT / Development Authority (urban lease/layout areas)',
      escalation: 'Sub-Divisional Officer (SDO) → District Collector / Revenue Appellate Authority',
    },
    terminology: {
      ror: 'Jamabandi (Khatoni) & Khasra Girdawari',
      map: 'Shajra / Rajasthan BhuNaksha',
      surveyRequest: 'Seemagyan (Boundary Demarcation) & Tarmeem (Map Sub-division)',
      parcelUnit: 'Khasra No. / Khata No.',
    },
    serviceNotes:
      'Confirm whether the parcel requires Tarmeem (updating sub-division on map) or Seemagyan (field boundary demarcation) through Tehsil/e-Mitra.',
    primarySourceIds: ['src-rj-apnakhata', 'src-rj-bhunaksha', 'src-dolr-dilrmp'],
  },
  west_bengal: {
    id: 'west_bengal',
    name: 'West Bengal',
    departments: {
      revenue: 'Block Land & Land Reforms Office (BL&LRO) / Revenue Inspector',
      survey: 'BL&LRO Amin / Survey Wing & District Land & Land Reforms Office (DL&LRO)',
      urban: 'Municipal / KMC / BL&LRO Urban Survey Cell',
      escalation: 'SDL&LRO / DL&LRO → District Magistrate / Collector',
    },
    terminology: {
      ror: 'ROR / Khatian & Plot Information',
      map: 'Mouza Map (RS / LR Sheet)',
      surveyRequest: 'Plot Demarcation / RS-LR Map Correction Petition at BL&LRO',
      parcelUnit: 'Mouza / J.L. No. / Khatian No. / Dag (Plot) No.',
    },
    serviceNotes:
      'Always verify both RS and LR Mouza sheet correlation at the BL&LRO; BanglarBhumi metadata here is flagged stale and must be re-checked.',
    primarySourceIds: ['src-wb-banglarbhumi', 'src-dolr-dilrmp', 'src-igod-districts'],
  },
  bihar: {
    id: 'bihar',
    name: 'Bihar',
    departments: {
      revenue: 'Anchal / Circle Office (Revenue Karamchari / Circle Officer)',
      survey: 'Directorate of Land Records & Survey (Amin / Special Survey Camp)',
      urban: 'Circle Office + Municipal Survey Unit',
      escalation: 'Deputy Collector Land Reforms (DCLR) → Additional Collector / District Magistrate',
    },
    terminology: {
      ror: 'Jamabandi / Register-II & Khatiyan',
      map: 'CS / RS / Special Survey Cadastral Map',
      surveyRequest: 'Parimarjan (Clerical Rectification) / Amin Measurement / Special Survey Objection',
      parcelUnit: 'Thana No. / Khata No. / Khesra No.',
    },
    serviceNotes:
      'Distinguish between online Parimarjan clerical corrections and Special Survey draft map objections filed with the Survey Camp / Assistant Settlement Officer.',
    primarySourceIds: ['src-br-biharbhumi', 'src-dolr-dilrmp', 'src-igod-districts'],
  },
  haryana: {
    id: 'haryana',
    name: 'Haryana',
    departments: {
      revenue: 'Revenue & Disaster Management (Patwari / Kanungo / Tehsildar)',
      survey: 'Consolidation & Field Kanungo Demarcation Desk',
      urban: 'Municipal / HSVP / Town & Country Planning (urban sectors)',
      escalation: 'Sub-Divisional Magistrate (SDM) → Collector / Commissioner',
    },
    terminology: {
      ror: 'Jamabandi Nakal & Intkal (Mutation)',
      map: 'Shajra Aksh / Musavi (Field Map)',
      surveyRequest: 'Nishandehi (Field Demarcation) & Fard Badar (Clerical Correction)',
      parcelUnit: 'Mustatil (Rectangle) No. & Killa No. / Khewat-Khatauni',
    },
    serviceNotes:
      'Check Mustatil/Killa dimensions in the Musavi/Shajra before requesting Nishandehi through the Tehsildar/Kanungo.',
    primarySourceIds: ['src-hr-jamabandi', 'src-dolr-dilrmp', 'src-igod-districts'],
  },
  kerala: {
    id: 'kerala',
    name: 'Kerala',
    departments: {
      revenue: 'Revenue Department (Village Officer / Tahsildar LR)',
      survey: 'Department of Survey & Land Records (Taluk Surveyor / Digital Resurvey Camp)',
      urban: 'Municipal Survey Wing / Ente Bhoomi Integrated Desk',
      escalation: 'Revenue Divisional Officer (RDO) / District Survey Superintendent → District Collector',
    },
    terminology: {
      ror: 'Thandaper Account & Basic Tax Register (BTR)',
      map: 'Litho Map / FMB / Resurvey Sketch (Ente Bhoomi)',
      surveyRequest: 'Form 8 / Form 10 Boundary Demarcation or Digital Resurvey Complaint',
      parcelUnit: 'Re-Survey Block & Sub-Division No. (Old Survey Correlation)',
    },
    serviceNotes:
      'Where digital resurvey is active on Ente Bhoomi, check whether draft resurvey objection hearings are open in your village before normal application routes.',
    primarySourceIds: ['src-kl-entebhoomi', 'src-dolr-dilrmp', 'src-igod-districts'],
  },
  odisha: {
    id: 'odisha',
    name: 'Odisha',
    departments: {
      revenue: 'Revenue & Disaster Management (Revenue Inspector / Tahasildar)',
      survey: 'Tahasil Amin / Survey Wing & Settlement Office',
      urban: 'Tahasil + Municipal Land Cell',
      escalation: 'Sub-Collector → Additional District Magistrate (ADM) / Collector / Jana Sunani',
    },
    terminology: {
      ror: 'RoR (Patta / Khatian)',
      map: 'Sabik / Hal Village Map',
      surveyRequest: 'Demarcation Case / Map Correction / Sabik-Hal Correlation Check',
      parcelUnit: 'Khata No. & Plot No. (Sabik / Hal)',
    },
    serviceNotes:
      'Note: Bhulekh Odisha link is currently marked unavailable in our last audit; obtain certified RoR and Hal/Sabik map sheets at the Tahasil Record Room and use Jana Sunani for process follow-up.',
    primarySourceIds: ['src-od-bhulekh-unavailable', 'src-od-janasunani', 'src-dolr-dilrmp'],
  },
  delhi: {
    id: 'delhi',
    name: 'NCT of Delhi',
    departments: {
      revenue: 'Revenue Department (Tehsildar / SDM) — rural & non-urbanised pockets',
      survey: 'Sub-Division Kanoongo / Survey Desk (where Revenue custody continues)',
      urban: 'MCD / DDA Land Management Wing (for Sec 507 urbanised villages & DDA colonies)',
      escalation: 'SDM / Additional District Magistrate (ADM) → District Magistrate / Divisional Commissioner',
    },
    terminology: {
      ror: 'Khatauni / Jamabandi (Revenue Villages) vs Municipal / DDA Property Records',
      map: 'Shajra / Aks-Shajra / Urban Layout Plan',
      surveyRequest: 'Nishandehi / Demarcation (check Revenue vs MCD/DDA custody first)',
      parcelUnit: 'Khasra / Khata No. or Municipal/DDA Plot Reference',
    },
    serviceNotes:
      'Delhi records carry a portal/custody transition notice: confirm whether the village remains with Revenue SDM or was transferred via Section 507 DMC Act notification.',
    primarySourceIds: ['src-dl-revenue-conflict', 'src-igod-districts', 'src-indiacode'],
  },
  other_state_ut: {
    id: 'other_state_ut',
    name: 'Other State or Union Territory (Generic Guidance)',
    departments: {
      revenue: 'Confirm local Revenue Tehsil / Taluk / Circle / Block Office via official district directory.',
      survey: 'Confirm State Directorate of Survey & Land Records / Settlement Office.',
      urban: 'Confirm Municipal / City Survey authority if parcel lies within an urban local body.',
      escalation: 'Confirm SDO / RDO / District Collector appellate route under your State Revenue Code.',
    },
    terminology: {
      ror: 'State Record of Rights (RoR / Jamabandi / Khatauni / Patta)',
      map: 'Village Cadastral Map / Field Measurement Sketch / BhuNaksha',
      surveyRequest: 'Official Demarcation / Sub-division / Clerical Map Correction Application',
      parcelUnit: 'Official Survey / Plot / Khasra / Gat Reference (do not invent)',
    },
    serviceNotes:
      'No unverified state-specific fees, deadlines, or local office titles are guessed here. Use DoLR DILRMP, IGOD Districts, India Code, and National Services Portal to confirm current local rules.',
    primarySourceIds: ['src-dolr-dilrmp', 'src-igod-districts', 'src-india-services', 'src-indiacode', 'src-district-survey-incomplete-example'],
  },
});

export const SAMPLE_CASES = Object.freeze([
  {
    id: 'sample-mh-rural-area-mismatch',
    shortLabel: 'Sample A — Rural Agricultural Area vs BhuNaksha Mismatch',
    stateId: 'maharashtra',
    localityTier: 'rural_revenue_village',
    departmentTrack: 'survey_settlement',
    discrepancyType: 'area_mismatch_ror_vs_map',
    surveyStage: 'field_measurement_panchnama',
    districtAreaHint: 'Sample Rural Tehsil A (Fictional Training District)',
    maskedReference: '[MASKED_REF:***4A]',
    appliedDate: '2026-10-12',
    nextActionDate: '2026-12-30',
    completedCheckIds: ['copy_ror', 'copy_village_map', 'copy_fmb_tippan', 'ev_certified_ror'],
    notes:
      'Synthetic non-PII example: Textual RoR shows 1.24 ha whereas BhuNaksha polygon calculates 1.12 ha. Tippan certified copy obtained prior to field Mojni.',
    chronology: [
      {
        id: 'smp-a-1',
        date: '2026-10-02',
        category: 'certified_copy_request',
        summary: 'Obtained certified 7/12 extract and Tippan sketch from Taluka office.',
      },
      {
        id: 'smp-a-2',
        date: '2026-10-12',
        category: 'survey_filing',
        summary: 'Submitted regular demarcation request; retained masked challan acknowledgement.',
      },
      {
        id: 'smp-a-3',
        date: '2026-11-28',
        category: 'adjoining_notice',
        summary: 'Received pre-measurement notice listing adjoining survey holders.',
      },
    ],
    noPersonalDataConfirmed: true,
    recordOrigin: 'synthetic_sample',
    updatedAt: '2026-12-15',
  },
  {
    id: 'sample-ka-missing-phodi',
    shortLabel: 'Sample B — Missing Sub-Division Line on Village Map',
    stateId: 'karnataka',
    localityTier: 'rural_revenue_village',
    departmentTrack: 'survey_settlement',
    discrepancyType: 'missing_subdivision_line',
    surveyStage: 'intake_certified_copies',
    districtAreaHint: 'Sample Taluk B (Fictional Training District)',
    maskedReference: '[MASKED_REF:***7B]',
    appliedDate: '2026-12-01',
    nextActionDate: '2027-01-10',
    completedCheckIds: ['copy_ror', 'copy_mutation_history'],
    notes:
      'Synthetic non-PII example: RTC reflects sub-division after partition mutation, while online map still shows undivided parent parcel. Preparing Akarbandh/Tippani copies for Phodi filing.',
    chronology: [
      {
        id: 'smp-b-1',
        date: '2026-12-01',
        category: 'certified_copy_request',
        summary: 'Downloaded signed RTC and mutation extract; requested Tippani from ADLR.',
      },
    ],
    noPersonalDataConfirmed: true,
    recordOrigin: 'synthetic_sample',
    updatedAt: '2026-12-18',
  },
  {
    id: 'sample-kl-resurvey-shift',
    shortLabel: 'Sample C — Digital Resurvey Draft Polygon Shift & Objection',
    stateId: 'kerala',
    localityTier: 'resurvey_settlement_block',
    departmentTrack: 'district_collectorate',
    discrepancyType: 'digitisation_overlay_shift',
    surveyStage: 'draft_map_objection_window',
    districtAreaHint: 'Sample Resurvey Block C (Fictional Training District)',
    maskedReference: '[MASKED_REF:***9C]',
    appliedDate: '2026-11-05',
    nextActionDate: '2026-12-31',
    completedCheckIds: ['copy_ror', 'copy_fmb_tippan', 'ev_dated_bhunaksha', 'ev_neutral_summary'],
    notes:
      'Synthetic non-PII example: Draft digital resurvey boundary shifted across physical stone wall line relative to old FMB. Preparing factual objection at Resurvey Camp.',
    chronology: [
      {
        id: 'smp-c-1',
        date: '2026-11-05',
        category: 'certified_copy_request',
        summary: 'Collected old survey FMB and BTR extract before resurvey draft review.',
      },
      {
        id: 'smp-c-2',
        date: '2026-12-05',
        category: 'objection_submitted',
        summary: 'Submitted factual resurvey map objection at camp desk with dated comparison note.',
      },
    ],
    noPersonalDataConfirmed: true,
    recordOrigin: 'synthetic_sample',
    updatedAt: '2026-12-20',
  },
]);
