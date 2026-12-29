/**
 * @file schema.js
 * @description Versioned domain constants, freshness thresholds, enums, and
 * storage invariants for Issue #6874: Public Distribution System Portability
 * and Ration Entitlement Dispute Assistant.
 */

export const SCHEMA_VERSION = '2026.12.1';
export const CATALOG_VERSION = '2026.12.1';
export const STORAGE_KEY = 'chs_pds_portability_dispute_assistant_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const MAX_LOCAL_DRAFTS = 12;
export const MAX_CORRECTION_DRAFTS = 10;
export const MAX_TEXT_LENGTH = 500;
export const MAX_RETRY_ATTEMPTS = 3;

export const AUTHORITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
  'fps_counter',
  'boundary',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const FRESHNESS_STATES = Object.freeze([
  'fresh',
  'aging',
  'outdated',
  'unavailable',
]);

/**
 * Maximum age (days) before a source transitions from `fresh` -> `aging` -> `outdated`.
 * High-volatility ePoS / portability portals tighten faster than statutory frameworks.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  portability_portal: Object.freeze({ aging: 20, outdated: 35 }),
  grievance_portal: Object.freeze({ aging: 45, outdated: 90 }),
  helpline_notice: Object.freeze({ aging: 60, outdated: 120 }),
  statutory_framework: Object.freeze({ aging: 120, outdated: 180 }),
  local_directory: Object.freeze({ aging: 30, outdated: 60 }),
});

export const SCENARIO_TYPES = Object.freeze([
  Object.freeze({
    id: 'interstate_onorc_failure',
    label: 'Inter-state ONORC portability failure',
    description:
      'Attempting to collect ration outside your home State/UT and facing refusal, error, or "not found" status.',
  }),
  Object.freeze({
    id: 'intrastate_portability_failure',
    label: 'Intra-state shop portability refusal',
    description:
      'Trying to use a different Fair Price Shop (FPS) within the same State/UT.',
  }),
  Object.freeze({
    id: 'biometric_epos_denial',
    label: 'Biometric / e-PoS authentication failure or outage',
    description:
      'Fingerprint/iris mismatch, OTP not arriving, or e-PoS device/connectivity outage with no fallback recorded.',
  }),
  Object.freeze({
    id: 'quantity_shortfall_weighment',
    label: 'Quantity shortfall or weighment deficit',
    description:
      'Received less grain than shown on the e-PoS slip or applicable category entitlement, or bag weight deducted.',
  }),
  Object.freeze({
    id: 'overcharge_or_fee_demand',
    label: 'Overcharge above notified price / free PMGKAY allocation',
    description:
      'Asked to pay extra handling/transport fees or charged for free central foodgrain entitlements.',
  }),
  Object.freeze({
    id: 'card_category_entitlement_mismatch',
    label: 'Card category or household member entitlement mismatch',
    description:
      'Missing member unit, unexpected PHH/AAY/State category change, or e-KYC suspension note.',
  }),
  Object.freeze({
    id: 'proxy_nominee_refusal',
    label: 'Proxy / nominee collection refusal (elderly, PwD, bedridden)',
    description:
      'Authorized family member or nominee refused fallback authentication for a beneficiary unable to visit.',
  }),
  Object.freeze({
    id: 'receipt_or_duplicate_draw',
    label: 'Missing receipt or "already drawn" duplicate deduction',
    description:
      'System reports ration already collected for the month, or no slip/SMS matches what was handed over.',
  }),
  Object.freeze({
    id: 'food_security_allowance_query',
    label: 'Non-supply & Food Security Allowance (Section 8) route',
    description:
      'Entitled foodgrains were not supplied during the cycle and you want the official claim procedure (not a payout calculation).',
  }),
  Object.freeze({
    id: 'stalled_grievance_appeal',
    label: 'Prior complaint stalled or appeal to State Food Commission',
    description:
      'Helpline/portal/DGRO complaint received no timely order, or you need the next official appeal stage.',
  }),
]);

export const CARD_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'phh', label: 'Priority Household (PHH — NFSA)' }),
  Object.freeze({ id: 'aay', label: 'Antyodaya Anna Yojana (AAY — NFSA)' }),
  Object.freeze({ id: 'state_non_nfsa', label: 'State / UT Non-NFSA or Universal PDS card' }),
  Object.freeze({ id: 'unsure', label: 'Unsure / need to verify on State portal' }),
]);

export const LOCAL_AREA_TYPES = Object.freeze([
  Object.freeze({ id: 'urban_municipality', label: 'Urban / Municipal corporation or town' }),
  Object.freeze({ id: 'metro_rationing_zone', label: 'Metro Rationing Zone (e.g., Mumbai / Thane region)' }),
  Object.freeze({ id: 'rural_panchayat', label: 'Rural / Block / Gram Panchayat' }),
  Object.freeze({ id: 'unknown', label: 'Not sure / travelling' }),
]);

export const ESCALATION_STAGES = Object.freeze([
  Object.freeze({ id: 'at_fps_not_escalated', label: 'Just occurred at FPS (not yet reported)' }),
  Object.freeze({ id: 'helpline_tried', label: 'Called helpline (14445 / 1967 / state toll-free)' }),
  Object.freeze({ id: 'state_portal_filed', label: 'Filed on State PDS grievance portal' }),
  Object.freeze({ id: 'dgro_pending', label: 'Submitted to DGRO (Section 15) / awaiting order' }),
  Object.freeze({ id: 'dgro_order_received', label: 'Received DGRO order (considering Section 16 appeal)' }),
]);

export const FALLBACK_OPTIONS = Object.freeze([
  Object.freeze({ id: 'not_offered', label: 'No fallback offered' }),
  Object.freeze({ id: 'otp_or_iris_failed', label: 'OTP / iris also failed' }),
  Object.freeze({ id: 'manual_register_refused', label: 'Manual exception register refused' }),
  Object.freeze({ id: 'not_applicable', label: 'Not applicable (non-biometric issue)' }),
  Object.freeze({ id: 'unsure', label: 'Not sure what fallback was tried' }),
]);

export const CORRECTION_ISSUE_KINDS = Object.freeze([
  Object.freeze({ id: 'broken_or_moved_url', label: 'Official link broken or moved' }),
  Object.freeze({ id: 'outdated_rule_or_notice', label: 'Outdated rule, scheme, or notice version' }),
  Object.freeze({ id: 'wrong_jurisdiction_authority', label: 'Wrong authority for this State/UT or district' }),
  Object.freeze({ id: 'helpline_change', label: 'Helpline number changed or unreachable' }),
  Object.freeze({ id: 'conflicting_official_circular', label: 'Conflicting official circular found' }),
  Object.freeze({ id: 'accessibility_or_clarity', label: 'Accessibility or plain-language issue' }),
]);

export const PRIVACY_FLAGS = Object.freeze({
  isPublicView: false,
  officiallyConfirmed: false,
  submittedToGovernment: false,
});
