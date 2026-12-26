/**
 * @file catalog.js
 * @description State-specific land-survey terminology and official portal provenance,
 * neutral record-type explanations, checklists, and explicitly synthetic sample cases (#5492).
 */

export const CATALOG_REFERENCE_DATE = '2026-12-26';

export const SYNTHETIC_FIXTURE_NOTICE =
  'Sample records in this workspace are synthetic training examples. They are not real notices, people, parcels, authorities, or verified cases.';

export const USER_RECORD_NOTICE =
  'This is information entered by the user. Civic Help Setu has not verified the notice, record contents, issuing office, or dates.';

export const NON_DETERMINATION_NOTICE =
  'Non-determination notice: This workspace helps you organize survey notices, map versions, dates, and objection preparation checklists. It does NOT determine land ownership, legal title, boundary lines, encroachment, or legal rights from user-entered data.';

export const HEARING_VERIFICATION_WARNING =
  'Hearing & measurement verification warning: Verify hearing dates, measurement schedules, venue details, and any stated objection date directly with the office named on the notice before acting. A later correction, adjournment, or office update may change an earlier notice; this workspace cannot confirm the current schedule.';

export const RECORD_CATEGORIES = [
  {
    id: 'cadastral_map',
    title: 'Cadastral Map',
    examples: 'Village Survey Map, BhuNaksha, Tippan, FMB Sketch, Resurvey Sheet',
    whatItShows:
      'A map can show the identifiers, mapped shapes, orientation, scale, and nearby features represented by that particular version.',
    whatItDoesNotProve:
      'This workspace cannot establish ownership, possession, or the legally controlling boundary. Record the map title, issuing source, and date because map versions may differ.',
  },
  {
    id: 'ownership_record',
    title: 'Ownership & Title Records vs Record of Rights',
    examples: 'Registered Sale/Partition Deed vs 7/12, RTC (Pahani), Khatauni, Patta, Jamabandi',
    whatItShows:
      'Deeds, revenue extracts, and other entries are different record types. Their exact purpose and legal effect depend on the applicable jurisdiction and document.',
    whatItDoesNotProve:
      'The workspace does not decide ownership, title, shares, or which record controls. Keep document types and issuing authorities distinct when preparing a question for an official.',
  },
  {
    id: 'possession_evidence',
    title: 'Possession Evidence',
    examples: 'Crop/cultivation register (Pik Pahani, Adangal, Girdawari), tax receipts, utility bills, physical bunds',
    whatItShows:
      'May describe a recorded use or an observation for a particular period. Record who created it and when, without treating it as an ownership or boundary decision.',
    whatItDoesNotProve:
      'An observation about use or occupation does not establish ownership or settle a boundary. This workspace does not weigh evidence or resolve disputes.',
  },
  {
    id: 'survey_measurement',
    title: 'Survey & Demarcation Measurements',
    examples: 'Mojni / Phodi / Hadbandi measurement sheet, ETS/total-station log, survey panchnama/mahazar',
    whatItShows:
      'May record measurements, reference points, and observations from a stated survey date. The document itself should identify its source and status.',
    whatItDoesNotProve:
      'This workspace cannot decide whether a measurement is final, valid, or challengeable. Ask the issuing office which version and next step apply to the notice.',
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
    jurisdiction: 'Maharashtra',
    terminology: {
      ror: '7/12 Extract (Satbara) & 8A Khata, Ferfar (Mutation)',
      map: 'Tippan / Gunakar Book / Mahabhunakasha Village Map',
      measurement: 'Mojni (Regular / Tatkal / Hissa Mojni via e-Mojni)',
      parcelUnit: 'Survey No. / Gat No. / Hissa No.',
      officer: 'Use the office named on the notice; this workspace does not infer the competent office.',
      appellateAuthority: 'Not supplied. Ask the issuing office which review route currently applies.',
      noticeType: 'e-Mojni / Hissa Demarcation & Panchnama Notice',
    },
    portals: [
      {
        label: 'Mahabhulekh · 7/12 and 8A Extracts',
        url: 'https://mahabhumi.gov.in/',
        coverage: 'Official Maharashtra land-record services, including Record of Rights services.',
        issuingAuthority: 'Revenue Department, Government of Maharashtra',
        jurisdiction: 'Maharashtra',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'Mahabhunakasha · Parcel Cadastral Map',
        url: 'https://mahabhunakasha.mahabhumi.gov.in/27/',
        coverage: 'Official Maharashtra cadastral map viewer.',
        issuingAuthority: 'Settlement Commissioner and Director of Land Records, Maharashtra',
        jurisdiction: 'Maharashtra',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'e-Mojni Version 2 · Measurement Services',
        url: 'https://emojni2.mahabhumi.gov.in/web/login',
        coverage: 'Official online entry point for Maharashtra land-measurement services; authentication may be required by the government portal.',
        issuingAuthority: 'Settlement Commissioner and Director of Land Records, Maharashtra',
        jurisdiction: 'Maharashtra',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
    ],
    requestSteps: [
      'Use the linked state portal to identify the record or service name shown for this matter; portal availability does not confirm that a record is certified or complete.',
      'If a notice page, annexure, or map version is missing, ask the office named on the notice how to inspect or request the complete record.',
      'Record the exact document name, issuing office, date shown, and response status in the private chronology.',
    ],
    objectionSteps: [
      'Confirm any hearing date, venue, receiving office, and method for submitting an objection directly with the issuing office.',
      'List observable differences between documents by source and date. Do not treat a map comparison or this checklist as a boundary or ownership finding.',
      'Ask the issuing office which local process applies and keep a private copy of any material and acknowledgement you choose to retain.',
    ],
    provenanceNote:
      'The linked portal is a service directory, not confirmation of the office responsible for a particular notice. Confirm the correct office with the issuer.',
  },
  ka: {
    id: 'ka',
    name: 'Karnataka',
    issuingDepartment: 'Department of Survey Settlement and Land Records (SSLR) & Revenue Department',
    jurisdiction: 'Karnataka',
    terminology: {
      ror: 'RTC (Pahani), Khata, Mutation Register (MR)',
      map: 'Tippan, Hissa Tippan, Akarband, Village Map (Dishank / Bhoomi)',
      measurement: 'Phodi (Hissa Phodi / Tatkal Phodi) & Hadbasth Demarcation',
      parcelUnit: 'Survey No. / Hissa No.',
      officer: 'Use the office named on the notice; this workspace does not infer the competent office.',
      appellateAuthority: 'Not supplied. Ask the issuing office which review route currently applies.',
      noticeType: 'Phodi / Hadbasth Survey & Mahazar Notice',
    },
    portals: [
      {
        label: 'Karnataka Land Records · Bhoomi & Mojini Portal',
        url: 'https://landrecords.karnataka.gov.in/',
        coverage: 'Official Karnataka land-record service portal; available services and records depend on the selected service.',
        issuingAuthority: 'Department of Survey, Settlement and Land Records, Government of Karnataka',
        jurisdiction: 'Karnataka',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'IGOD · Karnataka District Revenue Directory',
        url: 'https://igod.gov.in/districts',
        coverage: 'Government directory for locating district administration websites; office responsibility must be confirmed locally.',
        issuingAuthority: 'National Informatics Centre, Government of India',
        jurisdiction: 'India · district directory',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
    ],
    requestSteps: [
      'Use the linked state portal to identify the record or service name shown for this matter; portal availability does not confirm that a record is certified or complete.',
      'If a notice page, annexure, or map version is missing, ask the office named on the notice how to inspect or request the complete record.',
      'Record the exact document name, issuing office, date shown, and response status in the private chronology.',
    ],
    objectionSteps: [
      'Confirm any hearing date, venue, receiving office, and method for submitting an objection directly with the issuing office.',
      'List observable differences between documents by source and date. Do not treat a map comparison or this checklist as a boundary or ownership finding.',
      'Ask the issuing office which local process applies and keep a private copy of any material and acknowledgement you choose to retain.',
    ],
    provenanceNote:
      'The linked portal is a service directory, not confirmation of the office responsible for a particular notice. Confirm the correct office with the issuer.',
  },
  up: {
    id: 'up',
    name: 'Uttar Pradesh',
    issuingDepartment: 'Board of Revenue, Uttar Pradesh (Revenue & Consolidation Authorities)',
    jurisdiction: 'Uttar Pradesh',
    terminology: {
      ror: 'Khatauni (Record of Rights) & Khasra (Field Register)',
      map: 'Shajra / Bhunaksha Village Map, CH Form 41/45 (Consolidation)',
      measurement: 'Hadbandi / Boundary Demarcation (UP Revenue Code Sec. 24)',
      parcelUnit: 'Gata No. / Khasra No. / Minjumla No.',
      officer: 'Use the office named on the notice; this workspace does not infer the competent office.',
      appellateAuthority: 'Not supplied. Ask the issuing office which review route currently applies.',
      noticeType: 'Hadbandi / Paimaish Demarcation Notice',
    },
    portals: [
      {
        label: 'UP Bhulekh · Khatauni & Land Records',
        url: 'https://upbhulekh.gov.in/bhulekh/',
        coverage: 'Board of Revenue land-record computerization portal.',
        issuingAuthority: 'Board of Revenue, Government of Uttar Pradesh',
        jurisdiction: 'Uttar Pradesh',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'UP Bhunaksha · Digitised Village Shajra Map',
        url: 'https://upbhunaksha.gov.in/',
        coverage: 'Official Uttar Pradesh BhuNaksha map portal.',
        issuingAuthority: 'Board of Revenue, Government of Uttar Pradesh',
        jurisdiction: 'Uttar Pradesh',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
    ],
    requestSteps: [
      'Use the linked state portal to identify the record or service name shown for this matter; portal availability does not confirm that a record is certified or complete.',
      'If a notice page, annexure, or map version is missing, ask the office named on the notice how to inspect or request the complete record.',
      'Record the exact document name, issuing office, date shown, and response status in the private chronology.',
    ],
    objectionSteps: [
      'Confirm any hearing date, venue, receiving office, and method for submitting an objection directly with the issuing office.',
      'List observable differences between documents by source and date. Do not treat a map comparison or this checklist as a boundary or ownership finding.',
      'Ask the issuing office which local process applies and keep a private copy of any material and acknowledgement you choose to retain.',
    ],
    provenanceNote:
      'The linked portals identify land-record services; they do not confirm the current office or procedure for a specific notice. Confirm with its issuer.',
  },
  tn: {
    id: 'tn',
    name: 'Tamil Nadu',
    issuingDepartment: 'Department of Survey and Settlement & Revenue Administration, Tamil Nadu',
    jurisdiction: 'Tamil Nadu',
    terminology: {
      ror: 'Patta, Chitta, A-Register, Town Survey Land Register (TSLR)',
      map: 'FMB (Field Measurement Book) Sketch & Village/Town Survey Map',
      measurement: 'Sub-division / Boundary Survey (Firka / Taluk Surveyor)',
      parcelUnit: 'Survey No. / Sub-division No. (or T.S. No. / Ward / Block)',
      officer: 'Use the office named on the notice; this workspace does not infer the competent office.',
      appellateAuthority: 'Not supplied. Ask the issuing office which review route currently applies.',
      noticeType: 'Boundary Demarcation / Sub-division Survey Notice',
    },
    portals: [
      {
        label: 'Tamil Nilam / TN e-Services · Patta, Chitta & FMB',
        url: 'https://eservices.tn.gov.in/',
        coverage: 'Official land-record e-Services; services listed include land-record and survey/map records.',
        issuingAuthority: 'Department of Survey and Settlement, Government of Tamil Nadu',
        jurisdiction: 'Tamil Nadu',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'IGOD · Tamil Nadu District Directory',
        url: 'https://igod.gov.in/districts',
        coverage: 'Government directory for locating district administration websites; office responsibility must be confirmed locally.',
        issuingAuthority: 'National Informatics Centre, Government of India',
        jurisdiction: 'India · district directory',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
    ],
    requestSteps: [
      'Use the linked state portal to identify the record or service name shown for this matter; portal availability does not confirm that a record is certified or complete.',
      'If a notice page, annexure, or map version is missing, ask the office named on the notice how to inspect or request the complete record.',
      'Record the exact document name, issuing office, date shown, and response status in the private chronology.',
    ],
    objectionSteps: [
      'Confirm any hearing date, venue, receiving office, and method for submitting an objection directly with the issuing office.',
      'List observable differences between documents by source and date. Do not treat a map comparison or this checklist as a boundary or ownership finding.',
      'Ask the issuing office which local process applies and keep a private copy of any material and acknowledgement you choose to retain.',
    ],
    provenanceNote:
      'The linked portal lists records and services; it does not confirm which register or procedure applies to a particular notice. Confirm with its issuer.',
  },
  rj: {
    id: 'rj',
    name: 'Rajasthan',
    issuingDepartment: 'Board of Revenue & Settlement Department, Rajasthan',
    jurisdiction: 'Rajasthan',
    terminology: {
      ror: 'Jamabandi (Khata), Khasra, Girdawari (Crop/Possession Record)',
      map: 'Bhu Naksha (Shajra / Village Map) & Settlement Milan Chhetrafal',
      measurement: 'Seemagyan / Pathargadi (Boundary Demarcation)',
      parcelUnit: 'Khasra No. / Chak / Murabba No.',
      officer: 'Use the office named on the notice; this workspace does not infer the competent office.',
      appellateAuthority: 'Not supplied. Ask the issuing office which review route currently applies.',
      noticeType: 'Seemagyan / Boundary Demarcation & Hearing Notice',
    },
    portals: [
      {
        label: 'Apna Khata · Rajasthan Jamabandi & Khasra',
        url: 'https://apnakhata.rajasthan.gov.in/',
        coverage: 'Official Rajasthan land-record portal with Jamabandi and land-service links.',
        issuingAuthority: 'Board of Revenue, Government of Rajasthan',
        jurisdiction: 'Rajasthan',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'Rajasthan BhuNaksha · Cadastral Map',
        url: 'https://www.bhunaksha.rajasthan.gov.in/',
        coverage: 'Official Rajasthan BhuNaksha portal.',
        issuingAuthority: 'Government of Rajasthan · National Informatics Centre portal',
        jurisdiction: 'Rajasthan',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
    ],
    requestSteps: [
      'Use the linked state portal to identify the record or service name shown for this matter; portal availability does not confirm that a record is certified or complete.',
      'If a notice page, annexure, or map version is missing, ask the office named on the notice how to inspect or request the complete record.',
      'Record the exact document name, issuing office, date shown, and response status in the private chronology.',
    ],
    objectionSteps: [
      'Confirm any hearing date, venue, receiving office, and method for submitting an objection directly with the issuing office.',
      'List observable differences between documents by source and date. Do not treat a map comparison or this checklist as a boundary or ownership finding.',
      'Ask the issuing office which local process applies and keep a private copy of any material and acknowledgement you choose to retain.',
    ],
    provenanceNote:
      'The linked portals identify land-record services; they do not confirm the current office or procedure for a particular notice. Confirm with its issuer.',
  },
  other: {
    id: 'other',
    name: 'Other State or Union Territory',
    issuingDepartment: 'State Revenue / Land Records & Survey Settlement Department',
    jurisdiction: 'Select state or Union Territory with the issuing office',
    terminology: {
      ror: 'Record of Rights (RoR / Jamabandi / Khatauni / Patta / Adangal)',
      map: 'Cadastral Village Map / Field Measurement Book (FMB / Tippan)',
      measurement: 'Official Boundary Demarcation / Sub-division Survey',
      parcelUnit: 'Survey / Plot / Khasra / Dag / Khata No.',
      officer: 'Use the office named on the notice; this workspace does not infer the competent office.',
      appellateAuthority: 'Not supplied. Ask the issuing office which review route currently applies.',
      noticeType: 'Official Boundary Demarcation / Survey Hearing Notice',
    },
    portals: [
      {
        label: 'DILRMP · Digital India Land Records Portal',
        url: 'https://dolr.gov.in/offerings/schemes-and-services/details/dilrmp-UTMwMTMtQWa',
        coverage: 'Department of Land Resources overview; land administration and implementation remain state/UT-specific.',
        issuingAuthority: 'Department of Land Resources, Government of India',
        jurisdiction: 'India · central programme overview',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'IGOD · Official District Website Directory',
        url: 'https://igod.gov.in/districts',
        coverage: 'Government directory for locating district administration websites; office responsibility must be confirmed locally.',
        issuingAuthority: 'National Informatics Centre, Government of India',
        jurisdiction: 'India · district directory',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
      {
        label: 'National Government Services Portal',
        url: 'https://services.india.gov.in/',
        coverage: 'Government services directory; check the linked state/authority page for current service details.',
        issuingAuthority: 'National Informatics Centre, Government of India',
        jurisdiction: 'India · service directory',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-12-26',
        sourceStatus: 'official_portal_link_reviewed',
      },
    ],
    requestSteps: [
      'Use the linked government directories to find a state or district land-record service, then confirm that it applies to the location and record type on the notice.',
      'If a notice page, annexure, or map version is missing, ask the office named on the notice how to inspect or request the complete record.',
      'Record the exact document name, issuing office, date shown, and response status in the private chronology.',
    ],
    objectionSteps: [
      'Confirm any hearing date, venue, receiving office, and method for submitting an objection directly with the issuing office.',
      'List observable differences between documents by source and date. Do not treat a map comparison or this checklist as a boundary or ownership finding.',
      'Ask the issuing office which local process applies and keep a private copy of any material and acknowledgement you choose to retain.',
    ],
    provenanceNote:
      'No local rule, deadline, or competent office is supplied for this selection. Confirm the applicable process directly with the office named on the notice.',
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
    label: 'Identify the Record of Rights (RoR) or other record named in the notice',
    detail:
      'Record the document name, source, and date. Whether a certified copy or another record is needed depends on the issuing office and jurisdiction.',
    triggerHint: 'always',
  },
  {
    id: 'compare_cadastral_versions',
    phase: 'map_comparison',
    label: 'Compare available map or survey versions by source and date',
    detail:
      'If multiple versions are available, note their issuing source, date, scale, and the differences you observe. The comparison does not determine which version controls.',
    triggerHint: 'map_conflict',
  },
  {
    id: 'verify_joint_parties',
    phase: 'hearing_prep',
    label: 'Confirm notice service status for co-sharers and adjoining parcel holders',
    detail:
      'For a joint parcel or shared boundary, use privacy-safe labels to record the service status shown in your records. This is not a finding that notice was legally required or properly served.',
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
    label: 'Prepare a factual record request or objection draft for your review',
    detail:
      'List the records, dates, missing pages, and observed differences you want to ask about. Confirm the applicable submission method and any acknowledgement with the issuing office.',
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
    notes: 'Sample preparation note: record names are illustrative; confirm which documents apply with the issuing office.',
  },
].map((notice) => ({ ...notice, recordOrigin: 'synthetic_fixture' }));
