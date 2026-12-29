/**
 * @file catalog.js
 * @description Official-source provenance directory, jurisdiction-specific
 * configuration profiles, RACI authority matrix, non-medical functional
 * accommodation categories, and illustrative sample cases (Issue #7499).
 *
 * All URLs are canonical HTTPS-only government/public-body portals.
 * All sample cases are fictional (`provenance: 'illustrative_sample'`,
 * `officiallyConfirmed: false`) and contain zero sensitive personal or medical data.
 */

import { RECORD_PROVENANCE_TYPES } from './schema.js';

export const CATALOG_METADATA = Object.freeze({
  catalogVersion: '2026.12.1',
  baselineReviewedAt: '2026-12-15',
  disclaimer:
    'Informational preparation and governance guide only. This workspace does not submit accommodation requests, validate disability certificates, collect credentials, or issue official exam decisions.',
});

/**
 * Functional, non-medical accommodation categories.
 * Intentionally avoids collecting diagnoses, disability types, or percentages.
 */
export const ACCOMMODATION_CATEGORIES = Object.freeze([
  Object.freeze({
    id: 'scribe_or_reader',
    label: 'Scribe / Reader Support',
    shortLabel: 'Scribe / Reader',
    description:
      'Clarifying own-scribe vs panel-scribe rules, qualification limits, and advance declaration timelines.',
    requiresAdvanceNotice: true,
  }),
  Object.freeze({
    id: 'compensatory_time',
    label: 'Compensatory Time',
    shortLabel: 'Extra Time',
    description:
      'Checking pro-rata extra minutes per hour of exam duration, including multi-shift and CBT papers.',
    requiresAdvanceNotice: true,
  }),
  Object.freeze({
    id: 'accessible_format',
    label: 'Accessible Paper Format',
    shortLabel: 'Alt Format',
    description:
      'Large print, Braille, screen-reader-compatible digital layout, or magnification settings where permitted.',
    requiresAdvanceNotice: true,
  }),
  Object.freeze({
    id: 'assistive_device_software',
    label: 'Assistive Device / Software',
    shortLabel: 'Assistive Tech',
    description:
      'Pre-exam review rules for permitted screen readers, magnifiers, hearing support, or non-networked aids.',
    requiresAdvanceNotice: true,
  }),
  Object.freeze({
    id: 'accessible_seating_access',
    label: 'Ground-Floor / Accessible Seating',
    shortLabel: 'Seating & Access',
    description:
      'Step-free entry, ramp, lift backup, accessible washroom proximity, lighting, or ergonomic seating.',
    requiresAdvanceNotice: true,
  }),
  Object.freeze({
    id: 'rest_breaks_and_buffer',
    label: 'Structured Breaks & Reporting Buffer',
    shortLabel: 'Breaks & Buffer',
    description:
      'Verifying whether scheduled rest breaks, early entry, or separate seating rooms are allowed by the notice.',
    requiresAdvanceNotice: false,
  }),
]);

export const ACCOMMODATION_CATEGORY_MAP = Object.freeze(
  Object.fromEntries(ACCOMMODATION_CATEGORIES.map((c) => [c.id, c])),
);

/**
 * Official-source provenance directory with explicit dates, rule versions,
 * authority scopes, and review windows.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  Object.freeze({
    id: 'rpwd_act_2016',
    title: 'Rights of Persons with Disabilities Act, 2016 (India Code)',
    authority: 'Legislative Department / India Code',
    url: 'https://www.indiacode.nic.in/',
    jurisdictionScope: 'national',
    ruleVersion: 'Act No. 49 of 2016',
    publishedDate: '2016-12-27',
    checkedDate: '2026-12-10',
    freshnessWindowDays: 180,
    statusNote: 'Core statutory framework; verify subsequent rules, amendments, and exam-specific notifications.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'depwd_scribe_guidelines',
    title: 'DEPwD Written Examination Scribe & Compensatory Time Guidelines',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    url: 'https://depwd.gov.in/',
    jurisdictionScope: 'national',
    ruleVersion: 'OM Ref: 2018 Baseline & 2022 Clarification',
    publishedDate: '2022-08-10',
    checkedDate: '2026-12-12',
    freshnessWindowDays: 120,
    statusNote: 'Baseline guidelines for written exams; recruiting bodies publish implementing circulars per exam cycle.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'dopt_reservation_instructions',
    title: 'DoPT Recruitment & Accessibility Instructions Portal',
    authority: 'Department of Personnel and Training (DoPT)',
    url: 'https://dopt.gov.in/',
    jurisdictionScope: 'central_commission',
    ruleVersion: 'Consolidated OMs (verify latest cycle)',
    publishedDate: '2024-03-15',
    checkedDate: '2026-08-20',
    freshnessWindowDays: 90,
    statusNote: 'Aging check window — re-verify latest Office Memorandum before relying on time limits.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'upsc_exam_notices',
    title: 'UPSC Examination Notices & PwBD Instructions',
    authority: 'Union Public Service Commission (UPSC)',
    url: 'https://upsc.gov.in/',
    jurisdictionScope: 'central_commission',
    ruleVersion: 'Cycle-Specific Notification',
    publishedDate: '2026-02-14',
    checkedDate: '2026-12-08',
    freshnessWindowDays: 60,
    statusNote: 'Each examination notification governs exact own-scribe declaration deadlines and seating format.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'ssc_exam_portal',
    title: 'SSC Examination Notices & Candidate Instructions',
    authority: 'Staff Selection Commission (SSC)',
    url: 'https://ssc.gov.in/',
    jurisdictionScope: 'central_commission',
    ruleVersion: 'SSC Notice Template v2026',
    publishedDate: '2026-05-01',
    checkedDate: '2026-07-10',
    freshnessWindowDays: 60,
    statusNote: 'Stale verification date — check current CBT exam notification for Annexure updates.',
    supersededBy: null,
    isConflicting: true,
  }),
  Object.freeze({
    id: 'ccpd_grievance_portal',
    title: 'Chief Commissioner for Persons with Disabilities (CCPD)',
    authority: 'Office of the CCPD',
    url: 'https://ccdisabilities.nic.in/',
    jurisdictionScope: 'national',
    ruleVersion: 'Statutory Grievance Channel',
    publishedDate: '2025-01-10',
    checkedDate: '2026-11-28',
    freshnessWindowDays: 120,
    statusNote: 'Applies to Central Government / Central establishment matters; confirm appropriate government first.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'cpgrams_portal',
    title: 'CPGRAMS Public Grievance Redressal Portal',
    authority: 'DARPG / Government of India',
    url: 'https://pgportal.gov.in/',
    jurisdictionScope: 'national',
    ruleVersion: 'Central & Linked State Intake',
    publishedDate: '2025-06-01',
    checkedDate: '2026-12-14',
    freshnessWindowDays: 120,
    statusNote: 'External official portal for lodging grievances; never paste credentials into this helper.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'mpsc_portal',
    title: 'Maharashtra Public Service Commission (MPSC)',
    authority: 'State PSC — Maharashtra',
    url: 'https://mpsc.gov.in/',
    jurisdictionScope: 'state_psc',
    ruleVersion: 'State Cycle Notice (verify per advt)',
    publishedDate: '2026-03-04',
    checkedDate: '2026-12-01',
    freshnessWindowDays: 60,
    statusNote: 'State rules and advance-request deadlines vary by advertisement number.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'tnpsc_portal',
    title: 'Tamil Nadu Public Service Commission (TNPSC)',
    authority: 'State PSC — Tamil Nadu',
    url: 'https://tnpsc.gov.in/',
    jurisdictionScope: 'state_psc',
    ruleVersion: 'TNPSC Instructions (verify latest addendum)',
    publishedDate: '2026-01-20',
    checkedDate: '2026-06-15',
    freshnessWindowDays: 60,
    statusNote: 'Source check overdue — verify latest scribe and compensatory time addendum directly on TNPSC.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'kpsc_portal',
    title: 'Karnataka Public Service Commission (KPSC)',
    authority: 'State PSC — Karnataka',
    url: 'https://kpsc.kar.nic.in/',
    jurisdictionScope: 'state_psc',
    ruleVersion: 'State Recruitment Instructions',
    publishedDate: '2025-11-11',
    checkedDate: '2026-12-02',
    freshnessWindowDays: 90,
    statusNote: 'Confirm exam-centre accessibility instructions and regional language scribe availability.',
    supersededBy: null,
    isConflicting: false,
  }),
  Object.freeze({
    id: 'legacy_2013_circular',
    title: 'Legacy Pre-RPwD Scribe Guidelines (Archived Reference)',
    authority: 'Historical Baseline (Superseded)',
    url: 'https://disabilityaffairs.gov.in/',
    jurisdictionScope: 'national',
    ruleVersion: '2013 OM (Superseded)',
    publishedDate: '2013-02-26',
    checkedDate: '2026-11-01',
    freshnessWindowDays: 90,
    statusNote: 'Retained for version history comparison only; superseded by updated DEPwD guidelines.',
    supersededBy: 'depwd_scribe_guidelines',
    isConflicting: false,
  }),
]);

export const OFFICIAL_SOURCE_MAP = Object.freeze(
  Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s])),
);

/**
 * Jurisdiction-specific configuration profiles.
 * Admins/reviewers may apply validated local overrides (never mutating baseline defaults).
 */
export const JURISDICTION_PROFILES = Object.freeze([
  Object.freeze({
    id: 'central_upsc_ssc',
    label: 'Central Government (UPSC / SSC / DoPT)',
    authorityTier: 'central_commission',
    stateCode: 'IN',
    rulePackVersion: 'IN-CENTRAL-2026.4',
    defaultSourceIds: Object.freeze([
      'rpwd_act_2016',
      'depwd_scribe_guidelines',
      'dopt_reservation_instructions',
      'upsc_exam_notices',
      'ssc_exam_portal',
      'ccpd_grievance_portal',
    ]),
    advanceNoticeDays: 14,
    freshnessWindowDays: 60,
    scribePolicySummary:
      'Follow the exact examination notification for own-scribe vs commission-provided scribe annexures and qualification limits.',
    compensatoryTimeNote:
      'Verify minimum compensatory minutes per hour in the active notification before exam day.',
    grievanceChannel: 'Recruiting Commission Helpdesk → Grievance Redressal Officer → CCPD / CPGRAMS',
    localGapNote:
      'Exam-day centre layout (lift status, accessible washroom distance) is typically published only near admit-card release.',
    isComplete: true,
  }),
  Object.freeze({
    id: 'state_mh_mpsc',
    label: 'Maharashtra (MPSC / State Boards)',
    authorityTier: 'state_psc',
    stateCode: 'MH',
    rulePackVersion: 'MH-STATE-2026.2',
    defaultSourceIds: Object.freeze([
      'rpwd_act_2016',
      'depwd_scribe_guidelines',
      'mpsc_portal',
      'cpgrams_portal',
    ]),
    advanceNoticeDays: 21,
    freshnessWindowDays: 60,
    scribePolicySummary:
      'Check each MPSC advertisement for state-specific scribe approval forms and medium/language matching.',
    compensatoryTimeNote:
      'Confirm whether descriptive and objective papers use separate compensatory-time rules.',
    grievanceChannel: 'MPSC Grievance Cell → State Commissioner for Persons with Disabilities',
    localGapNote:
      'Regional district centres may require written confirmation of ground-floor seating ahead of the exam.',
    isComplete: true,
  }),
  Object.freeze({
    id: 'state_tn_tnpsc',
    label: 'Tamil Nadu (TNPSC / State Recruitment)',
    authorityTier: 'state_psc',
    stateCode: 'TN',
    rulePackVersion: 'TN-STATE-2026.1',
    defaultSourceIds: Object.freeze([
      'rpwd_act_2016',
      'depwd_scribe_guidelines',
      'tnpsc_portal',
    ]),
    advanceNoticeDays: 15,
    freshnessWindowDays: 60,
    scribePolicySummary:
      'Verify latest TNPSC addendum for scribe qualification ceiling and proforma submission deadline.',
    compensatoryTimeNote:
      'Pro-rata extra time for variable-duration papers must be confirmed from the official addendum.',
    grievanceChannel: 'TNPSC Controller Helpdesk → State Commissionerate for Welfare of the Differently Abled',
    localGapNote:
      'Source verification overdue on baseline catalog; manual re-verification required.',
    isComplete: false,
  }),
  Object.freeze({
    id: 'state_ka_kpsc',
    label: 'Karnataka (KPSC / District Centres)',
    authorityTier: 'state_psc',
    stateCode: 'KA',
    rulePackVersion: 'KA-STATE-2026.2',
    defaultSourceIds: Object.freeze([
      'rpwd_act_2016',
      'depwd_scribe_guidelines',
      'kpsc_portal',
    ]),
    advanceNoticeDays: 14,
    freshnessWindowDays: 90,
    scribePolicySummary:
      'Confirm bilingual scribe declaration format and advance check-in timing for district exam venues.',
    compensatoryTimeNote:
      'Check active notification for compensatory time and break policies on multi-session exams.',
    grievanceChannel: 'KPSC Grievance Redressal Desk → State Commissioner for Rights of Persons with Disabilities',
    localGapNote:
      'District-level centre accessibility notes vary across taluka exam buildings.',
    isComplete: true,
  }),
  Object.freeze({
    id: 'autonomous_psu_district',
    label: 'Autonomous / PSU / District Testing Centre',
    authorityTier: 'autonomous_psu',
    stateCode: 'IN',
    rulePackVersion: 'AUTONOMOUS-GENERIC-2026.1',
    defaultSourceIds: Object.freeze([
      'rpwd_act_2016',
      'depwd_scribe_guidelines',
      'cpgrams_portal',
    ]),
    advanceNoticeDays: 10,
    freshnessWindowDays: 45,
    scribePolicySummary:
      'Autonomous bodies and PSUs may appoint external CBT testing agencies; confirm whether agency FAQs match the main notification.',
    compensatoryTimeNote:
      'Verify assistive software compatibility and extra-time configuration during mock test windows if offered.',
    grievanceChannel: 'Employer GRO → Central/State Commissioner (depending on appropriate government)',
    localGapNote:
      'Delegated testing agencies often publish incomplete venue accessibility disclosures; expect manual verification.',
    isComplete: false,
  }),
]);

export const JURISDICTION_PROFILE_MAP = Object.freeze(
  Object.fromEntries(JURISDICTION_PROFILES.map((j) => [j.id, j])),
);

/**
 * RACI authority relationship matrix clarifying internal informational roles
 * versus external official decision-making authority.
 */
export const RACI_AUTHORITY_MATRIX = Object.freeze([
  Object.freeze({
    activity: 'Log functional accommodation needs (masked ref)',
    candidate_preparer: 'R',
    support_coordinator: 'C',
    policy_source_verifier: 'I',
    accessibility_reviewer: 'I',
    authority_observer: '—',
    grievance_reviewer: '—',
    officialAuthorityNote: 'Non-official local draft only.',
  }),
  Object.freeze({
    activity: 'Verify official notice, amendment version & check date',
    candidate_preparer: 'I',
    support_coordinator: 'C',
    policy_source_verifier: 'R/A',
    accessibility_reviewer: 'C',
    authority_observer: 'I',
    grievance_reviewer: 'I',
    officialAuthorityNote: 'Cross-checks public official portals.',
  }),
  Object.freeze({
    activity: 'Flag circular conflict, stale rule, or venue gap',
    candidate_preparer: 'R',
    support_coordinator: 'R',
    policy_source_verifier: 'R',
    accessibility_reviewer: 'A',
    authority_observer: 'C',
    grievance_reviewer: 'C',
    officialAuthorityNote: 'Triggers ambiguity hold until reviewed.',
  }),
  Object.freeze({
    activity: 'Resolve ambiguity & document source-backed rationale',
    candidate_preparer: 'I',
    support_coordinator: 'I',
    policy_source_verifier: 'C',
    accessibility_reviewer: 'R/A',
    authority_observer: 'I',
    grievance_reviewer: 'C',
    officialAuthorityNote: 'Enforces separation of duties from raiser when feasible.',
  }),
  Object.freeze({
    activity: 'Approve scribe / compensatory time / seating officially',
    candidate_preparer: '—',
    support_coordinator: '—',
    policy_source_verifier: '—',
    accessibility_reviewer: '—',
    authority_observer: 'External',
    grievance_reviewer: '—',
    officialAuthorityNote: 'STRICTLY outside this app — Recruiting Commission / Exam Centre Superintendent only.',
  }),
  Object.freeze({
    activity: 'Prepare escalation pathway (GRO / CPGRAMS / CCPD)',
    candidate_preparer: 'C',
    support_coordinator: 'C',
    policy_source_verifier: 'C',
    accessibility_reviewer: 'C',
    authority_observer: 'I',
    grievance_reviewer: 'R/A',
    officialAuthorityNote: 'Draft guide only; formal filing occurs on official portals.',
  }),
]);

export const RELATED_WORKFLOW_LINKS = Object.freeze([
  Object.freeze({
    path: '/accommodation-request',
    label: 'Disability Accommodation Request Guide',
    reason: 'Statutory RPwD Act 2016 overview for employment and general requests.',
  }),
  Object.freeze({
    path: '/learn/government-recruitment-application-correction-document-verification-planner',
    label: 'Govt Recruitment Correction & DV Planner',
    reason: 'Application form corrections and document verification planning.',
  }),
  Object.freeze({
    path: '/learn/exam-accommodation-appeal-navigator',
    label: 'Higher Education Exam Accommodation Navigator',
    reason: 'University and higher-education accommodation preparation (distinct from recruitment exams).',
  }),
  Object.freeze({
    path: '/provenance',
    label: 'Data Lineage & Provenance Explorer',
    reason: 'Repository-wide provenance standards for public-service data.',
  }),
]);

/**
 * Fictional, privacy-safe illustrative sample cases covering diverse workflow
 * stages, jurisdictions, freshness states, and ambiguity scenarios.
 */
export const ILLUSTRATIVE_SAMPLE_CASES = Object.freeze([
  Object.freeze({
    id: 'sample-upsc-001',
    maskedCaseRef: 'EXA-UPSC-2026-01',
    examTitle: 'Illustrative Central Civil Exam Cycle',
    jurisdictionId: 'central_upsc_ssc',
    authorityTier: 'central_commission',
    stageId: 'accessibility_review',
    accommodationCategoryIds: ['scribe_or_reader', 'compensatory_time'],
    functionalSummary:
      'Candidate requests clarity on own-scribe advance declaration window and compensatory minutes for objective and written papers.',
    centreAccessibilityNote: 'Ground-floor hall requested; confirm admit-card venue allocation note.',
    sourceIds: ['rpwd_act_2016', 'depwd_scribe_guidelines', 'upsc_exam_notices'],
    examDate: '2027-02-15',
    createdByRole: 'candidate_preparer',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-18',
    provenance: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    isIllustrativeSample: true,
    officiallyConfirmed: false,
    ambiguities: [
      {
        id: 'amb-upsc-1',
        type: 'scribe_qualification_gap',
        status: 'open',
        summary: 'Confirm whether draft notice specifies academic qualification ceiling for own scribe.',
        raisedByRole: 'policy_source_verifier',
        raisedAt: '2026-12-12',
        resolutionNote: '',
        resolvedByRole: null,
        resolvedAt: null,
      },
    ],
    history: [
      {
        version: 1,
        timestamp: '2026-12-01T09:30:00.000Z',
        actorRole: 'candidate_preparer',
        action: 'create_draft',
        summary: 'Created illustrative draft with functional needs only (no medical or identity details).',
        snapshot: {
          stageId: 'intake_draft',
          jurisdictionId: 'central_upsc_ssc',
          accommodationCategoryIds: ['scribe_or_reader', 'compensatory_time'],
          openAmbiguities: 0,
        },
      },
      {
        version: 2,
        timestamp: '2026-12-10T11:15:00.000Z',
        actorRole: 'policy_source_verifier',
        action: 'stage_transition',
        summary: 'Verified RPwD Act 2016 and DEPwD guidelines against exam notice baseline.',
        snapshot: {
          stageId: 'source_verification',
          jurisdictionId: 'central_upsc_ssc',
          accommodationCategoryIds: ['scribe_or_reader', 'compensatory_time'],
          openAmbiguities: 0,
        },
      },
      {
        version: 3,
        timestamp: '2026-12-12T14:20:00.000Z',
        actorRole: 'support_coordinator',
        action: 'stage_transition',
        summary: 'Mapped to Central Commission authority tier and logged scribe qualification question.',
        snapshot: {
          stageId: 'accessibility_review',
          jurisdictionId: 'central_upsc_ssc',
          accommodationCategoryIds: ['scribe_or_reader', 'compensatory_time'],
          openAmbiguities: 1,
        },
      },
    ],
  }),
  Object.freeze({
    id: 'sample-ssc-002',
    maskedCaseRef: 'EXA-SSC-2026-02',
    examTitle: 'Illustrative Multi-Shift CBT Recruitment',
    jurisdictionId: 'central_upsc_ssc',
    authorityTier: 'central_commission',
    stageId: 'ambiguity_hold',
    accommodationCategoryIds: ['assistive_device_software', 'compensatory_time'],
    functionalSummary:
      'Preparing questions on screen-magnifier compatibility and CBT session buffer timing.',
    centreAccessibilityNote: 'Testing agency mock-test environment availability is not disclosed yet.',
    sourceIds: ['rpwd_act_2016', 'depwd_scribe_guidelines', 'ssc_exam_portal', 'legacy_2013_circular'],
    examDate: '2027-01-28',
    createdByRole: 'support_coordinator',
    createdAt: '2026-11-22',
    updatedAt: '2026-12-20',
    provenance: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    isIllustrativeSample: true,
    officiallyConfirmed: false,
    ambiguities: [
      {
        id: 'amb-ssc-1',
        type: 'circular_conflict',
        status: 'open',
        summary: 'CBT FAQ annexure conflicts with baseline DEPwD note regarding assistive software check-in.',
        raisedByRole: 'policy_source_verifier',
        raisedAt: '2026-12-11',
        resolutionNote: '',
        resolvedByRole: null,
        resolvedAt: null,
      },
      {
        id: 'amb-ssc-2',
        type: 'stale_rule_reference',
        status: 'open',
        summary: 'Draft cited legacy 2013 circular alongside current DEPwD guidance; remove superseded citation.',
        raisedByRole: 'accessibility_reviewer',
        raisedAt: '2026-12-14',
        resolutionNote: '',
        resolvedByRole: null,
        resolvedAt: null,
      },
    ],
    history: [
      {
        version: 1,
        timestamp: '2026-11-22T10:00:00.000Z',
        actorRole: 'support_coordinator',
        action: 'create_draft',
        summary: 'Initial CBT accommodation checklist draft created.',
        snapshot: {
          stageId: 'intake_draft',
          jurisdictionId: 'central_upsc_ssc',
          accommodationCategoryIds: ['assistive_device_software', 'compensatory_time'],
          openAmbiguities: 0,
        },
      },
      {
        version: 2,
        timestamp: '2026-12-14T16:40:00.000Z',
        actorRole: 'accessibility_reviewer',
        action: 'ambiguity_hold',
        summary: 'Placed on ambiguity hold due to conflicting FAQ wording and stale 2013 citation.',
        snapshot: {
          stageId: 'ambiguity_hold',
          jurisdictionId: 'central_upsc_ssc',
          accommodationCategoryIds: ['assistive_device_software', 'compensatory_time'],
          openAmbiguities: 2,
        },
      },
    ],
  }),
  Object.freeze({
    id: 'sample-mpsc-003',
    maskedCaseRef: 'EXA-MPSC-2026-03',
    examTitle: 'Illustrative State Service Preliminary Prep',
    jurisdictionId: 'state_mh_mpsc',
    authorityTier: 'state_psc',
    stageId: 'readiness_compiled',
    accommodationCategoryIds: ['accessible_seating_access', 'rest_breaks_and_buffer'],
    functionalSummary:
      'Checklist ready for step-free entry, ground-floor room confirmation, and reporting buffer inquiry.',
    centreAccessibilityNote: 'Request written confirmation of ramp access at district exam building.',
    sourceIds: ['rpwd_act_2016', 'depwd_scribe_guidelines', 'mpsc_portal'],
    examDate: '2027-03-10',
    createdByRole: 'candidate_preparer',
    createdAt: '2026-11-18',
    updatedAt: '2026-12-16',
    provenance: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    isIllustrativeSample: true,
    officiallyConfirmed: false,
    ambiguities: [
      {
        id: 'amb-mpsc-1',
        type: 'centre_feasibility_unknown',
        status: 'resolved',
        summary: 'Confirm whether accessible seating request is submitted before admit card release.',
        raisedByRole: 'candidate_preparer',
        raisedAt: '2026-11-25',
        resolutionNote: 'Verified MPSC instruction: submit seating request via official portal prior to window close.',
        resolvedByRole: 'accessibility_reviewer',
        resolvedAt: '2026-12-10',
      },
    ],
    history: [
      {
        version: 1,
        timestamp: '2026-11-18T08:45:00.000Z',
        actorRole: 'candidate_preparer',
        action: 'create_draft',
        summary: 'Created state exam seating & break checklist.',
        snapshot: {
          stageId: 'intake_draft',
          jurisdictionId: 'state_mh_mpsc',
          accommodationCategoryIds: ['accessible_seating_access', 'rest_breaks_and_buffer'],
          openAmbiguities: 0,
        },
      },
      {
        version: 2,
        timestamp: '2026-12-16T12:10:00.000Z',
        actorRole: 'accessibility_reviewer',
        action: 'stage_transition',
        summary: 'Compiled informational readiness pack after resolving timing ambiguity.',
        snapshot: {
          stageId: 'readiness_compiled',
          jurisdictionId: 'state_mh_mpsc',
          accommodationCategoryIds: ['accessible_seating_access', 'rest_breaks_and_buffer'],
          openAmbiguities: 0,
        },
      },
    ],
  }),
  Object.freeze({
    id: 'sample-tnpsc-004',
    maskedCaseRef: 'EXA-TNPSC-2026-04',
    examTitle: 'Illustrative State Combined Exam Checklist',
    jurisdictionId: 'state_tn_tnpsc',
    authorityTier: 'state_psc',
    stageId: 'grievance_prepared',
    accommodationCategoryIds: ['accessible_format', 'scribe_or_reader'],
    functionalSummary:
      'Escalation pathway drafted to clarify large-print question booklet availability before deadline.',
    centreAccessibilityNote: 'Awaiting official source re-verification on TNPSC portal.',
    sourceIds: ['rpwd_act_2016', 'tnpsc_portal', 'cpgrams_portal'],
    examDate: '2027-01-19',
    createdByRole: 'candidate_preparer',
    createdAt: '2026-11-10',
    updatedAt: '2026-12-19',
    provenance: RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE,
    isIllustrativeSample: true,
    officiallyConfirmed: false,
    ambiguities: [
      {
        id: 'amb-tnpsc-1',
        type: 'jurisdiction_overlap',
        status: 'escalated',
        summary: 'Clarify whether large-print request goes to State PSC controller or district exam coordinator.',
        raisedByRole: 'support_coordinator',
        raisedAt: '2026-12-05',
        resolutionNote: 'Escalated to grievance preparation guide pending direct official portal confirmation.',
        resolvedByRole: 'grievance_reviewer',
        resolvedAt: '2026-12-19',
      },
    ],
    history: [
      {
        version: 1,
        timestamp: '2026-11-10T10:30:00.000Z',
        actorRole: 'candidate_preparer',
        action: 'create_draft',
        summary: 'Opened accessible format preparation draft.',
        snapshot: {
          stageId: 'intake_draft',
          jurisdictionId: 'state_tn_tnpsc',
          accommodationCategoryIds: ['accessible_format', 'scribe_or_reader'],
          openAmbiguities: 0,
        },
      },
      {
        version: 2,
        timestamp: '2026-12-19T15:00:00.000Z',
        actorRole: 'grievance_reviewer',
        action: 'stage_transition',
        summary: 'Prepared informational escalation pathway without lodging any formal filing.',
        snapshot: {
          stageId: 'grievance_prepared',
          jurisdictionId: 'state_tn_tnpsc',
          accommodationCategoryIds: ['accessible_format', 'scribe_or_reader'],
          openAmbiguities: 0,
        },
      },
    ],
  }),
]);
