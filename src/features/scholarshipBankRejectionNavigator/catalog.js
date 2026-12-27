/**
 * @file catalog.js
 * @description Jurisdiction-separated, versioned reference catalog for Government Scholarship
 * Bank Rejection and Beneficiary Detail Correction Navigator (Issue #6098).
 *
 * No fabricated contacts, fees, SLAs, deadlines, approvals, or live statuses are included.
 * Only published top-level official portal URLs and clearly labelled status flags are used.
 */

export const REFERENCE_DATE = '2026-12-27';
export const STALE_AFTER_DAYS = 180;

export const AUTHORITY_DISCLAIMER =
  'Civic Help Setu is an independent civic-information platform. It is not a government authority, bank, NPCI, PFMS, or scholarship portal. It cannot check live payment status, make eligibility decisions, submit corrections, or guarantee disbursement.';

export const DATA_MINIMIZATION_NOTICE =
  'Never enter passwords, OTPs, UPI PINs, full Aadhaar numbers, PAN numbers, full bank account numbers, card details, or document scans in this tool.';

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const FAILURE_CATEGORIES = Object.freeze([
  'bank_validation_failure',
  'eligibility_or_merit_decision',
  'unclear_needs_triage',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
]);

export const RELATED_CIVIC_TOOLS = Object.freeze([
  {
    to: '/scholarship-payment-troubleshooter',
    title: 'Scholarship Payment Troubleshooter',
    description: 'General payment issue classification worksheet and follow-up log.',
  },
  {
    to: '/scholarship-bank-seeding-status-enquiry-guide',
    title: 'Bank Seeding Status Enquiry Guide',
    description: 'Step-by-step enquiry guide for institution verification and bank seeding.',
  },
  {
    to: '/student-support/bank-dbt-readiness',
    title: 'Student Bank & DBT Readiness Troubleshooter',
    description: 'Check general account readiness topics and official portals.',
  },
  {
    to: '/learn/scholarship-bank-account-seeding',
    title: 'Scholarship Bank Account Seeding Worksheet',
    description: 'Short downloadable enquiry note for account seeding status checks.',
  },
  {
    to: '/learn/scholarship-payment-reconciliation',
    title: 'Scholarship Payment Reconciliation Workspace',
    description: 'Compare institution, installment, and payment-status information.',
  },
  {
    to: '/learn/public-school-scholarship-fee-waiver-comparison',
    title: 'Public School Scholarship & Fee Waiver Comparison',
    description: 'Compare public school fee waiver, concession, and RTE disclosures.',
  },
]);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'read-exact-status',
    kind: 'required',
    stage: 'Identify',
    label: 'Read and copy the exact non-sensitive status message from the official portal',
    detail:
      'Copy wording like "Bank validation failed" or "Name mismatch" only; omit account numbers, Aadhaar numbers, and login details.',
  },
  {
    id: 'separate-failure-type',
    kind: 'required',
    stage: 'Classify',
    label: 'Separate bank validation failure from scholarship eligibility rejection',
    detail:
      'Check whether the portal shows your application as approved/sanctioned while payment failed at the bank stage.',
  },
  {
    id: 'confirm-jurisdiction',
    kind: 'required',
    stage: 'Route',
    label: 'Confirm which level runs the scheme (national, state, district, or municipal)',
    detail:
      'A national portal rule may differ from a state scholarship portal rule even for similar error wording.',
  },
  {
    id: 'verify-bank-channel',
    kind: 'required',
    stage: 'Bank check',
    label: 'Verify account status and DBT mapping directly through your bank branch or official bank channel',
    detail:
      'Ask whether the account is active, KYC-compliant, free of credit caps, and mapped for DBT if required by the scheme.',
  },
  {
    id: 'match-beneficiary-name',
    kind: 'required',
    stage: 'Correct',
    label: 'Confirm which office owns any name or beneficiary-detail correction',
    detail:
      'Ask whether the correction belongs at the bank, your institute nodal officer, or the scheme department portal.',
  },
  {
    id: 'keep-acknowledgement',
    kind: 'required',
    stage: 'Follow up',
    label: 'Save the official dated enquiry or correction acknowledgement reference (masked)',
    detail:
      'Record only a masked label (e.g. BANK-TKT-01) and the date so you can follow up safely without exposing personal identifiers.',
  },
  {
    id: 'check-pfms-definition',
    kind: 'optional',
    stage: 'Verify',
    label: 'Confirm the payment platform status definition (if PFMS or state treasury is used)',
    detail:
      'Payment initiation, agency processing, and bank credit are distinct steps on official tracking portals.',
  },
  {
    id: 'note-escalation-channel',
    kind: 'optional',
    stage: 'Escalate',
    label: 'Bookmark the official grievance portal published for your bank or scheme',
    detail:
      'Only escalate through published portals such as the scheme helpdesk, CPGRAMS, or RBI Integrated Ombudsman after recording your initial enquiry reference.',
  },
]);

export const INITIAL_RECORDS = Object.freeze([
  {
    id: 'nat-pfms-name-mismatch-v2',
    code: 'NSP-PFMS-NAME-MISMATCH',
    title: 'Beneficiary Name Mismatch Between Scheme Record and Bank Account',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (Central Sector & NSP-routed schemes)',
    issuingAuthority: 'National Scholarship Portal / PFMS (Department of Expenditure)',
    owningCorrectionBody: 'Bank Branch AND/OR Institute Nodal Officer (confirm which record is misspelled)',
    sourceUrl: 'https://pfms.nic.in/',
    sourceLabel: 'PFMS Official Portal',
    sourceType: 'verified_source',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    lastVerifiedAt: '2026-11-18',
    verificationStatus: 'verified',
    version: 2,
    supersedesId: 'nat-pfms-name-mismatch-v1',
    supersededById: null,
    conflictGroupId: 'name-mismatch-owner',
    unavailableReason: null,
    plainLanguageSummary:
      'The bank or payment validation layer rejected the transfer because the name registered on the scholarship application does not match the name recorded by the bank account (initials, spacing, surname order, or spelling).',
    whatItDoesNotMean:
      'A name mismatch rejection is a bank/beneficiary validation error — it does NOT mean you failed the scholarship income, merit, or category eligibility test.',
    nextOfficialSteps: [
      'Check the exact spelling in your scheme application preview and compare privately against your bank passbook.',
      'Do not close the bank account blindly; ask the scheme helpdesk or institute nodal officer which record is treated as the master name for your scheme.',
      'Request correction at the side that has the error (bank KYC correction or scheme portal defect/profile correction window) and retain the dated receipt.',
      'Recheck the official portal status after the authority confirms processing; Civic Help Setu cannot confirm timelines.',
    ],
    requiredEvidence: [
      'Non-sensitive status wording / date noted from the official scheme portal',
      'Proof of correct name shown privately to the bank or nodal officer (do NOT upload here)',
      'Dated acknowledgement receipt after submitting a correction request',
    ],
    optionalEvidence: [
      'Copy of institute verification slip confirming application was forwarded',
      'Official scheme circular specifying spelling/initials handling rules',
    ],
    doNotShare: ['OTP', 'Password', 'Full Aadhaar number', 'Full bank account number', 'Card PIN'],
    reviewerNotes: [
      {
        id: 'rn-nat-1',
        authorRole: 'maintainer',
        createdAt: '2026-11-18',
        note: 'Verified against public PFMS/NSP portal guidance; no unverified phone numbers or processing SLAs included.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-nat-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2025-07-10T09:00:00Z',
        reason: 'Initial national guidance entry for beneficiary name mismatch.',
      },
      {
        id: 'ch-nat-2',
        version: 2,
        action: 'AMENDED',
        actorRole: 'maintainer',
        timestamp: '2026-11-18T10:30:00Z',
        reason: 'Clarified not to close the bank account before confirming which record is the master spelling source.',
      },
    ],
  },
  {
    id: 'nat-pfms-name-mismatch-v1',
    code: 'NSP-PFMS-NAME-MISMATCH',
    title: 'Beneficiary Name Mismatch (2025 Baseline Guidance)',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (Central Sector & NSP-routed schemes)',
    issuingAuthority: 'National Scholarship Portal / PFMS (Department of Expenditure)',
    owningCorrectionBody: 'Institute Nodal Officer or Bank Branch',
    sourceUrl: 'https://scholarships.gov.in/',
    sourceLabel: 'National Scholarship Portal',
    sourceType: 'verified_source',
    publicationDate: '2025-07-01',
    effectiveDate: '2025-07-01',
    lastVerifiedAt: '2025-07-10',
    verificationStatus: 'superseded',
    version: 1,
    supersedesId: null,
    supersededById: 'nat-pfms-name-mismatch-v2',
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'Archived 2025 version preserved for amendment history. Replaced by version 2 to prevent applicants from prematurely changing or closing accounts.',
    whatItDoesNotMean:
      'Superseded records must NOT be relied on for current correction instructions without checking version 2 and the live official portal.',
    nextOfficialSteps: [
      'Open version 2 (nat-pfms-name-mismatch-v2) for the current published guidance.',
    ],
    requiredEvidence: ['Refer to version 2 record.'],
    optionalEvidence: [],
    doNotShare: ['OTP', 'Password', 'Full Aadhaar number', 'Full bank account number'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-nat-v1-1',
        version: 1,
        action: 'SUPERSEDED',
        actorRole: 'maintainer',
        timestamp: '2026-11-18T10:30:00Z',
        reason: 'Superseded by nat-pfms-name-mismatch-v2.',
      },
    ],
  },
  {
    id: 'nat-dbt-aadhaar-mapping',
    code: 'DBT-NPCI-NOT-SEEDED',
    title: 'Aadhaar Not Seeded / Inactive NPCI DBT Mapping',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (Aadhaar-based DBT schemes)',
    issuingAuthority: 'DBT Bharat / NPCI / UIDAI',
    owningCorrectionBody: 'Beneficiary Bank Branch (for NPCI mapper update)',
    sourceUrl: 'https://dbtbharat.gov.in/',
    sourceLabel: 'DBT Bharat Official Portal',
    sourceType: 'verified_source',
    publicationDate: '2026-02-15',
    effectiveDate: '2026-02-15',
    lastVerifiedAt: '2026-12-01',
    verificationStatus: 'verified',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'For schemes using Aadhaar-based Direct Benefit Transfer (APBS), the payment cannot route unless a bank has actively seeded/mapped the Aadhaar reference on the NPCI mapper. Basic KYC linkage alone is often insufficient.',
    whatItDoesNotMean:
      'Being "not seeded" or "inactive on mapper" is a payment-routing issue — it does NOT cancel your scholarship selection or mean your account is invalid for normal banking.',
    nextOfficialSteps: [
      'Confirm directly with your scheme portal whether the scheme actually uses Aadhaar-based DBT (APBS) or account/IFSC transfer.',
      'Check mapping status directly via official UIDAI/bank channels only (never share full Aadhaar numbers on third-party sites).',
      'Visit your bank branch or use your bank’s official authenticated portal to submit a DBT/NPCI seeding consent request.',
      'Collect a dated acknowledgement and confirm whether the updated mapping shows as active before asking the scheme office to re-push payment.',
    ],
    requiredEvidence: [
      'Scheme notice confirming whether Aadhaar-based DBT is required',
      'Dated bank acknowledgement of DBT/NPCI seeding request (keep privately)',
    ],
    optionalEvidence: [
      'Non-sensitive status note showing date you checked official mapping status',
    ],
    doNotShare: ['Full Aadhaar number', 'Biometric data', 'OTP', 'UPI PIN', 'Bank password'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-dbt-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2026-12-01T08:00:00Z',
        reason: 'Verified DBT mapping distinction from standard bank KYC.',
      },
    ],
  },
  {
    id: 'nat-eligibility-duplicate-claim',
    code: 'NSP-ELIG-DUPLICATE-SCHEME',
    title: 'Rejected: Duplicate Application or Overlapping Scholarship Claim',
    category: 'eligibility_or_merit_decision',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (Central scholarship rules)',
    issuingAuthority: 'National Scholarship Portal / Respective Central Ministry',
    owningCorrectionBody: 'Institute Nodal Officer & Scheme Department (NOT the bank)',
    sourceUrl: 'https://scholarships.gov.in/',
    sourceLabel: 'National Scholarship Portal',
    sourceType: 'verified_source',
    publicationDate: '2026-06-01',
    effectiveDate: '2026-06-01',
    lastVerifiedAt: '2026-11-20',
    verificationStatus: 'verified',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'Most government scholarship schemes prohibit receiving two overlapping scholarships for the same academic period or maintaining duplicate applications across portals.',
    whatItDoesNotMean:
      'This is an ELIGIBILITY/POLICY decision, NOT a bank account validation failure. Updating your bank account, IFSC, or Aadhaar seeding will NOT reverse this rejection.',
    nextOfficialSteps: [
      'Confirm on the official scheme guidelines whether holding both schemes is restricted.',
      'Ask your institute or district nodal officer which earlier application or scheme triggered the flag.',
      'If an older application was submitted in error, follow the official withdrawal or grievance procedure published by the scheme department.',
    ],
    requiredEvidence: [
      'Written or portal rejection reason showing duplicate/overlapping rule reference',
      'Official withdrawal confirmation if an earlier duplicate entry was removed',
    ],
    optionalEvidence: ['Institute declaration confirming only one active scholarship claim (if requested)'],
    doNotShare: ['OTP', 'Password', 'Full Aadhaar number', 'Full bank account number'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-elig-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2026-11-20T12:00:00Z',
        reason: 'Added clear separation from bank validation errors.',
      },
    ],
  },
  {
    id: 'agency-bank-dormant-kyc',
    code: 'BANK-ACCT-DORMANT-KYC',
    title: 'Account Dormant, Frozen, Closed, or Credit-Limit / KYC Cap Reached',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'agency',
    jurisdictionLabel: 'Bank / Core Banking Agency Level',
    issuingAuthority: 'Beneficiary Bank / RBI Customer Protection Framework',
    owningCorrectionBody: 'Beneficiary Bank Branch (or RBI Integrated Ombudsman if unresolved)',
    sourceUrl: 'https://cms.rbi.org.in/',
    sourceLabel: 'RBI Complaint Management System (CMS)',
    sourceType: 'verified_source',
    publicationDate: '2026-01-10',
    effectiveDate: '2026-01-10',
    lastVerifiedAt: '2026-11-28',
    verificationStatus: 'verified',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'Basic savings/small/minor accounts often have monthly or annual credit caps, pending periodic KYC updates, or become inoperative after prolonged inactivity — causing scholarship credits to bounce back to the sender.',
    whatItDoesNotMean:
      'This does NOT mean your scholarship application was rejected by the education department. It means the receiving bank account temporarily refused the incoming credit.',
    nextOfficialSteps: [
      'Contact your bank branch or official authenticated bank app to ask the exact credit-return reason (dormant, KYC hold, minor-to-major transition, or credit cap).',
      'Complete any required reactivation or KYC refresh directly at the bank — never give OTPs or remote screen access to callers.',
      'Ask the bank for a non-sensitive confirmation reference once active, then notify your scheme office/portal so payment can be re-initiated under scheme rules.',
      'If a written bank complaint remains unresolved or unaddressed through the bank’s internal grievance desk, check eligibility to file on the official RBI CMS portal.',
    ],
    requiredEvidence: [
      'Exact bank-return reason text (without full account number)',
      'Dated bank service request reference after KYC/reactivation',
    ],
    optionalEvidence: [
      'Bank statement excerpt shown privately to the nodal office only (never uploaded here)',
    ],
    doNotShare: ['OTP', 'CVV', 'ATM/UPI PIN', 'Netbanking password', 'Remote access codes'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-bank-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2026-11-28T09:15:00Z',
        reason: 'Initial bank-agency validation guidance with RBI CMS link.',
      },
    ],
  },
  {
    id: 'agency-ifsc-merger',
    code: 'BANK-IFSC-MERGER',
    title: 'Invalid or Retired IFSC Code After Bank Merger',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'agency',
    jurisdictionLabel: 'Bank / Payment Routing Agency Level',
    issuingAuthority: 'Beneficiary Bank / Scheme Payment Desk',
    owningCorrectionBody: 'Scheme Portal / Institute Nodal Officer (using bank-issued IFSC notice)',
    sourceUrl: 'https://www.npci.org.in/',
    sourceLabel: 'NPCI Official Website',
    sourceType: 'general_guidance',
    publicationDate: '2025-11-01',
    effectiveDate: '2025-11-01',
    lastVerifiedAt: '2026-11-05',
    verificationStatus: 'verified',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'When public-sector or regional banks merge, older branch IFSC codes may stop accepting payment-file routing. Account-based transfers can fail even when the account itself remains open.',
    whatItDoesNotMean:
      'A retired IFSC does NOT indicate an eligibility problem or fraud. It is strictly a routing-code update issue.',
    nextOfficialSteps: [
      'Obtain the branch’s current official IFSC from your bank’s official website or branch notice.',
      'Ask the scheme nodal officer whether the portal needs manual IFSC re-entry or automatically routes via Aadhaar-based DBT.',
      'Retain the correction acknowledgement and check the official status after the next payment cycle.',
    ],
    requiredEvidence: [
      'Current official IFSC confirmation from your bank branch/website',
      'Scheme portal update confirmation or nodal office acknowledgement',
    ],
    optionalEvidence: ['Bank merger notice reference (if requested by nodal officer)'],
    doNotShare: ['Full account number', 'OTP', 'Password', 'Card details'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-ifsc-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2026-11-05T14:00:00Z',
        reason: 'General guidance for post-merger IFSC updates.',
      },
    ],
  },
  {
    id: 'state-mahadbt-name-routing-conflict',
    code: 'STATE-NAME-MISMATCH-ROUTING',
    title: 'State Portal Correction Rule: Bank vs Institute Update Responsibility',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'State Level (Example: Maharashtra MahaDBT & similar state portals)',
    issuingAuthority: 'State Scholarship Department (Verify your specific state portal)',
    owningCorrectionBody: 'Disputed / Conflicting — Confirm on current state circular',
    sourceUrl: 'https://mahadbt.maharashtra.gov.in/',
    sourceLabel: 'MahaDBT Official Portal',
    sourceType: 'general_guidance',
    publicationDate: '2026-03-12',
    effectiveDate: '2026-03-12',
    lastVerifiedAt: '2026-10-15',
    verificationStatus: 'conflicting',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: 'name-mismatch-owner',
    unavailableReason: null,
    plainLanguageSummary:
      'Flagged conflict: Some state circulars instruct applicants to edit the beneficiary name inside the state portal profile first, while overlapping national PFMS guidance instructs updating the bank KYC record to match the sanctioned name. Verify the exact rule on your state portal before making changes.',
    whatItDoesNotMean:
      'State portal instructions cannot be generalized nationwide. Do NOT assume another state’s workflow applies to your scholarship.',
    nextOfficialSteps: [
      'Open your own state scholarship portal (e.g., MahaDBT, UP Scholarship, SSP Karnataka) and read the current academic year FAQ/circular.',
      'Ask your institute or district scholarship desk in writing which record must be updated first.',
      'Do not rely on unofficial video tutorials or third-party agents claiming guaranteed approval.',
    ],
    requiredEvidence: [
      'Reference to your state department’s current academic year notice',
      'Non-sensitive status wording from your state portal dashboard',
    ],
    optionalEvidence: ['Dated response from the state scholarship helpdesk or nodal officer'],
    doNotShare: ['Portal password', 'OTP', 'Full Aadhaar number', 'Full bank account number'],
    reviewerNotes: [
      {
        id: 'rn-state-conflict',
        authorRole: 'reviewer',
        createdAt: '2026-10-15',
        note: 'Flagged as conflicting with nat-pfms-name-mismatch-v2 (conflictGroupId: name-mismatch-owner) pending state-wise circular mapping.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-state-1',
        version: 1,
        action: 'FLAGGED_CONFLICT',
        actorRole: 'reviewer',
        timestamp: '2026-10-15T11:20:00Z',
        reason: 'Overlapping guidance on bank-first vs portal-first name correction.',
      },
    ],
  },
  {
    id: 'state-up-stale-circular',
    code: 'STATE-UP-BANK-VERIFY-OLD',
    title: 'State Bank-Validation Re-check Circular (Needs Re-verification)',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'State Level (Uttar Pradesh Scholarship Portal)',
    issuingAuthority: 'Social Welfare Department, Government of Uttar Pradesh',
    owningCorrectionBody: 'District Social Welfare Officer / Institute Nodal Desk',
    sourceUrl: 'https://scholarship.up.gov.in/',
    sourceLabel: 'UP Scholarship Official Portal',
    sourceType: 'general_guidance',
    publicationDate: '2025-12-01',
    effectiveDate: '2025-12-01',
    lastVerifiedAt: '2026-04-01',
    verificationStatus: 'stale',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'This entry has not been re-verified within the 180-day review window. Check the current academic year notice on the official Uttar Pradesh scholarship portal before acting.',
    whatItDoesNotMean:
      'A stale civic-information record does NOT mean the scheme closed or changed — it only means our local summary requires fresh verification.',
    nextOfficialSteps: [
      'Visit the official UP Scholarship portal directly to confirm current bank-validation and correction windows.',
      'Ask your institution’s scholarship nodal desk whether any state-specific amendment was issued.',
    ],
    requiredEvidence: ['Current-year status wording copied from the official state portal'],
    optionalEvidence: [],
    doNotShare: ['Registration password', 'OTP', 'Full bank account number'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-up-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2026-04-01T09:00:00Z',
        reason: 'Baseline entry added; now exceeds 180-day freshness window.',
      },
    ],
  },
  {
    id: 'district-officer-defect-return',
    code: 'DIST-DEFECT-INCOME-CERT',
    title: 'District Verification Defect: Income, Caste, or Domicile Document Issue',
    category: 'eligibility_or_merit_decision',
    jurisdictionLevel: 'district',
    jurisdictionLabel: 'District Level (Social Welfare / Tribal / Education Officer)',
    issuingAuthority: 'District Scholarship / Welfare Verification Office',
    owningCorrectionBody: 'District Verification Officer & Institute Nodal Officer',
    sourceUrl: 'https://pgportal.gov.in/',
    sourceLabel: 'CPGRAMS Official Grievance Portal',
    sourceType: 'general_guidance',
    publicationDate: '2026-05-20',
    effectiveDate: '2026-05-20',
    lastVerifiedAt: '2026-11-10',
    verificationStatus: 'verified',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'If a district office marks an application "Defective" or "Rejected" over expired income certificates, unreadable scans, or missing domicile proof, the issue is document/eligibility verification — not bank routing.',
    whatItDoesNotMean:
      'Changing your bank account or re-seeding Aadhaar will NOT resolve a district document defect.',
    nextOfficialSteps: [
      'Read the exact defect remark returned by the district office.',
      'Check if the portal allows a defect-correction resubmission or appeal window (never assume a deadline without verifying the official notice).',
      'Submit corrected documents ONLY through the official portal or designated district office, and keep the acknowledgement reference.',
    ],
    requiredEvidence: [
      'Exact defect remark / status date from the official portal',
      'Updated valid certificate submitted only to the official authority',
    ],
    optionalEvidence: ['District office receipt or inward number (masked label only)'],
    doNotShare: ['Original identity scans on third-party apps', 'OTP', 'Password'],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-dist-1',
        version: 1,
        action: 'CREATED',
        actorRole: 'maintainer',
        timestamp: '2026-11-10T10:00:00Z',
        reason: 'Documented district-level defect distinction.',
      },
    ],
  },
  {
    id: 'municipal-local-school-desk',
    code: 'MUNI-SCHOOL-DESK-ROUTING',
    title: 'Municipal / Local Body School Facilitation Desk Record (Source Unavailable)',
    category: 'unclear_needs_triage',
    jurisdictionLevel: 'municipal',
    jurisdictionLabel: 'Municipal / Local Body Education Department',
    issuingAuthority: 'Municipal Corporation Education Department (Local rules vary by city)',
    owningCorrectionBody: 'Local Municipal School Head / Ward Education Desk',
    sourceUrl: 'https://pgportal.gov.in/',
    sourceLabel: 'National Grievance Entry Point (Local notice unavailable)',
    sourceType: 'general_guidance',
    publicationDate: '2026-02-01',
    effectiveDate: '2026-02-01',
    lastVerifiedAt: '2026-08-12',
    verificationStatus: 'unavailable',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason:
      'City-specific municipal scholarship circulars are published separately by each urban local body and were not reachable as a single unified source at review time.',
    plainLanguageSummary:
      'Some municipal corporations operate local student incentives or pre-matric assistance separately from national/state portals. Baseline routing notes are preserved here, marked unavailable for direct source verification.',
    whatItDoesNotMean:
      'Unavailable status does NOT mean municipal assistance has ended — confirm directly with your school head or municipal education office.',
    nextOfficialSteps: [
      'Ask the school head teacher or municipal education office for the current printed/online circular and issuing department name.',
      'Verify whether payment is handled via a state portal or a municipal treasury desk before contacting a bank.',
    ],
    requiredEvidence: ['Current municipal circular or notice reference obtained from the local office'],
    optionalEvidence: ['Non-sensitive dated note of office visit and enquiry reference'],
    doNotShare: ['Full bank account number', 'OTP', 'Password', 'Identity scans'],
    reviewerNotes: [
      {
        id: 'rn-muni-1',
        authorRole: 'reviewer',
        createdAt: '2026-08-12',
        note: 'Unified local-body source URL unavailable; kept baseline guidance flagged as unavailable.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-muni-1',
        version: 1,
        action: 'MARKED_UNAVAILABLE',
        actorRole: 'reviewer',
        timestamp: '2026-08-12T15:00:00Z',
        reason: 'Individual municipal circulars cannot be represented as one verified source.',
      },
    ],
  },
  {
    id: 'state-incomplete-draft-sample',
    code: 'STATE-INCOMPLETE-BENEFICIARY-EDIT',
    title: 'State Beneficiary Bank-Detail Edit Window (Incomplete Metadata Flagged)',
    category: 'bank_validation_failure',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'State Level (Generic portal — awaiting verified source URL)',
    issuingAuthority: 'State Scholarship Cell',
    owningCorrectionBody: 'State Scholarship Helpdesk',
    sourceUrl: 'https://ssp.postmatric.karnataka.gov.in/',
    sourceLabel: 'SSP Karnataka Portal (Reference placeholder — review required)',
    sourceType: 'general_guidance',
    publicationDate: '2026-06-15',
    effectiveDate: '',
    lastVerifiedAt: '2026-10-01',
    verificationStatus: 'incomplete',
    version: 1,
    supersedesId: null,
    supersededById: null,
    conflictGroupId: null,
    unavailableReason: null,
    plainLanguageSummary:
      'Some state portals reopen a temporary beneficiary bank-detail edit option after a failed payment file. Because no effective date has been verified for this record, it is held in incomplete status for editorial review.',
    whatItDoesNotMean:
      'Do NOT assume an edit window is currently open based on this record. Check your live state portal directly.',
    nextOfficialSteps: [
      'Check the official announcement banner on your state scholarship portal.',
      'Confirm whether editing bank details requires institute re-verification.',
    ],
    requiredEvidence: ['Current official announcement confirming whether an edit window exists'],
    optionalEvidence: [],
    doNotShare: ['Portal password', 'OTP', 'Full account number'],
    reviewerNotes: [
      {
        id: 'rn-inc-1',
        authorRole: 'reviewer',
        createdAt: '2026-10-01',
        note: 'Missing effectiveDate; held for reviewer completion before promoting to verified.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-inc-1',
        version: 1,
        action: 'FLAGGED_INCOMPLETE',
        actorRole: 'reviewer',
        timestamp: '2026-10-01T09:30:00Z',
        reason: 'Effective date not verified against current-year circular.',
      },
    ],
  },
]);
