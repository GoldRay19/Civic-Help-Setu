/**
 * @file catalog.js
 * @description Separated source records, policy version history, configurable university
 * templates, and plain-language editorial guidance for the Public University Research
 * Ethics Committee Submission and Amendment Guide (Issue #6216).
 *
 * Integrity rule: Source records (authoritative reference pointers with explicit
 * jurisdiction and date metadata) are kept strictly separate from editorial explanations
 * and illustrative institution templates. No government rules, committee contacts,
 * meeting dates, approval timelines, or availability statuses are fabricated.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';
export const DEFAULT_STALE_THRESHOLD_DAYS = 180;
export const CATALOG_VERSION = '2026.12.1';

/**
 * Authoritative public source records.
 * Every record keeps explicit jurisdiction, sourceUrl, effectiveDate, publicationDate,
 * lastVerifiedDate, version, and recordStatus fields. Null dates mean the issuing portal
 * does not state a single universal date or the date requires manual confirmation.
 */
export const AUTHORITATIVE_SOURCES = [
  {
    id: 'icmr-bioethics-portal',
    recordKind: 'authoritative_source',
    title: 'ICMR Bioethics Portal — National Ethical Guidelines',
    issuingAuthority: 'Indian Council of Medical Research (ICMR)',
    jurisdiction: 'India (National — Biomedical & Health Research)',
    sourceUrl: 'https://ethics.ncdirindia.org/',
    effectiveDate: '2017-10-01',
    publicationDate: '2017-10-01',
    lastVerifiedDate: '2026-12-27',
    version: '2017 Edition (check portal for updates)',
    recordStatus: 'active',
    supersedesId: null,
    supersededById: null,
    correctionNote: null,
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment', 'renewal', 'adverse_event', 'vulnerable'],
    summary:
      'Official ICMR bioethics portal hosting national ethical guidelines for biomedical and health research involving human participants. Confirm current edition, addenda, and applicability to your study.',
  },
  {
    id: 'icmr-main-portal',
    recordKind: 'authoritative_source',
    title: 'Indian Council of Medical Research (ICMR)',
    issuingAuthority: 'Indian Council of Medical Research',
    jurisdiction: 'India (National)',
    sourceUrl: 'https://www.icmr.gov.in/',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    version: 'Live Portal',
    recordStatus: 'active',
    supersedesId: null,
    supersededById: null,
    correctionNote: null,
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment', 'renewal', 'vulnerable'],
    summary:
      'Official national biomedical and health research council portal for circulars, policy announcements, and ethics guidance updates.',
  },
  {
    id: 'dhr-official-portal',
    recordKind: 'authoritative_source',
    title: 'Department of Health Research (DHR) — Research Policy & Ethics',
    issuingAuthority: 'Department of Health Research, Ministry of Health & Family Welfare',
    jurisdiction: 'India (National — Health Research Governance)',
    sourceUrl: 'https://dhr.gov.in/',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    version: 'Live Portal',
    recordStatus: 'active',
    supersedesId: null,
    supersededById: null,
    correctionNote: null,
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'renewal', 'adverse_event'],
    summary:
      'Official Ministry portal providing national health-research policy, ethics committee registration context, and governance announcements.',
  },
  {
    id: 'ugc-official-portal',
    recordKind: 'authoritative_source',
    title: 'University Grants Commission (UGC)',
    issuingAuthority: 'University Grants Commission',
    jurisdiction: 'India (Higher Education Institutions)',
    sourceUrl: 'https://www.ugc.gov.in/',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    version: 'Live Portal',
    recordStatus: 'active',
    supersedesId: null,
    supersededById: null,
    correctionNote: null,
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment', 'renewal'],
    summary:
      'National regulator for Indian universities publishing higher-education regulations, public notices, and academic integrity policies. Check your university ordinances for local ethics committee rules.',
  },
  {
    id: 'cdsco-official-portal',
    recordKind: 'authoritative_source',
    title: 'Central Drugs Standard Control Organisation (CDSCO)',
    issuingAuthority: 'CDSCO, Ministry of Health & Family Welfare',
    jurisdiction: 'India (Regulated Clinical Trials & Medical Devices)',
    sourceUrl: 'https://cdsco.gov.in/',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    version: 'Live Portal',
    recordStatus: 'active',
    supersedesId: null,
    supersededById: null,
    correctionNote: null,
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment', 'adverse_event', 'vulnerable'],
    summary:
      'Official regulator for clinical trials and regulated biomedical interventions. Consult CDSCO and your institution before assuming whether a study falls under statutory clinical-trial rules.',
  },
  {
    id: 'hhs-ohrp-international',
    recordKind: 'authoritative_source',
    title: 'U.S. Office for Human Research Protections (OHRP)',
    issuingAuthority: 'U.S. Department of Health & Human Services',
    jurisdiction: 'United States (International Collaboration Reference)',
    sourceUrl: 'https://www.hhs.gov/ohrp/',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    version: 'Live Portal',
    recordStatus: 'active',
    supersedesId: null,
    supersededById: null,
    correctionNote: null,
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment', 'renewal', 'adverse_event', 'vulnerable'],
    summary:
      'Reference regulator for U.S.-funded or cross-border collaborative studies covered by U.S. federal human-subject protection rules. Not a substitute for local institutional requirements.',
  },
  {
    id: 'icmr-legacy-2006-pointer',
    recordKind: 'authoritative_source',
    title: 'ICMR Ethical Guidelines (Historical 2006 Edition Reference)',
    issuingAuthority: 'Indian Council of Medical Research (ICMR)',
    jurisdiction: 'India (National — Biomedical & Health Research)',
    sourceUrl: 'https://ethics.ncdirindia.org/',
    effectiveDate: '2006-01-01',
    publicationDate: '2006-01-01',
    lastVerifiedDate: '2026-12-27',
    version: '2006 Edition (Superseded)',
    recordStatus: 'superseded',
    supersedesId: null,
    supersededById: 'icmr-bioethics-portal',
    correctionNote:
      'Superseded by the 2017 ICMR National Ethical Guidelines edition. Retained strictly for policy version history and legacy protocol cross-referencing.',
    manualVerificationRequired: true,
    scopeTags: ['initial_review'],
    summary:
      'Historical guideline entry preserved to show policy lineage. Do not prepare new submissions using superseded guidance without verifying current institutional policy.',
  },
  {
    id: 'archived-pandemic-guidance-note',
    recordKind: 'authoritative_source',
    title: 'Interim Public-Health Emergency Ethics Review Pointer',
    issuingAuthority: 'Maintainer Reference Entry (Needs Re-verification)',
    jurisdiction: 'India (National — Historical Review Pointer)',
    sourceUrl: 'https://ethics.ncdirindia.org/',
    effectiveDate: '2020-04-01',
    publicationDate: '2020-04-01',
    lastVerifiedDate: '2025-11-10',
    version: 'Archived Snapshot',
    recordStatus: 'stale',
    supersedesId: null,
    supersededById: null,
    correctionNote:
      'Last verified over 180 days ago. Verify directly on the ICMR bioethics portal whether any emergency or expedited review provisions currently apply.',
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment'],
    summary:
      'Stale reference pointer retained to demonstrate stale-data warnings. Maintainers must re-verify against the issuing authority before relying on it.',
  },
  {
    id: 'institution-local-sop-placeholder',
    recordKind: 'authoritative_source',
    title: 'Institution-Specific Committee SOP & Submission Schedule',
    issuingAuthority: 'Your University Research Ethics Committee / Research Office',
    jurisdiction: 'Institution-specific (Configure locally)',
    sourceUrl: null,
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: null,
    version: 'Unconfigured',
    recordStatus: 'unavailable',
    supersedesId: null,
    supersededById: null,
    correctionNote:
      'No universal SOP URL exists. Select a university template or configure your institution’s official HTTPS policy URL in the Institution Configuration panel.',
    manualVerificationRequired: true,
    scopeTags: ['initial_review', 'amendment', 'renewal', 'adverse_event'],
    summary:
      'Represents your specific university’s official SOP, forms, fee rules (if any), and meeting schedule. Always obtain these directly from your institution.',
  },
];

/**
 * Policy version history documenting additions, corrections, and superseded entries.
 */
export const POLICY_VERSION_HISTORY = [
  {
    id: 'hist-2026-12-27-v3',
    guideVersion: '2026.12.1',
    effectiveDate: '2026-12-27',
    publicationDate: '2026-12-27',
    changeType: 'published',
    sourceId: 'icmr-bioethics-portal',
    jurisdiction: 'India (Multi-Institution Template)',
    summary:
      'Initial publication of the university-configurable guide with separated source records, four submission pathways, privacy-safe local tracker, and explicit calendar gating.',
    reviewedBy: 'Pending maintainer review',
  },
  {
    id: 'hist-2026-12-27-superseded-note',
    guideVersion: '2026.12.1',
    effectiveDate: '2017-10-01',
    publicationDate: '2017-10-01',
    changeType: 'superseded',
    sourceId: 'icmr-legacy-2006-pointer',
    replacedBySourceId: 'icmr-bioethics-portal',
    jurisdiction: 'India (National — Biomedical & Health Research)',
    summary:
      'Marked historical 2006 ICMR reference as superseded by the 2017 edition hosted on the ICMR bioethics portal; retained for audit lineage.',
    reviewedBy: 'Source-record metadata check',
  },
  {
    id: 'hist-2025-11-10-stale',
    guideVersion: '2025.11.0',
    effectiveDate: '2020-04-01',
    publicationDate: '2020-04-01',
    changeType: 'needs_reverification',
    sourceId: 'archived-pandemic-guidance-note',
    jurisdiction: 'India (National — Historical Review Pointer)',
    summary:
      'Retained interim review pointer flagged as stale after exceeding the 180-day re-verification threshold.',
    reviewedBy: 'Automated freshness check',
  },
];

/**
 * University-configurable committee templates.
 * All bundled templates are clearly labeled as illustrative templates rather than
 * endorsed university portals. No meeting calendars are fabricated.
 */
export const INSTITUTION_TEMPLATES = [
  {
    id: 'generic-public-university',
    recordKind: 'illustrative_template',
    isIllustrativeTemplate: true,
    label: 'Generic Public University (Configure Your Institution)',
    institutionName: 'Public University (Replace with your university name)',
    committeeName: 'Institutional Ethics Committee (IEC) / Research Ethics Committee (REC)',
    jurisdiction: 'Institution-specific (India baseline)',
    disciplineScope: 'All disciplines (human participants, secondary data, field studies)',
    officialPolicyUrl: null,
    submissionChannelNote:
      'Confirm whether your university accepts submissions through an online research portal, institutional email, or signed hard-copy dossier.',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: null,
    sourceIds: ['ugc-official-portal', 'icmr-bioethics-portal', 'dhr-official-portal', 'institution-local-sop-placeholder'],
    localRequirementsNote:
      'Replace placeholder fields with your university’s official committee name, SOP link, and local requirements. Do not treat this generic template as binding policy.',
    officialCalendar: {
      status: 'not_published',
      sourceUrl: null,
      effectiveDate: null,
      publicationDate: null,
      lastVerifiedDate: null,
      sessions: [],
      note: 'No meeting calendar is bundled. Only enter or display meeting dates from an officially published university notice.',
    },
    extraChecklistItems: [
      'Confirm which faculty, department, or central ethics committee holds jurisdiction for your project.',
      'Check whether supervisor endorsement or departmental screening is required before ethics submission.',
    ],
  },
  {
    id: 'biomedical-health-sciences-template',
    recordKind: 'illustrative_template',
    isIllustrativeTemplate: true,
    label: 'Biomedical & Health Sciences University Template (Illustrative)',
    institutionName: 'Public Health / Medical University (Illustrative Template)',
    committeeName: 'Institutional Ethics Committee — Biomedical & Health Research (IEC-BHR)',
    jurisdiction: 'India (Biomedical & Health Sciences Context)',
    disciplineScope: 'Clinical, biomedical, epidemiological, and public-health studies',
    officialPolicyUrl: 'https://ethics.ncdirindia.org/',
    submissionChannelNote:
      'Verify whether the committee requires parallel registration, institutional scientific committee clearance, or DHR/CDSCO-related documentation.',
    effectiveDate: '2017-10-01',
    publicationDate: '2017-10-01',
    lastVerifiedDate: '2026-12-27',
    sourceIds: ['icmr-bioethics-portal', 'icmr-main-portal', 'dhr-official-portal', 'cdsco-official-portal'],
    localRequirementsNote:
      'Illustrative template aligned with national biomedical reference pointers. It does not represent any named university’s SOP or approval timelines.',
    officialCalendar: {
      status: 'not_published',
      sourceUrl: null,
      effectiveDate: null,
      publicationDate: null,
      lastVerifiedDate: null,
      sessions: [],
      note: 'Meeting dates vary by university and committee quorum. Check your institution’s official IEC notice board or portal.',
    },
    extraChecklistItems: [
      'Confirm whether the study falls under regulated clinical-trial rules requiring statutory registration or authority review.',
      'Verify whether scientific/technical review approval must accompany the IEC dossier.',
      'Prepare insurance, medical-care, or compensation statements where required by applicable policy.',
    ],
  },
  {
    id: 'social-sciences-humanities-template',
    recordKind: 'illustrative_template',
    isIllustrativeTemplate: true,
    label: 'Social Sciences & Humanities University Template (Illustrative)',
    institutionName: 'Public University — Social Sciences & Humanities (Illustrative Template)',
    committeeName: 'Research Ethics Committee — Social & Behavioural Sciences (REC-SBS)',
    jurisdiction: 'India (Social Sciences & Humanities Context)',
    disciplineScope: 'Surveys, interviews, ethnography, archival studies, and public-policy fieldwork',
    officialPolicyUrl: 'https://www.ugc.gov.in/',
    submissionChannelNote:
      'Check whether your department conducts delegated review for minimal-risk student projects or routes all studies to a central university REC.',
    effectiveDate: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-27',
    sourceIds: ['ugc-official-portal', 'icmr-bioethics-portal', 'hhs-ohrp-international'],
    localRequirementsNote:
      'Illustrative template for non-clinical public university research. Local rules on consent, translation, community permissions, and exemptions vary significantly across universities.',
    officialCalendar: {
      status: 'unavailable',
      sourceUrl: null,
      effectiveDate: null,
      publicationDate: null,
      lastVerifiedDate: null,
      sessions: [],
      note: 'Official meeting calendar source is currently unavailable. Do not assume rolling deadlines or fixed monthly cycles without official confirmation.',
    },
    extraChecklistItems: [
      'Document oral/community consent justification if written signatures are inappropriate or unsafe in the field context.',
      'Confirm permissions from schools, community institutions, NGOs, or public agencies where fieldwork takes place.',
    ],
  },
];

/**
 * Strictly separated submission pathways.
 */
export const SUBMISSION_PATHS = [
  {
    id: 'initial_review',
    label: 'Initial Review',
    shortLabel: 'Initial',
    purpose: 'First-time submission of a new research protocol before any regulated recruitment, intervention, or data collection begins.',
    whenToUse: 'Before contacting participants, administering instruments, or accessing non-public identifiable records where ethics review is required.',
    preActivityRule: 'Do not begin research activities that require approval until written approval or a documented exemption determination is issued.',
    typicalDocuments: [
      'Signed application form and cover letter (per institution template)',
      'Full research protocol with version name and date',
      'Participant Information Sheet (PIS) in all participant languages',
      'Informed Consent / Assent forms (with version names)',
      'Data collection instruments (questionnaires, interview guides, scripts)',
      'Recruitment flyers, invitations, or gatekeeper permission letters',
      'Data management, confidentiality, and de-identification plan',
    ],
    sourceTags: ['initial_review'],
    cautionNote:
      'Some universities offer separate expedited or exemption screening paths, but applicants must never self-certify an exemption.',
  },
  {
    id: 'amendment',
    label: 'Protocol Amendment',
    shortLabel: 'Amendment',
    purpose: 'Requesting committee review of changes to an already-approved protocol, consent form, site, instrument, team, or sample scope.',
    whenToUse: 'Whenever a planned change alters risk, participant experience, recruitment, data handling, study duration, or key personnel.',
    preActivityRule: 'Implement proposed amendments only after written committee approval, unless immediate action is strictly required to prevent imminent harm (and then report promptly per institutional SOP).',
    typicalDocuments: [
      'Amendment request form or cover letter summarizing every change',
      'Tracked-changes (redlined) version of each modified document',
      'Clean revised version with an incremented version name and date',
      'Summary table mapping old text, new text, and rationale',
      'Updated translated PIS / consent forms when participant-facing text changes',
    ],
    sourceTags: ['amendment'],
    cautionNote:
      'Always keep old version names intact in your submission history so the approved version and amended version remain clearly distinguishable.',
  },
  {
    id: 'renewal',
    label: 'Continuing Review / Renewal',
    shortLabel: 'Renewal',
    purpose: 'Periodic status reporting to keep an active approval current, confirm participant safety, and request continuation beyond the current approval window.',
    whenToUse: 'Before the expiry date stated in your written approval letter, or when your university requires scheduled annual/periodic progress reports.',
    preActivityRule: 'If an approval lapses, halt regulated activities and follow your committee’s lapse/re-approval procedure before resuming.',
    typicalDocuments: [
      'Continuing review / progress report form (use aggregate counts only)',
      'Copy of current approval letter and list of previously approved amendments',
      'Summary of study status (active, data analysis only, closed to recruitment)',
      'Confirmation of current PIS / consent version names in use',
      'Summary of any deviations, queries, or adverse events previously reported',
    ],
    sourceTags: ['renewal'],
    cautionNote:
      'Do not attach identifiable participant lists or raw sensitive records to this guide or to unencrypted progress drafts.',
  },
  {
    id: 'adverse_event',
    label: 'Adverse-Event / Deviation Reporting',
    shortLabel: 'Adverse Events',
    purpose: 'Promptly notifying the committee of unexpected harm, serious adverse events, breaches of confidentiality, or significant protocol deviations.',
    whenToUse: 'Immediately upon learning of an event that meets your institution’s reportable-event criteria or applicable regulatory reporting thresholds.',
    preActivityRule: 'Prioritize participant safety first, then follow your university’s official reporting route and statutory deadlines without delay.',
    typicalDocuments: [
      'Official adverse-event or protocol-deviation report form (submitted via secure official channel only)',
      'Non-sensitive event reference ID and timeline summary',
      'Assessment of whether immediate risk mitigation was taken',
      'Proposed corrective action or follow-up amendment (if needed)',
    ],
    sourceTags: ['adverse_event'],
    cautionNote:
      'CRITICAL PRIVACY WARNING: Never enter participant names, medical records, contact details, or identifiable incident descriptions into this browser tool. Record only non-sensitive internal reference numbers and milestone dates.',
  },
];

/**
 * Common submission stages (editorial explanation — explicitly non-universal).
 */
export const COMMON_SUBMISSION_STAGES = [
  {
    order: 1,
    title: 'Confirm Applicable Committee & Pathway',
    detail:
      'Verify with your supervisor or university research office which committee has jurisdiction and whether your project follows full review, expedited review, exemption screening, amendment, or renewal.',
    nonUniversalNote: 'Committees may be departmental, faculty-level, central university, or multi-institutional.',
  },
  {
    order: 2,
    title: 'Prepare Version-Controlled Dossier',
    detail:
      'Assemble the protocol, participant information, consent materials, instruments, and required permissions with consistent version labels and dates across every file.',
    nonUniversalNote: 'Required forms, templates, and signature blocks differ across institutions.',
  },
  {
    order: 3,
    title: 'Administrative Completeness Check',
    detail:
      'Many committees screen submissions for missing signatures, unreadable translations, missing version numbers, or incomplete attachments before placing the file on the review agenda.',
    nonUniversalNote: 'Incomplete dossiers are commonly returned prior to substantive ethics review.',
  },
  {
    order: 4,
    title: 'Committee Review & Deliberation',
    detail:
      'Assigned reviewers or the full committee assess scientific merit, participant safeguards, consent clarity, confidentiality, risk-benefit balance, and regulatory alignment.',
    nonUniversalNote: 'Review frequency and turnaround times are determined solely by each institution.',
  },
  {
    order: 5,
    title: 'Committee Query / Revision Cycle',
    detail:
      'If clarifications or revisions are requested, respond point-by-point using updated tracked-changes and clean document versions.',
    nonUniversalNote: 'Some institutions set response windows in the decision letter; verify the exact date on your letter.',
  },
  {
    order: 6,
    title: 'Written Approval & Post-Approval Obligations',
    detail:
      'Retain the official written approval or exemption letter. Follow any conditions regarding amendments, renewals, adverse-event reporting, and study closure.',
    nonUniversalNote: 'Verbal reassurance or submission receipts are not approval to begin regulated activities.',
  },
];

/**
 * Checklists separated into Participant Information, Consent Materials, and Protocol Documents.
 */
export const DOCUMENT_CHECKLISTS = [
  {
    id: 'participant_information',
    title: 'Participant Information Sheet (PIS)',
    description: 'Plain-language details participants need before deciding whether to take part.',
    items: [
      {
        id: 'pis-purpose',
        label: 'Plain-language study purpose and invitation',
        detail: 'Explain why the person is being invited, who is conducting the study, and the supervising institution.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'pis-voluntary',
        label: 'Voluntary participation and withdrawal rights',
        detail: 'State clearly that refusing or withdrawing carries no penalty, academic loss, or loss of routine services.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'pis-procedures',
        label: 'Procedures, duration, and participant burden',
        detail: 'List every activity, expected time commitment, recording/audio/video use, and follow-up contacts.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'pis-risks-benefits',
        label: 'Risks, discomforts, and realistic benefits',
        detail: 'Avoid overstating personal benefits; explain physical, psychological, social, or privacy risks and support referrals.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'pis-privacy',
        label: 'Confidentiality, storage, retention, and secondary use',
        detail: 'Describe who can access data, how identifiers are separated or anonymized, retention period, and publication form.',
        pathways: ['initial_review', 'amendment', 'renewal'],
      },
      {
        id: 'pis-contacts',
        label: 'Official researcher and committee grievance contact slots',
        detail: 'Include verified institutional contact details for study questions and independent ethics concerns (per official template).',
        pathways: ['initial_review', 'amendment', 'renewal'],
      },
      {
        id: 'pis-version',
        label: 'Version name, date, and language-translation consistency',
        detail: 'Confirm every language version matches the current protocol version label and effective date.',
        pathways: ['initial_review', 'amendment', 'renewal'],
      },
    ],
  },
  {
    id: 'consent_materials',
    title: 'Consent & Assent Materials',
    description: 'Documentation confirming free, informed, and appropriately witnessed or recorded agreement.',
    items: [
      {
        id: 'consent-statements',
        label: 'Clear itemized consent statements',
        detail: 'Separate optional items (such as audio/video recording, future anonymized use, or re-contact) so participants can choose independently.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'consent-signature-alt',
        label: 'Appropriate consent format (written, oral, electronic, or thumb impression)',
        detail: 'Match format to literacy, accessibility, and risk; document witness requirements if required by institutional SOP.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'consent-assent',
        label: 'Parent/guardian permission and participant assent (when applicable)',
        detail: 'For minors or participants with limited decision-making capacity, prepare age- or capacity-appropriate assent materials.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'consent-translation',
        label: 'Accurate local-language translations / back-translations',
        detail: 'Confirm whether your committee requires translator certificates or back-translation verification.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'consent-copy',
        label: 'Statement that participant receives a signed/accessible copy',
        detail: 'Note how participants retain their own copy of the PIS and consent confirmation.',
        pathways: ['initial_review', 'renewal'],
      },
      {
        id: 'consent-reconsent',
        label: 'Re-consent plan for material amendments',
        detail: 'State whether currently enrolled participants must be informed of or re-consented to amended study procedures.',
        pathways: ['amendment', 'adverse_event'],
      },
    ],
  },
  {
    id: 'protocol_documents',
    title: 'Protocol & Governance Documents',
    description: 'Core scientific, operational, safety, and administrative documents reviewed by the committee.',
    items: [
      {
        id: 'proto-design',
        label: 'Clear research objectives, design, and sample rationale',
        detail: 'Include inclusion/exclusion criteria, recruitment method, and analysis overview matching your discipline.',
        pathways: ['initial_review', 'amendment'],
      },
      {
        id: 'proto-versions',
        label: 'Consistent version name and date across protocol dossier',
        detail: 'Track exact version names (e.g., Protocol v1.0 → v1.1-amend1) on cover pages, headers, and filenames.',
        pathways: ['initial_review', 'amendment', 'renewal'],
      },
      {
        id: 'proto-redline',
        label: 'Tracked-changes and clean copy for every amended document',
        detail: 'Provide both a highlighted comparison and a clean final copy plus a summary-of-changes table.',
        pathways: ['amendment'],
      },
      {
        id: 'proto-data-security',
        label: 'Data protection, access control, and de-identification plan',
        detail: 'Specify secure institutional storage, encryption, coding keys stored separately, and destruction timelines.',
        pathways: ['initial_review', 'amendment', 'renewal'],
      },
      {
        id: 'proto-permissions',
        label: 'Site, supervisor, department, or external permissions',
        detail: 'Attach required permission letters from hospitals, schools, community partners, or data custodians.',
        pathways: ['initial_review', 'amendment', 'renewal'],
      },
      {
        id: 'proto-safety-reporting',
        label: 'Risk mitigation, distress referral, and reportable-event workflow',
        detail: 'Document who monitors participant safety and the institutional channel for adverse events or deviations.',
        pathways: ['initial_review', 'renewal', 'adverse_event'],
      },
      {
        id: 'proto-renewal-status',
        label: 'Approval expiry check & aggregate progress summary',
        detail: 'Confirm the active approval end date and prepare non-identifiable aggregate status counts only.',
        pathways: ['renewal'],
      },
      {
        id: 'proto-event-timeline',
        label: 'Non-sensitive event timeline & corrective action note',
        detail: 'Summarize dates, category, immediate participant protection taken, and whether a protocol amendment follows.',
        pathways: ['adverse_event'],
      },
    ],
  },
];

/**
 * Guidance for responding to a committee query or request for revision.
 */
export const QUERY_RESPONSE_GUIDE = {
  intro:
    'A query or request for revision is a normal part of research ethics review. It is not a rejection, and it is not approval to begin regulated activities.',
  steps: [
    {
      step: 1,
      title: 'Log the query letter reference and deadline',
      detail:
        'Record the committee’s query letter reference ID, issue date, and any official response deadline in your local tracker. Check whether the clock pauses if the deadline passes.',
    },
    {
      step: 2,
      title: 'Break every comment into a numbered row',
      detail:
        'Create a point-by-point response table copying each committee question or required revision verbatim so no item is missed or partially answered.',
    },
    {
      step: 3,
      title: 'Respond clearly and cite exact document locations',
      detail:
        'For each item, explain what changed (or provide a reasoned justification if you propose an alternative), naming the exact document, version name, section, and page number.',
    },
    {
      step: 4,
      title: 'Prepare paired tracked-changes and clean files',
      detail:
        'Increment document version names and dates consistently across the protocol, PIS, consent forms, and translated versions. Keep both a redlined copy and a clean copy.',
    },
    {
      step: 5,
      title: 'Obtain required supervisor/PI sign-off and submit via the official channel',
      detail:
        'Submit your point-by-point response letter and updated files through the institution’s official portal or office. Keep the submission receipt until written approval arrives.',
    },
  ],
  pitfalls: [
    'Answering only the main concern while leaving smaller consent-wording comments unresolved.',
    'Updating the protocol without updating matching text in the Participant Information Sheet, consent form, or translations.',
    'Reusing an old version name or date on a revised file.',
    'Starting recruitment or data collection after submitting a revision response but before receiving written approval.',
  ],
};

/**
 * Special guidance links and safeguard considerations for studies involving vulnerable participants.
 */
export const VULNERABLE_PARTICIPANTS_GUIDANCE = [
  {
    id: 'vp-minors',
    group: 'Children & Minors',
    safeguardSummary:
      'Generally requires parent/guardian permission plus age-appropriate assent, child-safeguarding escalation routes, and minimal-burden procedures.',
    sourceId: 'icmr-bioethics-portal',
    sourceUrl: 'https://ethics.ncdirindia.org/',
    verifyNote: 'Check national guidelines and your university’s child-safeguarding policy for age thresholds and waiver conditions.',
  },
  {
    id: 'vp-capacity',
    group: 'Persons with Limited Decision-Making Capacity',
    safeguardSummary:
      'Assess capacity sensitively, involve legally authorized representatives where applicable, and avoid excluding participants solely for convenience when inclusion is safe and justified.',
    sourceId: 'icmr-bioethics-portal',
    sourceUrl: 'https://ethics.ncdirindia.org/',
    verifyNote: 'Verify legally recognized representative rules under applicable law and institutional SOP.',
  },
  {
    id: 'vp-dependent',
    group: 'Students, Employees & Dependent Relationships',
    safeguardSummary:
      'Address power imbalance so refusing or withdrawing cannot affect grades, evaluations, promotions, or access to services. Consider independent recruiters.',
    sourceId: 'ugc-official-portal',
    sourceUrl: 'https://www.ugc.gov.in/',
    verifyNote: 'Confirm your university’s rules on recruiting students from a supervisor’s own class or lab.',
  },
  {
    id: 'vp-disadvantaged',
    group: 'Economically, Socially, or Linguistically Marginalized Groups',
    safeguardSummary:
      'Prevent coercive incentives, use accessible local languages, protect community reputation and stigma risks, and consider community engagement or benefit sharing.',
    sourceId: 'icmr-bioethics-portal',
    sourceUrl: 'https://ethics.ncdirindia.org/',
    verifyNote: 'Confirm appropriate compensation benchmarks and community-consent norms with your committee.',
  },
  {
    id: 'vp-clinical-emergency',
    group: 'Patients & Emergency / Critical-Care Settings',
    safeguardSummary:
      'Separate clinical care from research participation, ensure acute distress does not undermine voluntariness, and check deferred/proxy consent rules.',
    sourceId: 'dhr-official-portal',
    sourceUrl: 'https://dhr.gov.in/',
    verifyNote: 'Verify CDSCO/ICMR requirements before any clinical or emergency-setting protocol begins.',
  },
  {
    id: 'vp-cross-border',
    group: 'Cross-Border & Multi-Site Vulnerable Populations',
    safeguardSummary:
      'Confirm home- and host-institution ethics reviews, local regulatory compliance, and international data-transfer protections before moving any data.',
    sourceId: 'hhs-ohrp-international',
    sourceUrl: 'https://www.hhs.gov/ohrp/',
    verifyNote: 'Check bilateral reliance rules and statutory cross-border data laws applicable to both jurisdictions.',
  },
];

/**
 * Plain-language glossary of research ethics and governance terminology.
 */
export const ETHICS_GLOSSARY = [
  {
    id: 'gl-iec-irb-rec',
    term: 'IEC / REC / IRB',
    category: 'Governance',
    plainDefinition:
      'An independent committee (Institutional Ethics Committee, Research Ethics Committee, or Institutional Review Board) responsible for reviewing research to protect participant rights, safety, and welfare.',
    note: 'Committee naming conventions differ by country and university.',
  },
  {
    id: 'gl-protocol',
    term: 'Research Protocol',
    category: 'Documents',
    plainDefinition:
      'The formal written plan explaining the research question, design, recruitment, procedures, risks, benefits, consent process, and data management.',
  },
  {
    id: 'gl-pis',
    term: 'Participant Information Sheet (PIS)',
    category: 'Consent',
    plainDefinition:
      'A plain-language document given to potential participants describing the study, risks, benefits, privacy protections, withdrawal rights, and contact details.',
  },
  {
    id: 'gl-informed-consent',
    term: 'Informed Consent',
    category: 'Consent',
    plainDefinition:
      'An ongoing voluntary process—not just a signature—through which a capable person decides to take part after receiving understandable information without coercion.',
  },
  {
    id: 'gl-assent',
    term: 'Assent',
    category: 'Consent',
    plainDefinition:
      'An affirmative, age- or capacity-appropriate agreement to participate given by someone who cannot legally provide independent informed consent (for example, a minor).',
  },
  {
    id: 'gl-amendment',
    term: 'Protocol Amendment',
    category: 'Pathways',
    plainDefinition:
      'Any proposed change to an already-approved study, such as revised questions, recruitment methods, consent forms, sample size, or study sites.',
  },
  {
    id: 'gl-continuing-review',
    term: 'Continuing Review (Renewal)',
    category: 'Pathways',
    plainDefinition:
      'Scheduled periodic oversight by the committee to verify ongoing participant protection and decide whether active ethics approval may continue.',
  },
  {
    id: 'gl-exemption',
    term: 'Exemption Determination',
    category: 'Governance',
    plainDefinition:
      'A formal written decision by the ethics committee or authorized office confirming a study does not require full ethics review. Researchers should not self-certify exemption.',
  },
  {
    id: 'gl-expedited-review',
    term: 'Expedited Review',
    category: 'Pathways',
    plainDefinition:
      'A streamlined review pathway used by eligible minimal-risk studies or minor amendments when permitted under the institution’s SOP. It still requires official written approval.',
  },
  {
    id: 'gl-sae-ae',
    term: 'Adverse Event (AE) / Serious Adverse Event (SAE)',
    category: 'Safety',
    plainDefinition:
      'An unintended harmful, distressing, or untoward occurrence experienced by a participant during a study. SAEs involve severe outcomes and typically require rapid formal reporting.',
  },
  {
    id: 'gl-protocol-deviation',
    term: 'Protocol Deviation',
    category: 'Safety',
    plainDefinition:
      'Any unplanned departure from the committee-approved study protocol, consent process, or data-handling procedures.',
  },
  {
    id: 'gl-deidentification',
    term: 'De-identification vs Anonymization',
    category: 'Privacy',
    plainDefinition:
      'De-identification removes or separates direct identifiers (often keeping a secure re-linking code elsewhere); anonymization irreversibly removes the ability to re-identify individuals.',
  },
  {
    id: 'gl-version-control',
    term: 'Document Version Control',
    category: 'Documents',
    plainDefinition:
      'Assigning unique, sequential labels and dates (e.g., v1.0, v1.1-amend1) to every protocol, PIS, and consent document so everyone knows which exact version is approved.',
  },
  {
    id: 'gl-quorum',
    term: 'Quorum',
    category: 'Governance',
    plainDefinition:
      'The minimum number and required mix of independent committee members needed for a formal meeting decision to be valid under the committee’s SOP.',
  },
];

export const DISCLOSURES = {
  approvalRequiredNotice:
    'Important: Written ethics approval (or a documented exemption determination) must be obtained before starting recruitment, interventions, or regulated data collection wherever required by institutional policy or law.',
  nonUniversalNotice:
    'This guide explains common research ethics workflows and configurable templates. It is NOT an ethics committee approval, legal determination, or official university portal, and one institution’s rules are not universal.',
  privacyNotice:
    'Privacy safeguard: Do NOT enter participant names, contact details, medical/clinical notes, government IDs, or sensitive research data. Store only non-sensitive application reference IDs, document version names, and milestone dates locally in your browser.',
};
