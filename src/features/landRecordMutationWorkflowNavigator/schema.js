/**
 * @file schema.js
 * @description Data contracts, constants, enums, and structural validators for the
 * Land Record Mutation, Inheritance and Appeal Workflow Navigator (#6873).
 *
 * Strictly an information and navigation aid. Not a government service, legal
 * determination, title guarantee, or emergency dispatch system.
 */

export const FEATURE_ID = 'land-record-mutation-inheritance-appeal-workflow-navigator';
export const ISSUE_NUMBER = 6873;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_VERSION = '2026.12.29-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STORAGE_KEY = 'chs_land_mutation_workflow_navigator_v1';

export const NON_GOVERNMENT_NOTICE =
  'Independent information and navigation aid — Civic Help Setu does NOT submit, approve, certify, adjudicate, or guarantee land mutation, inheritance, title, or appeal outcomes. Land revenue entries (mutation / Ferfar / Dakhil-Kharij / Patta) are fiscal records and do not by themselves establish conclusive legal title.';

export const PRIVACY_NOTICE =
  'Zero server transmission. By default, notes, checklist selections, and correction drafts stay in page memory only and clear on reload. Browser localStorage is used strictly after you opt in below, and turning opt-in off deletes saved data immediately. Never enter Aadhaar, PAN, OTPs, passwords, bank accounts, UPI IDs, phone numbers, email addresses, or private deed PDFs.';

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  central: 'Central / National',
  state: 'State / UT Revenue Department',
  district: 'District / Sub-Division Authority',
  local_body: 'Local Body / Village Field Office',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const FRESHNESS_STATES = Object.freeze([
  'current',
  'aging',
  'outdated',
  'unverified',
]);

export const SOURCE_CATEGORIES = Object.freeze([
  'ror_mutation_portal',
  'appeal_court_portal',
  'local_body_portal',
  'grievance_portal',
  'statutory_framework',
  'legal_aid_portal',
  'directory_portal',
  'district_notice',
]);

/**
 * Maximum age (in days) before a source transitions from current -> aging -> outdated.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  ror_mutation_portal: Object.freeze({ agingAfter: 30, outdatedAfter: 60 }),
  appeal_court_portal: Object.freeze({ agingAfter: 30, outdatedAfter: 60 }),
  local_body_portal: Object.freeze({ agingAfter: 30, outdatedAfter: 60 }),
  district_notice: Object.freeze({ agingAfter: 14, outdatedAfter: 30 }),
  grievance_portal: Object.freeze({ agingAfter: 45, outdatedAfter: 90 }),
  legal_aid_portal: Object.freeze({ agingAfter: 60, outdatedAfter: 120 }),
  directory_portal: Object.freeze({ agingAfter: 60, outdatedAfter: 120 }),
  statutory_framework: Object.freeze({ agingAfter: 120, outdatedAfter: 180 }),
});

export const PATHWAY_OPTIONS = Object.freeze([
  {
    id: 'registered_transfer',
    label: 'Registered Sale, Gift, or Exchange Deed Mutation',
    shortLabel: 'Sale / Gift Deed',
    description:
      'Updating the revenue Record of Rights (RoR) or municipal assessment record after executing a registered transfer deed.',
  },
  {
    id: 'inheritance_undisputed',
    label: 'Inheritance / Succession (Uncontested Legal Heirs)',
    shortLabel: 'Inheritance (Uncontested)',
    description:
      'Recording legal heirs (Wirasat / Varasai / Fauti / Succession Ferfar) after the demise of the recorded landholder where heirs agree.',
  },
  {
    id: 'inheritance_contested',
    label: 'Inheritance / Succession (Disputed or Competing Claims)',
    shortLabel: 'Inheritance (Contested)',
    description:
      'Succession mutation where a co-heir objects, a Will is disputed, or rival claimants submit conflicting documentation.',
  },
  {
    id: 'co_sharer_partition',
    label: 'Co-Sharer Partition / Sub-Division (Batwara / Phodi)',
    shortLabel: 'Co-Sharer Partition',
    description:
      'Dividing jointly held khata/parcel shares into separate entries and, where required, conducting a formal boundary survey.',
  },
  {
    id: 'court_decree',
    label: 'Civil Court Decree or Statutory Order Entry',
    shortLabel: 'Court Decree',
    description:
      'Requesting a revenue-record update to reflect a certified final court decree, probate order, or statutory award.',
  },
  {
    id: 'boundary_map_mismatch',
    label: 'Area, Survey Boundary, or Map Correction',
    shortLabel: 'Map / Boundary',
    description:
      'Correcting parcel shape, area, or survey-map mismatch (Bhu-Naksha / Tippan / FMB) alongside or separate from name mutation.',
  },
  {
    id: 'title_dispute',
    label: 'Substantive Title, Ownership, or Fraud Dispute',
    shortLabel: 'Title / Fraud Dispute',
    description:
      'Serious disputes over legal ownership, allegedly forged deeds, or invalid Wills that typically exceed summary revenue-mutation authority.',
  },
]);

export const LAND_CATEGORY_OPTIONS = Object.freeze([
  {
    id: 'agricultural_rural',
    label: 'Agricultural / Rural Revenue Land',
    description: 'Tracked on state revenue RoR (e.g. 7/12, Khatauni, Jamabandi, RTC/Pahani, Patta/Chitta, Khatian).',
  },
  {
    id: 'rural_residential_abadi',
    label: 'Rural Residential / Gram Panchayat Property (Abadi / Gaothan / e-Swathu)',
    description: 'May fall under Gram Panchayat registers or separate rural-property portals rather than agricultural RoR alone.',
  },
  {
    id: 'urban_municipal',
    label: 'Urban / Municipal / Development Authority Property',
    description: 'Often requires separate municipal property-tax/Khata mutation and urban Property Card/TSLR update alongside revenue records.',
  },
  {
    id: 'unknown_unsure',
    label: 'Not sure yet (verify classification locally)',
    description: 'Shows verification checks for both revenue RoR and local-body records without assuming one applies.',
  },
]);

export const DISPUTE_STATUS_OPTIONS = Object.freeze([
  {
    id: 'none_uncontested',
    label: 'No objection known (routine / uncontested)',
  },
  {
    id: 'objection_pending',
    label: 'Objection, competing heir, or stay notice received',
  },
  {
    id: 'rejected_or_delayed',
    label: 'Application returned, rejected, or delayed past expected review',
  },
  {
    id: 'title_or_fraud_claim',
    label: 'Alleged fraud, forged deed, or substantive ownership/title dispute',
  },
]);

export const DOC_READINESS_OPTIONS = Object.freeze([
  { id: 'ready_core', label: 'Core documents ready (deed / death certificate / certified order)' },
  { id: 'partial_missing', label: 'Some documents pending (e.g. family tree, old RoR, certified copy)' },
  { id: 'returned_defect', label: 'Application returned asking for corrections or missing documents' },
]);

export const PROCESS_STATUS_EXPLANATIONS = Object.freeze([
  {
    id: 'not_started',
    label: 'Pre-Filing / Record Check',
    meaning: 'You are confirming jurisdiction, current RoR/local-body entry, and supporting documents before applying.',
    safeNextStep: 'Verify the exact issuing portal for your parcel type and download the latest uncertified/certified RoR extract from the official state portal.',
    escalateYet: false,
  },
  {
    id: 'submitted_pending_notice',
    label: 'Application Filed / Awaiting Public Notice',
    meaning: 'An intake acknowledgement or mutation diary number exists, and field staff verification or proclamation/notice publication is pending.',
    safeNextStep: 'Preserve the acknowledgement number (masked in personal notes only) and track updates on the official state portal.',
    escalateYet: false,
  },
  {
    id: 'objection_window',
    label: 'Public Notice / Objection Window Open',
    meaning: 'Revenue procedure commonly mandates a notice/proclamation period so co-sharers, legal heirs, or interested parties may inspect or object.',
    safeNextStep: 'Wait for the official notice period to conclude; do not pay unofficial intermediaries. Verify local notice duration with the issuing office.',
    escalateYet: false,
  },
  {
    id: 'returned_defective',
    label: 'Returned / Defect Memo Issued',
    meaning: 'The application was paused because of missing documents, name/area mismatch, wrong parcel category, or incomplete heir details.',
    safeNextStep: 'Read the written defect memo on the official portal and cure only the listed defects rather than filing duplicate applications.',
    escalateYet: false,
  },
  {
    id: 'contested_hearing',
    label: 'Contested Case / Revenue Court Hearing',
    meaning: 'An objection or rival claim moved the matter from routine summary update into a contested revenue proceeding with notice and hearing dates.',
    safeNextStep: 'Check cause lists directly with the competent revenue court, gather certified copies, and consider legal aid via NALSA / District Legal Services Authority if eligible.',
    escalateYet: true,
  },
  {
    id: 'approved_entry_updated',
    label: 'Order Passed / Entry Updated',
    meaning: 'The revenue or local-body authority recorded an order approving the fiscal mutation entry.',
    safeNextStep: 'Download the updated RoR / Ferfar / Jamabandi / Khata extract directly from the official portal and verify spelling, shares, survey number, and area. Remember to check separate municipal/utility records if applicable.',
    escalateYet: false,
  },
  {
    id: 'rejected_appealable',
    label: 'Rejected (Statutory Appeal May Apply)',
    meaning: 'A formal order declined the mutation request. Re-filing the exact same application with the same officer can cause repeat rejections.',
    safeNextStep: 'Obtain a certified copy of the written order immediately and confirm the applicable statutory appeal forum and limitation window under your State land revenue law.',
    escalateYet: true,
  },
  {
    id: 'delayed_no_order',
    label: 'Pending Beyond Published Service Standard',
    meaning: 'The case shows no recorded order after the period indicated on your official state citizen charter or portal tracker (if published).',
    safeNextStep: 'Confirm whether a defect memo or notice objection is open first. If genuinely stuck, follow the State revenue escalation channel or State Public Service Guarantee / Lokayukta / Right to Hearing route (verify locally).',
    escalateYet: true,
  },
  {
    id: 'civil_title_referral',
    label: 'Referred / Outside Revenue Court Jurisdiction',
    meaning: 'Questions of legal title, forged deeds, disputed Wills, or declaratory ownership generally belong before a competent Civil Court, not a revenue mutation officer.',
    safeNextStep: 'Consult a qualified lawyer or District Legal Services Authority (DLSA / NALSA) for free legal aid eligibility and official court procedures.',
    escalateYet: true,
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_or_moved_url', label: 'Broken, redirected, or moved official URL' },
  { id: 'outdated_rule_or_notice', label: 'Outdated rule, circular, or portal name' },
  { id: 'wrong_jurisdiction_authority', label: 'Wrong authority, tier, or appeal forum for jurisdiction' },
  { id: 'conflicting_official_circular', label: 'Conflicting official circulars or dual-portal mismatch' },
  { id: 'missing_local_rule', label: 'Missing state, district, or local-body variation' },
  { id: 'accessibility_or_clarity', label: 'Accessibility, language, or plain-language clarity issue' },
]);

export const DEFAULT_WORKFLOW_INPUT = Object.freeze({
  stateCode: 'MH',
  districtName: '',
  localBodyType: 'rural_village',
  pathway: 'inheritance_undisputed',
  landCategory: 'agricultural_rural',
  disputeStatus: 'none_uncontested',
  docReadiness: 'ready_core',
  currentStatusId: 'not_started',
});

export const DEFAULT_PRIVATE_DRAFT = Object.freeze({
  caseLabel: '',
  maskedReference: '',
  notes: '',
  lastUpdatedAt: null,
  isPublicView: false,
  officiallyConfirmed: false,
  submittedToGovernment: false,
});

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateWorkflowInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Workflow selection data is invalid.' } };
  }
  if (!String(input.stateCode || '').trim()) {
    errors.stateCode = 'Select a State / UT (or choose "Other State / UT").';
  }
  if (!PATHWAY_OPTIONS.some((item) => item.id === input.pathway)) {
    errors.pathway = 'Select a valid mutation, inheritance, or dispute pathway.';
  }
  if (!LAND_CATEGORY_OPTIONS.some((item) => item.id === input.landCategory)) {
    errors.landCategory = 'Select a valid land or property category.';
  }
  if (!DISPUTE_STATUS_OPTIONS.some((item) => item.id === input.disputeStatus)) {
    errors.disputeStatus = 'Select the current objection or dispute status.';
  }
  if (!DOC_READINESS_OPTIONS.some((item) => item.id === input.docReadiness)) {
    errors.docReadiness = 'Select your document readiness status.';
  }
  if (
    input.districtName &&
    String(input.districtName).trim().length > 80
  ) {
    errors.districtName = 'Keep district or taluka label under 80 characters (general name only).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
