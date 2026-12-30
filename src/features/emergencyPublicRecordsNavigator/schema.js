/**
 * @file schema.js
 * @description Domain constants, enums, freshness thresholds, and input validation
 * for Issue #8131: Emergency public records preservation and disaster-damaged
 * document replacement navigator.
 */

export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_VERSION = '2026.12.30-1';
export const CATALOG_VERIFIED_BASELINE = '2026-12-30';
export const STORAGE_KEY = 'chs_emergency_records_8131_v1';

export const OUT_OF_SCOPE_NOTICE =
  'Independent civic information and navigation aid only. Civic Help Setu is not a government department, police station, registrar, revenue office, or legal authority, and does not accept document uploads, file reports, issue certified copies, or guarantee fees, waivers, or outcomes. Always confirm live fees, deadlines, and disaster relaxation orders directly on official portals.';

export const UNREDACTED_ID_WARNING =
  'Do NOT upload, paste, or post unredacted identity documents (Aadhaar, PAN, Voter ID, Passport, Bank Passbook, PPO, or land deeds with signatures, full numbers, addresses, or QR codes) into public reports, social media, messaging groups, or unofficial websites. Use Masked Aadhaar or redact sensitive fields for complaints, and submit unredacted copies only inside verified official portals or directly to an authorized officer with an official acknowledgement receipt.';

export const EMERGENCY_NOTICE =
  'For immediate life-safety emergencies call 112 (ERSS) and follow official disaster alerts on Sachet (sachet.ndma.gov.in). For suspected financial or document-fraud cybercrime call 1930 or report at cybercrime.gov.in.';

export const FRESHNESS_STATUSES = Object.freeze([
  'verified',
  'aging',
  'outdated',
  'conflicting',
  'unavailable',
  'partial',
  'out_of_scope',
  'unverified',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  state_portal: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  digital_portal: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  fee_schedule_portal: Object.freeze({ agingDays: 30, outdatedDays: 60 }),
  police_reporting: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  disaster_authority: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  scam_reporting: Object.freeze({ agingDays: 60, outdatedDays: 120 }),
  legal_aid_portal: Object.freeze({ agingDays: 90, outdatedDays: 180 }),
  statutory_framework: Object.freeze({ agingDays: 120, outdatedDays: 240 }),
  district_notice: Object.freeze({ agingDays: 14, outdatedDays: 30 }),
});

export const DOCUMENT_DOMAINS = Object.freeze([
  {
    id: 'land',
    label: 'Land & Property Records',
    shortLabel: 'Land',
    description: 'RoR / Jamabandi / Khatauni / 7/12 / Patta-Chitta, registered deeds, encumbrance certificates, mutation orders.',
  },
  {
    id: 'education',
    label: 'Education & Qualification Records',
    shortLabel: 'Education',
    description: 'School marksheets/passing certificates, board duplicates, university degrees, transcripts, transfer/migration certificates.',
  },
  {
    id: 'identity',
    label: 'Identity, Tax & Travel Documents',
    shortLabel: 'Identity & ID',
    description: 'Aadhaar, PAN, Voter ID (EPIC), Passport, Driving Licence (DL), and Vehicle Registration Certificate (RC).',
  },
  {
    id: 'pension',
    label: 'Pension & Welfare Records',
    shortLabel: 'Pension',
    description: 'PPO / pension books, Jeevan Pramaan (life certificate), NSAP state pensions, EPFO/UAN, e-Shram, and ration cards.',
  },
  {
    id: 'civil',
    label: 'Civil Registration & Certificates',
    shortLabel: 'Civil',
    description: 'Birth, death, and marriage certificates, plus caste, income, and domicile certificates issued by revenue/e-District desks.',
  },
]);

export const LOSS_SCENARIOS = Object.freeze([
  {
    id: 'destroyed_disaster',
    label: 'Destroyed or washed away in disaster',
    guidance:
      'Preserve any remaining fragments, take timestamped photos without exposing ID numbers publicly, and request a disaster panchnama / relief-camp acknowledgement so you can check if state fee waivers or relaxed verification apply.',
  },
  {
    id: 'damaged_illegible',
    label: 'Water-, fire-, or mud-damaged (partly legible)',
    guidance:
      'Do NOT laminate, scrub, or tear fragile sheets. Air-dry flat away from direct heat, place between plain clean paper inside a zip bag, photograph privately for reference numbers, and ask the issuing authority for a damaged-document reissue or certified copy.',
  },
  {
    id: 'lost_evacuation',
    label: 'Lost / misplaced during evacuation or transit',
    guidance:
      'File a Lost Article / Non-Cognizable Report (NCR) via your state police CCTNS portal or police station (or e-FIR where applicable) and keep the stamped acknowledgement number for Passport, DL/RC, and duplicate certificate requests.',
  },
  {
    id: 'stolen_misuse_risk',
    label: 'Stolen or suspected identity misuse',
    guidance:
      'File an official FIR promptly, lock Aadhaar biometrics via myAadhaar if relevant, block lost SIMs via Sanchar Saathi if a phone was also taken, monitor PAN/bank alerts, and call 1930 / cybercrime.gov.in if fraud is suspected.',
  },
]);

export const DIGITAL_ACCESS_MODES = Object.freeze([
  {
    id: 'mobile_otp_available',
    label: 'Registered mobile number & OTP work',
    note: 'Fastest path: recover IT-Act-equivalent digital copies first via DigiLocker, UMANG, myAadhaar, ECI, or CRS before requesting physical reprints.',
  },
  {
    id: 'no_mobile_access',
    label: 'SIM lost / no registered mobile access',
    note: 'Visit an authorized Aadhaar Seva Kendra / CSC / issuing office in person with acceptable interim proof (or biometrics/family verification where allowed) and request SIM restoration from your telecom provider.',
  },
  {
    id: 'low_connectivity',
    label: 'Low connectivity / shared kiosk device',
    note: 'Avoid saving passwords, OTPs, or unredacted PDFs on public cyber-cafe computers. Use an authorized CSC / government facilitation desk, sign out completely, and collect a printed receipt.',
  },
]);

export const DISPUTE_STATUSES = Object.freeze([
  { id: 'none', label: 'No dispute — routine replacement / certified copy' },
  { id: 'mismatch_or_missing_register', label: 'Name/DOB mismatch or office register damaged/missing' },
  { id: 'ownership_or_benefit_dispute', label: 'Land boundary/title dispute, heirship, or rejected claim' },
]);

export const WORKFLOW_STAGES = Object.freeze([
  { id: 'preserve_and_report', label: '1. Preserve & Report Loss' },
  { id: 'recover_digital', label: '2. Recover Digital Records' },
  { id: 'certified_copy', label: '3. Request Certified / Duplicate Copy' },
  { id: 'legal_aid', label: '4. Dispute & Free Legal Aid' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_url', label: 'Official URL changed or unreachable' },
  { id: 'fee_or_deadline_changed', label: 'Official fee, waiver, or deadline updated' },
  { id: 'state_portal_transition', label: 'State portal migrated or renamed' },
  { id: 'scam_pattern_update', label: 'New impersonation or scam warning' },
  { id: 'other_factual_gap', label: 'Other factual gap or missing note' },
]);

export const DEFAULT_GUIDE_INPUT = Object.freeze({
  stateCode: 'OD',
  selectedDomains: Object.freeze(['identity', 'civil', 'land']),
  lossScenario: 'destroyed_disaster',
  digitalAccess: 'mobile_otp_available',
  disputeStatus: 'none',
});

export const VALID_DOMAIN_IDS = new Set(DOCUMENT_DOMAINS.map((item) => item.id));
export const VALID_LOSS_SCENARIOS = new Set(LOSS_SCENARIOS.map((item) => item.id));
export const VALID_DIGITAL_ACCESS = new Set(DIGITAL_ACCESS_MODES.map((item) => item.id));
export const VALID_DISPUTE_STATUSES = new Set(DISPUTE_STATUSES.map((item) => item.id));
export const VALID_CORRECTION_TYPES = new Set(CORRECTION_ISSUE_TYPES.map((item) => item.id));

export const VALID_STATE_CODES = new Set([
  'AP',
  'AS',
  'BR',
  'CG',
  'DL',
  'GJ',
  'HP',
  'KA',
  'KL',
  'MH',
  'MP',
  'OD',
  'PB',
  'RJ',
  'TN',
  'TS',
  'UK',
  'UP',
  'WB',
  'OTHER',
]);

/**
 * Validates and normalizes user selections strictly against allowlisted enums.
 * Never throws on malformed or partial payloads.
 * @param {unknown} rawInput
 * @returns {{ valid: boolean, errors: string[], normalized: object }}
 */
export function validateGuideInput(rawInput) {
  const errors = [];
  const src = rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput) ? rawInput : {};

  let stateCode = DEFAULT_GUIDE_INPUT.stateCode;
  if (typeof src.stateCode === 'string' && VALID_STATE_CODES.has(src.stateCode)) {
    stateCode = src.stateCode;
  } else if (src.stateCode !== undefined) {
    errors.push('Invalid state/UT selection; reset to default state.');
  }

  let selectedDomains = [...DEFAULT_GUIDE_INPUT.selectedDomains];
  if (Array.isArray(src.selectedDomains)) {
    const cleaned = [...new Set(src.selectedDomains.filter((id) => VALID_DOMAIN_IDS.has(id)))];
    if (cleaned.length > 0) {
      selectedDomains = cleaned;
    } else {
      errors.push('Select at least one document category.');
    }
  } else if (src.selectedDomains !== undefined) {
    errors.push('Document category selection was invalid; restored defaults.');
  }

  let lossScenario = DEFAULT_GUIDE_INPUT.lossScenario;
  if (typeof src.lossScenario === 'string' && VALID_LOSS_SCENARIOS.has(src.lossScenario)) {
    lossScenario = src.lossScenario;
  } else if (src.lossScenario !== undefined) {
    errors.push('Invalid loss scenario; reset to default.');
  }

  let digitalAccess = DEFAULT_GUIDE_INPUT.digitalAccess;
  if (typeof src.digitalAccess === 'string' && VALID_DIGITAL_ACCESS.has(src.digitalAccess)) {
    digitalAccess = src.digitalAccess;
  } else if (src.digitalAccess !== undefined) {
    errors.push('Invalid digital access option; reset to default.');
  }

  let disputeStatus = DEFAULT_GUIDE_INPUT.disputeStatus;
  if (typeof src.disputeStatus === 'string' && VALID_DISPUTE_STATUSES.has(src.disputeStatus)) {
    disputeStatus = src.disputeStatus;
  } else if (src.disputeStatus !== undefined) {
    errors.push('Invalid dispute status; reset to default.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      stateCode,
      selectedDomains,
      lossScenario,
      digitalAccess,
      disputeStatus,
    },
  };
}
