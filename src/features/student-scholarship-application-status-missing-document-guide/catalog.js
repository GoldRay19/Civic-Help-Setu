/**
 * @file catalog.js
 * @description Authoritative government source catalog, state-specific configurations,
 * application stages, commonly requested supporting documents, deadline notices, and
 * correction/grievance channels for Issue #7860.
 *
 * Guidelines followed:
 * - Every live official link uses HTTPS and includes authority, jurisdiction, and last-verified date.
 * - Changing academic-year cutoffs, income limits, and fees are never invented; unpublished or
 *   unverified values are explicitly labeled as unavailable or unverified.
 * - Outdated (stale > 180 days), unverified, and unavailable records are represented transparently
 *   so students know when to confirm directly on the official portal.
 */

export const GUIDE_METADATA = Object.freeze({
  id: 'student-scholarship-application-status-missing-document-guide',
  title: 'Student Scholarship Application Status & Missing-Document Guide',
  defaultAsOfDate: '2026-12-30',
  staleThresholdDays: 180,
  disclaimer:
    'Independent informational guide only. Civic Help Setu is not a government portal, does not submit or check live scholarship applications, and cannot guarantee approval, verification, or payment timelines.',
  privacyNotice:
    'Do not enter Aadhaar numbers, bank account numbers, IFSC codes, PAN, passwords, OTPs, full names, phone numbers, emails, or uploaded documents. Optional notes and drafts stay only in this browser tab session.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-nsp',
    title: 'National Scholarship Portal (NSP)',
    authority: 'Government of India — National Scholarship Portal (NIC)',
    jurisdiction: 'Central / All India',
    url: 'https://scholarships.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Primary official portal for Central, UGC, AICTE, and participating State/UT schemes, including One Time Registration (OTR), scheme notices, and public grievance registration. Helpdesk listed on portal: 0120-6619540 / helpdesk@nsp.gov.in (verify current hours on the portal).',
  },
  {
    id: 'src-pfms',
    title: 'Public Financial Management System (PFMS)',
    authority: 'Controller General of Accounts, Ministry of Finance, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://pfms.nic.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official portal for checking NSP and DBT payment validation status directly. Civic Help Setu has no live connection to PFMS.',
  },
  {
    id: 'src-dbt-bharat',
    title: 'DBT Bharat — Direct Benefit Transfer Portal',
    authority: 'DBT Mission, Cabinet Secretariat, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://dbtbharat.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official guidance on Direct Benefit Transfer (DBT) payment routing and Aadhaar-seeded bank account requirements.',
  },
  {
    id: 'src-uidai-seeding',
    title: 'UIDAI myAadhaar — Bank Seeding Status',
    authority: 'Unique Identification Authority of India (UIDAI)',
    jurisdiction: 'Central / All India',
    url: 'https://myaadhaar.uidai.gov.in/bank-seeding-status',
    lastVerifiedDate: '2026-12-29',
    availability: 'available',
    notes:
      'Check directly on UIDAI whether a bank account is seeded for DBT. Never enter your Aadhaar number in Civic Help Setu.',
  },
  {
    id: 'src-myscheme',
    title: 'myScheme — National Scheme Discovery Portal',
    authority: 'Government of India (Digital India / NIC)',
    jurisdiction: 'Central & States/UTs',
    url: 'https://www.myscheme.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official directory to verify scheme eligibility rules and locate the authoritative portal when a state-specific portal is not listed here.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Public Grievance Redress Portal',
    authority: 'DARPG, Government of India',
    jurisdiction: 'Central Ministries & Participating States',
    url: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official grievance escalation portal for Central ministries/departments and participating state authorities after contacting the institute nodal officer and scheme helpdesk.',
  },
  {
    id: 'src-rbi-cms',
    title: 'RBI Complaint Management System (CMS)',
    authority: 'Reserve Bank of India',
    jurisdiction: 'Central / Regulated Banks Only',
    url: 'https://cms.rbi.org.in/',
    lastVerifiedDate: '2026-12-29',
    availability: 'available',
    notes:
      'Use strictly for bank-side issues (such as unresolved Aadhaar-DBT seeding updates or frozen accounts) after lodging a written complaint with your bank.',
  },
  {
    id: 'src-mahadbt',
    title: 'MahaDBT — Aaple Sarkar DBT Portal',
    authority: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    url: 'https://mahadbt.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official Maharashtra scholarship portal. Check the portal homepage for any official transition/redirect notices (such as updated MahaDBT portal announcements) before logging in.',
  },
  {
    id: 'src-ka-ssp',
    title: 'Karnataka State Scholarship Portal (SSP)',
    authority: 'Government of Karnataka',
    jurisdiction: 'Karnataka',
    url: 'https://ssp.postmatric.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official post-matric scholarship portal for Karnataka, covering e-Attestation, academic record links (SATS/UUCMS), verification, and DBT tracking.',
  },
  {
    id: 'src-up-sch',
    title: 'UP Scholarship & Fee Reimbursement Portal',
    authority: 'Social Welfare Department, Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    url: 'https://scholarship.up.gov.in/',
    lastVerifiedDate: '2026-04-10',
    availability: 'available',
    notes:
      'Intentionally retained with an older verification date (>180 days) so students are clearly prompted to re-verify current academic-year schedules and suspect-data correction dates on the live portal.',
  },
  {
    id: 'src-bihar-pms',
    title: 'Bihar Post Matric Scholarship (PMS) Portal',
    authority: 'Education Department, Government of Bihar',
    jurisdiction: 'Bihar',
    url: 'https://pmsonline.bihar.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Official portal for Bihar post-matric scholarship schemes. Verify scheme-wise opening windows and document rules on the latest departmental notice.',
  },
  {
    id: 'src-odisha-sch',
    title: 'Odisha State Scholarship Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha',
    url: 'https://scholarship.odisha.gov.in/',
    lastVerifiedDate: '2026-11-20',
    availability: 'available',
    notes:
      'Official Odisha state scholarship portal. Confirm department-specific eligibility and correction dates in the current-cycle advertisement.',
  },
  {
    id: 'src-wb-oasis',
    title: 'West Bengal OASIS Scholarship Portal',
    authority: 'Backward Classes Welfare & Tribal Development, Government of West Bengal',
    jurisdiction: 'West Bengal',
    url: 'https://oasis.gov.in/',
    lastVerifiedDate: '2026-12-30',
    availability: 'available',
    notes:
      'Applies to SC/ST/OBC pre-matric and post-matric scholarships in West Bengal. Other West Bengal schemes use separate official state portals — verify before applying.',
  },
  {
    id: 'src-tg-epass',
    title: 'Telangana ePASS Portal',
    authority: 'Government of Telangana (Centre for Good Governance)',
    jurisdiction: 'Telangana',
    url: 'https://telanganaepass.cgg.gov.in/',
    lastVerifiedDate: null,
    availability: 'unverified',
    notes:
      'Verification date not recorded in this guide yet. Confirm current instructions, deadlines, and contact details directly on the official portal.',
  },
  {
    id: 'src-live-status-feed',
    title: 'Live Application Status Lookup Feed (Not Available)',
    authority: 'External Scholarship & Treasury Portals',
    jurisdiction: 'Central & States/UTs',
    url: '',
    lastVerifiedDate: '2026-12-30',
    availability: 'unavailable',
    notes:
      'No public unauthenticated API exists for third-party tools to read live student application status. Always check status directly by signing into your official portal.',
  },
]);

export const STATE_CONFIGS = Object.freeze([
  {
    code: 'CENTRAL',
    name: 'Central / All India (NSP)',
    jurisdictionLabel: 'Central / All India',
    portalName: 'National Scholarship Portal (NSP)',
    portalUrl: 'https://scholarships.gov.in/',
    sourceIds: ['src-nsp', 'src-pfms', 'src-dbt-bharat', 'src-uidai-seeding', 'src-cpgrams', 'src-rbi-cms'],
    primarySourceId: 'src-nsp',
    deadlineNotice: {
      status: 'verify_live',
      summary:
        'Current academic-year opening, closing, institute verification, and defect-resolution dates vary by ministry/scheme and are not hardcoded here.',
      action:
        'Check the Scheme Guidelines & Notice Board on scholarships.gov.in before assuming any deadline or extension.',
      sourceId: 'src-nsp',
    },
    verificationPath: [
      'One Time Registration (OTR) & application submission',
      'Institute Nodal Officer (INO) verification',
      'District / State Nodal Officer (DNO / SNO) verification',
      'Merit list / sanction generation (if selected)',
      'PFMS validation & DBT credit to Aadhaar-seeded bank account',
    ],
    jurisdictionNote:
      'Many Central, UGC, AICTE, and participating state schemes use NSP. Confirm on the scheme notice whether your state uses NSP or a separate state portal.',
    correctionRule:
      'Defective applications may be returned for applicant edit within the notified portal window; rejected applications generally require official review or grievance follow-up.',
    grievanceChannel: 'NSP Public Grievance Registration → Scheme Ministry Helpdesk → CPGRAMS (pgportal.gov.in)',
    grievanceSourceId: 'src-cpgrams',
    stateSpecificNotes: [
      'Save the official acknowledgement number securely offline instead of typing full identifiers here.',
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra (MahaDBT)',
    jurisdictionLabel: 'State of Maharashtra',
    portalName: 'MahaDBT (Aaple Sarkar DBT)',
    portalUrl: 'https://mahadbt.maharashtra.gov.in/',
    sourceIds: ['src-mahadbt', 'src-dbt-bharat', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-mahadbt',
    deadlineNotice: {
      status: 'verify_live',
      summary:
        'Department-wise academic-year application and resubmission windows are not hardcoded because MahaDBT updates schedules by circular.',
      action: 'Confirm the active schedule and any official portal transition notice on mahadbt.maharashtra.gov.in.',
      sourceId: 'src-mahadbt',
    },
    verificationPath: [
      'Applicant profile & Aadhaar-seeded bank account setup',
      'Institute / College Principal & clerk scrutiny',
      'District / Department desk verification',
      'Installment sanction & student redeem action (where required)',
      'Treasury / DBT credit to seeded bank account',
    ],
    jurisdictionNote:
      'Some MahaDBT schemes require students to actively "redeem" approved installments from their portal dashboard before funds are credited. Confirm on the official notice whether your scheme requires this step.',
    correctionRule:
      'Returned ("Sent Back") applications reopen for correction in the student dashboard; respond within the stated department deadline.',
    grievanceChannel: 'Concerned Department Helpdesk / MahaDBT Grievance option on mahadbt.maharashtra.gov.in',
    grievanceSourceId: 'src-mahadbt',
    stateSpecificNotes: [
      'Check if a scheme requires separate hostel or attendance declarations for the academic year.',
    ],
  },
  {
    code: 'KA',
    name: 'Karnataka (SSP)',
    jurisdictionLabel: 'State of Karnataka',
    portalName: 'Karnataka State Scholarship Portal (SSP)',
    portalUrl: 'https://ssp.postmatric.karnataka.gov.in/',
    sourceIds: ['src-ka-ssp', 'src-dbt-bharat', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-ka-ssp',
    deadlineNotice: {
      status: 'verify_live',
      summary:
        'Department-wise cutoffs (Social Welfare, Backward Classes, Minorities, Tribal Welfare) differ and are not hardcoded here.',
      action: 'Verify the latest department cutoff notice directly on ssp.postmatric.karnataka.gov.in.',
      sourceId: 'src-ka-ssp',
    },
    verificationPath: [
      'SSP account & academic record linkage (e.g., SATS / UUCMS / college reg.)',
      'e-Attestation for applicable documents',
      'Institute Nodal Officer verification',
      'Taluk / District / Department officer scrutiny',
      'Sanction & DBT push to Aadhaar-seeded bank account',
    ],
    jurisdictionNote:
      'SSP may link academic details automatically via state registries (such as SATS/UUCMS) and require e-Attestation for certain uploaded records depending on the department.',
    correctionRule:
      'Confirm mismatch or missing e-Attestation notices inside your SSP status page and follow the taluk/district officer instructions.',
    grievanceChannel: 'Taluk / District Officer of the concerned welfare department listed on ssp.postmatric.karnataka.gov.in',
    grievanceSourceId: 'src-ka-ssp',
    stateSpecificNotes: [
      'Verify name and category consistency across Aadhaar, academic portal records, and certificates.',
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh (UP Scholarship)',
    jurisdictionLabel: 'State of Uttar Pradesh',
    portalName: 'UP Scholarship & Fee Reimbursement Portal',
    portalUrl: 'https://scholarship.up.gov.in/',
    sourceIds: ['src-up-sch', 'src-pfms', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-up-sch',
    deadlineNotice: {
      status: 'stale',
      summary:
        'This state source record has not been re-verified within 180 days. Academic-year registration, hard-copy submission, and suspect-data correction dates MUST be verified live.',
      action: 'Open scholarship.up.gov.in directly and check the latest official timetable PDF.',
      sourceId: 'src-up-sch',
    },
    verificationPath: [
      'Registration & online form completion',
      'Hard-copy submission to institute (check current-year rule)',
      'Institute verification & forwarding',
      'PFMS / bank check & District Welfare Committee scrutiny',
      'Suspect-data correction window (if flagged)',
      'Sanction & DBT transfer',
    ],
    jurisdictionNote:
      'UP Scholarship frequently publishes a dedicated "Suspect Data" correction window. Missing that window can halt verification — confirm exact dates on the live portal.',
    correctionRule:
      'If status shows "Suspect Data" or mismatch, correct the entry within the notified window and submit the updated acknowledgement printout to your institute if required.',
    grievanceChannel: 'District Social Welfare / Backward Class / Minority Welfare Officer & portal contact details on scholarship.up.gov.in',
    grievanceSourceId: 'src-up-sch',
    stateSpecificNotes: [
      'Source record is stale (>180 days) — treat every procedural detail as needing live portal confirmation.',
    ],
  },
  {
    code: 'BR',
    name: 'Bihar (PMS)',
    jurisdictionLabel: 'State of Bihar',
    portalName: 'Bihar Post Matric Scholarship (PMS) Portal',
    portalUrl: 'https://pmsonline.bihar.gov.in/',
    sourceIds: ['src-bihar-pms', 'src-dbt-bharat', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-bihar-pms',
    deadlineNotice: {
      status: 'unavailable',
      summary:
        'No current academic-year closing or correction deadline is stored in this static guide because Bihar announces scheme-wise windows separately.',
      action: 'Check the active category notice (BC/EBC or SC/ST) directly on pmsonline.bihar.gov.in.',
      sourceId: 'src-bihar-pms',
    },
    verificationPath: [
      'Student registration & final submission',
      'Institute physical/online verification',
      'District maker / checker / officer verification',
      'Home-district committee approval (as notified)',
      'DBT credit confirmation',
    ],
    jurisdictionNote:
      'Confirm the correct academic-year and category-specific link on pmsonline.bihar.gov.in before uploading or re-submitting documents.',
    correctionRule:
      'Check rejection or pending remarks in your portal account and contact your institute nodal officer or district verification committee.',
    grievanceChannel: 'Published helpline / grievance section on pmsonline.bihar.gov.in',
    grievanceSourceId: 'src-bihar-pms',
    stateSpecificNotes: [
      'Deadline schedule is unavailable offline — do not rely on third-party countdown sites or social media posts.',
    ],
  },
  {
    code: 'OD',
    name: 'Odisha (State Scholarship Portal)',
    jurisdictionLabel: 'State of Odisha',
    portalName: 'Odisha State Scholarship Portal',
    portalUrl: 'https://scholarship.odisha.gov.in/',
    sourceIds: ['src-odisha-sch', 'src-dbt-bharat', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-odisha-sch',
    deadlineNotice: {
      status: 'verify_live',
      summary:
        'Odisha runs multiple department schemes with distinct closing and institute-validation dates; no fixed cutoff is assumed here.',
      action: 'Verify your specific department scheme timeline on scholarship.odisha.gov.in.',
      sourceId: 'src-odisha-sch',
    },
    verificationPath: [
      'Student registration & scheme application',
      'Institute validation / forwarding',
      'District / Department nodal officer approval',
      'Sanction & DBT bank credit',
    ],
    jurisdictionNote:
      'Check which Odisha department administers your scheme (e.g., ST & SC Development, Higher Education, Skill Development) because correction rules can differ.',
    correctionRule:
      'Review application remarks on the portal and ask the institute nodal officer to unlock or clarify defective fields within the published timeline.',
    grievanceChannel: 'Concerned department nodal desk / grievance info listed on scholarship.odisha.gov.in',
    grievanceSourceId: 'src-odisha-sch',
    stateSpecificNotes: [
      'Check whether renewal requires previous-year promotion/attendance certification from the institute.',
    ],
  },
  {
    code: 'WB',
    name: 'West Bengal (OASIS — SC/ST/OBC)',
    jurisdictionLabel: 'State of West Bengal (SC/ST/OBC OASIS)',
    portalName: 'OASIS Scholarship Portal',
    portalUrl: 'https://oasis.gov.in/',
    sourceIds: ['src-wb-oasis', 'src-myscheme', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-wb-oasis',
    deadlineNotice: {
      status: 'verify_live',
      summary:
        'OASIS application and block/district verification schedules are issued per academic session and are not hardcoded here.',
      action: 'Check the latest notification on oasis.gov.in. If applying to another WB scheme, verify its separate official portal.',
      sourceId: 'src-wb-oasis',
    },
    verificationPath: [
      'Online registration & caste certificate verification',
      'Institute verification & forwarding',
      'BDO (rural) / SDO (urban) / PO-cum-DWO verification',
      'District Welfare Officer (DWO) sanction',
      'Treasury / DBT credit',
    ],
    jurisdictionNote:
      'OASIS covers SC/ST/OBC pre-matric and post-matric scholarships. Other West Bengal scholarship schemes use separate state portals — confirm the right portal before filing.',
    correctionRule:
      'Coordinate with your institute and the BDO/SDO/DWO office if your application is unlocked or flagged for mismatch correction.',
    grievanceChannel: 'BDO / SDO office or District Welfare Officer (Backward Classes Welfare / Tribal Development) via oasis.gov.in',
    grievanceSourceId: 'src-wb-oasis',
    stateSpecificNotes: [
      'Rural and urban verification offices differ (BDO vs SDO).',
    ],
  },
  {
    code: 'TG',
    name: 'Telangana (ePASS — Unverified record)',
    jurisdictionLabel: 'State of Telangana (Unverified)',
    portalName: 'Telangana ePASS Portal',
    portalUrl: 'https://telanganaepass.cgg.gov.in/',
    sourceIds: ['src-tg-epass', 'src-myscheme', 'src-uidai-seeding', 'src-rbi-cms'],
    primarySourceId: 'src-tg-epass',
    deadlineNotice: {
      status: 'unverified',
      summary:
        'This guide does not yet have a verified review date for Telangana ePASS rules or deadlines. Do not rely on assumed steps.',
      action: 'Confirm eligibility, deadlines, and document lists directly on telanganaepass.cgg.gov.in.',
      sourceId: 'src-tg-epass',
    },
    verificationPath: [
      'Verify current application stages directly on telanganaepass.cgg.gov.in',
      'Confirm institute verification and district scrutiny rules in the current official notice',
    ],
    jurisdictionNote:
      'Record status is unverified. Check the official ePASS portal or your college scholarship clerk for current-cycle instructions.',
    correctionRule:
      'Confirm defect-correction steps and deadlines directly with your college nodal officer and the official ePASS notice.',
    grievanceChannel: 'Official ePASS portal helpdesk / concerned Telangana welfare department office',
    grievanceSourceId: 'src-tg-epass',
    stateSpecificNotes: [
      'No last-verified date is recorded yet — treat all local workflow notes as needing direct confirmation.',
    ],
  },
  {
    code: 'OTHER',
    name: 'Other State / Union Territory',
    jurisdictionLabel: 'Other State / UT (General fallback)',
    portalName: 'NSP & myScheme Official Directory',
    portalUrl: 'https://www.myscheme.gov.in/',
    sourceIds: ['src-nsp', 'src-myscheme', 'src-pfms', 'src-cpgrams', 'src-rbi-cms'],
    primarySourceId: 'src-myscheme',
    deadlineNotice: {
      status: 'unavailable',
      summary:
        'No state-specific source configuration is bundled for this jurisdiction yet. Deadlines and portal rules cannot be shown safely.',
      action:
        'Use myScheme (myscheme.gov.in) and NSP (scholarships.gov.in) to find your State/UT’s official scholarship portal and live notice.',
      sourceId: 'src-myscheme',
    },
    verificationPath: [
      'Confirm whether your scheme is hosted on NSP or a State/UT-specific portal',
      'Complete registration and submit within the official academic-year window',
      'Follow institute verification and district/state scrutiny instructions',
      'Track sanction and DBT payment directly on the official portal / PFMS',
    ],
    jurisdictionNote:
      'This is a general fallback. Never assume another state’s deadline, offline submission rule, or document validity period applies to your jurisdiction.',
    correctionRule:
      'Follow the official defect/correction instructions shown inside your State/UT portal or NSP notice.',
    grievanceChannel: 'Official State/UT Welfare Department Grievance Portal or CPGRAMS (for Central schemes)',
    grievanceSourceId: 'src-cpgrams',
    stateSpecificNotes: [
      'Add a verified HTTPS link from your State/UT notice in the Official Source Register to track it locally for this session.',
    ],
  },
]);

export const APPLICATION_STAGES = Object.freeze([
  {
    id: 'draft_registration',
    order: 1,
    label: 'Registration / Draft (Not Submitted)',
    plainMeaning:
      'You created a portal profile or One Time Registration (OTR), or started a draft form, but the application has not been finally submitted yet.',
    waitingOn: 'Student',
    nextActions: [
      'Verify the exact scheme, academic year, and whether the application is Fresh or Renewal.',
      'Check name, date of birth, category, and course spelling across records before final submission.',
      'Confirm every mandatory document on the current scheme notice before uploading.',
    ],
    redFlags: [
      'Draft status left unsubmitted past the closing date is usually not processed.',
      'Do not share login passwords or OTPs with agents or cyber-cafes.',
    ],
  },
  {
    id: 'submitted_pending_institute',
    order: 2,
    label: 'Submitted — Pending Institute Verification',
    plainMeaning:
      'Your form is submitted and is waiting for your school or college Nodal Officer (INO) to confirm your enrollment, course, fee receipt, and uploaded records.',
    waitingOn: 'School / College Nodal Officer',
    nextActions: [
      'Save your official acknowledgement reference securely offline.',
      'Confirm with your institute office whether a signed printout or supporting packet must be shown in person.',
      'Watch the portal notice for the institute verification deadline — do not wait until the final day.',
    ],
    redFlags: [
      'Pending too close to the institute cutoff can leave an application unverified.',
      'Verify your institute’s registration/mapping is active on the official portal if they cannot locate your application.',
    ],
  },
  {
    id: 'defective_or_suspect',
    order: 3,
    label: 'Defective / Sent Back / Suspect Data',
    plainMeaning:
      'A verifier spotted a missing, unreadable, expired, or mismatched detail and returned or flagged the application for correction.',
    waitingOn: 'Student (and sometimes Institute unlock/re-verification)',
    nextActions: [
      'Read the exact remark shown inside the official portal account before editing anything.',
      'Check which document or field triggered the remark (for example, expired income certificate, blurry scan, or name mismatch).',
      'Re-upload or fix ONLY through the official portal within the notified correction window, and save the updated acknowledgement.',
    ],
    redFlags: [
      'Unresolved defective or suspect-data entries can be auto-rejected once the correction window closes.',
      'Do not submit a duplicate fresh application unless the official portal notice explicitly instructs you to.',
    ],
  },
  {
    id: 'pending_district_state',
    order: 4,
    label: 'Pending District / State / Department Scrutiny',
    plainMeaning:
      'Your institute forwarded the application. It is now being checked by district, block/sub-divisional, or state department officers.',
    waitingOn: 'District / State / Ministry Authority',
    nextActions: [
      'Check your official portal periodically for unlocked correction notices or query remarks.',
      'Keep your supporting document copies ready in case physical or online verification is requested.',
      'Wait for the published review cycle; escalate only through official channels if the published timeline has clearly passed.',
    ],
    redFlags: [
      'Rules differ by state — some portals pause scrutiny if an institute batch or treasury allocation is pending.',
    ],
  },
  {
    id: 'sanctioned_pending_payment',
    order: 5,
    label: 'Selected / Sanctioned — Payment Pending',
    plainMeaning:
      'Your application passed verification (or merit selection, where applicable), and payment is awaiting treasury processing, PFMS validation, or bank DBT credit.',
    waitingOn: 'Treasury / PFMS / Bank (or student redeem step in some states)',
    nextActions: [
      'Check directly on PFMS (pfms.nic.in) or your state portal whether payment is under validation or failed.',
      'Check bank Aadhaar-DBT seeding directly on UIDAI (myaadhaar.uidai.gov.in/bank-seeding-status) — ordinary KYC linking is different from DBT seeding.',
      'If your state portal requires an installment "redeem" or acceptance action, verify that step on the official portal.',
    ],
    redFlags: [
      'Sanction does not guarantee an exact credit date; never rely on unofficial payment-date rumors.',
    ],
  },
  {
    id: 'rejected',
    order: 6,
    label: 'Rejected / Permanently Closed',
    plainMeaning:
      'The verifier or authority rejected the application. Depending on the official remark and scheme rules, it may be final for this cycle or open to a grievance review.',
    waitingOn: 'Student review / Official Grievance Authority',
    nextActions: [
      'Save the exact rejection remark and date from your official portal (do not post personal identifiers publicly).',
      'Ask your institute nodal officer or concerned department helpdesk whether a review, appeal, or correction window exists for that reason.',
      'Use only official escalation channels (department grievance portal or CPGRAMS for Central schemes) with factual records.',
    ],
    redFlags: [
      'Avoid paid intermediaries promising to "reverse" rejections or guarantee approval.',
    ],
  },
  {
    id: 'unknown_incomplete',
    order: 7,
    label: 'Unknown / Incomplete / Unavailable Status',
    plainMeaning:
      'You cannot see the status clearly, the portal is down, or your status record is incomplete. Avoid guessing your stage from messages or rumours.',
    waitingOn: 'Official portal check / Helpdesk confirmation',
    nextActions: [
      'Verify directly inside the official portal URL (check the HTTPS .gov.in / .nic.in domain carefully).',
      'Record any exact status wording and the date checked — without saving passwords or OTPs.',
      'Contact the institute nodal officer or official scheme helpdesk if the portal displays a blank or contradictory status.',
    ],
    redFlags: [
      'Never click shortened links in SMS or WhatsApp claiming "scholarship approved" or asking for OTPs/fees.',
    ],
  },
]);

export const DOCUMENT_CATALOG = Object.freeze([
  {
    id: 'doc-bonafide',
    group: 'Institution & Enrollment',
    label: 'Bonafide / Enrollment Certificate from current school or college',
    requirementType: 'commonly_requested',
    appliesTo: 'Fresh and many renewal applications — confirm exact format on current scheme notice.',
    tip: 'Check that institution name, course, academic year, and student name match your application details.',
    commonIssue: 'Missing signature/stamp, outdated academic year, or wrong course name.',
  },
  {
    id: 'doc-fee-receipt',
    group: 'Institution & Enrollment',
    label: 'Current Academic Year Fee Receipt / Admission Proof',
    requirementType: 'commonly_requested',
    appliesTo: 'Especially fee-reimbursement and post-matric schemes.',
    tip: 'Confirm whether the portal asks for compulsory non-refundable fees separately from hostel/optional charges.',
    commonIssue: 'Blurry scan, missing receipt number/date, or uploading a prior-year receipt.',
  },
  {
    id: 'doc-previous-marksheet',
    group: 'Academic Records',
    label: 'Previous Qualifying Exam Marksheet / Promotion Proof',
    requirementType: 'commonly_requested',
    appliesTo: 'Fresh applications (qualifying board/exam) and renewals (previous semester/year pass or promotion).',
    tip: 'Ensure all pages/sides requested by the notice are readable and match declared marks/percentage.',
    commonIssue: 'Provisional screenshot without authority verification, or declared percentage mismatch.',
  },
  {
    id: 'doc-attendance-hostel',
    group: 'Academic Records',
    label: 'Attendance or Hostel Residency Certificate (if applicable)',
    requirementType: 'conditional',
    appliesTo: 'Only when the scheme notice specifies minimum attendance or hosteller allowance.',
    tip: 'Confirm whether your scheme treats you as day scholar or hosteller and what proof is accepted.',
    commonIssue: 'Claiming hosteller allowance without a hostel warden/institution certificate.',
  },
  {
    id: 'doc-income',
    group: 'Income, Category & Domicile',
    label: 'Valid Family Income Certificate (or self-declaration where accepted)',
    requirementType: 'conditional',
    appliesTo: 'Income-based schemes; merit-only schemes may not require it. Verify the income ceiling on the official notice.',
    tip: 'Check the issuing authority (e.g., Tehsildar/Revenue Office) and validity window for the current financial year.',
    commonIssue: 'Expired certificate, issued by an unaccepted authority, or annual vs monthly mismatch.',
  },
  {
    id: 'doc-category',
    group: 'Income, Category & Domicile',
    label: 'Caste / Community / EWS Certificate (if applying under reserved category)',
    requirementType: 'conditional',
    appliesTo: 'Category-specific schemes (SC/ST/OBC/EWS/Minority as defined by the scheme).',
    tip: 'Verify whether a Central-format or State-format certificate and current validity date are required.',
    commonIssue: 'Uploading a state certificate for a Central requirement, or missing renewal/non-creamy-layer date where applicable.',
  },
  {
    id: 'doc-domicile',
    group: 'Income, Category & Domicile',
    label: 'Domicile / Residence Certificate',
    requirementType: 'conditional',
    appliesTo: 'State-specific schemes and schemes requiring proof of residence in a State/UT.',
    tip: 'Confirm accepted proof (domicile certificate vs school study certificate) on your state portal.',
    commonIssue: 'Using an address proof that the state scheme does not accept as domicile proof.',
  },
  {
    id: 'doc-disability',
    group: 'Special Eligibility (Only If Applicable)',
    label: 'Disability Certificate / UDID Card (if applying under PwD category)',
    requirementType: 'conditional',
    appliesTo: 'Disability scholarships or reserved-category relaxations only.',
    tip: 'Confirm the minimum disability percentage and validity requirements in the official scheme circular.',
    commonIssue: 'Expired temporary certificate or unreadable percentage/category fields.',
  },
  {
    id: 'doc-gap-affidavit',
    group: 'Special Eligibility (Only If Applicable)',
    label: 'Academic Gap Explanation / Affidavit (only if there was a break in study)',
    requirementType: 'conditional',
    appliesTo: 'Only when the scheme notice asks for gap justification.',
    tip: 'Ask the institute nodal officer whether a gap breaks eligibility before spending money on affidavits.',
    commonIssue: 'Submitting an unrequested affidavit when the scheme rule does not allow a gap.',
  },
  {
    id: 'doc-dbt-bank',
    group: 'Identity & DBT Readiness',
    label: 'Bank Account DBT / Aadhaar-Seeding Confirmation (check directly on UIDAI / bank)',
    requirementType: 'commonly_requested',
    appliesTo: 'Direct Benefit Transfer (DBT) scholarship payments.',
    tip: 'Do NOT upload bank passbooks or Aadhaar numbers here. On the official portal, verify active NPCI/Aadhaar DBT seeding (separate from regular KYC linking).',
    commonIssue: 'Inactive account, unseeded bank account, or name mismatch between bank and scholarship record.',
  },
  {
    id: 'doc-consistency',
    group: 'Identity & DBT Readiness',
    label: 'Name, Date of Birth & Certificate Consistency Check',
    requirementType: 'commonly_requested',
    appliesTo: 'All applications — mismatches are a frequent cause of verification delays.',
    tip: 'Compare spelling across portal profile, marksheet, certificates, and bank record. Fix errors only via the issuing authority.',
    commonIssue: 'Initials expanded differently, swapped surname order, or inconsistent date of birth.',
  },
  {
    id: 'doc-upload-specs',
    group: 'Submission Hygiene',
    label: 'Readable PDF/Image Within Official File-Size & Format Limits',
    requirementType: 'commonly_requested',
    appliesTo: 'All online document uploads.',
    tip: 'Check exact KB/MB and PDF/JPG rules on your official portal before scanning. Keep clean legible copies offline.',
    commonIssue: 'Cropped edges, password-protected PDFs, shadowed photos, or oversized files rejected by portal.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    level: 'Institution Level',
    authority: 'School / College Nodal Officer (INO) or Scholarship Clerk',
    whenToUse:
      'Form stuck at Institute Verification, institute mapping missing, bonafide/fee clarification, or printout confirmation.',
    whatToBring:
      'Acknowledgement reference (kept offline), copy of the exact portal status remark, and only the requested supporting document.',
    sourceId: 'src-nsp',
  },
  {
    step: 2,
    level: 'Portal Defect / Correction Window',
    authority: 'Official Scholarship Portal Dashboard',
    whenToUse:
      'Status explicitly says Defective, Sent Back, Returned, or Suspect Data and the portal allows correction/resubmission.',
    whatToBring:
      'Exact defect remark, corrected/readable document meeting portal file-size limits, and deadline screenshot saved privately.',
    sourceId: 'src-nsp',
  },
  {
    step: 3,
    level: 'District / State Welfare Office & Scheme Helpdesk',
    authority: 'District / Block / State Nodal Officer (DNO / BDO / SDO / DWO) & Official Helpdesk',
    whenToUse:
      'No response after contacting the institute, application pending past the notified review window, or unclear rejection remark.',
    whatToBring:
      'Timeline of dates submitted and prior follow-up attempts, acknowledgement reference, and any written institute response.',
    sourceId: 'src-myscheme',
  },
  {
    step: 4,
    level: 'Central / State Public Grievance Portal',
    authority: 'CPGRAMS (Central schemes) or Official State Grievance Portal',
    whenToUse:
      'Unresolved grievance after trying the nodal officer and scheme helpdesk channels.',
    whatToBring:
      'Factual summary, prior ticket/helpdesk reference numbers, and exact official portal name and academic year.',
    sourceId: 'src-cpgrams',
  },
  {
    step: 5,
    level: 'Bank / Payment Failure Route (DBT Only)',
    authority: 'Your Bank Branch → RBI Complaint Management System (CMS)',
    whenToUse:
      'ONLY when the scholarship is sanctioned/approved on the portal and PFMS/bank shows Aadhaar seeding failure, inactive account, or failed credit — not for eligibility rejections.',
    whatToBring:
      'Written bank complaint copy, bank acknowledgement date, and DBT/PFMS status wording (never share full bank numbers or OTPs in public tools).',
    sourceId: 'src-rbi-cms',
  },
]);

export const EMPTY_CUSTOM_SOURCE = Object.freeze({
  title: '',
  authority: '',
  jurisdiction: '',
  url: '',
  lastVerifiedDate: '',
  notes: '',
});
