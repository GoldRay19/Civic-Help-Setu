/**
 * @file catalog.js
 * @description Configurable domain catalog for Issue #7494:
 * Rural Public Works Social Audit Document Explorer.
 *
 * All sample work packets are strictly labeled as illustrative examples
 * (never presented as live government records or verified findings).
 * All official source URLs are genuine HTTPS .gov.in / .nic.in portals.
 */

import {
  CATALOG_RULE_VERSION,
  PROVENANCE_TYPES,
  SCHEMA_VERSION,
} from './schema.js';

export const CATALOG_METADATA = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  ruleVersion: CATALOG_RULE_VERSION,
  catalogReviewedOn: '2026-12-20',
  disclaimer:
    'Informational civic explorer using illustrative sample document packets and publicly listed official portal references. Not an official government portal, audit determination, or legal advice.',
  coverageNote:
    'State/UT rules below cover 8 representative rural governance contexts plus an explicit unverified fallback for states/UTs awaiting source confirmation.',
});

export const SCHEMES = Object.freeze([
  {
    id: 'mgnrega_works',
    name: 'MGNREGA Rural Public Works',
    shortName: 'MGNREGA',
    primaryMinistry: 'Ministry of Rural Development (DoRD)',
    auditMandate:
      'Mandatory periodic Gram Sabha social audit under Auditing of Schemes Rules, 2011; public disclosure of muster rolls, MBs, bills, and ATRs.',
    officialPortalUrl: 'https://nrega.nic.in/',
    reviewState: 'catalog_reviewed',
  },
  {
    id: 'pmgsy_roads',
    name: 'PMGSY Rural Connectivity Roads',
    shortName: 'PMGSY',
    primaryMinistry: 'Ministry of Rural Development / NRIDA',
    auditMandate:
      'Quality monitoring (SQM/NQM) & public disclosure of road sanctions, contract packages, and maintenance notices via OMMAS.',
    officialPortalUrl: 'https://omms.nic.in/',
    reviewState: 'catalog_reviewed',
  },
  {
    id: 'fc_gp_works',
    name: 'Finance Commission GP Development Works',
    shortName: '15th FC / GPDP',
    primaryMinistry: 'Ministry of Panchayati Raj (MoPR)',
    auditMandate:
      'Gram Panchayat Development Plan (GPDP) works, vouchers, and local-body audit observations published on eGramSwaraj & AuditOnline.',
    officialPortalUrl: 'https://egramswaraj.gov.in/',
    reviewState: 'catalog_reviewed',
  },
  {
    id: 'sbm_g_drainage',
    name: 'SBM-G Rural Sanitation & Greywater Works',
    shortName: 'SBM-G',
    primaryMinistry: 'Department of Drinking Water and Sanitation',
    auditMandate:
      'Community asset works (soak pits, drainage, waste sheds) — social audit coverage varies by state; verify local circular.',
    officialPortalUrl: 'https://swachhbharatmission.ddws.gov.in/',
    reviewState: 'needs_verification',
  },
]);

export const DOCUMENT_TYPES = Object.freeze([
  {
    id: 'gram_sabha_resolution',
    title: 'Gram Sabha Work Resolution / Shelf of Works',
    stageId: 'pre_audit',
    mandatoryFor: ['mgnrega_works', 'fc_gp_works', 'sbm_g_drainage'],
    whatToCheck: [
      'Date of Gram Sabha meeting and whether work title matches the sanctioned work code.',
      'Whether location/habitation matches the site where physical work took place.',
    ],
    privacyNote: 'Do not upload attendance sheets containing signatures, phone numbers, or Aadhaar IDs.',
  },
  {
    id: 'technical_sanction',
    title: 'Administrative Approval & Technical Sanction (AS/TS)',
    stageId: 'pre_audit',
    mandatoryFor: ['mgnrega_works', 'pmgsy_roads', 'fc_gp_works', 'sbm_g_drainage'],
    whatToCheck: [
      'Sanctioned cost ceiling, wage-to-material ratio (where applicable), and approved quantities.',
      'Approved start/completion window compared against actual expenditure dates.',
    ],
    privacyNote: 'Focus on aggregate approved cost and scope; ignore personal signatures.',
  },
  {
    id: 'muster_roll_summary',
    title: 'Muster Roll Summary (Anonymised Counts)',
    stageId: 'field_verification',
    mandatoryFor: ['mgnrega_works'],
    whatToCheck: [
      'Muster roll period falls inside the sanctioned work execution window.',
      'Person-days claimed align with physical work progress recorded in the Measurement Book.',
    ],
    privacyNote: 'Never copy worker names, job card numbers, or bank account digits into local notes.',
  },
  {
    id: 'measurement_book',
    title: 'Measurement Book (MB) Extract',
    stageId: 'field_verification',
    mandatoryFor: ['mgnrega_works', 'pmgsy_roads', 'fc_gp_works', 'sbm_g_drainage'],
    whatToCheck: [
      'Length, width, depth, or volume measured matches observed on-site asset dimensions.',
      'Measured cumulative value aligns with billed/paid expenditure summaries.',
    ],
    privacyNote: 'Record only structural measurements and dates, not engineer phone numbers.',
  },
  {
    id: 'material_bills',
    title: 'Material, Equipment & Vendor Bill Summary',
    stageId: 'field_verification',
    mandatoryFor: ['mgnrega_works', 'pmgsy_roads', 'fc_gp_works'],
    whatToCheck: [
      'Aggregate billed amount compared to Technical Sanction material estimate.',
      'Invoice dates fall after work start order and before closure certificate.',
    ],
    privacyNote: 'Keep notes focused on bill totals and dates; omit personal vendor contact data.',
  },
  {
    id: 'asset_geotag_summary',
    title: 'Asset Stage Photo / Geo-Tag Summary',
    stageId: 'field_verification',
    mandatoryFor: ['mgnrega_works', 'pmgsy_roads', 'sbm_g_drainage'],
    whatToCheck: [
      'Before, during, and after stage photo dates are present and consistent.',
      'Work-site citizen information board is visible in documentation.',
    ],
    privacyNote: 'Strip or avoid exact 5+ decimal GPS coordinates pointing to private homes.',
  },
  {
    id: 'social_audit_report',
    title: 'Gram Sabha Social Audit Report & Readout Minutes',
    stageId: 'gram_sabha_readout',
    mandatoryFor: ['mgnrega_works', 'fc_gp_works'],
    whatToCheck: [
      'Independent audit team findings recorded separately from implementing agency reply.',
      'Whether public readout occurred at a notified Gram Sabha with quorum notes.',
    ],
    privacyNote: 'Do not enter named allegations against individuals; cite issue categories only.',
  },
  {
    id: 'action_taken_report',
    title: 'Action Taken Report (ATR) & Recovery Status',
    stageId: 'atr_followup',
    mandatoryFor: ['mgnrega_works', 'fc_gp_works'],
    whatToCheck: [
      'Each finding has a recorded status (pending, complied, recovery ordered, or disputed).',
      'Check if documentary proof of rectification or deposit is referenced.',
    ],
    privacyNote: 'Reference masked finding IDs only.',
  },
  {
    id: 'audit_closure_order',
    title: 'Independent Closure / AuditOnline Observation Memo',
    stageId: 'closure_appeal',
    mandatoryFor: ['fc_gp_works', 'pmgsy_roads'],
    whatToCheck: [
      'Distinguish provisional reply from formal independent audit closure.',
      'Note whether unresolved observations remain escalated to district/state review.',
    ],
    privacyNote: 'Use masked reference codes when saving offline notes.',
  },
]);

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'pre_audit',
    order: 1,
    title: '1. Pre-Audit Document Disclosure',
    purpose:
      'Confirm the approved shelf of works, Gram Sabha resolution, and Administrative/Technical Sanctions before field checks.',
    responsibleTier: 'gram_panchayat',
    citizenActions: [
      'Verify whether the work code and approved scope appear on the public portal.',
      'Flag any missing AS/TS or resolution document as unavailable — do not assume non-existence.',
    ],
  },
  {
    id: 'field_verification',
    order: 2,
    title: '2. Execution Records & Field Check',
    purpose:
      'Compare muster roll totals, MB extracts, material bills, and asset stage photos for timeline or cost inconsistencies.',
    responsibleTier: 'block',
    citizenActions: [
      'Cross-check dates across muster rolls, bills, and the sanctioned execution window.',
      'Separate personal observations (unverified community notes) from official documents.',
    ],
  },
  {
    id: 'gram_sabha_readout',
    order: 3,
    title: '3. Gram Sabha Public Readout',
    purpose:
      'Read out draft audit findings publicly so villagers and implementing desks can record clarifications transparently.',
    responsibleTier: 'state',
    citizenActions: [
      'Check notice timing and whether minutes capture unresolved disagreements.',
      'Keep private beneficiary names and sensitive IDs out of shared notes.',
    ],
  },
  {
    id: 'atr_followup',
    order: 4,
    title: '4. Action Taken Report (ATR) & Rectification',
    purpose:
      'Track corrective steps, missing-document submissions, or recovery proceedings initiated after the readout.',
    responsibleTier: 'district',
    citizenActions: [
      'Check whether an ATR links to concrete evidence rather than a one-line closure remark.',
      'Note when portal records conflict or remain overdue past state timelines.',
    ],
  },
  {
    id: 'closure_appeal',
    order: 5,
    title: '5. Independent Closure or Grievance Escalation',
    purpose:
      'Confirm formal closure by the competent authority or route unresolved issues via RTI, Ombudsperson, or CPGRAMS.',
    responsibleTier: 'central',
    citizenActions: [
      'Use official redress channels or legal aid if safety/retaliation concerns arise.',
      'Re-verify current portal rules before citing deadlines.',
    ],
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    code: 'TN',
    name: 'Tamil Nadu',
    status: 'verified_partial',
    sauName: 'Social Audit Society of Tamil Nadu (SASTA)',
    auditCadenceNote:
      'Periodic village-level social audit cycles published through NREGASoft; verify latest district calendar directly.',
    rtiNote: 'Tamil Nadu RTI rules apply; confirm current fee/portal instructions on the state portal.',
    portalHostLabel: 'mnregaweb4.nic.in / tn.gov.in',
    officialUrl: 'https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng',
    lastVerifiedDate: '2026-11-18',
    uncertaintyNote: 'PMGSY and SBM-G local-body social audit cadence varies by district; verify locally.',
  },
  {
    code: 'KA',
    name: 'Karnataka',
    status: 'verified_partial',
    sauName: 'Social Audit Unit — RDPR Karnataka',
    auditCadenceNote:
      'State RDPR coordinates Gram Panchayat social audit calendars alongside eGramSwaraj/Panchatantra disclosures.',
    rtiNote: 'Karnataka RTI channels apply to GP/TP/ZP records; verify current application desk.',
    portalHostLabel: 'rdpr.karnataka.gov.in',
    officialUrl: 'https://rdpr.karnataka.gov.in/',
    lastVerifiedDate: '2026-10-25',
    uncertaintyNote: 'Exact ATR review window circulars should be confirmed on the latest RDPR notification.',
  },
  {
    code: 'TG',
    name: 'Telangana',
    status: 'verified_partial',
    sauName: 'Society for Social Audit, Accountability & Transparency (SSAAT)',
    auditCadenceNote:
      'Dedicated social audit society coordinates public hearings; verify latest cycle schedule on official portal.',
    rtiNote: 'Confirm state RTI public authority designation at Mandal/District level.',
    portalHostLabel: 'mnregaweb4.nic.in / telangana.gov.in',
    officialUrl: 'https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng',
    lastVerifiedDate: '2026-08-12',
    uncertaintyNote: 'Verification is aging (>90 days); re-confirm current portal URL and circular.',
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    status: 'verified_partial',
    sauName: 'Jharkhand State Social Audit Unit (JSSAU)',
    auditCadenceNote:
      'District/block social audit calendars and ATR tracking reflected via national MIS and state RD disclosures.',
    rtiNote: 'Verify current Jharkhand RTI online/offline filing guidance.',
    portalHostLabel: 'jharkhand.gov.in',
    officialUrl: 'https://jharkhand.gov.in/',
    lastVerifiedDate: '2026-05-14',
    uncertaintyNote: 'Source snapshot is stale (>180 days); do not treat cycle dates as current without checking.',
  },
  {
    code: 'KL',
    name: 'Kerala',
    status: 'verified_partial',
    sauName: 'Social Audit Society Kerala (SASK)',
    auditCadenceNote:
      'Gram Sabha social audits integrated with local self-government oversight; check SASK portal for active schedules.',
    rtiNote: 'LSGD offices provide record access per Kerala RTI procedures.',
    portalHostLabel: 'socialaudit.kerala.gov.in',
    officialUrl: 'https://www.socialaudit.kerala.gov.in/',
    lastVerifiedDate: '2026-11-30',
    uncertaintyNote: 'Scheme-specific extensions beyond MGNREGA require state circular verification.',
  },
  {
    code: 'OD',
    name: 'Odisha',
    status: 'verified_partial',
    sauName: 'Odisha Society for Social Audit, Accountability & Transparency (OSSAAT)',
    auditCadenceNote:
      'Panchayati Raj & Drinking Water Dept oversees local-body audit disclosures and social audit follow-up.',
    rtiNote: 'Check Odisha RTI portal/office guidance before filing record requests.',
    portalHostLabel: 'pr.odisha.gov.in',
    officialUrl: 'https://pr.odisha.gov.in/',
    lastVerifiedDate: '2026-11-05',
    uncertaintyNote: 'District-level recovery orders are not centrally mirrored in real time.',
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    status: 'verified_partial',
    sauName: 'Directorate of Social Audit & Rural Development, Rajasthan',
    auditCadenceNote:
      'State social audit and transparency portals vary across schemes; verify current GP display status.',
    rtiNote: 'Check Rajasthan RTI rules for inspection of measurement books and muster copies.',
    portalHostLabel: 'rajasthan.gov.in',
    officialUrl: 'https://rajasthan.gov.in/',
    lastVerifiedDate: '2026-09-20',
    uncertaintyNote: 'Some historical ward/GP portals carry inconsistent status flags.',
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    status: 'verified_partial',
    sauName: 'Social Audit Directorate / Rural Development Department, Maharashtra',
    auditCadenceNote:
      'Social audit disclosures linked to NREGASoft and state rural development channels.',
    rtiNote: 'Confirm PIO designation at Gram Panchayat / Panchayat Samiti level.',
    portalHostLabel: 'maharashtra.gov.in',
    officialUrl: 'https://maharashtra.gov.in/',
    lastVerifiedDate: '2026-06-02',
    uncertaintyNote: 'Snapshot is stale (>180 days); confirm latest GR/circular before relying on timelines.',
  },
  {
    code: 'OTHER',
    name: 'Other State / UT (Unverified Fallback)',
    status: 'pending_state_confirmation',
    sauName: 'State/UT Social Audit Unit — Not Yet Verified in Catalog',
    auditCadenceNote:
      'State-specific social audit calendars, fees, and escalation SLAs are not confirmed in this catalog yet.',
    rtiNote:
      'Confirm the designated Public Information Officer (PIO) and state RTI fee/rules on the official state government website.',
    portalHostLabel: 'nrega.nic.in (National Reference)',
    officialUrl: 'https://nrega.nic.in/',
    lastVerifiedDate: null,
    uncertaintyNote:
      'Do not treat central summaries as confirmed local rules for this State/UT. Check the official state RD/Panchayat portal.',
  },
]);

export const AUTHORITY_MATRIX = Object.freeze([
  {
    tier: 'central',
    office: 'Ministry of Rural Development (DoRD) / MoPR / DDWS',
    mandate: 'National scheme rules, NREGASoft, OMMAS, eGramSwaraj, AuditOnline standards.',
    documentsOwned: ['National MIS aggregates', 'Model Social Audit Guidelines', 'OMMAS SQM/NQM frameworks'],
    officialUrl: 'https://dord.gov.in/',
    escalationNote: 'Policy/systemic portal issues may be logged via CPGRAMS (pgportal.gov.in).',
  },
  {
    tier: 'state',
    office: 'State / UT Social Audit Unit (SAU) & RD Department',
    mandate: 'Independent facilitation of social audits, resource person training, state audit calendars.',
    documentsOwned: ['Annual social audit calendar', 'State SAU summary reports', 'State ATR circulars'],
    officialUrl: 'https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng',
    escalationNote: 'Contact the state SAU directory for missing audit schedules or unresolved systemic gaps.',
  },
  {
    tier: 'district',
    office: 'District Programme Coordinator (DPC) / Collector & Ombudsperson',
    mandate: 'ATR review, independent Ombudsperson inquiry for MGNREGA complaints, recovery oversight.',
    documentsOwned: ['ATR compliance register', 'District inspection notes', 'Ombudsperson award summaries'],
    officialUrl: 'https://pgportal.gov.in/',
    escalationNote: 'Confirm whether your district has an active notified Ombudsperson before filing.',
  },
  {
    tier: 'block',
    office: 'Block / Mandal / Taluk Programme Officer & Junior Engineer',
    mandate: 'Technical sanction records, MB recording, material bill verification, work execution support.',
    documentsOwned: ['Technical Sanctions (AS/TS)', 'Measurement Book (MB)', 'Material & vendor bill files'],
    officialUrl: 'https://egramswaraj.gov.in/',
    escalationNote: 'First statutory desk for inspection/copy requests of work measurement records.',
  },
  {
    tier: 'gram_panchayat',
    office: 'Gram Panchayat Office & Gram Sabha',
    mandate: 'Work shelf approval, local display boards, hosting Gram Sabha public readout.',
    documentsOwned: ['Gram Sabha resolutions', 'GP work registers', 'Local social audit readout minutes'],
    officialUrl: 'https://panchayat.gov.in/',
    escalationNote: 'Citizens may inspect publicly displayed works records during notified office hours.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-nregasoft-sa',
    title: 'NREGASoft Social Audit Reports Portal',
    authority: 'Ministry of Rural Development (DoRD)',
    tier: 'central',
    geography: 'All States / UTs',
    ruleVersion: '2026.12-r1',
    sourceUrl: 'https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng',
    lastVerifiedDate: '2026-12-10',
    declaredStatus: 'verified',
    notes: 'Primary national portal publishing state-wise social audit schedules and summaries.',
  },
  {
    id: 'src-egramswaraj',
    title: 'eGramSwaraj — GPDP & Works Disclosure',
    authority: 'Ministry of Panchayati Raj (MoPR)',
    tier: 'central',
    geography: 'All States / UTs',
    ruleVersion: '2026.12-r1',
    sourceUrl: 'https://egramswaraj.gov.in/',
    lastVerifiedDate: '2026-11-28',
    declaredStatus: 'verified',
    notes: 'Public portal for Gram Panchayat plans, vouchers, and asset progress.',
  },
  {
    id: 'src-auditonline',
    title: 'AuditOnline — Local Body Audit Observations',
    authority: 'Ministry of Panchayati Raj / CAG Framework',
    tier: 'central',
    geography: 'All States / UTs',
    ruleVersion: '2026.12-r1',
    sourceUrl: 'https://auditonline.gov.in/',
    lastVerifiedDate: '2026-08-20',
    declaredStatus: 'verified',
    notes: 'Aging (>90 days) since last review; re-verify active financial year reports.',
  },
  {
    id: 'src-omms-pmgsy',
    title: 'PMGSY OMMAS Public Works & Quality Portal',
    authority: 'NRIDA / Ministry of Rural Development',
    tier: 'central',
    geography: 'All Rural Road States',
    ruleVersion: '2026.06-r2',
    sourceUrl: 'https://omms.nic.in/',
    lastVerifiedDate: '2026-05-01',
    declaredStatus: 'stale',
    notes: 'Stale (>180 days) verification snapshot; verify latest SQM/NQM module availability.',
  },
  {
    id: 'src-sbm-g',
    title: 'Swachh Bharat Mission (Grameen) Asset Portal',
    authority: 'DDWS / Ministry of Jal Shakti',
    tier: 'central',
    geography: 'All States / UTs',
    ruleVersion: '2026.10-r1',
    sourceUrl: 'https://swachhbharatmission.ddws.gov.in/',
    lastVerifiedDate: '2026-10-15',
    declaredStatus: 'incomplete',
    notes: 'Incomplete metadata: GP-level social audit PDF attachment rules vary by state.',
  },
  {
    id: 'src-state-cross-portal-conflict',
    title: 'District Work Status Cross-Portal Snapshot (Notice)',
    authority: 'State / District MIS Reconciliation',
    tier: 'district',
    geography: 'Select Districts (RJ / MH / JH)',
    ruleVersion: '2026.11-r1',
    sourceUrl: 'https://nrega.nic.in/',
    lastVerifiedDate: '2026-11-12',
    declaredStatus: 'conflicting',
    notes: 'Work completion status occasionally differs between GP vouchers and MIS closure summaries.',
  },
  {
    id: 'src-local-mb-scans',
    title: 'Digitised Measurement Book (MB) Scan Archive',
    authority: 'Block / Taluk Engineering Desks',
    tier: 'block',
    geography: 'Multiple Rural Blocks',
    ruleVersion: '2026.12-r1',
    sourceUrl: null,
    lastVerifiedDate: null,
    declaredStatus: 'unavailable',
    notes: 'Uniform public MB scan URL unavailable; request inspection/certified extract via block office or RTI.',
  },
  {
    id: 'src-rti-online',
    title: 'RTI Online (Central Authorities)',
    authority: 'DoPT, Government of India',
    tier: 'central',
    geography: 'Central Public Authorities Only',
    ruleVersion: '2026.12-r1',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedDate: '2026-12-02',
    declaredStatus: 'verified',
    notes: 'Applies only to central ministries/departments. State/GP works require state RTI channels.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Redressal Portal',
    authority: 'DARPG, Government of India',
    tier: 'central',
    geography: 'National (Central & routed State desks)',
    ruleVersion: '2026.12-r1',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-08',
    declaredStatus: 'verified',
    notes: 'Formal grievance escalation channel for unresolved administrative delays.',
  },
]);

/**
 * Illustrative document packets — strictly fictionalized, privacy-minimized examples
 * demonstrating how the explorer displays provenance, freshness, missing records,
 * and cross-document discrepancies.
 */
export const ILLUSTRATIVE_DOCUMENT_PACKETS = Object.freeze([
  {
    id: 'pkt-tn-checkdam-01',
    maskedWorkRef: 'TN-RD-2026-***14',
    title: 'Illustrative Example: Village Check Dam Desilting & Bund Repair',
    stateCode: 'TN',
    districtLabel: 'Example District A (Illustrative)',
    schemeId: 'mgnrega_works',
    workType: 'water_conservation',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    reviewState: 'catalog_reviewed',
    sourceId: 'src-nregasoft-sa',
    reportedMisStatus: 'completed',
    sanctionedWindow: { start: '2026-01-10', end: '2026-04-30' },
    financials: { sanctionedInr: 480000, measuredInr: 472500, billedInr: 472500 },
    gramSabhaReadoutRecorded: true,
    summary:
      'Complete illustrative packet showing aligned sanction, Measurement Book extract, muster roll summary, and Gram Sabha social audit readout.',
    documents: [
      {
        docTypeId: 'gram_sabha_resolution',
        availability: 'published',
        lastUpdatedDate: '2026-01-05',
        amountInr: null,
        note: 'Shelf of works resolution recorded before start date (illustrative).',
      },
      {
        docTypeId: 'technical_sanction',
        availability: 'published',
        lastUpdatedDate: '2026-01-08',
        amountInr: 480000,
        note: 'AS/TS approved ceiling for earthwork and stone pitching.',
      },
      {
        docTypeId: 'muster_roll_summary',
        availability: 'published',
        lastUpdatedDate: '2026-04-12',
        amountInr: 310000,
        executionStart: '2026-01-15',
        executionEnd: '2026-04-10',
        note: 'Anonymised person-day aggregate within sanctioned window.',
      },
      {
        docTypeId: 'measurement_book',
        availability: 'published',
        lastUpdatedDate: '2026-04-20',
        amountInr: 472500,
        note: 'MB extract dimensions match physical bund repair scope.',
      },
      {
        docTypeId: 'material_bills',
        availability: 'published',
        lastUpdatedDate: '2026-04-22',
        amountInr: 162500,
        note: 'Material invoices dated within work window.',
      },
      {
        docTypeId: 'social_audit_report',
        availability: 'published',
        lastUpdatedDate: '2026-10-18',
        amountInr: null,
        note: 'Public readout recorded; no open discrepancies flagged.',
      },
      {
        docTypeId: 'action_taken_report',
        availability: 'published',
        lastUpdatedDate: '2026-11-15',
        amountInr: null,
        note: 'Closure documentation attached (illustrative).',
      },
    ],
  },
  {
    id: 'pkt-rj-road-02',
    maskedWorkRef: 'RJ-PW-2026-***27',
    title: 'Illustrative Example: Gravel Link Road & Box Culvert',
    stateCode: 'RJ',
    districtLabel: 'Example District B (Illustrative)',
    schemeId: 'pmgsy_roads',
    workType: 'rural_road',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    reviewState: 'conflict_flagged',
    sourceId: 'src-omms-pmgsy',
    reportedMisStatus: 'completed',
    sanctionedWindow: { start: '2026-02-01', end: '2026-05-31' },
    financials: { sanctionedInr: 1200000, measuredInr: 1015000, billedInr: 1245000 },
    gramSabhaReadoutRecorded: false,
    summary:
      'Illustrative conflict case: billed amount exceeds both the MB extract and sanctioned estimate, while MIS marks the work completed without a recorded Gram Sabha readout.',
    documents: [
      {
        docTypeId: 'technical_sanction',
        availability: 'published',
        lastUpdatedDate: '2026-01-24',
        amountInr: 1200000,
        note: 'Original approved estimate for gravel compaction and culvert.',
      },
      {
        docTypeId: 'measurement_book',
        availability: 'conflicting',
        lastUpdatedDate: '2026-05-12',
        amountInr: 1015000,
        note: 'Published MB extract shows lower compacted stretch than final bill summary.',
      },
      {
        docTypeId: 'material_bills',
        availability: 'conflicting',
        lastUpdatedDate: '2026-06-18',
        amountInr: 1245000,
        executionStart: '2026-02-10',
        executionEnd: '2026-06-15',
        note: 'Final invoice date extends beyond sanctioned end date (illustrative).',
      },
      {
        docTypeId: 'asset_geotag_summary',
        availability: 'missing',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'After-stage photo summary not attached on public snapshot.',
      },
      {
        docTypeId: 'audit_closure_order',
        availability: 'unavailable',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'Formal closure memo unavailable; verify with block/district desk.',
      },
    ],
  },
  {
    id: 'pkt-ka-drain-03',
    maskedWorkRef: 'KA-GP-2026-***09',
    title: 'Illustrative Example: Greywater Drainage & Soak Pit Cluster',
    stateCode: 'KA',
    districtLabel: 'Example District C (Illustrative)',
    schemeId: 'fc_gp_works',
    workType: 'drainage_sanitation',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    reviewState: 'needs_verification',
    sourceId: 'src-egramswaraj',
    reportedMisStatus: 'in_progress',
    sanctionedWindow: { start: '2026-03-01', end: '2026-07-31' },
    financials: { sanctionedInr: 350000, measuredInr: 220000, billedInr: 220000 },
    gramSabhaReadoutRecorded: false,
    summary:
      'Illustrative partial-disclosure packet: GP resolution and sanction exist, but Gram Sabha social audit minutes and full MB scan are not yet published.',
    documents: [
      {
        docTypeId: 'gram_sabha_resolution',
        availability: 'published',
        lastUpdatedDate: '2026-02-18',
        amountInr: null,
        note: 'Approved in GPDP annual plan (illustrative).',
      },
      {
        docTypeId: 'technical_sanction',
        availability: 'published',
        lastUpdatedDate: '2026-02-26',
        amountInr: 350000,
        note: 'Sanctioned cost for lined drain and 6 soak pits.',
      },
      {
        docTypeId: 'measurement_book',
        availability: 'partial',
        lastUpdatedDate: '2026-06-14',
        amountInr: 220000,
        note: 'First running bill extract visible; second stage measurement pending.',
      },
      {
        docTypeId: 'social_audit_report',
        availability: 'missing',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'Social audit cycle not yet published for this work.',
      },
    ],
  },
  {
    id: 'pkt-jh-canal-04',
    maskedWorkRef: 'JH-SA-2026-***41',
    title: 'Illustrative Example: Minor Irrigation Field Channel Desilting',
    stateCode: 'JH',
    districtLabel: 'Example District D (Illustrative)',
    schemeId: 'mgnrega_works',
    workType: 'irrigation_channel',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    reviewState: 'conflict_flagged',
    sourceId: 'src-state-cross-portal-conflict',
    reportedMisStatus: 'completed',
    sanctionedWindow: { start: '2026-01-20', end: '2026-04-15' },
    financials: { sanctionedInr: 260000, measuredInr: null, billedInr: 258000 },
    gramSabhaReadoutRecorded: true,
    summary:
      'Illustrative stale & incomplete MB case: muster roll dates fall outside the sanctioned window and MB extract value is unavailable while full payment is shown.',
    documents: [
      {
        docTypeId: 'gram_sabha_resolution',
        availability: 'published',
        lastUpdatedDate: '2026-01-09',
        amountInr: null,
        note: 'Work approved in Gram Sabha resolution (illustrative).',
      },
      {
        docTypeId: 'technical_sanction',
        availability: 'published',
        lastUpdatedDate: '2026-01-16',
        amountInr: 260000,
        note: 'Approved channel length and earthwork ceiling.',
      },
      {
        docTypeId: 'muster_roll_summary',
        availability: 'conflicting',
        lastUpdatedDate: '2026-05-09',
        amountInr: 258000,
        executionStart: '2026-01-12',
        executionEnd: '2026-05-02',
        note: 'Muster roll start precedes sanction and end exceeds window.',
      },
      {
        docTypeId: 'measurement_book',
        availability: 'unavailable',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'Digitised MB extract unavailable in public archive.',
      },
      {
        docTypeId: 'social_audit_report',
        availability: 'published',
        lastUpdatedDate: '2026-05-14',
        amountInr: null,
        note: 'Gram Sabha flagged missing MB verification; snapshot is >180 days old.',
      },
      {
        docTypeId: 'action_taken_report',
        availability: 'missing',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'ATR submission not reflected on public snapshot.',
      },
    ],
  },
  {
    id: 'pkt-kl-building-05',
    maskedWorkRef: 'KL-GP-2026-***18',
    title: 'Illustrative Example: Anganwadi Roof Repair & Ramp Access',
    stateCode: 'KL',
    districtLabel: 'Example District E (Illustrative)',
    schemeId: 'fc_gp_works',
    workType: 'public_building',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    reviewState: 'catalog_reviewed',
    sourceId: 'src-auditonline',
    reportedMisStatus: 'completed',
    sanctionedWindow: { start: '2026-02-15', end: '2026-05-30' },
    financials: { sanctionedInr: 410000, measuredInr: 405000, billedInr: 405000 },
    gramSabhaReadoutRecorded: true,
    summary:
      'Illustrative public-building repair packet with aligned figures and AuditOnline observation memo marked aging for re-verification.',
    documents: [
      {
        docTypeId: 'gram_sabha_resolution',
        availability: 'published',
        lastUpdatedDate: '2026-02-01',
        amountInr: null,
        note: 'Prioritised accessibility ramp repair in Gram Sabha plan.',
      },
      {
        docTypeId: 'technical_sanction',
        availability: 'published',
        lastUpdatedDate: '2026-02-12',
        amountInr: 410000,
        note: 'Approved estimate including tactile ramp railing.',
      },
      {
        docTypeId: 'measurement_book',
        availability: 'published',
        lastUpdatedDate: '2026-05-26',
        amountInr: 405000,
        note: 'MB verified against roof area and ramp slope.',
      },
      {
        docTypeId: 'social_audit_report',
        availability: 'published',
        lastUpdatedDate: '2026-08-25',
        amountInr: null,
        note: 'Social audit readout notes aging verification (>90 days).',
      },
      {
        docTypeId: 'audit_closure_order',
        availability: 'published',
        lastUpdatedDate: '2026-09-10',
        amountInr: null,
        note: 'Provisional observation resolved on record (illustrative).',
      },
    ],
  },
  {
    id: 'pkt-other-unavailable-06',
    maskedWorkRef: 'XX-UN-2026-***03',
    title: 'Illustrative Example: Unverified State SBM-G Soak Pit Record',
    stateCode: 'OTHER',
    districtLabel: 'Pending State Confirmation (Illustrative)',
    schemeId: 'sbm_g_drainage',
    workType: 'drainage_sanitation',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    reviewState: 'pending_state_confirmation',
    sourceId: 'src-local-mb-scans',
    reportedMisStatus: 'unknown',
    sanctionedWindow: { start: '2026-04-01', end: '2026-08-31' },
    financials: { sanctionedInr: null, measuredInr: null, billedInr: null },
    gramSabhaReadoutRecorded: false,
    summary:
      'Illustrative unavailable-record case showing how unconfirmed state rules and missing documents are flagged explicitly rather than filled in with guesses.',
    documents: [
      {
        docTypeId: 'technical_sanction',
        availability: 'unavailable',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'Public AS/TS PDF not confirmed for this state portal.',
      },
      {
        docTypeId: 'measurement_book',
        availability: 'unavailable',
        lastUpdatedDate: null,
        amountInr: null,
        note: 'No public MB link verified; use block office or state RTI.',
      },
      {
        docTypeId: 'asset_geotag_summary',
        availability: 'partial',
        lastUpdatedDate: '2026-07-02',
        amountInr: null,
        note: 'Only incomplete mid-stage metadata listed.',
      },
    ],
  },
]);

export const ESCALATION_LINKS = Object.freeze([
  {
    id: 'esc-sa-followup',
    title: 'Social Audit Finding Follow-Up & Corrective Action Register',
    kind: 'internal',
    href: '/learn/social-audit-finding-follow-up-corrective-action-register',
    description: 'Track corrective actions and ATR timelines for confirmed findings (Issue #6952).',
  },
  {
    id: 'esc-rti',
    title: 'RTI Application, Transfer & First Appeal Checklist',
    kind: 'internal',
    href: '/learn/rti-application-transfer-first-appeal-checklist',
    description: 'Prepare a structured Right to Information request for missing MBs, bills, or muster copies.',
  },
  {
    id: 'esc-grievance-routing',
    title: 'Grievance Department Routing Workspace',
    kind: 'internal',
    href: '/grievance-department-routing',
    description: 'Map unresolved rural works complaints to the right public department.',
  },
  {
    id: 'esc-public-works-quality',
    title: 'Public Works Quality Portal',
    kind: 'internal',
    href: '/learn/public-works-quality-portal',
    description: 'Review broader public works quality and inspection guidance.',
  },
  {
    id: 'esc-redaction',
    title: 'Civic Grievance Redaction Assistant',
    kind: 'internal',
    href: '/learn/civic-grievance-redaction-assistant',
    description: 'Remove personal identifiers before sharing public documents.',
  },
  {
    id: 'esc-cpgrams',
    title: 'CPGRAMS Official Grievance Portal',
    kind: 'external',
    href: 'https://pgportal.gov.in/',
    description: 'Official Government of India public grievance portal.',
  },
  {
    id: 'esc-nalsa',
    title: 'NALSA Free Legal Aid Services',
    kind: 'external',
    href: 'https://nalsa.gov.in/',
    description: 'Official legal aid directory for citizens facing barriers or retaliation.',
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Social Audit Unit (SAU)',
    definition:
      'An independent body constituted at State/UT level to facilitate public social audits without interference from the implementing agency.',
  },
  {
    term: 'Muster Roll',
    definition:
      'Attendance and wage-record register for manual labour on a public work. Citizens should check aggregate totals and dates without storing personal worker IDs.',
  },
  {
    term: 'Measurement Book (MB)',
    definition:
      'Official engineering record quantifying physical work executed (length, breadth, depth, volume) used to substantiate bills and payments.',
  },
  {
    term: 'Technical Sanction (TS)',
    definition:
      'Formal engineering approval establishing the estimated quantities, technical design, and cost ceiling for a work before execution begins.',
  },
  {
    term: 'Action Taken Report (ATR)',
    definition:
      'Written response by the implementing/district authority documenting rectification, recovery, or proof against each social audit observation.',
  },
  {
    term: 'Provenance',
    definition:
      'Origin and review status of a record — distinguishing official portal references, illustrative examples, and unverified community observations.',
  },
]);
