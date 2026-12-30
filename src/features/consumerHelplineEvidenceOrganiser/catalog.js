/**
 * @file catalog.js
 * @description Authoritative government sources, grievance channel guidance,
 * plain-language steps, dispute categories, jurisdiction scopes, and checklist
 * definitions for the Consumer Helpline Complaint Evidence Organiser (#7891).
 *
 * Source URLs and last-verified dates reuse verified records already checked in
 * this repository (src/features/consumerCommissionEfilingReadiness/catalog.js).
 * No invented URLs, fees, office hours, state circulars, or outcome guarantees
 * are included.
 */

export const ORGANISER_META = {
  id: 'consumer-helpline-complaint-evidence-organiser',
  issueNumber: 7891,
  title: 'Consumer Helpline Complaint Evidence Organiser',
  defaultAsOfDate: '2026-12-30',
  staleThresholdDays: 180,
  schemaVersion: 1,
};

export const FIELD_LIMITS = {
  shortText: 140,
  summaryText: 800,
  longText: 1600,
  maxInvoices: 40,
  maxCommunications: 60,
  maxExportBytes: 250000,
};

export const DISPUTE_CATEGORIES = [
  { id: 'goods_defect', label: 'Defective or damaged goods' },
  { id: 'service_deficiency', label: 'Deficient or incomplete service' },
  { id: 'ecommerce_delivery', label: 'E-commerce delivery, cancellation, or refund delay' },
  { id: 'overcharging_mrp', label: 'Overcharging, billing dispute, or MRP issue' },
  { id: 'unfair_practice', label: 'Misleading ad or unfair trade practice' },
  { id: 'warranty_repair', label: 'Warranty, guarantee, or repair refusal' },
  { id: 'other', label: 'Other consumer issue' },
];

export const PAYMENT_MODE_LABELS = [
  { id: 'unspecified', label: 'Not specified' },
  { id: 'upi', label: 'UPI (do not enter UPI ID or PIN)' },
  { id: 'card', label: 'Debit / credit card (do not enter card number or CVV)' },
  { id: 'net_banking', label: 'Net banking / bank transfer (do not enter account number)' },
  { id: 'wallet', label: 'Digital wallet (do not enter phone or login details)' },
  { id: 'cash', label: 'Cash' },
  { id: 'mixed', label: 'Mixed / multiple methods' },
];

export const JURISDICTION_SCOPES = [
  {
    id: 'all_india_nch',
    badge: 'All-India (Central)',
    label: 'All-India — National Consumer Helpline (NCH 1915) / central guidance',
    guidance:
      'Use for pre-litigation complaints against participating companies and general CPA 2019 guidance. NCH does not replace a Consumer Commission filing and does not pause statutory limitation deadlines.',
  },
  {
    id: 'state_commission',
    badge: 'State-specific',
    label: 'State / UT Consumer Commission (check local bench circular)',
    guidance:
      'Local practice directions, filing formats, and fee-payment gateways vary by State Commission. This tool does not list unverified state-specific URLs; confirm directly on e-Jagriti or your state registry.',
  },
  {
    id: 'district_registry',
    badge: 'District-specific',
    label: 'District Consumer Commission (DCDRC) — verify local registry requirements',
    guidance:
      'Physical copy counts, PDF size rules, and counter timings vary by district registry. Confirm directly with the concerned District Commission before submission.',
  },
  {
    id: 'sector_or_other',
    badge: 'Jurisdiction varies',
    label: 'Sector regulator overlap / cross-border / unsure',
    guidance:
      'Banking, insurance, telecom, food safety, or cross-border disputes may have separate official grievance portals or statutory regulators. Verify the appropriate authority before filing.',
  },
];

export const INVOICE_DOC_TYPES = [
  { id: 'tax_invoice', label: 'Tax invoice / bill' },
  { id: 'order_confirmation', label: 'Order confirmation / booking summary' },
  { id: 'payment_proof_masked', label: 'Payment proof (sensitive digits masked)' },
  { id: 'delivery_proof', label: 'Delivery receipt / tracking snapshot' },
  { id: 'warranty_card', label: 'Warranty card / service job sheet' },
  { id: 'defect_photo_log', label: 'Photo or video log of defect (keep originals safe)' },
  { id: 'grievance_reply', label: 'Company grievance officer reply / ticket closure' },
  { id: 'written_notice', label: 'Written notice / email demand before escalation' },
  { id: 'other_doc', label: 'Other supporting document' },
];

export const INVOICE_STATUSES = [
  { id: 'ready', label: 'Ready (original kept)' },
  { id: 'needs_redaction', label: 'Needs masking before sharing' },
  { id: 'missing', label: 'Missing / request copy' },
];

export const COMMUNICATION_CHANNELS = [
  { id: 'email', label: 'Email' },
  { id: 'sms_message', label: 'SMS / messaging app' },
  { id: 'chat_portal', label: 'App / website support chat' },
  { id: 'phone_helpline', label: 'Customer care / helpline call log' },
  { id: 'written_letter', label: 'Written letter / legal notice' },
  { id: 'in_person', label: 'In-person visit' },
];

export const COMMUNICATION_DIRECTIONS = [
  { id: 'sent', label: 'Sent by me' },
  { id: 'received', label: 'Received from seller / authority' },
  { id: 'call_note', label: 'Call summary note' },
];

export const PLAIN_LANGUAGE_STEPS = [
  {
    step: 1,
    title: 'Record core purchase facts first',
    detail:
      'Note the seller or service provider name, purchase date, broad payment method, and consideration amount actually paid. Never enter card numbers, CVV, OTP, PIN, UPI IDs, bank account numbers, or passwords.',
  },
  {
    step: 2,
    title: 'Check and mask invoices and proofs',
    detail:
      'Keep unedited originals safely on your own device. Before uploading anywhere, prepare clean copies with unnecessary payment credentials, full identity numbers, or third-party data masked.',
  },
  {
    step: 3,
    title: 'Build a dated, factual communication timeline',
    detail:
      'Log every email, support chat, call date, and written reply in neutral language. Under the Consumer Protection (E-Commerce) Rules, 2020, India-based grievance officers must acknowledge within 48 hours and aim to resolve within 1 month — record whether that happened.',
  },
  {
    step: 4,
    title: 'Draft a short, neutral complaint summary',
    detail:
      'State what happened, what went wrong, which records support each date, and what practical remedy you are requesting (for example: replacement, repair, or refund of amount paid). Avoid unsupported claims.',
  },
  {
    step: 5,
    title: 'Confirm the active official channel before filing',
    detail:
      'Use National Consumer Helpline (consumerhelpline.gov.in, toll-free 1915) for pre-litigation complaints. If you file a formal Consumer Commission case, check e-Jagriti (e-jagriti.gov.in) rather than legacy e-Daakhil or CONFONET bookmarks. NCH does not pause the 2-year statutory limitation period.',
  },
];

export const PRE_SUBMISSION_CHECKLIST = [
  { id: 'originals_kept', label: 'I kept original unedited bills, messages, and defect photos separately.' },
  { id: 'credentials_removed', label: 'I removed card numbers, CVV, OTP, PIN, UPI IDs, account numbers, and passwords.' },
  { id: 'dates_checked', label: 'Purchase, defect, and communication dates match my supporting records.' },
  { id: 'jurisdiction_checked', label: 'I confirmed the right jurisdiction (NCH pre-litigation vs active Commission bench).' },
  { id: 'limitation_checked', label: 'I checked statutory time limits (CPA 2019 Section 69 sets a general 2-year limit).' },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'src-nch-1915',
    title: 'National Consumer Helpline (NCH 1915)',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    authorityLevel: 'central',
    jurisdictionLabel: 'All-India (Central pre-litigation)',
    url: 'https://consumerhelpline.gov.in/',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'Active pre-litigation convergence portal (toll-free 1915)',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    note: 'Pre-litigation redressal only. Registering on NCH is not a Consumer Commission case and does not stop or extend the 2-year statutory limitation period. Check current helpline hours and supported languages directly on the portal.',
  },
  {
    id: 'src-ejagriti',
    title: 'e-Jagriti Unified Consumer Commission E-Filing & Case Status Portal',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    authorityLevel: 'central',
    jurisdictionLabel: 'All-India (confirm bench onboarding)',
    url: 'https://e-jagriti.gov.in/',
    lastVerifiedDate: '2026-12-30',
    ruleVersion: 'e-Jagriti unified portal (consolidated 2025-01-01)',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    note: 'Single-window portal consolidating legacy e-Daakhil, CONFONET, NCDRC CMS, and OCMS. Onboarding, PDF limits, and help manuals vary by State and District Commission.',
  },
  {
    id: 'src-doca-acts',
    title: 'Department of Consumer Affairs — Consumer Protection Acts & Rules',
    issuingAuthority: 'Ministry of Consumer Affairs, Food & Public Distribution',
    authorityLevel: 'central',
    jurisdictionLabel: 'All-India (Central rules repository)',
    url: 'https://consumeraffairs.gov.in/pages/consumer-protection-acts',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'CPA 2019 Rules & Gazette Amendments (incl. E-Commerce Rules 2020 & G.S.R. 912(E))',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    note: 'Official repository hosting Gazette notifications, including G.S.R. 462(E) (E-Commerce Rules, 2020: 48-hour acknowledgement / 1-month resolution) and G.S.R. 912(E) (pecuniary limits).',
  },
  {
    id: 'src-cpa-2019',
    title: 'Consumer Protection Act, 2019 (Act No. 35 of 2019)',
    issuingAuthority: 'India Code / Legislative Department, Government of India',
    authorityLevel: 'central',
    jurisdictionLabel: 'All-India (Central statute)',
    url: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'Sections 34, 35, 38, 47, 58, 69',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    note: 'Primary statute covering consumer rights, electronic filing, jurisdiction, and the general 2-year limitation period under Section 69.',
  },
  {
    id: 'src-ncdrc',
    title: 'National Consumer Disputes Redressal Commission (NCDRC)',
    issuingAuthority: 'National Consumer Disputes Redressal Commission',
    authorityLevel: 'central',
    jurisdictionLabel: 'All-India (National tier)',
    url: 'https://ncdrc.nic.in/',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'NCDRC official website',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    note: 'Check official practice directions, cause lists, and appellate procedures directly on NCDRC or e-Jagriti.',
  },
  {
    id: 'src-nalsa',
    title: 'National Legal Services Authority (NALSA) & DLSA Legal Aid',
    issuingAuthority: 'National Legal Services Authority',
    authorityLevel: 'district',
    jurisdictionLabel: 'All-India via SLSA / DLSA',
    url: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'Legal Services Authorities Act, 1987',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    note: 'Check eligibility and locate a State or District Legal Services Authority if you need legal assistance with limitation, jurisdiction, or formal drafting.',
  },
  {
    id: 'src-edaakhil-legacy',
    title: 'Legacy e-Daakhil Portal (Superseded)',
    issuingAuthority: 'National Consumer Disputes Redressal Commission / DoCA',
    authorityLevel: 'central',
    jurisdictionLabel: 'Legacy (replaced 2025-01-01)',
    url: 'https://edaakhil.nic.in/',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'Pre-2025 e-filing portal',
    dataStatus: 'superseded',
    dataKind: 'official_reference',
    supersedeNote:
      'Consolidated into e-Jagriti (https://e-jagriti.gov.in/) effective 2025-01-01. Unreachable during automated check on 2026-12-11.',
    note: 'Older notices and PDFs may still cite e-Daakhil. Verify active filing instructions on e-Jagriti before using old bookmarks.',
  },
  {
    id: 'src-confonet-legacy',
    title: 'Legacy CONFONET Case Status Portal (Unavailable)',
    issuingAuthority: 'NIC / Department of Consumer Affairs',
    authorityLevel: 'central',
    jurisdictionLabel: 'Legacy (replaced 2025-01-01)',
    url: 'https://confonet.nic.in/',
    lastVerifiedDate: '2026-12-11',
    ruleVersion: 'Legacy CONFONET portal',
    dataStatus: 'unavailable',
    dataKind: 'official_reference',
    supersedeNote:
      'Case status and orders moved into e-Jagriti (https://e-jagriti.gov.in/). Did not respond during check on 2026-12-11.',
    note: 'If a local notice lists CONFONET, check e-Jagriti or confirm the current URL with the commission registry.',
  },
  {
    id: 'src-state-stale-notice',
    title: 'State Commission Local Checklist Circular (Needs Re-verification)',
    issuingAuthority: 'State Consumer Disputes Redressal Commission (Example)',
    authorityLevel: 'state',
    jurisdictionLabel: 'State-specific (verify locally)',
    url: 'https://e-jagriti.gov.in/',
    lastVerifiedDate: '2026-04-15',
    ruleVersion: 'Pre-refresh state snapshot (>180 days old)',
    dataStatus: 'verified',
    dataKind: 'illustrative_edge_case',
    note: 'Older than 180 days relative to 2026-12-30. Highlighted so users verify current state-specific filing checklists directly with their State Commission.',
  },
  {
    id: 'src-conflict-guidance',
    title: 'Conflicting Summary Flag — "₹1 Crore District Limit"',
    issuingAuthority: 'Outdated secondary summary warning (Flagged)',
    authorityLevel: 'central',
    jurisdictionLabel: 'All-India comparison warning',
    url: 'https://consumeraffairs.gov.in/pages/consumer-protection-acts',
    lastVerifiedDate: '2026-12-30',
    ruleVersion: 'Enacted CPA 2019 vs G.S.R. 912(E) (2021-12-30)',
    dataStatus: 'conflicting',
    dataKind: 'illustrative_edge_case',
    note: 'Some older articles still state a ₹1 crore District limit or add compensation to the value paid. G.S.R. 912(E) sets District Commission at up to ₹50 lakh consideration paid.',
  },
  {
    id: 'src-incomplete-district',
    title: 'Local District Registry Physical-Copy & Timing Notice (Unavailable)',
    issuingAuthority: 'District Commission Registry (Local)',
    authorityLevel: 'district',
    jurisdictionLabel: 'District-specific (not published here)',
    url: '',
    lastVerifiedDate: '',
    ruleVersion: 'Not verified centrally',
    dataStatus: 'incomplete',
    dataKind: 'illustrative_edge_case',
    note: 'Local counter hours, copy counts, and PDF size caps are intentionally left blank rather than invented. Confirm directly with your District Commission registry.',
  },
];
