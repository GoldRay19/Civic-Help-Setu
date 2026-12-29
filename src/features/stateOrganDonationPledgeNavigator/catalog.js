/**
 * catalog.js
 *
 * Official government sources, state/UT & district variations, registration
 * pathways, identity requirements, record-update/withdrawal guidance, family
 * communication topics, hospital coordination stages, and synthetic edge-case
 * fixtures for Issue #6443.
 *
 * Zero real personal information is included anywhere in this file.
 * Reference Verification Date: 2026-12-29.
 */

import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUS,
  SOURCE_AVAILABILITY,
} from './schema.js';

export const CATALOG_METADATA = Object.freeze({
  schemaVersion: '1.0.0',
  issueNumber: 6443,
  referenceDate: DEFAULT_REFERENCE_DATE,
  containsRealPii: false,
  nationalHelpline: '1800-11-4770',
  nationalHealthHelpline: '1075',
  stateHealthHelplineDefault: '104',
});

/**
 * Primary verified & dated source registry (plus clearly marked synthetic
 * edge-case fixtures used only in the Source Status Demo mode / unit tests).
 */
export const OFFICIAL_SOURCES = Object.freeze([
  // --- Central / National ---
  Object.freeze({
    id: 'src-notto-apex',
    title: 'NOTTO — National Organ and Tissue Transplant Organisation',
    authority: 'Directorate General of Health Services, MoHFW, Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Central)',
    departmentId: 'central_mohfw_notto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'record_update_or_preference_change',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://notto.mohfw.gov.in/',
    helpline: '1800-11-4770 (24x7 Toll-Free)',
    ruleRef: 'National Organ Transplant Programme (NOTP) Apex Portal',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Apex national body for organ and tissue donation guidelines, 24x7 helpline support, ROTTO/SOTTO coordination directory, and deceased donor allocation standards.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-notto-abdm',
    title: 'NOTTO–ABDM Online Organ & Tissue Donation Pledge Portal',
    authority: 'NOTTO & National Health Authority (MoHFW), Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Central Digital Portal)',
    departmentId: 'central_mohfw_notto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'record_update_or_preference_change',
      'pledge_withdrawal',
      'status_check_and_grievance',
    ]),
    url: 'https://notto.abdm.gov.in/',
    helpline: '1800-11-4770',
    ruleRef: 'THOTA Rules, 2014 — Digital Form 7 Voluntary Pledge (Aadhaar/ABHA OTP)',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Official online portal for adults (18+) to register a voluntary deceased organ and tissue donation pledge using Aadhaar/ABHA OTP authentication and download a digital pledge card.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-mohfw-thota',
    title: 'MoHFW — THOTA, 1994 (Amended 2011) & Rules, 2014',
    authority: 'Ministry of Health & Family Welfare (MoHFW), Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Statutory Framework)',
    departmentId: 'central_mohfw_notto',
    serviceIds: Object.freeze([
      'new_pledge_offline',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://mohfw.gov.in/',
    helpline: '1800-11-4770 / 1075',
    ruleRef: 'Rule 5(4)(a) Form 7 (2 witnesses), Form 8 (near-relative consent), Form 10 (brain-stem death board)',
    lastVerifiedDate: '2026-12-16',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Governing legal framework separating life-saving care from retrieval, prescribing Form 7 pledges with two witnesses for paper filings, Form 8 family consent, Form 10 certification by 4 doctors, and prohibiting commercial trade.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-morth-parivahan',
    title: 'MoRTH Parivahan Sewa — Driving Licence Form 2 Declaration',
    authority: 'Ministry of Road Transport & Highways (MoRTH), Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Transport Licensing)',
    departmentId: 'central_morth_parivahan',
    serviceIds: Object.freeze([
      'driving_licence_declaration',
      'record_update_or_preference_change',
    ]),
    url: 'https://parivahan.gov.in/',
    helpline: 'Check respective State RTO / Parivahan helpdesk',
    ruleRef: 'Central Motor Vehicles Rules — Form 2 organ/tissue donation YES/NO clause',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Form 2 captures donor intent during licence application/renewal, but state-level licence printing and registry syncing with NOTTO/SOTTO vary by State Transport Department.',
    summary:
      'Lets driving licence applicants indicate YES/NO willingness to donate organs/tissues on Form 2 (distinct from Form 1/1A fitness declarations and separate from NOTTO Form 7).',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-abdm-portal',
    title: 'Ayushman Bharat Digital Mission (ABDM) — ABHA Information',
    authority: 'National Health Authority (NHA), Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Digital Health ID)',
    departmentId: 'central_mohfw_notto',
    serviceIds: Object.freeze(['new_pledge_online', 'record_update_or_preference_change']),
    url: 'https://abdm.gov.in/',
    helpline: '1800-11-4477 (ABDM Helpdesk — verify on portal)',
    ruleRef: 'ABHA / Aadhaar-linked OTP verification infrastructure',
    lastVerifiedDate: '2026-10-15',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Explains ABHA creation and Aadhaar-linked OTP verification used by NOTTO–ABDM pledge services. Last verified over 60 days ago — review due soon.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
    authority: 'Department of Administrative Reforms & Public Grievances, Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Grievance Escalation)',
    departmentId: 'grievance_redressal',
    serviceIds: Object.freeze(['status_check_and_grievance', 'pledge_withdrawal']),
    url: 'https://pgportal.gov.in/',
    helpline: 'Check portal for nodal officer details',
    ruleRef: 'Centralized citizen grievance escalation to MoHFW / State health authorities',
    lastVerifiedDate: '2026-12-16',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Official public grievance portal for unresolved administrative delays or pledge-record correction complaints directed to MoHFW or participating state departments.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-rti-online',
    title: 'RTI Online Portal — Right to Information Requests',
    authority: 'Department of Personnel & Training (DoPT), Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Central Public Authorities)',
    departmentId: 'grievance_redressal',
    serviceIds: Object.freeze(['status_check_and_grievance']),
    url: 'https://rtionline.gov.in/',
    helpline: 'Check portal guidelines',
    ruleRef: 'Right to Information Act, 2005 (for administrative procedures & SOPs)',
    lastVerifiedDate: '2026-12-16',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Enables formal RTI queries to central public authorities (e.g., MoHFW/NOTTO) regarding published SOPs, forms, or registry procedures. State SOTTOs use state RTI portals.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-igod-districts',
    title: 'IGOD — Integrated Government Online Directory (States & Districts)',
    authority: 'National Informatics Centre (NIC), MeitY, Govt. of India',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (District Directory)',
    departmentId: 'district_hospital_ntorc',
    serviceIds: Object.freeze([
      'new_pledge_offline',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://igod.gov.in/',
    helpline: 'Use directory to find District Collectorate / Health Office',
    ruleRef: 'Official directory of Indian state health departments & district offices',
    lastVerifiedDate: '2026-12-16',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Use when your state or district does not have a dedicated SOTTO page listed here to locate the official State Health Department or District Chief Medical Officer website.',
    dataKind: 'official_reference',
  }),

  // --- State / Regional SOTTO & ROTTO ---
  Object.freeze({
    id: 'src-sotto-tn',
    title: 'TRANSTAN — Transplant Authority of Tamil Nadu',
    authority: 'Health & Family Welfare Dept., Govt. of Tamil Nadu',
    jurisdictionCode: 'TN',
    jurisdictionLabel: 'Tamil Nadu (State & ROTTO South)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'record_update_or_preference_change',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://transtan.tn.gov.in/',
    helpline: '1800-11-4770 / 104 (TN Health Helpline)',
    ruleRef: 'Tamil Nadu Cadaver Transplant Programme & State Waitlist Registry',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'State organ donation authority coordinating hospitals, retrieval teams, and donor registry information across Tamil Nadu.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-ka',
    title: 'Jeevasarthakathe — SOTTO Karnataka',
    authority: 'Department of Health & Family Welfare, Govt. of Karnataka',
    jurisdictionCode: 'KA',
    jurisdictionLabel: 'Karnataka (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://jeevasarthakathe.karnataka.gov.in/',
    helpline: '1800-11-4770 / 104 (Arogya Sahayavani)',
    ruleRef: 'Karnataka Organ & Tissue Transplant Authority Coordination',
    lastVerifiedDate: '2026-09-10',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Verify current web portal vs official mobile app availability directly through notto.mohfw.gov.in or 104 Arogya Sahayavani.',
    summary:
      'State transplant authority for Karnataka. Marked stale (over 90 days since last verification) so citizens double-check current portal access.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-kl',
    title: 'K-SOTTO — Kerala State Organ and Tissue Transplant Organisation',
    authority: 'Department of Health & Family Welfare, Govt. of Kerala',
    jurisdictionCode: 'KL',
    jurisdictionLabel: 'Kerala (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://ksotto.kerala.gov.in/',
    helpline: '1800-11-4770 / 104 (Disha Health Helpline)',
    ruleRef: 'Kerala State Deceased Donor Organ Sharing & THOTA Coordination',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Official Kerala state portal for organ and tissue donation coordination, Form 7 awareness, and hospital transplant coordinator pathways.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-ts',
    title: 'Jeevandan — Telangana State Cadaver Transplant Programme',
    authority: 'Health, Medical & Family Welfare Dept., Govt. of Telangana',
    jurisdictionCode: 'TS',
    jurisdictionLabel: 'Telangana (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://jeevandan.gov.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'Telangana Cadaver Transplantation Programme',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Official state portal coordinating registered transplant/retrieval hospitals and deceased donor protocols in Telangana.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-ap',
    title: 'Jeevandan Andhra Pradesh — State Deceased Donor Programme',
    authority: 'Health, Medical & Family Welfare Dept., Govt. of Andhra Pradesh',
    jurisdictionCode: 'AP',
    jurisdictionLabel: 'Andhra Pradesh (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://jeevandan.ap.gov.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'Andhra Pradesh Cadaver Transplantation Coordination',
    lastVerifiedDate: '2026-09-01',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Last verified over 90 days ago; cross-check the current AP Jeevandan link via notto.mohfw.gov.in before sharing.',
    summary:
      'State organ transplant portal referenced for Andhra Pradesh hospital coordination and pledge awareness.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-gj',
    title: 'SOTTO Gujarat — NIC National SOTTO Portal Framework',
    authority: 'Health & Family Welfare Dept., Govt. of Gujarat / IKDRC & NIC',
    jurisdictionCode: 'GJ',
    jurisdictionLabel: 'Gujarat (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'record_update_or_preference_change',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://sotto.nic.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'Centralized NIC SOTTO Registry & Coordination Portal',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'NIC-hosted SOTTO portal supporting Gujarat and select participating state SOTTO deployments (such as Odisha Jeevan Upahar modules).',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-mh',
    title: 'ROTTO-SOTTO Maharashtra (KEM Hospital Institutional Portal)',
    authority: 'ROTTO West & SOTTO Maharashtra (Seth G.S. Medical College & KEM Hospital, Mumbai)',
    jurisdictionCode: 'MH',
    jurisdictionLabel: 'Maharashtra (State & ROTTO West)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_offline',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://www.rottosottokem.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'ROTTO West / SOTTO Maharashtra & regional ZTCC (Mumbai, Pune, Nagpur, Chh. Sambhajinagar)',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Institutional hospital-hosted portal outside .gov.in/.nic.in; confirm current links and Form 7 digital registration via https://notto.abdm.gov.in/.',
    summary:
      'Coordinates Maharashtra state/regional transplant networking together with Zonal Transplant Coordination Centres (ZTCC).',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-up',
    title: 'SOTTO Uttar Pradesh (SGPGIMS Lucknow Institutional Portal)',
    authority: 'SOTTO Uttar Pradesh (Sanjay Gandhi PGI of Medical Sciences, Lucknow)',
    jurisdictionCode: 'UP',
    jurisdictionLabel: 'Uttar Pradesh (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_offline',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://sottoupdoha.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'THOTA Form 7 / SOTTO-UP Coordination (SGPGIMS Lucknow)',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Institutional hospital-hosted domain outside .gov.in/.nic.in; use https://notto.abdm.gov.in/ for digital Form 7 pledges and cross-check links via NOTTO.',
    summary:
      'Publishes Form 7 awareness, state SOTTO contact guidance, and hospital coordination info for Uttar Pradesh.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-od',
    title: 'SOTTO Odisha (Jeevan Upahar via NIC SOTTO Framework)',
    authority: 'Health & Family Welfare Dept., Govt. of Odisha / SCB Medical College Cuttack',
    jurisdictionCode: 'OD',
    jurisdictionLabel: 'Odisha (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://sotto.nic.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'Odisha SOTTO / Jeevan Upahar hosted on NIC SOTTO platform',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Provides state transplant coordination modules under the NIC-backed SOTTO framework for Odisha.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-dl',
    title: 'Delhi Health & NOTTO / ROTTO-North Coordination',
    authority: 'Dept. of Health & Family Welfare, GNCTD & NOTTO (Safdarjung Campus)',
    jurisdictionCode: 'DL',
    jurisdictionLabel: 'Delhi (NCT & ROTTO North)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_online',
      'new_pledge_offline',
      'record_update_or_preference_change',
      'pledge_withdrawal',
      'family_consent_and_hospital_process',
    ]),
    url: 'https://notto.mohfw.gov.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'THOTA Rules 2014 & NOTTO/ROTTO-North Apex Coordination',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Delhi NCT routes deceased-donor coordination and Form 7 pledge awareness directly through NOTTO and ROTTO-North.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-wb',
    title: 'ROTTO East & SOTTO West Bengal (via NOTTO Directory)',
    authority: 'IPGMER / SSKM Hospital Kolkata & Dept. of Health, Govt. of West Bengal',
    jurisdictionCode: 'WB',
    jurisdictionLabel: 'West Bengal (State & ROTTO East)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_offline',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://notto.mohfw.gov.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'ROTTO East / SOTTO West Bengal directory reference',
    lastVerifiedDate: '2026-12-16',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Use the NOTTO portal or 1800-11-4770 to confirm the active West Bengal state circular and district nodal contact.',
    summary:
      'West Bengal coordinates regionally via ROTTO East (IPGMER/SSKM Hospital, Kolkata) and state health authorities.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-sotto-rj',
    title: 'Rajasthan SOTTO Coordination (via NOTTO Directory)',
    authority: 'Medical Education / Health Dept., Govt. of Rajasthan (SMS Medical College Jaipur)',
    jurisdictionCode: 'RJ',
    jurisdictionLabel: 'Rajasthan (State)',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze([
      'new_pledge_offline',
      'family_consent_and_hospital_process',
      'status_check_and_grievance',
    ]),
    url: 'https://notto.mohfw.gov.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'SOTTO Rajasthan coordination referenced through NOTTO',
    lastVerifiedDate: '2026-12-16',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    completenessNote:
      'Direct state pledge portal URL not verified inside this dataset; confirm state-specific circulars via NOTTO or 104.',
    summary:
      'Coordinates hospital transplant networks in Rajasthan linked with northern regional and national registries.',
    dataKind: 'official_reference',
  }),

  // --- Clearly marked procedural conflict pair (Form 2 vs Form 7 real-world ambiguity) ---
  Object.freeze({
    id: 'src-conflict-dl-note-a',
    title: 'Online Pledge Registry (Form 7 — NOTTO–ABDM)',
    authority: 'NOTTO / MoHFW (Central Registry)',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Central Comparison)',
    departmentId: 'central_mohfw_notto',
    serviceIds: Object.freeze(['driving_licence_declaration', 'new_pledge_online']),
    url: 'https://notto.abdm.gov.in/',
    helpline: '1800-11-4770',
    ruleRef: 'THOTA Form 7 — Digital Donor Registry Record',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    conflictGroupId: 'dl-vs-notto-registry',
    conflictNote:
      'Different agencies record donor intent separately: ticking YES on driving licence Form 2 does NOT automatically prove an active Form 7 entry exists inside NOTTO–ABDM across every state.',
    summary:
      'Generates a Form 7 digital pledge acknowledgment directly inside the NOTTO–ABDM database.',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'src-conflict-dl-note-b',
    title: 'Driving Licence Declaration (Form 2 — MoRTH Parivahan)',
    authority: 'MoRTH / State Transport Dept.',
    jurisdictionCode: 'NATIONAL',
    jurisdictionLabel: 'All India (Transport Comparison)',
    departmentId: 'central_morth_parivahan',
    serviceIds: Object.freeze(['driving_licence_declaration']),
    url: 'https://parivahan.gov.in/',
    helpline: 'State RTO helpdesk',
    ruleRef: 'CMVR Form 2 — YES/NO Willingness Clause',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    conflictGroupId: 'dl-vs-notto-registry',
    conflictNote:
      'State licensing databases and card printers handle Form 2 declarations differently; citizens wanting a Form 7 digital card should verify or register directly on NOTTO–ABDM.',
    summary:
      'Captures willingness to donate on driving licence applications/renewals, separate from Form 7.',
    dataKind: 'official_reference',
  }),
]);

/**
 * Synthetic edge-case sources used to demonstrate & test stale, missing-date,
 * unavailable (link suppressed), and untrusted-URL fail-safe rendering.
 */
export const SYNTHETIC_EDGE_CASE_SOURCES = Object.freeze([
  Object.freeze({
    id: 'src-edge-unavailable',
    title: '[Illustrative Edge Case] Simulated Unavailable State SOTTO Endpoint',
    authority: 'Simulated State Health Portal (Outage Test Fixture)',
    jurisdictionCode: 'other_state_ut',
    jurisdictionLabel: 'Synthetic Test Fixture',
    departmentId: 'state_sotto_rotto',
    serviceIds: Object.freeze(['new_pledge_online', 'status_check_and_grievance']),
    url: 'https://sotto.nic.in/',
    helpline: '1800-11-4770',
    ruleRef: 'Synthetic upstream outage scenario (link must be suppressed)',
    lastVerifiedDate: '2026-12-20',
    availability: SOURCE_AVAILABILITY.UNAVAILABLE,
    completeness: 'partial',
    summary:
      'Demonstrates safe UI degradation when an official portal is unreachable: clickable link is suppressed and citizens are directed to the 24x7 NOTTO helpline.',
    dataKind: 'synthetic_edge_case',
  }),
  Object.freeze({
    id: 'src-edge-missing-date',
    title: '[Illustrative Edge Case] Circular Missing Verification Date',
    authority: 'Simulated District Health Desk (Missing-Date Test Fixture)',
    jurisdictionCode: 'other_state_ut',
    jurisdictionLabel: 'Synthetic Test Fixture',
    departmentId: 'district_hospital_ntorc',
    serviceIds: Object.freeze(['new_pledge_offline', 'family_consent_and_hospital_process']),
    url: 'https://igod.gov.in/',
    helpline: '1800-11-4770 / 104',
    ruleRef: 'Synthetic fixture lacking lastVerifiedDate',
    lastVerifiedDate: '',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    summary:
      'Demonstrates fail-safe warning when a time-sensitive circular omits its last-verified date.',
    dataKind: 'synthetic_edge_case',
  }),
  Object.freeze({
    id: 'src-edge-stale',
    title: '[Illustrative Edge Case] Outdated District Office Directory Entry (> 90 Days)',
    authority: 'Simulated District CMO Notice (Stale Test Fixture)',
    jurisdictionCode: 'other_state_ut',
    jurisdictionLabel: 'Synthetic Test Fixture',
    departmentId: 'district_hospital_ntorc',
    serviceIds: Object.freeze(['pledge_withdrawal', 'status_check_and_grievance']),
    url: 'https://notto.mohfw.gov.in/',
    helpline: '1800-11-4770',
    ruleRef: 'Synthetic stale record (> 90 days old)',
    lastVerifiedDate: '2026-06-01',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'complete',
    summary:
      'Demonstrates explicit staleness warning when verification age exceeds 90 days.',
    dataKind: 'synthetic_edge_case',
  }),
  Object.freeze({
    id: 'src-edge-untrusted-url',
    title: '[Illustrative Edge Case] Non-Government Third-Party Domain Blocked',
    authority: 'Simulated Unverified Intermediary Site (Rejected Fixture)',
    jurisdictionCode: 'other_state_ut',
    jurisdictionLabel: 'Synthetic Test Fixture',
    departmentId: 'central_mohfw_notto',
    serviceIds: Object.freeze(['new_pledge_online']),
    url: 'https://example-paid-donor-agent.test/pledge',
    helpline: 'Never pay third-party agents; call 1800-11-4770',
    ruleRef: 'Rejected URL — untrusted third-party host',
    lastVerifiedDate: '2026-12-29',
    availability: SOURCE_AVAILABILITY.ACTIVE,
    completeness: 'partial',
    summary:
      'Demonstrates blocking clickable links to non-government, non-allowlisted websites to protect citizens from paid intermediaries or phishing.',
    dataKind: 'synthetic_edge_case',
  }),
]);

/**
 * State / UT jurisdiction directory with district examples (illustrative, non-exhaustive)
 * plus explicit custom-district and national-fallback support.
 */
export const STATE_PROFILES = Object.freeze([
  Object.freeze({
    code: 'DL',
    name: 'Delhi (NCT)',
    authorityName: 'NOTTO & ROTTO-North Coordination Cell (Safdarjung Hospital Campus)',
    stateSourceId: 'src-sotto-dl',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'Delhi residents coordinate deceased-donor awareness and Form 7 pledges directly with NOTTO/ROTTO-North and registered Delhi hospitals (NTORCs).',
    sampleDistricts: Object.freeze(['New Delhi', 'Central Delhi', 'South Delhi', 'East Delhi', 'West Delhi']),
    serviceNote: 'Use notto.abdm.gov.in for digital Form 7; paper Form 7 requires 2 witnesses (1 near relative).',
  }),
  Object.freeze({
    code: 'TN',
    name: 'Tamil Nadu',
    authorityName: 'TRANSTAN (Transplant Authority of Tamil Nadu) & ROTTO South',
    stateSourceId: 'src-sotto-tn',
    helpline: '1800-11-4770 / 104 (TN Health Helpline)',
    localVariationNote:
      'TRANSTAN manages state hospital coordination and deceased-donor allocation norms; district government medical colleges link through TRANSTAN.',
    sampleDistricts: Object.freeze(['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem']),
    serviceNote: 'Digital Form 7 pledges go via NOTTO–ABDM; verify state-specific donor awareness circulars on TRANSTAN.',
  }),
  Object.freeze({
    code: 'KA',
    name: 'Karnataka',
    authorityName: 'Jeevasarthakathe (SOTTO Karnataka)',
    stateSourceId: 'src-sotto-ka',
    helpline: '1800-11-4770 / 104 (Arogya Sahayavani)',
    localVariationNote:
      'Jeevasarthakathe coordinates transplant hospitals across Karnataka; confirm current online portal vs official mobile app guidance via NOTTO or 104.',
    sampleDistricts: Object.freeze(['Bengaluru Urban', 'Mysuru', 'Dakshina Kannada', 'Dharwad', 'Belagavi']),
    serviceNote: 'State source entry is flagged stale (> 90 days) — verify live state portal details before acting.',
  }),
  Object.freeze({
    code: 'KL',
    name: 'Kerala',
    authorityName: 'K-SOTTO (Kerala State Organ and Tissue Transplant Organisation)',
    stateSourceId: 'src-sotto-kl',
    helpline: '1800-11-4770 / 104 (Disha Health Helpline)',
    localVariationNote:
      'K-SOTTO coordinates state deceased-donor programmes, SOPs, and hospital transplant coordinator networks across Kerala districts.',
    sampleDistricts: Object.freeze(['Thiruvananthapuram', 'Ernakulam', 'Kozhikode', 'Thrissur', 'Kottayam']),
    serviceNote: 'Verify current state withdrawal or correction instructions directly with K-SOTTO or NOTTO.',
  }),
  Object.freeze({
    code: 'TS',
    name: 'Telangana',
    authorityName: 'Jeevandan Telangana (State Cadaver Transplant Programme)',
    stateSourceId: 'src-sotto-ts',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'Jeevandan coordinates deceased-donor hospitals and allocation in Telangana.',
    sampleDistricts: Object.freeze(['Hyderabad', 'Rangareddy', 'Warangal', 'Nizamabad', 'Khammam']),
    serviceNote: 'Form 7 pledge registration is handled via NOTTO–ABDM; verify hospital coordination on Jeevandan.',
  }),
  Object.freeze({
    code: 'AP',
    name: 'Andhra Pradesh',
    authorityName: 'Jeevandan Andhra Pradesh (State Deceased Donor Programme)',
    stateSourceId: 'src-sotto-ap',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'Jeevandan Andhra Pradesh is separate from Telangana; verify current district hospital listings and circulars directly.',
    sampleDistricts: Object.freeze(['Visakhapatnam', 'NTR (Vijayawada)', 'Guntur', 'Tirupati', 'Kurnool']),
    serviceNote: 'State portal entry is flagged stale (> 90 days) — cross-check via NOTTO.',
  }),
  Object.freeze({
    code: 'GJ',
    name: 'Gujarat',
    authorityName: 'SOTTO Gujarat (IKDRC / NIC SOTTO Platform)',
    stateSourceId: 'src-sotto-gj',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'SOTTO Gujarat uses the NIC-hosted centralized SOTTO platform supporting Gujarat hospitals and public awareness.',
    sampleDistricts: Object.freeze(['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar']),
    serviceNote: 'Confirm whether local hospital pledge drives deposit physical Form 7 with SOTTO Gujarat or NOTTO.',
  }),
  Object.freeze({
    code: 'MH',
    name: 'Maharashtra',
    authorityName: 'ROTTO West & SOTTO Maharashtra (KEM Hospital) / Regional ZTCCs',
    stateSourceId: 'src-sotto-mh',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'Maharashtra operates regional Zonal Transplant Coordination Centres (Mumbai, Pune, Nagpur, Chhatrapati Sambhajinagar) under ROTTO-SOTTO Maharashtra.',
    sampleDistricts: Object.freeze(['Mumbai City', 'Pune', 'Nagpur', 'Thane', 'Nashik']),
    serviceNote: 'State partner link is hosted outside .gov.in/.nic.in; verify digital Form 7 directly on notto.abdm.gov.in.',
  }),
  Object.freeze({
    code: 'UP',
    name: 'Uttar Pradesh',
    authorityName: 'SOTTO Uttar Pradesh (SGPGIMS, Lucknow)',
    stateSourceId: 'src-sotto-up',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'SOTTO-UP is anchored at SGPGIMS Lucknow and links registered medical colleges and transplant centres across Uttar Pradesh.',
    sampleDistricts: Object.freeze(['Lucknow', 'Kanpur Nagar', 'Varanasi', 'Prayagraj', 'Gautam Buddha Nagar']),
    serviceNote: 'State partner link is hosted outside .gov.in/.nic.in; use notto.abdm.gov.in for online Form 7.',
  }),
  Object.freeze({
    code: 'OD',
    name: 'Odisha',
    authorityName: 'SOTTO Odisha (Jeevan Upahar / SCB Medical College Cuttack)',
    stateSourceId: 'src-sotto-od',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'Odisha runs Jeevan Upahar modules hosted under the NIC SOTTO portal framework.',
    sampleDistricts: Object.freeze(['Cuttack', 'Khordha (Bhubaneswar)', 'Puri', 'Sambalpur', 'Ganjam']),
    serviceNote: 'Confirm active offline Form 7 collection offices via SOTTO Odisha or District CMO.',
  }),
  Object.freeze({
    code: 'WB',
    name: 'West Bengal',
    authorityName: 'ROTTO East & SOTTO West Bengal (IPGMER / SSKM Hospital, Kolkata)',
    stateSourceId: 'src-sotto-wb',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'West Bengal coordinates through ROTTO East and state health authorities; verify state-level circulars directly through NOTTO.',
    sampleDistricts: Object.freeze(['Kolkata', 'Howrah', 'North 24 Parganas', 'Darjeeling', 'Paschim Bardhaman']),
    serviceNote: 'No standalone .gov.in SOTTO URL verified here; check notto.mohfw.gov.in or 1800-11-4770.',
  }),
  Object.freeze({
    code: 'RJ',
    name: 'Rajasthan',
    authorityName: 'SOTTO Rajasthan (SMS Medical College Jaipur / State Health Dept.)',
    stateSourceId: 'src-sotto-rj',
    helpline: '1800-11-4770 / 104',
    localVariationNote:
      'Rajasthan coordinates hospital transplant networking through SMS Medical College Jaipur and state health offices linked with NOTTO.',
    sampleDistricts: Object.freeze(['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer']),
    serviceNote: 'Verify current state pledge instructions and offline Form 7 deposit desks via NOTTO or 104.',
  }),
  Object.freeze({
    code: 'other_state_ut',
    name: 'Other State / UT (All-India NOTTO Fallback)',
    authorityName: 'NOTTO (National Organ and Tissue Transplant Organisation, MoHFW)',
    stateSourceId: 'src-notto-apex',
    helpline: '1800-11-4770 (24x7) / 104 (State Health Helpline)',
    localVariationNote:
      'All Indian States and Union Territories are covered by NOTTO’s national Form 7 portal (notto.abdm.gov.in) and the IGOD district directory for local health-office contacts.',
    sampleDistricts: Object.freeze([]),
    serviceNote: 'Enter your State/UT and District manually for local checklist notes (never stored online).',
  }),
]);

/**
 * Step-by-step registration workflows grouped by service type.
 */
export const REGISTRATION_PATHWAYS = Object.freeze([
  Object.freeze({
    id: 'path-online-form7',
    serviceId: 'new_pledge_online',
    title: 'Online Pledge Registration (NOTTO–ABDM Form 7)',
    badge: 'Primary National Route',
    sourceId: 'src-notto-abdm',
    whoCanPledge: 'Consenting adult residents aged 18 years or older (verify current portal eligibility rules).',
    feeNote: 'Free — never pay any agent, app, or intermediary.',
    identityRequirements: Object.freeze([
      'Valid Aadhaar number or ABHA-linked identity (entered ONLY on the official https://notto.abdm.gov.in/ portal, never here).',
      'Access to the mobile number linked with Aadhaar/ABHA to receive an OTP.',
      'Basic nominee/near-relative contact details if requested by the official portal form.',
    ]),
    steps: Object.freeze([
      'Visit https://notto.abdm.gov.in/ directly (type or open the verified link; avoid search ads or third-party websites).',
      'Authenticate with your Aadhaar/ABHA-linked OTP on the government portal.',
      'Choose "All Organs and Tissues" or select specific organs/tissues you wish to pledge.',
      'Review details carefully, submit digital Form 7, and download your official pledge card / acknowledgment.',
      'Share where the acknowledgment is saved with your close family — keep login OTPs and passwords private.',
    ]),
    caveat:
      'A pledge records personal intent only. It does NOT bypass medical evaluation or statutory near-relative Form 8 consent at the relevant time.',
  }),
  Object.freeze({
    id: 'path-offline-form7',
    serviceId: 'new_pledge_offline',
    title: 'Paper / Institutional Pledge (THOTA Form 7 + 2 Witnesses)',
    badge: 'Offline / Hospital Route',
    sourceId: 'src-mohfw-thota',
    whoCanPledge: 'Adults aged 18 years or older using printed statutory Form 7.',
    feeNote: 'Free — no statutory fee for Form 7 pledging.',
    identityRequirements: Object.freeze([
      'Two or more witnesses signing Form 7, with at least one witness being a near relative (Rule 5(4)(a) context).',
      'Standard government identity verification only if requested by the registered hospital, eye bank, or SOTTO desk.',
      'Keep a self-retained copy of the signed Form 7 and acknowledgment receipt (if issued).',
    ]),
    steps: Object.freeze([
      'Obtain the official THOTA Form 7 PDF from https://notto.mohfw.gov.in/ or your State SOTTO portal.',
      'Fill in your organ and/or tissue preferences clearly and sign in the presence of two witnesses (at least one near relative).',
      'Deposit the completed Form 7 with the designated networking institution (SOTTO/ROTTO/NOTTO or registered hospital/eye bank).',
      'Record the office name and date privately — avoid writing Aadhaar numbers inside informal apps.',
      'Keep a copy with family records so your next-of-kin know your wish.',
    ]),
    caveat:
      'Physical cards or paper forms can go unnoticed during emergencies unless family members know about them.',
  }),
  Object.freeze({
    id: 'path-dl-form2',
    serviceId: 'driving_licence_declaration',
    title: 'Driving Licence Organ Declaration (MoRTH Form 2)',
    badge: 'Separate Transport Declaration',
    sourceId: 'src-morth-parivahan',
    whoCanPledge: 'Driving licence applicants or renewal applicants choosing YES on Form 2.',
    feeNote: 'No separate fee for the organ-donation YES/NO option (standard RTO licence fees apply).',
    identityRequirements: Object.freeze([
      'Standard driving licence application identity/address documents required by your State RTO on Parivahan.',
      'Do NOT confuse Form 2 (organ willingness YES/NO) with Form 1 (self-declaration of physical fitness) or Form 1A (medical certificate).',
    ]),
    steps: Object.freeze([
      'During Learner/Driving Licence application or renewal on https://parivahan.gov.in/, locate the organ/tissue donation YES/NO clause in Form 2.',
      'Select your preference voluntarily; declining YES does not affect licence approval.',
      'Check how your State Transport Department displays or stores the declaration (varies by state).',
      'If you also want a downloadable NOTTO digital pledge card, register directly on https://notto.abdm.gov.in/.',
    ]),
    caveat:
      'State RTO Form 2 records do not automatically verify active registration inside the NOTTO–ABDM Form 7 database across every state.',
  }),
]);

/**
 * Record update, modification, withdrawal, and status-inquiry guidance.
 */
export const UPDATE_AND_WITHDRAWAL_ROUTES = Object.freeze([
  Object.freeze({
    id: 'upd-online-modify',
    serviceId: 'record_update_or_preference_change',
    title: 'Update Organ/Tissue Preferences or Contact Details (Online)',
    channel: 'NOTTO–ABDM Official Portal',
    sourceId: 'src-notto-abdm',
    steps: Object.freeze([
      'Sign in directly on https://notto.abdm.gov.in/ using your Aadhaar/ABHA-linked OTP.',
      'Check whether the portal currently displays an edit/update option for your registered pledge record.',
      'If a field cannot be edited online, call the 24x7 NOTTO helpline (1800-11-4770) to ask for the official correction procedure.',
      'Download the updated acknowledgment and inform your family so outdated copies are replaced.',
    ]),
    privacyNote: 'Never share OTPs or full Aadhaar numbers with anyone calling or messaging on behalf of a helpline.',
    officialVerificationLimit:
      'This tool cannot verify whether your change has been saved on the government portal.',
  }),
  Object.freeze({
    id: 'upd-offline-revise',
    serviceId: 'record_update_or_preference_change',
    title: 'Revise a Paper / Institutional Form 7 Pledge',
    channel: 'Original Institution / State SOTTO / NOTTO',
    sourceId: 'src-mohfw-thota',
    steps: Object.freeze([
      'Identify the institution or SOTTO/ROTTO office where the original paper Form 7 was deposited.',
      'Ask whether they require a written update letter referencing the pledge date or a fresh Form 7 with two witnesses.',
      'Keep a dated acknowledgment copy of the revised filing for your family records.',
    ]),
    privacyNote: 'Keep only a masked trailing 4-character reference reminder if using local notes here.',
    officialVerificationLimit:
      'Paper-registry processing timelines vary by state and institution.',
  }),
  Object.freeze({
    id: 'upd-withdraw',
    serviceId: 'pledge_withdrawal',
    title: 'Withdraw or Cancel a Pledge at Any Time',
    channel: 'NOTTO–ABDM / Concerned Networking Organisation',
    sourceId: 'src-mohfw-thota',
    steps: Object.freeze([
      'Under the THOTA Rules, 2014 framework, a pledger retains the right to withdraw a pledge at any time.',
      'For online pledges, check withdrawal options inside https://notto.abdm.gov.in/ or contact 1800-11-4770 for formal written intimation instructions.',
      'For paper pledges, send a formal signed withdrawal intimation to the networking organisation/institution holding your Form 7 and request confirmation.',
      'Tell your family immediately and discard or mark old physical donor cards as "WITHDRAWN" so nobody acts on outdated intent.',
    ]),
    privacyNote: 'No explanation or medical reason is needed to withdraw a voluntary pledge.',
    officialVerificationLimit:
      'Always keep your own confirmation from the authority; this app does not cancel pledges.',
  }),
  Object.freeze({
    id: 'upd-status-grievance',
    serviceId: 'status_check_and_grievance',
    title: 'Status Inquiry, RTI, or Unresolved Complaint Escalation',
    channel: 'NOTTO Helpline -> CPGRAMS / State Grievance -> RTI',
    sourceId: 'src-cpgrams',
    steps: Object.freeze([
      'First call the 24x7 NOTTO toll-free helpline (1800-11-4770) or your State SOTTO contact for administrative guidance.',
      'For unresolved central portal or correction delays, file a formal grievance on CPGRAMS (https://pgportal.gov.in/) directed to MoHFW.',
      'For published SOPs, state circulars, or administrative procedures, central queries may be submitted via RTI Online (https://rtionline.gov.in/); state offices use their respective State RTI portals.',
    ]),
    privacyNote: 'Do not attach unnecessary health records inside public grievance descriptions.',
    officialVerificationLimit:
      'This tool cannot retrieve live ticket status from NOTTO, CPGRAMS, or RTI Online.',
  }),
]);

/**
 * Four-stage hospital coordination overview (Form 10 / Form 8 safeguards).
 */
export const HOSPITAL_COORDINATION_STAGES = Object.freeze([
  Object.freeze({
    order: 1,
    title: '1. Independent Life-Saving Care First',
    summary:
      'Emergency and ICU clinicians focus solely on saving the patient’s life. Under THOTA safeguards, the treating/certifying doctors are strictly separate from the retrieval and recipient transplant teams.',
    statutoryRef: 'THOTA, 1994 safeguard',
  }),
  Object.freeze({
    order: 2,
    title: '2. Statutory Death / Brain-Stem Death Certification (Form 10)',
    summary:
      'For deceased solid-organ donation, a 4-member Board of Medical Experts under Section 3(6) and Rule 5(4) performs two required sets of tests (separated by the statutory interval) and signs Form 10. Tissue donation (e.g., corneas, skin, bone) may also be considered after circulatory death within clinical time windows.',
    statutoryRef: 'Rule 5(4) & Form 10',
  }),
  Object.freeze({
    order: 3,
    title: '3. Grief-Sensitive Counselling & Near-Relative Consent (Form 8)',
    summary:
      'An authorized Hospital Transplant Coordinator speaks respectfully with the near relative or lawful custodian, checks whether a Form 7 pledge exists, and requests informed written consent (Form 8) — required even when a pledge exists, and required from a parent/near relative for minors.',
    statutoryRef: 'Form 8 declaration-cum-consent',
  }),
  Object.freeze({
    order: 4,
    title: '4. Clinical Assessment, Transparent Allocation & Dignified Handover',
    summary:
      'Authorized retrieval/transplant teams decide clinical suitability at that time. Organs are allocated transparently via SOTTO/ROTTO/NOTTO waitlists (never commercial exchange), and the body is respectfully restored for family last rites without charge.',
    statutoryRef: 'NOTP / SOTTO / ROTTO / NOTTO',
  }),
]);

/**
 * Accessible, local-only family communication checklist items.
 */
export const FAMILY_CONVERSATION_CHECKLIST = Object.freeze([
  Object.freeze({
    id: 'fam-share-intent',
    title: 'Share your personal wish calmly and clarify what a pledge means',
    detail:
      'Explain to your spouse, parents, adult children, or primary next-of-kin that a Form 7 pledge records your personal wish—it is not a secret command and never replaces their Form 8 written consent.',
    screenReaderHint: 'Item 1 of 6: Share personal donation wish and explain non-binding pledge limits.',
    category: 'intent',
  }),
  Object.freeze({
    id: 'fam-organs-vs-tissues',
    title: 'Explain organs vs tissues without guessing medical eligibility',
    detail:
      'Clarify that solid organs are considered only in certified brain-stem death ICU settings, while tissues (such as eyes/corneas, skin, bone, or valves) can sometimes be considered after death at home or hospital—always decided by authorized clinicians at the time.',
    screenReaderHint: 'Item 2 of 6: Explain the difference between organs and tissues without health predictions.',
    category: 'awareness',
  }),
  Object.freeze({
    id: 'fam-ack-location',
    title: 'Tell trusted family members where your acknowledgment is stored',
    detail:
      'Share whether you used notto.abdm.gov.in, a paper Form 7, or a driving licence Form 2 declaration, and where the downloaded card/copy is kept—never share OTPs or portal passwords.',
    screenReaderHint: 'Item 3 of 6: Share where your pledge acknowledgment copy is kept without sharing passwords.',
    category: 'records',
  }),
  Object.freeze({
    id: 'fam-updates-withdrawal',
    title: 'Commit to telling family if you ever modify or withdraw the pledge',
    detail:
      'Remind family members that you can update or withdraw your pledge at any time, and you will let them know so outdated cards are never mistaken for your current wish.',
    screenReaderHint: 'Item 4 of 6: Agree to inform family about any future updates or withdrawals.',
    category: 'records',
  }),
  Object.freeze({
    id: 'fam-hospital-dignity',
    title: 'Address cultural, funeral, and hospital-care questions openly',
    detail:
      'Confirm that life-saving care comes first, independent doctors certify Form 10, retrieval happens respectfully in an operating theatre with body restoration for last rites, and donation involves zero payment or financial reward.',
    screenReaderHint: 'Item 5 of 6: Discuss cultural, last-rites, dignity, and zero-cost safeguards.',
    category: 'hospital',
  }),
  Object.freeze({
    id: 'fam-save-helpline',
    title: 'Save the 24x7 NOTTO helpline (1800-11-4770) and State SOTTO portal',
    detail:
      'Keep the toll-free number 1800-11-4770 and your state SOTTO link handy so family members can verify official rules directly rather than relying on rumors.',
    screenReaderHint: 'Item 6 of 6: Save toll-free helpline 1800-11-4770 and state SOTTO portal.',
    category: 'contacts',
  }),
]);

/**
 * Sample non-PII local reference records for demonstrating masked display
 * and privacy-conscious handling without any real personal information.
 */
export const SAMPLE_REFERENCE_NOTES = Object.freeze([
  Object.freeze({
    id: 'REF-DEMO-001',
    layer: 'local_note',
    verifiedOfficial: false,
    isIllustrativeSample: true,
    stateCode: 'MH',
    customStateName: '',
    district: 'Pune',
    serviceId: 'new_pledge_online',
    referenceLabel: '[Illustrative] Saved Form 7 PDF in family folder',
    maskedReference: '[MASKED_REF:***4821]',
    note: 'Kept offline copy inside shared household document binder. No Aadhaar or health notes saved.',
    savedDate: '2026-12-20',
    redactedCategories: Object.freeze([]),
    medicalEligibilityFlagged: false,
  }),
  Object.freeze({
    id: 'REF-DEMO-002',
    layer: 'local_note',
    verifiedOfficial: false,
    isIllustrativeSample: true,
    stateCode: 'TN',
    customStateName: '',
    district: 'Chennai',
    serviceId: 'driving_licence_declaration',
    referenceLabel: '[Illustrative] Check Form 2 vs NOTTO Form 7',
    maskedReference: '[MASKED_REF:***9014]',
    note: 'Reminder to verify separately on notto.abdm.gov.in because Form 2 is only a licence declaration.',
    savedDate: '2026-12-22',
    redactedCategories: Object.freeze([]),
    medicalEligibilityFlagged: false,
  }),
]);

export const FRESHNESS_BADGE_LABELS = Object.freeze({
  [FRESHNESS_STATUS.VERIFIED]: 'Verified',
  [FRESHNESS_STATUS.REVIEW_DUE_SOON]: 'Review Due Soon',
  [FRESHNESS_STATUS.STALE]: 'Stale (> 90 Days)',
  [FRESHNESS_STATUS.MISSING_DATE]: 'Missing Date',
  [FRESHNESS_STATUS.UNAVAILABLE]: 'Unavailable — Link Suppressed',
  [FRESHNESS_STATUS.CONFLICTING]: 'Procedural Distinction / Conflict',
  [FRESHNESS_STATUS.INCOMPLETE]: 'Incomplete Coverage',
});
