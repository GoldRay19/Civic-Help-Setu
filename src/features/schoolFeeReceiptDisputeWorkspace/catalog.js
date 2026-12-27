/**
 * @file catalog.js
 * @description Structured, jurisdiction-isolated authority profiles, versioned
 * published fee order records, plain-language glossary, checklists, and strictly
 * fictional sample scenarios (#6094). Reuses STATE_SCHOOL_FEE_REGULATORS and
 * STANDARD_FEE_HEADS from src/data/schoolFeeRegulatoryData.js.
 */

import {
  STATE_SCHOOL_FEE_REGULATORS,
  STANDARD_FEE_HEADS,
} from '../../data/schoolFeeRegulatoryData.js';

export const DEFAULT_REFERENCE_DATE = '2026-12-27';
export const STALE_AFTER_DAYS = 180;

export const VERIFICATION_STATUS_META = Object.freeze({
  verified_official: {
    label: 'Verified official reference',
    tone: 'ok',
    description: 'Cross-checked against a published HTTPS official portal source within the freshness window.',
  },
  stale: {
    label: 'Stale — needs re-verification',
    tone: 'warn',
    description: 'Source has passed the freshness review threshold and may have been amended.',
  },
  superseded: {
    label: 'Superseded by newer order',
    tone: 'muted',
    description: 'Preserved for version history; use the newer active order unless comparing a past billing period.',
  },
  conflicting: {
    label: 'Conflicting circulars flagged',
    tone: 'danger',
    description: 'Two published or cited circulars disagree on amounts or effective dates. Review both before citing.',
  },
  incomplete: {
    label: 'Incomplete extract',
    tone: 'warn',
    description: 'One or more annexure pages or fee heads are missing from the referenced extract.',
  },
  unavailable: {
    label: 'Source temporarily unavailable',
    tone: 'warn',
    description: 'Official link could not be fetched or confirmed at the last verification attempt.',
  },
  unverified: {
    label: 'Unverified / user-submitted',
    tone: 'muted',
    description: 'Entered by a resident or contributor; pending reviewer confirmation against an official source.',
  },
});

export const EVIDENCE_CHECKLIST_BY_JURISDICTION = Object.freeze({
  'IN-UP': [
    {
      id: 'up-receipt',
      label: 'Itemized fee receipt showing academic year, quarter, and individual fee heads',
      required: true,
      guidance: 'Redact student identity numbers before sharing publicly.',
      sourceTag: 'UP Fee Regulation Act, 2018 (reference)',
    },
    {
      id: 'up-circular',
      label: 'School published annual fee schedule / circular for the billing year',
      required: true,
      guidance: 'Check whether the circular lists the prior-year baseline for CPI + 5% comparison.',
      sourceTag: 'UP DFRC reference guidance',
    },
    {
      id: 'up-vendor-notice',
      label: 'Written notice or slip if specific book/uniform vendors were mandated',
      required: false,
      guidance: 'Optional; relevant only if complaining about forced vendor tie-ins.',
      sourceTag: 'UP Fee Regulation Act, 2018 (reference)',
    },
    {
      id: 'up-principal-memo',
      label: 'Copy/acknowledgement of prior written clarification request to school management',
      required: true,
      guidance: 'Keep dated proof of sending before escalating to the District Fee Regulatory Committee.',
      sourceTag: 'General civic preparation guidance',
    },
    {
      id: 'up-prior-receipt',
      label: 'Prior academic year fee receipt for hike percentage comparison',
      required: false,
      guidance: 'Helps illustrate year-on-year changes across identical fee heads.',
      sourceTag: 'General civic preparation guidance',
    },
  ],
  'IN-MH': [
    {
      id: 'mh-receipt',
      label: 'Fee receipt showing separate tuition, term, and optional activity heads',
      required: true,
      guidance: 'Mask personal details; keep only head names, billing period, and amounts.',
      sourceTag: 'MH Fee Regulation Act, 2011 (reference)',
    },
    {
      id: 'mh-epta-minutes',
      label: 'Executive Parent-Teacher Association (EPTA) fee approval minutes or notice',
      required: true,
      guidance: 'Confirm whether fee revision falls within the two-year cycle.',
      sourceTag: 'MH Divisional FRC reference guidance',
    },
    {
      id: 'mh-gb-consent',
      label: 'Notice showing whether 76% general body consent threshold applied',
      required: false,
      guidance: 'Optional; relevant if proposed increase exceeds approved slab rules.',
      sourceTag: 'MH Fee Regulation Act, 2011 (reference)',
    },
    {
      id: 'mh-audit-summary',
      label: 'Published audited accounts summary or portal disclosure reference',
      required: false,
      guidance: 'Include URL or notice date if unavailable from school office.',
      sourceTag: 'General civic preparation guidance',
    },
    {
      id: 'mh-principal-memo',
      label: 'Dated clarification request submitted to School Management / EPTA',
      required: true,
      guidance: 'User-entered record; keep acknowledgement number privately.',
      sourceTag: 'General civic preparation guidance',
    },
  ],
  'IN-DL': [
    {
      id: 'dl-receipt',
      label: 'Quarter/monthly fee receipt listing tuition, development, and lab charges',
      required: true,
      guidance: 'Verify whether caution money or admission charges appear separately.',
      sourceTag: 'DSEAR 1973 / DoE reference',
    },
    {
      id: 'dl-doe-order',
      label: 'Applicable Directorate of Education (DoE) fee order or land-clause notice',
      required: true,
      guidance: 'Land-allotted private unaided schools follow separate prior-sanction rules.',
      sourceTag: 'DoE GNCTD reference guidance',
    },
    {
      id: 'dl-land-status',
      label: 'Published record confirming whether school operates on DDA-allotted land',
      required: false,
      guidance: 'Do not assume land status; check published DoE records or mark unverified.',
      sourceTag: 'General civic preparation guidance',
    },
    {
      id: 'dl-principal-memo',
      label: 'Written query to Principal requesting circular authority for revised heads',
      required: true,
      guidance: 'Retain copy and date stamp privately before contacting DoE Fee Scrutiny Cell.',
      sourceTag: 'General civic preparation guidance',
    },
  ],
  'IN-TN': [
    {
      id: 'tn-receipt',
      label: 'Itemized school fee receipt for the disputed term',
      required: true,
      guidance: 'Separate mandatory tuition/term items from optional transport or hostel charges.',
      sourceTag: 'General civic preparation guidance',
    },
    {
      id: 'tn-committee-order',
      label: 'Applicable Private Schools Fee Determination Committee order copy',
      required: true,
      guidance: 'Confirm effective academic years on the order; older orders may be superseded.',
      sourceTag: 'TN Committee reference (verify current URL)',
    },
    {
      id: 'tn-principal-memo',
      label: 'Dated clarification request sent to school office',
      required: true,
      guidance: 'Always confirm current grievance contact on the official state portal.',
      sourceTag: 'General civic preparation guidance',
    },
  ],
});

const EXTRA_JURISDICTIONS = [
  {
    state: 'IN-TN',
    stateName: 'Tamil Nadu',
    level: 'state',
    actName: 'Tamil Nadu Schools (Regulation of Collection of Fee) Act, 2009',
    committeeName: 'Private Schools Fee Determination Committee (PSFDC)',
    chairperson: 'Unverified / check current official appointment notice',
    keyRules: [
      'Fee orders are typically issued per school for defined academic-year cycles; confirm the active cycle directly on the official portal.',
      'Do not combine rules from UP, Maharashtra, or Delhi with Tamil Nadu committee orders.',
    ],
    complaintPortalUrl: 'https://tnschools.gov.in/',
    appealAuthority: 'Verify current appellate/review authority on the official department portal',
    lastVerified: '2026-04-02',
    verificationStatus: 'stale',
  },
];

const REGULATOR_ENRICHMENT = {
  'IN-UP': {
    level: 'state_district',
    lastVerified: '2026-10-15',
    verificationStatus: 'verified_official',
  },
  'IN-MH': {
    level: 'state_divisional',
    lastVerified: '2026-09-20',
    verificationStatus: 'verified_official',
  },
  'IN-DL': {
    level: 'nct_directorate',
    lastVerified: '2026-11-05',
    verificationStatus: 'verified_official',
  },
};

export const AUTHORITY_PROFILES = Object.freeze([
  ...STATE_SCHOOL_FEE_REGULATORS.map((reg) => ({
    ...reg,
    ...(REGULATOR_ENRICHMENT[reg.state] || {
      level: 'state',
      lastVerified: '2026-05-01',
      verificationStatus: 'unverified',
    }),
    sourceType: 'statutory_reference',
    standardHeads: STANDARD_FEE_HEADS,
  })),
  ...EXTRA_JURISDICTIONS.map((reg) => ({
    ...reg,
    sourceType: 'statutory_reference',
    standardHeads: STANDARD_FEE_HEADS,
  })),
]);

export const INITIAL_FEE_ORDERS = Object.freeze([
  {
    id: 'ord-up-2025-v1',
    orderNumber: 'UP-DFRC/SAMPLE/2025-26/01',
    title: 'Sample District Fee Schedule Baseline — AY 2025–26 (Superseded)',
    issuingAuthority: 'District Fee Regulatory Committee (DFRC) — Sample Reference',
    jurisdiction: 'IN-UP',
    jurisdictionLevel: 'district',
    academicYear: '2025-26',
    schoolCategory: 'Private Unaided Secondary (Illustrative)',
    sourceUrl: 'https://madhyamikshiksha.upsdc.gov.in/',
    publishedDate: '2025-03-10',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2026-03-31',
    lastVerified: '2025-05-12',
    verificationStatus: 'superseded',
    version: '1.0',
    supersedesId: null,
    conflictingWithId: null,
    missingPages: [],
    isSyntheticExample: true,
    origin: 'official_reference_sample',
    notes: 'Preserved for historical comparison against AY 2025–26 receipts only. Replaced by v2.0 for AY 2026–27.',
    lineItems: [
      { headName: 'Tuition Fee', amountINR: 15000, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Computer & Science Laboratory Fee', amountINR: 2000, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Library Fee', amountINR: 600, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Examination Fee', amountINR: 900, billingCycle: 'quarterly', mandatory: true },
    ],
    amendmentHistory: [
      {
        date: '2025-03-10',
        version: '1.0',
        summary: 'Illustrative baseline schedule recorded for historical comparison.',
        actorRole: 'maintainer',
      },
      {
        date: '2026-03-20',
        version: '1.1',
        summary: 'Marked superseded when AY 2026–27 sample order was published.',
        actorRole: 'maintainer',
      },
    ],
  },
  {
    id: 'ord-up-2026-v2',
    orderNumber: 'UP-DFRC/SAMPLE/2026-27/04',
    title: 'Sample District Fee Schedule — AY 2026–27 (Active Reference)',
    issuingAuthority: 'District Fee Regulatory Committee (DFRC) — Sample Reference',
    jurisdiction: 'IN-UP',
    jurisdictionLevel: 'district',
    academicYear: '2026-27',
    schoolCategory: 'Private Unaided Secondary (Illustrative)',
    sourceUrl: 'https://madhyamikshiksha.upsdc.gov.in/',
    publishedDate: '2026-03-20',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    lastVerified: '2026-10-15',
    verificationStatus: 'verified_official',
    version: '2.0',
    supersedesId: 'ord-up-2025-v1',
    conflictingWithId: null,
    missingPages: [],
    isSyntheticExample: true,
    origin: 'official_reference_sample',
    notes: 'Illustrative structured sample linked to the official UP portal for workflow demonstration. Verify your exact school order locally.',
    lineItems: [
      { headName: 'Tuition Fee', amountINR: 16200, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Computer & Science Laboratory Fee', amountINR: 2100, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Library Fee', amountINR: 650, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Examination Fee', amountINR: 950, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Transportation Fee (Optional)', amountINR: 3000, billingCycle: 'quarterly', mandatory: false },
    ],
    amendmentHistory: [
      {
        date: '2026-03-20',
        version: '2.0',
        summary: 'Illustrative AY 2026–27 update superseding UP-DFRC/SAMPLE/2025-26/01.',
        actorRole: 'maintainer',
      },
    ],
  },
  {
    id: 'ord-mh-2026-a',
    orderNumber: 'MH-DFRC/SAMPLE/2026/11A',
    title: 'Sample Divisional Fee Order (Primary Extract — Conflict Flagged)',
    issuingAuthority: 'Divisional Fee Regulatory Committee (DFRC) — Sample Reference',
    jurisdiction: 'IN-MH',
    jurisdictionLevel: 'divisional',
    academicYear: '2026-27',
    schoolCategory: 'Private Unaided Primary/Middle (Illustrative)',
    sourceUrl: 'https://education.maharashtra.gov.in/',
    publishedDate: '2026-04-08',
    effectiveFrom: '2026-06-01',
    effectiveTo: '2028-05-31',
    lastVerified: '2026-09-20',
    verificationStatus: 'conflicting',
    version: '1.0',
    supersedesId: null,
    conflictingWithId: 'ord-mh-2026-b',
    missingPages: ['Annexure II (Page 5)'],
    isSyntheticExample: true,
    origin: 'official_reference_sample',
    notes: 'Conflicts with MH-DFRC/SAMPLE/2026/11B on Tuition Fee slab. Do not assume either figure applies until the issuing office confirms.',
    lineItems: [
      { headName: 'Tuition Fee', amountINR: 12000, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Sports & Extracurricular Activities Fee', amountINR: 1200, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Development Fund', amountINR: 1000, billingCycle: 'quarterly', mandatory: false },
    ],
    amendmentHistory: [
      {
        date: '2026-04-08',
        version: '1.0',
        summary: 'Illustrative extract logged; Annexure II missing.',
        actorRole: 'maintainer',
      },
      {
        date: '2026-09-20',
        version: '1.0-conflict',
        summary: 'Flagged as conflicting with MH-DFRC/SAMPLE/2026/11B.',
        actorRole: 'reviewer',
      },
    ],
  },
  {
    id: 'ord-mh-2026-b',
    orderNumber: 'MH-DFRC/SAMPLE/2026/11B',
    title: 'Sample Divisional Corrigendum Circular (Conflict Flagged)',
    issuingAuthority: 'Divisional Fee Regulatory Committee (DFRC) — Sample Reference',
    jurisdiction: 'IN-MH',
    jurisdictionLevel: 'divisional',
    academicYear: '2026-27',
    schoolCategory: 'Private Unaided Primary/Middle (Illustrative)',
    sourceUrl: 'https://education.maharashtra.gov.in/',
    publishedDate: '2026-05-02',
    effectiveFrom: '2026-06-01',
    effectiveTo: '2028-05-31',
    lastVerified: '2026-09-20',
    verificationStatus: 'conflicting',
    version: '1.1',
    supersedesId: null,
    conflictingWithId: 'ord-mh-2026-a',
    missingPages: [],
    isSyntheticExample: true,
    origin: 'official_reference_sample',
    notes: 'Corrigendum cites different Tuition Fee slab without explicitly revoking 11A. Preserved side-by-side for review.',
    lineItems: [
      { headName: 'Tuition Fee', amountINR: 13200, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Sports & Extracurricular Activities Fee', amountINR: 1200, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Development Fund', amountINR: 1000, billingCycle: 'quarterly', mandatory: false },
    ],
    amendmentHistory: [
      {
        date: '2026-05-02',
        version: '1.1',
        summary: 'Illustrative corrigendum recorded alongside 11A for side-by-side conflict review.',
        actorRole: 'maintainer',
      },
    ],
  },
  {
    id: 'ord-dl-2026-v1',
    orderNumber: 'DL-DOE/SAMPLE/2026-27/09',
    title: 'Sample Directorate Fee Scrutiny Order — Land-Allotted Schools',
    issuingAuthority: 'Directorate of Education (DoE), GNCTD — Sample Reference',
    jurisdiction: 'IN-DL',
    jurisdictionLevel: 'nct_directorate',
    academicYear: '2026-27',
    schoolCategory: 'Private Unaided on DDA Land (Illustrative)',
    sourceUrl: 'https://edudel.nic.in/',
    publishedDate: '2026-04-18',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    lastVerified: '2026-11-05',
    verificationStatus: 'verified_official',
    version: '1.0',
    supersedesId: null,
    conflictingWithId: null,
    missingPages: [],
    isSyntheticExample: true,
    origin: 'official_reference_sample',
    notes: 'Illustrative reference only. Prior DoE audit sanction applies to eligible land-allotted schools; verify school status directly.',
    lineItems: [
      { headName: 'Tuition Fee', amountINR: 11500, billingCycle: 'quarterly', mandatory: true },
      { headName: 'Annual Registration / Admission Fee', amountINR: 200, billingCycle: 'one_time', mandatory: true },
      { headName: 'Development Fund', amountINR: 1500, billingCycle: 'quarterly', mandatory: false },
      { headName: 'Library Fee', amountINR: 400, billingCycle: 'quarterly', mandatory: true },
    ],
    amendmentHistory: [
      {
        date: '2026-04-18',
        version: '1.0',
        summary: 'Illustrative DoE scrutiny order recorded.',
        actorRole: 'maintainer',
      },
    ],
  },
  {
    id: 'ord-tn-2025-stale',
    orderNumber: 'TN-PSFDC/SAMPLE/2025/03',
    title: 'Sample Fee Determination Order Extract (Stale & Unavailable Source)',
    issuingAuthority: 'Private Schools Fee Determination Committee — Sample Reference',
    jurisdiction: 'IN-TN',
    jurisdictionLevel: 'state',
    academicYear: '2025-26',
    schoolCategory: 'Private Matriculation (Illustrative)',
    sourceUrl: 'https://tnschools.gov.in/',
    publishedDate: '2025-02-14',
    effectiveFrom: '2025-06-01',
    effectiveTo: '2026-05-31',
    lastVerified: '2026-04-02',
    verificationStatus: 'unavailable',
    version: '1.0',
    supersedesId: null,
    conflictingWithId: null,
    missingPages: ['Page 3 (Lab & Sports Breakdown)'],
    isSyntheticExample: true,
    origin: 'official_reference_sample',
    notes: 'Source archive was unavailable on last check and is older than 180 days. Treated as stale and incomplete; confirm on official portal.',
    lineItems: [
      { headName: 'Tuition Fee', amountINR: 9500, billingCycle: 'term', mandatory: true },
      { headName: 'Examination Fee', amountINR: 500, billingCycle: 'term', mandatory: true },
    ],
    amendmentHistory: [
      {
        date: '2026-04-02',
        version: '1.0',
        summary: 'Marked unavailable after official PDF link check returned non-final response.',
        actorRole: 'maintainer',
      },
    ],
  },
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'DFRC (District / Divisional Fee Regulatory Committee)',
    plain:
      'A statutory committee in states like Uttar Pradesh and Maharashtra set up to review fee hike disputes under the state fee law. Its composition and powers differ by state.',
  },
  {
    term: 'Published Fee Order',
    plain:
      'A dated circular, schedule, or committee determination specifying approved fee heads, billing cycle, and effective dates for a particular authority or school category.',
  },
  {
    term: 'EPTA (Executive Parent-Teacher Association)',
    plain:
      'Under Maharashtra rules, the elected parent-teacher body whose prior approval/review applies to periodic fee revisions.',
  },
  {
    term: 'Capitation Fee',
    plain:
      'An unauthorized donation or lump-sum payment demanded for admission over and above the notified fee schedule. Check the applicable statutory act for exact definitions.',
  },
  {
    term: 'DSEAR 1973',
    plain:
      'Delhi School Education Act & Rules, 1973 — the legal framework administered by the Directorate of Education (DoE) in Delhi (NCT).',
  },
  {
    term: 'Superseded vs. Conflicting Order',
    plain:
      'A superseded order was officially replaced by a newer version (still useful for older receipts). Conflicting orders disagree without a clear cancellation notice and must be verified with the authority.',
  },
  {
    term: 'User-Entered Note vs. Official Status',
    plain:
      'Anything you type here stays a personal preparation record. Only a dated written order or portal acknowledgement from the competent authority represents official status.',
  },
]);

export const SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'scenario-up-hike',
    label: 'Illustrative UP: Tuition variance + unlisted smart-board fee',
    jurisdiction: 'IN-UP',
    orderId: 'ord-up-2026-v2',
    receiptRef: 'RCPT-DEMO-2026-041',
    receiptDate: '2026-07-12',
    academicYear: '2026-27',
    schoolLabel: 'Greenfield Public School (Fictional Sample)',
    campusLabel: 'Sector B Campus (Fictional)',
    gradeLabel: 'Class 8 (Non-identifying)',
    paymentMode: 'Official school portal transfer',
    partialPaymentINR: 0,
    receiptItems: [
      { id: 'ri-1', headName: 'Tuition Fee', amountINR: 18500 },
      { id: 'ri-2', headName: 'Computer & Science Laboratory Fee', amountINR: 2100 },
      { id: 'ri-3', headName: 'Library Fee', amountINR: 650 },
      { id: 'ri-4', headName: 'Examination Fee', amountINR: 950 },
      { id: 'ri-5', headName: 'Smart Board Digital Content Fee', amountINR: 2400 },
    ],
    evidenceNotes:
      'Fictional demo: receipt shows quarterly tuition higher than sample order and an unlisted Smart Board line item.',
  },
  {
    id: 'scenario-mh-conflict',
    label: 'Illustrative MH: Receipt checked against conflicting circulars',
    jurisdiction: 'IN-MH',
    orderId: 'ord-mh-2026-a',
    receiptRef: 'RCPT-DEMO-MH-108',
    receiptDate: '2026-08-03',
    academicYear: '2026-27',
    schoolLabel: 'Sahyadri Vidyalaya (Fictional Sample)',
    campusLabel: 'Main Campus (Fictional)',
    gradeLabel: 'Class 5 (Non-identifying)',
    paymentMode: 'Demand draft at school counter',
    partialPaymentINR: 2000,
    receiptItems: [
      { id: 'rm-1', headName: 'Tuition Fee', amountINR: 13200 },
      { id: 'rm-2', headName: 'Sports & Extracurricular Activities Fee', amountINR: 1200 },
      { id: 'rm-3', headName: 'Annual Activity Package', amountINR: 1800 },
    ],
    evidenceNotes:
      'Fictional demo: matches corrigendum 11B on tuition, differs from 11A, and includes an unlisted Activity Package with ₹2,000 partial credit.',
  },
  {
    id: 'scenario-dl-clean',
    label: 'Illustrative DL: Receipt matches DoE sample order',
    jurisdiction: 'IN-DL',
    orderId: 'ord-dl-2026-v1',
    receiptRef: 'RCPT-DEMO-DL-019',
    receiptDate: '2026-04-25',
    academicYear: '2026-27',
    schoolLabel: 'Yamuna Model Academy (Fictional Sample)',
    campusLabel: 'North Wing (Fictional)',
    gradeLabel: 'Class 6 (Non-identifying)',
    paymentMode: 'Online portal receipt',
    partialPaymentINR: 0,
    receiptItems: [
      { id: 'rd-1', headName: 'Tuition Fee', amountINR: 11500 },
      { id: 'rd-2', headName: 'Library Fee', amountINR: 400 },
      { id: 'rd-3', headName: 'Development Fund', amountINR: 1500 },
    ],
    evidenceNotes:
      'Fictional demo: billed heads match sample order; one-time registration fee excluded for continuing student.',
  },
]);

export const DEFAULT_AUDIT_LOG = Object.freeze([
  {
    id: 'aud-seed-1',
    timestamp: '2026-10-15T09:30:00Z',
    actorRole: 'maintainer',
    jurisdiction: 'IN-UP',
    recordId: 'ord-up-2026-v2',
    action: 'ORDER_VERIFIED',
    previousStatus: 'unverified',
    newStatus: 'verified_official',
    note: 'Linked illustrative UP order sample to official HTTPS portal URL.',
  },
  {
    id: 'aud-seed-2',
    timestamp: '2026-09-20T14:15:00Z',
    actorRole: 'reviewer',
    jurisdiction: 'IN-MH',
    recordId: 'ord-mh-2026-a',
    action: 'CONFLICT_FLAGGED',
    previousStatus: 'verified_official',
    newStatus: 'conflicting',
    note: 'Flagged Tuition Fee discrepancy between sample orders 11A and 11B; Annexure II missing.',
  },
]);

export const STANDARD_FEE_HEAD_OPTIONS = STANDARD_FEE_HEADS;
