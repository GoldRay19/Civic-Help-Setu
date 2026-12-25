/**
 * @file catalog.js
 * @description State-specific land survey & boundary terminology, verified official portal
 * provenance, record-type distinctions (cadastral map vs ownership vs possession vs survey),
 * checklist templates, and synthetic sample notice cases (#5472).
 */

export const CATALOG_REFERENCE_DATE = '2026-12-21';

export const NON_DETERMINATION_NOTICE =
  'Non-determination notice: This workspace helps you organize survey notices, map versions, dates, and objection preparation checklists. It does NOT determine land ownership, legal title, boundary lines, encroachment, or legal rights from user-entered data.';

export const HEARING_VERIFICATION_WARNING =
  'Hearing & measurement verification warning: Always verify hearing dates, measurement schedules, venue details, and objection deadlines directly with the issuing survey or revenue office before acting. Adjournments, corrigenda, and weather or field reschedules can supersede printed notice dates.';

export const RECORD_CATEGORIES = [
  {
    id: 'cadastral_map',
    title: 'Cadastral Map',
    examples: 'Village Survey Map, BhuNaksha, Tippan, FMB Sketch, Resurvey Sheet',
    whatItShows:
      'Surveyed parcel geometry, plot or survey/hissa numbering, relative orientation, scale, and neighbouring parcels or roads.',
    whatItDoesNotProve:
      'Does not by itself prove current legal ownership, unrecorded family partitions, or updated possession on the ground. Digitised overlays can differ from older certified settlement sheets.',
  },
  {
    id: 'ownership_record',
    title: 'Ownership & Title Records vs Record of Rights',
    examples: 'Registered Sale/Partition Deed vs 7/12, RTC (Pahani), Khatauni, Patta, Jamabandi',
    whatItShows:
      'Registered deeds reflect transfer instruments; revenue Records of Rights (RoR) show fiscal/revenue entries, recorded sharers, and mutation history.',
    whatItDoesNotProve:
      'A revenue mutation or RoR extract is maintained for revenue purposes and does not independently adjudicate disputed civil title. Compare the RoR with registered instruments and court/authority orders.',
  },
  {
    id: 'possession_evidence',
    title: 'Possession Evidence',
    examples: 'Crop/cultivation register (Pik Pahani, Adangal, Girdawari), tax receipts, utility bills, physical bunds',
    whatItShows:
      'Indicates who is recorded as cultivating or occupying a site at a given period, or where physical boundaries such as fences or walls presently stand.',
    whatItDoesNotProve:
      'Physical occupation or cultivation entries do not automatically establish lawful boundary alignment or override an official survey measurement or registered deed.',
  },
  {
    id: 'survey_measurement',
    title: 'Survey & Demarcation Measurements',
    examples: 'Mojni / Phodi / Hadbandi measurement sheet, ETS/total-station log, survey panchnama/mahazar',
    whatItShows:
      'Records physical boundary measurements taken by an authorised surveyor on a stated date, along with fixed survey stones, bench marks, and recorded attendance of adjoining holders.',
    whatItDoesNotProve:
      'A draft or ex-parte measurement may be open to statutory objection, correction, or appellate re-measurement if notice was incomplete, pages were missing, or map versions conflicted.',
  },
];

export const MISSING_PAGE_OPTIONS = [
  { id: 'annexure_sketch', label: 'Annexure / Parcel Boundary Sketch' },
  { id: 'adjoining_schedule', label: 'Schedule of Adjoining Holders / Co-sharers' },
  { id: 'seal_signature_page', label: 'Issuing Officer Seal, Date & Signature Page' },
  { id: 'corrigendum_page', label: 'Corrigendum / Rescheduled Hearing Page' },
  { id: 'old_new_table', label: 'Old-to-New Survey / Gat Correlation Table' },
];

export const PARTY_ROLE_OPTIONS = [
  { id: 'co_sharer', label: 'Co-sharer / Joint Khatedar' },
  { id: 'adjoining_holder', label: 'Adjoining Parcel Holder' },
  { id: 'recorded_occupant', label: 'Recorded Occupant / Cultivator' },
  { id: 'objector', label: 'Objector / Applicant' },
  { id: 'authorised_rep', label: 'Authorised Representative' },
];

export const HEARING_STATUS_OPTIONS = [
  { id: 'scheduled', label: 'Scheduled (as printed on notice)' },
  { id: 'rescheduled', label: 'Rescheduled / Corrigendum Issued' },
  { id: 'adjourned', label: 'Adjourned / Date Awaited' },
  { id: 'unconfirmed', label: 'Unconfirmed / Missing Date Page' },
];

export const STATE_WORKFLOWS = {
  mh: {
    id: 'mh',
    name: 'Maharashtra',
    issuingDepartment: 'Department of Land Records (Bhumi Abhilekh) & Revenue Department',
    lastChecked: '2026-12-21',
    terminology: {
      ror: '7/12 Extract (Satbara) & 8A Khata, Ferfar (Mutation)',
      map: 'Tippan / Gunakar Book / Mahabhunakasha Village Map',
      measurement: 'Mojni (Regular / Tatkal / Hissa Mojni via e-Mojni)',
      parcelUnit: 'Survey No. / Gat No. / Hissa No.',
      officer: 'Talathi, Circle Officer, Taluka Inspector of Land Records (TILR), Tahsildar',
      appellateAuthority: 'District Superintendent of Land Records (DSLR) / Sub-Divisional Officer (SDO)',
      noticeType: 'e-Mojni / Hissa Demarcation & Panchnama Notice',
    },
    portals: [
      {
        label: 'Mahabhulekh · 7/12 and 8A Extracts',
        url: 'https://bhulekh.mahabhumi.gov.in/',
        coverage: 'Online 7/12 & 8A extracts (compare against certified Talathi copy if older entries differ).',
        lastChecked: '2026-12-21',
      },
      {
        label: 'Mahabhunakasha · Parcel Cadastral Map',
        url: 'https://mahabhunakasha.mahabhumi.gov.in/27/',
        coverage: 'Digitised village cadastral map viewer for survey and Gat numbers.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'Mahabhumi · e-Mojni & e-Hakk Dashboard',
        url: 'https://mahabhumi.gov.in/Mahabhumilink/MainDashboard/MainDashboard',
        coverage: 'Survey measurement (e-Mojni) application tracking and RoR correction (e-Hakk) portal.',
        lastChecked: '2026-12-21',
      },
    ],
    requestSteps: [
      'Download or request a dated certified 7/12 (Satbara), 8A, and relevant Ferfar (mutation) entries from the Talathi or Mahabhulekh.',
      'Obtain the certified copy of the original Tippan, Phalni, or consolidation (Gat) scheme map from the TILR / Bhumi Abhilekh office rather than relying solely on the Mahabhunakasha web overlay.',
      'If a survey or Gat consolidation changed numbering, request the official old-to-new survey correlation statement (Kamjasti Patrak / Gat statement).',
    ],
    objectionSteps: [
      'Verify the Mojni case reference, measurement date, and whether all co-sharers (Hissedars) and adjoining holders were listed on the notice.',
      'Attend or submit written observations in the survey Panchnama noting specific boundary stones, missing pages, or Tippan vs web-map discrepancies without removing physical markers.',
      'File a written objection or request for re-measurement/appeal with the TILR or District Superintendent of Land Records (DSLR) and keep a dated inward acknowledgement.',
    ],
    provenanceNote:
      'Maharashtra procedures vary between rural survey/Gat villages and city survey (Property Card / CTSO) areas; verify applicable office (TILR vs CTSO) locally.',
  },
  ka: {
    id: 'ka',
    name: 'Karnataka',
    issuingDepartment: 'Department of Survey Settlement and Land Records (SSLR) & Revenue Department',
    lastChecked: '2026-12-21',
    terminology: {
      ror: 'RTC (Pahani), Khata, Mutation Register (MR)',
      map: 'Tippan, Hissa Tippan, Akarband, Village Map (Dishank / Bhoomi)',
      measurement: 'Phodi (Hissa Phodi / Tatkal Phodi) & Hadbasth Demarcation',
      parcelUnit: 'Survey No. / Hissa No.',
      officer: 'Village Accountant, Revenue Inspector, Licensed/Government Surveyor, Tahsildar, ADLR',
      appellateAuthority: 'Deputy Director of Land Records (DDLR) / Assistant Commissioner',
      noticeType: 'Phodi / Hadbasth Survey & Mahazar Notice',
    },
    portals: [
      {
        label: 'Karnataka Land Records · Bhoomi & Mojini Portal',
        url: 'https://landrecords.karnataka.gov.in/',
        coverage: 'Bhoomi (RTC/MR), Mojini (Phodi/survey tracking), Akarband, and Tippan services.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'IGOD · Karnataka District Revenue Directory',
        url: 'https://igod.gov.in/districts',
        coverage: 'Official district websites to locate Tahsildar and ADLR survey offices.',
        lastChecked: '2026-12-21',
      },
    ],
    requestSteps: [
      'Compare the current RTC (Pahani) and Mutation Register (MR) with the certified Akarband and original Hissa Tippan on Bhoomi / Mojini or at the Nadakacheri / Taluk office.',
      'Check whether the parcel is under a multi-owner joint RTC requiring Hissa Phodi before individual sub-division boundaries are mapped.',
      'If a Dishank or digitised map overlay differs from the certified Tippan, request a certified Tippan & Akarband extract from the Taluk Survey office.',
    ],
    objectionSteps: [
      'Confirm the Mojini application number and Hadbasth / Phodi measurement date directly with the Taluk Surveyor or ADLR office.',
      'Record specific discrepancies (e.g., missing notice to joint khatedars, Akarband extent difference, or missing sketch annexure) in writing during or before the survey mahazar.',
      'Submit a formal objection or appeal to the Assistant Director of Land Records (ADLR) / DDLR with copies of the notice, RTC, and certified Tippan.',
    ],
    provenanceNote:
      'Survey and Phodi workflows depend on whether the parcel lies in a revenue village, BBMP/urban survey area, or active resurvey block; confirm with the local ADLR.',
  },
  up: {
    id: 'up',
    name: 'Uttar Pradesh',
    issuingDepartment: 'Board of Revenue, Uttar Pradesh (Revenue & Consolidation Authorities)',
    lastChecked: '2026-12-21',
    terminology: {
      ror: 'Khatauni (Record of Rights) & Khasra (Field Register)',
      map: 'Shajra / Bhunaksha Village Map, CH Form 41/45 (Consolidation)',
      measurement: 'Hadbandi / Boundary Demarcation (UP Revenue Code Sec. 24)',
      parcelUnit: 'Gata No. / Khasra No. / Minjumla No.',
      officer: 'Lekhpal, Revenue Inspector (Kanoongo), Tehsildar, Sub-Divisional Magistrate (SDM)',
      appellateAuthority: 'Additional Commissioner / Commissioner / Board of Revenue',
      noticeType: 'Hadbandi / Paimaish Demarcation Notice',
    },
    portals: [
      {
        label: 'UP Bhulekh · Khatauni & Land Records',
        url: 'https://upbhulekh.gov.in/',
        coverage: 'Online Khatauni extracts, Minjumla / Gata details, and revenue village listings.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'UP Bhunaksha · Digitised Village Shajra Map',
        url: 'https://upbhunaksha.gov.in/',
        coverage: 'Digitised Gata/Khasra cadastral maps (verify against certified Tehsil Shajra).',
        lastChecked: '2026-12-21',
      },
    ],
    requestSteps: [
      'Obtain the certified Khatauni extract and check whether the Gata is marked as Minjumla (physically unpartitioned joint plot) or individually numbered.',
      'Compare the online UP Bhunaksha sheet against the certified Tehsil Shajra map and consolidation records (CH Form 41 & 45 where consolidation occurred).',
      'Request a copy of the Lekhpal/Kanoongo field inspection memo if a demarcation report has already been submitted to the SDM court.',
    ],
    objectionSteps: [
      'Verify the Section 24 / demarcation case number and next SDM/Tehsildar hearing date directly at the Tehsil court cause list.',
      'File written objections before the SDM/Tehsildar pointing out unserved adjacent Gata holders, missing notice pages, or Shajra vs Bhunaksha area discrepancies.',
      'Request a dated filing receipt and retain copies of every notice, corrigendum, and submitted objection.',
    ],
    provenanceNote:
      'For Minjumla Gatas or villages currently under Chakbandi (consolidation), different offices (SDM vs Consolidation Officer) may hold jurisdiction; verify at the Tehsil.',
  },
  tn: {
    id: 'tn',
    name: 'Tamil Nadu',
    issuingDepartment: 'Department of Survey and Settlement & Revenue Administration, Tamil Nadu',
    lastChecked: '2026-12-21',
    terminology: {
      ror: 'Patta, Chitta, A-Register, Town Survey Land Register (TSLR)',
      map: 'FMB (Field Measurement Book) Sketch & Village/Town Survey Map',
      measurement: 'Sub-division / Boundary Survey (Firka / Taluk Surveyor)',
      parcelUnit: 'Survey No. / Sub-division No. (or T.S. No. / Ward / Block)',
      officer: 'Village Administrative Officer (VAO), Firka Surveyor, Tahsildar',
      appellateAuthority: 'Revenue Divisional Officer (RDO) / Assistant Director of Survey',
      noticeType: 'Boundary Demarcation / Sub-division Survey Notice',
    },
    portals: [
      {
        label: 'Tamil Nilam / TN e-Services · Patta, Chitta & FMB',
        url: 'https://eservices.tn.gov.in/',
        coverage: 'Online Patta/Chitta, A-Register extract, and FMB sketch viewer.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'IGOD · Tamil Nadu District Directory',
        url: 'https://igod.gov.in/districts',
        coverage: 'District collectorate and taluk revenue contact portals.',
        lastChecked: '2026-12-21',
      },
    ],
    requestSteps: [
      'Fetch the Patta/Chitta, A-Register extract, and FMB (Field Measurement Book) sketch for the exact Survey and Sub-division number (or TSLR extract in town survey areas).',
      'Check if the Patta is a Joint Patta listing multiple co-pattadars and compare FMB side-measurements (G-line / ladder readings) with the online sketch.',
      'Ask the Taluk Survey section for the old-to-new survey correlation (UDR / Natham / Town Survey correlation) if numbers changed across settlements.',
    ],
    objectionSteps: [
      'Confirm the date and time of the Firka Surveyor field inspection directly with the Taluk Survey office or VAO.',
      'Present copies of the FMB sketch and adjoining-holder notice gaps at the time of inspection or file written objections before the Tahsildar prior to final sub-division approval.',
      'If a measurement order is already passed, verify the appeal window and procedure before the Revenue Divisional Officer (RDO) or Survey authority.',
    ],
    provenanceNote:
      'Rural UDR/Natham parcels and municipal Town Survey (TSLR) parcels follow separate sketch registers; verify which register applies to your ward/village.',
  },
  rj: {
    id: 'rj',
    name: 'Rajasthan',
    issuingDepartment: 'Board of Revenue & Settlement Department, Rajasthan',
    lastChecked: '2026-12-21',
    terminology: {
      ror: 'Jamabandi (Khata), Khasra, Girdawari (Crop/Possession Record)',
      map: 'Bhu Naksha (Shajra / Village Map) & Settlement Milan Chhetrafal',
      measurement: 'Seemagyan / Pathargadi (Boundary Demarcation)',
      parcelUnit: 'Khasra No. / Chak / Murabba No.',
      officer: 'Patwari, Inspector Land Records (ILR / Girdawar), Tehsildar',
      appellateAuthority: 'Sub-Divisional Officer (SDO) / Revenue Appellate Authority',
      noticeType: 'Seemagyan / Boundary Demarcation & Hearing Notice',
    },
    portals: [
      {
        label: 'Apna Khata · Rajasthan Jamabandi & Khasra',
        url: 'https://apnakhata.rajasthan.gov.in/',
        coverage: 'Online Jamabandi copies, Khasra lookup, and mutation details.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'Rajasthan Bhu Naksha · Cadastral Parcel Map',
        url: 'https://bhunaksha.rajasthan.gov.in/',
        coverage: 'Digitised village cadastral maps linked to Apna Khata Khasra numbers.',
        lastChecked: '2026-12-21',
      },
    ],
    requestSteps: [
      'Download the Jamabandi and Bhu Naksha view for the revenue village and check whether the Khata is joint (Sajhedari / co-tenants) or divided.',
      'Request a certified Jamabandi, Milan Chhetrafal (old-to-new Khasra conversion), and certified Shajra tracing from the Tehsil / Settlement office if versions conflict.',
      'Obtain the Patwari / ILR demarcation notice schedule showing all neighbouring Khasra numbers notified.',
    ],
    objectionSteps: [
      'Verify the Seemagyan / boundary demarcation date and Tehsil file number directly with the Patwari or Tehsildar office.',
      'Submit written objections listing missing notice pages, unnotified co-tenants, or Shajra vs Bhu Naksha discrepancies and obtain a dated Tehsil receipt.',
      'Check statutory correction/appeal channels (e.g., Land Records Officer / SDO under Rajasthan Land Revenue Act procedures) with qualified local advice.',
    ],
    provenanceNote:
      'Canal/command areas (Murabba/Chak) and resurveyed districts may maintain separate Settlement or Colonisation records; confirm with the Tehsil office.',
  },
  other: {
    id: 'other',
    name: 'Other State or Union Territory',
    issuingDepartment: 'State Revenue / Land Records & Survey Settlement Department',
    lastChecked: '2026-12-21',
    terminology: {
      ror: 'Record of Rights (RoR / Jamabandi / Khatauni / Patta / Adangal)',
      map: 'Cadastral Village Map / Field Measurement Book (FMB / Tippan)',
      measurement: 'Official Boundary Demarcation / Sub-division Survey',
      parcelUnit: 'Survey / Plot / Khasra / Dag / Khata No.',
      officer: 'Patwari / Talathi / VAO / Lekhpal, Revenue Inspector, Tahsildar / Circle Officer / Survey Officer',
      appellateAuthority: 'SDO / RDO / Assistant Director of Survey & Land Records',
      noticeType: 'Official Boundary Demarcation / Survey Hearing Notice',
    },
    portals: [
      {
        label: 'DILRMP · Digital India Land Records Portal',
        url: 'https://dilrmp.gov.in/',
        coverage: 'National land records modernisation portal linking state RoR and BhuNaksha initiatives.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'IGOD · Official District Website Directory',
        url: 'https://igod.gov.in/districts',
        coverage: 'Locate your district administration website and local Revenue / Survey office.',
        lastChecked: '2026-12-21',
      },
      {
        label: 'National Government Services Portal',
        url: 'https://services.india.gov.in/',
        coverage: 'Search state-wise land record, certified copy, and grievance channels.',
        lastChecked: '2026-12-21',
      },
    ],
    requestSteps: [
      'Identify the exact revenue village/ward, taluka/tehsil/circle, and survey/plot reference printed on the notice.',
      'Request a certified copy of the complete notice (including all annexures and sketch pages) plus the latest Record of Rights and certified cadastral map from the issuing office.',
      'If a resurvey or settlement changed plot numbering, ask for the official old-to-new survey correlation register.',
    ],
    objectionSteps: [
      'Verify the hearing date, measurement schedule, and filing office directly with the issuing officer before relying on any printed or forwarded notice.',
      'Document missing notice pages, conflicting map sheets, or unnotified co-sharers/adjoining holders factually without disturbing ground markers.',
      'File written record requests or objections with the competent survey/revenue authority and obtain a dated acknowledgement slip.',
    ],
    provenanceNote:
      'Land record nomenclature, survey statutes, and appeal windows are state-specific; verify exact forms and deadlines on your state revenue portal or at the tehsil/taluk office.',
  },
};

export const EVIDENCE_CHECKLIST_TEMPLATES = [
  {
    id: 'verify_full_notice',
    phase: 'record_gathering',
    label: 'Verify full notice text, seal, signature, and all annexure pages',
    detail:
      'Confirm page count, issuing officer designation, case/file reference, and whether an adjoining-holder schedule or sketch annexure is attached.',
    triggerHint: 'missing_pages',
  },
  {
    id: 'confirm_hearing_date_office',
    phase: 'hearing_prep',
    label: 'Confirm current hearing or measurement date directly with issuing office',
    detail:
      'Check the office notice board, official portal cause list, or inward/outward register for adjournments, corrigenda, or rescheduled dates.',
    triggerHint: 'rescheduled_hearing',
  },
  {
    id: 'gather_certified_ror',
    phase: 'record_gathering',
    label: 'Collect dated certified Record of Rights (RoR) and recent mutation entries',
    detail:
      'Obtain the current RoR extract alongside prior mutation entries to track when shares or subdivisions were recorded.',
    triggerHint: 'always',
  },
  {
    id: 'compare_cadastral_versions',
    phase: 'map_comparison',
    label: 'Compare certified original survey map against digitised/resurvey map',
    detail:
      'Place older settlement sheets (Tippan/FMB/Shajra) beside online BhuNaksha or draft resurvey sheets and note scale, area, and boundary differences.',
    triggerHint: 'map_conflict',
  },
  {
    id: 'verify_joint_parties',
    phase: 'hearing_prep',
    label: 'Confirm notice service status for co-sharers and adjoining parcel holders',
    detail:
      'For joint parcels or shared boundaries, record which co-sharers and adjacent holders received notice using privacy-safe labels.',
    triggerHint: 'joint_parcel',
  },
  {
    id: 'separate_possession_docs',
    phase: 'map_comparison',
    label: 'Separate possession/cultivation evidence from title deeds and survey sheets',
    detail:
      'Keep crop/possession records, tax receipts, and site observations clearly separated from registered deeds and official survey measurements.',
    triggerHint: 'always',
  },
  {
    id: 'prepare_written_objection',
    phase: 'objection_filing',
    label: 'Prepare factual written record request or objection packet with dated receipt plan',
    detail:
      'Reference masked parcel/file IDs, list missing pages or map version differences objectively, and request a stamped inward acknowledgement on submission.',
    triggerHint: 'always',
  },
];

export const SAMPLE_SURVEY_NOTICES = [
  {
    id: 'sample-mh-joint-rescheduled',
    stateId: 'mh',
    title: 'Maharashtra · Joint Parcel Hissa Mojni Notice (Rescheduled + Map Conflict)',
    noticeIssuer: 'Taluka Inspector of Land Records (TILR), Shirur Office',
    villageOrWard: 'Mauje Shirur (Rural), Ward 4',
    rawSurveyRef: 'TILR/MOJNI/2026/4418',
    rawParcelRef: 'Gat No. 318/2B',
    parcelType: 'joint',
    hearingDate: '2026-08-28',
    hearingStatus: 'rescheduled',
    hearingHistory: [
      {
        date: '2026-08-10',
        status: 'adjourned',
        note: 'Original field measurement notice date postponed due to monsoon field access.',
        verifiedWithOffice: false,
      },
      {
        date: '2026-08-28',
        status: 'rescheduled',
        note: 'Corrigendum notice issued for rescheduled demarcation — confirm directly with TILR office.',
        verifiedWithOffice: false,
      },
    ],
    missingPages: ['old_new_table'],
    relatedParties: [
      { id: 'p-mh-1', label: 'Co-sharer A', role: 'co_sharer', noticeServed: 'served' },
      { id: 'p-mh-2', label: 'Co-sharer B', role: 'co_sharer', noticeServed: 'not_served' },
      { id: 'p-mh-3', label: 'Adjoining Holder (East)', role: 'adjoining_holder', noticeServed: 'served' },
    ],
    mapVersions: [
      {
        id: 'm-mh-1',
        sourceLabel: 'Certified 1972 Consolidation Tippan (TILR Copy)',
        versionDate: '1972-04-15',
        recordedArea: '0.84 Hectare',
        scaleNote: '1:2000 original cloth sheet',
        discrepancyNote: 'Shows straight eastern boundary along village cart track.',
      },
      {
        id: 'm-mh-2',
        sourceLabel: 'Digitised Mahabhunakasha Web Overlay',
        versionDate: '2024-09-10',
        recordedArea: '0.79 Hectare',
        scaleNote: 'Digitised vector overlay',
        discrepancyNote: 'Eastern line shifts inward by ~0.05 Ha compared with 1972 Tippan.',
      },
    ],
    notes:
      'Requested Kamjasti Patrak (old-to-new survey correlation) before the rescheduled Mojni date. Do not alter bunds prior to official survey.',
  },
  {
    id: 'sample-ka-missing-pages',
    stateId: 'ka',
    title: 'Karnataka · Phodi / Hadbasth Notice with Missing Annexure Pages',
    noticeIssuer: 'Assistant Director of Land Records (ADLR), Nelamangala Taluk',
    villageOrWard: 'Hobli Kasaba, Revenue Village Sample-South',
    rawSurveyRef: 'MOJINI/PHD/2026/1904',
    rawParcelRef: 'Survey No. 74/3',
    parcelType: 'joint',
    hearingDate: '2026-09-04',
    hearingStatus: 'unconfirmed',
    hearingHistory: [
      {
        date: '2026-09-04',
        status: 'unconfirmed',
        note: 'Printed on Page 1; seal and sketch annexure pages were not attached to the delivered copy.',
        verifiedWithOffice: false,
      },
    ],
    missingPages: ['annexure_sketch', 'adjoining_schedule', 'seal_signature_page'],
    relatedParties: [
      { id: 'p-ka-1', label: 'Joint Khatedar 1', role: 'co_sharer', noticeServed: 'served' },
      { id: 'p-ka-2', label: 'Adjoining Holder (North)', role: 'adjoining_holder', noticeServed: 'unknown' },
    ],
    mapVersions: [
      {
        id: 'm-ka-1',
        sourceLabel: 'Certified Akarband & Hissa Tippan',
        versionDate: '1988-11-02',
        recordedArea: '2 Acre 10 Gunta',
        scaleNote: 'Chain survey Tippan',
        discrepancyNote: 'Matches historical RTC extent.',
      },
      {
        id: 'm-ka-2',
        sourceLabel: 'Draft Resurvey Sketch Extract',
        versionDate: '2026-03-19',
        recordedArea: '2 Acre 04 Gunta',
        scaleNote: 'ETS draft sheet',
        discrepancyNote: 'Shows reduced southern corner; unverified pending missing annexure.',
      },
    ],
    notes:
      'Delivered copy lacked the Hissa sketch annexure and official seal page; written request prepared to inspect the complete file at ADLR office.',
  },
  {
    id: 'sample-up-hadbandi',
    stateId: 'up',
    title: 'Uttar Pradesh · Section 24 Hadbandi Notice (Minjumla Gata)',
    noticeIssuer: 'Sub-Divisional Magistrate (SDM) / Tehsildar Court, Sample Tehsil',
    villageOrWard: 'Gram Sabha Rampur-North, Ward 2',
    rawSurveyRef: 'SDM/SEC24/2026/607',
    rawParcelRef: 'Gata No. 119/2M',
    parcelType: 'single',
    hearingDate: '2026-09-14',
    hearingStatus: 'scheduled',
    hearingHistory: [
      {
        date: '2026-09-14',
        status: 'scheduled',
        note: 'First hearing date on SDM court cause list; confirm directly at Tehsil peshi.',
        verifiedWithOffice: false,
      },
    ],
    missingPages: [],
    relatedParties: [
      { id: 'p-up-1', label: 'Objector / Applicant', role: 'objector', noticeServed: 'served' },
      { id: 'p-up-2', label: 'Adjoining Gata Holder (West)', role: 'adjoining_holder', noticeServed: 'served' },
    ],
    mapVersions: [
      {
        id: 'm-up-1',
        sourceLabel: 'Tehsil Certified Shajra (CH Form 41/45 Era)',
        versionDate: '1991-06-20',
        recordedArea: '0.420 Hectare',
        scaleNote: '1:4000 Shajra sheet',
        discrepancyNote: 'Baseline consolidation map.',
      },
    ],
    notes:
      'Verify whether Gata 119/2M requires formal partition before physical Hadbandi.',
  },
  {
    id: 'sample-tn-fmb',
    stateId: 'tn',
    title: 'Tamil Nadu · FMB Sub-division Survey Notice',
    noticeIssuer: 'Tahsildar & Firka Surveyor, Sample Taluk',
    villageOrWard: 'Revenue Village Karur-East, Block 3',
    rawSurveyRef: 'TN/FMB/2026/8821',
    rawParcelRef: 'Survey No. 205/4A',
    parcelType: 'single',
    hearingDate: '2026-09-22',
    hearingStatus: 'scheduled',
    hearingHistory: [
      {
        date: '2026-09-22',
        status: 'scheduled',
        note: 'Field measurement scheduled; confirm time and surveyor attendance at Taluk office.',
        verifiedWithOffice: false,
      },
    ],
    missingPages: [],
    relatedParties: [
      { id: 'p-tn-1', label: 'Patta Holder (Applicant)', role: 'objector', noticeServed: 'served' },
    ],
    mapVersions: [
      {
        id: 'm-tn-1',
        sourceLabel: 'Certified FMB Sketch (Taluk Survey)',
        versionDate: '2005-02-11',
        recordedArea: '0.31.5 Ares',
        scaleNote: 'FMB G-line sketch',
        discrepancyNote: 'Standard FMB dimensions.',
      },
    ],
    notes: 'Prepared Patta, Chitta, A-Register, and FMB copies for field inspection.',
  },
];
