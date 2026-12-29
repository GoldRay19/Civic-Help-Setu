/**
 * @file catalog.js
 * @description Source-backed reference catalog for Issue #7485:
 * Road Excavation Permit and Utility Restoration Accountability Tracker.
 *
 * Provenance policy:
 * - Official URLs are strictly limited to verified HTTPS .gov.in / .nic.in links
 *   already present in the Civic Help Setu repository.
 * - `publicationDate` is `null` wherever the source landing page does not confirm a date.
 * - District-level engineer contacts are explicitly `missing` — never fabricated.
 * - Sample permit records below are strictly marked `dataOrigin: 'illustrative_demo'`.
 */

import { RECORD_ORIGIN_TYPES } from './schema.js';

export const CATALOG_METADATA = Object.freeze({
  version: '2026.12-r1',
  lastMaintainedDate: '2026-12-29',
  ownerRole: 'Civic Infrastructure & Municipal Public Works Maintainers',
  disclaimer:
    'Informational accountability guide only. Civic Help Setu does not issue road-cut permits, certify restoration quality, make official legal determinations, or submit government applications or complaints on your behalf.',
});

export const JURISDICTIONS = Object.freeze([
  {
    id: 'MH-BMC',
    stateCode: 'MH',
    stateName: 'Maharashtra',
    cityLabel: 'Mumbai (BMC / MCGM)',
    municipalStatus: 'verified',
    municipalName: 'Brihanmumbai Municipal Corporation (BMC)',
    municipalHelpline: '1916',
    municipalPortalUrl:
      'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
    municipalSopUrl:
      'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59',
    municipalSopTitle: 'BMC Comprehensive Trench Policy Guidelines (p. 59)',
    municipalSopPublicationDate: '2023-05-18',
    municipalComplaintGuideUrl:
      'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
    statePortalName: 'Aaple Sarkar (Maharashtra)',
    statePortalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    scopeNote:
      'Covers BMC-maintained municipal roads only. MMRDA, MSRDC, PWD, and private layouts use separate custodians.',
  },
  {
    id: 'TN-GCC',
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    cityLabel: 'Chennai (GCC)',
    municipalStatus: 'verified',
    municipalName: 'Greater Chennai Corporation (GCC)',
    municipalHelpline: '1913',
    municipalPortalUrl: 'https://erp.chennaicorporation.gov.in/pgr/',
    municipalComplaintUrl: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
    municipalSopUrl: 'https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf',
    municipalSopTitle: 'GCC Road Cut Restoration SOP',
    municipalSopPublicationDate: null,
    statePortalName: 'Tamil Nadu CM Cell Portal',
    statePortalUrl: 'https://cmcell.tn.gov.in/',
    scopeNote:
      'Covers GCC urban streets. State Highways and NH stretches route to State PWD / NHAI respectively.',
  },
  {
    id: 'DL-MCD',
    stateCode: 'DL',
    stateName: 'Delhi (NCT)',
    cityLabel: 'Delhi (MCD — partial)',
    municipalStatus: 'partial',
    municipalName: 'Municipal Corporation of Delhi (MCD)',
    municipalHelpline: null,
    municipalPortalUrl: 'https://mcdonline.nic.in/',
    municipalSopUrl: null,
    municipalSopTitle: null,
    municipalSopPublicationDate: null,
    statePortalName: 'Delhi PGMS Portal',
    statePortalUrl: 'https://pgms.delhi.gov.in/',
    scopeNote:
      'Coverage is partial: specific trench restoration PDFs and helpline numbers are not verified in this bundle. Confirm road ownership between MCD, PWD Delhi, NDMC, and DDA.',
  },
  {
    id: 'KA-BBMP',
    stateCode: 'KA',
    stateName: 'Karnataka',
    cityLabel: 'Bengaluru (BBMP — partial)',
    municipalStatus: 'partial',
    municipalName: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    municipalHelpline: null,
    municipalPortalUrl: 'https://bbmp.gov.in/',
    municipalSopUrl: null,
    municipalSopPublicationDate: null,
    municipalSopTitle: null,
    statePortalName: 'Karnataka Janaspandana / iPGRS',
    statePortalUrl: 'https://ipgrs.karnataka.gov.in/',
    scopeNote:
      'Coverage is partial: ward-level road-cut SOP dates and defect liability PDFs are unconfirmed. Verify custodian before filing.',
  },
  {
    id: 'UP-GEN',
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    cityLabel: 'State-level routing (municipal missing)',
    municipalStatus: 'missing',
    municipalName: null,
    municipalHelpline: null,
    municipalPortalUrl: null,
    municipalSopUrl: null,
    municipalSopTitle: null,
    municipalSopPublicationDate: null,
    statePortalName: 'UP Jansunwai (Samadhan)',
    statePortalUrl: 'https://jansunwai.up.nic.in/',
    scopeNote:
      'No verified ULB-specific road-cut SOP is bundled for individual UP cities. Use the state portal or verify directly at your Nagar Nigam / Nagar Palika.',
  },
  {
    id: 'WB-GEN',
    stateCode: 'WB',
    stateName: 'West Bengal',
    cityLabel: 'State-level routing (partial)',
    municipalStatus: 'partial',
    municipalName: null,
    municipalHelpline: null,
    municipalPortalUrl: null,
    municipalSopUrl: null,
    municipalSopTitle: null,
    municipalSopPublicationDate: null,
    statePortalName: 'Government of West Bengal Portal',
    statePortalUrl: 'https://wb.gov.in/',
    scopeNote:
      'Only the top-level state portal is verified. Local municipal corporation excavation notices must be checked directly.',
  },
  {
    id: 'OTHER',
    stateCode: 'OTHER',
    stateName: 'Other State / UT',
    cityLabel: 'Not yet mapped in this bundle',
    municipalStatus: 'missing',
    municipalName: null,
    municipalHelpline: null,
    municipalPortalUrl: null,
    municipalSopUrl: null,
    municipalSopTitle: null,
    municipalSopPublicationDate: null,
    statePortalName: null,
    statePortalUrl: null,
    scopeNote:
      'Civic Help Setu does not guess municipal portals or phone numbers for unmapped states. Verify your road custodian on your official state/ULB portal.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'SRC-MORTH-001',
    title: 'Ministry of Road Transport and Highways (MoRTH)',
    issuingAuthority: 'MoRTH, Government of India',
    authorityTier: 'central',
    jurisdictionCode: 'IN',
    policyType: 'statutory_national_policy',
    url: 'https://morth.nic.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
    coverageStatus: 'verified',
    scopeLimit:
      'Central policy portal for National Highways; does not issue local municipal street excavation permits.',
  },
  {
    id: 'SRC-MOHUA-001',
    title: 'Ministry of Housing and Urban Affairs (MoHUA)',
    issuingAuthority: 'MoHUA, Government of India',
    authorityTier: 'central',
    jurisdictionCode: 'IN',
    policyType: 'statutory_national_policy',
    url: 'https://mohua.gov.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
    coverageStatus: 'verified',
    scopeLimit:
      'Central urban policy and advisory framework; execution and reinstatement lie with respective ULBs/state agencies.',
  },
  {
    id: 'SRC-CPWD-001',
    title: 'CPWD Works Manual (Public Works Reference)',
    issuingAuthority: 'Central Public Works Department',
    authorityTier: 'central',
    jurisdictionCode: 'IN',
    policyType: 'restoration_inspection_norm',
    url: 'https://cpwd.gov.in/Publications/WorksManual',
    publicationDate: null,
    lastVerifiedDate: '2026-09-10',
    coverageStatus: 'partial',
    scopeLimit:
      'Applies to Central PWD works; municipal bodies adopt their own trench reinstatement norms and defect liability periods.',
  },
  {
    id: 'SRC-CPGRAMS-001',
    title: 'CPGRAMS — Centralized Public Grievance Redress Portal',
    issuingAuthority: 'DARPG, Government of India',
    authorityTier: 'central',
    jurisdictionCode: 'IN',
    policyType: 'grievance_helpline',
    url: 'https://pgportal.gov.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-18',
    coverageStatus: 'verified',
    scopeLimit:
      'For central government bodies and NHAI stretches. State/municipal street cuts generally route to municipal or state grievance portals.',
  },
  {
    id: 'SRC-RTI-001',
    title: 'Central RTI Online Portal',
    issuingAuthority: 'DoPT, Government of India',
    authorityTier: 'central',
    jurisdictionCode: 'IN',
    policyType: 'permit_procedure_sop',
    url: 'https://rtionline.gov.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-15',
    coverageStatus: 'unsupported',
    scopeLimit:
      'Explicitly unsupported for municipal corporation permit records — use your State RTI Act portal or municipal Public Information Officer (PIO) instead.',
  },
  {
    id: 'SRC-BMC-TRENCH-001',
    title: 'BMC Comprehensive Trench Policy Guidelines (p. 59)',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    authorityTier: 'municipal',
    jurisdictionCode: 'MH-BMC',
    policyType: 'permit_procedure_sop',
    url: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/Comprehensive%20Trench%20Policy%20Guidelines%20dtd.18.05.2023.pdf#page=59',
    publicationDate: '2023-05-18',
    lastVerifiedDate: '2026-12-12',
    coverageStatus: 'verified',
    scopeLimit:
      'Applies to BMC-administered roads in Mumbai. Does not override state highway or private/campus estate policies.',
  },
  {
    id: 'SRC-BMC-RTI-001',
    title: 'BMC Complaint & RTI Manual Reference (p. 3)',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    authorityTier: 'municipal',
    jurisdictionCode: 'MH-BMC',
    policyType: 'grievance_helpline',
    url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
    publicationDate: null,
    lastVerifiedDate: '2026-12-10',
    coverageStatus: 'verified',
    scopeLimit:
      'Guidance for public complaint and records escalation procedures in BMC; verify current helpline (1916) and ward office contacts before filing.',
  },
  {
    id: 'SRC-BMC-STATUS-001',
    title: 'MyBMC Citizen Status Portal',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    authorityTier: 'municipal',
    jurisdictionCode: 'MH-BMC',
    policyType: 'grievance_helpline',
    url: 'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
    publicationDate: null,
    lastVerifiedDate: '2026-12-12',
    coverageStatus: 'verified',
    scopeLimit:
      'External municipal portal (leaves Civic Help Setu). Use to check live official status directly.',
  },
  {
    id: 'SRC-GCC-SOP-001',
    title: 'GCC Road Cut Restoration SOP',
    issuingAuthority: 'Greater Chennai Corporation (GCC)',
    authorityTier: 'municipal',
    jurisdictionCode: 'TN-GCC',
    policyType: 'permit_procedure_sop',
    url: 'https://chennaicorporation.gov.in/gcc/SOP/Roadcut_SOP.pdf',
    publicationDate: null,
    lastVerifiedDate: '2026-11-28',
    coverageStatus: 'verified',
    scopeLimit:
      'Applies to Greater Chennai Corporation streets. Check current zonal amendment notices if applicable.',
  },
  {
    id: 'SRC-GCC-PGR-001',
    title: 'GCC Public Grievance Redressal (Register / Track)',
    issuingAuthority: 'Greater Chennai Corporation (GCC)',
    authorityTier: 'municipal',
    jurisdictionCode: 'TN-GCC',
    policyType: 'grievance_helpline',
    url: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
    publicationDate: null,
    lastVerifiedDate: '2026-12-08',
    coverageStatus: 'verified',
    scopeLimit:
      'External municipal grievance form (leaves Civic Help Setu). Civic Help Setu never submits forms here.',
  },
  {
    id: 'SRC-MH-STATE-001',
    title: 'Aaple Sarkar Grievance Portal',
    issuingAuthority: 'Government of Maharashtra',
    authorityTier: 'state',
    jurisdictionCode: 'MH',
    policyType: 'grievance_helpline',
    url: 'https://aaplesarkar.mahaonline.gov.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-10',
    coverageStatus: 'verified',
    scopeLimit: 'State-level grievance redressal for Maharashtra departments and escalated ULB issues.',
  },
  {
    id: 'SRC-TN-STATE-001',
    title: 'Tamil Nadu CM Cell Portal',
    issuingAuthority: 'Government of Tamil Nadu',
    authorityTier: 'state',
    jurisdictionCode: 'TN',
    policyType: 'grievance_helpline',
    url: 'https://cmcell.tn.gov.in/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-10',
    coverageStatus: 'verified',
    scopeLimit: 'State-level public grievance escalation portal for Tamil Nadu.',
  },
  {
    id: 'SRC-DIST-MISSING-001',
    title: 'District Collectorate / PWD Executive Engineer Directory',
    issuingAuthority: 'District Administration',
    authorityTier: 'district',
    jurisdictionCode: 'IN-DISTRICT',
    policyType: 'grievance_helpline',
    url: null,
    publicationDate: null,
    lastVerifiedDate: null,
    coverageStatus: 'missing',
    scopeLimit:
      'Not bundled: Civic Help Setu does not invent or scrape individual district engineer phonebooks. Confirm directly via your State PWD or District portal.',
  },
  {
    id: 'SRC-INST-PARTIAL-001',
    title: 'Institutional / Campus / Cantonment Road Works Rule',
    issuingAuthority: 'Respective Estate / Facilities Office',
    authorityTier: 'institutional',
    jurisdictionCode: 'IN-INST',
    policyType: 'permit_procedure_sop',
    url: null,
    publicationDate: null,
    lastVerifiedDate: null,
    coverageStatus: 'partial',
    scopeLimit:
      'Municipal excavation permits generally do not govern internal campus, cantonment, or private industrial estate roads unless formally handed over.',
  },
]);

export const ACCOUNTABILITY_STAGES_DETAIL = Object.freeze([
  {
    id: 'stage_1_permit',
    order: 1,
    title: '1. Permit & Road-Custodian Verification',
    actor: 'Utility Agency & Road Custodian (ULB / PWD / NHAI)',
    whatToVerify:
      'Confirm the road owner, published permit/work-order reference, permitted stretch, utility category, and separate dates for excavation vs. restoration.',
    redFlag: 'Excavation starts with no visible work-order board or with a mismatched road stretch.',
    recordArtifact: 'Permit / trench work-order number and agency notice snapshot.',
  },
  {
    id: 'stage_2_barriers',
    order: 2,
    title: '2. Safety Barriers, Signage & Diversion Notice',
    actor: 'Executing Contractor under Utility / Road Owner Oversight',
    whatToVerify:
      'Check barricades, reflective tape for night visibility, pedestrian walkway clearance, debris stacking away from drains, and traffic diversion notice.',
    redFlag: 'Unbarricaded open trench, missing night reflectors, or blocked accessible footpath.',
    recordArtifact: 'Date-stamped photo (with personal faces/plates avoided) of trench perimeter.',
  },
  {
    id: 'stage_3_excavation',
    order: 3,
    title: '3. Active Excavation Within Permit Window',
    actor: 'Utility Agency (Water / Power / Gas / Telecom / Sewer)',
    whatToVerify:
      'Track whether active digging remains within the original or officially amended `excavationEndDate` and within permitted width/depth corridor.',
    redFlag: 'Digging continues past permit end date with no published amendment/extension.',
    recordArtifact: 'Log date of continued activity and note any amendment reference displayed.',
  },
  {
    id: 'stage_4_backfill',
    order: 4,
    title: '4. Layered Backfilling & Trench Compaction',
    actor: 'Executing Agency / Road Engineering Wing',
    whatToVerify:
      'After pipe/cable laying, trench should be backfilled in compacted layers (not loose mud or construction rubble) to prevent monsoon sinking.',
    redFlag: 'Loose debris dumping, waterlogging inside unfilled trench, or sunken temporary patch.',
    recordArtifact: 'Visual observation note separating excavation completion from backfill completion.',
  },
  {
    id: 'stage_5_restoration',
    order: 5,
    title: '5. Permanent Surface Restoration (Reinstatement)',
    actor: 'Road Owner or Authorized Reinstatement Contractor',
    whatToVerify:
      'Verify permanent resurfacing (bitumen/concrete/paver blocks flush with adjacent carriageway) against the separate `restorationDueDate`.',
    redFlag: 'Uneven patch, broken kerb, missing stormwater grate alignment, or missed restoration deadline.',
    recordArtifact: 'Comparison note showing `restorationDueDate` vs. observed road condition.',
  },
  {
    id: 'stage_6_inspection',
    order: 6,
    title: '6. Joint Inspection & Defect Liability Window',
    actor: 'Municipal / Road Engineer & Utility Representative',
    whatToVerify:
      'Confirm whether a post-restoration inspection or defect liability check is recorded so early cracks or subsidence remain accountable.',
    redFlag: 'Road sinks or cracks soon after resurfacing with ticket marked closed.',
    recordArtifact: 'Grievance / RTI record request reference for inspection note.',
  },
  {
    id: 'stage_7_closure',
    order: 7,
    title: '7. Accountability Sign-Off or External Escalation',
    actor: 'Road Custodian Grievance Cell / State Portal / PIO',
    whatToVerify:
      'A record reaches closure only with documented `completionSignOffDate` matching actual field condition — otherwise escalate externally.',
    redFlag: 'Ticket auto-closed or marked "restored" while trench or depression persists.',
    recordArtifact: 'Summary export for manual filing on official municipal/state portal.',
  },
]);

/**
 * Strictly illustrative demo permit records (synthetic IDs, synthetic wards).
 * NEVER presented as live government permit data.
 */
export const ILLUSTRATIVE_PERMIT_RECORDS = Object.freeze([
  {
    id: 'DEMO-REX-MH-001',
    permitRef: 'DEMO-BMC-TR-2026-104',
    title: 'Illustrative: Underground Water Feeder Replacement (Synthetic Ward)',
    jurisdictionId: 'MH-BMC',
    stateCode: 'MH',
    authorityTier: 'municipal',
    custodianName: 'Municipal Roads Department (Illustrative)',
    utilityTypeId: 'water_supply',
    utilityAgencyLabel: 'Municipal Hydraulic Utility (Illustrative)',
    stretchLabel: 'Synthetic Corridor A — Sector North (120m)',
    dataOrigin: RECORD_ORIGIN_TYPES.ILLUSTRATIVE_DEMO,
    verificationStatus: 'partial',
    stageId: 'stage_5_restoration',
    excavationStartDate: '2026-11-10',
    excavationEndDate: '2026-11-24',
    restorationDueDate: '2026-12-12',
    completionSignOffDate: null,
    lastVerifiedDate: '2026-12-15',
    sourceRefId: 'SRC-BMC-TRENCH-001',
    amendments: [
      {
        version: '1.1.0',
        date: '2026-11-20',
        reason: 'Illustrative 4-day extension noted for valve alignment.',
        previousEndDate: '2026-11-20',
        newEndDate: '2026-11-24',
      },
    ],
    officialSummaryNote:
      'Synthetic demo entry illustrating an excavation completed on time whose permanent reinstatement deadline (2026-12-12) has passed without completion sign-off.',
  },
  {
    id: 'DEMO-REX-TN-002',
    permitRef: 'DEMO-GCC-RC-2026-219',
    title: 'Illustrative: Fiber Optic Duct Crossing (Synthetic Zone)',
    jurisdictionId: 'TN-GCC',
    stateCode: 'TN',
    authorityTier: 'municipal',
    custodianName: 'Municipal Corporation Works Dept (Illustrative)',
    utilityTypeId: 'telecom_fiber',
    utilityAgencyLabel: 'Licensed Telecom Utility (Illustrative)',
    stretchLabel: 'Synthetic Avenue B — Junction East (65m)',
    dataOrigin: RECORD_ORIGIN_TYPES.ILLUSTRATIVE_DEMO,
    verificationStatus: 'conflicting',
    stageId: 'stage_7_closure',
    excavationStartDate: '2026-11-01',
    excavationEndDate: '2026-11-09',
    restorationDueDate: '2026-11-25',
    completionSignOffDate: '2026-11-26',
    lastVerifiedDate: '2026-11-26',
    sourceRefId: 'SRC-GCC-SOP-001',
    amendments: [],
    officialSummaryNote:
      'Synthetic demo entry marked signed off on 2026-11-26, deliberately conflicting with the illustrative field report observing a sunken patch.',
  },
  {
    id: 'DEMO-REX-DL-003',
    permitRef: 'DEMO-MCD-EL-2026-088',
    title: 'Illustrative: Medium-Voltage Cable Fault Trench (Synthetic Zone)',
    jurisdictionId: 'DL-MCD',
    stateCode: 'DL',
    authorityTier: 'utility_agency',
    custodianName: 'Custodian Unconfirmed — MCD vs PWD (Illustrative)',
    utilityTypeId: 'electricity_cable',
    utilityAgencyLabel: 'Power Distribution Utility (Illustrative)',
    stretchLabel: 'Synthetic Link Road C — Block 4 (40m)',
    dataOrigin: RECORD_ORIGIN_TYPES.ILLUSTRATIVE_DEMO,
    verificationStatus: 'stale',
    stageId: 'stage_3_excavation',
    excavationStartDate: '2026-08-12',
    excavationEndDate: '2026-08-22',
    restorationDueDate: '2026-09-10',
    completionSignOffDate: null,
    lastVerifiedDate: '2026-08-25',
    sourceRefId: 'SRC-CPWD-001',
    amendments: [],
    officialSummaryNote:
      'Synthetic demo entry demonstrating stale record status and cross-tier custodian ambiguity (utility notice vs road owner permit).',
  },
]);

/**
 * Strictly illustrative unverified citizen reports (never official determinations).
 */
export const ILLUSTRATIVE_FIELD_REPORTS = Object.freeze([
  {
    id: 'RPT-DEMO-101',
    maskedRef: 'DEMO-BMC-TR-2026-104',
    linkedPermitId: 'DEMO-REX-MH-001',
    jurisdictionId: 'MH-BMC',
    stateCode: 'MH',
    utilityTypeId: 'water_supply',
    reportedStageId: 'stage_4_backfill',
    observedDate: '2026-12-20',
    barriersPresent: false,
    surfaceCondition: 'Unsealed compacted gravel patch; uneven edge near crossing.',
    summary:
      'Illustrative citizen observation: trench backfilled but permanent bitumen resurfacing is still pending 8 days past demo restoration due date.',
    dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
    verificationStatus: 'unverified',
  },
  {
    id: 'RPT-DEMO-102',
    maskedRef: 'DEMO-GCC-RC-2026-219',
    linkedPermitId: 'DEMO-REX-TN-002',
    jurisdictionId: 'TN-GCC',
    stateCode: 'TN',
    utilityTypeId: 'telecom_fiber',
    reportedStageId: 'stage_5_restoration',
    observedDate: '2026-12-18',
    barriersPresent: false,
    surfaceCondition: 'Patch subsided by approx 5cm along crossing edge.',
    summary:
      'Illustrative citizen observation contradicting demo closure sign-off: visible depression remains on carriageway.',
    dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
    verificationStatus: 'unverified',
  },
  {
    id: 'RPT-DEMO-103',
    maskedRef: 'LOCAL-UNMATCHED-XX77',
    linkedPermitId: null,
    jurisdictionId: 'KA-BBMP',
    stateCode: 'KA',
    utilityTypeId: 'unknown_utility',
    reportedStageId: 'stage_2_barriers',
    observedDate: '2026-12-27',
    barriersPresent: false,
    surfaceCondition: 'Open trench without visible permit number or utility board.',
    summary:
      'Illustrative unverified report with no matching permit record and missing night barricades.',
    dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
    verificationStatus: 'unverified',
  },
]);

export const DOCUMENT_CHECKLIST = Object.freeze([
  {
    id: 'doc_custodian',
    label: 'Confirm road custodian (Municipal vs State PWD vs NHAI vs Institutional)',
    why: 'Prevents misrouted complaints and wrong-tier RTI requests.',
  },
  {
    id: 'doc_permit_ref',
    label: 'Record masked permit / work-order number displayed at site (or note absence)',
    why: 'Links your field observation to the right public record without exposing personal data.',
  },
  {
    id: 'doc_separate_dates',
    label: 'Note excavation end date separately from restoration deadline',
    why: 'A trench closed for digging can still be overdue for permanent road resurfacing.',
  },
  {
    id: 'doc_barriers',
    label: 'Document safety barriers, reflective tape, and footpath accessibility',
    why: 'Creates a clear hazard accountability record for urgent public-safety routing.',
  },
  {
    id: 'doc_redact',
    label: 'Remove personal faces, vehicle plates, phone numbers, and exact home addresses',
    why: 'Follows data-minimization rules before exporting or filing externally.',
  },
  {
    id: 'doc_external_receipt',
    label: 'Save the official portal acknowledgement receipt outside this browser tool',
    why: 'Civic Help Setu never submits applications or keeps government case copies.',
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Road Cut / Excavation Permit',
    definition:
      'Authorization issued by the road-owning custodian (e.g., ULB, PWD, NHAI) allowing a utility agency to open a road stretch for laying or repairing infrastructure.',
  },
  {
    term: 'Reinstatement / Permanent Restoration',
    definition:
      'Full resurfacing of the excavated trench back to safe structural and level standards — distinct from temporary mud or gravel backfilling.',
  },
  {
    term: 'Defect Liability Period (DLP)',
    definition:
      'Post-restoration window during which the executing agency or contractor remains responsible for fixing sinking, cracking, or potholes on the restored patch.',
  },
  {
    term: 'Illustrative Demo vs. Unverified Report vs. Official Reference',
    definition:
      'Official references point to verified .gov.in/.nic.in publications; illustrative demos show synthetic example permits; unverified reports are citizen observations that require official verification.',
  },
  {
    term: 'Data Freshness & Uncertainty State',
    definition:
      'Labels (`verified`, `review_due_soon`, `stale`, `partial`, `missing`, `conflicting`, `unsupported`) showing how recently a source was checked and what limits apply.',
  },
]);
