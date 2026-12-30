/**
 * Structured reference catalog for Public University Disability Accommodation
 * and Accessible Examination Compliance Tracker (#5799).
 *
 * Data honesty rules:
 *   - Statutory references link only to official HTTPS .gov.in / .nic.in / .ac.in
 *     portals and carry dataOrigin: 'official_framework'.
 *   - University compliance records use dataOrigin: 'illustrative_sample' to
 *     demonstrate freshness, missing fields, conflicting notices, superseded/
 *     withdrawn versions, and authority isolation without fabricating live
 *     government compliance scores or implying Civic Help Setu verifies them.
 *   - Any field not published by an official source is stored as null with an
 *     entry in unavailableFields — never estimated or invented.
 *   - Zero real citizen data, personal names, phone numbers, emails, or IDs.
 */

export const TRACKER_META = Object.freeze({
  id: 'public-university-disability-accommodation-tracker',
  schemaVersion: '1.0.0',
  referenceDate: '2026-12-30',
  datasetVersion: '2026.12-sample-v1',
  updateCadence: 'National frameworks reviewed quarterly; university notices reviewed before each semester examination cycle.',
  dataOwner: 'Civic Help Setu Higher Education Accessibility Maintainers (Community Transparency Index)',
  disclaimerShort: 'Guidance & Transparency Index — Not an Official University or Government Approval Portal',
});

export const CITIZEN_JOURNEYS = Object.freeze([
  {
    id: 'journey-check-policy',
    title: 'Check published exam accommodation rules',
    audience: 'Prospective & enrolled students, families, student advisors',
    outcome: 'Identify the responsible office, active circular, notice version, and any stale or conflicting clauses before requesting support.',
    boundary: 'Does not determine medical eligibility or approve any accommodation.',
  },
  {
    id: 'journey-prepare-request',
    title: 'Prepare a non-sensitive accommodation readiness brief',
    audience: 'Students with benchmark or functional support needs',
    outcome: 'Complete a 5-step guided preparation workflow with local draft recovery, document checklist, and print-friendly summary.',
    boundary: 'Never submits applications or stores medical/UDID/roll numbers.',
  },
  {
    id: 'journey-handle-conflict',
    title: 'Respond to missing, stale, or conflicting university notices',
    audience: 'Students, disability rights advocates, Equal Opportunity Cells',
    outcome: 'Compare notice versions side-by-side, see DEPwD/RPwD baseline rules, and follow official escalation channels.',
    boundary: 'Cannot adjudicate legal disputes or override university decisions.',
  },
  {
    id: 'journey-submit-update',
    title: 'Submit a public circular update for transparency review',
    audience: 'Community contributors, reviewers, university stewards',
    outcome: 'Flag a newly published, superseded, or withdrawn official notice through duplicate detection and role-aware review.',
    boundary: 'Local preview workflow only; no unmoderated live publishing.',
  },
]);

export const PARTICIPATING_DEPARTMENTS = Object.freeze([
  {
    id: 'depwd-mosje',
    name: 'Department of Empowerment of Persons with Disabilities (DEPwD), MoSJE',
    scope: 'National statutory policy & written examination guidelines',
    role: 'Issues RPwD Act rules and national guidelines for scribe, reader, lab assistant, and compensatory time.',
    officialUrl: 'https://disabilityaffairs.gov.in/',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'ccpd',
    name: 'Chief Commissioner for Persons with Disabilities (CCPD)',
    scope: 'National statutory oversight & grievance redressal',
    role: 'Hears complaints regarding deprivation of rights under the RPwD Act, 2016 including Central Universities.',
    officialUrl: 'https://www.ccdisabilities.nic.in/',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'ugc',
    name: 'University Grants Commission (UGC)',
    scope: 'Higher education regulations & accessibility guidelines',
    role: 'Publishes HEI accessibility standards, Equal Opportunity Cell mandates, and student grievance/ombudsperson regulations.',
    officialUrl: 'https://www.ugc.gov.in/',
    lastVerifiedAt: '2026-11-10T09:30:00Z',
  },
  {
    id: 'university-eoc',
    name: 'University Equal Opportunity Cell (EOC) / Disability Support Office',
    scope: 'Campus-level coordination (per university authority)',
    role: 'Coordinates campus accessibility, assistive aids, and communication between departments and the Controller of Examinations.',
    officialUrl: null,
    lastVerifiedAt: null,
  },
  {
    id: 'university-coe',
    name: 'Office of the Controller of Examinations (CoE)',
    scope: 'Exam execution (per university authority)',
    role: 'Processes confidential accommodation requests, allocates scribes/accessible seating, and approves compensatory time under adopted statutes.',
    officialUrl: null,
    lastVerifiedAt: null,
  },
  {
    id: 'state-commissioner-pwd',
    name: 'State Commissioner for Persons with Disabilities',
    scope: 'State-level statutory oversight (per state)',
    role: 'Handles complaints concerning state public universities, technical universities, and state-funded institutions.',
    officialUrl: null,
    lastVerifiedAt: null,
  },
]);

export const RESPONSIBLE_BOUNDARIES = Object.freeze({
  canDisplay: [
    'Publicly published statutory frameworks (RPwD Act 2016, DEPwD guidelines, UGC regulations) linked to official portals.',
    'Structured compliance disclosures, office roles, notice reference codes, publication dates, and verification timestamps.',
    'Explicitly marked missing, stale, conflicting, superseded, withdrawn, or unverified fields.',
    'Plain-language preparation checklists and official escalation pathways.',
  ],
  cannotDo: [
    'Approve, deny, or guarantee examination accommodations or scribe eligibility.',
    'Accept medical records, disability certificates, UDID numbers, or exam roll numbers.',
    'Claim live synchronization with any university ERP, SAMARTH portal, or government database.',
    'Replace legal counsel, Equal Opportunity Cells, Controllers of Examinations, CCPD, or State Commissioners.',
  ],
});

export const STATUTORY_FRAMEWORKS = Object.freeze([
  {
    id: 'rpwd-2016',
    title: 'Rights of Persons with Disabilities (RPwD) Act, 2016',
    issuer: 'Ministry of Law and Justice / DEPwD',
    referenceCode: 'Act No. 49 of 2016 (Sections 16, 17, 18, 32)',
    url: 'https://disabilityaffairs.gov.in/',
    publishedAt: '2016-12-27',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
    dataOrigin: 'official_framework',
    keySummary:
      'Requires inclusive higher education, reasonable accommodation, accessible infrastructure, and appropriate modifications in the examination system.',
  },
  {
    id: 'depwd-exam-2018',
    title: 'DEPwD Guidelines for Conducting Written Examination for Persons with Benchmark Disabilities',
    issuer: 'DEPwD, Ministry of Social Justice and Empowerment',
    referenceCode: 'F. No. 34-02/2015-DD-III',
    url: 'https://disabilityaffairs.gov.in/',
    publishedAt: '2018-08-29',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
    dataOrigin: 'official_framework',
    keySummary:
      'Establishes baseline provisions such as option of scribe/reader/lab assistant, minimum 20 minutes compensatory time per hour of examination, and accessible seating/formats.',
  },
  {
    id: 'ugc-accessibility-guidelines',
    title: 'UGC Accessibility Guidelines and Standards for Higher Education Institutions',
    issuer: 'University Grants Commission (UGC)',
    referenceCode: 'UGC Accessibility Framework (Check current circular on ugc.gov.in)',
    url: 'https://www.ugc.gov.in/',
    publishedAt: '2022-04-01',
    lastVerifiedAt: '2026-11-10T09:30:00Z',
    dataOrigin: 'official_framework',
    keySummary:
      'Guides universities on accessible digital portals, Equal Opportunity Cells, assistive technology labs, and inclusive assessment arrangements.',
  },
  {
    id: 'ccpd-redressal',
    title: 'CCPD Statutory Complaint & Redressal Guidance',
    issuer: 'Office of the Chief Commissioner for Persons with Disabilities',
    referenceCode: 'RPwD Act Section 75–76 Redressal Channel',
    url: 'https://www.ccdisabilities.nic.in/',
    publishedAt: '2023-06-01',
    lastVerifiedAt: '2026-11-15T10:00:00Z',
    dataOrigin: 'official_framework',
    keySummary:
      'Provides the official escalation channel if an institution declines reasonable accommodation or fails to adopt applicable statutory safeguards.',
  },
]);

/**
 * Distinct university governing authorities. Filtering strictly respects
 * authorityId so records from different authorities are never mixed silently.
 */
export const UNIVERSITY_AUTHORITIES = Object.freeze([
  {
    id: 'auth-central-moe',
    label: 'Central University Authority (MoE / UGC Framework)',
    authorityType: 'central_university',
    oversightBody: 'Chief Commissioner for Persons with Disabilities (CCPD) & UGC',
    stateScope: 'National (Central Institutions)',
  },
  {
    id: 'auth-state-mh',
    label: 'Maharashtra State Public University Authority',
    authorityType: 'state_university',
    oversightBody: 'Maharashtra State Commissioner for Persons with Disabilities & State Higher Education Dept.',
    stateScope: 'Maharashtra',
  },
  {
    id: 'auth-tech-ka',
    label: 'Karnataka Technical University Authority',
    authorityType: 'technical_university',
    oversightBody: 'Karnataka State Commissioner for PwD & Department of Higher Education',
    stateScope: 'Karnataka',
  },
  {
    id: 'auth-state-up',
    label: 'Uttar Pradesh State University Authority',
    authorityType: 'state_university',
    oversightBody: 'UP State Commissioner for Persons with Disabilities & Dept. of Higher Education',
    stateScope: 'Uttar Pradesh',
  },
  {
    id: 'auth-open-tn',
    label: 'Tamil Nadu Open & Distance University Authority',
    authorityType: 'open_university',
    oversightBody: 'Tamil Nadu State Commissioner for Welfare of Differently Abled & Higher Education Dept.',
    stateScope: 'Tamil Nadu',
  },
  {
    id: 'auth-state-od',
    label: 'Odisha State Public University Authority',
    authorityType: 'state_university',
    oversightBody: 'Odisha State Commissioner for Persons with Disabilities',
    stateScope: 'Odisha',
  },
]);

/**
 * Structured illustrative compliance records demonstrating every required
 * transparency state: fresh aligned, aging, stale (>180 days), conflicting,
 * incomplete/unavailable fields, superseded/withdrawn notices, and unverified.
 *
 * All names of universities are generic regional descriptors marked as
 * illustrative_sample so zero claim is fabricated against a real institution.
 */
export const COMPLIANCE_RECORDS = Object.freeze([
  {
    id: 'rec-dl-central-sample-01',
    universityName: 'Illustrative Central University — North Delhi Campus',
    authorityId: 'auth-central-moe',
    authorityType: 'central_university',
    dataOrigin: 'illustrative_sample',
    location: {
      state: 'Delhi',
      district: 'North Delhi',
      municipality: 'Civil Lines',
    },
    complianceStatus: 'published_aligned',
    publishedAt: '2026-09-12',
    lastVerifiedAt: '2026-12-01T09:00:00Z',
    requestLeadTimeDays: 14,
    compensatoryMinutesPerHour: 20,
    grievanceSlaDays: 7,
    accessibleVenueInventoryPublished: true,
    accommodations: [
      'scribe_and_reader',
      'compensatory_time',
      'accessible_format',
      'assistive_technology',
      'accessible_venue_seating',
      'rest_breaks_and_medical_access',
      'sign_language_interpreter',
    ],
    unavailableFields: [],
    conflictSummary: null,
    baselineComparison: {
      depwdCompensatoryMinutes: 20,
      publishedCompensatoryMinutes: 20,
      aligned: true,
    },
    responsibleOffices: [
      {
        officeName: 'Equal Opportunity Cell (Illustrative Sample)',
        role: 'Accessibility coordination & assistive technology desk',
        accessibilityFeatures: 'Ground-floor desk, screen-reader workstation noted in sample notice',
        officeHours: 'Mon–Fri, 10:00–17:00 IST (check current circular)',
        portalUrl: 'https://www.ugc.gov.in/',
        contactPublished: false,
      },
      {
        officeName: 'Office of the Controller of Examinations (Illustrative Sample)',
        role: 'Confidential accommodation approval & scribe allocation',
        accessibilityFeatures: 'Ground-floor examination halls listed for mobility access',
        officeHours: 'Mon–Fri, 10:00–16:30 IST (check current circular)',
        portalUrl: 'https://disabilityaffairs.gov.in/',
        contactPublished: false,
      },
    ],
    sourceDocuments: [
      {
        id: 'doc-dl-01-v2',
        version: '2.0',
        title: 'Inclusive Examination Accommodation Circular (Sample v2.0)',
        referenceCode: 'SAMPLE/COE/EOC/2026/014',
        state: 'current',
        publishedAt: '2026-09-12',
        lastVerifiedAt: '2026-12-01T09:00:00Z',
        url: 'https://disabilityaffairs.gov.in/',
        supersedesId: 'doc-dl-01-v1',
        withdrawnReason: null,
        terms: {
          leadTimeDays: '14 days before exam start',
          compensatoryTime: '20 minutes per hour (minimum)',
          scribeOption: 'University-panel or candidate-arranged scribe allowed',
          digitalPaperFormat: 'Accessible PDF / screen-reader compatible on request',
          decisionWindow: 'Written response within 7 working days',
        },
        summary: 'Aligns sample campus procedure with DEPwD 2018 baseline, adds screen-reader format option, and clarifies 7-day written decision window.',
      },
      {
        id: 'doc-dl-01-v1',
        version: '1.0',
        title: 'Examination Support Notice (Sample v1.0 — Superseded)',
        referenceCode: 'SAMPLE/COE/2024/008',
        state: 'superseded',
        publishedAt: '2024-03-10',
        lastVerifiedAt: '2025-01-20T10:00:00Z',
        url: 'https://disabilityaffairs.gov.in/',
        supersedesId: null,
        withdrawnReason: null,
        terms: {
          leadTimeDays: '21 days before exam start',
          compensatoryTime: '20 minutes per hour (visual impairment only)',
          scribeOption: 'University-panel scribe only',
          digitalPaperFormat: 'Not published in v1.0',
          decisionWindow: 'Not specified in v1.0',
        },
        summary: 'Older sample version retained for provenance; superseded by v2.0 to remove restrictive wording and add digital paper formats.',
      },
    ],
    auditHistory: [
      {
        id: 'evt-dl-01',
        type: 'notice_recorded',
        occurredAt: '2024-03-10T09:00:00Z',
        actorRole: 'authority_steward',
        sourceAttribution: 'SAMPLE/COE/2024/008 (illustrative fixture)',
        note: 'Initial sample examination support notice v1.0 catalogued.',
      },
      {
        id: 'evt-dl-02',
        type: 'notice_superseded',
        occurredAt: '2026-09-12T11:30:00Z',
        actorRole: 'record_reviewer',
        sourceAttribution: 'SAMPLE/COE/EOC/2026/014 (illustrative fixture)',
        note: 'Marked v1.0 superseded after v2.0 broadened scribe & format coverage.',
      },
      {
        id: 'evt-dl-03',
        type: 'verification_checked',
        occurredAt: '2026-12-01T09:00:00Z',
        actorRole: 'authority_steward',
        sourceAttribution: 'DEPwD statutory baseline cross-check (https://disabilityaffairs.gov.in/)',
        note: 'Fixture reference date checked; NOT a live university ERP status.',
      },
    ],
  },
  {
    id: 'rec-mh-state-sample-02',
    universityName: 'Illustrative State Public University — Pune',
    authorityId: 'auth-state-mh',
    authorityType: 'state_university',
    dataOrigin: 'illustrative_sample',
    location: {
      state: 'Maharashtra',
      district: 'Pune',
      municipality: 'Pune Municipal Corporation',
    },
    complianceStatus: 'conflicting_notices',
    publishedAt: '2026-07-05',
    lastVerifiedAt: '2026-10-18T08:15:00Z',
    requestLeadTimeDays: 21,
    compensatoryMinutesPerHour: 15,
    grievanceSlaDays: null,
    accessibleVenueInventoryPublished: false,
    accommodations: [
      'scribe_and_reader',
      'compensatory_time',
      'accessible_venue_seating',
    ],
    unavailableFields: [
      'grievanceSlaDays (written grievance response timeline not published)',
      'accessibleVenueInventoryPublished (lift/ramp audit per exam block not published)',
      'digitalFormatPolicy (screen-reader/Braille request workflow unavailable)',
    ],
    conflictSummary:
      'Sample faculty notice specifies 15 minutes/hour compensatory time, which conflicts with the DEPwD 2018 statutory baseline of at least 20 minutes/hour. Verify directly with the Controller of Examinations and State Commissioner for PwD before exam day.',
    baselineComparison: {
      depwdCompensatoryMinutes: 20,
      publishedCompensatoryMinutes: 15,
      aligned: false,
    },
    responsibleOffices: [
      {
        officeName: 'Examination Accommodation Desk (Illustrative Sample)',
        role: 'Exam-time seating & scribe letter intake',
        accessibilityFeatures: 'Unavailable — not published in sample source',
        officeHours: 'Mon–Fri, 10:30–17:00 IST (unverified)',
        portalUrl: null,
        contactPublished: false,
      },
    ],
    sourceDocuments: [
      {
        id: 'doc-mh-02-v1',
        version: '1.1',
        title: 'Faculty Exam Circular — Conflicting Compensatory Time Clause (Sample)',
        referenceCode: 'SAMPLE/MH/EXAM/2026/109',
        state: 'current',
        publishedAt: '2026-07-05',
        lastVerifiedAt: '2026-10-18T08:15:00Z',
        url: 'https://disabilityaffairs.gov.in/',
        supersedesId: null,
        withdrawnReason: null,
        terms: {
          leadTimeDays: '21 days before exam start',
          compensatoryTime: '15 minutes per hour (CONFLICTS with DEPwD 20 min/hr baseline)',
          scribeOption: 'Prior medical board letter requested',
          digitalPaperFormat: 'Unavailable — not published',
          decisionWindow: 'Unavailable — not published',
        },
        summary: 'Retained with conflict flag so students can see the discrepancy against national guidelines and ask for written clarification.',
      },
    ],
    auditHistory: [
      {
        id: 'evt-mh-01',
        type: 'notice_recorded',
        occurredAt: '2026-07-05T12:00:00Z',
        actorRole: 'community_contributor',
        sourceAttribution: 'SAMPLE/MH/EXAM/2026/109 (illustrative fixture)',
        note: 'Sample circular logged with incomplete venue and SLA fields.',
      },
      {
        id: 'evt-mh-02',
        type: 'conflict_flagged',
        occurredAt: '2026-10-18T08:15:00Z',
        actorRole: 'record_reviewer',
        sourceAttribution: 'Comparison against DEPwD F. No. 34-02/2015-DD-III',
        note: 'Flagged 15 min/hr vs 20 min/hr statutory baseline conflict for citizen warning.',
      },
    ],
  },
  {
    id: 'rec-ka-tech-sample-03',
    universityName: 'Illustrative Technical University — Bengaluru Urban',
    authorityId: 'auth-tech-ka',
    authorityType: 'technical_university',
    dataOrigin: 'illustrative_sample',
    location: {
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'BBMP',
    },
    complianceStatus: 'partially_published',
    publishedAt: '2025-11-02',
    lastVerifiedAt: '2026-02-14T11:00:00Z',
    requestLeadTimeDays: 10,
    compensatoryMinutesPerHour: 20,
    grievanceSlaDays: 15,
    accessibleVenueInventoryPublished: true,
    accommodations: [
      'scribe_and_reader',
      'compensatory_time',
      'assistive_technology',
      'exam_fee_or_portal_access',
    ],
    unavailableFields: [
      'signLanguageInterpreterProtocol (not published in exam circular)',
      'restBreakMedicalAccessRules (not detailed for practical lab exams)',
    ],
    conflictSummary: null,
    baselineComparison: {
      depwdCompensatoryMinutes: 20,
      publishedCompensatoryMinutes: 20,
      aligned: true,
    },
    responsibleOffices: [
      {
        officeName: 'Student Accessibility & Lab Support Cell (Illustrative Sample)',
        role: 'Assistive software setup & screen-reader lab exams',
        accessibilityFeatures: 'Wheelchair-accessible lab wing noted in sample record',
        officeHours: 'Mon–Fri, 09:30–16:30 IST (stale; verify before visit)',
        portalUrl: 'https://www.ugc.gov.in/',
        contactPublished: false,
      },
    ],
    sourceDocuments: [
      {
        id: 'doc-ka-03-v2',
        version: '2.0',
        title: 'Technical Lab & Theory Accessible Examination Note (Sample — Aging/Stale)',
        referenceCode: 'SAMPLE/KA/TECH/2025/042',
        state: 'current',
        publishedAt: '2025-11-02',
        lastVerifiedAt: '2026-02-14T11:00:00Z',
        url: 'https://www.ugc.gov.in/',
        supersedesId: 'doc-ka-03-v1',
        withdrawnReason: null,
        terms: {
          leadTimeDays: '10 days before exam start',
          compensatoryTime: '20 minutes per hour',
          scribeOption: 'Technical scribe background allowed subject to CoE review',
          digitalPaperFormat: 'Digital code editor magnification permitted',
          decisionWindow: '15 working days',
        },
        summary: 'Source check is older than 180 days — treat timings and portal accessibility statements as stale pending re-verification.',
      },
      {
        id: 'doc-ka-03-v1',
        version: '1.0',
        title: 'Interim Practical Exam Relaxation Memo (Sample — Withdrawn)',
        referenceCode: 'SAMPLE/KA/TECH/2025/011',
        state: 'withdrawn',
        publishedAt: '2025-04-04',
        lastVerifiedAt: '2025-09-01T10:00:00Z',
        url: 'https://www.ugc.gov.in/',
        supersedesId: null,
        withdrawnReason: 'Withdrawn after academic council replaced interim rules with SAMPLE/KA/TECH/2025/042 covering practical lab assistive software.',
        terms: {
          leadTimeDays: '30 days before practical exam',
          compensatoryTime: 'Not specified for labs',
          scribeOption: 'No lab assistant rule published',
          digitalPaperFormat: 'Not available',
          decisionWindow: 'Not specified',
        },
        summary: 'Explicitly withdrawn interim memo; do not rely on this circular for upcoming examinations.',
      },
    ],
    auditHistory: [
      {
        id: 'evt-ka-01',
        type: 'notice_withdrawn',
        occurredAt: '2025-11-02T10:30:00Z',
        actorRole: 'authority_steward',
        sourceAttribution: 'SAMPLE/KA/TECH/2025/011 withdrawn notice (illustrative)',
        note: 'Marked interim practical memo as withdrawn and linked replacement circular.',
      },
      {
        id: 'evt-ka-02',
        type: 'verification_checked',
        occurredAt: '2026-02-14T11:00:00Z',
        actorRole: 'record_reviewer',
        sourceAttribution: 'Periodic review log (illustrative)',
        note: 'Last checked in Feb 2026; now flagged stale (>180 days).',
      },
    ],
  },
  {
    id: 'rec-up-state-sample-04',
    universityName: 'Illustrative State University — Lucknow',
    authorityId: 'auth-state-up',
    authorityType: 'state_university',
    dataOrigin: 'illustrative_sample',
    location: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      municipality: 'Lucknow Municipal Corporation',
    },
    complianceStatus: 'partially_published',
    publishedAt: '2026-08-20',
    lastVerifiedAt: '2026-11-28T10:00:00Z',
    requestLeadTimeDays: null,
    compensatoryMinutesPerHour: 20,
    grievanceSlaDays: null,
    accessibleVenueInventoryPublished: false,
    accommodations: [
      'scribe_and_reader',
      'compensatory_time',
      'rest_breaks_and_medical_access',
    ],
    unavailableFields: [
      'requestLeadTimeDays (advance submission deadline not published)',
      'grievanceSlaDays (escalation response SLA unavailable)',
      'accessibleVenueInventoryPublished (accessible hall directory not published)',
    ],
    conflictSummary: null,
    baselineComparison: {
      depwdCompensatoryMinutes: 20,
      publishedCompensatoryMinutes: 20,
      aligned: true,
    },
    responsibleOffices: [
      {
        officeName: 'Proctor / Equal Opportunity Nodal Desk (Illustrative Sample)',
        role: 'Nodal referral desk for exam accessibility requests',
        accessibilityFeatures: 'Ground-floor enquiry counter reported in sample; ramp width unpublished',
        officeHours: 'Unavailable — verify office hours with university registrar',
        portalUrl: null,
        contactPublished: false,
      },
    ],
    sourceDocuments: [
      {
        id: 'doc-up-04-v1',
        version: '1.0',
        title: 'Annual Exam Handbook Accessibility Excerpt (Sample — Incomplete)',
        referenceCode: 'SAMPLE/UP/REG/2026/027',
        state: 'current',
        publishedAt: '2026-08-20',
        lastVerifiedAt: '2026-11-28T10:00:00Z',
        url: 'https://disabilityaffairs.gov.in/',
        supersedesId: null,
        withdrawnReason: null,
        terms: {
          leadTimeDays: 'Unavailable — not published in excerpt',
          compensatoryTime: '20 minutes per hour',
          scribeOption: 'Permitted on advance request; exact days unpublished',
          digitalPaperFormat: 'Unavailable — not published',
          decisionWindow: 'Unavailable — not published',
        },
        summary: 'Demonstrates honest handling of incomplete public handbooks: unpublished deadlines are shown as unavailable rather than estimated.',
      },
    ],
    auditHistory: [
      {
        id: 'evt-up-01',
        type: 'field_marked_unavailable',
        occurredAt: '2026-11-28T10:00:00Z',
        actorRole: 'record_reviewer',
        sourceAttribution: 'SAMPLE/UP/REG/2026/027 review',
        note: 'Marked advance deadline, SLA, and venue inventory as unavailable instead of estimating.',
      },
    ],
  },
  {
    id: 'rec-tn-open-sample-05',
    universityName: 'Illustrative Open & Distance University — Chennai',
    authorityId: 'auth-open-tn',
    authorityType: 'open_university',
    dataOrigin: 'illustrative_sample',
    location: {
      state: 'Tamil Nadu',
      district: 'Chennai',
      municipality: 'Greater Chennai Corporation',
    },
    complianceStatus: 'published_aligned',
    publishedAt: '2026-09-01',
    lastVerifiedAt: '2026-09-22T14:00:00Z',
    requestLeadTimeDays: 15,
    compensatoryMinutesPerHour: 20,
    grievanceSlaDays: 10,
    accessibleVenueInventoryPublished: true,
    accommodations: [
      'scribe_and_reader',
      'compensatory_time',
      'accessible_format',
      'assistive_technology',
      'exam_fee_or_portal_access',
      'accessible_venue_seating',
    ],
    unavailableFields: ['regionalStudyCentreLiftAudit (only HQ centre audit published)'],
    conflictSummary: null,
    baselineComparison: {
      depwdCompensatoryMinutes: 20,
      publishedCompensatoryMinutes: 20,
      aligned: true,
    },
    responsibleOffices: [
      {
        officeName: 'Learner Support & Accessibility Division (Illustrative Sample)',
        role: 'Remote/regional exam centre accommodation coordination',
        accessibilityFeatures: 'Large-print study material request desk listed in sample',
        officeHours: 'Mon–Fri, 10:00–17:00 IST (aging — re-check soon)',
        portalUrl: 'https://www.ugc.gov.in/',
        contactPublished: false,
      },
    ],
    sourceDocuments: [
      {
        id: 'doc-tn-05-v1',
        version: '1.0',
        title: 'Distance Learner Accessible Exam Centre Guidelines (Sample — Aging)',
        referenceCode: 'SAMPLE/TN/ODL/2026/063',
        state: 'current',
        publishedAt: '2026-09-01',
        lastVerifiedAt: '2026-09-22T14:00:00Z',
        url: 'https://www.ugc.gov.in/',
        supersedesId: null,
        withdrawnReason: null,
        terms: {
          leadTimeDays: '15 days before term-end exam',
          compensatoryTime: '20 minutes per hour',
          scribeOption: 'Allowed at designated regional centres',
          digitalPaperFormat: 'Large print & soft-copy accessible PDF on advance request',
          decisionWindow: '10 working days',
        },
        summary: 'Demonstrates an aging (91–180 days) open-university compliance listing covering distance learner regional centres.',
      },
    ],
    auditHistory: [
      {
        id: 'evt-tn-01',
        type: 'verification_checked',
        occurredAt: '2026-09-22T14:00:00Z',
        actorRole: 'authority_steward',
        sourceAttribution: 'SAMPLE/TN/ODL/2026/063',
        note: 'Verified HQ study centre listing; flagged regional centres as not yet audited.',
      },
    ],
  },
  {
    id: 'rec-od-state-sample-06',
    universityName: 'Illustrative State Public University — Cuttack',
    authorityId: 'auth-state-od',
    authorityType: 'state_university',
    dataOrigin: 'illustrative_sample',
    location: {
      state: 'Odisha',
      district: 'Cuttack',
      municipality: 'Cuttack Municipal Corporation',
    },
    complianceStatus: 'data_unavailable',
    publishedAt: null,
    lastVerifiedAt: null,
    requestLeadTimeDays: null,
    compensatoryMinutesPerHour: null,
    grievanceSlaDays: null,
    accessibleVenueInventoryPublished: null,
    accommodations: [],
    unavailableFields: [
      'publishedCircular (no public exam accommodation circular located)',
      'requestLeadTimeDays (unpublished)',
      'compensatoryMinutesPerHour (unpublished — refer to DEPwD 20 min/hr national baseline)',
      'grievanceSlaDays (unpublished)',
      'responsibleOfficePortal (not published)',
    ],
    conflictSummary: null,
    baselineComparison: {
      depwdCompensatoryMinutes: 20,
      publishedCompensatoryMinutes: null,
      aligned: null,
    },
    responsibleOffices: [
      {
        officeName: 'Registrar / Controller of Examinations (Unverified Placeholder)',
        role: 'Primary statutory point of contact when dedicated EOC is unpublished',
        accessibilityFeatures: 'Unavailable — not published',
        officeHours: 'Unavailable — not published',
        portalUrl: null,
        contactPublished: false,
      },
    ],
    sourceDocuments: [
      {
        id: 'doc-od-06-pending',
        version: '0.1',
        title: 'Pending Official Circular Verification — Guidance Only',
        referenceCode: 'UNVERIFIED/OD/PENDING',
        state: 'awaiting_verification',
        publishedAt: null,
        lastVerifiedAt: null,
        url: 'https://disabilityaffairs.gov.in/',
        supersedesId: null,
        withdrawnReason: null,
        terms: {
          leadTimeDays: 'Unavailable — ask CoE office in writing',
          compensatoryTime: 'Unavailable in campus source; national baseline is 20 min/hr under DEPwD 2018',
          scribeOption: 'Unavailable in campus source; refer to DEPwD guidelines',
          digitalPaperFormat: 'Unavailable — not published',
          decisionWindow: 'Unavailable — not published',
        },
        summary: 'No verified university circular has been indexed yet. Displays guidance awaiting verification alongside DEPwD/CCPD escalation links.',
      },
    ],
    auditHistory: [
      {
        id: 'evt-od-01',
        type: 'field_marked_unavailable',
        occurredAt: '2026-11-01T10:00:00Z',
        actorRole: 'record_reviewer',
        sourceAttribution: 'Guidance awaiting verification',
        note: 'All campus-specific values left null because no published circular was found.',
      },
    ],
  },
]);

export const INITIAL_REVIEW_QUEUE = Object.freeze([
  {
    id: 'sub-demo-001',
    universityName: 'Illustrative State Public University — Pune',
    authorityId: 'auth-state-mh',
    authorityType: 'state_university',
    state: 'Maharashtra',
    district: 'Pune',
    municipality: 'Pune Municipal Corporation',
    officeName: 'Office of the Controller of Examinations',
    noticeTitle: 'Proposed Addendum Aligning Compensatory Time to 20 Minutes/Hour',
    referenceCode: 'SAMPLE/MH/EXAM/2026/145',
    publishedAt: '2026-12-10',
    sourceUrl: 'https://disabilityaffairs.gov.in/',
    summary: 'Demo submission flagged for reviewer check against the existing conflicting circular SAMPLE/MH/EXAM/2026/109.',
    submittedByRole: 'community_contributor',
    submittedAt: '2026-12-15T09:00:00Z',
    status: 'pending_review',
    duplicateWarning: null,
  },
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Reasonable Accommodation',
    simpleMeaning: 'Necessary, fair changes to how an exam or classroom runs so a disabled student can participate equally — for example extra time, a scribe, accessible digital papers, or ground-floor seating.',
    hiMeaning: 'परीक्षा या कक्षा के तरीके में ऐसे उचित बदलाव ताकि दिव्यांग विद्यार्थी बराबरी से भाग ले सकें — जैसे अतिरिक्त समय, स्क्राइब, सुलभ डिजिटल प्रश्नपत्र या भूतल बैठने की व्यवस्था।',
    sourceRef: 'RPwD Act, 2016 (Section 2(y), 16, 17)',
  },
  {
    term: 'Compensatory Time',
    simpleMeaning: 'Extra minutes added to exam duration (at least 20 minutes per hour under DEPwD 2018 baseline guidelines for eligible candidates).',
    hiMeaning: 'परीक्षा अवधि में जोड़े जाने वाले अतिरिक्त मिनट (पात्र अभ्यर्थियों के लिए DEPwD 2018 दिशानिर्देशों के तहत कम से कम 20 मिनट प्रति घंटा)।',
    sourceRef: 'DEPwD F. No. 34-02/2015-DD-III',
  },
  {
    term: 'Scribe / Reader / Lab Assistant',
    simpleMeaning: 'A helper who writes dictated answers, reads questions aloud, or assists in practical work under official exam rules.',
    hiMeaning: 'आधिकारिक परीक्षा नियमों के तहत उत्तर लिखने, प्रश्न पढ़ने या प्रायोगिक कार्य में सहायता करने वाला सहायक।',
    sourceRef: 'DEPwD 2018 Guidelines',
  },
  {
    term: 'Equal Opportunity Cell (EOC)',
    simpleMeaning: 'A designated university office that supports inclusive campus policies and coordinates disability accommodations.',
    hiMeaning: 'विश्वविद्यालय का नामित प्रकोष्ठ जो समावेशी नीतियों और दिव्यांग सहायता व्यवस्थाओं का समन्वय करता है।',
    sourceRef: 'UGC Accessibility Framework',
  },
  {
    term: 'Superseded Notice',
    simpleMeaning: 'An older official circular replaced by a newer version. Kept visible for transparency, but follow the current active version.',
    hiMeaning: 'एक पुराना परिपत्र जिसे नए संस्करण ने बदल दिया है। पारदर्शिता के लिए दिखाया जाता है, पर सक्रिय संस्करण का पालन करें।',
    sourceRef: 'Provenance Policy',
  },
  {
    term: 'Withdrawn Notice',
    simpleMeaning: 'A circular formally cancelled by the issuing authority. Do not rely on its rules for upcoming exams.',
    hiMeaning: 'जारी करने वाले प्राधिकरण द्वारा औपचारिक रूप से रद्द किया गया परिपत्र। आगामी परीक्षा में इस पर निर्भर न रहें।',
    sourceRef: 'Provenance Policy',
  },
  {
    term: 'Jurisdiction Isolation',
    simpleMeaning: 'Rules from one university authority (such as a Central University) are never silently mixed with another (such as a State Technical University).',
    hiMeaning: 'एक विश्वविद्यालय प्राधिकरण (जैसे केंद्रीय विश्वविद्यालय) के नियम दूसरे (जैसे राज्य तकनीकी विश्वविद्यालय) के नियमों के साथ नहीं मिलाए जाते।',
    sourceRef: 'Civic Help Setu Data Integrity Standard',
  },
  {
    term: 'Guidance Awaiting Verification',
    simpleMeaning: 'An area where an official university circular is missing or older than 180 days. Confirm directly with the office before acting.',
    hiMeaning: 'जहाँ आधिकारिक विश्वविद्यालय परिपत्र उपलब्ध नहीं है या 180 दिनों से पुराना है। कदम उठाने से पहले कार्यालय से पुष्टि करें।',
    sourceRef: 'Civic Help Setu Freshness Policy',
  },
]);

export const ESCALATION_PATHWAYS = Object.freeze([
  {
    level: 'Level 1 — Campus Examination & Support Desk',
    whoToContact: 'University Equal Opportunity Cell (EOC) and Controller of Examinations (CoE)',
    when: 'First written accommodation request, venue check, or clarification of an unclear/stale circular.',
    officialUrl: 'https://www.ugc.gov.in/',
    note: 'Ask for a written acknowledgement citing the active circular reference and decision date. Submit confidential documents ONLY through the university portal or designated desk.',
  },
  {
    level: 'Level 2 — University Student Grievance Redressal / Ombudsperson',
    whoToContact: 'Registrar, Vice-Chancellor Grievance Cell, or University Ombudsperson',
    when: 'No written reply within the published SLA, or refusal without citing a valid regulation.',
    officialUrl: 'https://www.ugc.gov.in/',
    note: 'Attach only non-redacted notice reference numbers and dated acknowledgement receipts directly to the official authority.',
  },
  {
    level: 'Level 3 — Statutory Commissioner for Persons with Disabilities',
    whoToContact: 'CCPD (Central Universities) or State Commissioner for PwD (State / Technical / Open Universities)',
    when: 'Unresolved conflict with RPwD Act 2016 / DEPwD guidelines (e.g., less than 20 min/hr compensatory time or denial of scribe).',
    officialUrl: 'https://www.ccdisabilities.nic.in/',
    note: 'Verify which authority governs your university before escalating — Central vs State oversight differs.',
  },
]);

export const CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-confirm-authority',
    label: 'Confirmed the exact governing university authority (Central / State / Technical / Open).',
    required: true,
  },
  {
    id: 'chk-active-circular',
    label: 'Checked whether the university notice is Current (not Superseded or Withdrawn).',
    required: true,
  },
  {
    id: 'chk-freshness-checked',
    label: 'Noted the publication date and last-verified date (planned direct check if stale > 180 days).',
    required: true,
  },
  {
    id: 'chk-office-channel',
    label: 'Identified the official EOC or Controller of Examinations confidential submission channel.',
    required: true,
  },
  {
    id: 'chk-conflict-checked',
    label: 'Checked whether any local clause conflicts with DEPwD 2018 baseline rules (e.g., 20 min/hr).',
    required: false,
  },
  {
    id: 'chk-no-sensitive-here',
    label: 'Confirmed no UDID, Aadhaar, roll number, medical diagnosis, or personal phone/email is entered in this browser tool.',
    required: true,
  },
]);

export const ACCOMMODATION_LABELS = Object.freeze({
  scribe_and_reader: 'Scribe / Reader / Lab Assistant',
  compensatory_time: 'Compensatory Time (Extra Minutes)',
  accessible_format: 'Accessible Format (Large Print / Braille / Digital)',
  assistive_technology: 'Assistive Technology / Screen Reader',
  accessible_venue_seating: 'Accessible Venue & Ground-Floor Seating',
  rest_breaks_and_medical_access: 'Rest Breaks / Medical Access',
  sign_language_interpreter: 'Sign Language Interpreter',
  exam_fee_or_portal_access: 'Accessible Exam Portal / Fee Rules',
});
