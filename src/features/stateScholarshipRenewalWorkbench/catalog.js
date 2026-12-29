/**
 * @file catalog.js
 * @description Multi-scheme, multi-state, multi-department official source catalog,
 * evidence checklists, escalation ladders, plain-language glossary, and
 * non-PII synthetic sample cases for Issue #6440.
 *
 * IMPORTANT:
 * - Every time-sensitive academic-year deadline is intentionally referenced to
 *   the live official portal notice rather than fabricated as a fixed date.
 * - Several state entries explicitly demonstrate stale (>180 days), unavailable,
 *   conflicting, and unverified source states so citizens and reviewers can see
 *   how incomplete or outdated guidance is surfaced safely.
 * - All sample cases use invented aliases and masked placeholders (zero real PII).
 */

export const CATALOG_AS_OF_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;

export const WORKFLOW_TRACKS = [
  {
    id: 'renewal_deadlines',
    label: 'Renewal deadlines',
    shortLabel: 'Deadlines',
    description:
      'Confirm academic-year opening/closing notices, extension circulars, and same-course renewal rules before uploading documents.',
  },
  {
    id: 'attendance_exception',
    label: 'Attendance exception',
    shortLabel: 'Attendance',
    description:
      'Review typical scheme attendance thresholds, understand shortfalls, and assemble institutional or medical exception evidence.',
  },
  {
    id: 'institution_verification',
    label: 'Institution verification',
    shortLabel: 'Institution',
    description:
      'Track AISHE / UDISE+ / NCVT-SCVT onboarding, nodal officer FaceAuth KYC, and Verify / Defect / Reject actions.',
  },
  {
    id: 'bank_validation',
    label: 'Bank & DBT validation',
    shortLabel: 'Bank / DBT',
    description:
      'Separate bank seeding / NPCI mapper / PFMS validation issues from underlying scholarship eligibility decisions.',
  },
  {
    id: 'rejection_correction',
    label: 'Rejected / defective correction',
    shortLabel: 'Correction',
    description:
      'Understand Defective (resubmittable), Suspect/Scrutiny (correction window), and Rejected statuses with ordered escalation.',
  },
];

export const COMMON_OFFICIAL_SOURCES = {
  nsp: {
    id: 'src-nsp',
    label: 'National Scholarship Portal (NSP) — Home & Scheme Guidelines',
    authority: 'Government of India — National Scholarship Portal',
    jurisdiction: 'National (Central & participating State/UT schemes)',
    url: 'https://scholarships.gov.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Check live academic-year timelines, OTR instructions, INO/HoI manuals, and Scheme Guidelines PDFs.',
  },
  pfms: {
    id: 'src-pfms',
    label: 'Public Financial Management System (PFMS) — DBT Payment Tracking',
    authority: 'Controller General of Accounts, Ministry of Finance',
    jurisdiction: 'National',
    url: 'https://pfms.nic.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Official portal for tracking Direct Benefit Transfer (DBT) payment validation and disbursement statuses.',
  },
  dbtBharat: {
    id: 'src-dbt-bharat',
    label: 'DBT Bharat — Direct Benefit Transfer Information Portal',
    authority: 'DBT Mission, Cabinet Secretariat, Government of India',
    jurisdiction: 'National',
    url: 'https://dbtbharat.gov.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Central repository for DBT scheme notices and Aadhaar-based payment transfer frameworks.',
  },
  uidaiSeeding: {
    id: 'src-uidai-seeding',
    label: 'UIDAI myAadhaar — Bank Seeding Status',
    authority: 'Unique Identification Authority of India (UIDAI)',
    jurisdiction: 'National',
    url: 'https://myaadhaar.uidai.gov.in/bank-seeding-status',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Students must verify seeding directly on UIDAI; never share Aadhaar numbers in this workbench.',
  },
  npci: {
    id: 'src-npci',
    label: 'NPCI — Consumer / Bharat Aadhaar Seeding Enabler (BASE)',
    authority: 'National Payments Corporation of India (NPCI)',
    jurisdiction: 'National (Payment Routing Agency)',
    url: 'https://www.npci.org.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Navigate to Consumer -> Bharat Aadhaar Seeding Enabler (BASE) to verify NPCI mapper status.',
  },
  rbiCms: {
    id: 'src-rbi-cms',
    label: 'RBI Complaint Management System (CMS)',
    authority: 'Reserve Bank of India (RBI)',
    jurisdiction: 'National (RBI-regulated banks & payment participants)',
    url: 'https://cms.rbi.org.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Escalation portal if a bank fails to resolve an Aadhaar seeding/DBT grievance (toll-free helpline: 14440).',
  },
  cpgrams: {
    id: 'src-cpgrams',
    label: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    authority: 'Department of Administrative Reforms & Public Grievances',
    jurisdiction: 'National & participating State departments',
    url: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Formal grievance and appeal escalation after exhausting institute/district/state portal helpdesks.',
  },
  myScheme: {
    id: 'src-myscheme',
    label: 'myScheme — Official Government Scheme Discovery Portal',
    authority: 'National e-Governance Division (NeGD), MeitY',
    jurisdiction: 'National & States/UTs',
    url: 'https://www.myscheme.gov.in/',
    lastVerifiedAt: '2026-12-29',
    status: 'current',
    note: 'Cross-check scheme rules, target departments, and official redirect URLs.',
  },
};

export const CROSS_LINKS = [
  {
    to: '/learn/district-scholarship-renewal-portal-checklist',
    label: 'District Scholarship Renewal Portal Checklist',
    note: 'Simple notice-by-notice source register.',
  },
  {
    to: '/learn/national-scholarship-portal-institute-verification-pending',
    label: 'NSP Institute Verification Pending Guide',
    note: 'Deep dive on L1 pending verification follow-up.',
  },
  {
    to: '/learn/government-scholarship-rejection-correction-checklist',
    label: 'Scholarship Rejection Reason & Correction Checklist',
    note: 'General rejection category checklist.',
  },
  {
    to: '/learn/scholarship-bank-rejection-correction-navigator',
    label: 'Scholarship Bank Rejection & Correction Navigator',
    note: 'Dedicated bank-vs-eligibility triage workspace.',
  },
  {
    to: '/learn/scholarship-payment-reconciliation',
    label: 'Scholarship Payment Reconciliation Workspace',
    note: 'Compare installment and payment-status records.',
  },
  {
    to: '/government-scholarship-renewal-deadline-missing-documents',
    label: 'Renewal Deadline & Missing Documents Guide',
    note: 'Standalone renewal reading guide.',
  },
];

function buildStandardChecklists(prefix, schemeSpecific = {}) {
  return {
    renewal_deadlines: [
      {
        id: `${prefix}-rd-1`,
        label: 'Confirm the live academic-year renewal opening and closing circular on the official portal.',
        evidence: 'Dated screenshot or PDF of the official portal notification (do not rely on forwarded messages).',
        required: true,
      },
      {
        id: `${prefix}-rd-2`,
        label: 'Check whether the portal published a separate deadline extension or late-verification notice.',
        evidence: 'Extension circular number, issue date, and portal domain.',
        required: true,
      },
      {
        id: `${prefix}-rd-3`,
        label: 'Verify same-course and same-institution continuation rule for renewal versus fresh filing.',
        evidence: 'Current-year admission/promotion proof or bonafide enrollment record.',
        required: true,
      },
      {
        id: `${prefix}-rd-4`,
        label: 'Keep the required One Time Registration (OTR) / renewal profile login ready offline — never enter credentials here.',
        evidence: 'Confirmation that portal login works directly on the .gov.in / .nic.in domain.',
        required: true,
      },
      ...(schemeSpecific.renewal_deadlines || []),
    ],
    attendance_exception: [
      {
        id: `${prefix}-ae-1`,
        label: 'Obtain the official attendance register extract covering the current academic session/semester.',
        evidence: 'Institution-stamped attendance summary (total classes held vs attended).',
        required: true,
      },
      {
        id: `${prefix}-ae-2`,
        label: 'Verify the exact minimum attendance percentage in the specific scheme guideline PDF.',
        evidence: 'Scheme guideline section/clause reference and last-verified date.',
        required: true,
      },
      {
        id: `${prefix}-ae-3`,
        label: 'If short on attendance due to illness, gather a medical certificate from the authority named in the scheme rules.',
        evidence: 'Medical certificate (e.g., Government Medical Board / Civil Surgeon / authorised practitioner as required by the scheme), dates of absence, and discharge/treatment note kept offline.',
        required: false,
      },
      {
        id: `${prefix}-ae-4`,
        label: 'Obtain a forwarding / condonation consideration note from the Head of Institute (HoI) or Principal where permitted.',
        evidence: 'Signed HoI acknowledgement stating whether exception forwarding is supported by scheme rules.',
        required: false,
      },
      ...(schemeSpecific.attendance_exception || []),
    ],
    institution_verification: [
      {
        id: `${prefix}-iv-1`,
        label: 'Confirm the institution holds an active AISHE, UDISE+, or NCVT/SCVT code mapped to your course.',
        evidence: 'Institute code confirmation from the scholarship desk (not a personal identifier).',
        required: true,
      },
      {
        id: `${prefix}-iv-2`,
        label: 'Verify the designated Institute Nodal Officer (INO) and HoI have completed active portal KYC / authentication.',
        evidence: 'Written confirmation or dated desk receipt from the institute scholarship cell.',
        required: true,
      },
      {
        id: `${prefix}-iv-3`,
        label: 'Submit promotion marksheet, current fee structure receipt, and bonafide enrollment proof as required by your institute.',
        evidence: 'Dated submission acknowledgement / inward stamp with masked reference.',
        required: true,
      },
      {
        id: `${prefix}-iv-4`,
        label: 'Confirm the INO forwards the application to District/State Nodal Officer before the institute verification cutoff.',
        evidence: 'Portal status showing L1 Verified / Forwarded (checked directly on the official portal).',
        required: true,
      },
      ...(schemeSpecific.institution_verification || []),
    ],
    bank_validation: [
      {
        id: `${prefix}-bv-1`,
        label: 'Confirm Aadhaar-bank seeding and DBT/NPCI mapper status directly on UIDAI or NPCI BASE.',
        evidence: 'Status checked directly on myaadhaar.uidai.gov.in or npci.org.in (never paste Aadhaar/account numbers here).',
        required: true,
      },
      {
        id: `${prefix}-bv-2`,
        label: 'Confirm the bank account is active, KYC-compliant, not dormant/frozen, and accepts DBT credits.',
        evidence: 'Dated bank branch acknowledgement or SMS alert kept offline.',
        required: true,
      },
      {
        id: `${prefix}-bv-3`,
        label: 'Check PFMS / state treasury payment validation status to separate bank rejection from eligibility rejection.',
        evidence: 'Validation remark category (e.g., name mismatch, inactive account, NPCI unmapped) without raw numbers.',
        required: true,
      },
      ...(schemeSpecific.bank_validation || []),
    ],
    rejection_correction: [
      {
        id: `${prefix}-rc-1`,
        label: 'Classify the exact portal status: Defective / Returned (editable), Suspect / Scrutiny, or Rejected (final/appeal check).',
        evidence: 'Portal remark text and date recorded using masked references only.',
        required: true,
      },
      {
        id: `${prefix}-rc-2`,
        label: 'Correct only the flagged fields during the official open correction window and re-lock the form.',
        evidence: 'Updated locked acknowledgement kept offline with revision date.',
        required: true,
      },
      {
        id: `${prefix}-rc-3`,
        label: 'Resubmit the revised acknowledgement to the institute scholarship desk for re-verification if required.',
        evidence: 'New inward stamp / forwarding confirmation date.',
        required: true,
      },
      {
        id: `${prefix}-rc-4`,
        label: 'If rejected erroneously or stuck after the window, prepare a dated written escalation packet without sharing OTPs/passwords.',
        evidence: 'Chronology of portal dates, acknowledgements, and prior helpdesk ticket alias.',
        required: false,
      },
      ...(schemeSpecific.rejection_correction || []),
    ],
  };
}

export const SCHEME_CATALOG = [
  {
    id: 'nsp-central-renewal',
    version: 1,
    schemeCode: 'NSP-CENTRAL',
    name: 'National Scholarship Portal (NSP) — Central & Participating Renewal Schemes',
    state: 'All India (Central / Participating States & UTs)',
    districtScope: 'Varies by District Nodal Officer (DNO) / State Nodal Officer (SNO)',
    department: 'Respective Central Ministry / State Welfare Department via NSP',
    serviceVariation: 'Pre-Matric / Post-Matric / Top Class / Merit-cum-Means (Renewal)',
    jurisdiction: 'National — with L1 Institute, L2 District/State Nodal verification',
    portalName: 'National Scholarship Portal (NSP)',
    portalUrl: 'https://scholarships.gov.in/',
    lastVerifiedAt: '2026-12-29',
    effectivePeriod: 'Check current academic-year Scheme Guidelines PDF and live timeline on scholarships.gov.in',
    declaredStatus: 'current',
    statusNote:
      'Official portal instructions verified; exact opening/closing dates vary by scheme and academic cycle.',
    availabilityNote: '',
    conflictNote: '',
    renewalRules: {
      sameCourseRule:
        'Renewal generally applies only when continuing the same course in the same institution; changing course or institute typically requires a Fresh application.',
      registrationSystem: '14-digit One Time Registration (OTR) number on scholarships.gov.in (keep OTR private — do not enter here).',
      deadlineGuidance:
        'Portal windows close automatically for student filing, Defect correction, and INO/DNO verification. Unverified applications lapse after cutoff.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote:
        'Typical minimum is 75% attendance (confirm exact clause in the specific Ministry Scheme Guidelines PDF on scholarships.gov.in).',
      exceptionPathway:
        'Where scheme guidelines allow illness/health exceptions, submit a medical certificate from the prescribed authority for Head of Institute verification and forwarding.',
      nonGuaranteeNote:
        'Attendance condonation is decided solely by the institution and competent scholarship authority, never by this workbench.',
    },
    institutionVerificationRules: {
      codesAccepted: ['AISHE (higher education)', 'UDISE+ (schools)', 'NCVT/SCVT (vocational/ITI)'],
      kycRequirement:
        'INO and HoI must complete onboarding and Aadhaar-based Face Authentication (NSP FaceAuth / AadhaarFaceRD) before verifying applications.',
      possibleActions: [
        'Verify — forwards application to L2 (District/State Nodal Officer).',
        'Defect — sends application back to student for minor correction and resubmission before cutoff.',
        'Reject — final rejection for ineligible, duplicate, dropout, or fraudulent cases (cannot be revived on portal).',
      ],
    },
    bankValidationRules: {
      dbtMode: 'Aadhaar-based DBT routed via NPCI mapper and PFMS validation.',
      keyRule:
        'Bank validation errors (unseeded Aadhaar, inactive account, name mismatch) are payment-rail failures, distinct from academic eligibility rejection.',
    },
    correctionRules: {
      defectWindow:
        'Applications marked Defective can be edited and resubmitted before the portal defect-resubmission cutoff.',
      rejectionRule:
        'Applications marked Rejected generally cannot be revived in the same cycle; verify the remark and raise a grievance only if factually erroneous.',
    },
    contacts: [
      { label: 'NSP Official Portal & Helpdesk Module', value: 'See Helpdesk / Grievance section on scholarships.gov.in' },
      { label: 'NPCI / Bank Seeding Grievance Escalation (after bank ticket)', value: 'RBI CMS (cms.rbi.org.in) — Helpline 14440' },
      { label: 'Central Grievance Escalation', value: 'CPGRAMS (pgportal.gov.in)' },
    ],
    officialSources: [
      COMMON_OFFICIAL_SOURCES.nsp,
      COMMON_OFFICIAL_SOURCES.pfms,
      COMMON_OFFICIAL_SOURCES.dbtBharat,
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.rbiCms,
      COMMON_OFFICIAL_SOURCES.cpgrams,
      COMMON_OFFICIAL_SOURCES.myScheme,
    ],
    checklists: buildStandardChecklists('nsp', {
      renewal_deadlines: [
        {
          id: 'nsp-rd-5',
          label: 'Confirm OTR status is active and not duplicated across academic cycles.',
          evidence: 'Confirm directly inside your NSP portal login (do not record the 14-digit OTR here).',
          required: true,
        },
      ],
      institution_verification: [
        {
          id: 'nsp-iv-5',
          label: 'Confirm INO/HoI completed NSP FaceAuth KYC if your application remains unverified near cutoff.',
          evidence: 'Institute scholarship desk confirmation date.',
          required: true,
        },
      ],
    }),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'Institute Nodal Officer (INO) / Head of Institute (HoI)',
        role: 'Attendance verification, bonafide check, Verify / Defect / Reject action, and medical exception forwarding where permitted.',
        timelineHint: 'Act well before the published institute verification closing date.',
        portalUrl: 'https://scholarships.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'District Nodal Officer (DNO) / District Welfare Office',
        role: 'L2 scrutiny of forwarded applications, institute delay follow-up, and defect resolution oversight.',
        timelineHint: 'Follow up with dated institute forwarding receipt if stuck past published verification window.',
        portalUrl: 'https://scholarships.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'State Nodal Officer (SNO) / Concerned Central Ministry Division',
        role: 'Policy clarification, portal defect disputes, quota/merit list review, and ministry-level instructions.',
        timelineHint: 'Escalate after L1/L2 written follow-up fails to resolve.',
        portalUrl: 'https://scholarships.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch Grievance Officer -> RBI Complaint Management System (CMS)',
        role: 'Aadhaar seeding, NPCI mapper activation, frozen/dormant DBT account fixes, and PFMS bank rejection complaints.',
        timelineHint: 'File bank ticket first; escalate to RBI CMS (Helpline 14440) if unresolved by the bank.',
        portalUrl: 'https://cms.rbi.org.in/',
      },
      {
        level: 5,
        jurisdictionLevel: 'national',
        authority: 'CPGRAMS (Centralised Public Grievance Redress & Monitoring System)',
        role: 'Formal grievance registration and Appellate Authority appeal for unresolved Ministry or participating-State delays.',
        timelineHint: 'Attach masked reference timeline and prior complaint ticket references.',
        portalUrl: 'https://pgportal.gov.in/',
      },
    ],
  },
  {
    id: 'mh-mahadbt-post-matric',
    version: 1,
    schemeCode: 'MH-MAHADBT',
    name: 'Maharashtra MahaDBT — Post-Matric Scholarship & Fee Reimbursement Schemes',
    state: 'Maharashtra',
    districtScope: 'District Social Welfare / Tribal Development / Higher & Technical Education Offices',
    department: 'Social Justice, Tribal Development, VJNT/OBC/SBC & Higher/Technical Education Departments',
    serviceVariation: 'Post-Matric Scholarship / EBC / Fee Reimbursement (Renewal)',
    jurisdiction: 'State of Maharashtra',
    portalName: 'MahaDBT Portal',
    portalUrl: 'https://mahadbt.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-29',
    effectivePeriod: 'Check current academic-year MahaDBT notice and department-specific Scheme Details PDF',
    declaredStatus: 'current',
    statusNote:
      'Attendance cutoffs differ across schemes (commonly 75%, or 50% in certain technical/fee-reimbursement categories). Verify exact scheme PDF on MahaDBT.',
    availabilityNote: '',
    conflictNote: '',
    renewalRules: {
      sameCourseRule:
        'Renewal requires verified continuation in the eligible course with current academic-year admission and fee receipt uploaded on MahaDBT.',
      registrationSystem: 'Aaple Sarkar / MahaDBT applicant login (keep credentials private).',
      deadlineGuidance:
        'Confirm both student application/reapply closing dates and college scrutiny closing dates on mahadbt.maharashtra.gov.in.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote:
        'Most post-matric schemes require 75% attendance; select EBC/professional fee-reimbursement guidelines specify 50%. Check the exact scheme PDF before calculating.',
      exceptionPathway:
        'For illness/health shortfalls, official post-matric guidelines allow consideration on submission of a medical certificate from a prescribed/competent medical authority, subject to Head of Institution acceptance.',
      nonGuaranteeNote:
        'Exception acceptance depends on department circular wording and HoI verification — confirm with your college scholarship clerk.',
    },
    institutionVerificationRules: {
      codesAccepted: ['MahaDBT registered College / Institute code', 'AISHE / DTE / university affiliation'],
      kycRequirement:
        'Principal/Clerk login verifies attendance, bonafide status, caste/income validity (where applicable), and fee heads before forwarding to department officer.',
      possibleActions: [
        'Approve / Forward to Department Desk (District/Divisional officer).',
        'Send Back to Applicant for Re-submission (reapply with corrected document/field).',
        'Reject with recorded reason.',
      ],
    },
    bankValidationRules: {
      dbtMode: 'Aadhaar-linked DBT account via NPCI mapper.',
      keyRule:
        'Even after department approval, "Pending at Bank / Aadhaar not mapped" indicates a DBT seeding step rather than scheme ineligibility.',
    },
    correctionRules: {
      defectWindow:
        'Use the "Send Back / Reapply" workflow on MahaDBT when flagged by college or department clerk.',
      rejectionRule:
        'If rejected on attendance or fee mismatch, request the exact written rejection remark from the institute/district desk before escalating.',
    },
    contacts: [
      { label: 'MahaDBT Official Portal & Grievance / Suggestions', value: 'mahadbt.maharashtra.gov.in (check Grievance/Helpdesk tab)' },
      { label: 'Bank/NPCI Seeding Escalation', value: 'RBI CMS (cms.rbi.org.in) — Helpline 14440' },
    ],
    officialSources: [
      {
        id: 'src-mh-mahadbt',
        label: 'MahaDBT Official Portal — Maharashtra DBT Schemes',
        authority: 'Government of Maharashtra (Aaple Sarkar DBT)',
        jurisdiction: 'State of Maharashtra',
        url: 'https://mahadbt.maharashtra.gov.in/',
        lastVerifiedAt: '2026-12-29',
        status: 'current',
        note: 'Primary portal for Post-Matric schemes, department PDFs, send-back correction, and grievance filing.',
      },
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.pfms,
      COMMON_OFFICIAL_SOURCES.rbiCms,
      COMMON_OFFICIAL_SOURCES.cpgrams,
    ],
    checklists: buildStandardChecklists('mh', {
      attendance_exception: [
        {
          id: 'mh-ae-5',
          label: 'Confirm whether your specific MahaDBT department uses the 75% standard or a course-specific threshold (e.g., 50%).',
          evidence: 'Download the exact Scheme Details PDF from mahadbt.maharashtra.gov.in and note its revision date.',
          required: true,
        },
      ],
      rejection_correction: [
        {
          id: 'mh-rc-5',
          label: 'Check the "Send Back / Reapply" action tab for remarks from college clerk or district officer.',
          evidence: 'Masked date + remark summary from MahaDBT portal.',
          required: true,
        },
      ],
    }),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'College Scholarship Clerk / Principal (Head of Institute)',
        role: 'Attendance verification, medical exception acceptance check, fee head matching, and forwarding to department.',
        timelineHint: 'Submit inward packet promptly after any "Send Back" remark.',
        portalUrl: 'https://mahadbt.maharashtra.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'District Social Welfare Officer / Assistant Commissioner / Divisional Office',
        role: 'Department scrutiny, pending-at-officer review, and district-level grievance handling.',
        timelineHint: 'Carry college forwarding receipt and dated portal screenshot.',
        portalUrl: 'https://mahadbt.maharashtra.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'Respective State Directorate / MahaDBT Grievance Module',
        role: 'Scheme circular clarification, technical portal tickets, and state-level review.',
        timelineHint: 'Escalate if district desk cannot resolve within published turnaround.',
        portalUrl: 'https://mahadbt.maharashtra.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch -> RBI CMS (cms.rbi.org.in)',
        role: 'Aadhaar seeding/NPCI mapper disputes and DBT credit failures.',
        timelineHint: 'Escalate with bank grievance ticket reference (Helpline 14440).',
        portalUrl: 'https://cms.rbi.org.in/',
      },
      {
        level: 5,
        jurisdictionLevel: 'national',
        authority: 'CPGRAMS (if central-funded component involved)',
        role: 'Escalation for centrally sponsored Post-Matric scheme delays.',
        timelineHint: 'Keep all prior MahaDBT/district ticket references masked and dated.',
        portalUrl: 'https://pgportal.gov.in/',
      },
    ],
  },
  {
    id: 'ka-ssp-post-matric',
    version: 1,
    schemeCode: 'KA-SSP',
    name: 'Karnataka State Scholarship Portal (SSP) — Post-Matric Renewal',
    state: 'Karnataka',
    districtScope: 'Taluk / District Welfare Officers across Social, Backward, Minorities & Tribal Welfare',
    department: 'Social Welfare / Backward Classes / Minorities / Tribal Welfare & Higher Education',
    serviceVariation: 'Post-Matric Scholarship & Vidyasiri / Fee Concession (Renewal)',
    jurisdiction: 'State of Karnataka',
    portalName: 'Karnataka SSP Portal',
    portalUrl: 'https://ssp.karnataka.gov.in/',
    lastVerifiedAt: '2026-12-29',
    effectivePeriod: 'Check current academic-year SSP renewal circular on ssp.karnataka.gov.in',
    declaredStatus: 'current',
    statusNote:
      'Official portal and department helpdesk contacts verified; confirm live attendance update cutoff with college nodal officer.',
    availabilityNote: '',
    conflictNote: '',
    renewalRules: {
      sameCourseRule:
        'Renewal students log in using their existing SSP credentials and confirm current-year academic/hostel/fee records synced with UUCMS or university records.',
      registrationSystem: 'SSP Student ID + Kutumba / e-KYC verification (do not enter IDs here).',
      deadlineGuidance:
        'Verify both student application deadline and college attendance/e-attestation window on ssp.karnataka.gov.in.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote:
        'Verify the specific department rule on attendance verification; colleges update/verify attendance directly on the SSP institutional module.',
      exceptionPathway:
        'If attendance is blocked or under-reported due to medical leave, submit official medical records to the College Scholarship Nodal Officer for written review against department rules.',
      nonGuaranteeNote:
        'Portal attendance overrides require institutional and department authority approval.',
    },
    institutionVerificationRules: {
      codesAccepted: ['AISHE / University / UUCMS mapped College ID'],
      kycRequirement:
        'College nodal officer updates attendance and verifies academic promotion, fee receipt, and e-attestation where required.',
      possibleActions: [
        'Attendance Updated & Verified — moves to department/treasury validation.',
        'Returned / e-Attestation Pending — requires document or data correction.',
        'Rejected — ineligible or unverified academic/attendance record.',
      ],
    },
    bankValidationRules: {
      dbtMode: 'Aadhaar-seeded bank account via NPCI / Khajane-II DBT validation.',
      keyRule:
        'Track Aadhaar seeding directly on UIDAI/NPCI BASE separately from department approval status.',
    },
    correctionRules: {
      defectWindow:
        'Track Kutumba ID, e-attestation, and academic-sync mismatches through SSP helpline 1902 and college nodal officer before closing dates.',
      rejectionRule:
        'Confirm whether rejection stems from attendance update omission, UUCMS mismatch, or income/caste RD number mismatch.',
    },
    contacts: [
      { label: 'SSP General / Technical Helpdesk', value: '1902' },
      { label: 'Social Welfare Department (SC)', value: '9482300400' },
      { label: 'Backward Classes Welfare Department', value: '8050770004' },
      { label: 'Minorities Welfare Department', value: '080-22535907' },
      { label: 'Tribal Welfare Department (ST)', value: '080-22261702' },
      { label: 'Kutumba / ID Support Email', value: 'kutumbasupport@karnataka.gov.in' },
    ],
    officialSources: [
      {
        id: 'src-ka-ssp',
        label: 'Karnataka State Scholarship Portal (SSP)',
        authority: 'Centre for e-Governance, Government of Karnataka',
        jurisdiction: 'State of Karnataka',
        url: 'https://ssp.karnataka.gov.in/',
        lastVerifiedAt: '2026-12-29',
        status: 'current',
        note: 'Official portal for Post-Matric renewal, attendance verification status, and e-attestation notices.',
      },
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.rbiCms,
      COMMON_OFFICIAL_SOURCES.cpgrams,
    ],
    checklists: buildStandardChecklists('ka', {
      institution_verification: [
        {
          id: 'ka-iv-5',
          label: 'Confirm current-year attendance and academic promotion data are updated on SSP / UUCMS by the college nodal officer.',
          evidence: 'Dated acknowledgement from college scholarship desk.',
          required: true,
        },
      ],
      bank_validation: [
        {
          id: 'ka-bv-4',
          label: 'Confirm Kutumba / RD-number profile details match your official records (do not paste RD or Aadhaar numbers here).',
          evidence: 'Checked offline against ssp.karnataka.gov.in.',
          required: true,
        },
      ],
    }),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'College Scholarship Nodal Officer / Principal',
        role: 'Update student attendance, UUCMS/course sync, and e-attestation verification.',
        timelineHint: 'Follow up immediately if status says Attendance Not Updated.',
        portalUrl: 'https://ssp.karnataka.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'Taluk / District Welfare Officer (SC / BC / Minorities / ST)',
        role: 'Department verification review and district-level rejection inquiries.',
        timelineHint: 'Call department-specific number only for scheme queries.',
        portalUrl: 'https://ssp.karnataka.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'SSP Technical Helpdesk (1902) / State Welfare Directorate',
        role: 'Portal/login/sync errors, Kutumba ID escalation, and circular clarifications.',
        timelineHint: 'Keep ticket alias and date recorded without personal IDs.',
        portalUrl: 'https://ssp.karnataka.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch -> RBI CMS (cms.rbi.org.in)',
        role: 'NPCI mapper and DBT bank credit rejections.',
        timelineHint: 'Escalate via RBI CMS (14440) after bank branch complaint.',
        portalUrl: 'https://cms.rbi.org.in/',
      },
    ],
  },
  {
    id: 'up-scholarship-renewal',
    version: 1,
    schemeCode: 'UP-SCHOL',
    name: 'Uttar Pradesh Scholarship & Fee Reimbursement — Renewal & Scrutiny Workflow',
    state: 'Uttar Pradesh',
    districtScope: 'District Social Welfare / Backward Class / Minority Welfare Office (DWO)',
    department: 'Social Welfare, Backward Class Welfare & Minority Welfare Departments, UP',
    serviceVariation: 'Pre-Matric / Post-Matric / Dashmottar (Renewal & Scrutiny)',
    jurisdiction: 'State of Uttar Pradesh',
    portalName: 'UP Scholarship Portal',
    portalUrl: 'https://scholarship.up.gov.in/',
    lastVerifiedAt: '2026-04-10',
    effectivePeriod: 'STALE RECORD — verify latest academic-year timetable directly on scholarship.up.gov.in',
    declaredStatus: 'stale',
    statusNote:
      'Last verified over 180 days ago. Deadlines, correction window dates, and forwarding rules change each academic cycle — verify live timetable before acting.',
    availabilityNote: '',
    conflictNote: '',
    renewalRules: {
      sameCourseRule:
        'Renewal login applies to continuing students; lock the form online, print the final hard copy, and submit it physically to the institute.',
      registrationSystem: 'UP Scholarship Renewal Login on scholarship.up.gov.in (keep credentials private).',
      deadlineGuidance:
        'Hard-copy submission and institute forwarding cutoffs are strictly published per category timetable — confirm live cycle dates.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote:
        'Minimum 75% attendance verification by the institution is commonly enforced during scrutiny; verify the current academic-year UP Government Order (GO).',
      exceptionPathway:
        'Where short attendance is due to verified illness, ask the institute whether the current UP GO permits forwarding with supporting medical records.',
      nonGuaranteeNote:
        'Scrutiny flags for attendance below threshold require official department verification — never rely on stale summaries.',
    },
    institutionVerificationRules: {
      codesAccepted: ['DIOS / University / AISHE / UDISE+ mapped Institute'],
      kycRequirement:
        'Online submission alone does NOT trigger district verification; the institute must verify and digitally forward the renewal application to the District Welfare Officer.',
      possibleActions: [
        'Verified & Forwarded by Institute.',
        'Suspect / Scrutiny flagged during NIC matching.',
        'Rejected by Institute / District Scholarship Committee.',
      ],
    },
    bankValidationRules: {
      dbtMode: 'Aadhaar-seeded DBT account validated via PFMS.',
      keyRule:
        'Unseeded accounts frequently trigger scrutiny holds or PFMS rejection despite academic approval.',
    },
    correctionRules: {
      defectWindow:
        'During the time-bound Correction Window, log in under Student -> Renewal Login, modify flagged fields, re-lock, print, and resubmit the revised copy to your institute.',
      rejectionRule:
        'Check whether the remark is "Suspect Data / Pending at District Scholarship Committee" or final rejection after the correction window.',
    },
    contacts: [
      { label: 'UP Scholarship Official Portal', value: 'scholarship.up.gov.in (verify helpline in live header)' },
      { label: 'PFMS DBT Validation', value: 'pfms.nic.in' },
    ],
    officialSources: [
      {
        id: 'src-up-schol',
        label: 'UP Scholarship & Fee Reimbursement Online System',
        authority: 'Government of Uttar Pradesh (NIC)',
        jurisdiction: 'State of Uttar Pradesh',
        url: 'https://scholarship.up.gov.in/',
        lastVerifiedAt: '2026-04-10',
        status: 'stale',
        note: 'STALE (>180 days): Re-verify current academic-year GO, correction window dates, and forwarding deadlines.',
      },
      COMMON_OFFICIAL_SOURCES.pfms,
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.rbiCms,
    ],
    checklists: buildStandardChecklists('up', {
      institution_verification: [
        {
          id: 'up-iv-5',
          label: 'Submit printed locked renewal form + supporting copies physically to the institute scholarship desk and obtain inward receipt.',
          evidence: 'Dated physical receiving stamp (keep copy safe offline).',
          required: true,
        },
      ],
      rejection_correction: [
        {
          id: 'up-rc-5',
          label: 'Re-lock and resubmit a fresh hard copy to the institute after using the online Scrutiny Correction Window.',
          evidence: 'Fresh revised printout receipt date.',
          required: true,
        },
      ],
    }),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'Institute Scholarship Desk / Principal',
        role: 'Receive hard-copy packet, verify attendance/marks, and digitally forward application to DWO.',
        timelineHint: 'Re-verify institute forwarding before district scrutiny cutoff.',
        portalUrl: 'https://scholarship.up.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'District Welfare Officer (DWO — Social / BC / Minority Welfare)',
        role: 'District Scholarship Committee review of Suspect Data / scrutiny remarks.',
        timelineHint: 'Carry institute-forwarded receipt and supporting academic proof.',
        portalUrl: 'https://scholarship.up.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'State Directorate / UP Scholarship Portal Helpdesk',
        role: 'Department GO clarification and unresolved scrutiny/forwarding escalation.',
        timelineHint: 'Confirm current official helpline and grievance portal directly on scholarship.up.gov.in.',
        portalUrl: 'https://scholarship.up.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch -> RBI CMS (cms.rbi.org.in)',
        role: 'Aadhaar-DBT seeding / PFMS account validation failure complaints.',
        timelineHint: 'Use RBI CMS (14440) if bank fails to resolve.',
        portalUrl: 'https://cms.rbi.org.in/',
      },
    ],
  },
  {
    id: 'br-pms-post-matric',
    version: 1,
    schemeCode: 'BR-PMS',
    name: 'Bihar Post Matric Scholarship (PMS) — Renewal Checklist',
    state: 'Bihar',
    districtScope: 'District Verification / Nodal Committee across Bihar districts',
    department: 'Education Department, Government of Bihar',
    serviceVariation: 'Post-Matric Scholarship (BC/EBC & SC/ST tracks)',
    jurisdiction: 'State of Bihar',
    portalName: 'Bihar PMS Online Portal',
    portalUrl: 'https://pmsonline.bihar.gov.in/',
    lastVerifiedAt: '2026-09-15',
    effectivePeriod: 'Current cycle schedule PDF unavailable in snapshot — verify directly on pmsonline.bihar.gov.in',
    declaredStatus: 'unavailable',
    statusNote:
      'Current-cycle circular PDF is marked unavailable in this local snapshot. Baseline workflow guidance remains visible below — check the live portal before filing.',
    availabilityNote:
      'Official cycle notice and category-specific closing dates could not be confirmed from this offline snapshot. Do not assume dates from previous years.',
    conflictNote: '',
    renewalRules: {
      sameCourseRule: 'Check whether your category track (BC/EBC or SC/ST) uses a separate renewal window or portal link.',
      registrationSystem: 'Bihar PMS official portal login (keep credentials private).',
      deadlineGuidance: 'Source unavailable — verify active notice banner directly on pmsonline.bihar.gov.in.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote: 'Confirm current attendance requirement with the institution and Bihar Education Department notice.',
      exceptionPathway: 'No current exception circular is cached offline; consult the Head of Institute and district committee.',
      nonGuaranteeNote: 'Verify all exception conditions against live official instructions.',
    },
    institutionVerificationRules: {
      codesAccepted: ['AISHE / Portal-approved Institute Registration'],
      kycRequirement: 'Confirm physical/digital verification and bonafide certificate format required by the college.',
      possibleActions: ['Institute Verified', 'Defective / Returned', 'Rejected'],
    },
    bankValidationRules: {
      dbtMode: 'Aadhaar-seeded DBT account validation.',
      keyRule: 'Check Aadhaar seeding status on UIDAI/NPCI BASE before blaming scheme approval.',
    },
    correctionRules: {
      defectWindow: 'Verify live defect-rectification window on pmsonline.bihar.gov.in.',
      rejectionRule: 'Request written remark from institute/district committee before re-applying or appealing.',
    },
    contacts: [
      { label: 'Bihar PMS Official Portal', value: 'pmsonline.bihar.gov.in' },
      { label: 'Bank/NPCI Seeding Escalation', value: 'RBI CMS (cms.rbi.org.in) — Helpline 14440' },
    ],
    officialSources: [
      {
        id: 'src-br-pms',
        label: 'Bihar Post Matric Scholarship Portal',
        authority: 'Education Department, Government of Bihar',
        jurisdiction: 'State of Bihar',
        url: 'https://pmsonline.bihar.gov.in/',
        lastVerifiedAt: '2026-09-15',
        status: 'unavailable',
        note: 'UNAVAILABLE SNAPSHOT: Live academic-year circular schedule must be checked directly online.',
      },
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.rbiCms,
    ],
    checklists: buildStandardChecklists('br'),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'College / Institute Nodal Officer',
        role: 'Bonafide verification, fee/attendance review, and forwarding.',
        timelineHint: 'Confirm institute cutoff directly at the scholarship cell.',
        portalUrl: 'https://pmsonline.bihar.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'District Verification / Nodal Committee',
        role: 'Physical/digital verification oversight and defect review.',
        timelineHint: 'Verify live district contact list on official portal.',
        portalUrl: 'https://pmsonline.bihar.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'Education Department, Government of Bihar',
        role: 'State portal schedules, policy circulars, and final escalation.',
        timelineHint: 'Use only official notices hosted on pmsonline.bihar.gov.in.',
        portalUrl: 'https://pmsonline.bihar.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch -> RBI CMS (cms.rbi.org.in)',
        role: 'DBT/NPCI seeding resolution.',
        timelineHint: 'Helpline 14440 after bank branch complaint.',
        portalUrl: 'https://cms.rbi.org.in/',
      },
    ],
  },
  {
    id: 'od-state-scholarship',
    version: 1,
    schemeCode: 'OD-SSP',
    name: 'Odisha State Scholarship Portal — Multi-Department Renewal Track',
    state: 'Odisha',
    districtScope: 'District Welfare Officer (DWO) / Regional Directorate',
    department: 'ST & SC Development, Higher Education, School & Mass Education, Skill Dev. (Odisha)',
    serviceVariation: 'Pre-Matric / Post-Matric / Technical / Merit Renewal',
    jurisdiction: 'State of Odisha',
    portalName: 'Odisha State Scholarship Portal',
    portalUrl: 'https://scholarship.odisha.gov.in/',
    lastVerifiedAt: '2026-11-20',
    effectivePeriod: 'CONFLICTING NOTICE FLAG — verify latest overriding extension notice on scholarship.odisha.gov.in',
    declaredStatus: 'conflicting',
    statusNote:
      'Example conflicting-circular flag: separate departments on the unified portal sometimes publish distinct extension dates. Confirm the exact circular for your department.',
    availabilityNote: '',
    conflictNote:
      'Two department-level schedules can appear active concurrently on unified state portals. Always match the circular issuer to your exact scheme department before assuming a deadline extension applies to you.',
    renewalRules: {
      sameCourseRule: 'Check department-specific renewal vs fresh instructions and academic promotion requirements.',
      registrationSystem: 'Unified Odisha State Scholarship Portal login (keep credentials private).',
      deadlineGuidance: 'Match the latest dated notification issued by your specific line department.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote: 'Verify department circular attendance threshold before submitting.',
      exceptionPathway: 'Confirm medical/institutional condonation instructions with Principal and DWO.',
      nonGuaranteeNote: 'Attendance waivers depend solely on the competent department circular.',
    },
    institutionVerificationRules: {
      codesAccepted: ['AISHE / UDISE+ / SAMS mapped Institution Code'],
      kycRequirement: 'Institute Nodal Officer checks enrollment, marks, attendance, and forwards within department cutoff.',
      possibleActions: ['Verified & Forwarded', 'Returned for Correction', 'Rejected'],
    },
    bankValidationRules: {
      dbtMode: 'Aadhaar-seeded DBT bank account.',
      keyRule: 'Verify active NPCI mapper independently on UIDAI/NPCI BASE.',
    },
    correctionRules: {
      defectWindow: 'Follow the correction instructions linked to your exact line department notice.',
      rejectionRule: 'Save the rejection remark date and escalate in order (Institute -> DWO -> State Department).',
    },
    contacts: [
      { label: 'Odisha State Scholarship Portal', value: 'scholarship.odisha.gov.in' },
      { label: 'Bank/NPCI Seeding Escalation', value: 'RBI CMS (cms.rbi.org.in) — Helpline 14440' },
    ],
    officialSources: [
      {
        id: 'src-od-ssp',
        label: 'Odisha State Scholarship Portal',
        authority: 'Government of Odisha',
        jurisdiction: 'State of Odisha',
        url: 'https://scholarship.odisha.gov.in/',
        lastVerifiedAt: '2026-11-20',
        status: 'conflicting',
        note: 'CONFLICTING NOTICE FLAG: Verify department-specific circular issuer and latest overriding date.',
      },
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.rbiCms,
    ],
    checklists: buildStandardChecklists('od', {
      renewal_deadlines: [
        {
          id: 'od-rd-5',
          label: 'Confirm the issuing department name on the extension circular matches your exact scholarship scheme.',
          evidence: 'Circular number and issuing department header.',
          required: true,
        },
      ],
    }),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'Institute Nodal Officer / Principal',
        role: 'Check department match, attendance, promotion proof, and forwarding.',
        timelineHint: 'Verify department-specific cutoff date.',
        portalUrl: 'https://scholarship.odisha.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'District Welfare Officer (DWO) / Regional Education Office',
        role: 'Resolve conflicting-circular queries and district verification holds.',
        timelineHint: 'Cite the exact circular number in written enquiries.',
        portalUrl: 'https://scholarship.odisha.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'Respective Line Department (Odisha)',
        role: 'Authoritative decision on conflicting schedule notices and appeals.',
        timelineHint: 'Confirm current grievance contact on scholarship.odisha.gov.in.',
        portalUrl: 'https://scholarship.odisha.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch -> RBI CMS (cms.rbi.org.in)',
        role: 'Aadhaar/NPCI seeding and DBT credit complaints.',
        timelineHint: 'Helpline 14440 after bank branch ticket.',
        portalUrl: 'https://cms.rbi.org.in/',
      },
    ],
  },
  {
    id: 'ts-epass-post-matric',
    version: 1,
    schemeCode: 'TS-EPASS',
    name: 'Telangana ePASS — Post-Matric Scholarship Renewal Reference',
    state: 'Telangana',
    districtScope: 'District Welfare Office across Telangana districts',
    department: 'SC / ST / BC / Minorities / Disabled Welfare Departments (Telangana)',
    serviceVariation: 'Post-Matric Scholarship / Reimbursement of Tuition Fee (Renewal)',
    jurisdiction: 'State of Telangana',
    portalName: 'Telangana ePASS Portal',
    portalUrl: 'https://telanganaepass.cgg.gov.in/',
    lastVerifiedAt: null,
    effectivePeriod: 'UNVERIFIED — no verified cycle date recorded in snapshot; check live portal',
    declaredStatus: 'unverified',
    statusNote:
      'Verification date is missing in this local snapshot. Only the official portal URL is confirmed; check live academic-year instructions directly on telanganaepass.cgg.gov.in.',
    availabilityNote: '',
    conflictNote: '',
    renewalRules: {
      sameCourseRule: 'Check renewal registration instructions directly on the official ePASS portal.',
      registrationSystem: 'Telangana ePASS portal login (keep credentials private).',
      deadlineGuidance: 'Unverified — do not rely on third-party sites for closing dates.',
    },
    attendanceRules: {
      defaultThresholdPercent: 75,
      thresholdNote: 'Unverified for current cycle — verify exact biometric/manual attendance requirement with your college and live ePASS circular.',
      exceptionPathway: 'Consult Principal and District Welfare Officer for current health/attendance condonation rules.',
      nonGuaranteeNote: 'This workbench does not determine ePASS attendance eligibility.',
    },
    institutionVerificationRules: {
      codesAccepted: ['ePASS mapped College / Course code'],
      kycRequirement: 'Confirm biometric/digital verification steps with your college scholarship officer.',
      possibleActions: ['Verified by Principal', 'Pending / Returned', 'Rejected'],
    },
    bankValidationRules: {
      dbtMode: 'Check current ePASS bank / Aadhaar validation instructions.',
      keyRule: 'Verify active seeding on UIDAI/NPCI BASE separately from application approval.',
    },
    correctionRules: {
      defectWindow: 'Verify active edit/resubmission procedures directly on telanganaepass.cgg.gov.in.',
      rejectionRule: 'Request written remark from Principal/DWO before escalating.',
    },
    contacts: [
      { label: 'Telangana ePASS Official Portal', value: 'telanganaepass.cgg.gov.in' },
      { label: 'Bank/NPCI Seeding Escalation', value: 'RBI CMS (cms.rbi.org.in) — Helpline 14440' },
    ],
    officialSources: [
      {
        id: 'src-ts-epass',
        label: 'Telangana ePASS Official Portal',
        authority: 'Centre for Good Governance (CGG), Government of Telangana',
        jurisdiction: 'State of Telangana',
        url: 'https://telanganaepass.cgg.gov.in/',
        lastVerifiedAt: null,
        status: 'unverified',
        note: 'UNVERIFIED SNAPSHOT: Official URL confirmed, but current-cycle rules/dates require live verification.',
      },
      COMMON_OFFICIAL_SOURCES.uidaiSeeding,
      COMMON_OFFICIAL_SOURCES.npci,
      COMMON_OFFICIAL_SOURCES.rbiCms,
    ],
    checklists: buildStandardChecklists('ts'),
    escalationPath: [
      {
        level: 1,
        jurisdictionLevel: 'institution',
        authority: 'College Principal / Scholarship Coordinator',
        role: 'Verify attendance/biometric status, bonafide, and institutional forwarding.',
        timelineHint: 'Confirm current-cycle dates at the college desk.',
        portalUrl: 'https://telanganaepass.cgg.gov.in/',
      },
      {
        level: 2,
        jurisdictionLevel: 'district',
        authority: 'District Welfare Officer (SC / ST / BC / Minorities)',
        role: 'Field verification and pending/rejection inquiries.',
        timelineHint: 'Carry masked dated record of portal status.',
        portalUrl: 'https://telanganaepass.cgg.gov.in/',
      },
      {
        level: 3,
        jurisdictionLevel: 'state',
        authority: 'Concerned State Welfare Commissionerate / ePASS Helpdesk',
        role: 'State-level circulars and portal technical issues.',
        timelineHint: 'Verify live helpline on telanganaepass.cgg.gov.in.',
        portalUrl: 'https://telanganaepass.cgg.gov.in/',
      },
      {
        level: 4,
        jurisdictionLevel: 'bank_agency',
        authority: 'Bank Branch -> RBI CMS (cms.rbi.org.in)',
        role: 'Bank/NPCI seeding resolution.',
        timelineHint: 'Helpline 14440 after bank branch ticket.',
        portalUrl: 'https://cms.rbi.org.in/',
      },
    ],
  },
];

export const GLOSSARY_TERMS = [
  {
    term: 'OTR (One Time Registration)',
    meaning:
      'A unique 14-digit student registration number on NSP reused across academic years. Never type your real OTR into this practice workbench.',
  },
  {
    term: 'INO / HoI',
    meaning:
      'Institute Nodal Officer (INO) and Head of Institute (HoI) — the L1 college/school officials who check attendance, promotion, and bonafide enrollment.',
  },
  {
    term: 'Defective vs Rejected',
    meaning:
      'Defective (or Send Back / Reapply) lets you fix minor errors and resubmit before the deadline. Rejected closes the application for that cycle unless an official review allows otherwise.',
  },
  {
    term: 'Suspect / Scrutiny Data',
    meaning:
      'Automated mismatch flags (marks, attendance, enrollment, or bank/ID sync) that usually require correction during the official window plus committee review.',
  },
  {
    term: 'NPCI Mapper / BASE',
    meaning:
      'The National Payments Corporation of India routing table linking an Aadhaar number to one bank account for DBT credits. Checked on UIDAI myAadhaar or NPCI BASE.',
  },
  {
    term: 'PFMS Validation',
    meaning:
      'Treasury/payment-rail check confirming that the destination bank account can receive government Direct Benefit Transfers.',
  },
  {
    term: 'AISHE / UDISE+ / NCVT-SCVT',
    meaning:
      'Official institution codes used on portals to verify higher-education institutions (AISHE), schools (UDISE+), and vocational/ITI institutes (NCVT/SCVT).',
  },
];

/**
 * Invented non-PII sample cases illustrating different multi-scheme pathways.
 * Contains zero real citizen names, Aadhaar numbers, bank numbers, phone numbers, or emails.
 */
export const SYNTHETIC_SAMPLE_CASES = [
  {
    id: 'sample-nsp-attendance',
    label: 'Sample A — NSP Medical Attendance Shortfall',
    description: 'Invented B.Sc. Year 2 renewal case with 68% attendance after hospitalisation.',
    schemeId: 'nsp-central-renewal',
    customDistrict: 'Example District North (Synthetic)',
    customDepartment: 'Higher Education Scholarship Cell (Sample)',
    customServiceVariation: 'Post-Matric Renewal — Medical Exception Inquiry',
    caseAlias: 'SAMPLE-NSP-ATT-104',
    academicYear: '2026-27',
    activeTrack: 'attendance_exception',
    checkedIds: ['nsp-rd-1', 'nsp-rd-3', 'nsp-ae-1', 'nsp-ae-2'],
    triage: {
      isSameCourse: 'yes',
      attendanceBand: 'below_threshold',
      instituteStatus: 'pending',
      bankStatus: 'seeded',
      applicationStatus: 'submitted',
    },
    attendance: {
      attendedClasses: '102',
      totalClasses: '150',
      exceptionReason: 'medical',
      hasMedicalCert: true,
      hasHoiLetter: false,
      customThreshold: '',
    },
    chronology: [
      {
        id: 'evt-sample-a-1',
        date: '2026-10-12',
        stage: 'renewal_deadlines',
        summary: 'Sample: Verified live renewal notice on scholarships.gov.in.',
        referenceAlias: 'SAMPLE-NSP-ATT-104',
      },
      {
        id: 'evt-sample-a-2',
        date: '2026-11-03',
        stage: 'attendance_exception',
        summary: 'Sample: Collected college attendance extract showing 102/150 classes.',
        referenceAlias: 'SAMPLE-ATT-DOC-02',
      },
    ],
    notes: 'Synthetic walkthrough only. Medical certificate prepared offline for Principal review.',
  },
  {
    id: 'sample-mh-bank-failure',
    label: 'Sample B — MahaDBT Approved, Bank Validation Hold',
    description: 'Invented diploma renewal approved by college/district but pending NPCI seeding.',
    schemeId: 'mh-mahadbt-post-matric',
    customDistrict: 'Example District West (Synthetic)',
    customDepartment: 'Technical Education Desk (Sample)',
    customServiceVariation: 'Post-Matric Fee Reimbursement — DBT Hold',
    caseAlias: 'SAMPLE-MH-DBT-209',
    academicYear: '2026-27',
    activeTrack: 'bank_validation',
    checkedIds: ['mh-rd-1', 'mh-iv-1', 'mh-iv-4', 'mh-bv-1'],
    triage: {
      isSameCourse: 'yes',
      attendanceBand: 'meets_threshold',
      instituteStatus: 'verified',
      bankStatus: 'unmapped',
      applicationStatus: 'bank_failed',
    },
    attendance: {
      attendedClasses: '132',
      totalClasses: '160',
      exceptionReason: 'none',
      hasMedicalCert: false,
      hasHoiLetter: false,
      customThreshold: '75',
    },
    chronology: [
      {
        id: 'evt-sample-b-1',
        date: '2026-10-20',
        stage: 'institution_verification',
        summary: 'Sample: College forwarded application to district desk.',
        referenceAlias: 'SAMPLE-MH-DBT-209',
      },
      {
        id: 'evt-sample-b-2',
        date: '2026-12-02',
        stage: 'bank_validation',
        summary: 'Sample: UIDAI check showed account seeding inactive; bank visit planned.',
        referenceAlias: 'SAMPLE-BANK-TKT-08',
      },
    ],
    notes: 'Synthetic walkthrough only. Payment failure is separate from eligibility decision.',
  },
  {
    id: 'sample-up-stale-scrutiny',
    label: 'Sample C — UP Renewal Scrutiny (Stale Source Example)',
    description: 'Invented renewal flagged Suspect Data; demonstrates stale-source safeguard.',
    schemeId: 'up-scholarship-renewal',
    customDistrict: 'Example District East (Synthetic)',
    customDepartment: 'District Welfare Office (Sample)',
    customServiceVariation: 'Dashmottar Renewal — Scrutiny Correction Window',
    caseAlias: 'SAMPLE-UP-SCR-315',
    academicYear: '2026-27',
    activeTrack: 'rejection_correction',
    checkedIds: ['up-iv-5'],
    triage: {
      isSameCourse: 'yes',
      attendanceBand: 'unsure',
      instituteStatus: 'pending',
      bankStatus: 'unsure',
      applicationStatus: 'defective',
    },
    attendance: {
      attendedClasses: '',
      totalClasses: '',
      exceptionReason: 'other',
      hasMedicalCert: false,
      hasHoiLetter: false,
      customThreshold: '',
    },
    chronology: [
      {
        id: 'evt-sample-c-1',
        date: '2026-11-18',
        stage: 'rejection_correction',
        summary: 'Sample: Portal status flagged scrutiny mismatch; re-checking live GO timetable.',
        referenceAlias: 'SAMPLE-UP-SCR-315',
      },
    ],
    notes: 'Synthetic walkthrough only. Must confirm current academic-year GO on scholarship.up.gov.in.',
  },
];
