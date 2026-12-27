/**
 * Versioned, multi-state catalog of authoritative public sources for the
 * Public Distribution System (PDS) ePoS Transaction Failure and Ration Denial
 * Case Builder (#4307).
 *
 * Grounding & no-guess policy:
 *  - Every URL points to an authoritative Government of India / State / UT portal.
 *  - `publicationDate` is `null` wherever the exact gazette notification date was
 *    not verified from an inspected primary PDF (never guessed).
 *  - Official requirements (`officialRequirement`), plain-language tips
 *    (`explanatoryTip`), and maintainer provenance notes (`maintainerNote`) are
 *    stored in separate fields so they are never conflated in the UI or exports.
 *  - Unsupported, missing, partial, and conflicting/transition states are encoded
 *    explicitly instead of guessing.
 *  - Zero citizen PII or fabricated local FPS addresses.
 */

import { PDS_EPOS_SCHEMA_VERSION } from '../constants/pdsEposCase.js';

export const PDS_EPOS_CATALOG_VERSION = '2026.12.2';

export const PDS_EPOS_SUPPORTED_STATES = Object.freeze([
  'All-India / Central',
  'Bihar',
  'Delhi',
  'Karnataka',
  'Maharashtra',
  'Tamil Nadu',
  'Uttar Pradesh',
]);

export const PDS_EPOS_SOURCE_CATALOG = Object.freeze([
  // ── Central / Statutory Sources ──────────────────────────────────────────
  {
    id: 'PDS-IN-NFSA-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'National Food Security Portal (NFSA) — Grievance & Entitlement Hub',
    authorityLevel: 'central',
    category: 'statutory_framework',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'National Food Security Portal',
      issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
      jurisdiction: 'All India',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'NFSA 2013 provides the statutory foodgrain framework administered by States/UTs. Priority Households (PHH) and Antyodaya Anna Yojana (AAY) entitlements and state-specific grievance links are indexed via the central NFSA portal. Final eligibility and household card status are determined by the issuing State/UT.',
    explanatoryTip:
      'Keep your issuing State/UT and transaction date handy when checking portal directories. Do not paste your full Aadhaar number into public notes or screenshots.',
    maintainerNote:
      'Landing portal verified accessible. Specific Act commencement / circular PDF dates are intentionally left null pending direct PDF archive pinning.',
    limitationNotice:
      'Does not issue household-specific determinations or replace State/UT ration card databases.',
  },
  {
    id: 'PDS-IN-DFPD-002',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'TPDS (Control) Order, 2015 — Orders & Rules Archive',
    authorityLevel: 'central',
    category: 'fps_operator_duty',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Food and Public Distribution — Orders & Statutory Rules',
      issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
      jurisdiction: 'All India',
      url: 'https://dfpd.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'quantity_shortfall_or_weighment',
      'overcharge_above_applicable_price',
      'missing_or_mismatched_receipt',
      'biometric_auth_failure',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
    ],
    officialRequirement:
      'The Targeted Public Distribution System (Control) Order, 2015 (issued under the Essential Commodities Act, 1955) and Food Security Allowance Rules, 2015 are published by DFPD under its Orders / Act and Rules sections. State governments enforce FPS licensing, weighment, and exception-handling rules under their state control orders.',
    explanatoryTip:
      'Always check whether your state has issued an amended control order or circular specifying local receipt formats and exception-register procedures.',
    maintainerNote:
      'Links to the DFPD root portal because deep PDF links rotate periodically. Exact gazette publication dates left null until primary PDF copies are verified and archived.',
    limitationNotice:
      'Root portal link only; exact clause PDF should be downloaded directly from DFPD Orders section before citing formally.',
  },
  {
    id: 'PDS-IN-DFPD-003',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Food Security Allowance Rules, 2015 (Section 8 Reference)',
    authorityLevel: 'central',
    category: 'food_security_allowance',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Food Security Allowance Rules, 2015 (DFPD Act & Rules)',
      issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
      jurisdiction: 'All India',
      url: 'https://dfpd.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'quantity_shortfall_or_weighment',
      'biometric_auth_failure',
      'epos_connectivity_outage',
      'proxy_or_nominee_refusal',
    ],
    officialRequirement:
      'Under Section 8 of NFSA 2013 read with the Food Security Allowance Rules, 2015, entitled beneficiaries who do not receive entitled foodgrains may pursue a statutory Food Security Allowance claim through the State Government / competent district officer. Exact calculation and payout procedures depend on applicable official rules and verified non-supply.',
    explanatoryTip:
      'This workspace never calculates a guaranteed rupee allowance payout. Record the month, deficit observation, and whether you visited during distribution hours.',
    maintainerNote:
      'Exact gazette date and current state-level notified MSP multiplier rates are not pinned in this record to avoid presenting outdated monetary values as verified facts.',
    limitationNotice:
      'Do not treat workspace observations as an entitlement award or final allowance computation.',
  },
  {
    id: 'PDS-IN-IMPDS-004',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'IM-PDS — One Nation One Ration Card (ONORC) Portability Portal',
    authorityLevel: 'central',
    category: 'portability_onorc',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Integrated Management of Public Distribution System (IM-PDS)',
      issuingAuthority: 'Department of Food and Public Distribution / NIC',
      jurisdiction: 'All India (Inter-State & Intra-State ONORC)',
      url: 'https://www.impds.nic.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'epos_portal_status',
    supportedIssueTypes: [
      'portability_onorc_failure',
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'missing_or_mismatched_receipt',
    ],
    officialRequirement:
      'IM-PDS supports national ration-card portability (ONORC), allowing beneficiaries to inspect portability transaction details and locate participating Fair Price Shops across States/UTs. Both issuing (home) and destination State/UT systems must validate the transaction.',
    explanatoryTip:
      'Note both the home State/UT and destination State/UT separately when documenting a portability failure. Check whether the shop reported "transaction not found", seeding mismatch, or server timeout.',
    maintainerNote:
      'High-volatility portal tier (30-day freshness window) because ePoS gateway endpoints and Mera Ration 2.0 integration update frequently.',
    limitationNotice:
      'Cannot trigger or retry transactions on IM-PDS. Use the official portal or helpline 14445 to check live status.',
  },
  {
    id: 'PDS-IN-ANNA-005',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Annavitran — ePoS Distribution Dashboard (via NFSA)',
    authorityLevel: 'central',
    category: 'epos_transaction_portal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NFSA / Annavitran ePoS Distribution Statistics',
      issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
      jurisdiction: 'All India',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'epos_portal_status',
    supportedIssueTypes: [
      'epos_connectivity_outage',
      'missing_or_mismatched_receipt',
      'quantity_shortfall_or_weighment',
    ],
    officialRequirement:
      'Annavitran publishes aggregate ePoS distribution and monthly transaction reporting dashboards linked from the NFSA portal.',
    explanatoryTip:
      'Aggregate dashboards help check whether a state or district had broad distribution reporting gaps, but they do not replace individual transaction receipts.',
    maintainerNote:
      'Sub-page URL (`annavitran.aspx`) occasionally shifts; linking to verified `nfsa.gov.in` hub with maintainer note to re-verify direct sub-path during monthly review.',
    limitationNotice:
      'Aggregate statistics only — does not prove or disprove an individual failed visit.',
  },
  {
    id: 'PDS-IN-GRIEV-006',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'NFSA Online Grievance Portal Directory (State Links)',
    authorityLevel: 'central',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Online Grievance Registration on State Portals (NFSA Directory)',
      issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
      jurisdiction: 'All India (links to States/UTs)',
      url: 'https://nfsa.gov.in/portal/online_grievance_portal.aspx',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'Because PDS/NFSA grievance redressal is decentralized, DFPD maintains a central directory pointing to each State/UT online grievance registration portal.',
    explanatoryTip:
      'Use this directory first if your State/UT is not listed separately in this workspace or if a state portal URL changed.',
    maintainerNote:
      '60-day freshness interval; maintainers check outbound state links periodically for broken redirects.',
    limitationNotice:
      'Some State/UT grievance portals require mobile OTP login directly on the external government site.',
  },
  {
    id: 'PDS-IN-HELP-007',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'NFSA Toll-Free Helplines (1967 / State Numbers) & ONORC Helpline (14445)',
    authorityLevel: 'central',
    category: 'helpline_directory',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NFSA State Toll-Free Helpline Directory',
      issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
      jurisdiction: 'All India',
      url: 'https://nfsa.gov.in/portal/toll_free_no.aspx',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'conflicting',
    freshnessTier: 'helpline_directory',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'portability_onorc_failure',
      'quantity_shortfall_or_weighment',
      'overcharge_above_applicable_price',
    ],
    officialRequirement:
      'ONORC central helpline 14445 is published for ration-card portability support. Many States/UTs also operate toll-free helpline 1967 or state-specific 1800 numbers listed in the NFSA directory.',
    explanatoryTip:
      'Call availability for 1967 varies by telecom operator and State/UT routing. If 1967 does not connect, check the state-specific 1800 toll-free number on the official directory.',
    maintainerNote:
      'Marked `conflicting` intentionally because 1967 connectivity is operator/state-dependent and multiple states also list parallel 1800/1967 numbers.',
    limitationNotice:
      'Always confirm the active toll-free number for your State/UT on the official directory before calling.',
  },
  {
    id: 'PDS-IN-CPGR-008',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'CPGRAMS — Central Public Grievance Portal (Escalation)',
    authorityLevel: 'central',
    category: 'public_grievance_portal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Centralized Public Grievance Redress and Monitoring System (CPGRAMS)',
      issuingAuthority: 'DARPG, Government of India',
      jurisdiction: 'All India (Central Ministries & participating States)',
      url: 'https://pgportal.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'portability_onorc_failure',
      'epos_connectivity_outage',
      'biometric_auth_failure',
      'overcharge_above_applicable_price',
    ],
    officialRequirement:
      'Accepts central-ministry public grievances (including Department of Food and Public Distribution matters) and participating state referrals. Excludes RTI requests, sub-judice matters, and purely private disputes.',
    explanatoryTip:
      'File with your State/UT PDS grievance portal and DGRO first when possible; include prior acknowledgement numbers when escalating on CPGRAMS.',
    maintainerNote:
      'Verified portal URL; note that CPGRAMS forwards state-subject FPS complaints to the relevant State Government which can add routing time.',
    limitationNotice:
      'Civic Help Setu cannot lodge or track CPGRAMS grievances on your behalf.',
  },
  {
    id: 'PDS-IN-RTI-009',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'RTI Online — Request Official ePoS / Allocation Records',
    authorityLevel: 'central',
    category: 'rti_records',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'RTI Online Portal (Central Public Authorities)',
      issuingAuthority: 'Department of Personnel and Training (DoPT), Government of India',
      jurisdiction: 'Central Ministries & listed public authorities',
      url: 'https://www.rtionline.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: ['request_epos_or_stock_records'],
    officialRequirement:
      'RTI Online covers Central Government public authorities (such as DFPD) only. Requests for individual Fair Price Shop ePoS logs or stock registers usually lie with State/District Food & Civil Supplies PIOs under each State’s RTI portal or offline post.',
    explanatoryTip:
      'Ask for specific record types and date ranges (e.g., FPS allocation order, distribution log count without exposing other households’ personal data).',
    maintainerNote:
      'Flagged `partial` because citizens often mistake `rtionline.gov.in` for a universal state-level RTI portal.',
    limitationNotice:
      'Does NOT route to most State/UT District Supply Offices; check your State RTI portal for local FPS records.',
  },
  {
    id: 'PDS-IN-NCH-010',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'National Consumer Helpline (NCH) — Scope Boundary Notice',
    authorityLevel: 'central',
    category: 'consumer_boundary',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'National Consumer Helpline (NCH)',
      issuingAuthority: 'Department of Consumer Affairs, Government of India',
      jurisdiction: 'All India',
      url: 'https://consumerhelpline.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'unsupported',
    freshnessTier: 'helpline_directory',
    supportedIssueTypes: [],
    officialRequirement:
      'NCH handles commercial consumer disputes for goods and paid services. Statutory NFSA ration denial, biometric exclusion, and card eligibility disputes are routed through State Food & Civil Supplies Departments, DGROs (Section 15), and State Food Commissions (Section 16), not general consumer helplines.',
    explanatoryTip:
      'If a shop charged you illegally for a separate private commercial purchase, keep that separate from your NFSA/PDS grievance.',
    maintainerNote:
      'Intentionally marked `unsupported` so automated authority mapping never misroutes ration-denial cases to a commercial consumer forum.',
    limitationNotice:
      'Not the designated statutory forum for NFSA/PDS ration entitlement denials.',
  },

  // ── State / UT Food & Civil Supplies & ePoS Portals ──────────────────────
  {
    id: 'PDS-DL-FCS-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Delhi Food Supplies & Consumer Affairs (NFS Portal)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Delhi Food Supplies & Consumer Affairs — NFS Portal',
      issuingAuthority: 'Department of Food Supplies & Consumer Affairs, GNCTD',
      jurisdiction: 'NCT of Delhi',
      url: 'https://nfs.delhi.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'GNCTD Food Supplies Department publishes ration-card lookup, circle office information, FPS lists, and grievance guidance for Delhi cardholders.',
    explanatoryTip:
      'Note your Delhi circle/ward number alongside the incident date; do not store personal IDs in this browser workspace.',
    maintainerNote:
      'Verified official domain via NFSA portal linkage. Check `epos.delhi.gov.in` separately for ePoS transaction views.',
    limitationNotice:
      'Portal-level workflows and authentication steps are completed directly on the external GNCTD site.',
  },
  {
    id: 'PDS-DL-EPOS-002',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi ePoS / Smart PDS Portal',
    authorityLevel: 'state',
    category: 'epos_transaction_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Delhi ePoS Public Distribution Portal',
      issuingAuthority: 'Department of Food Supplies & Consumer Affairs, GNCTD',
      jurisdiction: 'NCT of Delhi',
      url: 'https://epos.delhi.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'conflicting',
    freshnessTier: 'epos_portal_status',
    supportedIssueTypes: [
      'epos_connectivity_outage',
      'missing_or_mismatched_receipt',
      'biometric_auth_failure',
    ],
    officialRequirement:
      'Tracks ePoS-based FPS transaction status for Delhi ration shops. Some public documentation also references `dl.smartpds.nic.in` during Smart PDS rollout transitions.',
    explanatoryTip:
      'If `epos.delhi.gov.in` does not open on your connection, verify the active link from `nfs.delhi.gov.in` rather than trusting third-party search ads.',
    maintainerNote:
      'Marked `conflicting` due to co-existing legacy ePoS (`epos.delhi.gov.in`) and Smart PDS (`dl.smartpds.nic.in`) references. Verify canonical target monthly.',
    limitationNotice:
      'Portal migration may affect historical receipt lookup availability.',
  },
  {
    id: 'PDS-UP-FCS-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Uttar Pradesh Food & Civil Supplies (FCS / NFSA UP)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Food & Civil Supplies Department, Government of Uttar Pradesh',
      issuingAuthority: 'Food & Civil Supplies Department, Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh',
      url: 'https://fcs.up.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'Official UP portal for ration-card transparency reports, FPS distribution details, and state food-supply grievance redressal links.',
    explanatoryTip:
      'Also verify district supply office updates via `nfsa.up.gov.in` if `fcs.up.gov.in` experiences heavy traffic during monthly distribution windows.',
    maintainerNote:
      'Verified via NFSA portal directory. Exact UP notification publication dates intentionally left null pending primary PDF capture.',
    limitationNotice:
      'Service availability varies during peak monthly distribution windows.',
  },
  {
    id: 'PDS-MH-FCS-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Maharashtra Food, Civil Supplies & Consumer Protection (MahaFood)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Maharashtra Food, Civil Supplies & Consumer Protection Dept',
      issuingAuthority: 'Government of Maharashtra',
      jurisdiction: 'Maharashtra',
      url: 'https://mahafood.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'Official Maharashtra department portal covering RCMS ration-card services, state circulars, and public grievance routes.',
    explanatoryTip:
      'Keep your taluka / ration office area code handy when locating the right District Supply Officer or Controller of Rationing office.',
    maintainerNote:
      'Verified via NFSA directory. Separate ePoS transaction viewer tracked under `PDS-MH-EPOS-002`.',
    limitationNotice:
      'State-specific entitlement rules and GR notifications must be read on the official portal.',
  },
  {
    id: 'PDS-MH-EPOS-002',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra AePDS / ePoS Portal (mahaepos.gov.in)',
    authorityLevel: 'state',
    category: 'epos_transaction_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Maharashtra AePDS Transaction Portal',
      issuingAuthority: 'Food, Civil Supplies & Consumer Protection Dept, Maharashtra',
      jurisdiction: 'Maharashtra',
      url: 'https://mahaepos.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'epos_portal_status',
    supportedIssueTypes: [
      'epos_connectivity_outage',
      'missing_or_mismatched_receipt',
      'biometric_auth_failure',
      'otp_or_iris_failure',
    ],
    officialRequirement:
      'Publishes FPS-level ePoS distribution and transaction reports for Maharashtra under AePDS.',
    explanatoryTip:
      'Check if a failed transaction nevertheless recorded a deduction against your monthly quota before leaving the shop.',
    maintainerNote:
      '30-day freshness window due to active ePoS deployment updates.',
    limitationNotice:
      'Do not screenshot or share other households’ details visible in public FPS tables.',
  },
  {
    id: 'PDS-KA-AHARA-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Karnataka Ahara — Food, Civil Supplies & Consumer Affairs',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Karnataka',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Ahara Karnataka PDS Portal',
      issuingAuthority: 'Dept of Food, Civil Supplies & Consumer Affairs, Karnataka',
      jurisdiction: 'Karnataka',
      url: 'https://ahara.karnataka.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'conflicting',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'missing_or_mismatched_receipt',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'Ahara provides Karnataka ration-card services, e-status checks, and PDS grievance options. Legacy references still cite `ahara.kar.nic.in`, which redirects to `ahara.karnataka.gov.in`.',
    explanatoryTip:
      'Always verify the `.karnataka.gov.in` HTTPS domain in your browser bar before entering any lookup number.',
    maintainerNote:
      'Marked `conflicting` to flag legacy domain transition (`ahara.kar.nic.in` → `ahara.karnataka.gov.in`). Review every 60 days.',
    limitationNotice:
      'Older printed notices or bookmarks may point to the legacy domain.',
  },
  {
    id: 'PDS-BR-EPOS-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Bihar AePDS & Food / Consumer Protection (SFC)',
    authorityLevel: 'state',
    category: 'epos_transaction_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Bihar',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Bihar AePDS / ePoS Portal',
      issuingAuthority: 'Food & Consumer Protection Department, Government of Bihar',
      jurisdiction: 'Bihar',
      url: 'https://epos.bihar.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'epos_portal_status',
    supportedIssueTypes: [
      'epos_connectivity_outage',
      'missing_or_mismatched_receipt',
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'quantity_shortfall_or_weighment',
    ],
    officialRequirement:
      'Provides ePoS transaction status and FPS distribution data for Bihar. Broader state supply portal is hosted via `sfc.bihar.gov.in`.',
    explanatoryTip:
      'Record your block/district name and month of visit when verifying distribution logs externally.',
    maintainerNote:
      '30-day freshness window. Cross-link to `sfc.bihar.gov.in` noted for periodic check.',
    limitationNotice:
      'Does not accept private complaints directly through Civic Help Setu.',
  },
  {
    id: 'PDS-TN-TNPDS-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Tamil Nadu Public Distribution System (TNPDS)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Tamil Nadu Public Distribution System (TNPDS)',
      issuingAuthority: 'Civil Supplies & Consumer Protection Department, Tamil Nadu',
      jurisdiction: 'Tamil Nadu',
      url: 'https://www.tnpds.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'Official TNPDS smart-card portal covering FPS transactions, complaints, and entitlement queries for Tamil Nadu cardholders.',
    explanatoryTip:
      'State-specific universal PDS categories and commodity schedules in Tamil Nadu differ from standard NFSA-only allocations — verify entitlements directly on TNPDS.',
    maintainerNote:
      'Verified via NFSA directory. Flagged in guidance that Tamil Nadu operates additional state commodities/rules beyond central NFSA baseline.',
    limitationNotice:
      'Central PHH/AAY comparisons in this tool do not reflect Tamil Nadu-specific state add-ons.',
  },

  // ── District / Local / Institutional Routes ──────────────────────────────
  {
    id: 'PDS-IN-DGRO-011',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'District Grievance Redressal Officer (DGRO — NFSA Section 15)',
    authorityLevel: 'district',
    category: 'dgro_redressal',
    jurisdiction: {
      scope: 'district',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NFSA Portal — State Grievance Redressal Framework',
      issuingAuthority: 'State / UT Food & Civil Supplies Departments (designated under Sec 15 NFSA 2013)',
      jurisdiction: 'District level across States/UTs',
      url: 'https://nfsa.gov.in/portal/online_grievance_portal.aspx',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'missing',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'portability_onorc_failure',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'Under Section 15 of NFSA 2013, every State/UT designates a District Grievance Redressal Officer (DGRO) for expeditious redressal of non-distribution, denial, and entitlement complaints. Filing locations and officer designations vary by district.',
    explanatoryTip:
      'Prepare a dated summary, receipt/error evidence, and prior FPS/helpline interaction before approaching the DGRO office or submitting through the State online grievance portal.',
    maintainerNote:
      'Marked `missing` explicitly because individual district DGRO office addresses, emails, and designated ranks are not centrally verified in this catalog yet.',
    limitationNotice:
      'Local DGRO contact address is missing here — verify on your State Food Department portal before visiting.',
  },
  {
    id: 'PDS-IN-SFC-012',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'State Food Commission (Appeal — NFSA Section 16)',
    authorityLevel: 'district',
    category: 'food_commission_appeal',
    jurisdiction: {
      scope: 'state',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NFSA Portal — State Food Commissions Directory',
      issuingAuthority: 'State Food Commissions constituted under Section 16 NFSA 2013',
      jurisdiction: 'State / UT level across India',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'quantity_shortfall_or_weighment',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'request_epos_or_stock_records',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
      'grievance_acknowledgement_or_response',
    ],
    officialRequirement:
      'State Food Commissions monitor NFSA implementation and hear appeals against DGRO orders within the timeframe specified by State rules. Separate appeal forms and contact addresses apply in each State/UT.',
    explanatoryTip:
      'Attach a copy or reference number of your DGRO complaint/order (or proof of no response) when preparing an appeal. Do not skip the DGRO step unless State rules permit direct complaints.',
    maintainerNote:
      'Marked `partial` because State Food Commission portal URLs and filing fee/timeline specifics vary by State/UT and are not individually pinned in v1.',
    limitationNotice:
      'Exact appeal deadline and postal/online filing address must be verified with your State Food Commission.',
  },
  {
    id: 'PDS-IN-VIG-013',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Ward / Village / Block Vigilance Committee (Local Oversight)',
    authorityLevel: 'municipal',
    category: 'vigilance_committee',
    jurisdiction: {
      scope: 'municipal',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NFSA Transparency & Vigilance Committees Overview',
      issuingAuthority: 'State / UT & Local Body Vigilance Committees (NFSA Sec 29)',
      jurisdiction: 'Ward / Gram Panchayat / Block / Municipal level',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'missing',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'quantity_shortfall_or_weighment',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'epos_connectivity_outage',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
    ],
    officialRequirement:
      'NFSA Section 29 mandates Vigilance Committees at State, District, Block, and Fair Price Shop levels to supervise scheme implementation and report violations in writing to the DGRO.',
    explanatoryTip:
      'Sharing anonymized patterns (e.g., repeated outages or short-weighing during specific hours) with local vigilance committee members helps corroborate recurring issues — avoid sharing personal ID numbers publicly.',
    maintainerNote:
      'Marked `missing` because ward/panchayat committee member rosters are local and not stored centrally (and must never expose personal phone numbers publicly).',
    limitationNotice:
      'No local committee contact directory is embedded; enquire via your municipal ward office or Gram Panchayat.',
  },
  {
    id: 'PDS-IN-FPS-014',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Fair Price Shop (FPS) Licensee — First-Point Documentation Duty',
    authorityLevel: 'institutional',
    category: 'fps_operator_duty',
    jurisdiction: {
      scope: 'institutional',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NFSA / DFPD Fair Price Shop Transparency Framework',
      issuingAuthority: 'Licensed FPS Dealer under State/UT TPDS Control Order',
      jurisdiction: 'Local Fair Price Shop counter',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: [
      'biometric_auth_failure',
      'otp_or_iris_failure',
      'epos_connectivity_outage',
      'quantity_shortfall_or_weighment',
      'missing_or_mismatched_receipt',
      'overcharge_above_applicable_price',
      'proxy_or_nominee_refusal',
      'entitlement_category_or_quantity_dispute',
      'dealer_refusal_or_fallback_not_recorded',
      'stock_or_price_notice_not_displayed',
    ],
    officialRequirement:
      'FPS dealers are required to follow State/UT TPDS rules on displaying entitlement/stock boards, electronic weighing, issuing transaction slips/receipts, and applying authorized fallback procedures where applicable. Dealers cannot unilaterally redefine statutory entitlements.',
    explanatoryTip:
      'Politely request the exact ePoS error message, receipt/slip, or fallback option, and record what happened right after leaving the shop while details are fresh.',
    maintainerNote:
      'Kept `partial` because fallback procedures (OTP, iris, proxy, manual register) differ in implementation details across States/UTs.',
    limitationNotice:
      'FPS dealers do not adjudicate grievances; escalate unresolved denials to the helpline, State portal, or DGRO.',
  },
]);
