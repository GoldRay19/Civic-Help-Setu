/**
 * @file catalog.js
 * @description Public-information reference catalog for the Industrial Hazardous-Waste
 * Authorization and Annual-Return Disclosure Explorer (#3315).
 *
 * Strictly separates verified official regulatory portal references (using real HTTPS
 * .gov.in/.nic.in hosts with explicit null fields where facility-level data is not
 * embedded) from clearly labeled illustrative workflow records. Collects zero private
 * facility security layouts, employee data, or proprietary process secrets.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_RECORD_LABEL = 'Unavailable / Not Published on Linked Official Portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_REGULATORY_HOSTS = Object.freeze([
  'cpcb.nic.in',
  'cpcb.gov.in',
  'moef.gov.in',
  'parivesh.nic.in',
  'mpcb.gov.in',
  'gpcb.gujarat.gov.in',
  'tnpcb.gov.in',
  'kspcb.karnataka.gov.in',
  'dpcc.delhigovt.nic.in',
  'uppcb.up.gov.in',
  'wbpcb.gov.in',
  'ospcboard.odisha.gov.in',
  'greentribunal.gov.in',
  'igod.gov.in',
]);

export const EMERGENCY_CALLOUT = Object.freeze({
  title: 'Immediate Chemical Spill, Fire, or Toxic Exposure Risk? Contact Emergency Services',
  numbers: ['112 (National Emergency)', '101 (Fire & Rescue)', 'Local SPCB Control Room / District Collector'],
  instruction:
    'If you observe active chemical leaks, uncontrolled hazardous fumes, open burning of industrial drums, or acute contamination danger, stay at a safe upwind distance and call 112 immediately. Never enter industrial premises or wait for a portal disclosure lookup during an emergency.',
});

export const DISCLOSURE_VS_COMPLIANCE_RULE =
  'Published hazardous-waste authorizations (Form 2), Form 4 annual returns, and portal listings show only what has been disclosed on paper as of the stated source date. They do NOT establish actual on-site waste storage, containment, manifest compliance, or safe facility operation — and a missing, delayed, or broken portal link is NOT proof of unlawful dumping or non-compliance.';

export const STATUTORY_FRAMEWORK = Object.freeze({
  parentAct: 'Environment (Protection) Act, 1986',
  principalRules: 'Hazardous and Other Wastes (Management and Transboundary Movement) Rules, 2016 (as amended)',
  summary:
    'Administered centrally by MoEF&CC and CPCB, and implemented across states/UTs by State Pollution Control Boards (SPCBs) and Pollution Control Committees (PCCs) under Schedule VII.',
});

/**
 * Authorization categories defined under the HOWM Rules, 2016.
 */
export const AUTHORIZATION_CATEGORIES = Object.freeze([
  {
    id: 'generator_occupier',
    title: 'Generator / Occupier Authorization',
    ruleCitation: 'Rule 6(1)–(2) · Form 1 Application -> Form 2 Certificate',
    typicalValidity: 'Up to 5 years unless suspended or cancelled under Rule 7',
    purpose:
      'Required for any industrial unit generating, collecting, storing, packaging, or handling Schedule I or Schedule II hazardous wastes.',
    whatRecordShows:
      'Permitted waste streams, annual authorized quantities (MT/year), storage capacity, and approved off-site TSDF or recycler destination.',
    whatRecordDoesNotProve:
      'Whether actual generation stayed within limits, whether drums are labelled and stored within the 90-day Rule 8 limit, or whether unuploaded later amendments exist.',
  },
  {
    id: 'recycler_utilizer',
    title: 'Recycler, Pre-Processor, Co-Processor & Utilizer',
    ruleCitation: 'Rule 6 & Rule 9 · CPCB SOPs / Trial-Run Approval',
    typicalValidity: 'Up to 5 years; utilization requires CPCB SOP compliance or prior CPCB approval',
    purpose:
      'Authorizes facilities recovering, recycling, pre-processing, or co-processing hazardous or other wastes as a resource.',
    whatRecordShows:
      'Authorized feed streams, installed processing capacity, applicable CPCB Standard Operating Procedure (SOP), and passbook/quantity ceilings.',
    whatRecordDoesNotProve:
      'Real-time air/effluent control performance during processing, feed-quality verification, or residues sent to final disposal.',
  },
  {
    id: 'tsdf_operator',
    title: 'Common or Captive TSDF Operator (Treatment, Storage & Disposal)',
    ruleCitation: 'Rule 6 & Rule 16 · Form 2 Certificate',
    typicalValidity: 'Up to 5 years with periodic SPCB inspection and monitoring',
    purpose:
      'Authorizes operators of Common Hazardous Waste TSDFs or captive disposal facilities (incineration, secured landfill, stabilization).',
    whatRecordShows:
      'Approved disposal pathways, landfill cell or incinerator capacity, and member-unit acceptance scope.',
    whatRecordDoesNotProve:
      'Daily leachate/stack emission compliance, remaining engineered landfill capacity, or actual stabilization test results for incoming batches.',
  },
  {
    id: 'transporter_manifest',
    title: 'Hazardous-Waste Movement & Manifest System',
    ruleCitation: 'Rule 18 & Rule 19 · Form 10 (7-Copy Manifest)',
    typicalValidity: 'Per consignment movement coupled with motor-vehicle hazardous goods rules',
    purpose:
      'Tracks cradle-to-grave off-site movement from the generator to the authorized transporter and receiving TSDF/recycler.',
    whatRecordShows:
      'Whether a facility discloses an authorized TSDF/transporter tie-up and aggregate off-site dispatch totals in Form 4.',
    whatRecordDoesNotProve:
      'Individual consignment delivery verification, because detailed Form 10 manifests and Form 3 daily logs are generally operational records rather than open public tables.',
  },
  {
    id: 'transboundary_trader',
    title: 'Import / Export (Transboundary Movement)',
    ruleCitation: 'Rules 12–15 & Schedule III (Parts A, B, C)',
    typicalValidity: 'Consignment / permission-specific (MoEF&CC prior informed consent & DGFT)',
    purpose:
      'Regulates cross-border movement of specified recyclable or restricted wastes, coordinated across MoEF&CC, CPCB, DGFT, and Customs/Port authorities.',
    whatRecordShows:
      'Whether Schedule III Part A/B/C permissions or CPCB registration conditions appear on national disclosure portals.',
    whatRecordDoesNotProve:
      'Actual customs clearance inspection, container contamination checks at port, or downstream domestic recycling execution.',
  },
]);

/**
 * Official statutory forms, timelines, and schedules under HOWM Rules, 2016.
 */
export const RECORD_TERMINOLOGY = Object.freeze([
  {
    term: 'Form 1 (Application for Authorisation)',
    citation: 'Rule 6(1)',
    cycleOrDeadline: 'Before commencing hazardous-waste handling or prior to renewal expiry',
    definition:
      'Statutory application submitted by an occupier or operator to the SPCB/PCC detailing manufacturing process, Schedule I/II waste streams, quantity estimates, and disposal plan.',
    publicAvailability: 'Usually internal portal docket metadata; final grant terms appear in Form 2.',
  },
  {
    term: 'Form 2 (Grant / Renewal / Amendment of Authorisation)',
    citation: 'Rule 6(2)',
    cycleOrDeadline: 'Issued by SPCB/PCC; normally valid up to 5 years',
    definition:
      'Official certificate setting binding conditions, permitted waste categories, annual quantities, storage safeguards, and authorized TSDF/recycler linkage.',
    publicAvailability: 'Published on select SPCB OCMMS/public disclosure portals or obtainable via RTI/inspection.',
  },
  {
    term: 'Form 3 (Internal Facility Record / Register)',
    citation: 'Rule 20(1)',
    cycleOrDeadline: 'Maintained continuously on-site by generator/operator',
    definition:
      'Running log of waste generated, stored, treated, recycled, or dispatched, cross-checked by inspectors against Form 10 manifests.',
    publicAvailability: 'Operational facility register; not typically published online as raw daily logs.',
  },
  {
    term: 'Form 4 (Annual Return)',
    citation: 'Rule 20(2)',
    cycleOrDeadline: 'Due on or before 30th June each year (covering 1 April – 31 March)',
    definition:
      'Annual statutory return filed with the SPCB/PCC summarizing opening balance, waste generated, quantity dispatched to TSDF/recyclers, in-house utilization, and closing stock.',
    publicAvailability: 'Published in SPCB annual inventories, CPCB national summaries, or state OCMMS disclosure portals.',
  },
  {
    term: 'Form 10 (7-Copy Hazardous Waste Manifest)',
    citation: 'Rule 19',
    cycleOrDeadline: 'Executed for every off-site waste transport consignment',
    definition:
      'Seven colour-coded consignment copies routed among sender (generator), transporter, receiver (TSDF/recycler), and the respective SPCBs to prevent unrecorded diversion.',
    publicAvailability: 'Summary manifest counts may appear in SPCB reports; individual manifests are rarely public online.',
  },
  {
    term: '90-Day Storage Limit (Rule 8)',
    citation: 'Rule 8',
    cycleOrDeadline: '90 days max on-site (extendable to 180 days by SPCB in specified cases)',
    definition:
      'Occupiers may store hazardous waste on-site up to 90 days; SPCBs may extend to 180 days for small generators (up to 10 TPA), hilly areas, or regions without a TSDF.',
    publicAvailability: 'Storage compliance cannot be verified from a Form 2 PDF alone; requires physical inspection.',
  },
  {
    term: 'Schedules I, II, III & VII',
    citation: 'Schedules I, II, III & VII',
    cycleOrDeadline: 'Statutory classification & authority matrix',
    definition:
      'Schedule I lists hazardous wastes by industrial process; Schedule II sets constituent concentration limits; Schedule III governs imports/exports; Schedule VII assigns duties across MoEF&CC, CPCB, SPCBs/PCCs, Customs, and DGFT.',
    publicAvailability: 'Full rule text and schedules are published by MoEF&CC and CPCB.',
  },
  {
    term: 'Consent to Operate (CTO) vs. HW Authorisation',
    citation: 'Water Act 1974 / Air Act 1981 vs. HOWM Rules 2016',
    cycleOrDeadline: 'Separate statutory instruments (even when bundled in OCMMS)',
    definition:
      'CTO regulates water effluent and air emissions; Hazardous-Waste Authorisation (Form 2) regulates hazardous-waste streams. One valid certificate does not automatically mean the other is current.',
    publicAvailability: 'Many state boards display CTO and HW Authorisation under separate tabs or order numbers.',
  },
]);

/**
 * Explicit boundary matrix separating published records from physical on-site compliance.
 */
export const DISCLOSURE_VS_COMPLIANCE_MATRIX = Object.freeze([
  {
    dimension: 'Form 2 Authorization Status',
    disclosedRecordShows: 'Whether SPCB/PCC issued a Form 2 grant, renewal, or amendment up to the stated validity date.',
    notProvenOnSite: 'Whether the unit actually operates within authorized capacities, maintains impermeability/bunding, or has an unuploaded show-cause/closure order.',
    verificationRoute: 'Cross-check latest amendment/corrigendum and confirm current status with the SPCB Regional Office.',
  },
  {
    dimension: 'Form 4 Annual Return Quantities',
    disclosedRecordShows: 'Self-reported annual totals (1 April–31 March, due 30 June) of waste generated, recycled, disposed, and stored.',
    notProvenOnSite: 'Whether weighbridge slips, Form 3 logs, and Form 10 manifests match the declared figures or whether waste was stored past 90 days.',
    verificationRoute: 'Compare Form 4 totals against authorized Form 2 limits and request SPCB inspection reconciliation.',
  },
  {
    dimension: 'Missing or Delayed Portal Entry',
    disclosedRecordShows: 'Only that a record is not indexed or uploaded on the linked public webpage as of the verification date.',
    notProvenOnSite: 'Does NOT prove unauthorized operation, illegal dumping, or failure to file Form 4 — portals often lag or publish PDFs offline.',
    verificationRoute: 'Enquire with the SPCB Hazardous Waste Cell or file a neutral RTI inspection request for the period.',
  },
  {
    dimension: 'Broken or Archived Document Link',
    disclosedRecordShows: 'A migrated state portal URL, renamed PDF path, or temporary gateway outage (HTTP 404/503).',
    notProvenOnSite: 'Does NOT indicate revocation or non-compliance by the facility.',
    verificationRoute: 'Log a broken-link report in this guide and verify via the parent SPCB portal or District Directory.',
  },
]);

/**
 * Official regulatory contact points and public record portals by jurisdiction.
 */
export const JURISDICTION_CONTACTS = Object.freeze([
  {
    id: 'central_cpcb',
    name: 'Central — CPCB & MoEF&CC (National)',
    stateOrScope: 'All India (Central Policy & National Oversight)',
    authorityName: 'Central Pollution Control Board (CPCB) / MoEF&CC',
    competentDivision: 'Hazardous Waste Management Division (CPCB) / HSMD (MoEF&CC)',
    portalName: 'CPCB Hazardous Waste Rules & Guidelines Portal',
    portalUrl: 'https://cpcb.nic.in/hazardous-waste/',
    directoryUrl: 'https://cpcb.gov.in/spcbs-pccs',
    secondaryUrls: [
      { label: 'MoEF&CC Official Portal', url: 'https://moef.gov.in/' },
      { label: 'PARIVESH Single-Window Environmental Portal', url: 'https://parivesh.nic.in/' },
      { label: 'National Green Tribunal (NGT)', url: 'https://www.greentribunal.gov.in/' },
    ],
    whereToLocateRecords:
      'CPCB publishes national hazardous-waste inventories, Rule 9 Standard Operating Procedures (SOPs), and the official directory of State Pollution Control Boards. Individual unit Form 2 authorizations and Form 4 returns are normally held by the respective SPCB/PCC.',
    grievanceAndCorrectionRoute:
      'Report national inventory broken links or SOP discrepancies to CPCB Hazardous Waste Management Division; verify state-level unit records with the relevant SPCB/PCC.',
    rtiGuidance:
      'Address RTI Act, 2005 requests for national inventories or Rule 9 approvals to the CPCB Central Public Information Officer (CPIO); address unit-specific Form 2/Form 4 copies to the state SPCB PIO.',
    lastVerifiedDate: '2026-12-20',
    verified: true,
  },
  {
    id: 'maharashtra_mpcb',
    name: 'Maharashtra — MPCB',
    stateOrScope: 'Maharashtra',
    authorityName: 'Maharashtra Pollution Control Board (MPCB)',
    competentDivision: 'Hazardous Waste Management / Regional Office (MPCB)',
    portalName: 'MPCB Public Portal & Consent/Authorization Disclosures',
    portalUrl: 'https://mpcb.gov.in/',
    directoryUrl: 'https://cpcb.gov.in/spcbs-pccs',
    secondaryUrls: [
      { label: 'MPCB Main Portal', url: 'https://mpcb.gov.in/' },
    ],
    whereToLocateRecords:
      'Locate regional office notices, public disclosures, and hazardous-waste inventory summaries on mpcb.gov.in. Confirm separately whether a published record is a Consent to Operate (Water/Air) or a Hazardous Waste Authorisation (Form 2).',
    grievanceAndCorrectionRoute:
      'Contact the jurisdictional MPCB Regional Officer / Sub-Regional Officer or submit a factual record-correction enquiry through MPCB public grievance channels.',
    rtiGuidance:
      'File an RTI inspection or certified-copy request with the Public Information Officer (PIO) at the concerned MPCB Regional Office citing the unit name, MIDC/industrial area, and financial year.',
    lastVerifiedDate: '2026-12-18',
    verified: true,
  },
  {
    id: 'gujarat_gpcb',
    name: 'Gujarat — GPCB',
    stateOrScope: 'Gujarat',
    authorityName: 'Gujarat Pollution Control Board (GPCB)',
    competentDivision: 'Hazardous Waste Cell / Regional Office (GPCB)',
    portalName: 'GPCB Official Portal & Online Complaints',
    portalUrl: 'https://gpcb.gujarat.gov.in/',
    directoryUrl: 'https://gpcb.gujarat.gov.in/webpages/complaints.html',
    secondaryUrls: [
      { label: 'GPCB Public Complaints & Grievance Page', url: 'https://gpcb.gujarat.gov.in/webpages/complaints.html' },
    ],
    whereToLocateRecords:
      'Search published authorization lists, CETP/TSDF circulars, and regional disclosures via gpcb.gujarat.gov.in (and official XGN public status links published thereon).',
    grievanceAndCorrectionRoute:
      'Use the GPCB Online Complaints portal or contact the jurisdictional GPCB Regional Officer with exact docket ID and broken link/discrepancy details.',
    rtiGuidance:
      'Request certified Form 2 conditions or Form 4 annual return extracts for a financial year (1 Apr–31 Mar) from the GPCB Regional Office PIO.',
    lastVerifiedDate: '2026-11-25',
    verified: true,
  },
  {
    id: 'tamil_nadu_tnpcb',
    name: 'Tamil Nadu — TNPCB',
    stateOrScope: 'Tamil Nadu',
    authorityName: 'Tamil Nadu Pollution Control Board (TNPCB)',
    competentDivision: 'Hazardous Waste Management Wing / District Environmental Engineer (DEE)',
    portalName: 'TNPCB Official Portal & Helpdesk',
    portalUrl: 'https://tnpcb.gov.in/',
    directoryUrl: 'https://www.tnpcb.gov.in/helpdesk.php',
    secondaryUrls: [
      { label: 'TNPCB Helpdesk & Grievance Route', url: 'https://www.tnpcb.gov.in/helpdesk.php' },
    ],
    whereToLocateRecords:
      'Browse TNPCB public disclosure directories, recycler lists, and OCMMS portal links from tnpcb.gov.in. Check District Environmental Engineer (DEE) jurisdiction for local industrial estates.',
    grievanceAndCorrectionRoute:
      'Escalate broken portal links or Form 2/Form 4 display inconsistencies via the TNPCB Helpdesk or jurisdictional District Environmental Engineer office.',
    rtiGuidance:
      'Submit an RTI application to the PIO at the relevant TNPCB District Environmental Engineer office for certified Form 2 or Form 4 copies.',
    lastVerifiedDate: '2026-10-14',
    verified: true,
  },
  {
    id: 'karnataka_kspcb',
    name: 'Karnataka — KSPCB',
    stateOrScope: 'Karnataka',
    authorityName: 'Karnataka State Pollution Control Board (KSPCB)',
    competentDivision: 'Hazardous Waste Management Section / Regional Office',
    portalName: 'KSPCB Official Citizen & Disclosure Portal',
    portalUrl: 'https://kspcb.karnataka.gov.in/',
    directoryUrl: 'https://cpcb.gov.in/spcbs-pccs',
    secondaryUrls: [
      { label: 'KSPCB Karnataka Portal', url: 'https://kspcb.karnataka.gov.in/' },
    ],
    whereToLocateRecords:
      'Access hazardous-waste annual inventories, authorized TSDF/recycler directories, and regional disclosure links through kspcb.karnataka.gov.in.',
    grievanceAndCorrectionRoute:
      'Report stale directories, 404 PDF links, or misattributed unit details to the KSPCB Regional Officer or Head Office Hazardous Waste Section.',
    rtiGuidance:
      'Seek certified copies of Form 2 conditions and Form 4 annual returns from the jurisdictional KSPCB Regional Office PIO.',
    lastVerifiedDate: '2026-05-12',
    verified: true,
  },
  {
    id: 'delhi_dpcc',
    name: 'Delhi (NCT) — DPCC',
    stateOrScope: 'Delhi (NCT)',
    authorityName: 'Delhi Pollution Control Committee (DPCC)',
    competentDivision: 'Waste Management Cell (Hazardous Waste) — DPCC',
    portalName: 'DPCC Official Portal & Public Grievance',
    portalUrl: 'https://dpcc.delhigovt.nic.in/',
    directoryUrl: 'https://dpcc.delhigovt.nic.in/',
    secondaryUrls: [
      { label: 'DPCC Official Portal', url: 'https://dpcc.delhigovt.nic.in/' },
    ],
    whereToLocateRecords:
      'Review published waste-management orders, annual report extracts, and authorized facility lists on dpcc.delhigovt.nic.in.',
    grievanceAndCorrectionRoute:
      'Submit factual portal discrepancy notices or broken-link alerts to the DPCC Waste Management Cell or DPCC public grievance channel.',
    rtiGuidance:
      'Request inspection of Form 2 authorizations or Form 4 returns via the DPCC PIO under the RTI Act, 2005.',
    lastVerifiedDate: '2026-12-01',
    verified: true,
  },
  {
    id: 'uttar_pradesh_uppcb',
    name: 'Uttar Pradesh — UPPCB',
    stateOrScope: 'Uttar Pradesh',
    authorityName: 'Uttar Pradesh Pollution Control Board (UPPCB)',
    competentDivision: 'Hazardous Waste Cell / Regional Officer (UPPCB)',
    portalName: 'UPPCB Official Portal',
    portalUrl: 'https://www.uppcb.up.gov.in/',
    directoryUrl: 'https://cpcb.gov.in/spcbs-pccs',
    secondaryUrls: [
      { label: 'UPPCB Official Website', url: 'https://www.uppcb.up.gov.in/' },
    ],
    whereToLocateRecords:
      'Check regional disclosures, TSDF lists, and environmental compliance circulars published via uppcb.up.gov.in.',
    grievanceAndCorrectionRoute:
      'Report missing or mismatched public disclosure entries to the jurisdictional UPPCB Regional Office or Head Office Hazardous Waste Cell.',
    rtiGuidance:
      'File an RTI request with the UPPCB Regional Office PIO specifying facility name, industrial area, and the Form 2 or Form 4 period needed.',
    lastVerifiedDate: '2026-08-22',
    verified: true,
  },
  {
    id: 'other_unlisted_spcb',
    name: 'Other State / Union Territory — SPCB or PCC',
    stateOrScope: 'Other State / UT',
    authorityName: 'Jurisdictional State Pollution Control Board (SPCB) / Pollution Control Committee (PCC)',
    competentDivision: 'State Hazardous Waste Management Cell / Regional Office',
    portalName: 'CPCB SPCB/PCC Directory & National District Directory',
    portalUrl: 'https://cpcb.gov.in/spcbs-pccs',
    directoryUrl: 'https://igod.gov.in/districts',
    secondaryUrls: [
      { label: 'CPCB Official SPCB/PCC Directory', url: 'https://cpcb.gov.in/spcbs-pccs' },
      { label: 'Government of India District Directory', url: 'https://igod.gov.in/districts' },
    ],
    whereToLocateRecords:
      'Use the CPCB SPCB/PCC directory to find your state board’s official portal, then look under Hazardous Waste Management, OCMMS Public Disclosures, or Annual Inventories.',
    grievanceAndCorrectionRoute:
      'Contact the state SPCB/PCC Member Secretary or Regional Office; if an official state board webpage is unreachable, verify district contacts via IGOD.',
    rtiGuidance:
      'Address an RTI Act, 2005 application to the PIO of the state SPCB/PCC asking for Form 2 authorization copies and Form 4 annual returns for a specified financial year.',
    lastVerifiedDate: '2026-12-20',
    verified: false,
  },
]);

/**
 * Disclosure record catalog:
 * 1) Official portal reference records (isIllustrativeDemo: false): genuine HTTPS .gov.in/.nic.in
 *    links with unverified facility specifics left explicitly null.
 * 2) Illustrative workflow records (isIllustrativeDemo: true): clearly labeled synthetic examples
 *    covering active disclosures, pending renewals, Form 2 vs Form 4 discrepancies, broken PDF links,
 *    amended authorizations, and missing annual returns.
 */
export const DISCLOSURE_RECORDS = Object.freeze([
  {
    id: 'HW-REF-CPCB-001',
    isIllustrativeDemo: false,
    provenanceType: 'official_portal_reference',
    facilityName: 'CPCB National Hazardous Waste Rules, SOPs & SPCB Directory (Reference Entry)',
    docketNumber: null,
    jurisdictionId: 'central_cpcb',
    industrialArea: 'National / All States & UTs',
    category: 'recycler_utilizer',
    recordType: 'Rule 9 SOPs & National Inventory Reference',
    disclosureStatus: 'active_on_record',
    scheduleCodes: ['Schedule I', 'Schedule II', 'Schedule III', 'Schedule VII'],
    publishedDate: null,
    effectiveFrom: null,
    validUntil: null,
    annualReturnYear: null,
    annualReturnFiledDate: null,
    lastVerifiedDate: '2026-12-20',
    sourcePortalName: 'Central Pollution Control Board (CPCB)',
    sourceUrl: 'https://cpcb.nic.in/hazardous-waste/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'National reference portal; unit-level CTO and Form 2 authorizations are held by state SPCBs/PCCs.',
    authorizedQuantityTpa: null,
    reportedAnnualReturnTpa: null,
    tsdfDestinationLabel: null,
    summary:
      'Official CPCB hub for HOWM Rules, 2016 overview, national hazardous-waste guidelines, and links to state SPCB/PCC portals.',
    disclosedHighlights: [
      'Provides statutory guidance on Rule 6 authorizations, Rule 9 SOPs, and Schedule I–III classifications.',
      'Links to the official SPCB/PCC directory for state-level unit enquiries.',
    ],
    complianceCaveats: [
      'Does not publish live unit-level Form 3 daily logs or individual Form 10 manifests.',
      'Facility-level authorization dates and annual returns must be verified on the jurisdictional SPCB portal.',
    ],
    sourceReferences: [
      {
        label: 'CPCB Hazardous Waste Management Portal',
        url: 'https://cpcb.nic.in/hazardous-waste/',
        publishedDate: null,
        lastVerifiedDate: '2026-12-20',
        reportedStatus: 'active_on_record',
        linkStatus: 'ok',
      },
      {
        label: 'CPCB Official SPCB / PCC Directory',
        url: 'https://cpcb.gov.in/spcbs-pccs',
        publishedDate: null,
        lastVerifiedDate: '2026-12-20',
        reportedStatus: 'active_on_record',
        linkStatus: 'ok',
      },
    ],
  },
  {
    id: 'HW-REF-MPCB-002',
    isIllustrativeDemo: false,
    provenanceType: 'official_portal_reference',
    facilityName: 'MPCB Hazardous Waste & Consent Public Disclosures (Reference Entry)',
    docketNumber: null,
    jurisdictionId: 'maharashtra_mpcb',
    industrialArea: 'Maharashtra (All Regional Offices)',
    category: 'generator_occupier',
    recordType: 'SPCB Public Disclosure Portal Reference',
    disclosureStatus: 'active_on_record',
    scheduleCodes: ['Schedule I', 'Schedule II'],
    publishedDate: null,
    effectiveFrom: null,
    validUntil: null,
    annualReturnYear: null,
    annualReturnFiledDate: null,
    lastVerifiedDate: '2026-12-18',
    sourcePortalName: 'Maharashtra Pollution Control Board (MPCB)',
    sourceUrl: 'https://mpcb.gov.in/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'Verify separately whether an MPCB portal document is a Consent to Operate or a HOWM Form 2 Authorization.',
    authorizedQuantityTpa: null,
    reportedAnnualReturnTpa: null,
    tsdfDestinationLabel: null,
    summary:
      'Official MPCB state portal for locating Maharashtra regional office circulars, hazardous-waste annual inventory notices, and public grievance contacts.',
    disclosedHighlights: [
      'Entry point for Maharashtra Regional Office contacts and hazardous-waste public disclosures.',
    ],
    complianceCaveats: [
      'Individual facility dates and quantities are not mirrored in this offline guide; confirm live records on mpcb.gov.in.',
    ],
    sourceReferences: [
      {
        label: 'Maharashtra Pollution Control Board Portal',
        url: 'https://mpcb.gov.in/',
        publishedDate: null,
        lastVerifiedDate: '2026-12-18',
        reportedStatus: 'active_on_record',
        linkStatus: 'ok',
      },
    ],
  },
  {
    id: 'HW-DEMO-MH-101',
    isIllustrativeDemo: true,
    provenanceType: 'illustrative_workflow_demo',
    facilityName: 'Illustrative Unit A — Surface-Coating & Plating Works (Synthetic Demo)',
    docketNumber: 'DEMO/MPCB/HW-2025/014',
    jurisdictionId: 'maharashtra_mpcb',
    industrialArea: 'Designated Industrial Zone, Pune District (Synthetic)',
    category: 'generator_occupier',
    recordType: 'Form 2 Authorization + Form 4 Annual Return Disclosure',
    disclosureStatus: 'active_on_record',
    scheduleCodes: ['Sch I · 12.1 (Acidic residues)', 'Sch I · 12.8 (Plating sludge)', 'Sch I · 5.1 (Spent oil)'],
    publishedDate: '2025-07-10',
    effectiveFrom: '2025-07-01',
    validUntil: '2030-06-30',
    annualReturnYear: '2025-26 (1 Apr 2025 – 31 Mar 2026)',
    annualReturnFiledDate: '2026-06-22',
    lastVerifiedDate: '2026-12-15',
    sourcePortalName: 'MPCB Public Disclosure Demo Reference',
    sourceUrl: 'https://mpcb.gov.in/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'CTO validity listed separately on portal; verify both CTO and Form 2 dates independently.',
    authorizedQuantityTpa: 42.0,
    reportedAnnualReturnTpa: 38.4,
    tsdfDestinationLabel: 'Common TSDF & Authorized Used-Oil Recycler (per Form 2)',
    summary:
      'Synthetic example illustrating an active 5-year Form 2 authorization alongside a timely Form 4 annual return filed before the 30th June statutory deadline.',
    disclosedHighlights: [
      'Form 2 authorization lists Schedule I streams 12.1, 12.8, and 5.1 up to 42.0 MT/year.',
      'Form 4 Annual Return for FY 2025-26 discloses 38.4 MT generated and transferred.',
    ],
    complianceCaveats: [
      'Timely Form 4 disclosure does NOT verify whether on-site storage respected the 90-day Rule 8 cap or whether containers are properly bunded and labelled.',
      'Synthetic teaching record for workflow demonstration only.',
    ],
    sourceReferences: [
      {
        label: 'MPCB Official Portal (Parent Authority)',
        url: 'https://mpcb.gov.in/',
        publishedDate: '2025-07-10',
        lastVerifiedDate: '2026-12-15',
        reportedStatus: 'active_on_record',
        linkStatus: 'ok',
      },
    ],
  },
  {
    id: 'HW-DEMO-GJ-102',
    isIllustrativeDemo: true,
    provenanceType: 'illustrative_workflow_demo',
    facilityName: 'Illustrative Unit B — Specialty Dye Intermediates Plant (Synthetic Demo)',
    docketNumber: 'DEMO/GPCB/HW-2021/208',
    jurisdictionId: 'gujarat_gpcb',
    industrialArea: 'Notified Chemical Estate, Bharuch District (Synthetic)',
    category: 'generator_occupier',
    recordType: 'Form 2 Renewal Pending + CTO Status Divergence',
    disclosureStatus: 'pending_renewal',
    scheduleCodes: ['Sch I · 26.1 (Process waste/sludge)', 'Sch I · 26.3 (Spent solvent)'],
    publishedDate: '2021-09-14',
    effectiveFrom: '2021-09-01',
    validUntil: '2026-08-31',
    annualReturnYear: '2025-26 (1 Apr 2025 – 31 Mar 2026)',
    annualReturnFiledDate: '2026-06-28',
    lastVerifiedDate: '2026-09-12',
    sourcePortalName: 'GPCB Public Disclosure Demo Reference',
    sourceUrl: 'https://gpcb.gujarat.gov.in/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'Separate Water/Air CTO shows validity to 2027-03-31 while Form 2 renewal application is pending review.',
    authorizedQuantityTpa: 180.0,
    reportedAnnualReturnTpa: 164.5,
    tsdfDestinationLabel: 'Common Hazardous Waste Incinerator & Co-Processing Unit',
    summary:
      'Synthetic example showing why an active Water/Air CTO does not mean Hazardous Waste Form 2 renewal is finalized, and why source aging (>90 days) requires re-checking.',
    disclosedHighlights: [
      'Prior Form 2 expired 2026-08-31; renewal docket noted as pending scrutiny.',
      'Separate CTO entry remains active until 2027-03-31.',
    ],
    complianceCaveats: [
      'A pending renewal entry on a portal may reflect processing backlog rather than unauthorized operation.',
      'Check directly with GPCB Regional Office whether an interim extension or renewed Form 2 was issued after 2026-09-12.',
    ],
    sourceReferences: [
      {
        label: 'GPCB Official Portal',
        url: 'https://gpcb.gujarat.gov.in/',
        publishedDate: '2021-09-14',
        lastVerifiedDate: '2026-09-12',
        reportedStatus: 'pending_renewal',
        linkStatus: 'ok',
      },
    ],
  },
  {
    id: 'HW-DEMO-TN-103',
    isIllustrativeDemo: true,
    provenanceType: 'illustrative_workflow_demo',
    facilityName: 'Illustrative Unit C — Solvent Recovery & Recycling Facility (Synthetic Demo)',
    docketNumber: 'DEMO/TNPCB/HW-2024/089',
    jurisdictionId: 'tamil_nadu_tnpcb',
    industrialArea: 'SIPCOT Industrial Complex, Ranipet District (Synthetic)',
    category: 'recycler_utilizer',
    recordType: 'Form 2 vs. Form 4 Quantity Discrepancy',
    disclosureStatus: 'conflicting_disclosure',
    scheduleCodes: ['Sch I · 20.2 (Spent solvents)', 'Sch I · 28.6 (Distillation residues)'],
    publishedDate: '2024-05-03',
    effectiveFrom: '2024-05-01',
    validUntil: '2029-04-30',
    annualReturnYear: '2025-26 (1 Apr 2025 – 31 Mar 2026)',
    annualReturnFiledDate: '2026-06-29',
    lastVerifiedDate: '2026-12-05',
    sourcePortalName: 'TNPCB Public Disclosure Demo Reference',
    sourceUrl: 'https://tnpcb.gov.in/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'CTO and Form 2 both active on record, but Form 4 annual summary exceeds Form 2 capacity ceiling.',
    authorizedQuantityTpa: 250.0,
    reportedAnnualReturnTpa: 312.0,
    tsdfDestinationLabel: 'Distillation residue routed to Common TSDF',
    summary:
      'Synthetic example illustrating an apparent mismatch between Form 2 permitted annual capacity (250 MT) and Form 4 reported volume (312 MT) — which could stem from unit-of-measure error, an unlinked amendment, or an actual exceedance.',
    disclosedHighlights: [
      'Form 2 lists 250.0 MT/year recycling capacity; Form 4 table displays 312.0 MT.',
      'Requires neutral discrepancy enquiry rather than assuming guilt: could reflect clerical unit error or an unuploaded Rule 6 amendment.',
    ],
    complianceCaveats: [
      'A paper discrepancy flags a question for the District Environmental Engineer; it is not an adjudication of non-compliance.',
    ],
    sourceReferences: [
      {
        label: 'TNPCB Official Portal (Form 2 Register)',
        url: 'https://tnpcb.gov.in/',
        publishedDate: '2024-05-03',
        lastVerifiedDate: '2026-12-05',
        reportedStatus: 'active_on_record',
        linkStatus: 'ok',
      },
      {
        label: 'TNPCB Helpdesk / Annual Return Summary',
        url: 'https://www.tnpcb.gov.in/helpdesk.php',
        publishedDate: '2026-07-15',
        lastVerifiedDate: '2026-12-05',
        reportedStatus: 'conflicting_disclosure',
        linkStatus: 'ok',
      },
    ],
  },
  {
    id: 'HW-DEMO-KA-104',
    isIllustrativeDemo: true,
    provenanceType: 'illustrative_workflow_demo',
    facilityName: 'Illustrative Unit D — Common TSDF & Landfill Cell Operator (Synthetic Demo)',
    docketNumber: 'DEMO/KSPCB/TSDF-2023/007',
    jurisdictionId: 'karnataka_kspcb',
    industrialArea: 'Industrial Estate Sector, Bengaluru Rural (Synthetic)',
    category: 'tsdf_operator',
    recordType: 'Broken Official PDF Link & Stale Verification (>180 Days)',
    disclosureStatus: 'expired_on_record',
    scheduleCodes: ['Sch I · Landfill & Incinerable Wastes', 'Sch II · Class A/B/C'],
    publishedDate: '2023-02-11',
    effectiveFrom: '2023-02-01',
    validUntil: '2026-01-31',
    annualReturnYear: '2024-25 (1 Apr 2024 – 31 Mar 2025)',
    annualReturnFiledDate: '2025-06-24',
    lastVerifiedDate: '2026-03-10',
    sourcePortalName: 'KSPCB Portal (Archived PDF Metadata)',
    sourceUrl: 'https://kspcb.karnataka.gov.in/',
    linkStatus: 'broken',
    ctoCrossCheckNote: 'Direct PDF link returned HTTP 404 after portal restructuring; parent KSPCB portal retained for navigation.',
    authorizedQuantityTpa: 12000.0,
    reportedAnnualReturnTpa: 9840.0,
    tsdfDestinationLabel: 'Authorized Common Treatment, Storage & Disposal Facility',
    summary:
      'Synthetic example demonstrating how to handle stale source dates (>180 days), an expired-on-paper validity date, and a broken deep PDF link while preserving archived citation details.',
    disclosedHighlights: [
      'Direct authorization PDF URL flagged broken (HTTP 404); parent KSPCB portal remains accessible.',
      'Last verified 2026-03-10 (>180 days stale) — newer renewal or FY 2025-26 Form 4 may already be filed offline.',
    ],
    complianceCaveats: [
      'Broken deep links and expired archive dates reflect stale portal indexing, not physical TSDF shutdown or illegal disposal.',
    ],
    sourceReferences: [
      {
        label: 'KSPCB Parent Portal (Active)',
        url: 'https://kspcb.karnataka.gov.in/',
        publishedDate: '2023-02-11',
        lastVerifiedDate: '2026-03-10',
        reportedStatus: 'expired_on_record',
        linkStatus: 'ok',
      },
      {
        label: 'Archived Direct TSDF Authorization PDF (Broken Link)',
        url: 'https://kspcb.karnataka.gov.in/archived-tsdf-2023-007.pdf',
        publishedDate: '2023-02-11',
        lastVerifiedDate: '2026-03-10',
        reportedStatus: 'expired_on_record',
        linkStatus: 'broken',
      },
    ],
  },
  {
    id: 'HW-DEMO-DL-105',
    isIllustrativeDemo: true,
    provenanceType: 'illustrative_workflow_demo',
    facilityName: 'Illustrative Unit E — Pharmaceutical Formulation & Lab Cluster (Synthetic Demo)',
    docketNumber: 'DEMO/DPCC/HW-2026/051-AMD1',
    jurisdictionId: 'delhi_dpcc',
    industrialArea: 'Notified Industrial Area, Delhi NCT (Synthetic)',
    category: 'transboundary_trader',
    recordType: 'Amended Form 2 Lineage (Superseded v1 -> Amended v2)',
    disclosureStatus: 'superseded_amended',
    scheduleCodes: ['Sch I · 28.1 (Residues/wastes)', 'Sch I · 33.1 (Empty contaminated containers)'],
    publishedDate: '2026-08-19',
    effectiveFrom: '2026-08-19',
    validUntil: '2029-12-31',
    annualReturnYear: '2025-26 (1 Apr 2025 – 31 Mar 2026)',
    annualReturnFiledDate: '2026-06-18',
    lastVerifiedDate: '2026-12-10',
    sourcePortalName: 'DPCC Public Disclosure Demo Reference',
    sourceUrl: 'https://dpcc.delhigovt.nic.in/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'Amended Form 2 supersedes 2024 original grant to add Schedule I 33.1 container decontamination route.',
    authorizedQuantityTpa: 18.5,
    reportedAnnualReturnTpa: 14.2,
    tsdfDestinationLabel: 'Common TSDF & CPCB-SOP Authorized Container Reconditioner',
    summary:
      'Synthetic example showing amended Form 2 revision lineage where an earlier authorization version is retained for historical comparison without treating superseded clauses as active.',
    disclosedHighlights: [
      'Original grant (2024-01-01) marked superseded by Amendment-1 (2026-08-19).',
      'Includes Rule 9 SOP condition for Schedule I 33.1 contaminated drum handling.',
    ],
    complianceCaveats: [
      'Always read the operative amendment alongside original terms to avoid applying superseded limits.',
    ],
    sourceReferences: [
      {
        label: 'DPCC Official Portal',
        url: 'https://dpcc.delhigovt.nic.in/',
        publishedDate: '2026-08-19',
        lastVerifiedDate: '2026-12-10',
        reportedStatus: 'superseded_amended',
        linkStatus: 'ok',
      },
    ],
  },
  {
    id: 'HW-DEMO-UP-106',
    isIllustrativeDemo: true,
    provenanceType: 'illustrative_workflow_demo',
    facilityName: 'Illustrative Unit F — Metal Heat-Treatment & Foundry Unit (Synthetic Demo)',
    docketNumber: null,
    jurisdictionId: 'uttar_pradesh_uppcb',
    industrialArea: 'Industrial Estate Sector, Kanpur Nagar (Synthetic)',
    category: 'transporter_manifest',
    recordType: 'Missing Form 4 Return & Unpublished Docket Number',
    disclosureStatus: 'missing_or_unavailable',
    scheduleCodes: ['Sch I · 14.1 (Heat-treatment cyanide salts)'],
    publishedDate: null,
    effectiveFrom: null,
    validUntil: null,
    annualReturnYear: '2025-26 (1 Apr 2025 – 31 Mar 2026)',
    annualReturnFiledDate: null,
    lastVerifiedDate: '2026-11-30',
    sourcePortalName: 'UPPCB Official Portal (Incomplete Public Index)',
    sourceUrl: 'https://www.uppcb.up.gov.in/',
    linkStatus: 'ok',
    ctoCrossCheckNote: 'No public Form 2 docket or Form 4 return indexed online; verify via UPPCB Regional Office / RTI.',
    authorizedQuantityTpa: null,
    reportedAnnualReturnTpa: null,
    tsdfDestinationLabel: null,
    summary:
      'Synthetic example demonstrating neutral handling of missing public records when neither Form 2 docket numbers nor Form 4 annual returns appear in an online index.',
    disclosedHighlights: [
      'All unverified dates, docket IDs, and quantities render explicitly as Unavailable / Not Published.',
      'Provides direct UPPCB Regional Office and RTI Act 2005 PIO enquiry steps.',
    ],
    complianceCaveats: [
      'Absence from an online index does NOT establish unlicensed operation — verify physically with UPPCB Regional Office.',
    ],
    sourceReferences: [
      {
        label: 'UPPCB Official Portal',
        url: 'https://www.uppcb.up.gov.in/',
        publishedDate: null,
        lastVerifiedDate: '2026-11-30',
        reportedStatus: 'missing_or_unavailable',
        linkStatus: 'ok',
      },
    ],
  },
]);

export const VERIFICATION_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-jurisdiction',
    label: 'Confirmed exact SPCB/PCC jurisdiction, district, and industrial estate identifier (same-named units exist across states).',
  },
  {
    id: 'chk-instrument',
    label: 'Verified the document is a HOWM Rules, 2016 Form 2 Authorization (or Form 4 Return), not solely a Water/Air Consent to Operate (CTO).',
  },
  {
    id: 'chk-dates',
    label: 'Checked Form 2 validity dates, later amendments/superseded orders, and the source portal verification date.',
  },
  {
    id: 'chk-form4',
    label: 'Confirmed the Form 4 Annual Return financial year (1 April – 31 March) and whether it was filed before the 30th June due date.',
  },
  {
    id: 'chk-boundary',
    label: 'Separated paper disclosure status from actual on-site compliance (90-day Rule 8 storage, Form 3 logs, and Form 10 manifests require regulatory inspection).',
  },
  {
    id: 'chk-route',
    label: 'Used the official SPCB/PCC contact, helpdesk, or RTI PIO route for missing or conflicting records instead of public accusations.',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_link', label: 'Broken URL / HTTP 404 or unreachable official PDF' },
  { id: 'outdated_superseded', label: 'Outdated authorization or unlinked renewal / amendment shown as current' },
  { id: 'annual_return_mismatch', label: 'Inconsistent Form 4 annual return period, unit, or TSDF quantity' },
  { id: 'missing_record', label: 'Missing public Form 2 / Form 4 entry or SPCB contact link' },
  { id: 'identity_mixup', label: 'Merged or misattributed same-name industrial units across estates' },
  { id: 'cto_hw_confusion', label: 'Water/Air CTO conflated with HOWM Rules Form 2 Hazardous-Waste Authorization' },
]);

export const CORRECTION_RECIPIENTS = Object.freeze([
  { id: 'spcb_hw_cell', label: 'Jurisdictional SPCB / PCC Hazardous Waste Management Cell' },
  { id: 'spcb_regional', label: 'Jurisdictional SPCB Regional Officer / District Environmental Engineer' },
  { id: 'cpcb_hwmd', label: 'Central Pollution Control Board (CPCB) — Hazardous Waste Management Division' },
  { id: 'rti_pio', label: 'Public Information Officer (PIO) under RTI Act, 2005' },
]);
