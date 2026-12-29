/**
 * @file schema.js
 * @description Domain schema, versioned enums, URL safety checks, and input validators
 * for the Seed & Fertilizer Dealer Licence Verification, Stock Disclosure & Complaint Workflow (#6449).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const INPUT_TYPES = Object.freeze([
  { id: 'all', label: 'All Inputs (Seeds & Fertilizers)' },
  { id: 'seeds', label: 'Seeds (Seeds Act 1966 / Control Order 1983)' },
  { id: 'fertilizers', label: 'Fertilizers (FCO 1985 / e-POS DBT)' },
  { id: 'both', label: 'Both Seeds & Fertilizers' },
]);

export const SOURCE_LAYERS = Object.freeze({
  official_public: {
    id: 'official_public',
    label: 'Official Government Source',
    isOfficialOrder: true,
    tone: 'teal',
  },
  archived_official: {
    id: 'archived_official',
    label: 'Archived / Legacy Government Source',
    isOfficialOrder: false,
    tone: 'slate',
  },
  sample_fixture: {
    id: 'sample_fixture',
    label: 'Synthetic Sample Fixture (Not Live)',
    isOfficialOrder: false,
    tone: 'amber',
  },
  local_draft: {
    id: 'local_draft',
    label: 'Local Preparation Draft (Not Submitted)',
    isOfficialOrder: false,
    tone: 'blue',
  },
});

export const FRESHNESS_STATES = Object.freeze({
  fresh: {
    id: 'fresh',
    label: 'Recently verified',
    tone: 'ok',
    description: 'Within the published review window as of the reference date.',
  },
  review_due_soon: {
    id: 'review_due_soon',
    label: 'Review due soon',
    tone: 'warn',
    description: 'Approaching the end of the review window; confirm directly on the official portal.',
  },
  stale: {
    id: 'stale',
    label: 'Stale / re-verification overdue',
    tone: 'warn',
    description: 'Past the review window or dated snapshot. Confirm current rules with the issuing office.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Source unavailable / legacy link',
    tone: 'error',
    description: 'Could not be verified over HTTPS or points to a legacy host. Use an active official portal instead.',
  },
  archived: {
    id: 'archived',
    label: 'Archived / transition notice',
    tone: 'neutral',
    description: 'Retained for historical or transition context only; check the successor official portal.',
  },
  missing_provenance: {
    id: 'missing_provenance',
    label: 'Missing provenance',
    tone: 'error',
    description: 'Source URL, jurisdiction, or last-verified date is incomplete.',
  },
});

export const DEALER_LICENSE_STATUSES = Object.freeze({
  active_sample: {
    id: 'active_sample',
    label: 'Active (Sample format)',
    tone: 'ok',
  },
  renewal_pending_sample: {
    id: 'renewal_pending_sample',
    label: 'Renewal pending / nearing expiry (Sample)',
    tone: 'warn',
  },
  suspended_sample: {
    id: 'suspended_sample',
    label: 'Suspended / Stop-Sale noted (Sample)',
    tone: 'error',
  },
  unverified_sample: {
    id: 'unverified_sample',
    label: 'Missing Form O / unverified (Sample)',
    tone: 'error',
  },
});

export const COMPLAINT_CATEGORIES = Object.freeze([
  {
    id: 'suspected_adulteration',
    label: 'Suspected adulteration or sub-standard quality',
    shortLabel: 'Adulteration / Quality',
    statutes: ['Seeds Act, 1966 Sec. 6, 7, 14–16', 'FCO, 1985 Cl. 19, 28, 30', 'Essential Commodities Act, 1955 Sec. 3/7'],
    urgency: 'high',
    needsSealedEvidence: true,
    plainSummary:
      'Use this when a seed lot fails to germinate, differs from its tag, or fertilizer appears fake, damp, clumped, underweight, or altered.',
  },
  {
    id: 'denial_of_receipt',
    label: 'Denial of Form M cash/credit memo or e-POS receipt',
    shortLabel: 'No Receipt / e-POS',
    statutes: ['FCO, 1985 Cl. 5 & Form M', 'Seeds (Control) Order, 1983 Cl. 9'],
    urgency: 'high',
    needsSealedEvidence: false,
    plainSummary:
      'Dealers must issue a cash/credit memo (Form M for fertilizers; cash/credit memo for seeds). Subsidized fertilizers use Aadhaar-authenticated e-POS receipts.',
  },
  {
    id: 'overpricing_or_tagging',
    label: 'Charging above MRP, forced bundling / tagging, or price mismatch',
    shortLabel: 'Overpricing / Tagging',
    statutes: ['FCO, 1985 Cl. 3 & Cl. 4', 'Seeds (Control) Order, 1983 Cl. 8', 'Consumer Protection Act, 2019'],
    urgency: 'medium',
    needsSealedEvidence: false,
    plainSummary:
      'Check the displayed price list and printed bag MRP before escalating price mismatches or forced purchase of unrelated products.',
  },
  {
    id: 'stock_board_or_refusal',
    label: 'Missing daily stock board or refusal to sell available stock',
    shortLabel: 'Stock Board / Refusal',
    statutes: ['FCO, 1985 Cl. 4', 'Seeds (Control) Order, 1983 Cl. 8', 'Essential Commodities Act, 1955'],
    urgency: 'medium',
    needsSealedEvidence: false,
    plainSummary:
      'Retail dealers must prominently display daily opening stock and current prices. Refusal to sell available stock can be reported to the district inspector.',
  },
  {
    id: 'unlicensed_or_missing_display',
    label: 'Licence not displayed, expired, or suspected unlicensed seller',
    shortLabel: 'Licence / Display Issue',
    statutes: ['Seeds (Control) Order, 1983 Cl. 3, 5 (Form B), 15', 'FCO, 1985 Cl. 8 (Form A1/A2) & Form O'],
    urgency: 'high',
    needsSealedEvidence: false,
    plainSummary:
      'Seed dealers must display Form B prominently; fertilizer dealers hold Form A2 acknowledgement and Form O certificates of source for supplied brands.',
  },
  {
    id: 'crop_loss_compensation',
    label: 'Post-use crop failure / consumer compensation route',
    shortLabel: 'Crop Loss / Consumer',
    statutes: ['Consumer Protection Act, 2019', 'Seeds Act, 1966 Sec. 16 (Central Lab referee)'],
    urgency: 'medium',
    needsSealedEvidence: true,
    plainSummary:
      'Parallel civil/consumer route after seeking official inspection and laboratory analysis reports; does not replace statutory inspection by the Agriculture Department.',
  },
]);

const ALLOWED_GOV_SUFFIXES = ['.gov.in', '.nic.in'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a string is a valid YYYY-MM-DD calendar date.
 * @param {string} value
 * @returns {boolean}
 */
export function isIsoDateString(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value.trim();
}

/**
 * Checks whether a URL is a strict HTTPS official Indian government domain (.gov.in or .nic.in).
 * @param {string} urlString
 * @returns {boolean}
 */
export function isSafeOfficialGovUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) return false;
  try {
    const parsed = new URL(urlString.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_GOV_SUFFIXES.some(
      (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length,
    );
  } catch {
    return false;
  }
}

/**
 * Validates a local dealer self-check input form (non-submitting).
 * @param {object} input
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateDealerLookupInput(input = {}) {
  const errors = {};
  const stateCode = String(input.stateCode || '').trim();
  const inputType = String(input.inputType || '').trim();
  const ref = String(input.licenceRef || '').trim();

  if (!stateCode) {
    errors.stateCode = 'Select a state, union territory, or National / Other option.';
  }
  if (!['seeds', 'fertilizers', 'both'].includes(inputType)) {
    errors.inputType = 'Choose whether you are checking seeds, fertilizers, or both.';
  }
  if (ref.length > 64) {
    errors.licenceRef = 'Keep licence reference notes to 64 characters or fewer.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local complaint preparation draft before saving in browser storage.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateComplaintDraft(draft = {}) {
  const errors = {};
  const stateCode = String(draft.stateCode || '').trim();
  const district = String(draft.district || '').trim();
  const inputType = String(draft.inputType || '').trim();
  const categoryId = String(draft.categoryId || '').trim();
  const productName = String(draft.productName || '').trim();
  const summary = String(draft.summary || '').trim();
  const incidentDate = String(draft.incidentDate || '').trim();
  const licenceRef = String(draft.licenceRef || '').trim();
  const batchOrLot = String(draft.batchOrLot || '').trim();
  const acknowledgementRef = String(draft.acknowledgementRef || '').trim();
  const listedPrice = draft.listedPrice === '' || draft.listedPrice === null || draft.listedPrice === undefined
    ? null
    : Number(draft.listedPrice);
  const chargedPrice = draft.chargedPrice === '' || draft.chargedPrice === null || draft.chargedPrice === undefined
    ? null
    : Number(draft.chargedPrice);

  if (!stateCode) {
    errors.stateCode = 'Select the State or Union Territory where the purchase or incident happened.';
  }
  if (district.length < 2) {
    errors.district = 'Enter the district name (at least 2 characters; do not enter home street addresses).';
  } else if (district.length > 80) {
    errors.district = 'District name must be 80 characters or fewer.';
  }
  if (!['seeds', 'fertilizers', 'both'].includes(inputType)) {
    errors.inputType = 'Choose seeds, fertilizers, or both.';
  }
  if (!COMPLAINT_CATEGORIES.some((cat) => cat.id === categoryId)) {
    errors.categoryId = 'Select a complaint issue category.';
  }
  if (productName.length < 2) {
    errors.productName = 'Enter the crop/seed variety or fertilizer grade (e.g., DAP 18-46-0 or certified paddy seed).';
  } else if (productName.length > 100) {
    errors.productName = 'Product description must be 100 characters or fewer.';
  }
  if (summary.length < 15) {
    errors.summary = 'Write a brief factual note of at least 15 characters describing what happened.';
  } else if (summary.length > 1000) {
    errors.summary = 'Keep the factual note under 1000 characters.';
  }
  if (incidentDate) {
    if (!isIsoDateString(incidentDate)) {
      errors.incidentDate = 'Enter a valid date in YYYY-MM-DD format.';
    } else if (incidentDate > DEFAULT_REFERENCE_DATE) {
      errors.incidentDate = `Incident date cannot be after ${DEFAULT_REFERENCE_DATE}.`;
    }
  }
  if (licenceRef.length > 64) {
    errors.licenceRef = 'Keep licence reference to 64 characters or fewer.';
  }
  if (batchOrLot.length > 64) {
    errors.batchOrLot = 'Keep batch / lot / tag reference to 64 characters or fewer.';
  }
  if (acknowledgementRef.length > 64) {
    errors.acknowledgementRef = 'Keep complaint acknowledgement reference to 64 characters or fewer.';
  }
  if (listedPrice !== null && (!Number.isFinite(listedPrice) || listedPrice < 0 || listedPrice > 1000000)) {
    errors.listedPrice = 'Enter a valid MRP / listed price between 0 and 1000000.';
  }
  if (chargedPrice !== null && (!Number.isFinite(chargedPrice) || chargedPrice < 0 || chargedPrice > 1000000)) {
    errors.chargedPrice = 'Enter a valid charged price between 0 and 1000000.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates that an official source record carries minimum required provenance metadata.
 * @param {object} source
 * @returns {{ complete: boolean, missingFields: string[] }}
 */
export function validateSourceRecord(source = {}) {
  const missingFields = [];
  if (!String(source.title || '').trim()) missingFields.push('title');
  if (!String(source.authority || '').trim()) missingFields.push('authority');
  if (!String(source.jurisdiction || '').trim()) missingFields.push('jurisdiction');
  if (!isIsoDateString(source.lastVerifiedDate)) missingFields.push('lastVerifiedDate');
  if (source.reachabilityStatus !== 'unavailable' && !isSafeOfficialGovUrl(source.url)) {
    missingFields.push('httpsGovUrl');
  }
  if (!Number.isFinite(Number(source.reviewCadenceDays)) || Number(source.reviewCadenceDays) <= 0) {
    missingFields.push('reviewCadenceDays');
  }
  return { complete: missingFields.length === 0, missingFields };
}
