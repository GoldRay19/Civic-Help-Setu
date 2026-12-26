/**
 * @file catalog.js
 * @description Jurisdiction-specific configuration, versioned guidance metadata,
 * verified official portal provenance, workflow stages, responsible authorities,
 * document categories, notice types, correction/escalation channels, and synthetic
 * sample intake records for the District Public Legal Aid Case Intake Readiness
 * and Referral Continuity Workspace (#5449).
 *
 * All URLs below are grounded in official NALSA/SLSA/NIC/Tele-Law sources.
 * State-specific income limits, clinic timings, fees, and internal deadlines that
 * change by notification are intentionally NOT invented here.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-25';
export const STALE_AFTER_DAYS = 90;

export const NON_DETERMINATION_NOTICE =
  'Non-determination notice: This workspace helps residents understand the public legal aid intake process, organize source material, track enquiries, and follow official responses. It does NOT determine legal aid eligibility, case merits, filing deadlines, fees, or administrative outcomes, and it is NOT an official filing portal.';

export const PRIVACY_SAFETY_NOTICE =
  'Privacy & safety reminder: Do NOT enter passwords, OTPs, full Aadhaar/PAN/Voter ID/passport numbers, bank or UPI credentials, or upload sensitive files. Use masked or short local labels only. Avoid stating unproven allegations as confirmed findings.';

export const RECORD_CLASSIFICATIONS = [
  {
    id: 'official',
    label: 'Official Record / Published Source',
    shortLabel: 'Official',
    description:
      'Metadata copied from a published government authority notice, receipt, or official portal. Always verify current status directly with the issuing office.',
  },
  {
    id: 'observation',
    label: 'Resident Observation (Unverified)',
    shortLabel: 'Observation',
    description:
      'Your factual note of what was seen, heard, or received on a date. Observations are not official findings — use neutral wording such as "reported" or "as stated in notice".',
  },
  {
    id: 'private_note',
    label: 'Private Preparation Note (Local Only)',
    shortLabel: 'Private Note',
    description:
      'Personal questions or reminders stored only in this browser session. Excluded from neutral exports by default so you decide what to share.',
  },
];

export const WORKFLOW_STAGES = [
  {
    id: 'initial-enquiry',
    order: 1,
    title: 'Initial Enquiry & Authority Identification',
    authorityTier: 'Front Office / TLSC / NALSA Helpline 15100',
    dependsOn: [],
    summary:
      'Identify whether the matter falls under your District Legal Services Authority (DLSA), Taluk Legal Services Committee (TLSC), State Legal Services Authority (SLSA), or pre-litigation Tele-Law / clinic support.',
    officialActionNote:
      'This platform only maps published options; the authority itself confirms territorial and subject-matter jurisdiction.',
    followUpDependencies: [
      'Confirm the correct district/taluk office before travelling.',
      'Check published clinic hours or helpline callback guidance directly.',
    ],
    noticeTriggers: ['Clinic slip', 'Helpline callback note'],
  },
  {
    id: 'eligibility-doc-check',
    order: 2,
    title: 'Statutory Category & Document Readiness',
    authorityTier: 'DLSA Front Office / Para-Legal Volunteer',
    dependsOn: ['initial-enquiry'],
    summary:
      'Review general statutory categories listed under the Legal Services Authorities Act, 1987 (Section 12) and prepare non-sensitive descriptions of supporting categories requested on the official form.',
    officialActionNote:
      'Income ceilings and documentary requirements differ by state notification and court tier. Verify the latest published notification with the DLSA/SLSA.',
    followUpDependencies: [
      'Do not enter full ID numbers or financial credentials in this workspace.',
      'Prepare original documents only for submission directly to the official authority.',
    ],
    noticeTriggers: ['Document checklist slip', 'Deficiency memo'],
  },
  {
    id: 'application-filing',
    order: 3,
    title: 'Formal Application & Receipt Recording',
    authorityTier: 'DLSA / SLSA / NALSA LSMS Portal',
    dependsOn: ['eligibility-doc-check'],
    summary:
      'Submit the application through the official offline front office or verified portal (LSMS) and keep a masked reference label, submission date, and receipt status.',
    officialActionNote:
      'No application is transmitted by this workspace. Record only non-sensitive acknowledgement metadata.',
    followUpDependencies: [
      'Retain the official acknowledgement number securely offline.',
      'Check whether any annexures were marked missing at receipt.',
    ],
    noticeTriggers: ['Application acknowledgement receipt', 'Missing-page notice'],
  },
  {
    id: 'scrutiny-assessment',
    order: 4,
    title: 'Authority Scrutiny & Assessment (External Step)',
    authorityTier: 'DLSA Secretary / Assessment Authority',
    dependsOn: ['application-filing'],
    summary:
      'The competent Legal Services Authority reviews the application under statutory criteria (including Section 13 assessment) and decides whether to assign counsel, request clarification, or issue a written refusal.',
    officialActionNote:
      'Assessment timelines and outcomes are NOT estimated here. Check application status directly via the official portal or issuing office.',
    followUpDependencies: [
      'Monitor for official clarification or deficiency notices.',
      'Record the date and exact neutral wording of any official communication.',
    ],
    noticeTriggers: ['Deficiency / clarification memo', 'Panel advocate assignment letter', 'Written refusal notice'],
  },
  {
    id: 'referral-continuity',
    order: 5,
    title: 'Referral Continuity & Response Tracking',
    authorityTier: 'Assigned Panel Advocate / ADR / Mediation / Tele-Law',
    dependsOn: ['scrutiny-assessment'],
    summary:
      'Keep track of referrals between the DLSA front office, panel advocate, mediation/ADR centre, or court clinic so context is not lost across visits.',
    officialActionNote:
      'Always verify hearing dates, venue changes, and consultation appointments directly with the assigned office or official court record.',
    followUpDependencies: [
      'Log each official hand-off with date, receiving role (not personal PII), and next confirmed action.',
      'Flag any conflicting notice dates or unconfirmed appointments.',
    ],
    noticeTriggers: ['Referral transfer note', 'Hearing / mediation reschedule notice'],
  },
  {
    id: 'closure-escalation',
    order: 6,
    title: 'Written Response Review & Published Escalation',
    authorityTier: 'DLSA / SLSA / NALSA Grievance Channel',
    dependsOn: ['referral-continuity'],
    summary:
      'Review any written closure, transfer, or refusal communication and identify published correction, clarification, or grievance channels if an administrative issue remains unresolved.',
    officialActionNote:
      'Whether a review, fresh application, or grievance route applies depends on the written order and published authority rules.',
    followUpDependencies: [
      'Keep the written response and prior acknowledgement together before raising a grievance.',
      'Use official published grievance or SLSA contact channels only.',
    ],
    noticeTriggers: ['Written closure / outcome order', 'Grievance acknowledgement'],
  },
];

export const RESPONSIBLE_AUTHORITIES = [
  {
    id: 'nalsa',
    tier: 'National',
    name: 'National Legal Services Authority (NALSA)',
    role: 'Apex policy body, national helpline (15100), LSMS application/grievance portal, and state directory.',
    verifyNote: 'Check nalsa.gov.in for current schemes, eligibility rules, and Supreme Court thresholds.',
    url: 'https://nalsa.gov.in/legal-aid/',
  },
  {
    id: 'slsa',
    tier: 'State / UT',
    name: 'State Legal Services Authority (SLSA)',
    role: 'Implements state-level notifications, income ceiling orders, High Court legal services, and district oversight.',
    verifyNote: 'Verify current state notifications and contact directories on the respective SLSA portal.',
    url: 'https://nalsa.gov.in/',
  },
  {
    id: 'dlsa',
    tier: 'District',
    name: 'District Legal Services Authority (DLSA)',
    role: 'Primary district intake point located at district court complexes; front office, application scrutiny, and panel advocate assignment.',
    verifyNote: 'Confirm your exact district office address, hours, and front-office contact via your SLSA directory.',
    url: 'https://scourtapp.nic.in/lsams/',
  },
  {
    id: 'tlsc',
    tier: 'Taluk / Sub-Division',
    name: 'Taluk Legal Services Committee (TLSC)',
    role: 'Local taluk/sub-division legal services intake, clinics, and referrals upward to DLSA.',
    verifyNote: 'Clinic schedules vary by location; confirm directly with the DLSA/TLSC office.',
    url: 'https://nalsa.gov.in/faqs/',
  },
  {
    id: 'tele-law',
    tier: 'Pre-Litigation Digital',
    name: 'Tele-Law Pre-Litigation Platform',
    role: 'Connects residents with panel lawyers for pre-litigation legal advice (commonly through CSCs or official digital channels).',
    verifyNote: 'Confirm service availability and current enrolment instructions on the official Tele-Law portal.',
    url: 'https://www.tele-law.in/',
  },
];

export const DOCUMENT_CATEGORIES = [
  {
    id: 'matter-notice',
    title: 'Matter Notice / Official Communication',
    stageId: 'initial-enquiry',
    requiredStatus: 'Recommended to verify directly',
    purpose: 'Helps the front office understand which court, authority, or dispute is involved.',
    examples: 'Summons summary, municipal/department notice date, written refusal copy (held offline).',
    doNotEnter: 'Do not paste full notice PDFs containing Aadhaar, home address, or third-party phone numbers.',
  },
  {
    id: 'eligibility-category',
    title: 'Statutory Category Supporting Record',
    stageId: 'eligibility-doc-check',
    requiredStatus: 'Depends on claimed Section 12 category',
    purpose: 'Supports verification of eligibility category under published central or state rules.',
    examples: 'Category certificate type, disability certificate type, custody memo reference, or income certificate status (kept offline).',
    doNotEnter: 'Do not enter full certificate serials, Aadhaar, PAN, bank statements, or salary slips here.',
  },
  {
    id: 'existing-orders',
    title: 'Prior Court or Authority Orders',
    stageId: 'eligibility-doc-check',
    requiredStatus: 'If applicable',
    purpose: 'Establishes procedural history and whether another legal aid counsel was already assigned.',
    examples: 'Order date, next listed date noted on official copy, masked case type label.',
    doNotEnter: 'Do not enter sealed or protected party identities (e.g., minors or survivor names).',
  },
  {
    id: 'application-receipt',
    title: 'Application Acknowledgement & Deficiency Memo',
    stageId: 'application-filing',
    requiredStatus: 'Keep offline & masked here',
    purpose: 'Proves submission date and tracks whether the authority asked for missing items.',
    examples: 'Masked intake code (e.g., DLSA-***42), submission date, receipt channel (front office / LSMS).',
    doNotEnter: 'Do not store portal passwords, login OTPs, or full unmasked reference numbers if sensitive.',
  },
  {
    id: 'referral-correspondence',
    title: 'Referral Transfer & Response Records',
    stageId: 'referral-continuity',
    requiredStatus: 'Ongoing continuity',
    purpose: 'Prevents loss of context when a case moves between front office, panel advocate, or mediation/ADR.',
    examples: 'Date of referral, receiving unit label, neutral summary of written response, next check date.',
    doNotEnter: 'Do not store private accusations or privileged strategy details in shared exports.',
  },
  {
    id: 'escalation-pack',
    title: 'Clarification or Grievance Reference Pack',
    stageId: 'closure-escalation',
    requiredStatus: 'Only if escalating',
    purpose: 'Summarizes prior enquiry dates and published channel used when seeking written clarification.',
    examples: 'Masked prior receipt, published grievance reference date, factual unanswered question.',
    doNotEnter: 'Do not allege misconduct as fact; keep wording neutral and stick to verifiable dates.',
  },
];

export const NOTICE_TYPES = [
  { id: 'clinic-slip', label: 'Front Office / Clinic Referral Slip' },
  { id: 'acknowledgement', label: 'Application Acknowledgement Receipt' },
  { id: 'deficiency-memo', label: 'Document Deficiency / Clarification Memo' },
  { id: 'panel-assignment', label: 'Panel Advocate Assignment Communication' },
  { id: 'hearing-reschedule', label: 'Hearing / Mediation Date or Reschedule Notice' },
  { id: 'referral-transfer', label: 'Inter-Office / ADR Transfer Note' },
  { id: 'written-outcome', label: 'Written Outcome / Refusal Communication' },
];

export const CORRECTION_ESCALATION_PATHS = [
  {
    id: 'clarify-dlsa',
    step: 1,
    title: 'Request Written Clarification at Issuing DLSA / TLSC',
    whenToUse: 'Notice wording is unclear, pages are missing, or a referral contact has not responded.',
    channelLabel: 'Issuing DLSA / TLSC Front Office',
    url: 'https://nalsa.gov.in/faqs/',
    note: 'Ask for written status or exact missing-document list. Response timelines vary and are not guaranteed here.',
  },
  {
    id: 'lsms-status-grievance',
    step: 2,
    title: 'Track Status or Submit Official LSMS Grievance',
    whenToUse: 'Online application status is outdated, stalled, or shows an error on your acknowledgement.',
    channelLabel: 'NALSA LSMS Grievance Portal',
    url: 'https://scourtapp.nic.in/lsams/grievance',
    note: 'Use only the official portal with your own device. Never share OTPs or passwords with third parties.',
  },
  {
    id: 'helpline-15100',
    step: 3,
    title: 'Contact NALSA National Helpline (15100)',
    whenToUse: 'Unable to locate the correct district office, need language help, or urgent intake guidance.',
    channelLabel: 'NALSA Helpline 15100 Information',
    url: 'https://nalsa.gov.in/faqs/',
    note: 'Published toll-free number: 15100 (availability/callback timing should be confirmed when calling).',
  },
  {
    id: 'slsa-escalation',
    step: 4,
    title: 'Escalate to the State Legal Services Authority (SLSA)',
    whenToUse: 'District-level clarification remains unresolved after using the front office and official grievance channel.',
    channelLabel: 'NALSA Directory of State Authorities',
    url: 'https://nalsa.gov.in/',
    note: 'Attach only factual, dated copies of prior acknowledgements. Do not include unnecessary sensitive files.',
  },
];

export const JURISDICTIONS = {
  national: {
    id: 'national',
    name: 'All-India Baseline (NALSA)',
    authorityName: 'National Legal Services Authority (NALSA)',
    guidanceVersion: '2026.2',
    effectiveDate: '2026-04-01',
    lastVerifiedDate: '2026-12-24',
    helplineLabel: '15100 (published national toll-free helpline — verify current hours when calling)',
    incomeLimitNote:
      'Varies by state/UT government notification (Supreme Court tier differs from state/district tiers). Verify the active notification directly with NALSA/SLSA.',
    feeAndDeadlineNote:
      'No fees or statutory processing deadlines are hardcoded here. Check the official Legal Services Authorities Act text and active authority notifications.',
    changeLog: [
      {
        version: '2026.2',
        date: '2026-12-24',
        summary: 'Consolidated LSMS application tracking, grievance URL, and Tele-Law pre-litigation reference.',
      },
      {
        version: '2026.1',
        date: '2026-04-01',
        summary: 'Initial baseline mapping of Section 12/13 workflow stages and 15100 helpline reference.',
      },
    ],
    sources: [
      {
        id: 'src-nalsa-legal-aid',
        slot: 'eligibility_portal',
        title: 'NALSA · Free Legal Aid Overview',
        url: 'https://nalsa.gov.in/legal-aid/',
        jurisdiction: 'national',
        version: '2026.2',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Published overview of eligibility categories and scope of legal services.',
      },
      {
        id: 'src-nalsa-faqs',
        slot: 'faq_helpline',
        title: 'NALSA · Frequently Asked Questions & Helpline 15100',
        url: 'https://nalsa.gov.in/faqs/',
        jurisdiction: 'national',
        version: '2026.2',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'General guidance on applying and contacting legal services authorities.',
      },
      {
        id: 'src-lsms-apply',
        slot: 'application_portal',
        title: 'NALSA LSMS · Legal Services Management System Portal',
        url: 'https://scourtapp.nic.in/lsams/',
        jurisdiction: 'national',
        version: '2026.2',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-20',
        status: 'verified',
        notes: 'Official portal for submitting legal aid applications where enabled.',
      },
      {
        id: 'src-lsms-grievance',
        slot: 'grievance_portal',
        title: 'NALSA LSMS · Status Tracking & Grievance Interface',
        url: 'https://scourtapp.nic.in/lsams/grievance',
        jurisdiction: 'national',
        version: '2026.2',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-20',
        status: 'verified',
        notes: 'Published grievance submission interface; confirm acknowledgement offline.',
      },
      {
        id: 'src-tele-law',
        slot: 'pre_litigation',
        title: 'Tele-Law · Pre-Litigation Legal Advice Portal',
        url: 'https://www.tele-law.in/',
        jurisdiction: 'national',
        version: '2026.2',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-08-10',
        status: 'verified',
        notes: 'Check current district/CSC availability directly — last verified over 90 days ago so flagged stale.',
      },
    ],
  },
  mh: {
    id: 'mh',
    name: 'Maharashtra (MSLSA)',
    authorityName: 'Maharashtra State Legal Services Authority (MSLSA)',
    guidanceVersion: '2026.1',
    effectiveDate: '2026-06-01',
    lastVerifiedDate: '2026-12-24',
    helplineLabel: 'National helpline 15100; confirm district DLSA contact via MSLSA directory.',
    incomeLimitNote:
      'State income threshold is set by Maharashtra Government notification. Do not rely on third-party summaries — verify directly with MSLSA/DLSA.',
    feeAndDeadlineNote:
      'Verify district front-office hours, clinic schedules, and any Lok Adalat notice dates directly with the issuing Maharashtra DLSA.',
    changeLog: [
      {
        version: '2026.1',
        date: '2026-12-24',
        summary: 'Added MSLSA contact page and Maharashtra legal services portal with conflict review marker.',
      },
    ],
    sources: [
      {
        id: 'src-mh-contact',
        slot: 'state_directory',
        title: 'MSLSA · Contact & District Authority Directory (NALSA Sub-domain)',
        url: 'https://maharashtra.nalsa.gov.in/contact-us/',
        jurisdiction: 'mh',
        version: '2026.1',
        effectiveDate: '2026-06-01',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Directory hosted on the NALSA state sub-domain.',
      },
      {
        id: 'src-mh-portal',
        slot: 'state_directory',
        title: 'Maharashtra State Legal Services Authority Portal',
        url: 'https://legalservices.maharashtra.gov.in/',
        jurisdiction: 'mh',
        version: '2026.0',
        effectiveDate: '2025-11-15',
        lastVerifiedDate: '2026-09-01',
        status: 'verified',
        notes: 'Separate state portal URL for the same directory slot — verify which page carries the most recent district list.',
      },
      {
        id: 'src-mh-local-clinic',
        slot: 'clinic_schedule',
        title: 'District Legal Services Clinic Schedule (Draft Placeholder)',
        url: '',
        jurisdiction: 'mh',
        version: '',
        effectiveDate: '',
        lastVerifiedDate: '',
        status: 'verified',
        notes: 'Metadata intentionally incomplete to demonstrate missing-source flagging; check directly with your DLSA.',
      },
    ],
  },
  dl: {
    id: 'dl',
    name: 'Delhi (DSLSA)',
    authorityName: 'Delhi State Legal Services Authority (DSLSA)',
    guidanceVersion: '2026.2',
    effectiveDate: '2026-05-01',
    lastVerifiedDate: '2026-12-24',
    helplineLabel: 'Published Delhi helpline: 1516 (and national 15100) — verify availability directly.',
    incomeLimitNote:
      'Delhi eligibility thresholds are notified by competent authorities; verify current rules directly on DSLSA before assuming eligibility.',
    feeAndDeadlineNote:
      'Clinic coverage varies by district court complex and community centre. Confirm before travelling.',
    changeLog: [
      {
        version: '2026.2',
        date: '2026-12-24',
        summary: 'Verified DSLSA directory, clinics page, and helpline 1516 references.',
      },
      {
        version: '2026.1',
        date: '2026-05-01',
        summary: 'Added baseline Delhi legal services authority routing.',
      },
    ],
    sources: [
      {
        id: 'src-dl-directory',
        slot: 'state_directory',
        title: 'DSLSA · Directory (NALSA Delhi Sub-domain)',
        url: 'https://delhi.nalsa.gov.in/directory/',
        jurisdiction: 'dl',
        version: '2026.2',
        effectiveDate: '2026-05-01',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Official district directory listing for Delhi legal services authorities.',
      },
      {
        id: 'src-dl-helpline',
        slot: 'faq_helpline',
        title: 'DSLSA · Operation of Helpline No. 1516',
        url: 'https://dslsa.org/legal-aid-wing/operation-of-help-line-no-1516/',
        jurisdiction: 'dl',
        version: '2026.2',
        effectiveDate: '2026-05-01',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Published information about DSLSA telephone advice and enquiry line 1516.',
      },
      {
        id: 'src-dl-clinics',
        slot: 'clinic_schedule',
        title: 'DSLSA · Legal Service Clinics Section',
        url: 'https://dslsa.org/legal-aid-wing/legal-service-clinics-section/',
        jurisdiction: 'dl',
        version: '2026.2',
        effectiveDate: '2026-05-01',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Confirm which clinic serves your area directly before travelling.',
      },
    ],
  },
  kl: {
    id: 'kl',
    name: 'Kerala (KeLSA)',
    authorityName: 'Kerala State Legal Services Authority (KeLSA)',
    guidanceVersion: '2026.1',
    effectiveDate: '2026-04-15',
    lastVerifiedDate: '2026-12-24',
    helplineLabel: 'Published KeLSA office: 0484-2396717 (and national 15100) — verify current hours.',
    incomeLimitNote:
      'Confirm active Kerala state notifications directly with KeLSA or your District Legal Services Authority.',
    feeAndDeadlineNote:
      'ADR/Mediation eligibility and dates are confirmed by the High Court or District ADR centre, not this tool.',
    changeLog: [
      {
        version: '2026.1',
        date: '2026-12-24',
        summary: 'Added KeLSA contact and ADR/mediation centre references.',
      },
    ],
    sources: [
      {
        id: 'src-kl-contact',
        slot: 'state_directory',
        title: 'KeLSA · State & District Contact Details',
        url: 'https://kerala.nalsa.gov.in/contact-us/',
        jurisdiction: 'kl',
        version: '2026.1',
        effectiveDate: '2026-04-15',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Ask the state office for your district contact if not listed locally.',
      },
      {
        id: 'src-kl-mediation',
        slot: 'mediation_portal',
        title: 'KeLSA · Alternative Disputes Resolution & Mediation',
        url: 'https://kerala.nalsa.gov.in/mediation/',
        jurisdiction: 'kl',
        version: '2026.1',
        effectiveDate: '2026-04-15',
        lastVerifiedDate: '2026-12-24',
        status: 'verified',
        notes: 'Published overview of state ADR and mediation network.',
      },
      {
        id: 'src-kl-district-mirror',
        slot: 'clinic_schedule',
        title: 'KeLSA · Local Clinic Circular Mirror (Currently Unavailable)',
        url: 'https://kerala.nalsa.gov.in/clinics/',
        jurisdiction: 'kl',
        version: '2026.1',
        effectiveDate: '2026-04-15',
        lastVerifiedDate: '2026-12-01',
        status: 'unavailable',
        notes: 'Simulated unavailable source state — use the KeLSA contact page or helpline 15100 to confirm locally.',
      },
    ],
  },
};

export const SAMPLE_INTAKE_CASES = [
  {
    id: 'sample-mh-deficiency',
    title: 'Sample A · District Legal Aid Application Missing-Document Follow-Up (Synthetic)',
    jurisdiction: 'mh',
    currentStageId: 'scrutiny-assessment',
    rawReference: 'DLSA/PUN/2026/0482',
    matterCategory: 'Civil / Tenancy Notice Enquiry',
    authorityLabel: 'District Legal Services Authority (synthetic district example)',
    noticeType: 'deficiency-memo',
    noticeDate: '2026-12-12',
    missingPages: true,
    officialRecordSummary:
      'Synthetic deficiency memo dated 2026-12-12 indicates receipt logged; annexure checklist page reported missing from handover copy. No hearing date confirmed in memo.',
    completedStageIds: ['initial-enquiry', 'eligibility-doc-check', 'application-filing'],
    checkedDocumentIds: ['matter-notice', 'eligibility-category', 'application-receipt'],
    observations: [
      {
        id: 'obs-1',
        date: '2026-12-15',
        text: 'Front office counter requested a copy of the prior acknowledgement when enquiring about the missing annexure page.',
      },
    ],
    privateNotes: [
      {
        id: 'note-1',
        date: '2026-12-16',
        text: 'Ask politely at next visit which specific category document copy is required before re-visiting.',
      },
    ],
    followUps: [
      {
        id: 'fu-1',
        date: '2026-12-12',
        stageId: 'application-filing',
        recordClass: 'official',
        authority: 'DLSA Front Office',
        summary: 'Acknowledgement receipt issued with masked reference; confirm missing annexure directly.',
        status: 'logged',
      },
      {
        id: 'fu-2',
        date: '2026-12-15',
        stageId: 'scrutiny-assessment',
        recordClass: 'observation',
        authority: 'Enquiry Counter',
        summary: 'Resident reported being asked to check back after confirming the deficiency memo page.',
        status: 'awaiting_official_response',
      },
    ],
  },
  {
    id: 'sample-dl-referral',
    title: 'Sample B · Pre-Litigation Clinic to Panel Advocate Referral (Synthetic)',
    jurisdiction: 'dl',
    currentStageId: 'referral-continuity',
    rawReference: 'DSLSA/CLN/2026/1194',
    matterCategory: 'Work / Unpaid Wages Enquiry',
    authorityLabel: 'Delhi District Legal Services Authority (synthetic example)',
    noticeType: 'referral-transfer',
    noticeDate: '2026-12-18',
    missingPages: false,
    officialRecordSummary:
      'Synthetic referral transfer note dated 2026-12-18 records referral from clinic desk to district legal aid wing. Verify appointment timing directly with the front office.',
    completedStageIds: ['initial-enquiry', 'eligibility-doc-check', 'application-filing', 'scrutiny-assessment'],
    checkedDocumentIds: ['matter-notice', 'eligibility-category', 'application-receipt', 'referral-correspondence'],
    observations: [
      {
        id: 'obs-dl-1',
        date: '2026-12-19',
        text: 'Clinic volunteer noted that the referral slip should be carried to the district front office.',
      },
    ],
    privateNotes: [
      {
        id: 'note-dl-1',
        date: '2026-12-19',
        text: 'Write down employer letter dates on a separate offline sheet before consultation.',
      },
    ],
    followUps: [
      {
        id: 'fu-dl-1',
        date: '2026-12-18',
        stageId: 'referral-continuity',
        recordClass: 'official',
        authority: 'Clinic Desk -> District Wing',
        summary: 'Referral transfer recorded; written panel advocate confirmation pending.',
        status: 'awaiting_official_response',
      },
    ],
  },
  {
    id: 'sample-kl-unavailable',
    title: 'Sample C · ADR / Mediation Enquiry with Unavailable Local Source (Synthetic)',
    jurisdiction: 'kl',
    currentStageId: 'initial-enquiry',
    rawReference: 'KELSA/ADR/2026/0075',
    matterCategory: 'Pre-Litigation Mediation Enquiry',
    authorityLabel: 'Kerala ADR / District Authority (synthetic example)',
    noticeType: 'clinic-slip',
    noticeDate: '',
    missingPages: false,
    officialRecordSummary:
      'Local clinic circular mirror is currently unavailable. Confirm district ADR contact and dates directly via KeLSA contact directory or helpline 15100.',
    completedStageIds: [],
    checkedDocumentIds: [],
    observations: [],
    privateNotes: [],
    followUps: [],
  },
];
