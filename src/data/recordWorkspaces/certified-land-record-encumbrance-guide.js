// Certified land-record copy, encumbrance search and registration-office retrieval guide (#3190).
// Domain rules are pure functions kept separate from state persistence and RecordWorkspacePage presentation.
// Distinguishes certified deed copies, registration index searches, encumbrance statements (Form 15 / 16),
// and revenue Records of Rights (RoR); models State portal digitization cutoffs and SRO variations;
// detects search date-range and pre-digitization gaps; normalizes parcel identifier variants and detects
// parent/sub-division or resurvey mismatches; catches OCR character confusion and name/ref discrepancies;
// warns explicitly that an encumbrance search does not establish title or reveal all claims; enforces
// privacy-safe inputs (no full deed dumps or identity numbers), duplicate-safe writes, role checks,
// privacy-safe audit trails, and search/filter/sort/pagination across realistic datasets.
import {
  addDays,
  daysBetween,
  findPersonalIdentifiers,
  formatMoney,
  formatNumber,
  isIsoDay,
  stateOf,
  val,
} from '../../services/recordWorkspaceService.js';

const CHECKED = '2026-12-28';

/** Online portal rules and registry checks older than this are flagged stale for re-verification. */
export const FRESH_DAYS = 180;
/** Standard bank/HFC loan underwriting minimum encumbrance search span (13 years). */
export const LOAN_EC_MIN_YEARS = 13;
export const LOAN_EC_MIN_DAYS = 13 * 365;
/** Recommended property purchase title-chain search span (30 years under Limitation Act tracing). */
export const PURCHASE_EC_MIN_YEARS = 30;
export const PURCHASE_EC_MIN_DAYS = 30 * 365;
/** Default SLA reference window (days) when a State citizen charter omits copy/EC disposal days. */
export const DEFAULT_RETRIEVAL_SLA_DAYS = 15;
/** Maximum allowed snippet length in summary/checklist text fields to discourage full deed pasting. */
export const MAX_DEED_SNIPPET_CHARS = 360;
/** Prefix marking synthetic sample data so fixtures are never mistaken for verified public records. */
export const EXAMPLE_FIXTURE_MARKER = 'FIXTURE';

/** @typedef {'certified_deed_copy'|'registration_search'|'encumbrance_statement'|'revenue_record'|'court_or_tax_notice'} DocumentKind */
/** @typedef {'sro_igr'|'revenue_tehsil'|'ulb_municipal'|'civil_court'|'other_office'} IssuingOffice */
/** @typedef {'verified_official'|'stale'|'conflicting'|'expired'|'missing'|'unverified'} VerificationState */
/** @typedef {'citizen'|'reviewer'|'moderator'|'admin'} RegistryRole */

export const DOCUMENT_KINDS = {
  certified_deed_copy: 'Certified Deed Copy (Sec 57 Registration Act — full registered instrument from SRO)',
  registration_search: 'Registration Index Search / Inspection Extract (Book 1 / Index I & II metadata summary)',
  encumbrance_statement: 'Encumbrance Statement / Certificate (EC — Form 15 transactions or Form 16 Nil EC)',
  revenue_record: 'Revenue Record of Rights / RoR (7/12, Khatauni, Patta/Chitta, RTC/Pahani, Jamabandi)',
  court_or_tax_notice: 'Civil Court / Municipal Tax Notice (separate from SRO Book 1 & Revenue RoR)',
};

export const ISSUING_OFFICES = {
  sro_igr: 'Sub-Registrar Office (SRO) / Inspector General of Registration (IGR) & Stamps',
  revenue_tehsil: 'Revenue Department / Tehsildar / Talathi / Village Accountant Office',
  ulb_municipal: 'Municipal / Local Body Property Tax Wing (tax assessment only)',
  civil_court: 'Civil Court / Tribunal Registry (lis pendens, injunctions, decrees)',
  other_office: 'Other statutory authority cited on the notice',
};

export const REGISTRATION_BOOKS = {
  book_1: 'Book 1 — Register of non-testamentary instruments affecting immovable property (searched for EC)',
  book_3: 'Book 3 — Register of Wills & authorities to adopt (excluded from Book 1 EC)',
  book_4: 'Book 4 — Miscellaneous register (general POAs & movables — excluded from Book 1 EC)',
  revenue_ror: 'Revenue Record of Rights / Mutation Register (Revenue Dept — not an SRO registration book)',
  unknown_book: 'Book / register not specified on extract',
};

export const COPY_GRADES = {
  certified_signed: 'Certified / Digitally Signed Official Copy (DSC / QR / SRO Wet Seal)',
  informational_web: 'Informational Unsigned Web View ("Not valid for legal purpose")',
  manual_index_extract: 'Manual Pre-Digitization Counter / Form 22 Register Search',
  private_summary: 'Private note or unverified summary (not an official extract)',
};

export const PORTAL_STATUSES = {
  active: 'Active official State portal',
  migrated: 'Portal migrated or replaced by newer State URL / workflow',
  degraded_timeout: 'Portal experiencing downtime, timeout, or partial index outage',
  sro_split: 'SRO jurisdiction reorganized or split across sub-districts',
  unverified: 'Portal availability or coverage dates not yet checked against official directory',
};

export const EXTRACTION_CONFIDENCE = {
  exact: 'Copied verbatim from digitally signed official PDF or portal text',
  ocr: 'OCR or manually typed from scanned / handwritten page (check for slips)',
  summary: 'User summary only (original official extract governs)',
};

export const SUBMISSION_CHANNELS = {
  state_igr_portal: 'Official State IGR Registration Portal (e.g., IGR/NGDRS/Kaveri/TNREGINET)',
  sro_counter_manual: 'Physical Sub-Registrar Office (SRO) counter / Form 22 application',
  revenue_portal: 'Official State Revenue / Bhulekh / Bhoomi / e-District RoR portal',
  tehsil_counter: 'Tehsildar / Talathi / Revenue counter with stamped receipt',
  rti_inspection: 'Official record-inspection / RTI Public Information Officer route',
};

export const RETRIEVAL_STATUSES = {
  drafting: 'Preparing identifiers and date range (not submitted)',
  submitted: 'Application submitted (diary / token reference issued)',
  fee_paid: 'Statutory search / copying fee paid',
  search_in_progress: 'SRO or Revenue search in progress',
  manual_search_required: 'Pre-digitization / physical Book inspection required at SRO counter',
  deficiency_raised: 'Deficiency memo raised (missing survey/sub-division, SRO mismatch, or fee shortfall)',
  certified_issued: 'Certified copy or Form 15 EC issued with seal / DSC',
  nil_ec_issued: 'Form 16 Nil Encumbrance Certificate issued (read limitations carefully)',
  record_not_found: 'No matching entry found for queried identifier / window',
  rejected_closed: 'Closed or returned (review written objection memo)',
  cancelled_withdrawn: 'Withdrawn by applicant',
  superseded_by_newer: 'Superseded by a newer retrieval spanning a wider date window',
};

/** Explicit finite-state transitions for official copy and encumbrance retrieval requests. */
export const ALLOWED_RETRIEVAL_TRANSITIONS = {
  drafting: ['submitted', 'cancelled_withdrawn'],
  submitted: ['fee_paid', 'deficiency_raised', 'manual_search_required', 'rejected_closed', 'cancelled_withdrawn'],
  fee_paid: ['search_in_progress', 'manual_search_required', 'deficiency_raised', 'rejected_closed'],
  search_in_progress: ['certified_issued', 'nil_ec_issued', 'manual_search_required', 'record_not_found', 'deficiency_raised', 'rejected_closed'],
  manual_search_required: ['search_in_progress', 'certified_issued', 'nil_ec_issued', 'record_not_found', 'rejected_closed'],
  deficiency_raised: ['submitted', 'fee_paid', 'search_in_progress', 'rejected_closed', 'cancelled_withdrawn'],
  certified_issued: ['superseded_by_newer'],
  nil_ec_issued: ['superseded_by_newer'],
  record_not_found: ['manual_search_required', 'submitted'],
  rejected_closed: ['submitted'],
  cancelled_withdrawn: ['drafting'],
  superseded_by_newer: [],
};

export const REVIEW_AREAS = {
  party_names: 'Executant (seller) & Claimant (buyer) names, spelling, and father/spouse details',
  survey_parcel_id: 'Survey / Khasra / CTS / Plot / Flat number and sub-division / Hissa suffix',
  registration_ref: 'SRO name, Document / Deed No., Year, Book (1/3/4), and Volume/Page reference',
  date_coverage: 'Continuous EC "From–To" date range and pre-digitization coverage',
  boundaries_extent: 'Area, units, and four-side boundary description across Deed, EC, and RoR',
  ocr_scan_quality: 'Scanned/handwritten OCR legibility and digit/letter verification',
};

export const MATCH_OUTCOMES = {
  matched: 'Matches across official copies inspected',
  spelling_variant: 'Minor spelling or transliteration variant (needs verification note)',
  ocr_suspected: 'Suspected OCR or transcription slip (e.g., 0/O, 1/I, 5/S, 8/B)',
  mismatch_conflict: 'Conflicting numbers, names, or SROs across documents',
  missing_unreadable: 'Missing or unreadable on one or more extracts',
};

export const VERIFICATION_STATES = {
  verified_official: 'Verified against official portal or stamped/DSC copy',
  stale: 'Stale (checked over 180 days ago — re-verify on official portal)',
  conflicting: 'Conflicting values across rules or extracts',
  expired: 'Expired or superseded portal rule / provisional extract',
  missing: 'Missing required identifier, date range, or source URL',
  unverified: 'Unverified note or unreviewed OCR extract',
};

/** Reference State/UT registry authority metadata (guidance starting points; confirm locally). */
export const STATE_AUTHORITY_PROFILES = {
  maharashtra: {
    stateUt: 'Maharashtra',
    registryDepartment: 'Inspector General of Registration & Controller of Stamps (IGR Maharashtra)',
    portalUrl: 'https://igrmaharashtra.gov.in/',
    revenuePortalUrl: 'https://bhulekh.mahabhumi.gov.in/',
    rorName: '7/12 Extract (Satbara), 8A & Mutation Extract (Ferfar)',
    registryOutputName: 'Index II / Search Report & Certified Deed Copy (e-Search)',
    typicalDigitizedNote: 'Online e-Search commonly covers 2002 onwards (varies by SRO); 1985–2001/older records may require manual SRO search.',
  },
  karnataka: {
    stateUt: 'Karnataka',
    registryDepartment: 'Department of Stamps & Registration (Kaveri 2.0)',
    portalUrl: 'https://kaveri.karnataka.gov.in/',
    revenuePortalUrl: 'https://landrecords.karnataka.gov.in/',
    rorName: 'RTC / Pahani & Mutation Register (MR)',
    registryOutputName: 'Form 15 / Form 16 Nil Encumbrance Certificate & Certified Copy',
    typicalDigitizedNote: 'Computerized Kaveri records generally start around 2004 (varies by SRO); pre-computerization years require Form 22 counter application.',
  },
  tamil_nadu: {
    stateUt: 'Tamil Nadu',
    registryDepartment: 'Registration Department, Government of Tamil Nadu (TNREGINET)',
    portalUrl: 'https://tnreginet.gov.in/',
    revenuePortalUrl: 'https://eservices.tn.gov.in/',
    rorName: 'Patta, Chitta, A-Register & Field Measurement Book (FMB)',
    registryOutputName: 'Form 15 / Form 16 Nil EC & Certified Copy of Registered Document',
    typicalDigitizedNote: 'TNREGINET digitized indexes commonly extend back to 1975/1987 depending on SRO; verify pre-digitization year per SRO.',
  },
  ngdrs_general: {
    stateUt: 'NGDRS Participating States & UTs (or State IGR Portal)',
    registryDepartment: 'State Registration & Stamps Department / DoLR NGDRS',
    portalUrl: 'https://dolr.gov.in/',
    revenuePortalUrl: 'https://dilrmp.gov.in/',
    rorName: 'Khatauni / Khasra / Jamabandi / ROR (varies by State Revenue Code)',
    registryOutputName: 'Certified Deed Copy, Book 1 Index Search, and Encumbrance Statement',
    typicalDigitizedNote: 'Portal coverage years differ by district and SRO merger history; verify exact computerized cut-off date before relying on an online Nil EC.',
  },
};

export const REGISTRY_ROLES = ['citizen', 'reviewer', 'moderator', 'admin'];

const ROLE_ACTIONS = {
  view_guide: REGISTRY_ROLES,
  draft_checklist: REGISTRY_ROLES,
  export_privacy_safe_packet: REGISTRY_ROLES,
  flag_discrepancy: REGISTRY_ROLES,
  verify_source_rule: ['reviewer', 'moderator', 'admin'],
  approve_ocr_review: ['reviewer', 'moderator', 'admin'],
  moderate_discrepancy: ['reviewer', 'moderator', 'admin'],
  publish_portal_change: ['moderator', 'admin'],
  archive_superseded_rule: ['moderator', 'admin'],
  manage_registry_config: ['admin'],
};

const OFFICIAL_PROVENANCE = ['sroCertified', 'igrPortal', 'revenuePortal', 'courtOrNotice'];

const SENSITIVE_ID_RE =
  /\b(voter\s*id|epic\s*(no|number|#)|passport\s*(no|number|#)|driving\s*licen[cs]e\s*(no|number|#)|dl\s*(no|number)|ration\s*card\s*(no|number|#)|otp|password|passcode|pin\s*number|secret\s*key|cvv|biometric)\b/i;
const FULL_DEED_BOILERPLATE_RE =
  /\b(this\s+deed\s+of\s+(sale|conveyance|gift|mortgage)|witnesseth\s+that\s+in\s+consideration|in\s+witness\s+whereof\s+the\s+parties|full\s+deed\s+copy|schedule\s+of\s+the\s+property\s+hereinbefore)\b/i;

export const normKey = (s) => (typeof s === 'string' ? s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() : '');
const idSlug = (s) => normKey(s).replace(/\s+/g, '-') || 'group';

function isOfficialGovUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && /(^|\.)(gov\.in|nic\.in)$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Sanitize client/boundary text: strips control characters, strips HTML angle-bracket tags,
 * collapses excessive whitespace, and enforces a bounded length.
 */
export function sanitizeTextInput(raw, { maxLength = 500, multiline = false } = {}) {
  if (typeof raw !== 'string') return '';
  let text = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    const keepNewline = multiline && (code === 10 || code === 13);
    if ((code >= 32 && code !== 127) || keepNewline) text += raw[i];
  }
  text = text.replace(/<[^>]*>/g, ' ').replace(/[<>]/g, '');
  text = multiline
    ? text.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n')
    : text.replace(/\s+/g, ' ');
  text = text.trim();
  if (text.length > maxLength) text = text.slice(0, maxLength).trim();
  return text;
}

/**
 * Detect identity numbers (Aadhaar, PAN, phone, email, IFSC, Voter ID, Passport, DL, OTP)
 * or full deed text dumps that should not be stored or exported by default.
 */
export function detectSensitiveDeedOrIdentityExposure(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const found = new Set(findPersonalIdentifiers(text));
  if (SENSITIVE_ID_RE.test(text)) found.add('identity_document_ref');
  if (FULL_DEED_BOILERPLATE_RE.test(text) || text.trim().length > MAX_DEED_SNIPPET_CHARS) {
    found.add('full_deed_text_risk');
  }
  return [...found];
}

/** Redact sensitive identity patterns before adding text to diagnostics, audit logs, or exports. */
export function redactPrivacySensitiveValues(text) {
  if (typeof text !== 'string' || !text) return '';
  return sanitizeTextInput(text, { maxLength: 1000, multiline: true })
    .replace(/(?<!\d)(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})(?!\d)/g, '[REDACTED-12D-ID]')
    .replace(/(?<![A-Za-z])[A-Z]{3}[PCHABGJLFT][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/g, '[REDACTED-PAN]')
    .replace(/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, '[REDACTED-PHONE]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[REDACTED-EMAIL]')
    .replace(/(?<![A-Za-z])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/g, '[REDACTED-IFSC]')
    .replace(/\b(voter\s*id|epic|passport|driving\s*licen[cs]e|ration\s*card|otp|password|pin\s*number)\b[^,\n;]*/gi, '[REDACTED-CREDENTIAL-OR-ID]');
}

/**
 * Normalize parcel / survey / khasra / plot / flat identifiers while preserving
 * sub-division separators ("/" and "-") and trimming leading zeros in numeric stems.
 */
export function normalizeParcelIdentifier(raw) {
  if (typeof raw !== 'string') return '';
  let s = sanitizeTextInput(raw, { maxLength: 120 }).toLowerCase();
  s = s.replace(/\b(survey|sy|sr|s|khasra|kh|khata|khatauni|gat|cts|t\.?s\.?|ts|plot|flat|door|block|hissa|sub[\s-]?div(?:ision)?|no|number)\b\.?/gi, ' ');
  s = s.replace(/\s*\/\s*/g, '/').replace(/\s*-\s*/g, '-');
  s = s.replace(/[^a-z0-9/-]+/g, ' ').trim().replace(/\s+/g, '-');
  s = s.replace(/^[-/]+|[-/]+$/g, '');
  s = s
    .split('/')
    .map((seg) => seg.split('-').map((part) => (/^\d+$/.test(part) ? String(Number(part)) : part)).join('-'))
    .join('/');
  return s;
}

/** Split a normalized parcel identifier into full form, parent parcel stem, and sub-division suffix. */
export function parseParcelIdentifierParts(raw) {
  const full = normalizeParcelIdentifier(raw);
  if (!full) return { full: '', parent: '', subDivision: '', hasSubdivision: false };
  const slashIdx = full.indexOf('/');
  const dashIdx = full.indexOf('-');
  const cuts = [slashIdx, dashIdx].filter((i) => i !== -1);
  const idx = cuts.length ? Math.min(...cuts) : -1;
  if (idx === -1) return { full, parent: full, subDivision: '', hasSubdivision: false };
  return {
    full,
    parent: full.slice(0, idx),
    subDivision: full.slice(idx + 1),
    hasSubdivision: true,
  };
}

/**
 * Fold common OCR / handwritten scan homoglyphs (0/O, 1/I/l, 5/S, 8/B, 2/Z)
 * to detect likely OCR misreadings in registration or survey references.
 */
export function normalizeForOcrComparison(raw) {
  if (typeof raw !== 'string') return '';
  return sanitizeTextInput(raw, { maxLength: 160 })
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/Z/g, '2');
}

/** True when two non-identical strings collapse to the same OCR-folded form. */
export function areLikelyOcrConfused(a, b) {
  const cleanA = sanitizeTextInput(String(a || ''), { maxLength: 160 }).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanB = sanitizeTextInput(String(b || ''), { maxLength: 160 }).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanA || !cleanB || cleanA === cleanB) return { similarByOcr: false, foldedA: cleanA, foldedB: cleanB };
  const foldedA = normalizeForOcrComparison(a);
  const foldedB = normalizeForOcrComparison(b);
  return {
    similarByOcr: Boolean(foldedA && foldedA === foldedB),
    foldedA,
    foldedB,
  };
}

/** Normalize person/party names across deeds, EC indexes, and revenue RoRs without storing PII. */
export function normalizePersonName(raw) {
  if (typeof raw !== 'string') return '';
  return sanitizeTextInput(raw, { maxLength: 160 })
    .toLowerCase()
    .replace(/\b(shri|smt|kumari|late|mr|mrs|ms|dr|s\/o|w\/o|d\/o|c\/o)\b\.?/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Merge valid [from, to] ISO-day intervals and find any uncovered gaps between consecutive intervals.
 * Adjacent days (e.g. 2015-12-31 followed by 2016-01-01) are continuous with zero gap.
 */
export function mergeAndFindDateGaps(intervals) {
  const valid = [];
  const invalid = [];
  for (const item of Array.isArray(intervals) ? intervals : []) {
    if (!item || !isIsoDay(item.from) || !isIsoDay(item.to) || item.to < item.from) {
      invalid.push(item);
      continue;
    }
    valid.push({ ...item });
  }
  valid.sort((a, b) => (a.from === b.from ? (a.to < b.to ? -1 : a.to > b.to ? 1 : 0) : a.from < b.from ? -1 : 1));

  const covered = [];
  const gaps = [];
  for (const iv of valid) {
    if (!covered.length) {
      covered.push({ from: iv.from, to: iv.to, ids: [iv.id] });
      continue;
    }
    const last = covered[covered.length - 1];
    const nextExpected = addDays(last.to, 1);
    if (iv.from <= nextExpected) {
      if (iv.to > last.to) last.to = iv.to;
      last.ids.push(iv.id);
    } else {
      const missingDays = daysBetween(last.to, iv.from) - 1;
      gaps.push({
        gapFrom: nextExpected,
        gapTo: addDays(iv.from, -1),
        missingDays,
        afterIds: [...last.ids],
        beforeId: iv.id,
      });
      covered.push({ from: iv.from, to: iv.to, ids: [iv.id] });
    }
  }
  const totalCoveredDays = covered.reduce((sum, c) => sum + daysBetween(c.from, c.to) + 1, 0);
  const totalMissingDays = gaps.reduce((sum, g) => sum + g.missingDays, 0);
  return { covered, gaps, invalid, totalCoveredDays, totalMissingDays };
}

/**
 * Evaluate encumbrance / registration search date-range coverage, pre-digitization gaps,
 * multi-window gaps, recommended 13y / 30y spans, and post-search tail gaps.
 */
export function checkSearchDateCoverage(stateRules, docRecords, today = CHECKED) {
  const out = [];
  const searchDocs = docRecords.filter((d) =>
    ['encumbrance_statement', 'registration_search'].includes(val(d, 'documentKind')),
  );
  const byGroup = new Map();
  for (const d of searchDocs) {
    const gk = normKey(val(d, 'recordGroupKey')) || d.id;
    if (!byGroup.has(gk)) byGroup.set(gk, []);
    byGroup.get(gk).push(d);
  }

  for (const d of searchDocs) {
    const from = val(d, 'searchFromDate');
    const to = val(d, 'searchToDate');
    const label = val(d, 'docNumberRef') || val(d, 'recordGroupKey') || d.id;
    const stateKey = normKey(val(d, 'stateKey'));
    const matchingRule = stateRules.find(
      (r) => normKey(val(r, 'stateKey')) === stateKey && val(r, 'officeKind') === 'sro_igr',
    );
    const digitizedFrom = matchingRule ? val(matchingRule, 'digitizedFromDate') : null;

    if (!from || !to) {
      out.push({
        id: `${d.id}-missing-search-range`,
        level: 'gap',
        recordIds: [d.id],
        text: `Search record "${label}" is missing its Search From or Search To date. Record the exact queried date range so gaps can be checked.`,
      });
      continue;
    }

    if (to < from) {
      out.push({
        id: `${d.id}-inverted-search-range`,
        level: 'check',
        recordIds: [d.id],
        text: `Search record "${label}" has Search To date (${to}) earlier than Search From date (${from}). Correct the entered search window.`,
        calculation: [`from: ${from}`, `to: ${to}`],
      });
      continue;
    }

    const spanDays = daysBetween(from, to) + 1;
    if (spanDays < LOAN_EC_MIN_DAYS) {
      out.push({
        id: `${d.id}-short-window`,
        level: 'check',
        recordIds: [d.id],
        text: `Search "${label}" covers ${spanDays} days (${from} to ${to}), which is under ${LOAN_EC_MIN_YEARS} years (standard bank loan check) and under ${PURCHASE_EC_MIN_YEARS} years (recommended purchase chain check). Confirm whether earlier deeds or mortgages could precede ${from}.`,
        calculation: [`${to} - ${from} + 1 = ${spanDays} days (< ${LOAN_EC_MIN_DAYS} days / ${LOAN_EC_MIN_YEARS} years)`],
      });
    } else if (spanDays < PURCHASE_EC_MIN_DAYS) {
      out.push({
        id: `${d.id}-sub30-window`,
        level: 'note',
        recordIds: [d.id],
        text: `Search "${label}" covers ${spanDays} days (${from} to ${to}) — at least ${LOAN_EC_MIN_YEARS} years, but shorter than a ${PURCHASE_EC_MIN_YEARS}-year acquisition chain check. For property purchase, extend the search back 30–35 years or to the mother deed.`,
        calculation: [`${to} - ${from} + 1 = ${spanDays} days (< ${PURCHASE_EC_MIN_DAYS} days / ${PURCHASE_EC_MIN_YEARS} years)`],
      });
    }

    if (digitizedFrom && from < digitizedFrom && val(d, 'copyGrade') !== 'manual_index_extract') {
      const preDays = daysBetween(from, digitizedFrom);
      out.push({
        id: `${d.id}-predigitization-gap`,
        level: 'check',
        recordIds: matchingRule ? [d.id, matchingRule.id] : [d.id],
        text: `Search "${label}" starts on ${from}, which is ${preDays} days before the SRO portal's computerized date (${digitizedFrom}). Online portals skip records prior to ${digitizedFrom}; apply at the Sub-Registrar Office counter (e.g. Form 22 / manual register inspection) for ${from} to ${addDays(digitizedFrom, -1)}.`,
        calculation: [
          `Requested start: ${from}`,
          `Portal digitized from: ${digitizedFrom} (${preDays} pre-digitization days unverified online)`,
        ],
      });
    }
  }

  for (const [gk, list] of byGroup.entries()) {
    const groupSlug = idSlug(val(list[0], 'recordGroupKey') || gk);
    const valid = list
      .filter((d) => val(d, 'searchFromDate') && val(d, 'searchToDate') && val(d, 'searchToDate') >= val(d, 'searchFromDate'))
      .map((d) => ({ id: d.id, from: val(d, 'searchFromDate'), to: val(d, 'searchToDate') }));
    if (!valid.length) continue;

    const merged = mergeAndFindDateGaps(valid);
    for (const gap of merged.gaps) {
      out.push({
        id: `${groupSlug}-${gap.gapFrom}-date-gap`,
        level: 'check',
        recordIds: [...gap.afterIds, gap.beforeId],
        text: `Date-range gap of ${gap.missingDays} day(s) in group "${val(list[0], 'recordGroupKey') || gk}" between ${gap.gapFrom} and ${gap.gapTo}. Obtain a supplementary encumbrance search covering ${gap.gapFrom} to ${gap.gapTo} so intervening deeds or mortgages are not missed.`,
        calculation: [`Uncovered window: ${gap.gapFrom} to ${gap.gapTo} (${gap.missingDays} days)`],
      });
    }

    const latestTo = merged.covered[merged.covered.length - 1]?.to;
    if (latestTo && latestTo < today) {
      const tailDays = daysBetween(latestTo, today);
      out.push({
        id: `${groupSlug}-post-search-tail`,
        level: tailDays > 30 ? 'check' : 'note',
        recordIds: list.map((d) => d.id),
        text: `Latest search for "${val(list[0], 'recordGroupKey') || gk}" ends on ${latestTo} (${tailDays} day(s) before ${today}). Transactions registered after ${latestTo} will not appear until an updated EC up to the current date is retrieved.`,
        calculation: [`${today} - ${latestTo} = ${tailDays} uncovered trailing days`],
      });
    }
  }

  return out;
}

/**
 * Normalize parcel identifiers across records in each group, detect sub-division vs. parent ambiguity,
 * flag resurvey old-vs-new parcel shifts, and report identifier mismatches across Deed, EC, and RoR.
 */
export function detectParcelVariantsAndMismatches(docRecords) {
  const out = [];
  const byGroup = new Map();
  for (const d of docRecords) {
    const gk = normKey(val(d, 'recordGroupKey')) || d.id;
    if (!byGroup.has(gk)) byGroup.set(gk, []);
    byGroup.get(gk).push(d);
  }

  for (const [gk, list] of byGroup.entries()) {
    const groupLabel = val(list[0], 'recordGroupKey') || gk;
    const groupSlug = idSlug(groupLabel);
    const withParcel = [];
    for (const d of list) {
      const rawId = val(d, 'parcelIdentifier');
      const prevId = val(d, 'previousParcelIdentifier');
      const parts = parseParcelIdentifierParts(rawId);
      if (!parts.full) {
        out.push({
          id: `${d.id}-missing-parcel-id`,
          level: 'gap',
          recordIds: [d.id],
          text: `Record "${val(d, 'docNumberRef') || d.id}" has no Survey / Khasra / Plot / Flat identifier entered.`,
        });
        continue;
      }
      withParcel.push({ doc: d, rawId, parts });
      if (prevId) {
        const prevNorm = normalizeParcelIdentifier(prevId);
        if (prevNorm && prevNorm !== parts.full) {
          out.push({
            id: `${d.id}-resurvey-variant`,
            level: 'note',
            recordIds: [d.id],
            text: `Record "${val(d, 'docNumberRef') || d.id}" lists current parcel "${rawId}" (norm: ${parts.full}) and prior/pre-resurvey parcel "${prevId}" (norm: ${prevNorm}). Query historical encumbrance searches under BOTH identifiers so deeds before resurvey/town-survey conversion are not missed.`,
            calculation: [`Normalized current: ${parts.full}`, `Normalized prior: ${prevNorm}`],
          });
        }
      }
    }

    if (withParcel.length < 2) continue;

    const fullSet = new Set(withParcel.map((x) => x.parts.full));
    const parentMap = new Map();
    for (const entry of withParcel) {
      if (!parentMap.has(entry.parts.parent)) parentMap.set(entry.parts.parent, []);
      parentMap.get(entry.parts.parent).push(entry);
    }

    if (fullSet.size > 1) {
      for (const [parent, entries] of parentMap.entries()) {
        const distinctInParent = new Set(entries.map((e) => e.parts.full));
        if (distinctInParent.has(parent) && distinctInParent.size > 1) {
          const subs = [...distinctInParent].filter((x) => x !== parent);
          out.push({
            id: `${groupSlug}-${idSlug(parent)}-subdivision-ambiguity`,
            level: 'check',
            recordIds: entries.map((e) => e.doc.id),
            text: `Group "${groupLabel}" mixes parent parcel "${parent}" and sub-divided parcel(s) (${subs.join(', ')}). Check both the parent survey number and sub-division/hissa in Book 1 EC and the Revenue FMB/sketch so prior parent charges are not missed.`,
            calculation: entries.map((e) => `${DOCUMENT_KINDS[val(e.doc, 'documentKind')]?.split(' (')[0] || e.doc.id}: "${e.rawId}" -> ${e.parts.full}`),
          });
        }
      }

      const unrelated = [...parentMap.keys()];
      if (unrelated.length > 1) {
        out.push({
          id: `${groupSlug}-parcel-mismatch`,
          level: 'check',
          recordIds: withParcel.map((x) => x.doc.id),
          text: `Documents in group "${groupLabel}" cite different parcel stems (${unrelated.join(' vs. ')}). Verify whether one record uses a Plot/Flat No. while another uses a Survey/Khasra No., or whether a wrong parcel was searched.`,
          calculation: withParcel.map((x) => `${val(x.doc, 'docNumberRef') || x.doc.id}: "${x.rawId}" (norm: ${x.parts.full})`),
        });
      }
    }
  }

  return out;
}

/**
 * Separate Certified Deed Copy, Registration Search, Encumbrance Statement, and Revenue Record;
 * attach mandatory title-limitation warnings on EC / Nil EC; check OCR and party/reference alignment.
 */
export function documentDistinctionAndReviewFindings(docRecords, reviewNotes) {
  const out = [];
  const byGroup = new Map();
  for (const d of docRecords) {
    const gk = normKey(val(d, 'recordGroupKey')) || d.id;
    if (!byGroup.has(gk)) byGroup.set(gk, []);
    byGroup.get(gk).push(d);
  }

  for (const [gk, list] of byGroup.entries()) {
    const groupLabel = val(list[0], 'recordGroupKey') || gk;
    const groupSlug = idSlug(groupLabel);
    const kinds = new Set(list.map((d) => val(d, 'documentKind')));
    const hasRoR = kinds.has('revenue_record');
    const hasEc = kinds.has('encumbrance_statement');
    const hasDeed = kinds.has('certified_deed_copy');
    const hasSearch = kinds.has('registration_search');

    if (hasRoR && !hasEc && !hasDeed) {
      out.push({
        id: `${groupSlug}-ror-only-warning`,
        level: 'check',
        recordIds: list.map((d) => d.id),
        text: `Group "${groupLabel}" has only a Revenue Record of Rights (RoR / 7/12 / Patta / Khatauni / RTC). A revenue record reflects fiscal/revenue possession and mutation entries, NOT registered mortgages or full chain of title; obtain a Sub-Registrar Encumbrance Certificate and Certified Deed Copy separately.`,
      });
    }

    if (hasSearch && !hasDeed) {
      out.push({
        id: `${groupSlug}-index-not-deed`,
        level: 'note',
        recordIds: list.map((d) => d.id),
        text: `Group "${groupLabel}" includes a Registration Index Search without a Certified Deed Copy. An index extract shows summary metadata only; inspect the Certified Deed Copy (Sec 57) for exact covenants, boundaries, consideration, and recitals.`,
      });
    }

    // Cross-check village/ward, SRO office, party names, and OCR variants across documents in the same group
    const villages = new Set(list.map((d) => normKey(val(d, 'villageOrWard'))).filter(Boolean));
    if (villages.size > 1) {
      out.push({
        id: `${groupSlug}-village-ward-mismatch`,
        level: 'check',
        recordIds: list.map((d) => d.id),
        text: `Group "${groupLabel}" lists multiple villages/wards (${[...new Set(list.map((d) => val(d, 'villageOrWard')).filter(Boolean))].join(' vs. ')}). Nearby revenue villages often reuse identical survey numbers; confirm the exact village before relying on an EC.`,
      });
    }

    const sroOffices = new Set(
      list.filter((d) => val(d, 'issuingOffice') === 'sro_igr').map((d) => normKey(val(d, 'sroOrOfficeName'))).filter(Boolean),
    );
    if (sroOffices.size > 1) {
      out.push({
        id: `${groupSlug}-sro-office-mismatch`,
        level: 'note',
        recordIds: list.filter((d) => val(d, 'issuingOffice') === 'sro_igr').map((d) => d.id),
        text: `SRO extracts in group "${groupLabel}" come from different Sub-Registrar Offices (${[...new Set(list.filter((d) => val(d, 'issuingOffice') === 'sro_igr').map((d) => val(d, 'sroOrOfficeName')).filter(Boolean))].join(' vs. ')}). Confirm whether an SRO boundary bifurcation shifted jurisdiction between transaction years.`,
      });
    }

    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const docRefA = val(a, 'docNumberRef');
        const docRefB = val(b, 'docNumberRef');
        const ocrRef = docRefA && docRefB ? areLikelyOcrConfused(docRefA, docRefB) : { similarByOcr: false };
        if (ocrRef.similarByOcr) {
          out.push({
            id: `${a.id}-${b.id}-ocr-ref-confusion`,
            level: 'check',
            recordIds: [a.id, b.id],
            text: `Document references "${docRefA}" and "${docRefB}" differ only by characters frequently confused in OCR/handwritten scans (0/O, 1/I/l, 5/S, 8/B). Verify against the original wet-sealed or DSC document.`,
            calculation: [`OCR-folded match: ${ocrRef.foldedA}`],
          });
        }

        const sameRef = docRefA && docRefB && (normKey(docRefA) === normKey(docRefB) || ocrRef.similarByOcr);
        const execA = normalizePersonName(val(a, 'executantNameRef'));
        const execB = normalizePersonName(val(b, 'executantNameRef'));
        if (sameRef && execA && execB && execA !== execB) {
          const samePrefix = execA.slice(0, 4) === execB.slice(0, 4);
          out.push({
            id: `${a.id}-${b.id}-executant-mismatch`,
            level: 'check',
            recordIds: [a.id, b.id],
            text: `Executant names differ for the same reference ("${docRefA}") between "${val(a, 'executantNameRef')}" and "${val(b, 'executantNameRef')}"${samePrefix ? ' (possible spelling or OCR slip)' : ''}.`,
          });
        }

        const buyerA = normalizePersonName(val(a, 'claimantNameRef'));
        const buyerB = normalizePersonName(val(b, 'claimantNameRef'));
        if (buyerA && buyerB && buyerA !== buyerB) {
          const samePrefix = buyerA.slice(0, 4) === buyerB.slice(0, 4);
          out.push({
            id: `${a.id}-${b.id}-name-mismatch`,
            level: 'check',
            recordIds: [a.id, b.id],
            text: `Claimant / holder names differ between "${val(a, 'docNumberRef') || a.id}" ("${val(a, 'claimantNameRef')}") and "${val(b, 'docNumberRef') || b.id}" ("${val(b, 'claimantNameRef')}")${samePrefix ? ' (possible spelling or transliteration slip)' : ''}. Reconcile name spelling across Deed Copy, EC, and Revenue RoR.`,
          });
        }
      }
    }
  }

  for (const d of docRecords) {
    const kind = val(d, 'documentKind');
    const grade = val(d, 'copyGrade');
    const book = val(d, 'bookNumber');
    const label = val(d, 'docNumberRef') || val(d, 'recordGroupKey') || d.id;

    if (kind === 'encumbrance_statement') {
      const count = val(d, 'registeredEntriesCount');
      out.push({
        id: `${d.id}-ec-title-limitation`,
        level: 'note',
        recordIds: [d.id],
        text: count === 0
          ? `Encumbrance record "${label}" shows 0 registered Book 1 entries (Nil EC). A Nil EC does NOT establish clear legal title and may NOT reveal unregistered equitable mortgages, Book 3 Wills, Book 4 POAs, unnotified civil suits (lis pendens), tax arrears, or pre-digitization manual entries.`
          : `Encumbrance record "${label}" reflects only registered non-testamentary entries in Book 1 at the queried SRO for the selected window. It does NOT establish ownership or uncover unregistered mortgages, Book 3 Wills, unnotified court stays, or statutory tax liens.`,
      });
    }

    if (['certified_deed_copy', 'encumbrance_statement'].includes(kind) && val(d, 'issuingOffice') === 'revenue_tehsil') {
      out.push({
        id: `${d.id}-office-kind-mismatch`,
        level: 'check',
        recordIds: [d.id],
        text: `Record "${label}" is marked "${DOCUMENT_KINDS[kind]?.split(' (')[0]}" but lists Revenue/Tehsildar as issuing office. Certified deed copies and Encumbrance Certificates are issued by the Sub-Registrar Office (IGR) under Sec 57 of the Registration Act, 1908, whereas Revenue offices issue RoRs/mutation extracts.`,
      });
    }

    if (kind === 'encumbrance_statement' && ['book_3', 'book_4'].includes(book)) {
      out.push({
        id: `${d.id}-book-scope-note`,
        level: 'check',
        recordIds: [d.id],
        text: `Record "${label}" selects ${REGISTRATION_BOOKS[book]}. Standard Encumbrance Certificates search Book 1 only; Book 3 Wills and Book 4 miscellaneous documents are not returned by an ordinary property EC.`,
      });
    }

    if (grade === 'informational_web') {
      out.push({
        id: `${d.id}-informational-copy-only`,
        level: 'note',
        recordIds: [d.id],
        text: `Record "${label}" is an informational unsigned web printout. Obtain a digitally signed (DSC/QR) or wet-sealed certified extract from the issuing office before relying on it for banking, mutation, or legal proceedings.`,
      });
    }

    if (val(d, 'extractionConfidence') === 'summary') {
      out.push({
        id: `${d.id}-summary-confidence`,
        level: 'note',
        recordIds: [d.id],
        text: `Record "${label}" is a user summary rather than verbatim extract values. Confirm exact registration numbers, survey sub-divisions, and names against the official certified copy.`,
      });
    } else if (val(d, 'extractionConfidence') === 'ocr' && val(d, 'ocrSecondReviewed') !== 'yes') {
      out.push({
        id: `${d.id}-ocr-unreviewed`,
        level: 'check',
        recordIds: [d.id],
        text: `Record "${label}" was read via OCR or manual transcription from a scanned/handwritten page without second-person verification. Check digits (0/O, 1/I, 5/S, 8/B) and survey slashes ("/") against the official copy.`,
      });
    }

    const unreadable = ['docNumberRef', 'parcelIdentifier', 'registrationOrIssueDate'].filter((f) => stateOf(d, f) === 'unreadable');
    if (unreadable.length) {
      out.push({
        id: `${d.id}-unreadable-fields`,
        level: 'gap',
        recordIds: [d.id],
        text: `Record "${label}" has unreadable scanned field(s): ${unreadable.join(', ')}. Request a fresh certified copy or inspect the physical SRO volume/index register.`,
      });
    }

    if (!OFFICIAL_PROVENANCE.includes(d.provenance)) {
      out.push({
        id: `${d.id}-unverified-provenance`,
        level: 'note',
        recordIds: [d.id],
        text: `Record "${label}" was entered from an unverified note rather than an official IGR/Revenue extract. Confirm details directly on the State portal or SRO.`,
      });
    }
  }

  for (const rn of reviewNotes) {
    const outcome = val(rn, 'matchOutcome');
    if (['ocr_suspected', 'mismatch_conflict', 'missing_unreadable'].includes(outcome)) {
      out.push({
        id: `${rn.id}-review-flagged`,
        level: 'check',
        recordIds: [rn.id],
        text: `Review check (${REVIEW_AREAS[val(rn, 'reviewArea')] || 'item'}) flagged "${MATCH_OUTCOMES[outcome]}". Compare Deed ("${val(rn, 'deedValue') || '?'}"), EC ("${val(rn, 'ecOrIndexValue') || '?'}"), and RoR ("${val(rn, 'revenueValue') || '?'}") before proceeding.`,
      });
    }
    if (val(rn, 'ocrConfidence') === 'ocr' && val(rn, 'reviewedBySecondPerson') !== 'yes') {
      out.push({
        id: `${rn.id}-review-ocr-pending`,
        level: 'note',
        recordIds: [rn.id],
        text: `Review check "${rn.id}" uses OCR-extracted text without second-person verification against the official certified copy.`,
      });
    }
  }

  return out;
}

/**
 * Evaluate State portal changes, migrations, SRO splits, expiry dates, source URLs,
 * conflicting State rules, and 180-day online freshness.
 */
export function statePortalAndFreshnessFindings(stateRules, allRecords, today = CHECKED) {
  const out = [];
  if (!stateRules.length) {
    out.push({
      id: 'state-rule-missing',
      level: 'gap',
      text: 'No State registry & portal rule record is entered yet. Add your State/UT IGR portal and SRO rule with its computerized coverage start date and official URL.',
    });
  }

  const byStateKey = new Map();
  for (const r of stateRules) {
    const sk = normKey(val(r, 'stateKey')) || r.id;
    if (!byStateKey.has(sk)) byStateKey.set(sk, []);
    byStateKey.get(sk).push(r);

    const label = `${val(r, 'stateUt') || '?'} (${val(r, 'sroOrDistrictOffice') || val(r, 'stateKey')})`;
    const url = val(r, 'sourceUrl');
    const portalStatus = val(r, 'portalStatus');
    const eff = val(r, 'effectiveFrom');
    const pub = val(r, 'publishedOn');
    const exp = val(r, 'expiresOn');

    if (!url || !isOfficialGovUrl(url)) {
      out.push({
        id: `${r.id}-non-official-url`,
        level: 'check',
        recordIds: [r.id],
        text: `State portal rule "${label}" lacks a verified https .gov.in or .nic.in source URL. Confirm the State IGR/Revenue portal through igod.gov.in or services.india.gov.in.`,
      });
    }
    if (eff && exp && exp < eff) {
      out.push({
        id: `${r.id}-rule-date-inverted`,
        level: 'check',
        recordIds: [r.id],
        text: `State portal rule "${label}" has an expiry/superseded date (${exp}) earlier than its effective date (${eff}).`,
      });
    } else if (exp && exp < today) {
      out.push({
        id: `${r.id}-rule-expired`,
        level: 'check',
        recordIds: [r.id],
        text: `State portal rule "${label}" expired or was superseded on ${exp} (${daysBetween(exp, today)} days ago).${val(r, 'supersededByRef') ? ` See replacement rule "${val(r, 'supersededByRef')}".` : ' Verify the current State IGR workflow.'}`,
        calculation: [`${today} - ${exp} = ${daysBetween(exp, today)} days past expiry`],
      });
    }
    if (pub && eff && eff < pub) {
      out.push({
        id: `${r.id}-effective-before-pub`,
        level: 'note',
        recordIds: [r.id],
        text: `State portal rule "${label}" states effective date (${eff}) earlier than publication date (${pub}); verify whether retrospective portal migration applies.`,
      });
    }
    if (portalStatus === 'migrated') {
      out.push({
        id: `${r.id}-portal-migrated`,
        level: 'check',
        recordIds: [r.id],
        text: `Portal "${val(r, 'portalName') || label}" is marked migrated/replaced${val(r, 'supersededByRef') ? ` (${val(r, 'supersededByRef')})` : ''}. Do not rely on old bookmarks or cached layouts; re-check identifier fields and fee rules on the new portal.`,
      });
    } else if (portalStatus === 'degraded_timeout') {
      out.push({
        id: `${r.id}-portal-degraded`,
        level: 'check',
        recordIds: [r.id],
        text: `Portal "${val(r, 'portalName') || label}" is marked degraded or timing out. Retry with a narrower date range or file a manual counter request (${val(r, 'manualFormRef') || 'Form 22 / SRO counter'}).`,
      });
    } else if (portalStatus === 'sro_split') {
      out.push({
        id: `${r.id}-sro-split`,
        level: 'check',
        recordIds: [r.id],
        text: `SRO jurisdiction "${label}" underwent reorganization or split. Older deeds may be archived under the parent SRO, while newer deeds sit in the newly carved SRO — search both offices.`,
      });
    } else if (portalStatus === 'unverified') {
      out.push({
        id: `${r.id}-portal-unverified`,
        level: 'note',
        recordIds: [r.id],
        text: `State rule "${label}" has not yet been verified against the State IGR/Revenue directory.`,
      });
    }
  }

  for (const list of byStateKey.values()) {
    if (list.length < 2) continue;
    const active = list.filter((r) => !val(r, 'expiresOn') || val(r, 'expiresOn') >= today);
    if (active.length > 1) {
      const portals = new Set(active.map((r) => normKey(val(r, 'portalName'))).filter(Boolean));
      const cutoffs = new Set(active.map((r) => val(r, 'digitizedFromDate')).filter(Boolean));
      if (portals.size > 1 || cutoffs.size > 1) {
        out.push({
          id: `${active[0].id}-conflicting-state-rules`,
          level: 'check',
          recordIds: active.map((r) => r.id),
          text: `State key "${val(active[0], 'stateKey')}" has ${active.length} overlapping active rules listing different portals or digitization cutoff dates. Mark the older portal rule expired/superseded.`,
          calculation: active.map((r) => `${r.id}: ${val(r, 'portalName')} (digitized from ${val(r, 'digitizedFromDate') || 'unknown'})`),
        });
      }
    }
  }

  for (const r of allRecords) {
    const seen = val(r, 'checkedOn');
    const age = seen ? daysBetween(seen, today) : null;
    if (age !== null && age > FRESH_DAYS) {
      out.push({
        id: `${r.id}-stale-online-check`,
        level: 'check',
        recordIds: [r.id],
        text: `Online record "${r.id}" was last checked ${age} days ago (over ${FRESH_DAYS} days). Re-verify current State portal availability, fees, and registry index status.`,
        calculation: [`${today} - ${seen} = ${age} days (re-check after ${FRESH_DAYS})`],
      });
    }
  }

  return out;
}

/**
 * Validate retrieval request status transitions, fees, SLA timelines, and portal-change notices.
 */
export function retrievalRequestFindings(requests, stateRules, today = CHECKED) {
  const out = [];
  const stateKeys = new Set(stateRules.map((r) => normKey(val(r, 'stateKey'))).filter(Boolean));

  for (const req of requests) {
    const label = val(req, 'applicationRef') || val(req, 'recordGroupKey') || req.id;
    const prev = val(req, 'previousStatus');
    const curr = val(req, 'currentStatus');
    const appliedOn = val(req, 'appliedOn');
    const closedOn = val(req, 'issuedOrClosedOn');
    const sla = val(req, 'expectedSlaDays') !== null ? val(req, 'expectedSlaDays') : DEFAULT_RETRIEVAL_SLA_DAYS;
    const fee = val(req, 'feeAmount');

    if (val(req, 'stateKey') && stateKeys.size && !stateKeys.has(normKey(val(req, 'stateKey')))) {
      out.push({
        id: `${req.id}-orphan-state-rule`,
        level: 'gap',
        recordIds: [req.id],
        text: `Retrieval request "${label}" cites state key "${val(req, 'stateKey')}", which has no matching State registry & portal rule record.`,
      });
    }

    if (prev && curr && prev !== curr) {
      const allowed = ALLOWED_RETRIEVAL_TRANSITIONS[prev] || [];
      if (!allowed.includes(curr)) {
        out.push({
          id: `${req.id}-invalid-transition`,
          level: 'check',
          recordIds: [req.id],
          text: `Retrieval request "${label}" transitions from "${RETRIEVAL_STATUSES[prev] || prev}" to "${RETRIEVAL_STATUSES[curr] || curr}", which skips expected steps. Confirm whether a fresh application was submitted.`,
        });
      }
    }

    if (['submitted', 'fee_paid', 'search_in_progress', 'certified_issued', 'nil_ec_issued'].includes(curr) && !val(req, 'applicationRef')) {
      out.push({
        id: `${req.id}-missing-app-ref`,
        level: 'gap',
        recordIds: [req.id],
        text: `Retrieval request "${label}" is at stage "${RETRIEVAL_STATUSES[curr]}" without an acknowledgement or application reference.`,
      });
    }

    if (appliedOn && closedOn && closedOn < appliedOn) {
      out.push({
        id: `${req.id}-inverted-request-dates`,
        level: 'check',
        recordIds: [req.id],
        text: `Retrieval request "${label}" shows issued/closed date (${closedOn}) earlier than application date (${appliedOn}).`,
      });
    }

    if (curr === 'manual_search_required') {
      out.push({
        id: `${req.id}-manual-counter-needed`,
        level: 'note',
        recordIds: [req.id],
        text: `Retrieval request "${label}" requires a physical Sub-Registrar counter search (for pre-digitization or unindexed years). Carry the document number/year or parcel identifiers and keep the stamped Form 22 fee receipt.`,
      });
    }

    if (val(req, 'portalChangedNote')) {
      out.push({
        id: `${req.id}-portal-change-noted`,
        level: 'note',
        recordIds: [req.id],
        text: `Retrieval request "${label}" notes portal/office change: "${val(req, 'portalChangedNote')}". Verify revised fee/format requirements before re-applying.`,
      });
    }

    const open = ['submitted', 'fee_paid', 'search_in_progress', 'manual_search_required', 'deficiency_raised'];
    if (appliedOn && open.includes(curr)) {
      const elapsed = daysBetween(appliedOn, today);
      if (elapsed !== null && elapsed >= 0) {
        out.push({
          id: `${req.id}-sla-check`,
          level: elapsed > sla ? 'check' : 'note',
          recordIds: [req.id],
          text: elapsed > sla
            ? `Request "${label}" has been pending ${elapsed} days since ${appliedOn}, exceeding the ${formatNumber(sla)}-day charter window${fee !== null ? ` (fee recorded: ${formatMoney(fee)})` : ''}. Follow up with the SRO / State grievance portal quoting your acknowledgement reference.`
            : `Request "${label}" has been pending ${elapsed} days since ${appliedOn} (within the ${formatNumber(sla)}-day target${fee !== null ? `, fee: ${formatMoney(fee)}` : ''}).`,
          calculation: [`${today} - ${appliedOn} = ${elapsed} days (target: ${formatNumber(sla)} days)`],
        });
      }
    }
  }

  return out;
}

function privacyExposureFindings(records) {
  const out = [];
  for (const r of records) {
    const exposed = new Set();
    for (const [fieldId, entry] of Object.entries(r.values || {})) {
      if (fieldId === 'privateNote' || !entry || entry.state !== 'value' || typeof entry.value !== 'string') continue;
      for (const kind of detectSensitiveDeedOrIdentityExposure(entry.value)) exposed.add(kind);
    }
    if (exposed.size > 0) {
      out.push({
        id: `${r.id}-privacy-exposure`,
        level: 'check',
        recordIds: [r.id],
        text: `Record "${r.id}" may contain sensitive identity references or full deed body text (${[...exposed].join(', ')}). Keep only masked reference numbers and metadata here, not full deed copies or identity numbers.`,
      });
    }
  }
  return out;
}

export function analyseLandRegistryGuide(records, ctx = {}) {
  const today = isIsoDay(ctx.today) ? ctx.today : CHECKED;
  const of = (typeId) => records.filter((r) => r.type === typeId);
  const stateRules = of('stateRegistryRule');
  const docRecords = of('registryDocument');
  const requests = of('retrievalRequest');
  const reviewNotes = of('ocrReviewNote');

  return [
    ...privacyExposureFindings(records),
    ...statePortalAndFreshnessFindings(stateRules, records, today),
    ...checkSearchDateCoverage(stateRules, docRecords, today),
    ...detectParcelVariantsAndMismatches(docRecords),
    ...documentDistinctionAndReviewFindings(docRecords, reviewNotes),
    ...retrievalRequestFindings(requests, stateRules, today),
  ];
}

/**
 * Determine verification state classification for any registry/document record.
 */
export function classifyRecordVerificationState(record, { today = CHECKED } = {}) {
  if (!record || !record.values) return 'missing';
  if (val(record, 'portalStatus') === 'migrated' || (val(record, 'expiresOn') && val(record, 'expiresOn') < today)) {
    return 'expired';
  }
  if (val(record, 'matchOutcome') === 'mismatch_conflict') return 'conflicting';
  const seen = val(record, 'checkedOn');
  if (seen && daysBetween(seen, today) > FRESH_DAYS) return 'stale';
  if (record.type === 'stateRegistryRule' && (!val(record, 'sourceUrl') || !isOfficialGovUrl(val(record, 'sourceUrl')))) {
    return 'missing';
  }
  if (
    !OFFICIAL_PROVENANCE.includes(record.provenance) ||
    val(record, 'extractionConfidence') === 'summary' ||
    (val(record, 'extractionConfidence') === 'ocr' && val(record, 'ocrSecondReviewed') !== 'yes')
  ) {
    return 'unverified';
  }
  return 'verified_official';
}

/**
 * Search, filter, sort, and paginate registry records for realistic multi-record datasets.
 */
export function queryRegistryRecords(
  records,
  {
    query = '',
    recordType = 'all',
    stateKey = 'all',
    documentKind = 'all',
    status = 'all',
    verificationState = 'all',
    sortBy = 'dateDesc',
    page = 1,
    pageSize = 10,
    today = CHECKED,
  } = {},
) {
  const qNorm = normalizeParcelIdentifier(query) || normKey(query);
  const qRaw = normKey(query);
  const safePageSize = Math.max(1, Math.min(100, Number.isInteger(pageSize) ? pageSize : 10));

  const filtered = (Array.isArray(records) ? records : []).filter((r) => {
    if (!r || !r.values) return false;
    if (recordType !== 'all' && r.type !== recordType) return false;
    if (stateKey !== 'all' && normKey(val(r, 'stateKey')) !== normKey(stateKey)) return false;
    if (documentKind !== 'all' && val(r, 'documentKind') !== documentKind && val(r, 'requestedKind') !== documentKind) {
      return false;
    }
    if (status !== 'all' && val(r, 'currentStatus') !== status && val(r, 'portalStatus') !== status) return false;
    if (verificationState !== 'all' && classifyRecordVerificationState(r, { today }) !== verificationState) return false;
    if (qRaw) {
      const haystack = [
        val(r, 'recordGroupKey'),
        val(r, 'stateKey'),
        val(r, 'stateUt'),
        val(r, 'sroOrDistrictOffice'),
        val(r, 'docNumberRef'),
        val(r, 'applicationRef'),
        val(r, 'parcelIdentifier'),
        normalizeParcelIdentifier(val(r, 'parcelIdentifier') || ''),
        val(r, 'previousParcelIdentifier'),
        val(r, 'villageOrWard'),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(qRaw) && (!qNorm || !haystack.includes(qNorm))) return false;
    }
    return true;
  });

  const dateOf = (r) =>
    val(r, 'registrationOrIssueDate') ||
    val(r, 'searchToDate') ||
    val(r, 'appliedOn') ||
    val(r, 'effectiveFrom') ||
    val(r, 'checkedOn') ||
    '';

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'dateAsc') {
      const da = dateOf(a);
      const db = dateOf(b);
      return da === db ? a.id.localeCompare(b.id, 'en', { numeric: true }) : da < db ? -1 : 1;
    }
    if (sortBy === 'parcelAsc') {
      const pa = normalizeParcelIdentifier(val(a, 'parcelIdentifier') || '') || a.id;
      const pb = normalizeParcelIdentifier(val(b, 'parcelIdentifier') || '') || b.id;
      return pa.localeCompare(pb, 'en', { numeric: true });
    }
    const da = dateOf(a);
    const db = dateOf(b);
    return da === db ? a.id.localeCompare(b.id, 'en', { numeric: true }) : da > db ? -1 : 1;
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number.isInteger(page) ? page : 1));
  const start = (safePage - 1) * safePageSize;
  const items = sorted.slice(start, start + safePageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrev: safePage > 1,
  };
}

/**
 * Enforce role-based authorization and no-self-review on moderation, publishing, and admin actions.
 */
export function canPerformRegistryAction(role, action, { actorId = null, targetAuthorId = null } = {}) {
  if (!REGISTRY_ROLES.includes(role)) return { allowed: false, reason: 'Unknown role.' };
  const allowedRoles = ROLE_ACTIONS[action];
  if (!allowedRoles) return { allowed: false, reason: `Unknown action "${action}".` };
  if (!allowedRoles.includes(role)) {
    return { allowed: false, reason: `Role "${role}" is not permitted to perform "${action}".` };
  }
  if (
    ['verify_source_rule', 'approve_ocr_review', 'moderate_discrepancy'].includes(action) &&
    actorId &&
    targetAuthorId &&
    actorId === targetAuthorId
  ) {
    return { allowed: false, reason: 'Independent verification cannot be self-approved by the original author.' };
  }
  return { allowed: true, reason: null };
}

/**
 * Append a privacy-safe audit entry for corrections, status transitions, or moderation reviews.
 */
export function appendAuditEntry(
  auditLog,
  { action, recordId, field = null, fromState = null, toState = null, actorId = 'local-user', role = 'citizen', timestamp = CHECKED, note = '' },
) {
  const safeLog = Array.isArray(auditLog) ? auditLog : [];
  const entry = {
    seq: safeLog.length + 1,
    action: sanitizeTextInput(String(action || 'update'), { maxLength: 64 }),
    recordId: sanitizeTextInput(String(recordId || ''), { maxLength: 64 }),
    field: field ? sanitizeTextInput(String(field), { maxLength: 64 }) : null,
    fromState: fromState ? sanitizeTextInput(String(fromState), { maxLength: 64 }) : null,
    toState: toState ? sanitizeTextInput(String(toState), { maxLength: 64 }) : null,
    actorRole: REGISTRY_ROLES.includes(role) ? role : 'citizen',
    actorTag: actorId ? `actor-${normKey(String(actorId)).slice(0, 12) || 'anon'}` : 'actor-anon',
    timestamp: isIsoDay(timestamp) ? timestamp : CHECKED,
    note: redactPrivacySensitiveValues(note).slice(0, 240),
  };
  return [...safeLog, entry];
}

/**
 * Duplicate-safe and retry-safe record write with idempotency tracking and privacy-safe audit logging.
 */
export function upsertRegistryRecordIdempotent(
  state,
  record,
  { idempotencyKey, actorId = 'local-user', role = 'citizen', today = CHECKED } = {},
) {
  const current = state && typeof state === 'object' ? state : { records: [], processedKeys: [], auditLog: [], nextId: 1 };
  const records = Array.isArray(current.records) ? current.records : [];
  const processedKeys = Array.isArray(current.processedKeys) ? current.processedKeys : [];
  const auditLog = Array.isArray(current.auditLog) ? current.auditLog : [];
  const cleanKey = sanitizeTextInput(String(idempotencyKey || ''), { maxLength: 120 });

  if (cleanKey && processedKeys.includes(cleanKey)) {
    return { state: current, status: 'duplicate_retry_ignored', record: null };
  }

  const semanticDup = records.find(
    (r) =>
      r.type === record.type &&
      normKey(val(r, 'stateKey')) === normKey(val(record, 'stateKey')) &&
      normKey(val(r, 'docNumberRef')) === normKey(val(record, 'docNumberRef')) &&
      val(r, 'searchFromDate') === val(record, 'searchFromDate') &&
      val(r, 'searchToDate') === val(record, 'searchToDate') &&
      normalizeParcelIdentifier(val(r, 'parcelIdentifier') || '') === normalizeParcelIdentifier(val(record, 'parcelIdentifier') || ''),
  );
  if (semanticDup) {
    return {
      state: cleanKey ? { ...current, processedKeys: [...processedKeys, cleanKey] } : current,
      status: 'duplicate_record_detected',
      record: semanticDup,
    };
  }

  const nextId = Number.isInteger(current.nextId) ? current.nextId : records.length + 1;
  const saved = { ...record, id: record.id || `r${nextId}` };
  const nextAudit = appendAuditEntry(auditLog, {
    action: 'create_record',
    recordId: saved.id,
    toState: val(saved, 'currentStatus') || val(saved, 'portalStatus') || val(saved, 'documentKind') || saved.type,
    actorId,
    role,
    timestamp: today,
    note: `Added ${saved.type} under ${val(saved, 'stateKey') || val(saved, 'recordGroupKey') || 'workspace'}.`,
  });

  return {
    state: {
      ...current,
      nextId: nextId + 1,
      records: [...records, saved],
      processedKeys: cleanKey ? [...processedKeys, cleanKey] : processedKeys,
      auditLog: nextAudit,
    },
    status: 'created',
    record: saved,
  };
}

/**
 * Evaluate workspace UI state across loading, offline, timeout, recoverable error, empty, partial, and ready states.
 */
export function evaluateRetrievalUiState({
  loading = false,
  offline = false,
  timedOut = false,
  error = null,
  records = [],
  findings = [],
} = {}) {
  if (loading) {
    return {
      status: 'loading',
      accessibleRole: 'status',
      message: 'Loading local land-record retrieval workspace and cached rules...',
      recoveryAction: null,
    };
  }
  if (offline) {
    return {
      status: 'offline',
      accessibleRole: 'status',
      message: 'You appear to be offline. Local checklists and saved notes remain available; confirm State IGR/Revenue portal coverage once connected.',
      recoveryAction: 'Retry portal verification when network connectivity returns or prepare a physical Form 22 SRO counter checklist.',
    };
  }
  if (timedOut) {
    return {
      status: 'timeout',
      accessibleRole: 'alert',
      message: 'The official portal check timed out. Narrow the search date window or switch to an offline counter checklist.',
      recoveryAction: 'Retry in 5-year chunks or submit a counter search request at the Sub-Registrar Office.',
    };
  }
  if (error) {
    return {
      status: 'recoverable_error',
      accessibleRole: 'alert',
      message: `Could not process entry: ${sanitizeTextInput(String(error), { maxLength: 200 })}`,
      recoveryAction: 'Check the highlighted fields and retry, or erase damaged browser entries to reset cleanly.',
    };
  }
  if (!Array.isArray(records) || records.length === 0) {
    return {
      status: 'empty',
      accessibleRole: 'status',
      message: 'No registry or land-record entries added yet. Start by adding a State registry & portal rule or loading the invented example.',
      recoveryAction: 'Add a State portal rule or click "Try it with an invented example".',
    };
  }
  const hasGaps = Array.isArray(findings) && findings.some((f) => f.level === 'gap');
  if (hasGaps) {
    return {
      status: 'partial',
      accessibleRole: 'status',
      message: 'Workspace entries are partial: one or more date windows, parcel identifiers, or official source fields still need confirmation.',
      recoveryAction: 'Review the items marked "Cannot be worked out yet" and confirm against certified office extracts.',
    };
  }
  return {
    status: 'ready',
    accessibleRole: 'status',
    message: `Loaded ${records.length} record(s) with complete local metadata.`,
    recoveryAction: null,
  };
}

/**
 * Produce a redacted, privacy-safe summary payload suitable for troubleshooting or sharing
 * without exposing full deed text, private notes, or personal identity numbers.
 */
export function buildPrivacySafeExport(records, { today = CHECKED } = {}) {
  const safeList = (Array.isArray(records) ? records : []).map((r) => {
    const out = {
      id: r.id,
      type: r.type,
      provenance: r.provenance,
      verificationState: classifyRecordVerificationState(r, { today }),
    };
    for (const [k, entry] of Object.entries(r.values || {})) {
      if (k === 'privateNote') continue;
      if (!entry || entry.state !== 'value') {
        out[k] = entry ? entry.state : 'unknown';
        continue;
      }
      out[k] = typeof entry.value === 'string' ? redactPrivacySensitiveValues(entry.value) : entry.value;
    }
    return out;
  });
  return {
    exportedOn: isIsoDay(today) ? today : CHECKED,
    notice: 'Privacy-safe summary: identity numbers, full deed copies, and private notes are excluded.',
    records: safeList,
  };
}

/**
 * Route the user to the correct State office and search strategy without inventing unverified local rules.
 */
export function routeLandRecordRetrieval(answers = {}) {
  const { recordNeed, searchHorizon, digitizationContext } = answers;
  const unsure =
    !recordNeed ||
    recordNeed === 'unsure' ||
    !searchHorizon ||
    searchHorizon === 'unsure' ||
    !digitizationContext ||
    digitizationContext === 'unsure';

  if (unsure) {
    return {
      title: 'Confirm the office, registration book, and computerized start date first',
      text: 'Different offices issue different land documents: Sub-Registrar Offices (under the State IGR) issue Certified Deed Copies, Book 1 Index Searches, and Encumbrance Certificates, while Revenue offices (Tehsildar / Talathi / Village Accountant) issue Records of Rights (7/12, Khatauni, Patta/Chitta, RTC, Jamabandi). Because one or more answers are "Not sure", verify your district SRO and computerized cut-off year via the National Government Services Portal or district directory first.',
      reasons: ['One or more questions are missing or marked "Not sure".'],
      sourceIds: ['services', 'igod', 'indiacode'],
      uncertain: true,
    };
  }

  const officeGuidance = {
    certified_deed: 'Apply to the jurisdictional Sub-Registrar Office (SRO / State IGR portal) under Section 57 of the Registration Act, 1908 quoting Document/Deed No., Year, Book No., and Volume/Page (if known) for a digitally signed or wet-sealed Certified Copy.',
    encumbrance_search: 'Request an Encumbrance Statement (Form 15 / Form 16 Nil EC) from the jurisdictional Sub-Registrar Office (SRO / State IGR portal) covering Book 1 non-testamentary entries. Remember that an EC does not prove clear title or reveal unregistered mortgages, Book 3 Wills, unnotified court suits, or tax arrears.',
    registration_index: 'Use the State IGR Index / e-Search module (e.g., Index I by party name or Index II by property identifier) at the SRO portal to locate missing Document Numbers and execution dates before requesting a Certified Deed Copy.',
    revenue_ror: 'Apply to the Revenue Department (Tehsildar / Talathi / Bhulekh / Bhoomi / Tamil Nilam / Apna Khata portal) for a digitally signed Record of Rights (7/12, Khatauni, Patta/Chitta, RTC, or Jamabandi). A Revenue RoR does not replace an SRO Encumbrance Certificate or Certified Deed Copy.',
  }[recordNeed];

  const windowGuidance = {
    bank_loan_13_15: 'Banks and housing finance institutions typically require a continuous 13 to 15 year Book 1 encumbrance search with no uncovered date gaps.',
    purchase_30_plus: 'For property acquisition due diligence, trace a continuous 30 to 35 year chain (or back to the mother/root deed) and pair the EC with Certified Deed Copies and Revenue RoR extracts.',
    recent_mutation_check: 'For post-registration mutation or recent-charge verification, cover from the last verified deed date up to the current date, then cross-check the Revenue mutation extract separately.',
  }[searchHorizon];

  const channelGuidance = {
    online_digitized_only: 'Check the State IGR portal\'s exact computerized start year for your specific SRO; if your needed window starts even 1 day earlier, file a physical Form 22 / manual register application at the SRO counter.',
    pre_digitization_needed: 'Because your search reaches before portal digitization (or spans an SRO boundary split), plan a physical Sub-Registrar counter inspection / Form 22 application alongside the online search so there is no pre-digitization gap.',
    resurvey_or_variant: 'If the village underwent resurvey, sub-division, or conversion from Survey/Khasra to Town Survey/CTS/Plot numbers, run searches under BOTH the old and new identifiers and include the parent survey number.',
  }[digitizationContext];

  return {
    title: 'Recommended retrieval office and search plan (confirm State portal rules)',
    text: `${officeGuidance} ${windowGuidance} ${channelGuidance}`,
    reasons: [
      `Record needed: ${recordNeed}`,
      `Search horizon: ${searchHorizon}`,
      `Digitization / identifier context: ${digitizationContext}`,
    ],
    sourceIds: ['indiacode', 'dolr', 'services'],
    uncertain: false,
  };
}

export default {
  slug: 'certified-land-record-encumbrance-guide',
  issue: 3190,
  title: 'Certified land-record copy, encumbrance search and registration-office retrieval guide',
  summary:
    'Distinguish certified deed copies, registration index searches, encumbrance statements (Form 15 / Form 16 Nil EC), and revenue Records of Rights; model State IGR portal coverage and pre-digitization manual searches; detect date-range gaps, parcel identifier variants, and OCR slips; review names, survey numbers, and registration references without storing full deed copies or identity numbers.',
  jurisdiction:
    'India. Deed registration, Book 1/3/4 indexing, and Section 57 certified copies/encumbrance statements are governed by the Registration Act, 1908 and State IGR rules; Records of Rights and mutations are governed by State Land Revenue Codes. Portal digitization dates, form numbers, and fees vary by State and SRO and are not fetched live.',
  reviewNote:
    'A qualified property advocate, Sub-Registrar, or legal-aid clinic has not reviewed this workspace. Always confirm current portal URLs, SRO jurisdiction boundaries, computerized start years, and title sufficiency directly with official State portals and qualified legal counsel.',
  persistence: 'device',
  evidence: true,
  evidenceNote:
    'Optional photos of a public SRO counter notice or fee schedule may be inspected here (EXIF/GPS metadata is stripped in memory and never saved). Do not upload full deed scans, identity cards, Aadhaar, or PAN.',
  findingsNote:
    'Worked out only from the State portal rules, record extracts, retrieval requests, and review notes entered on this page. An encumbrance search never establishes legal title.',
  exportNote:
    'Private notes stay out of the packet. Confirm that no full deed body text or personal identity numbers were typed before exporting or sharing.',
  intro: [
    'Property buyers and owners frequently confuse four distinct official documents: a Certified Deed Copy, a Registration Index Search, an Encumbrance Statement (EC), and a Revenue Record of Rights (RoR such as 7/12, Khatauni, Patta/Chitta, RTC, or Jamabandi). Requesting the wrong record — or searching an online portal past its digitization cutoff — can leave critical gaps undetected.',
    'This workspace explains which office issues each record, checks your EC search periods for date-range and pre-digitization gaps, normalizes survey/khasra/plot identifier variants, flags potential OCR slips across copies, and keeps full deed copies and identity numbers out of storage by default.',
  ],
  provenance: [
    { id: 'sroCertified', label: 'Digitally signed (DSC/QR) or wet-sealed SRO certified copy / Form 15 / 16' },
    { id: 'igrPortal', label: 'Official State IGR / NGDRS online registration portal view' },
    { id: 'revenuePortal', label: 'Official State Revenue RoR portal or Tehsildar certified extract' },
    { id: 'courtOrNotice', label: 'Civil Court / Municipal tax / Official counter acknowledgement' },
    { id: 'own', label: 'Own preparation note or unverified summary (confirm against official copy)' },
  ],
  questionsTitle: 'Find the right office, register, and search window for your record need',
  questionsNote: 'Your selections stay on this page only and help identify which authority and search scope apply.',
  questions: [
    {
      id: 'recordNeed',
      text: 'Which official land or registration record do you need to retrieve?',
      options: [
        { id: 'certified_deed', label: 'Certified Copy of a registered sale/gift/mortgage/partition deed' },
        { id: 'encumbrance_search', label: 'Encumbrance Statement / Certificate (EC — Form 15 or Form 16 Nil EC)' },
        { id: 'registration_index', label: 'Registration Index Search (Index I / Index II) to locate a missing Document No.' },
        { id: 'revenue_ror', label: 'Revenue Record of Rights / RoR (7/12, Khatauni, Patta/Chitta, RTC, Jamabandi)' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
    {
      id: 'searchHorizon',
      text: 'What purpose or search duration are you verifying?',
      options: [
        { id: 'bank_loan_13_15', label: 'Bank / housing loan check (typically 13–15 continuous years)' },
        { id: 'purchase_30_plus', label: 'Property purchase due diligence (typically 30–35 years / chain to mother deed)' },
        { id: 'recent_mutation_check', label: 'Recent transaction / post-registration mutation cross-check' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
    {
      id: 'digitizationContext',
      text: 'Does your search involve pre-digitization years or changed survey/SRO identifiers?',
      options: [
        { id: 'online_digitized_only', label: 'Entire period falls inside the State SRO portal\'s computerized years' },
        { id: 'pre_digitization_needed', label: 'Period starts before portal computerization or spans an SRO split' },
        { id: 'resurvey_or_variant', label: 'Parcel had a resurvey, sub-division (hissa), or Plot/Flat renumbering' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
  ],
  route: routeLandRecordRetrieval,
  sections: [
    {
      id: 'fourRecordsCompared',
      title: 'Certified Deed Copy vs. Registration Search vs. Encumbrance Statement vs. Revenue Record',
      paragraphs: [
        '1. Certified Deed Copy (Sub-Registrar Office / State IGR — Registration Act, 1908 Sec 57): A verbatim, certified reproduction of a registered instrument (sale, gift, mortgage, lease, release, partition) bearing the SRO wet seal/signature or cryptographic DSC/QR. Required to inspect exact clauses, recitals, four-side boundaries, and signatures.',
        '2. Registration Index Search (Sub-Registrar Office — Book 1 Index I by party name / Index II by property): An index lookup that locates registration numbers, years, execution dates, and party names when you lack a Document Number. An index entry is metadata only, not the full deed text.',
        '3. Encumbrance Statement / EC (Sub-Registrar Office — Form 15 if transactions exist, Form 16 Nil EC if none): Chronological summary of registered non-testamentary Book 1 transactions affecting a specified parcel over a specified "From–To" period.',
        '4. Revenue Record of Rights / RoR (Revenue Department / Tehsildar / Talathi — 7/12, Khatauni, Patta/Chitta, RTC, Jamabandi): Fiscal and cultivation/possession register under State Land Revenue Codes. An RoR does NOT establish legal title on its own and does NOT replace an SRO Encumbrance Certificate or Certified Deed Copy.',
      ],
    },
    {
      id: 'encumbranceLimitations',
      title: 'Warning: An Encumbrance Search may NOT reveal every claim or establish title',
      paragraphs: [
        'An Encumbrance Certificate (even a Form 16 Nil EC) only reports registered non-testamentary instruments indexed in Book 1 of the queried Sub-Registrar Office for the exact parcel identifier and date range entered. It does NOT establish clear legal ownership or rule out third-party claims.',
      ],
      items: [
        'Unregistered equitable mortgages (deposit of title deeds where no memorandum was registered in Book 1).',
        'Testamentary Wills and Codicils (kept in Book 3, confidential during the testator\'s lifetime and excluded from Book 1 ECs).',
        'General Powers of Attorney or miscellaneous entries in Book 4 unless linked to Book 1 property indexing.',
        'Unnotified civil suits, injunctions, or lis pendens pending in Civil Courts without a registered notice under Section 52 Transfer of Property Act.',
        'Statutory property tax, municipal, electricity, water, or revenue recovery liens not entered in Sub-Registrar books.',
        'Pre-digitization manual entries, parent survey charges before sub-division, transliteration spelling differences, or records filed at an earlier parent SRO before boundary bifurcation.',
      ],
    },
    {
      id: 'privacyPolicy',
      title: 'Privacy rule: avoid storing full deed copies or identity numbers',
      paragraphs: [
        'Enter only registration numbers, book/year references, parcel identifiers, and non-identifying notes here. Do not paste full deed bodies, schedules containing personal details, Aadhaar, PAN, Voter ID, Passport, phone numbers, email addresses, or IFSC codes. Saving to browser localStorage is off by default.',
      ],
    },
  ],
  glossary: [
    { term: 'Book 1 (Registration Act, 1908)', meaning: 'The SRO register recording non-testamentary documents affecting immovable property (sale, mortgage, gift, lease > 1 year, partition); standard ECs search Book 1.' },
    { term: 'Form 15 vs. Form 16 (Nil EC)', meaning: 'Form 15 lists registered Book 1 transactions found in the search window; Form 16 certifies that zero registered entries matched the queried identifier and period.' },
    { term: 'Form 22 / Manual Counter Search', meaning: 'Physical Sub-Registrar inspection/search application used when records predate online SRO computerization or were omitted from digital indexes.' },
    { term: 'Index I & Index II', meaning: 'Statutory indexes at the Sub-Registrar Office: Index I organizes by executant/claimant names; Index II organizes by village/property description.' },
    { term: 'Record of Rights (RoR)', meaning: 'State revenue extract (7/12 in MH/GJ, Khatauni in UP/MP/BH, Patta/Chitta in TN, RTC/Pahani in KA, Jamabandi in PB/HR/RJ) recording land revenue assessment and mutation entries.' },
    { term: 'Lis Pendens', meaning: 'A pending legal suit concerning immovable property title; civil court suits appear on an EC only if formally registered/notified to the Sub-Registrar.' },
  ],
  sources: [
    {
      id: 'indiacode',
      label: 'India Code: Registration Act, 1908 & Transfer of Property Act, 1882',
      url: 'https://indiacode.gov.in/',
      checkedOn: CHECKED,
      covers: 'Statutory framework for Sections 17, 49, 51 (Books 1–4), and Section 57 inspection and certified copies of registered instruments and indexes.',
    },
    {
      id: 'dolr',
      label: 'Department of Land Resources (DoLR / DILRMP / NGDRS)',
      url: 'https://dolr.gov.in/',
      checkedOn: CHECKED,
      covers: 'National DILRMP and NGDRS guidelines integrating Sub-Registrar registration workflows, ULPIN, and State Revenue Records of Rights.',
    },
    {
      id: 'dilrmp',
      label: 'DILRMP Portal — Digital India Land Records',
      url: 'https://dilrmp.gov.in/',
      checkedOn: CHECKED,
      covers: 'State-level computerization status of land records (RoR), cadastral maps, and Sub-Registrar office integration.',
    },
    {
      id: 'services',
      label: 'National Government Services Portal',
      url: 'https://services.india.gov.in/',
      checkedOn: CHECKED,
      covers: 'Directory of official State/UT online services for Encumbrance Certificates, Certified Deed Copies, and Revenue Extracts.',
    },
    {
      id: 'igod',
      label: 'Integrated Government Online Directory (IGOD)',
      url: 'https://igod.gov.in/districts',
      checkedOn: CHECKED,
      covers: 'Official directory to locate State Registration/IGR departments, District Collectorates, and Tehsil/SRO offices.',
    },
    {
      id: 'igrmh',
      label: 'IGR Maharashtra (e-Search / Index II)',
      url: 'https://igrmaharashtra.gov.in/',
      checkedOn: CHECKED,
      covers: 'Maharashtra Inspector General of Registration portal for Index II search, certified copies, and SRO jurisdiction lookup.',
    },
    {
      id: 'kaveri',
      label: 'Karnataka Stamps & Registration (Kaveri 2.0)',
      url: 'https://kaveri.karnataka.gov.in/',
      checkedOn: CHECKED,
      covers: 'Karnataka online portal for digitally signed Form 15/16 Encumbrance Certificates and Certified Deed Copies.',
    },
    {
      id: 'tnreginet',
      label: 'Tamil Nadu Registration Department (TNREGINET)',
      url: 'https://tnreginet.gov.in/',
      checkedOn: CHECKED,
      covers: 'Tamil Nadu IGR portal for Form 15/16 EC search, certified copies, and SRO digitization boundaries.',
    },
    {
      id: 'nalsa',
      label: 'National Legal Services Authority (NALSA)',
      url: 'https://nalsa.gov.in/',
      checkedOn: CHECKED,
      covers: 'Free legal aid through District/State Legal Services Authorities (helpline 15100) for title doubts, court pendency, or contested property claims.',
    },
    {
      id: 'pgportal',
      label: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
      checkedOn: CHECKED,
      covers: 'Public grievance portal where State registration/revenue delays fall within notified escalation channels.',
    },
  ],
  steps: [
    {
      title: 'Confirm the State portal, exact SRO, and computerized cut-off date',
      what: 'Identify the Sub-Registrar Office covering the property on the dates of all historical deeds (accounting for any SRO bifurcation) and record the date from which online Book 1 indexing starts.',
      who: 'State Inspector General of Registration (IGR) / District SRO',
      sources: ['services', 'igod', 'dolr'],
    },
    {
      title: 'Separate registration-office records from Revenue RoR and court/tax dues',
      what: 'Request Certified Deed Copies and a Book 1 Encumbrance Statement from the SRO, and separately retrieve the Revenue Record of Rights (7/12, Khatauni, Patta, RTC) from the Revenue portal/Tehsil.',
      who: 'Sub-Registrar Office (Book 1) and Tehsildar/Talathi (RoR)',
      sources: ['indiacode', 'dilrmp'],
    },
    {
      title: 'Cover continuous date ranges and all parcel identifier variants',
      what: 'Check for multi-window date gaps, pre-digitization manual Form 22 years, parent vs. sub-division numbers (e.g., 142 and 142/1), and pre-resurvey numbers.',
      who: 'Applicant preparation / SRO counter search',
      sources: ['tnreginet', 'kaveri', 'igrmh'],
    },
    {
      title: 'Run the line-by-line review checklist for names, survey numbers, and OCR slips',
      what: 'Verify executant/claimant spelling, survey/hissa numbers, Book/Doc No./Year, and OCR character confusions (0/O, 1/I, 5/S, 8/B) against wet-sealed or DSC copies; consult a qualified advocate or DLSA for title clearance.',
      who: 'Qualified Advocate / District Legal Services Authority (NALSA)',
      sources: ['indiacode', 'nalsa', 'pgportal'],
    },
  ],
  checklists: [
    {
      id: 'nameReview',
      title: 'Name & party review checklist (Deed Copy vs. EC vs. RoR)',
      note: 'Record only discrepancies or spelling notes — never enter Aadhaar, PAN, phone, or bank details.',
      items: [
        'Executant (seller/mortgagor) and Claimant (buyer/lender) full names match across Certified Deed Copy, Book 1 EC, and Revenue RoR',
        'Transliteration or spelling variants (initials, middle/father/spouse name) are cross-checked against parent deeds',
        'Representative capacity checked (if executed via Power of Attorney, verify POA registration details and revocation status)',
        'Minor/guardian or corporate/society authority recitals reviewed directly on the Certified Deed Copy',
      ],
    },
    {
      id: 'surveyReview',
      title: 'Survey number & boundary review checklist',
      items: [
        'District, Taluka/Mandal/Tehsil, and Revenue Village / Urban Ward match exactly across Deed, EC, and RoR',
        'Survey / Khasra / Gat / CTS / Plot / Flat number and sub-division (Hissa) suffix match (searched both parent and sub-division)',
        'Old pre-resurvey / town-survey numbers searched separately in earlier EC periods',
        'Area, measurement units (hectare/acre/sq.m./sq.ft.), and North/South/East/West boundaries agree with FMB/Tippan/map',
      ],
    },
    {
      id: 'referenceAndRangeReview',
      title: 'Registration reference, date-range & limitation review checklist',
      items: [
        'SRO name, Document/Deed No., Registration Year, Book No. (Book 1 vs. 3/4), and Volume/Page verified',
        'EC "From Date" to "To Date" has zero uncovered gaps (at least 13–15 years for loans, 30–35 years for purchases)',
        'Pre-digitization years before the portal cutoff checked via physical SRO Form 22 / counter register inspection',
        'Digitally signed (DSC/QR) or wet-sealed certified extract obtained (not relying on unsigned informational web view)',
        'Checked separately for non-EC risks: deposit-of-title-deed loans, Book 3 Wills, pending civil suits, and tax/utility arrears',
      ],
    },
    {
      id: 'privacySafetyCheck',
      title: 'Privacy check before exporting or printing',
      items: [
        'No full deed body text or scanned deed PDFs stored here',
        'No Aadhaar, PAN, Voter ID, Passport, phone number, email, or IFSC entered in any field',
        'Private reminders entered only in the Private Note field (excluded from packet export)',
      ],
    },
  ],
  recordTypes: [
    {
      id: 'stateRegistryRule',
      label: 'State registry & portal rule',
      plural: 'state registry & portal rules',
      description: 'Record the State/UT portal, Sub-Registrar or Revenue office, digitization start date, required identifiers, and official URL.',
      provenance: ['igrPortal', 'revenuePortal', 'sroCertified', 'own'],
      compare: true,
      compareNote: 'Compare legacy vs. migrated State portal rules side by side.',
      dates: [
        { field: 'digitizedFromDate', label: 'Portal records digitized from' },
        { field: 'effectiveFrom', label: 'Portal rule effective from' },
        { field: 'expiresOn', label: 'Portal rule expired / superseded' },
      ],
      summary: (r) => `${val(r, 'stateUt') || '?'} — ${val(r, 'sroOrDistrictOffice') || val(r, 'stateKey') || 'Registry rule'}`,
      fields: [
        { id: 'stateKey', label: 'State / SRO rule key', kind: 'ref', required: true, maxLength: 60, help: 'Unique key such as "TN-SRO-CHENGALPATTU" or "MH-SRO-HAVELI".' },
        { id: 'stateUt', label: 'State / Union Territory', kind: 'text', required: true, maxLength: 80 },
        { id: 'sroOrDistrictOffice', label: 'Sub-Registrar / Revenue jurisdiction', kind: 'text', required: true, maxLength: 160 },
        { id: 'officeKind', label: 'Issuing authority type', kind: 'select', required: true, options: Object.entries(ISSUING_OFFICES).map(([id, label]) => ({ id, label })) },
        { id: 'portalName', label: 'Official portal name (e.g., TNREGINET, Kaveri 2.0, NGDRS)', kind: 'text', required: true, maxLength: 140 },
        { id: 'portalStatus', label: 'Portal operational status', kind: 'select', required: true, options: Object.entries(PORTAL_STATUSES).map(([id, label]) => ({ id, label })) },
        { id: 'digitizedFromDate', label: 'Portal records digitized from (cutoff date)', kind: 'date', states: ['unknown', 'na'] },
        { id: 'effectiveFrom', label: 'Portal rule effective from', kind: 'date', states: ['unknown'] },
        { id: 'publishedOn', label: 'Circular / portal notice publication date', kind: 'date', states: ['unknown', 'na'] },
        { id: 'expiresOn', label: 'Superseded or expiry date (if replaced)', kind: 'date', states: ['na', 'unknown'] },
        { id: 'requiredIdentifiers', label: 'Required search identifiers on this portal', kind: 'text', required: true, maxLength: 240 },
        { id: 'rorEquivalentName', label: 'Local Revenue RoR name (for separate revenue check)', kind: 'text', maxLength: 120, states: ['na', 'unknown'] },
        { id: 'manualFormRef', label: 'Pre-digitization manual counter form / route', kind: 'ref', maxLength: 100, states: ['unknown', 'na'] },
        { id: 'supersededByRef', label: 'Replacement portal or rule ref (if migrated)', kind: 'ref', maxLength: 120, states: ['na', 'unknown'] },
        { id: 'sourceUrl', label: 'Official .gov.in or .nic.in portal URL', kind: 'text', maxLength: 240, states: ['unknown', 'na'] },
        { id: 'checkedOn', label: 'Verified online on', kind: 'date', states: ['na', 'unknown'] },
      ],
    },
    {
      id: 'registryDocument',
      label: 'Land or registry record extract',
      plural: 'land or registry record extracts',
      description: 'Log metadata, date windows, parcel identifiers, and review flags for Deed Copies, Index Searches, ECs, or RoRs — never paste full deed copies or identity numbers.',
      provenance: ['sroCertified', 'igrPortal', 'revenuePortal', 'courtOrNotice', 'own'],
      compare: true,
      compareNote: 'Compare two registry or land-record extracts field by field.',
      dates: [
        { field: 'registrationOrIssueDate', label: 'Deed registered / extract issued' },
        { field: 'searchFromDate', label: 'EC / index search from' },
        { field: 'searchToDate', label: 'EC / index search to' },
      ],
      summary: (r) => `${val(r, 'recordGroupKey') || '?'}: ${val(r, 'docNumberRef') || DOCUMENT_KINDS[val(r, 'documentKind')]?.split(' (')[0] || r.id}`,
      fields: [
        { id: 'recordGroupKey', label: 'Parcel review group key', kind: 'ref', required: true, maxLength: 50, help: 'Shared label (e.g., "PARCEL-142-REVIEW") linking Deed, EC, and RoR extracts.' },
        { id: 'stateKey', label: 'Linked State / SRO rule key', kind: 'ref', required: true, maxLength: 60 },
        { id: 'documentKind', label: 'Record / document category', kind: 'select', required: true, options: Object.entries(DOCUMENT_KINDS).map(([id, label]) => ({ id, label })) },
        { id: 'issuingOffice', label: 'Issuing office', kind: 'select', required: true, options: Object.entries(ISSUING_OFFICES).map(([id, label]) => ({ id, label })) },
        { id: 'bookNumber', label: 'Registration book or revenue register', kind: 'select', required: true, options: Object.entries(REGISTRATION_BOOKS).map(([id, label]) => ({ id, label })) },
        { id: 'copyGrade', label: 'Copy authenticity grade', kind: 'select', required: true, options: Object.entries(COPY_GRADES).map(([id, label]) => ({ id, label })) },
        { id: 'docNumberRef', label: 'Masked Document / EC / Mutation reference (no full deed text)', kind: 'ref', maxLength: 100, states: ['unknown', 'blank', 'unreadable', 'na'] },
        { id: 'sroOrOfficeName', label: 'Sub-Registrar / Tehsil office name', kind: 'text', maxLength: 140, states: ['unknown', 'na'] },
        { id: 'villageOrWard', label: 'Revenue village / municipal ward / taluka', kind: 'text', maxLength: 120, states: ['unknown', 'na'] },
        { id: 'parcelIdentifier', label: 'Survey / Khasra / CTS / Plot / Flat No.', kind: 'ref', maxLength: 80, states: ['unknown', 'blank', 'unreadable', 'na'] },
        { id: 'previousParcelIdentifier', label: 'Old / pre-resurvey parcel ID (if any)', kind: 'ref', maxLength: 80, states: ['na', 'unknown'] },
        { id: 'executantNameRef', label: 'Executant / seller name as printed (no Aadhaar/PAN/phone)', kind: 'text', maxLength: 120, states: ['na', 'unknown', 'unreadable'] },
        { id: 'claimantNameRef', label: 'Claimant / buyer / khatedar name as printed (no PII IDs)', kind: 'text', maxLength: 120, states: ['na', 'unknown', 'unreadable'] },
        { id: 'registrationOrIssueDate', label: 'Registration or extract issue date', kind: 'date', states: ['unknown', 'unreadable', 'na'] },
        { id: 'searchFromDate', label: 'EC / Index search From Date', kind: 'date', states: ['na', 'unknown', 'unreadable'] },
        { id: 'searchToDate', label: 'EC / Index search To Date', kind: 'date', states: ['na', 'unknown', 'unreadable'] },
        { id: 'registeredEntriesCount', label: 'Registered Book 1 transactions found (0 for Nil EC)', kind: 'number', min: 0, max: 10000, states: ['na', 'unknown'] },
        { id: 'extractionConfidence', label: 'How values were read', kind: 'select', required: true, options: Object.entries(EXTRACTION_CONFIDENCE).map(([id, label]) => ({ id, label })) },
        { id: 'ocrSecondReviewed', label: 'OCR / scanned values checked by a second person', kind: 'yesno', states: ['na', 'unknown'] },
        { id: 'checkedOn', label: 'Checked online on', kind: 'date', states: ['na', 'unknown'] },
        { id: 'privateNote', label: 'Private note (left out of packet)', kind: 'longtext', private: true, states: ['na', 'unknown'] },
      ],
    },
    {
      id: 'retrievalRequest',
      label: 'Copy or search retrieval request',
      plural: 'copy or search retrieval requests',
      description: 'Track requests for Certified Deed Copies, ECs, manual Form 22 counter searches, or Revenue extracts.',
      provenance: ['sroCertified', 'igrPortal', 'revenuePortal', 'courtOrNotice', 'own'],
      compare: true,
      compareNote: 'Compare two retrieval status updates side by side.',
      dates: [
        { field: 'appliedOn', label: 'Retrieval application filed' },
        { field: 'issuedOrClosedOn', label: 'Extract issued / request closed' },
      ],
      summary: (r) => `${val(r, 'applicationRef') || val(r, 'recordGroupKey') || '?'} — ${RETRIEVAL_STATUSES[val(r, 'currentStatus')] || 'Status'}`,
      fields: [
        { id: 'recordGroupKey', label: 'Parcel review group key', kind: 'ref', required: true, maxLength: 50 },
        { id: 'stateKey', label: 'Linked State / SRO rule key', kind: 'ref', required: true, maxLength: 60 },
        { id: 'requestedKind', label: 'Record requested', kind: 'select', required: true, options: Object.entries(DOCUMENT_KINDS).map(([id, label]) => ({ id, label })) },
        { id: 'submissionChannel', label: 'Official channel used', kind: 'select', required: true, options: Object.entries(SUBMISSION_CHANNELS).map(([id, label]) => ({ id, label })) },
        { id: 'applicationRef', label: 'Application / receipt / Form 22 diary reference', kind: 'ref', maxLength: 80, states: ['na', 'unknown', 'blank'] },
        { id: 'previousStatus', label: 'Previous stage (for transition validation)', kind: 'select', states: ['na', 'unknown'], options: Object.entries(RETRIEVAL_STATUSES).map(([id, label]) => ({ id, label })) },
        { id: 'currentStatus', label: 'Current retrieval status', kind: 'select', required: true, options: Object.entries(RETRIEVAL_STATUSES).map(([id, label]) => ({ id, label })) },
        { id: 'feeAmount', label: 'Statutory search / copy fee paid', kind: 'money', states: ['na', 'unknown'] },
        { id: 'appliedOn', label: 'Applied on', kind: 'date', states: ['na', 'unknown'] },
        { id: 'expectedSlaDays', label: 'Charter / expected disposal days', kind: 'number', min: 1, max: 365, unit: 'days', states: ['unknown', 'na'] },
        { id: 'issuedOrClosedOn', label: 'Issued or closed on', kind: 'date', states: ['na', 'unknown'] },
        { id: 'portalChangedNote', label: 'Portal migration, downtime, or SRO split note (if any)', kind: 'text', maxLength: 240, states: ['na', 'unknown'] },
        { id: 'checkedOn', label: 'Checked online on', kind: 'date', states: ['na', 'unknown'] },
        { id: 'privateNote', label: 'Private note (left out of packet)', kind: 'longtext', private: true, states: ['na', 'unknown'] },
      ],
    },
    {
      id: 'ocrReviewNote',
      label: 'Deed, EC, or RoR review check',
      plural: 'deed, EC, or RoR review checks',
      description: 'Compare names, survey numbers, and registration references across Certified Deed Copy, EC, and RoR without storing full deeds.',
      provenance: ['own', 'sroCertified', 'igrPortal', 'revenuePortal'],
      fields: [
        { id: 'recordGroupKey', label: 'Parcel review group key', kind: 'ref', required: true, maxLength: 50 },
        { id: 'reviewArea', label: 'Checklist area reviewed', kind: 'select', required: true, options: Object.entries(REVIEW_AREAS).map(([id, label]) => ({ id, label })) },
        { id: 'deedValue', label: 'Value shown on Certified Deed Copy (short ref only)', kind: 'text', maxLength: 180, states: ['na', 'unknown', 'unreadable'] },
        { id: 'ecOrIndexValue', label: 'Value shown on EC / Index Search', kind: 'text', maxLength: 180, states: ['na', 'unknown', 'unreadable'] },
        { id: 'revenueValue', label: 'Value shown on Revenue RoR (7/12, Khatauni, Patta, RTC)', kind: 'text', maxLength: 180, states: ['na', 'unknown', 'unreadable'] },
        { id: 'matchOutcome', label: 'Comparison result', kind: 'select', required: true, options: Object.entries(MATCH_OUTCOMES).map(([id, label]) => ({ id, label })) },
        { id: 'ocrConfidence', label: 'Source reading quality', kind: 'select', required: true, options: Object.entries(EXTRACTION_CONFIDENCE).map(([id, label]) => ({ id, label })) },
        { id: 'reviewedBySecondPerson', label: 'Checked by a second person against official copy', kind: 'yesno', states: ['unknown', 'na'] },
        { id: 'actionNeeded', label: 'Follow-up step (no identity numbers)', kind: 'longtext', maxLength: 360, states: ['na', 'unknown'] },
        { id: 'privateNote', label: 'Private note (left out of packet)', kind: 'longtext', private: true, states: ['na', 'unknown'] },
      ],
    },
  ],
  analyse: analyseLandRegistryGuide,
  example: {
    title:
      'an invented property purchase review showing a pre-digitization EC date gap, a resurvey/sub-division identifier variant, a Revenue RoR comparison, and a Form 22 manual retrieval',
    today: CHECKED,
    records: [
      {
        type: 'stateRegistryRule',
        provenance: 'igrPortal',
        values: {
          stateKey: 'FIXTURE-KA-SRO-EAST',
          stateUt: 'Example State (Test Fixture)',
          sroOrDistrictOffice: 'SRO East Taluk (Test Fixture Office)',
          officeKind: 'sro_igr',
          portalName: 'Example IGR Portal v2 (Test Fixture)',
          portalStatus: 'active',
          digitizedFromDate: '2004-04-01',
          effectiveFrom: '2024-01-01',
          publishedOn: '2023-12-15',
          expiresOn: { state: 'na' },
          requiredIdentifiers: 'District, SRO, Village, Survey/Sub-division No., Document No. & Year',
          rorEquivalentName: 'Example RTC / Pahani (Revenue Department)',
          manualFormRef: 'Form 22 Manual Counter Search',
          supersededByRef: { state: 'na' },
          sourceUrl: 'https://kaveri.karnataka.gov.in/',
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'registryDocument',
        provenance: 'sroCertified',
        values: {
          recordGroupKey: 'FIXTURE-PARCEL-142',
          stateKey: 'FIXTURE-KA-SRO-EAST',
          documentKind: 'certified_deed_copy',
          issuingOffice: 'sro_igr',
          bookNumber: 'book_1',
          copyGrade: 'certified_signed',
          docNumberRef: 'FIXTURE-DOC-2016-1085',
          sroOrOfficeName: 'SRO East Taluk (Test Fixture)',
          villageOrWard: 'Example Village, East Hobli',
          parcelIdentifier: 'Survey No. 142/1',
          previousParcelIdentifier: 'Old Sy. No. 142',
          executantNameRef: 'A. Seller (Fixture)',
          claimantNameRef: 'B. Buyer (Fixture)',
          registrationOrIssueDate: '2016-06-14',
          searchFromDate: { state: 'na' },
          searchToDate: { state: 'na' },
          registeredEntriesCount: { state: 'na' },
          extractionConfidence: 'exact',
          ocrSecondReviewed: 'yes',
          checkedOn: '2026-12-20',
          privateNote: 'Keep original certified copy in safe locker',
        },
      },
      {
        type: 'registryDocument',
        provenance: 'igrPortal',
        values: {
          recordGroupKey: 'FIXTURE-PARCEL-142',
          stateKey: 'FIXTURE-KA-SRO-EAST',
          documentKind: 'encumbrance_statement',
          issuingOffice: 'sro_igr',
          bookNumber: 'book_1',
          copyGrade: 'certified_signed',
          docNumberRef: 'FIXTURE-EC-2026-9901',
          sroOrOfficeName: 'SRO East Taluk (Test Fixture)',
          villageOrWard: 'Example Village, East Hobli',
          parcelIdentifier: 'Sy. No. 142 / 1',
          previousParcelIdentifier: { state: 'na' },
          executantNameRef: 'A. Seller (Fixture)',
          claimantNameRef: 'B. Buyer (Fixture)',
          registrationOrIssueDate: '2026-12-18',
          searchFromDate: '2000-01-01',
          searchToDate: '2015-12-31',
          registeredEntriesCount: '1',
          extractionConfidence: 'exact',
          ocrSecondReviewed: 'yes',
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'registryDocument',
        provenance: 'igrPortal',
        values: {
          recordGroupKey: 'FIXTURE-PARCEL-142',
          stateKey: 'FIXTURE-KA-SRO-EAST',
          documentKind: 'encumbrance_statement',
          issuingOffice: 'sro_igr',
          bookNumber: 'book_1',
          copyGrade: 'certified_signed',
          docNumberRef: 'FIXTURE-EC-2026-9902',
          sroOrOfficeName: 'SRO East Taluk (Test Fixture)',
          villageOrWard: 'Example Village, East Hobli',
          parcelIdentifier: '142/1',
          previousParcelIdentifier: { state: 'na' },
          executantNameRef: 'A. Seller (Fixture)',
          claimantNameRef: 'B. Buyer (Fixture)',
          registrationOrIssueDate: '2026-12-18',
          searchFromDate: '2016-06-01',
          searchToDate: '2026-12-15',
          registeredEntriesCount: '0',
          extractionConfidence: 'exact',
          ocrSecondReviewed: 'yes',
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'registryDocument',
        provenance: 'revenuePortal',
        values: {
          recordGroupKey: 'FIXTURE-PARCEL-142',
          stateKey: 'FIXTURE-KA-SRO-EAST',
          documentKind: 'revenue_record',
          issuingOffice: 'revenue_tehsil',
          bookNumber: 'revenue_ror',
          copyGrade: 'certified_signed',
          docNumberRef: 'FIXTURE-RTC-MR-2016-41',
          sroOrOfficeName: 'East Taluk Tehsildar Office (Test Fixture)',
          villageOrWard: 'Example Village, East Hobli',
          parcelIdentifier: 'Survey No. 142',
          previousParcelIdentifier: { state: 'na' },
          executantNameRef: { state: 'na' },
          claimantNameRef: 'B. Buyer (Fixture)',
          registrationOrIssueDate: '2016-09-02',
          searchFromDate: { state: 'na' },
          searchToDate: { state: 'na' },
          registeredEntriesCount: { state: 'na' },
          extractionConfidence: 'exact',
          ocrSecondReviewed: 'yes',
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'retrievalRequest',
        provenance: 'sroCertified',
        values: {
          recordGroupKey: 'FIXTURE-PARCEL-142',
          stateKey: 'FIXTURE-KA-SRO-EAST',
          requestedKind: 'encumbrance_statement',
          submissionChannel: 'sro_counter_manual',
          applicationRef: 'FIXTURE-F22-2026-08',
          previousStatus: 'fee_paid',
          currentStatus: 'manual_search_required',
          feeAmount: '150.00',
          appliedOn: '2026-12-10',
          expectedSlaDays: '15',
          issuedOrClosedOn: { state: 'na' },
          portalChangedNote: { state: 'na' },
          checkedOn: '2026-12-20',
        },
      },
      {
        type: 'ocrReviewNote',
        provenance: 'own',
        values: {
          recordGroupKey: 'FIXTURE-PARCEL-142',
          reviewArea: 'survey_parcel_id',
          deedValue: 'Survey No. 142/1 (formerly Sy. No. 142)',
          ecOrIndexValue: 'Sy. No. 142/1',
          revenueValue: 'Survey No. 142 (parent khata)',
          matchOutcome: 'spelling_variant',
          ocrConfidence: 'exact',
          reviewedBySecondPerson: 'yes',
          actionNeeded: 'Verify sub-division phodi/hissa mutation entry and run pre-2004 manual search on parent Survey 142.',
          privateNote: 'Ask licensed surveyor for sketch copy before closing',
        },
      },
    ],
  },
};
