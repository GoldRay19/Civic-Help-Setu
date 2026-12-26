export const FEATURE_ROUTE = '/learn/school-infrastructure-grant-explorer';
export const STORAGE_KEY = 'civicbridge_school_infra_grant_explorer_v1';
export const DATASET_VERSION = '2026.12.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-26';
export const STALE_AFTER_DAYS = 90;

export const WORK_CATEGORIES = [
  {
    id: 'classrooms',
    label: 'Classrooms',
    shortLabel: 'Classrooms',
    description: 'Additional classrooms, structural strengthening, roofing, and rebuilding works.',
  },
  {
    id: 'sanitation',
    label: 'Sanitation',
    shortLabel: 'Sanitation',
    description: 'Boys, girls, and accessible toilets, handwashing stations, and drainage.',
  },
  {
    id: 'laboratories',
    label: 'Laboratories',
    shortLabel: 'Labs',
    description: 'Science, computer, vocational, and integrated STEM laboratory facilities.',
  },
  {
    id: 'ramps',
    label: 'Ramps & Accessibility',
    shortLabel: 'Ramps',
    description: 'Barrier-free ramps, handrails, tactile pathways, and accessible entrances.',
  },
  {
    id: 'drinking_water',
    label: 'Drinking Water',
    shortLabel: 'Water',
    description: 'Safe piped drinking water, filtration/RO units, storage tanks, and recharge pits.',
  },
];

export const CATEGORY_BY_ID = Object.fromEntries(WORK_CATEGORIES.map((item) => [item.id, item]));

export const PUBLICATION_STATUS = {
  PUBLISHED: 'published',
  PARTIALLY_PUBLISHED: 'partially_published',
  NOT_PUBLISHED: 'not_published',
};

export const SOURCE_AVAILABILITY = {
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
  PARTIAL: 'partial',
};

export const PHYSICAL_COMPLETION_STATUS = {
  NOT_STARTED: 'not_started',
  IN_PROGRESS: 'in_progress',
  PENDING_VERIFICATION: 'pending_verification',
  PROVISIONALLY_COMPLETE: 'provisionally_complete',
  VERIFIED_COMPLETE: 'verified_complete',
  NOT_DISCLOSED: 'not_disclosed',
};

export const PHYSICAL_STATUS_LABELS = {
  not_started: 'Not started',
  in_progress: 'In progress (unverified final)',
  pending_verification: 'Awaiting independent verification',
  provisionally_complete: 'Provisionally complete (final CC pending)',
  verified_complete: 'Independently verified complete',
  not_disclosed: 'Verification status not disclosed',
};

export const CERTIFICATE_TYPES = {
  FINAL_CC: 'final_completion_certificate',
  PROVISIONAL_CC: 'provisional_completion_certificate',
  INSPECTION_REPORT: 'inspection_report',
  MEASUREMENT_CHECK: 'measurement_check',
  UTILIZATION_CERTIFICATE: 'utilization_certificate',
};

export const CERTIFICATE_TYPE_LABELS = {
  final_completion_certificate: 'Final Completion Certificate',
  provisional_completion_certificate: 'Provisional Completion Certificate',
  inspection_report: 'Inspection Record',
  measurement_check: 'Independent Measurement Check',
  utilization_certificate: 'Utilization Certificate (Financial)',
};

export const REVISION_STATUS = {
  CURRENT: 'current',
  SUPERSEDED: 'superseded',
  AMENDED: 'amended',
  UNDER_REVIEW: 'under_review',
};

export const JURISDICTION_RULES = {
  MH: {
    stateCode: 'MH',
    stateName: 'Maharashtra',
    financialYearStartMonth: 4,
    authorityHierarchy: ['School Education & Sports Department', 'District Education Office (ZP/DEO)', 'Block Resource Centre (BRC)'],
    portalUrl: 'https://education.maharashtra.gov.in/',
    procurementPortalUrl: 'https://eprocure.gov.in/',
    recordsRequestNote:
      'Refer missing public records requests to the Public Information Officer (PIO) of the concerned District/Block Education Office under the state rules for public records.',
  },
  KA: {
    stateCode: 'KA',
    stateName: 'Karnataka',
    financialYearStartMonth: 4,
    authorityHierarchy: ['Department of School Education & Literacy', 'DDPI (District Office)', 'Block Education Officer (BEO)'],
    portalUrl: 'https://schooleducation.karnataka.gov.in/',
    procurementPortalUrl: 'https://eprocure.gov.in/',
    recordsRequestNote:
      'Refer missing disclosure requests to the concerned Block Education Office or DDPI public information desk for verification against official grant ledgers.',
  },
  TN: {
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    financialYearStartMonth: 4,
    authorityHierarchy: ['School Education Department', 'Chief Educational Officer (CEO)', 'District Educational Officer (DEO)'],
    portalUrl: 'https://tnschools.gov.in/',
    procurementPortalUrl: 'https://eprocure.gov.in/',
    recordsRequestNote:
      'Refer requests for absent sanction orders, tender notices, or completion certificates to the concerned Chief Educational Office or District Project Office.',
  },
};

export const NATIONAL_PORTALS = [
  {
    id: 'samagra',
    name: 'Samagra Shiksha Portal',
    url: 'https://samagra.education.gov.in/',
    scope: 'National school education scheme guidelines and infrastructure disclosures',
  },
  {
    id: 'udise',
    name: 'UDISE+ Portal',
    url: 'https://udiseplus.gov.in/',
    scope: 'Official school codes and school infrastructure metadata framework',
  },
  {
    id: 'pmshri',
    name: 'PM SHRI Schools Portal',
    url: 'https://pmshrischools.education.gov.in/',
    scope: 'Model school infrastructure scheme reference portal',
  },
  {
    id: 'eprocure',
    name: 'Central Public Procurement Portal (eProcure)',
    url: 'https://eprocure.gov.in/',
    scope: 'Public tender and procurement notice reference portal',
  },
  {
    id: 'gem',
    name: 'Government e-Marketplace (GeM)',
    url: 'https://gem.gov.in/',
    scope: 'Public procurement marketplace reference portal',
  },
];

export const QUERY_MISSING_RECORD_OPTIONS = [
  {
    id: 'sanction_order',
    label: 'Official sanction order copy (number, date, and approved scope)',
  },
  {
    id: 'release_stages',
    label: 'Published release-stage / tranche schedule with dates and amounts',
  },
  {
    id: 'procurement_notice',
    label: 'Procurement notice / tender reference and work-order award summary',
  },
  {
    id: 'expenditure_revision',
    label: 'Clarification of amended or corrected expenditure figures',
  },
  {
    id: 'split_funding',
    label: 'Breakdown of split funding shares by scheme or department',
  },
  {
    id: 'missing_period',
    label: 'Missing financial-year progress disclosure for multi-year works',
  },
  {
    id: 'inspection_record',
    label: 'Dated inspection records or independent measurement verification summary',
  },
  {
    id: 'completion_certificate',
    label: 'Final or provisional completion certificate copy with document date',
  },
  {
    id: 'total_reconciliation',
    label: 'Reconciliation note explaining mismatched sanctioned, released, or spent totals',
  },
];

export const TERMINOLOGY_GUIDE = [
  {
    term: 'Sanction Order',
    category: 'Approvals & Orders',
    plainMeaning:
      'A formal written government approval that authorizes a specific infrastructure work, its approved scope, and (when published) the ceiling amount.',
    whyItMatters:
      'Without a sanction order reference and date, it is hard to verify whether a work was officially authorized and which financial year it belongs to.',
    commonMisreading:
      'A sanction order is not the same as money already received by the school or construction being finished.',
  },
  {
    term: 'Release Stage (Tranche / Instalment)',
    category: 'Funding Flow',
    plainMeaning:
      'Funds are often released in parts—such as first, second, and final tranches—linked to administrative or physical milestones.',
    whyItMatters:
      'Separating sanctioned amounts from released tranches shows how much money has actually been issued so far.',
    commonMisreading:
      'Do not assume an unpublished tranche amount is zero; it may simply not be disclosed online yet.',
  },
  {
    term: 'Reported Expenditure',
    category: 'Financial Tracking',
    plainMeaning:
      'The amount reported as spent or booked in financial accounts or utilization disclosures by the implementing agency.',
    whyItMatters:
      'Reported expenditure reflects financial booking, which may include advances or revised entries that are later corrected.',
    commonMisreading:
      '100% reported expenditure does not automatically prove the classroom, toilet, lab, ramp, or water unit is physically finished and usable.',
  },
  {
    term: 'Independently Verified Physical Completion',
    category: 'Verification',
    plainMeaning:
      'Confirmation from a dated inspection record, measurement check, or completion certificate issued after examining the actual physical asset on site.',
    whyItMatters:
      'Keeps financial spending separate from verified on-ground delivery so gaps between spending and finished facilities stay visible.',
    commonMisreading:
      'Self-reported progress updates are not the same as an independent physical inspection.',
  },
  {
    term: 'Completion Certificate (CC)',
    category: 'Verification',
    plainMeaning:
      'An official document certifying that a sanctioned construction or upgrade work has met its specified scope. A provisional CC notes pending items; a final CC closes the work.',
    whyItMatters:
      'Tracking both provisional and final CCs by document date clarifies whether minor defects or sign-offs are still open.',
    commonMisreading:
      'A Utilization Certificate (UC) certifies money use, whereas a Completion Certificate (CC) certifies physical completion of the work.',
  },
  {
    term: 'Utilization Certificate (UC)',
    category: 'Financial Tracking',
    plainMeaning:
      'A financial statement confirming that released grant money was used for the approved purpose within the stated period.',
    whyItMatters:
      'Often triggers eligibility for subsequent tranches or closes a financial-year grant account.',
    commonMisreading:
      'A UC alone does not confirm independent structural quality or functional accessibility unless paired with inspection records.',
  },
  {
    term: 'Procurement Notice',
    category: 'Approvals & Orders',
    plainMeaning:
      'The public tender, quotation request, or marketplace notice issued to invite suppliers or contractors for the work.',
    whyItMatters:
      'Links the approved grant directly to how the work or equipment was procured.',
    commonMisreading:
      'A missing portal link means the notice is not linked in the disclosed record, not necessarily that no procurement occurred.',
  },
  {
    term: 'Revised Sanction',
    category: 'Changes & Revisions',
    plainMeaning:
      'A subsequent official order that modifies the approved amount, scope, or timeline of an earlier sanction order.',
    whyItMatters:
      'Preserving both the original and revised orders explains why released or spent totals may exceed the initial sanction.',
    commonMisreading:
      'Revised sanctions should be shown alongside the superseded order rather than silently erasing the earlier amount.',
  },
  {
    term: 'Split Funding Sources',
    category: 'Funding Flow',
    plainMeaning:
      'A single school infrastructure work funded jointly by more than one source, such as a central scheme, state plan budget, or district fund.',
    whyItMatters:
      'Listing each source share separately prevents double-counting and flags reconciliation mismatches when shares do not add up to the total.',
    commonMisreading:
      'Unreconciled split shares are flagged for human verification, not treated as proof of error or wrongdoing.',
  },
  {
    term: 'Multi-Year / Carry-Over Work',
    category: 'Changes & Revisions',
    plainMeaning:
      'A work sanctioned in one financial year whose releases, construction, or verification continue across two or more financial years (April 1 to March 31 in India).',
    whyItMatters:
      'Tracking each financial year individually makes missing reporting periods visible instead of obscuring delays.',
    commonMisreading:
      'A zero-release year does not always mean a work stalled—it may reflect an earlier tranche still being executed.',
  },
  {
    term: 'Expenditure Revision History',
    category: 'Changes & Revisions',
    plainMeaning:
      'An auditable log of prior reported expenditure figures that were later amended, restated, or corrected with a documented reason and reference.',
    whyItMatters:
      'Prevents silent overwriting of historical disclosures so reviewers can trace why a number changed.',
    commonMisreading:
      'Corrections can happen for routine accounting reasons such as voucher reconciliation or reversal of advances.',
  },
  {
    term: 'UDISE+ School Code',
    category: 'Identifiers',
    plainMeaning:
      'A standardized numeric school identifier used across Indian public school datasets to distinguish schools that share similar names.',
    whyItMatters:
      'Matching by school code alongside alternate names helps link records reliably even after spelling changes or school renaming.',
    commonMisreading:
      'Never use personal student or staff IDs in public infrastructure queries—only public school codes and work references.',
  },
];
