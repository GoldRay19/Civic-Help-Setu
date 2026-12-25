/**
 * @file cemeteryNavigatorFixtures.js
 * @description Deterministic test fixtures for Public Cemetery Land Record, Plot Allocation
 * and Maintenance Grievance Evidence Navigator (#4901).
 */

export const VALID_PLOT_ENQUIRY_INPUT = Object.freeze({
  jurisdiction: 'Delhi',
  settlementArea: 'municipal_corporation',
  cemeteryKind: 'municipal_public_cemetery',
  trackId: 'plot_record_enquiry',
  cemeteryZoneLabel: 'Ward 42 North Municipal Cemetery Section B',
  checklistStates: {
    'chk-receipt-official-fee': {
      status: 'held',
      referenceSuffix: 'REC-4812',
      noteDate: '2026-12-05',
      summaryNote: 'Paid register copy fee at Zonal Health counter.',
    },
    'chk-corr-written-submission': {
      status: 'held',
      referenceSuffix: 'INW-0934',
      noteDate: '2026-12-07',
      summaryNote: 'Submitted written request for burial register volume extract.',
    },
    'chk-ref-burial-register': {
      status: 'held',
      referenceSuffix: 'REG-19-88',
      noteDate: '2019-06-14',
      summaryNote: 'Register year 2019, Section B plot suffix 88.',
    },
    'chk-ref-grievance-docket': {
      status: 'missing',
      referenceSuffix: '',
      noteDate: '',
      summaryNote: 'Awaiting online portal docket copy.',
    },
  },
  handoffMilestones: [
    {
      id: 'ms-seed-1',
      stageId: 'submitted_to_custodian',
      status: 'acknowledged',
      date: '2026-12-07',
      fromAuthority: 'Family / Applicant',
      toAuthority: 'MCD Burial Wing — Zonal DHO Desk',
      referenceSuffix: 'INW-0934',
      summary: 'Written application for register extract accepted at inward counter.',
    },
    {
      id: 'ms-seed-2',
      stageId: 'authority_handoff',
      status: 'handed_off',
      date: '2026-12-12',
      fromAuthority: 'MCD Burial Wing — Zonal DHO Desk',
      toAuthority: 'MCD Estate / District Revenue Desk',
      referenceSuffix: 'TRN-2210',
      summary: 'Handed off to confirm underlying survey parcel boundary.',
    },
  ],
});

export const UNKNOWN_LOCAL_PROCEDURE_INPUT = Object.freeze({
  jurisdiction: 'Goa',
  settlementArea: 'unknown_area',
  cemeteryKind: 'community_trust_cemetery',
  trackId: 'fee_dispute',
  cemeteryZoneLabel: 'Unlisted peri-urban cemetery trust plot',
  checklistStates: {
    'chk-receipt-unreceipted-demand': {
      status: 'held',
      referenceSuffix: 'UNREC-01',
      noteDate: '2026-12-18',
      summaryNote: 'Counter asked for annual upkeep fee without printed schedule.',
    },
  },
  handoffMilestones: [],
});

export const VALID_PUBLIC_RULE_SUBMISSION = Object.freeze({
  title: 'Pune Municipal Corporation Ward Burial Ground Office Hours Clarification',
  jurisdiction: 'Maharashtra',
  district: 'Pune',
  cemeteryKind: 'municipal_public_cemetery',
  trackId: 'access_concern',
  authorityName: 'Pune Municipal Corporation (PMC) Health Department',
  authorityLevel: 'municipal',
  sourceUrl: 'https://pmc.gov.in/',
  summary:
    'Published gate hours and ramp maintenance escalation desk confirmed for PMC ward public cemeteries.',
});

export const PII_DECEASED_LEAK_PAYLOADS = Object.freeze({
  deceasedName: 'Burial record for Deceased Name: Ramesh Kumar Sharma in Sector 4',
  lateMarker: 'Plot allocation for Late Rajesh Verma S/o Mohan Verma',
  causeOfDeath: 'Cause of death: cardiac arrest noted on slip',
  nextOfKin: 'Next of kin: Sunita Devi mobile 9876543210',
  aadhaar: 'Applicant Aadhaar 1234 5678 9012 for plot verification',
  pan: 'Trustee PAN ABCDE1234F listed in complaint',
  email: 'Send copy to family.contact@example.in',
  gpsCoords: 'Exact grave location 28.6139, 77.2090 in Block C',
  deathCertId: 'Death Certificate No. DC-2024-99887766',
});

export const FORBIDDEN_TITLE_PAYLOAD = Object.freeze({
  title: 'Test Rule',
  jurisdiction: 'Delhi',
  validatedTitle: true,
  ownershipConfirmed: true,
});
