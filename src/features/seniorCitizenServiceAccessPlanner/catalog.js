/**
 * @file catalog.js
 * @description Jurisdiction-specific configuration profiles, statutory authority
 * hierarchy (Maintenance & Welfare of Parents and Senior Citizens Act, 2007),
 * RACI matrix, cross-links to existing Civic Help Setu senior guides, and
 * 8 illustrative seed records covering every workflow stage & uncertainty state.
 */

import {
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_STATUSES,
  GATE_STATUSES,
  GOVERNANCE_ROLES,
  JURISDICTION_TIERS,
  SERVICE_DOMAINS,
  WORKFLOW_STAGES,
} from './schema.js';

export const EMERGENCY_CONTACTS = Object.freeze([
  {
    number: '14567',
    label: 'Elderline (National Helpline for Senior Citizens)',
    availability: 'Daily 8:00 AM – 8:00 PM IST (toll-free, state-operated nodes)',
    scope: 'Information, pension/legal guidance, abuse response coordination, emotional support',
  },
  {
    number: '112',
    label: 'National Emergency Response Support System',
    availability: '24×7 toll-free',
    scope: 'Immediate danger, violence, medical emergency, or urgent police/ambulance dispatch',
  },
  {
    number: '108 / 102',
    label: 'Public Ambulance Services (State Coverage)',
    availability: '24×7 (check state availability)',
    scope: 'Urgent medical transport to empanelled public hospitals',
  },
]);

export const DEFAULT_JURISDICTION_POLICIES = Object.freeze({
  [JURISDICTION_TIERS.EMERGENCY_HELPLINE]: {
    tier: JURISDICTION_TIERS.EMERGENCY_HELPLINE,
    reviewCadenceDays: 30,
    minDistinctReviewers: 3,
    defaultEscalationWindowDays: 1,
    requireEmergencyCheck: true,
    requireOfflineFallback: true,
    disclaimerText:
      'Emergency numbers are informational routing references. In immediate danger, call 112 or 14567 directly; this tool cannot dispatch responders or log emergency complaints.',
  },
  [JURISDICTION_TIERS.NATIONAL]: {
    tier: JURISDICTION_TIERS.NATIONAL,
    reviewCadenceDays: 90,
    minDistinctReviewers: 3,
    defaultEscalationWindowDays: 30,
    requireEmergencyCheck: true,
    requireOfflineFallback: true,
    disclaimerText:
      'Informational pathway based on published Central Ministry guidance. Eligibility, disbursement, and grievance decisions rest solely with the competent public authority.',
  },
  [JURISDICTION_TIERS.STATE]: {
    tier: JURISDICTION_TIERS.STATE,
    reviewCadenceDays: 90,
    minDistinctReviewers: 3,
    defaultEscalationWindowDays: 30,
    requireEmergencyCheck: true,
    requireOfflineFallback: true,
    disclaimerText:
      'State/UT rules, pension amounts, and portal names vary by jurisdiction. Confirm the latest notification from your State Social Welfare Department before submitting.',
  },
  [JURISDICTION_TIERS.DISTRICT_TRIBUNAL]: {
    tier: JURISDICTION_TIERS.DISTRICT_TRIBUNAL,
    reviewCadenceDays: 60,
    minDistinctReviewers: 2,
    defaultEscalationWindowDays: 45,
    requireEmergencyCheck: true,
    requireOfflineFallback: true,
    disclaimerText:
      'District Tribunal and SDO office procedures are informational summaries only. This planner does not file applications, issue Maintenance Tribunal orders, or provide legal representation.',
  },
});

export const STATUTORY_AUTHORITIES = Object.freeze([
  {
    id: 'elderline-14567',
    name: 'Elderline (14567) — MoSJE / DoSJE',
    tier: JURISDICTION_TIERS.EMERGENCY_HELPLINE,
    mandate: 'National toll-free helpline for senior citizen information, guidance, and field intervention referrals.',
    statute: 'Department of Social Justice & Empowerment operational framework',
    escalationRole: 'First-line triage, information, and warm handoff to district authorities or 112.',
    officialUrl: 'https://elderline.dosje.gov.in/',
  },
  {
    id: 'nsap-ignoaps',
    name: 'NSAP / IGNOAPS — Ministry of Rural Development',
    tier: JURISDICTION_TIERS.NATIONAL,
    mandate: 'National Social Assistance Programme old-age pension guidelines (central contribution + state top-up).',
    statute: 'NSAP Programme Guidelines (subject to state implementation rules)',
    escalationRole: 'BDO / ULB Nodal Officer -> District Social Welfare Officer -> State NSAP Cell -> CPGRAMS.',
    officialUrl: 'https://nsap.nic.in/',
  },
  {
    id: 'jeevan-pramaan',
    name: 'Jeevan Pramaan / Digital Life Certificate Portal',
    tier: JURISDICTION_TIERS.NATIONAL,
    mandate: 'Biometric / face-auth digital life certificate and alternative physical/doorstep submission channels.',
    statute: 'Department of Pension & Pensioners’ Welfare circulars',
    escalationRole: 'Pension Disbursing Bank / Post Office -> Pension Sanctioning Authority -> CPGRAMS Pension Portal.',
    officialUrl: 'https://jeevanpramaan.gov.in/',
  },
  {
    id: 'maintenance-tribunal',
    name: 'Maintenance Tribunal (Sub-Divisional Officer / SDM)',
    tier: JURISDICTION_TIERS.DISTRICT_TRIBUNAL,
    mandate: 'Adjudicates maintenance and welfare applications by senior citizens under the 2007 Act.',
    statute: 'Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (Section 7)',
    escalationRole: 'Conciliation Officer -> Maintenance Tribunal (SDO/SDM) -> Appellate Tribunal (District Magistrate, Section 16).',
    officialUrl: 'https://socialjustice.gov.in/',
  },
  {
    id: 'appellate-tribunal',
    name: 'Appellate Tribunal (District Magistrate / Collector)',
    tier: JURISDICTION_TIERS.DISTRICT_TRIBUNAL,
    mandate: 'Hears appeals from senior citizens aggrieved by an order of a Maintenance Tribunal.',
    statute: 'Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (Section 16)',
    escalationRole: 'Receives appeals against Maintenance Tribunal orders; consult state rules for filing timelines and formats.',
    officialUrl: 'https://socialjustice.gov.in/',
  },
  {
    id: 'dlsa-nalsa',
    name: 'NALSA / SLSA / DLSA Senior Citizen Legal Aid',
    tier: JURISDICTION_TIERS.NATIONAL,
    mandate: 'Legal awareness, panel advocates, and Lok Adalat referral for eligible senior citizens under state schemes.',
    statute: 'Legal Services Authorities Act, 1987 & NALSA (Legal Services to Senior Citizens) Scheme',
    escalationRole: 'Front Office / DLSA -> SLSA -> NALSA grievance/monitoring cell.',
    officialUrl: 'https://nalsa.gov.in/',
  },
  {
    id: 'cpgrams',
    name: 'CPGRAMS (Centralised Public Grievance Redress & Monitoring System)',
    tier: JURISDICTION_TIERS.NATIONAL,
    mandate: 'Central grievance tracking platform for unresolved central/participating-state public service delays.',
    statute: 'DARPG Grievance Redressal Framework',
    escalationRole: 'Nodal Grievance Officer -> Appellate Authority (where applicable). Does not decide court matters.',
    officialUrl: 'https://pgportal.gov.in/',
  },
]);

export const RACI_MATRIX = Object.freeze([
  {
    activity: 'Draft service-access pathway & offline fallback notes',
    [GOVERNANCE_ROLES.CITIZEN_COORDINATOR]: 'I',
    [GOVERNANCE_ROLES.CASE_DRAFTER]: 'R',
    [GOVERNANCE_ROLES.SOURCE_VERIFIER]: 'C',
    [GOVERNANCE_ROLES.ESCALATION_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: 'A',
  },
  {
    activity: 'Verify HTTPS .gov.in / .nic.in links & source dates',
    [GOVERNANCE_ROLES.CITIZEN_COORDINATOR]: 'I',
    [GOVERNANCE_ROLES.CASE_DRAFTER]: 'I',
    [GOVERNANCE_ROLES.SOURCE_VERIFIER]: 'R',
    [GOVERNANCE_ROLES.ESCALATION_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER]: 'I',
    [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: 'A',
  },
  {
    activity: 'Validate statutory escalation ladder & tribunal order',
    [GOVERNANCE_ROLES.CITIZEN_COORDINATOR]: 'I',
    [GOVERNANCE_ROLES.CASE_DRAFTER]: 'I',
    [GOVERNANCE_ROLES.SOURCE_VERIFIER]: 'C',
    [GOVERNANCE_ROLES.ESCALATION_REVIEWER]: 'R',
    [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: 'A',
  },
  {
    activity: 'Audit plain-language, privacy & informational disclaimer',
    [GOVERNANCE_ROLES.CITIZEN_COORDINATOR]: 'I',
    [GOVERNANCE_ROLES.CASE_DRAFTER]: 'I',
    [GOVERNANCE_ROLES.SOURCE_VERIFIER]: 'I',
    [GOVERNANCE_ROLES.ESCALATION_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER]: 'R',
    [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: 'A',
  },
  {
    activity: 'Publish, accept disclaimers, suspend stale & configure policy',
    [GOVERNANCE_ROLES.CITIZEN_COORDINATOR]: 'I',
    [GOVERNANCE_ROLES.CASE_DRAFTER]: 'I',
    [GOVERNANCE_ROLES.SOURCE_VERIFIER]: 'C',
    [GOVERNANCE_ROLES.ESCALATION_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER]: 'C',
    [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: 'A/R',
  },
]);

export const RELATED_SENIOR_GUIDES = Object.freeze([
  {
    title: 'Senior Citizen Helpline Service Scope & Escalation Guide',
    path: '/learn/senior-citizen-helpline-escalation-guide',
    note: 'Detailed helpline scope and call preparation notes.',
  },
  {
    title: 'Senior Citizen Pension Application Status Guide',
    path: '/learn/senior-citizen-pension-application-status-guide',
    note: 'Application status check preparation without sharing credentials.',
  },
  {
    title: 'Senior Citizen Pension Life Certificate Channel Finder',
    path: '/learn/senior-citizen-pension-life-certificate-channel-finder',
    note: 'Doorstep, bank, post-office, and DLC channel comparison.',
  },
  {
    title: 'Senior Citizen Hospital Registration Assistance',
    path: '/learn/senior-hospital-registration-assistance',
    note: 'Visit preparation and accessibility checklist for public hospitals.',
  },
  {
    title: 'Government Old Age Home Admission & Inspection Guide',
    path: '/learn/government-old-age-home-admission-inspection',
    note: 'Public care-home standards and inspection pathways.',
  },
  {
    title: 'Family Maintenance Application Route Explainer',
    path: '/learn/family-maintenance-application-route-explainer',
    note: 'Step-by-step overview of maintenance filing preparation.',
  },
]);

function makeGates({ source = GATE_STATUSES.PENDING, escalation = GATE_STATUSES.PENDING, a11y = GATE_STATUSES.PENDING } = {}) {
  return {
    source_verification:
      typeof source === 'object'
        ? source
        : { status: source, reviewerHandle: source === GATE_STATUSES.APPROVED ? 'SC-SRC-01' : '', reviewedAt: source === GATE_STATUSES.APPROVED ? '2026-12-10' : '', note: '' },
    escalation_authority:
      typeof escalation === 'object'
        ? escalation
        : { status: escalation, reviewerHandle: escalation === GATE_STATUSES.APPROVED ? 'SC-ESC-01' : '', reviewedAt: escalation === GATE_STATUSES.APPROVED ? '2026-12-12' : '', note: '' },
    accessibility_disclaimer:
      typeof a11y === 'object'
        ? a11y
        : { status: a11y, reviewerHandle: a11y === GATE_STATUSES.APPROVED ? 'SC-A11-01' : '', reviewedAt: a11y === GATE_STATUSES.APPROVED ? '2026-12-14' : '', note: '' },
  };
}

export const SEED_RECORDS = Object.freeze([
  {
    id: 'SC-EMG-14567',
    title: 'Elderline 14567 Triage & Emergency Escalation Pathway',
    summary:
      'Coordinates immediate informational triage through Elderline (14567) for abuse, abandonment, pension queries, or care-home guidance, with parallel 112 routing for urgent physical danger.',
    jurisdictionTier: JURISDICTION_TIERS.EMERGENCY_HELPLINE,
    jurisdictionLabel: 'All India (State-Operated Nodes)',
    serviceDomain: SERVICE_DOMAINS.EMERGENCY_SAFETY,
    officialAuthority: 'Department of Social Justice & Empowerment (Elderline 14567)',
    stage: WORKFLOW_STAGES.PUBLISHED,
    drafterHandle: 'SC-DFT-01',
    informationalDisclaimer:
      'Informational routing only. This tool cannot place calls, dispatch police, or record abuse complaints. Call 112 immediately for life-safety emergencies.',
    offlineFallback:
      'Direct toll-free voice call to 14567 (no smartphone needed) or 112 for 24×7 emergency dispatch; visit nearest police station or DSWO desk if phone access is unavailable.',
    sources: [
      {
        id: 'src-14567-1',
        title: 'Elderline — National Helpline for Senior Citizens',
        url: 'https://elderline.dosje.gov.in/',
        publishedDate: '2026-10-15',
        effectiveDate: '2026-10-15',
        verifiedDate: '2026-12-18',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'Elderline Call Officer (14567)',
        channel: 'Toll-free phone (8 AM – 8 PM IST)',
        targetWindowDays: 0,
        expectedOutput: 'Informational guidance and state field-node triage reference (when eligible)',
      },
      {
        level: 2,
        authority: 'District Field Response / DSWO / Police Station',
        channel: 'Warm referral or 112 for urgent safety risk',
        targetWindowDays: 1,
        expectedOutput: 'In-person welfare check or emergency protective assistance by authority',
      },
      {
        level: 3,
        authority: 'State Directorate of Social Welfare / DLSA',
        channel: 'Written representation or DLSA front office',
        targetWindowDays: 7,
        expectedOutput: 'Formal review of unresolved support or legal-aid request',
      },
    ],
    gates: makeGates({
      source: GATE_STATUSES.APPROVED,
      escalation: GATE_STATUSES.APPROVED,
      a11y: GATE_STATUSES.APPROVED,
    }),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-11-01',
        actorHandle: 'SC-DFT-01',
        summary: 'Initial draft pathway for 14567 triage and 112 urgent danger handoff.',
        snapshot: {
          stage: WORKFLOW_STAGES.DRAFT,
          title: 'Elderline 14567 Triage & Emergency Escalation Pathway',
          jurisdictionLabel: 'All India',
          offlineFallback: 'Call 14567 or 112 directly.',
          informationalDisclaimer: 'Informational routing only; call 112 in immediate danger.',
        },
      },
      {
        version: 2,
        updatedAt: '2026-12-12',
        actorHandle: 'SC-ESC-01',
        summary: 'Clarified 8 AM–8 PM IST hours for 14567 and added DSWO/DLSA step.',
        snapshot: {
          stage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
          title: 'Elderline 14567 Triage & Emergency Escalation Pathway',
          jurisdictionLabel: 'All India (State-Operated Nodes)',
          offlineFallback: 'Direct toll-free voice call to 14567 (no smartphone needed) or 112 for 24×7 emergency dispatch.',
          informationalDisclaimer: 'Informational routing only. Call 112 immediately for life-safety emergencies.',
        },
      },
      {
        version: 3,
        updatedAt: '2026-12-18',
        actorHandle: 'SC-APP-01',
        summary: 'Published after three distinct gate approvals with verified source dates.',
        snapshot: {
          stage: WORKFLOW_STAGES.PUBLISHED,
          title: 'Elderline 14567 Triage & Emergency Escalation Pathway',
          jurisdictionLabel: 'All India (State-Operated Nodes)',
          offlineFallback:
            'Direct toll-free voice call to 14567 (no smartphone needed) or 112 for 24×7 emergency dispatch; visit nearest police station or DSWO desk if phone access is unavailable.',
          informationalDisclaimer:
            'Informational routing only. This tool cannot place calls, dispatch police, or record abuse complaints. Call 112 immediately for life-safety emergencies.',
        },
      },
    ],
  },
  {
    id: 'SC-NAT-IGNOAPS',
    title: 'NSAP / IGNOAPS Old-Age Pension Delay Escalation',
    summary:
      'Step-by-step coordination guide for checking delayed old-age pension payments without sharing bank credentials, escalating from local nodal desk to District Social Welfare Officer and CPGRAMS.',
    jurisdictionTier: JURISDICTION_TIERS.NATIONAL,
    jurisdictionLabel: 'National Framework (State Top-Up Rules Vary)',
    serviceDomain: SERVICE_DOMAINS.PENSION_SUBSISTENCE,
    officialAuthority: 'Ministry of Rural Development (NSAP Cell)',
    stage: WORKFLOW_STAGES.PUBLISHED,
    drafterHandle: 'SC-DFT-02',
    informationalDisclaimer:
      'Informational guidance only. Pension sanction, Aadhaar-DBT seeding checks, and disbursement amounts are determined exclusively by the concerned State/UT and Central authorities.',
    offlineFallback:
      'Visit Gram Panchayat / Block Development Office (rural), ULB Social Welfare counter (urban), or CSC with a photocopy of acknowledgment receipt (never share OTPs or PINs).',
    sources: [
      {
        id: 'src-nsap-1',
        title: 'NSAP — National Social Assistance Programme Portal',
        url: 'https://nsap.nic.in/',
        publishedDate: '2026-09-20',
        effectiveDate: '2026-09-20',
        verifiedDate: '2026-12-15',
        availability: 'available',
        conflictNote: '',
      },
      {
        id: 'src-cpg-1',
        title: 'CPGRAMS Public Grievance Redressal Portal',
        url: 'https://pgportal.gov.in/',
        publishedDate: '2026-10-01',
        effectiveDate: '2026-10-01',
        verifiedDate: '2026-12-16',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'Block Development Officer / Municipal Nodal Officer',
        channel: 'In-person helpdesk or State Social Welfare portal',
        targetWindowDays: 15,
        expectedOutput: 'Status clarification (verification pending, bank mapping, or sanction stage)',
      },
      {
        level: 2,
        authority: 'District Social Welfare Officer (DSWO)',
        channel: 'Written representation with dated acknowledgment',
        targetWindowDays: 30,
        expectedOutput: 'Administrative review and correction memo to treasury/bank if warranted',
      },
      {
        level: 3,
        authority: 'State NSAP Cell / CPGRAMS Nodal Officer',
        channel: 'Official state grievance portal or pgportal.gov.in',
        targetWindowDays: 30,
        expectedOutput: 'Tracked grievance response; timelines vary by state',
      },
    ],
    gates: makeGates({
      source: GATE_STATUSES.APPROVED,
      escalation: GATE_STATUSES.APPROVED,
      a11y: GATE_STATUSES.APPROVED,
    }),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-11-18',
        actorHandle: 'SC-DFT-02',
        summary: 'Drafted IGNOAPS escalation ladder covering BDO/ULB, DSWO, and CPGRAMS.',
        snapshot: {
          stage: WORKFLOW_STAGES.DRAFT,
          title: 'NSAP / IGNOAPS Old-Age Pension Delay Escalation',
          jurisdictionLabel: 'National Framework (State Top-Up Rules Vary)',
          offlineFallback: 'Visit BDO/ULB social welfare desk.',
          informationalDisclaimer: 'Informational guidance only; authority decides eligibility.',
        },
      },
      {
        version: 2,
        updatedAt: '2026-12-16',
        actorHandle: 'SC-APP-01',
        summary: 'Published with verified NSAP and CPGRAMS sources.',
        snapshot: {
          stage: WORKFLOW_STAGES.PUBLISHED,
          title: 'NSAP / IGNOAPS Old-Age Pension Delay Escalation',
          jurisdictionLabel: 'National Framework (State Top-Up Rules Vary)',
          offlineFallback:
            'Visit Gram Panchayat / Block Development Office (rural), ULB Social Welfare counter (urban), or CSC with a photocopy of acknowledgment receipt (never share OTPs or PINs).',
          informationalDisclaimer:
            'Informational guidance only. Pension sanction, Aadhaar-DBT seeding checks, and disbursement amounts are determined exclusively by the concerned State/UT and Central authorities.',
        },
      },
    ],
  },
  {
    id: 'SC-DST-TRIB',
    title: 'Maintenance Tribunal & Appellate Filing Coordination (2007 Act)',
    summary:
      'Explains statutory hierarchy between Conciliation Officer, Maintenance Tribunal (SDO/SDM), and Appellate Tribunal (District Magistrate) under the 2007 Act. Flags conflicting state filing-window notices.',
    jurisdictionTier: JURISDICTION_TIERS.DISTRICT_TRIBUNAL,
    jurisdictionLabel: 'District SDO / DM (State Rules Govern Forms)',
    serviceDomain: SERVICE_DOMAINS.MAINTENANCE_TRIBUNAL,
    officialAuthority: 'Sub-Divisional Officer (Maintenance Tribunal) / District Magistrate',
    stage: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    drafterHandle: 'SC-DFT-01',
    informationalDisclaimer:
      'Informational pathway summary only. Does not submit petitions, calculate legally binding awards, or replace an advocate or DLSA legal-aid consultation.',
    offlineFallback:
      'Visit the Sub-Divisional Magistrate / SDO office Maintenance Tribunal counter or District Legal Services Authority (DLSA) front office for assisted paper filing.',
    sources: [
      {
        id: 'src-trib-1',
        title: 'Ministry of Social Justice & Empowerment — Senior Citizens Act',
        url: 'https://socialjustice.gov.in/',
        publishedDate: '2026-07-02',
        effectiveDate: '2026-07-02',
        verifiedDate: '2026-11-28',
        availability: 'available',
        conflictNote:
          'State rules publish differing conciliation-period and application-form annexes across two surveyed districts; requires state-specific override confirmation.',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'Conciliation Officer / Tribunal Counter',
        channel: 'In-person application at SDO/SDM office',
        targetWindowDays: 30,
        expectedOutput: 'Conciliation attempt report where state rules provide conciliation',
      },
      {
        level: 2,
        authority: 'Maintenance Tribunal (SDO / SDM)',
        channel: 'Statutory hearing before Tribunal',
        targetWindowDays: 90,
        expectedOutput: 'Official Tribunal order (subject to Act & state rules)',
      },
      {
        level: 3,
        authority: 'Appellate Tribunal (District Magistrate / Collector)',
        channel: 'Appeal memo under Section 16 (check state rules)',
        targetWindowDays: 60,
        expectedOutput: 'Appellate determination by District Magistrate',
      },
    ],
    gates: makeGates({
      source: GATE_STATUSES.APPROVED,
      escalation: GATE_STATUSES.PENDING,
      a11y: GATE_STATUSES.PENDING,
    }),
    ambiguities: [
      {
        id: 'AMB-SC-01',
        severity: AMBIGUITY_SEVERITIES.BLOCKING,
        status: AMBIGUITY_STATUSES.OPEN,
        summary: 'Conflicting conciliation-window wording between central overview and state tribunal rules.',
        sourceNote: 'Requires state-rule citation before moving out of Ambiguity Hold.',
        raisedBy: 'SC-SRC-01',
        raisedAt: '2026-12-19',
        resolutionNote: '',
      },
    ],
    versions: [
      {
        version: 1,
        updatedAt: '2026-12-01',
        actorHandle: 'SC-DFT-01',
        summary: 'Created Maintenance Tribunal coordination ladder.',
        snapshot: {
          stage: WORKFLOW_STAGES.DRAFT,
          title: 'Maintenance Tribunal & Appellate Filing Coordination (2007 Act)',
          jurisdictionLabel: 'District SDO / DM (State Rules Govern Forms)',
          offlineFallback: 'Visit SDO office Maintenance Tribunal counter.',
          informationalDisclaimer: 'Informational pathway summary only.',
        },
      },
      {
        version: 2,
        updatedAt: '2026-12-19',
        actorHandle: 'SC-SRC-01',
        summary: 'Placed on Ambiguity Hold due to conflicting state conciliation-window notices.',
        snapshot: {
          stage: WORKFLOW_STAGES.AMBIGUITY_HOLD,
          title: 'Maintenance Tribunal & Appellate Filing Coordination (2007 Act)',
          jurisdictionLabel: 'District SDO / DM (State Rules Govern Forms)',
          offlineFallback:
            'Visit the Sub-Divisional Magistrate / SDO office Maintenance Tribunal counter or District Legal Services Authority (DLSA) front office for assisted paper filing.',
          informationalDisclaimer:
            'Informational pathway summary only. Does not submit petitions, calculate legally binding awards, or replace an advocate or DLSA legal-aid consultation.',
        },
      },
    ],
  },
  {
    id: 'SC-NAT-DLC',
    title: 'Life Certificate (Jeevan Pramaan) Failed-Auth Fallback',
    summary:
      'Coordinates non-digital fallback channels (doorstep postman/banker, physical paper certificate) when biometric or face authentication fails for senior pensioners.',
    jurisdictionTier: JURISDICTION_TIERS.NATIONAL,
    jurisdictionLabel: 'All India (Central & Participating State Pensioners)',
    serviceDomain: SERVICE_DOMAINS.LIFE_CERTIFICATE,
    officialAuthority: 'Department of Pension & Pensioners’ Welfare',
    stage: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    drafterHandle: 'SC-DFT-02',
    informationalDisclaimer:
      'Informational coordination guide only. Never share OTPs, Aadhaar biometrics, or banking passwords with unverified callers; official DLC processing occurs only at authorised channels.',
    offlineFallback:
      'Submit physical life certificate at pension-disbursing bank branch, request India Post Payments Bank (IPPB) doorstep service where available, or contact the Pension Sanctioning Authority.',
    sources: [
      {
        id: 'src-dlc-1',
        title: 'Jeevan Pramaan — Official Life Certificate Portal',
        url: 'https://jeevanpramaan.gov.in/',
        publishedDate: '2026-10-22',
        effectiveDate: '2026-10-22',
        verifiedDate: '2026-12-20',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'Pension Disbursing Bank / Post Office Branch',
        channel: 'Counter submission or verified doorstep agent',
        targetWindowDays: 7,
        expectedOutput: 'Physical or digital life-certificate acknowledgment receipt',
      },
      {
        level: 2,
        authority: 'Pension Sanctioning Authority / Branch Manager',
        channel: 'Written request attaching copy of receipt',
        targetWindowDays: 15,
        expectedOutput: 'Manual verification or pension-continuity update',
      },
      {
        level: 3,
        authority: 'CPENGRAMS / Pensioners’ Portal Grievance Cell',
        channel: 'Official portal submission via pensionersportal.gov.in',
        targetWindowDays: 30,
        expectedOutput: 'Escalated grievance tracking update',
      },
    ],
    gates: makeGates({
      source: GATE_STATUSES.APPROVED,
      escalation: GATE_STATUSES.APPROVED,
      a11y: GATE_STATUSES.APPROVED,
    }),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-12-20',
        actorHandle: 'SC-A11-01',
        summary: 'All three review gates approved; ready for publishing approver decision.',
        snapshot: {
          stage: WORKFLOW_STAGES.READY_FOR_PUBLISH,
          title: 'Life Certificate (Jeevan Pramaan) Failed-Auth Fallback',
          jurisdictionLabel: 'All India (Central & Participating State Pensioners)',
          offlineFallback:
            'Submit physical life certificate at pension-disbursing bank branch, request India Post Payments Bank (IPPB) doorstep service where available, or contact the Pension Sanctioning Authority.',
          informationalDisclaimer:
            'Informational coordination guide only. Never share OTPs, Aadhaar biometrics, or banking passwords with unverified callers.',
        },
      },
    ],
  },
  {
    id: 'SC-NAT-LEGAL',
    title: 'Senior Citizen Legal Aid & Lok Adalat Referral Path',
    summary:
      'Maps official legal-aid coordination from DLSA front office through SLSA and NALSA monitoring for maintenance, property-protection, and pension disputes.',
    jurisdictionTier: JURISDICTION_TIERS.NATIONAL,
    jurisdictionLabel: 'All India (State Eligibility Thresholds Vary)',
    serviceDomain: SERVICE_DOMAINS.LEGAL_AID,
    officialAuthority: 'NALSA / State & District Legal Services Authorities',
    stage: WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
    drafterHandle: 'SC-DFT-01',
    informationalDisclaimer:
      'Informational referral guide only. Legal-aid eligibility determinations and advocate assignments are made exclusively by the competent Legal Services Authority.',
    offlineFallback:
      'Walk into the District Legal Services Authority (DLSA) front office at the district court complex or request referral through Elderline 14567.',
    sources: [
      {
        id: 'src-nalsa-1',
        title: 'NALSA — National Legal Services Authority',
        url: 'https://nalsa.gov.in/',
        publishedDate: '2026-08-14',
        effectiveDate: '2026-08-14',
        verifiedDate: '2026-09-05',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'DLSA Front Office / Para-Legal Volunteer',
        channel: 'In-person court complex helpdesk',
        targetWindowDays: 7,
        expectedOutput: 'Intake screening for free legal-aid scheme eligibility',
      },
      {
        level: 2,
        authority: 'State Legal Services Authority (SLSA)',
        channel: 'Written appeal/escalation regarding service delay',
        targetWindowDays: 21,
        expectedOutput: 'Review of panel-advocate or Lok Adalat referral status',
      },
    ],
    gates: makeGates({
      source: GATE_STATUSES.APPROVED,
      escalation: GATE_STATUSES.PENDING,
      a11y: GATE_STATUSES.PENDING,
    }),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-12-04',
        actorHandle: 'SC-DFT-01',
        summary: 'Drafted DLSA -> SLSA referral ladder; source verified, aging source notice active.',
        snapshot: {
          stage: WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
          title: 'Senior Citizen Legal Aid & Lok Adalat Referral Path',
          jurisdictionLabel: 'All India (State Eligibility Thresholds Vary)',
          offlineFallback: 'Walk into the DLSA front office at the district court complex.',
          informationalDisclaimer:
            'Informational referral guide only. Eligibility is decided solely by DLSA/SLSA.',
        },
      },
    ],
  },
  {
    id: 'SC-STA-HLTH',
    title: 'State Senior Citizen Hospital Priority Counter Guide',
    summary:
      'Guidance for navigating dedicated geriatric OPD queues and Ayushman Bharat senior coverage queries at public hospitals. Currently awaiting complete publication/effective dates.',
    jurisdictionTier: JURISDICTION_TIERS.STATE,
    jurisdictionLabel: 'Multi-State Template (Verify Local Hospital Circular)',
    serviceDomain: SERVICE_DOMAINS.HEALTH_HOSPITAL,
    officialAuthority: 'State Health Department / National Health Authority',
    stage: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    drafterHandle: 'SC-DFT-02',
    informationalDisclaimer:
      'Informational preparation checklist only. This workspace does not store medical records, issue health cards, or guarantee priority-counter wait times.',
    offlineFallback:
      'Contact the hospital Medical Superintendent / Helpdesk / Rogi Kalyan Samiti counter; for urgent medical distress call 108/102 or 112.',
    sources: [
      {
        id: 'src-hlth-1',
        title: 'Ministry of Health & Family Welfare — Official Portal',
        url: 'https://mohfw.gov.in/',
        publishedDate: '',
        effectiveDate: '2026-10-01',
        verifiedDate: '2026-12-08',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'Hospital Helpdesk / Geriatric OPD Nodal Desk',
        channel: 'In-person counter',
        targetWindowDays: 0,
        expectedOutput: 'Queue assistance or accessibility support referral',
      },
      {
        level: 2,
        authority: 'Hospital Medical Superintendent / Grievance Officer',
        channel: 'Written note or hospital complaint box',
        targetWindowDays: 7,
        expectedOutput: 'Administrative response on facility access issue',
      },
    ],
    gates: makeGates(),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-12-08',
        actorHandle: 'SC-DFT-02',
        summary: 'Submitted for source review; missing published date triggers Dates Incomplete badge.',
        snapshot: {
          stage: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
          title: 'State Senior Citizen Hospital Priority Counter Guide',
          jurisdictionLabel: 'Multi-State Template (Verify Local Hospital Circular)',
          offlineFallback: 'Contact hospital Medical Superintendent helpdesk or call 108/112.',
          informationalDisclaimer: 'Informational preparation checklist only.',
        },
      },
    ],
  },
  {
    id: 'SC-STA-OLD',
    title: 'Legacy State Pension Portal Mirror (Suspended — Stale)',
    summary:
      'Historical coordination note retained for audit traceability after source verification lapsed beyond 180 days. Suspended from public guidance pending fresh official verification.',
    jurisdictionTier: JURISDICTION_TIERS.STATE,
    jurisdictionLabel: 'State Template (Historical Entry)',
    serviceDomain: SERVICE_DOMAINS.PENSION_SUBSISTENCE,
    officialAuthority: 'State Social Welfare Department',
    stage: WORKFLOW_STAGES.SUSPENDED_STALE,
    drafterHandle: 'SC-DFT-01',
    informationalDisclaimer:
      'Suspended informational record. Do not rely on these outdated escalation windows until re-verified against current official notifications.',
    offlineFallback:
      'Contact the District Social Welfare Officer directly or call Elderline 14567 for current state portal details.',
    sources: [
      {
        id: 'src-old-1',
        title: 'India.gov.in — National Portal Directory',
        url: 'https://services.india.gov.in/',
        publishedDate: '2025-11-10',
        effectiveDate: '2025-11-10',
        verifiedDate: '2026-04-01',
        availability: 'available',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'District Social Welfare Officer',
        channel: 'In-person office visit',
        targetWindowDays: 30,
        expectedOutput: 'Updated state portal confirmation',
      },
    ],
    gates: makeGates({
      source: GATE_STATUSES.APPROVED,
      escalation: GATE_STATUSES.APPROVED,
      a11y: GATE_STATUSES.APPROVED,
    }),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-04-01',
        actorHandle: 'SC-APP-01',
        summary: 'Published historical guidance snapshot.',
        snapshot: {
          stage: WORKFLOW_STAGES.PUBLISHED,
          title: 'Legacy State Pension Portal Mirror (Suspended — Stale)',
          jurisdictionLabel: 'State Template (Historical Entry)',
          offlineFallback: 'Contact District Social Welfare Officer.',
          informationalDisclaimer: 'Historical informational record.',
        },
      },
      {
        version: 2,
        updatedAt: '2026-11-25',
        actorHandle: 'SC-SRC-01',
        summary: 'Suspended automatically after verification age exceeded 180-day threshold.',
        snapshot: {
          stage: WORKFLOW_STAGES.SUSPENDED_STALE,
          title: 'Legacy State Pension Portal Mirror (Suspended — Stale)',
          jurisdictionLabel: 'State Template (Historical Entry)',
          offlineFallback:
            'Contact the District Social Welfare Officer directly or call Elderline 14567 for current state portal details.',
          informationalDisclaimer:
            'Suspended informational record. Do not rely on these outdated escalation windows until re-verified against current official notifications.',
        },
      },
    ],
  },
  {
    id: 'SC-DST-GRV',
    title: 'District Senior Grievance Camp Notice Verification Draft',
    summary:
      'Draft pathway for verifying periodic district-level senior citizen grievance camps. Source endpoint temporarily marked unavailable during pre-review.',
    jurisdictionTier: JURISDICTION_TIERS.DISTRICT_TRIBUNAL,
    jurisdictionLabel: 'District Administration (Draft Template)',
    serviceDomain: SERVICE_DOMAINS.PUBLIC_GRIEVANCE,
    officialAuthority: 'District Collector / Social Welfare Desk',
    stage: WORKFLOW_STAGES.DRAFT,
    drafterHandle: 'SC-DFT-02',
    informationalDisclaimer:
      'Draft informational guide only. Not yet verified or approved for public reliance; confirm camp schedules directly with the District Collector office.',
    offlineFallback:
      'Call the District Collectorate helpline or visit the local tehsil/block notice board for printed camp schedules.',
    sources: [
      {
        id: 'src-grv-1',
        title: 'CPGRAMS State Linkage Directory',
        url: 'https://pgportal.gov.in/',
        publishedDate: '2026-09-01',
        effectiveDate: '2026-09-01',
        verifiedDate: '2026-12-01',
        availability: 'unavailable',
        conflictNote: '',
      },
    ],
    escalationSteps: [
      {
        level: 1,
        authority: 'Tehsil / Block Welfare Desk',
        channel: 'Printed notice board & counter inquiry',
        targetWindowDays: 7,
        expectedOutput: 'Confirmed camp date, venue, and accessibility arrangements',
      },
    ],
    gates: makeGates(),
    ambiguities: [],
    versions: [
      {
        version: 1,
        updatedAt: '2026-12-22',
        actorHandle: 'SC-DFT-02',
        summary: 'Initial draft created while district notice link is unavailable.',
        snapshot: {
          stage: WORKFLOW_STAGES.DRAFT,
          title: 'District Senior Grievance Camp Notice Verification Draft',
          jurisdictionLabel: 'District Administration (Draft Template)',
          offlineFallback:
            'Call the District Collectorate helpline or visit the local tehsil/block notice board for printed camp schedules.',
          informationalDisclaimer:
            'Draft informational guide only. Not yet verified or approved for public reliance.',
        },
      },
    ],
  },
]);
