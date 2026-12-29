/**
 * @file uiConstants.js
 * @description Shared option lists for the Women SHG Credit Linkage & Subsidy Navigator (#7296).
 */

export const SHG_STAGE_OPTIONS = Object.freeze([
  { id: 'formation', label: 'Form or join an SHG (Panchasutra)' },
  { id: 'bank_linkage', label: 'Open account & bank credit linkage' },
  { id: 'training', label: 'Training & enterprise handholding' },
  { id: 'credit_support', label: 'Revolving Fund, CIF & interest subvention' },
  { id: 'subsidy', label: 'Subsidy & PMFME seed capital check' },
  { id: 'grievance', label: 'Delay, fee demand or grievance redressal' },
]);

export const GRIEVANCE_ISSUE_OPTIONS = Object.freeze([
  { id: 'agent_fee_demand', label: 'Agent or resource person demanded a fee' },
  { id: 'bank_delay_or_rejection', label: 'Bank delayed or refused SHG loan linkage' },
  { id: 'interest_subvention_missing', label: 'Interest subvention not reflected on SHG loan' },
  { id: 'fund_release_delay', label: 'RF / CIF delay at block or federation tier' },
  { id: 'records_information_request', label: 'Need official scheme guidelines or status copy' },
]);

export const STATUS_BADGE_LABELS = Object.freeze({
  verified: 'Verified',
  conflicting: 'Conflicting sources',
  expired: 'Period ended (unconfirmed)',
  stale: 'Stale (>90/180 days)',
  unverified: 'Unverified',
  unavailable: 'Unavailable',
  historical: 'Historical only',
});
