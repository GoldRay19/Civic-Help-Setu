/**
 * @file catalog.js
 * @description Structured civic data for the Public Procurement Tender Clarification and
 * Bid Amendment Change History Viewer (#5454).
 *
 * Strict reliability rules:
 * - Official portal URLs point to real government procurement portals.
 * - Sample tender entries are explicitly labeled as illustrative reference workflows
 *   so residents always verify live notices, fees, deadlines, eligibility rules, and
 *   outcomes directly on the responsible authority's portal.
 * - No personal contacts, OTPs, credentials, or fabricated outcomes are included.
 */

export const NON_AUTHORITY_DISCLAIMER =
  'Public-interest information workspace: This tool does not replace any procuring entity, tender evaluation committee, or official e-procurement portal. Always verify active notices, deadlines, fees, corrigenda, and award outcomes directly on the issuing authority portal.';

export const PRIVACY_NOTICE =
  'Privacy-first workspace: Do not enter portal passwords, OTPs, DSC PINs, Aadhaar, PAN, bank account numbers, or confidential bid pricing. Private notes and unverified observations stay in your browser only and are redacted from exports by default.';

export const STALE_THRESHOLD_DAYS = 90;

export const DEFAULT_REFERENCE_DATE = '2026-12-25';

export const RECORD_TIERS = Object.freeze({
  official: {
    id: 'official',
    label: 'Official Disclosure (Source-Linked)',
    shortLabel: 'Official Disclosure',
    description:
      'Published notice, pre-bid clarification, or corrigendum linked to a government procurement portal with publication and verification dates.',
  },
  observation: {
    id: 'observation',
    label: 'User-Submitted Observation (Unverified)',
    shortLabel: 'Unverified Observation',
    description:
      'Community or resident report saved locally for review. Never treated or labeled as an official authority finding.',
  },
  private: {
    id: 'private',
    label: 'Private Note (Local Only)',
    shortLabel: 'Private Note',
    description:
      'Personal follow-up notes and checklist status stored only in your browser. Not shared publicly and redacted on export by default.',
  },
});

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'notice_published',
    order: 1,
    label: 'Notice Published (NIT)',
    plainMeaning:
      'The issuing authority has published the initial Notice Inviting Tender (NIT) with baseline scope and reference terms.',
    allowedNext: ['pre_bid_clarification', 'amendment_corrigendum', 'cancelled_or_reinvited'],
  },
  {
    id: 'pre_bid_clarification',
    order: 2,
    label: 'Pre-Bid Clarification Window',
    plainMeaning:
      'Prospective bidders and interested stakeholders submit written queries on scope or terms; authorities publish consolidated official replies.',
    allowedNext: ['amendment_corrigendum', 'bid_submission_window', 'cancelled_or_reinvited'],
  },
  {
    id: 'amendment_corrigendum',
    order: 3,
    label: 'Bid Amendment / Corrigendum',
    plainMeaning:
      'An official corrigendum or addendum formally modifies clauses, specifications, quantities, or deadlines. Amendments supersede conflicting earlier notes.',
    allowedNext: ['pre_bid_clarification', 'bid_submission_window', 'cancelled_or_reinvited'],
  },
  {
    id: 'bid_submission_window',
    order: 4,
    label: 'Bid Submission Window',
    plainMeaning:
      'Submissions are accepted on the official portal up to the latest verified closing date and time. Always confirm no further date extension exists.',
    allowedNext: ['amendment_corrigendum', 'technical_evaluation', 'cancelled_or_reinvited'],
  },
  {
    id: 'technical_evaluation',
    order: 5,
    label: 'Technical Evaluation',
    plainMeaning:
      'The procuring entity reviews submitted compliance documents and technical responsiveness. This workspace does not score bidders or predict outcomes.',
    allowedNext: ['award_or_outcome_pending', 'cancelled_or_reinvited'],
  },
  {
    id: 'award_or_outcome_pending',
    order: 6,
    label: 'Award / Outcome Pending Verification',
    plainMeaning:
      'Check the official portal for signed Contract Award Notification (CAN) or result disclosure. Undisclosed outcomes are never assumed.',
    allowedNext: ['cancelled_or_reinvited'],
  },
  {
    id: 'cancelled_or_reinvited',
    order: 7,
    label: 'Cancelled / Re-invited',
    plainMeaning:
      'The tender was withdrawn, cancelled, or replaced by a fresh notice. Retain the supersession link to verify the replacement reference.',
    allowedNext: ['notice_published'],
  },
]);

export const STATUS_GLOSSARY = Object.freeze([
  {
    term: 'NIT (Notice Inviting Tender)',
    meaning: 'The original public announcement inviting bids for goods, works, or services.',
  },
  {
    term: 'Corrigendum / Addendum',
    meaning:
      'A formal written revision issued after the NIT that changes dates, clauses, BOQ items, or eligibility wording. Always verify the latest numbered corrigendum.',
  },
  {
    term: 'Pre-Bid Clarification',
    meaning:
      'Official authority responses to written questions raised before submission. If a reply alters tender conditions, a formal corrigendum is typically required depending on jurisdiction rules.',
  },
  {
    term: 'Supersession',
    meaning:
      'When a newer numbered amendment or fresh tender notice formally replaces an earlier version or clause.',
  },
  {
    term: 'BOQ (Bill of Quantities)',
    meaning:
      'Structured schedule of items, units, and quantities referenced in the tender package. Revised BOQ files may supersede earlier templates.',
  },
  {
    term: 'EMD (Earnest Money Deposit)',
    meaning:
      'Bid security referenced in tender documents; exact amounts and exemptions vary by jurisdiction and notice — never assume an amount unless verified in the official PDF.',
  },
  {
    term: 'Stale Flag',
    meaning:
      'Indicates the last-verified date is older than the freshness threshold (90 days). Treat details as needing direct re-check on the official portal.',
  },
  {
    term: 'Conflict Flag',
    meaning:
      'Indicates two official records or summaries disagree (for example, a clarification date differs from a corrigendum closing date) and require authority confirmation.',
  },
]);

export const JURISDICTION_RULES = Object.freeze([
  {
    id: 'union-gem-cppp',
    name: 'Union / Central Government (GeM & CPPP)',
    shortName: 'Union (GeM / CPPP)',
    ruleVersion: 'GFR-2017-Ref-v2.1',
    effectiveDate: '2017-03-08',
    lastVerifiedDate: '2026-12-01',
    sourceTitle: 'Government e-Marketplace (GeM) & Central Public Procurement Portal',
    sourceUrl: 'https://eprocure.gov.in/eprocure/app',
    secondarySourceTitle: 'GeM Official Portal',
    secondarySourceUrl: 'https://gem.gov.in/',
    frameworkNote:
      'General Financial Rules (GFR) 2017 and Department of Expenditure procurement manuals govern central procurement notices, corrigenda, and pre-bid clarifications. Specific tender conditions control.',
    amendmentRule:
      'Pre-bid clarifications that materially alter specifications or dates must be published as formal corrigenda on the same portal with sufficient notice before closing.',
    terminology: {
      notice: 'NIT / GeM Bid Document',
      amendment: 'Corrigendum / ATC Amendment',
      clarification: 'Pre-Bid Representation Reply',
      outcome: 'Contract Award / Bid Result',
    },
    verifyChecklist: [
      'Check GeM/CPPP bid page for latest numbered Corrigendum and ATC (Additional Terms & Conditions) revisions.',
      'Confirm whether pre-bid replies were formally incorporated via corrigendum rather than minutes alone.',
      'Verify any exemption, fee, or deadline directly in the downloaded official tender PDF.',
    ],
  },
  {
    id: 'karnataka-kppp',
    name: 'Karnataka (KPPP Portal)',
    shortName: 'Karnataka (KPPP)',
    ruleVersion: 'KTPP-Ref-v1.4',
    effectiveDate: '2000-01-01',
    lastVerifiedDate: '2026-11-20',
    sourceTitle: 'Karnataka Public Procurement Portal (KPPP)',
    sourceUrl: 'https://kppp.karnataka.gov.in/',
    secondarySourceTitle: 'Centre for e-Governance Karnataka',
    secondarySourceUrl: 'https://eproc.karnataka.gov.in/',
    frameworkNote:
      'Karnataka Transparency in Public Procurements (KTPP) Act context applies to state entities using KPPP. Department-specific addenda and statutory amendments may apply.',
    amendmentRule:
      'Clarifications and addenda issued by the Tender Inviting Authority (TIA) are published on KPPP; check extension notices when substantial edits occur near the closing date.',
    terminology: {
      notice: 'Tender Notification (IFT)',
      amendment: 'Addendum / Corrigendum',
      clarification: 'Pre-Bid Query Response',
      outcome: 'Tender Evaluation & Award Summary',
    },
    verifyChecklist: [
      'Match the active IFT / Tender ID on KPPP with all numbered Addenda.',
      'Confirm whether revised closing dates appear in both the portal header and uploaded PDF.',
      'Check official TIA enquiry channel listed in the notice for unresolved discrepancies.',
    ],
  },
  {
    id: 'maharashtra-mahatenders',
    name: 'Maharashtra (MahaTenders)',
    shortName: 'Maharashtra (MahaTenders)',
    ruleVersion: 'MH-eProc-Ref-v1.2',
    effectiveDate: '2019-04-01',
    lastVerifiedDate: '2026-08-10',
    sourceTitle: 'Government of Maharashtra e-Procurement Portal (MahaTenders)',
    sourceUrl: 'https://mahatenders.gov.in/nicgep/app',
    secondarySourceTitle: 'Central NIC GePNIC Reference',
    secondarySourceUrl: 'https://eprocure.gov.in/eprocure/app',
    frameworkNote:
      'State departments and urban local bodies publish notices and corrigenda on MahaTenders alongside applicable state procurement resolutions. Verify current GRs on official state portals.',
    amendmentRule:
      'Date extensions and specification updates are tracked as Corrigendum records under the same Tender ID; revised BOQ workbooks supersede earlier uploads.',
    terminology: {
      notice: 'e-Tender Notice (NIT)',
      amendment: 'Corrigendum (Date / Technical / BOQ)',
      clarification: 'Pre-Bid Minutes & Clarifications',
      outcome: 'AOC (Award of Contract)',
    },
    verifyChecklist: [
      'Review MahaTenders Corrigendum List in chronological order (Date, Technical, BOQ).',
      'Compare uploaded BOQ version name against the original NIT package.',
      'Confirm current state Government Resolutions (GRs) if citing older rule references.',
    ],
  },
  {
    id: 'tamil-nadu-tntenders',
    name: 'Tamil Nadu (TNTenders)',
    shortName: 'Tamil Nadu (TNTenders)',
    ruleVersion: 'TNTT-Ref-v1.3',
    effectiveDate: '2000-10-01',
    lastVerifiedDate: '2026-12-05',
    sourceTitle: 'Tamil Nadu e-Procurement System (TNTenders)',
    sourceUrl: 'https://tntenders.gov.in/nicgep/app',
    secondarySourceTitle: 'Government of Tamil Nadu Portal',
    secondarySourceUrl: 'https://www.tn.gov.in/',
    frameworkNote:
      'Guided by the Tamil Nadu Transparency in Tenders Act framework and state department circulars. Individual procuring entities may publish supplementary local conditions.',
    amendmentRule:
      'Official addenda and cancellation/re-tender notices are published under the tender reference; verify the latest published addendum and re-invite reference number.',
    terminology: {
      notice: 'Notice Inviting Tender (NIT)',
      amendment: 'Addendum / Corrigendum Notice',
      clarification: 'Pre-Bid Clarification Statement',
      outcome: 'Award / Cancellation & Re-Tender Notice',
    },
    verifyChecklist: [
      'Verify whether a tender marked closed was awarded, kept under evaluation, or cancelled/re-invited.',
      'Cross-check publication dates of pre-bid minutes against subsequent addendum PDFs.',
      'Confirm fee/exemption terms exclusively from the current official tender document.',
    ],
  },
]);

/**
 * Sample illustrative reference records demonstrating official disclosures, version diffs,
 * dependencies, stale/conflict flags, and undisclosed-field honesty.
 * Every record points to real government portals and avoids fabricating personal contacts,
 * fees, or outcomes.
 */
export const SAMPLE_TENDER_RECORDS = Object.freeze([
  {
    id: 'union-solar-inverters-2026',
    tenderRefNumber: 'GEM/2026/B/581902',
    title: 'Solar Hybrid Inverters for Primary Health Clinics (Illustrative Reference)',
    category: 'Goods',
    jurisdictionId: 'union-gem-cppp',
    jurisdictionLabel: 'Union / Central Government (GeM & CPPP)',
    authorityName: 'Central Renewable Energy Procuring Division',
    authorityOwnership: {
      entityRole: 'Tender Inviting Authority (Central)',
      department: 'Renewable Energy & Rural Health Infrastructure Wing',
      enquiryChannel: 'Official portal representation module (verify contact in active NIT PDF)',
    },
    processStage: 'amendment_corrigendum',
    isIllustrativeExample: true,
    tier: 'official',
    sourceTitle: 'Government e-Marketplace (GeM) — Official Portal',
    sourceUrl: 'https://gem.gov.in/',
    effectiveDate: '2026-10-15',
    publishedDate: '2026-10-15',
    lastVerifiedDate: '2026-12-10',
    closingDateText: '2026-11-28 (check portal for active revision)',
    feeDisclosure: 'Not disclosed in summary — verify exact fee/exemption in official tender PDF',
    eligibilitySummary: 'Verify mandatory certifications and exemptions directly in the active bid document.',
    outcomeDisclosure: 'Pending official portal publication — do not assume award status.',
    supersededById: null,
    supersedesIds: [],
    dependencies: [
      {
        id: 'dep-u1',
        fromRef: 'Corrigendum v2',
        toRef: 'Pre-Bid Clarification #1',
        relation: 'supersedes',
        summary: 'Corrigendum v2 formally incorporates enclosure rating and warranty phrasing raised in Pre-Bid Clarification #1.',
      },
      {
        id: 'dep-u2',
        fromRef: 'Corrigendum v2',
        toRef: 'Submission Checklist Item: Compliance Sheet',
        relation: 'requires_recheck',
        summary: 'Re-verify technical compliance sheet matches revised enclosure standard before citing.',
      },
    ],
    clarifications: [
      {
        id: 'clr-u1',
        ref: 'PBQ-2026-01',
        tier: 'official',
        publishedDate: '2026-10-24',
        lastVerifiedDate: '2026-12-10',
        topic: 'Outdoor enclosure ingress protection rating',
        questionSummary: 'Request for confirmation of enclosure protection rating for coastal/rural clinic sites.',
        officialResponse: 'Authority indicated revised IP65 requirement to be reflected in upcoming corrigendum.',
        linkedAmendmentId: 'amd-u2',
        sourceTitle: 'GeM Pre-Bid Clarification Summary',
        sourceUrl: 'https://gem.gov.in/',
      },
    ],
    amendments: [
      {
        id: 'amd-u1',
        versionNumber: 1,
        ref: 'NIT v1 (Baseline)',
        changeType: 'original_notice',
        effectiveDate: '2026-10-15',
        publishedDate: '2026-10-15',
        lastVerifiedDate: '2026-12-10',
        sourceTitle: 'GeM Initial Bid Notice',
        sourceUrl: 'https://gem.gov.in/',
        summary: 'Initial published tender notice baseline.',
        changes: [
          {
            field: 'Enclosure IP Rating',
            before: '—',
            after: 'IP54 (baseline draft notice)',
            isConflicting: false,
            conflictNote: '',
          },
          {
            field: 'Onsite Warranty',
            before: '—',
            after: 'Not explicitly clarified in summary',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
      {
        id: 'amd-u2',
        versionNumber: 2,
        ref: 'Corrigendum v2',
        changeType: 'specification_revision',
        effectiveDate: '2026-10-26',
        publishedDate: '2026-10-26',
        lastVerifiedDate: '2026-12-10',
        sourceTitle: 'GeM Corrigendum Notice Reference',
        sourceUrl: 'https://gem.gov.in/',
        summary: 'Formal specification update following pre-bid representation.',
        changes: [
          {
            field: 'Enclosure IP Rating',
            before: 'IP54 (baseline draft notice)',
            after: 'IP65 for outdoor enclosure',
            isConflicting: false,
            conflictNote: '',
          },
          {
            field: 'Onsite Warranty',
            before: 'Not explicitly clarified in summary',
            after: '5 years onsite (verify full terms in official corrigendum PDF)',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
    ],
    milestones: [
      {
        id: 'ms-u1',
        label: 'Locate active notice and rule version on GeM portal',
        dueHint: 'Before referencing clauses',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-u2',
        label: 'Compare Corrigendum v2 wording against baseline NIT v1',
        dueHint: 'After corrigendum publication',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-u3',
        label: 'Verify fee, EMD exemption, and closing date directly in downloaded PDF',
        dueHint: 'Before submission window closes',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-u4',
        label: 'Record official Contract Award or cancellation disclosure when published',
        dueHint: 'Post-evaluation',
        required: false,
        defaultDone: false,
      },
    ],
  },
  {
    id: 'ka-chlorine-dosing-2026',
    tenderRefNumber: 'KPPP/PWD/2026/9041',
    title: 'Rural Water Testing & Chlorine Dosing Kits (Conflict Flag Example)',
    category: 'Works',
    jurisdictionId: 'karnataka-kppp',
    jurisdictionLabel: 'Karnataka (KPPP Portal)',
    authorityName: 'State Public Works / Rural Water Division',
    authorityOwnership: {
      entityRole: 'Tender Inviting Authority (State)',
      department: 'Public Works & Rural Drinking Water Wing',
      enquiryChannel: 'Official KPPP enquiry section (do not share personal credentials)',
    },
    processStage: 'bid_submission_window',
    isIllustrativeExample: true,
    tier: 'official',
    sourceTitle: 'Karnataka Public Procurement Portal (KPPP)',
    sourceUrl: 'https://kppp.karnataka.gov.in/',
    effectiveDate: '2026-10-20',
    publishedDate: '2026-10-20',
    lastVerifiedDate: '2026-12-02',
    closingDateText: 'CONFLICT — Portal header shows 2026-11-30; Addendum draft mentions 2026-12-07',
    feeDisclosure: 'Not disclosed in summary — verify in official KPPP tender document',
    eligibilitySummary: 'Verify technical qualification terms directly in official IFT package.',
    outcomeDisclosure: 'Not disclosed — verify active evaluation status on KPPP.',
    supersededById: null,
    supersedesIds: [],
    dependencies: [
      {
        id: 'dep-k1',
        fromRef: 'Addendum v2',
        toRef: 'Portal Header Closing Date',
        relation: 'conflict',
        summary: 'Closing date listed in Addendum v2 conflicts with the baseline portal snapshot. Obtain authority confirmation.',
      },
    ],
    clarifications: [
      {
        id: 'clr-k1',
        ref: 'KPPP-Q-04',
        tier: 'official',
        publishedDate: '2026-11-05',
        lastVerifiedDate: '2026-12-02',
        topic: 'Submission deadline extension request',
        questionSummary: 'Multiple queries requested additional days to review revised lab testing annexure.',
        officialResponse: 'Extension under review — verify signed Addendum upload on KPPP before relying on a new date.',
        linkedAmendmentId: 'amd-k2',
        sourceTitle: 'KPPP Pre-Bid Clarification Log',
        sourceUrl: 'https://kppp.karnataka.gov.in/',
      },
    ],
    amendments: [
      {
        id: 'amd-k1',
        versionNumber: 1,
        ref: 'IFT v1 (Baseline)',
        changeType: 'original_notice',
        effectiveDate: '2026-10-20',
        publishedDate: '2026-10-20',
        lastVerifiedDate: '2026-12-02',
        sourceTitle: 'KPPP Original Tender Notification',
        sourceUrl: 'https://kppp.karnataka.gov.in/',
        summary: 'Original notification published on KPPP.',
        changes: [
          {
            field: 'Closing Date',
            before: '—',
            after: '2026-11-30 (baseline)',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
      {
        id: 'amd-k2',
        versionNumber: 2,
        ref: 'Addendum v2',
        changeType: 'date_conflict',
        effectiveDate: '2026-11-18',
        publishedDate: '2026-11-18',
        lastVerifiedDate: '2026-12-02',
        sourceTitle: 'KPPP Addendum Reference',
        sourceUrl: 'https://kppp.karnataka.gov.in/',
        summary: 'Addendum annexure text cites revised date not yet reconciled with baseline portal header.',
        changes: [
          {
            field: 'Closing Date',
            before: '2026-11-30 (portal header snapshot)',
            after: '2026-12-07 (addendum text)',
            isConflicting: true,
            conflictNote: 'Unreconciled deadline mismatch between portal header and addendum text — verify directly with TIA.',
          },
        ],
      },
    ],
    milestones: [
      {
        id: 'ms-k1',
        label: 'Flag conflicting closing dates and check signed Addendum PDF on KPPP',
        dueHint: 'Immediate priority',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-k2',
        label: 'Log official enquiry acknowledgement if discrepancy persists',
        dueHint: 'Before earliest listed date',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-k3',
        label: 'Submit a correction report in this workspace once reconciled',
        dueHint: 'After authority update',
        required: false,
        defaultDone: false,
      },
    ],
  },
  {
    id: 'mh-street-drain-desilting-2026',
    tenderRefNumber: 'MH/ULB/2026/4418',
    title: 'Municipal Storm-Water Drain Desilting Notice (Stale Data Example)',
    category: 'Services',
    jurisdictionId: 'maharashtra-mahatenders',
    jurisdictionLabel: 'Maharashtra (MahaTenders)',
    authorityName: 'Urban Local Body Engineering Department',
    authorityOwnership: {
      entityRole: 'Procuring Local Body',
      department: 'Storm-Water & Sanitation Works Desk',
      enquiryChannel: 'Verify active office desk & portal tender ID on MahaTenders',
    },
    processStage: 'technical_evaluation',
    isIllustrativeExample: true,
    tier: 'official',
    sourceTitle: 'Maharashtra e-Procurement Portal (MahaTenders)',
    sourceUrl: 'https://mahatenders.gov.in/nicgep/app',
    effectiveDate: '2026-07-02',
    publishedDate: '2026-07-02',
    lastVerifiedDate: '2026-08-12',
    closingDateText: 'Not re-verified since 2026-08-12 — check MahaTenders for current status',
    feeDisclosure: 'Not disclosed — verify directly on MahaTenders',
    eligibilitySummary: 'Not mirrored here — read full NIT conditions on MahaTenders.',
    outcomeDisclosure: 'Not verified — record is stale (> 90 days since last verification).',
    supersededById: null,
    supersedesIds: [],
    dependencies: [
      {
        id: 'dep-m1',
        fromRef: 'Corrigendum v2 (BOQ)',
        toRef: 'NIT v1 BOQ Sheet',
        relation: 'supersedes',
        summary: 'Revised BOQ annexure supersedes initial uploaded template; verify file timestamp directly on MahaTenders.',
      },
    ],
    clarifications: [],
    amendments: [
      {
        id: 'amd-m1',
        versionNumber: 1,
        ref: 'NIT v1 (Baseline)',
        changeType: 'original_notice',
        effectiveDate: '2026-07-02',
        publishedDate: '2026-07-02',
        lastVerifiedDate: '2026-08-12',
        sourceTitle: 'MahaTenders Original NIT',
        sourceUrl: 'https://mahatenders.gov.in/nicgep/app',
        summary: 'Initial published notice (requires fresh verification).',
        changes: [
          {
            field: 'BOQ Schedule',
            before: '—',
            after: 'Initial BOQ v1 workbook',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
      {
        id: 'amd-m2',
        versionNumber: 2,
        ref: 'Corrigendum v2 (BOQ)',
        changeType: 'boq_revision',
        effectiveDate: '2026-07-19',
        publishedDate: '2026-07-19',
        lastVerifiedDate: '2026-08-12',
        sourceTitle: 'MahaTenders BOQ Corrigendum',
        sourceUrl: 'https://mahatenders.gov.in/nicgep/app',
        summary: 'Revised BOQ uploaded — last verified over 90 days ago.',
        changes: [
          {
            field: 'BOQ Schedule',
            before: 'Initial BOQ v1 workbook',
            after: 'Revised BOQ v2 workbook (re-check portal for newer versions)',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
    ],
    milestones: [
      {
        id: 'ms-m1',
        label: 'Re-verify current tender status on MahaTenders (record is > 90 days old)',
        dueHint: 'Before citing or sharing',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-m2',
        label: 'Check whether Award of Contract (AOC) or cancellation notice was posted',
        dueHint: 'Post-technical evaluation',
        required: true,
        defaultDone: false,
      },
    ],
  },
  {
    id: 'tn-bus-shelter-maintenance-2026',
    tenderRefNumber: 'TN/TRANS/2026/1190',
    title: 'Accessible Bus Shelter Repair & Lighting (Cancelled / Re-invited Example)',
    category: 'Works',
    jurisdictionId: 'tamil-nadu-tntenders',
    jurisdictionLabel: 'Tamil Nadu (TNTenders)',
    authorityName: 'Municipal Transport Infrastructure Wing',
    authorityOwnership: {
      entityRole: 'Tender Inviting Authority (State / Local)',
      department: 'Public Transport Amenities & Civil Wing',
      enquiryChannel: 'Official TNTenders portal listing (no personal contacts published)',
    },
    processStage: 'cancelled_or_reinvited',
    isIllustrativeExample: true,
    tier: 'official',
    sourceTitle: 'Tamil Nadu e-Procurement System (TNTenders)',
    sourceUrl: 'https://tntenders.gov.in/nicgep/app',
    effectiveDate: '2026-09-10',
    publishedDate: '2026-09-10',
    lastVerifiedDate: '2026-12-12',
    closingDateText: 'Closed — check replacement notice reference on TNTenders',
    feeDisclosure: 'Not disclosed — verify fresh NIT on TNTenders',
    eligibilitySummary: 'Not carried over automatically — verify replacement tender conditions independently.',
    outcomeDisclosure: 'Prior notice cancelled; verify official re-tender reference number directly on portal.',
    supersededById: 'union-solar-inverters-2026',
    supersedesIds: [],
    dependencies: [
      {
        id: 'dep-t1',
        fromRef: 'Cancellation Notice v2',
        toRef: 'NIT v1',
        relation: 'supersedes',
        summary: 'Withdrawal/cancellation notice closes the earlier NIT trail; any re-invited tender starts a fresh versioned record.',
      },
    ],
    clarifications: [
      {
        id: 'clr-t1',
        ref: 'TN-Q-02',
        tier: 'official',
        publishedDate: '2026-09-22',
        lastVerifiedDate: '2026-12-12',
        topic: 'Accessibility ramp and tactile paving scope',
        questionSummary: 'Query asked whether kerb ramps were part of the civil package or separate municipal work.',
        officialResponse: 'Deferred to revised scope in re-invited tender — verify updated official PDF.',
        linkedAmendmentId: 'amd-t2',
        sourceTitle: 'TNTenders Clarification Record',
        sourceUrl: 'https://tntenders.gov.in/nicgep/app',
      },
    ],
    amendments: [
      {
        id: 'amd-t1',
        versionNumber: 1,
        ref: 'NIT v1 (Baseline)',
        changeType: 'original_notice',
        effectiveDate: '2026-09-10',
        publishedDate: '2026-09-10',
        lastVerifiedDate: '2026-12-12',
        sourceTitle: 'TNTenders Original NIT',
        sourceUrl: 'https://tntenders.gov.in/nicgep/app',
        summary: 'Original bus shelter maintenance notice.',
        changes: [
          {
            field: 'Notice Status',
            before: '—',
            after: 'Open for pre-bid clarification',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
      {
        id: 'amd-t2',
        versionNumber: 2,
        ref: 'Cancellation Notice v2',
        changeType: 'cancellation',
        effectiveDate: '2026-10-08',
        publishedDate: '2026-10-08',
        lastVerifiedDate: '2026-12-12',
        sourceTitle: 'TNTenders Cancellation Notice',
        sourceUrl: 'https://tntenders.gov.in/nicgep/app',
        summary: 'Tender withdrawn pending consolidated accessibility scope revision.',
        changes: [
          {
            field: 'Notice Status',
            before: 'Open for pre-bid clarification',
            after: 'Cancelled — check official portal for re-invited NIT',
            isConflicting: false,
            conflictNote: '',
          },
        ],
      },
    ],
    milestones: [
      {
        id: 'ms-t1',
        label: 'Confirm cancellation notice reason directly in official PDF',
        dueHint: 'Before referencing past scope',
        required: true,
        defaultDone: false,
      },
      {
        id: 'ms-t2',
        label: 'Search TNTenders for newly issued replacement notice reference',
        dueHint: 'Follow-up monitoring',
        required: false,
        defaultDone: false,
      },
    ],
  },
]);

/**
 * Default unverified observation seed clearly separated from official disclosures.
 */
export const SAMPLE_OBSERVATIONS = Object.freeze([
  {
    id: 'obs-seed-1',
    tenderId: 'ka-chlorine-dosing-2026',
    tier: 'observation',
    status: 'unverified',
    submittedDate: '2026-12-03',
    category: 'date_discrepancy',
    summary:
      'Resident observer noted the addendum annexure text appeared to mention a later closing date than the portal summary header. Pending official confirmation.',
    referenceUrl: '',
  },
]);

export const CORRECTION_TYPES = Object.freeze([
  { id: 'stale_data', label: 'Stale verification date / outdated status' },
  { id: 'conflicting_dates', label: 'Conflicting deadline or clause across versions' },
  { id: 'broken_url', label: 'Broken or redirected official source URL' },
  { id: 'transcription_error', label: 'Possible transcription discrepancy vs official PDF' },
  { id: 'missing_corrigendum', label: 'New official corrigendum or cancellation published' },
]);
