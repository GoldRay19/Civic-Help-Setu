/**
 * @file catalog.js
 * @description Structured statutory framework, state/UT profiles, official
 * sources with provenance & freshness metadata, document checklists, process
 * stages, status explanations, escalation ladder, safety resources, and
 * verified internal cross-links for Issue #6928.
 */

import { CATALOG_RULE_VERSION, GOVERNANCE_TIERS } from './schema.js';

export const CATALOG_METADATA = Object.freeze({
  ruleVersion: CATALOG_RULE_VERSION,
  snapshotDate: '2026-12-30',
  scopeNotice:
    'Information and navigation aid only. Civic Help Setu does not register events, issue certificates, pass magistrate orders, or guarantee outcomes.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'rbd_act_1969',
    title: 'Registration of Births and Deaths Act, 1969 (Principal Act)',
    authority: 'Legislative Department, Ministry of Law & Justice (India Code)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-11-18',
    geography: 'All India',
    ruleVersion: 'RBD-ACT-1969-IC',
    reportedStatus: 'verified',
    caveat:
      'Always read together with the 2023 and 2026 Amendment Acts and your State/UT Registration of Births and Deaths Rules.',
    fallbackChannel:
      'Request an inspection of the Act and State Rules at the Office of the District Registrar or District Law Library.',
  },
  {
    id: 'rbd_amendment_2026',
    title: 'RBD (Amendment) Act, 2026 (Act No. 12 of 2026) — Gazette Notification',
    authority: 'Ministry of Home Affairs / Department of Publication (eGazette)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://egazette.gov.in/',
    lastVerifiedDate: '2026-11-25',
    geography: 'All India (effective 1 Oct 2026)',
    ruleVersion: 'RBD-AMEND-2026-12',
    reportedStatus: 'verified',
    caveat:
      'Under amended Section 13: delays of 1–2 years require a DM/SDM/Executive Magistrate order (BNSS s.14(1)), while delays beyond 2 years require a JMFC order under s.13(3A). Some district portals have not yet updated legacy wording.',
    fallbackChannel:
      'Confirm implementation circulars with the local Chief Registrar of Births & Deaths or District Court Administrative Office.',
  },
  {
    id: 'crs_orgi_portal',
    title: 'Civil Registration System (CRS) — Office of the RGI',
    authority: 'Office of the Registrar General & Census Commissioner, India (MHA)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://crsorgi.gov.in/',
    lastVerifiedDate: '2026-12-02',
    geography: 'All India (national portal & state linkages)',
    ruleVersion: 'CRS-ORGI-2026.12',
    reportedStatus: 'verified',
    caveat:
      'Used directly by many States/UTs and linked to the centralised database; states such as Karnataka, Kerala, Gujarat, Rajasthan, and West Bengal also operate independent portals.',
    fallbackChannel:
      'Visit the local Registrar counter (Municipal office, Gram Panchayat, or PHC) with original supporting records.',
  },
  {
    id: 'crs_dc_portal',
    title: 'CRS Digital Registration Portal (dc.crsorgi.gov.in)',
    authority: 'Office of the Registrar General, India (MHA)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://dc.crsorgi.gov.in/',
    lastVerifiedDate: '2026-08-20',
    geography: 'All India (participating States/UTs)',
    ruleVersion: 'CRS-DC-2026.08',
    reportedStatus: 'aging',
    caveat:
      'Portal migration notices and OTP verification flows change periodically. Some older 2023-era FAQ pages may not reflect the October 2026 >2-year JMFC rule.',
    fallbackChannel:
      'File physical Form 1 (Birth) / Form 2 (Death) at the local Registrar office and collect a stamped diary receipt.',
  },
  {
    id: 'state_delhi_edistrict',
    title: 'Delhi e-District & Municipal Civic Services Gateway',
    authority: 'Department of Revenue, GNCTD / Municipal Bodies (MCD, NDMC, DCB)',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://edistrict.delhigovt.nic.in/',
    lastVerifiedDate: '2026-11-10',
    geography: 'NCT of Delhi',
    ruleVersion: 'DL-RBD-2026.11',
    reportedStatus: 'conflicting',
    caveat:
      'Conflicting guidance flagged: Older Delhi municipal/e-District FAQ pages still mention SDM-only orders for all delays beyond 1 year. Confirm current >2-year JMFC routing directly with the concerned Sub-Registrar/SDM office.',
    fallbackChannel:
      'Visit the zonal MCD/NDMC/DCB Sub-Registrar counter or the concerned SDM office with original hospital/NAC records.',
  },
  {
    id: 'state_maharashtra_aaplesarkar',
    title: 'Maharashtra Aaple Sarkar & Municipal CRS Linkage',
    authority: 'Government of Maharashtra / Public Health Department',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    lastVerifiedDate: '2026-10-15',
    geography: 'Maharashtra',
    ruleVersion: 'MH-RBD-2026.10',
    reportedStatus: 'verified',
    caveat:
      'Municipal Corporations such as BMC may route applications through separate urban health portals while rural areas use CRS/Gram Panchayat registrars.',
    fallbackChannel:
      'Submit physical documentation at the Municipal Ward Health Office or Gram Panchayat Sevak office.',
  },
  {
    id: 'local_bmc_portal',
    title: 'BMC / MCGM Birth & Death Services Portal',
    authority: 'Brihanmumbai Municipal Corporation (Public Health Dept.)',
    tier: GOVERNANCE_TIERS.LOCAL_BODY,
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedDate: '2026-04-12',
    geography: 'Greater Mumbai Municipal Limits',
    ruleVersion: 'MCGM-PH-2026.04',
    reportedStatus: 'stale',
    caveat:
      'Snapshot is over 180 days old; ward-level fee schedules, appointment requirements, and 2026 Act transition orders should be re-verified locally.',
    fallbackChannel:
      'Verify directly at the respective BMC Ward Medical Officer of Health (MOH) / CFC counter.',
  },
  {
    id: 'state_karnataka_ejanma',
    title: 'Karnataka eJanMa Vital Statistics Portal',
    authority: 'Directorate of Economics & Statistics, Govt. of Karnataka',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://ejanma.karnataka.gov.in/',
    lastVerifiedDate: '2026-11-28',
    geography: 'Karnataka',
    ruleVersion: 'KA-EJANMA-2026.11',
    reportedStatus: 'verified',
    caveat:
      'Used statewide across urban local bodies, Gram Panchayats, and BBMP/GBA zones; delayed entry beyond 1 year requires checking current Tahsildar/AC vs JMFC circulars.',
    fallbackChannel:
      'Approach the Nadakacheri / Grama One / Municipal Birth & Death Registrar counter.',
  },
  {
    id: 'state_kerala_ksmart',
    title: 'Kerala K-SMART Local Self-Government Portal',
    authority: 'Local Self Government Department, Govt. of Kerala',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://ksmart.lsgkerala.gov.in/',
    lastVerifiedDate: '2026-12-08',
    geography: 'Kerala',
    ruleVersion: 'KL-KSMART-2026.12',
    reportedStatus: 'verified',
    caveat:
      'Supports online civil registration, correction workflows, and digitally signed certificate downloads across local bodies.',
    fallbackChannel:
      'Visit the Grama Panchayat, Municipality, or Corporation Registrar desk (or Akshaya Centre for assistance).',
  },
  {
    id: 'state_gujarat_eolakh',
    title: 'Gujarat e-Olakh Civil Registration Portal',
    authority: 'Chief Registrar of Births & Deaths, Govt. of Gujarat',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://eolakh.gujarat.gov.in/',
    lastVerifiedDate: '2026-10-29',
    geography: 'Gujarat',
    ruleVersion: 'GJ-EOLAKH-2026.10',
    reportedStatus: 'verified',
    caveat:
      'Check local municipal corporation rules if the event occurred inside Ahmedabad, Surat, Vadodara, or Rajkot limits where municipal portals may apply.',
    fallbackChannel:
      'Submit physical forms at the Nagarpalika, Municipal Civic Centre, or Talati-cum-Mantri office.',
  },
  {
    id: 'state_wb_janma',
    title: 'West Bengal Janma-Mrityu Tathya Portal',
    authority: 'Dept. of Health & Family Welfare, Govt. of West Bengal',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://janma-mrityutathya.wb.gov.in/',
    lastVerifiedDate: '2026-11-05',
    geography: 'West Bengal',
    ruleVersion: 'WB-JMT-2026.11',
    reportedStatus: 'verified',
    caveat:
      'Covers fresh entries, delayed requests, and Section 15 corrections across rural and urban registration units in West Bengal.',
    fallbackChannel:
      'Contact the Block Development Officer (BDO) / Health Sub-Registrar / Municipal Registrar counter.',
  },
  {
    id: 'state_rajasthan_pehchan',
    title: 'Rajasthan Pehchan Portal',
    authority: 'Directorate of Economics & Statistics, Govt. of Rajasthan',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://pehchan.rajasthan.gov.in/',
    lastVerifiedDate: '2026-10-02',
    geography: 'Rajasthan',
    ruleVersion: 'RJ-PEHCHAN-2026.10',
    reportedStatus: 'verified',
    caveat:
      'Rural and urban entries route through local Registrar units; e-Mitra centres may assist with filing.',
    fallbackChannel:
      'Visit the local Municipal Board / Gram Panchayat Registrar or authorised e-Mitra kiosk.',
  },
  {
    id: 'state_mp_enagarpalika',
    title: 'Madhya Pradesh e-NagarPalika Urban Services',
    authority: 'Urban Development & Housing Department, Govt. of MP',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://www.mpenagarpalika.gov.in/',
    lastVerifiedDate: '',
    geography: 'Madhya Pradesh (Urban Local Bodies)',
    ruleVersion: 'MP-ENP-UNVERIFIED',
    reportedStatus: 'incomplete',
    caveat:
      'Incomplete metadata: Last verified date and exact district-wise late-fee / 2026 JMFC transition circular are not yet confirmed for all ULBs.',
    fallbackChannel:
      'Confirm directly with the local Nagar Nigam / Nagar Palika Registrar or District Statistical Officer.',
  },
  {
    id: 'state_up_portal',
    title: 'Uttar Pradesh Official State Portal (CRS / District Linkage)',
    authority: 'Government of Uttar Pradesh / Directorate of Census & CRS',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://up.gov.in/',
    lastVerifiedDate: '2026-09-10',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-RBD-2026.09',
    reportedStatus: 'aging',
    caveat:
      'Online registrations are largely handled through CRS-ORGI (`dc.crsorgi.gov.in`) while SDM/DM orders are processed through district revenue offices.',
    fallbackChannel:
      'Approach the Nagar Nigam / Nagar Palika / Gram Panchayat Registrar or Tehsil SDM office.',
  },
  {
    id: 'state_tn_portal',
    title: 'Tamil Nadu Official Government Portal',
    authority: 'Government of Tamil Nadu / Public Health & Preventive Medicine',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://www.tn.gov.in/',
    lastVerifiedDate: '2026-10-18',
    geography: 'Tamil Nadu',
    ruleVersion: 'TN-RBD-2026.10',
    reportedStatus: 'unavailable',
    caveat:
      'State-specific online birth/death correction URL could not be verified directly during this snapshot (marked unavailable). Use offline municipal/VAO counter fallback.',
    fallbackChannel:
      'Visit the Greater Chennai Corporation / Municipality / Village Administrative Officer (VAO) / e-Sevai centre.',
  },
  {
    id: 'state_ts_portal',
    title: 'Telangana Official Government Portal',
    authority: 'Government of Telangana / Commissioner of Health & Municipal Admin',
    tier: GOVERNANCE_TIERS.STATE,
    sourceUrl: 'https://www.telangana.gov.in/',
    lastVerifiedDate: '2026-09-20',
    geography: 'Telangana',
    ruleVersion: 'TS-RBD-2026.09',
    reportedStatus: 'aging',
    caveat:
      'Verify whether the place of occurrence falls under GHMC, a Municipality, or a Gram Panchayat; assisted filings also use MeeSeva centres.',
    fallbackChannel:
      'Visit the nearest MeeSeva centre or Municipal / Gram Panchayat Registrar office.',
  },
  {
    id: 'national_igod',
    title: 'Integrated Government Online Directory (IGOD)',
    authority: 'National Informatics Centre (NIC)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://igod.gov.in/',
    lastVerifiedDate: '2026-12-10',
    geography: 'All India',
    ruleVersion: 'IGOD-2026.12',
    reportedStatus: 'verified',
    caveat:
      'Use IGOD to confirm whether any state or district birth/death portal domain is authentic before entering personal information.',
    fallbackChannel: 'Call or visit the District Collectorate facilitation desk.',
  },
  {
    id: 'national_services_portal',
    title: 'National Government Services Portal',
    authority: 'Government of India (NIC)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedDate: '2026-11-29',
    geography: 'All India',
    ruleVersion: 'NGSP-2026.11',
    reportedStatus: 'verified',
    caveat:
      'Aggregates official state links; final fee, form, and affidavit rules are governed by the local Registrar.',
    fallbackChannel: 'Visit a District Facilitation Centre or Common Service Centre (CSC).',
  },
  {
    id: 'digilocker_portal',
    title: 'DigiLocker (Digital Certificate Access)',
    authority: 'Ministry of Electronics & Information Technology (MeitY)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://digilocker.gov.in/',
    lastVerifiedDate: '2026-11-12',
    geography: 'All India (issuer-dependent)',
    ruleVersion: 'DLOCK-2026.11',
    reportedStatus: 'verified',
    caveat:
      'Availability of issued birth/death certificates in DigiLocker depends on whether your State/ULB has integrated historical and current records.',
    fallbackChannel: 'Request a certified physical extract from the Registrar holding the register.',
  },
  {
    id: 'ecourts_portal',
    title: 'eCourts Services Portal (JMFC Status Awareness)',
    authority: 'eCommittee, Supreme Court of India / Dept. of Justice',
    tier: GOVERNANCE_TIERS.DISTRICT,
    sourceUrl: 'https://ecourts.gov.in/',
    lastVerifiedDate: '2026-12-01',
    geography: 'All India (District & Taluka Courts)',
    ruleVersion: 'ECOURTS-2026.12',
    reportedStatus: 'verified',
    caveat:
      'Useful for checking court complex details and case status if a >2-year delayed entry requires a Judicial Magistrate of the First Class (JMFC) order under s.13(3A).',
    fallbackChannel: 'Check with the District Court Filing Counter or District Legal Services Authority (DLSA).',
  },
  {
    id: 'cpgrams_portal',
    title: 'CPGRAMS Public Grievance Redressal',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-11-30',
    geography: 'All India',
    ruleVersion: 'CPGRAMS-2026.11',
    reportedStatus: 'verified',
    caveat:
      'For administrative delays or portal failures only. Cannot replace a statutory Magistrate/JMFC order or decide disputed facts.',
    fallbackChannel: 'Submit a written complaint to the Chief Registrar of Births & Deaths (State) with acknowledgement.',
  },
  {
    id: 'rti_online_portal',
    title: 'RTI Online Portal (Central Ministries)',
    authority: 'Department of Personnel & Training (DoPT)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedDate: '2026-11-22',
    geography: 'Central Public Authorities (check state RTI portal for ULB/District)',
    ruleVersion: 'RTI-2026.11',
    reportedStatus: 'verified',
    caveat:
      'State/local Registrar offices are governed by your State RTI portal or physical postal RTI application to the PIO.',
    fallbackChannel: 'Send a physical RTI request to the concerned Municipal/District Public Information Officer (PIO).',
  },
  {
    id: 'nalsa_portal',
    title: 'NALSA Free Legal Aid & DLSA Directory',
    authority: 'National Legal Services Authority (NALSA)',
    tier: GOVERNANCE_TIERS.CENTRAL,
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-05',
    geography: 'All India (State/District Legal Services Authorities)',
    ruleVersion: 'NALSA-2026.12',
    reportedStatus: 'verified',
    caveat:
      'Eligible citizens may receive free legal assistance for JMFC petitions (>2-year delayed entry), affidavits, or disputed correction matters. Helpline: 15100.',
    fallbackChannel: 'Visit the District Legal Services Authority (DLSA) Front Office at the District Court complex.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    code: 'DL',
    name: 'NCT of Delhi',
    portalName: 'Delhi e-District / Municipal Sub-Registrar (MCD, NDMC, DCB)',
    districtAuthority: 'Concerned SDM / Executive Magistrate (1–2y) · JMFC (>2y) · District Registrar',
    stateNote:
      'Urban area falls under MCD, NDMC, or Delhi Cantonment Board based on place of occurrence. Watch for outdated SDM-only instructions on older FAQ pages.',
    sourceIds: ['state_delhi_edistrict', 'crs_orgi_portal'],
    coverageStatus: 'conflicting',
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    portalName: 'Aaple Sarkar / Municipal Portals (e.g., BMC) / CRS-ORGI',
    districtAuthority: 'District Registrar / SDM / Tahsildar (1–2y) · JMFC (>2y)',
    stateNote:
      'Major corporations (Mumbai, Pune, etc.) operate dedicated ward health offices; rural events are handled by Gram Panchayat registrars.',
    sourceIds: ['state_maharashtra_aaplesarkar', 'local_bmc_portal'],
    coverageStatus: 'verified',
  },
  {
    code: 'KA',
    name: 'Karnataka',
    portalName: 'eJanMa (ejanma.karnataka.gov.in)',
    districtAuthority: 'Tahsildar / Assistant Commissioner / District Registrar · JMFC (>2y)',
    stateNote:
      'eJanMa covers urban and rural registration units statewide; Nadakacheri/Grama One assist with filing and copies.',
    sourceIds: ['state_karnataka_ejanma'],
    coverageStatus: 'verified',
  },
  {
    code: 'KL',
    name: 'Kerala',
    portalName: 'K-SMART (ksmart.lsgkerala.gov.in)',
    districtAuthority: 'Chief/District Registrar (Local Self Govt.) · RDO/SDM (1–2y) · JMFC (>2y)',
    stateNote:
      'Integrated digital workflow for births, deaths, corrections, and name insertions across Panchayats, Municipalities, and Corporations.',
    sourceIds: ['state_kerala_ksmart'],
    coverageStatus: 'verified',
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    portalName: 'e-Olakh (eolakh.gujarat.gov.in)',
    districtAuthority: 'District Registrar / Mamlatdar / SDM (1–2y) · JMFC (>2y)',
    stateNote:
      'Statewide CRS system; verify whether a large Municipal Corporation operates its own Civic Centre intake counter.',
    sourceIds: ['state_gujarat_eolakh'],
    coverageStatus: 'verified',
  },
  {
    code: 'WB',
    name: 'West Bengal',
    portalName: 'Janma-Mrityu Tathya (janma-mrityutathya.wb.gov.in)',
    districtAuthority: 'BDO / SDO / Executive Magistrate (1–2y) · JMFC (>2y)',
    stateNote:
      'Health & Family Welfare portal supports fresh, delayed, and Section 15 correction requests across urban and rural blocks.',
    sourceIds: ['state_wb_janma'],
    coverageStatus: 'verified',
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    portalName: 'Pehchan (pehchan.rajasthan.gov.in)',
    districtAuthority: 'District Registrar / SDM (1–2y) · JMFC (>2y)',
    stateNote:
      'Statewide portal with e-Mitra assistance options; original register remains with the local urban/rural Registrar.',
    sourceIds: ['state_rajasthan_pehchan'],
    coverageStatus: 'verified',
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    portalName: 'e-NagarPalika (Urban) / CRS-ORGI',
    districtAuthority: 'District Registrar / SDM (1–2y) · JMFC (>2y)',
    stateNote:
      'State-specific fee and 2026 JMFC transition circular metadata is incomplete in this snapshot; confirm locally before filing.',
    sourceIds: ['state_mp_enagarpalika', 'crs_orgi_portal'],
    coverageStatus: 'incomplete',
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    portalName: 'CRS-ORGI (dc.crsorgi.gov.in) / District Revenue Offices',
    districtAuthority: 'District Registrar / SDM (1–2y) · JMFC (>2y)',
    stateNote:
      'Confirm whether your Municipality or Gram Panchayat uses CRS-ORGI directly or requires physical intake via Tehsil/SDM office.',
    sourceIds: ['state_up_portal', 'crs_dc_portal'],
    coverageStatus: 'aging',
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    portalName: 'Official TN State Portal (Online correction link marked unavailable)',
    districtAuthority: 'RDO / SDM / Executive Magistrate (1–2y) · JMFC (>2y)',
    stateNote:
      'Specific municipal/state civil registration URL is marked unavailable in this snapshot; use offline Corporation, Municipality, VAO, or e-Sevai fallback.',
    sourceIds: ['state_tn_portal', 'national_igod'],
    coverageStatus: 'unavailable',
  },
  {
    code: 'TS',
    name: 'Telangana',
    portalName: 'State Portal / GHMC / MeeSeva Assisted Filing',
    districtAuthority: 'MRO / Tahsildar / RDO (1–2y) · JMFC (>2y)',
    stateNote:
      'Route depends on whether the occurrence lies inside GHMC, another Municipality, or a Gram Panchayat.',
    sourceIds: ['state_ts_portal', 'crs_orgi_portal'],
    coverageStatus: 'aging',
  },
  {
    code: 'OTHER',
    name: 'Other State / Union Territory (General National Guidance)',
    portalName: 'CRS-ORGI / Check IGOD for Official State Portal',
    districtAuthority: 'District Registrar / DM / SDM (1–2y) · JMFC (>2y)',
    stateNote:
      'State-specific rules are not yet mapped for this selection. Verify official URLs on IGOD and confirm fees, forms, and Rule 11 practices directly with the local Registrar.',
    sourceIds: ['crs_orgi_portal', 'national_igod', 'national_services_portal'],
    coverageStatus: 'incomplete',
  },
]);

export const DOCUMENT_CHECKLIST = Object.freeze([
  {
    id: 'doc_nac',
    title: 'Non-Availability Certificate (NAC) from Local Registrar',
    appliesTo: ['delayed_entry'],
    minDelay: ['days_31_to_1_year', 'over_1_to_2_years', 'over_2_years', 'unsure_delay'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Confirms no entry exists for the event in the register at the place of occurrence.',
    requiredLevel: 'Usually required for delayed entry',
  },
  {
    id: 'doc_reporting_form',
    title: 'Prescribed Reporting Form (Form 1 Birth / Form 2 Death / Form 3 Stillbirth)',
    appliesTo: ['delayed_entry'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Submit to the Registrar covering the exact place of occurrence. Do not upload filled forms here.',
    requiredLevel: 'Core requirement',
  },
  {
    id: 'doc_hospital_discharge_or_mccd',
    title: 'Institutional Proof: Hospital Discharge / Birth Slip or MCCD (Form 4 / 4A)',
    appliesTo: ['delayed_entry', 'certificate_correction', 'duplicate_or_nac'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'For deaths, Form 4 (hospital) or Form 4A (non-institutional attending doctor) is the medical cause record.',
    requiredLevel: 'Primary proof (if institutional)',
  },
  {
    id: 'doc_domiciliary_witness',
    title: 'Home-Event Supporting Proof (Immunisation/ASHA/ANM record or Cremation/Burial slip)',
    appliesTo: ['delayed_entry'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'For home births or deaths, keep community health worker notes, ANM/ASHA records, or cremation/burial receipts.',
    requiredLevel: 'Primary proof (if home event)',
  },
  {
    id: 'doc_self_declaration_affidavit',
    title: 'Self-Attested Declaration / Sworn Affidavit Explaining Delay or Error',
    appliesTo: ['delayed_entry', 'certificate_correction', 'name_insertion'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Format varies by state: self-attested declaration for 31d–1y; sworn affidavit before Magistrate/Notary often requested for 1–2y or >2y.',
    requiredLevel: 'Usually required',
  },
  {
    id: 'doc_existing_certificate',
    title: 'Existing Birth/Death Certificate Extract (with erroneous or blank fields)',
    appliesTo: ['certificate_correction', 'name_insertion', 'duplicate_or_nac'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Used to locate the exact register volume, entry number, and registration date for marginal note updates.',
    requiredLevel: 'Core requirement',
  },
  {
    id: 'doc_corroborating_records',
    title: 'Two Independent Corroborating Records (School/Board, Service Record, Passport, Old Municipal Slip)',
    appliesTo: ['certificate_correction', 'delayed_entry'],
    events: ['birth', 'death'],
    note: 'Especially critical for substantive corrections under Section 15 (not just spelling typos).',
    requiredLevel: 'Strongly recommended',
  },
  {
    id: 'doc_parent_identity_notice',
    title: 'Parents / Informant / Legal Heir Identity & Address Proof (carry originals to office)',
    appliesTo: ['delayed_entry', 'certificate_correction', 'name_insertion', 'duplicate_or_nac'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Never enter Aadhaar/PAN/passport numbers into this website — carry official copies only to the government desk.',
    requiredLevel: 'Core requirement',
  },
  {
    id: 'doc_magistrate_order',
    title: 'DM / SDM / Executive Magistrate Order (1–2 Years Delay — BNSS s.14(1))',
    appliesTo: ['delayed_entry'],
    minDelay: ['over_1_to_2_years'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Required under amended Section 13(3) of the RBD Act before the Registrar can record the delayed entry.',
    requiredLevel: 'Statutory prerequisite (1–2y)',
  },
  {
    id: 'doc_jmfc_order',
    title: 'Certified JMFC Court Order (>2 Years Delay — RBD Amendment Act 2026 s.13(3A))',
    appliesTo: ['delayed_entry'],
    minDelay: ['over_2_years'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Effective 1 October 2026, delays beyond 2 years require an order from a Judicial Magistrate of the First Class having local jurisdiction.',
    requiredLevel: 'Statutory prerequisite (>2y)',
  },
  {
    id: 'doc_name_insertion_consent',
    title: 'Joint Declaration by Parents (Child Name Insertion — Rule 10)',
    appliesTo: ['name_insertion'],
    events: ['birth'],
    note: 'Check your State Rules for free vs late-fee windows (commonly within 12 months free; up to 15 years with prescribed fee under state circulars).',
    requiredLevel: 'Core requirement',
  },
  {
    id: 'doc_fee_receipt',
    title: 'Official Prescribed Fee / Challan Receipt (Keep Stamped Acknowledgement)',
    appliesTo: ['delayed_entry', 'certificate_correction', 'name_insertion', 'duplicate_or_nac'],
    events: ['birth', 'death', 'stillbirth'],
    note: 'Late fees and copy fees are set by State Rules — always insist on a printed or stamped government receipt.',
    requiredLevel: 'Record keeping',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage_1',
    step: 1,
    title: 'Confirm Place of Occurrence & Register Status',
    summary:
      'Identify the exact Municipal Corporation, Municipality, Gram Panchayat, or Cantonment Registrar covering where the event occurred. Check whether an entry already exists before applying for delayed entry.',
  },
  {
    id: 'stage_2',
    step: 2,
    title: 'Route by Delay Window or Error Category',
    summary:
      'For delayed entry: ≤21d (normal), 22–30d (late fee), 31d–1y (District Registrar), 1–2y (DM/SDM/Executive Magistrate), >2y (JMFC order under 2026 Act). For corrections: Rule 11 (clerical) vs Section 15 (substantive / cancellation).',
  },
  {
    id: 'stage_3',
    step: 3,
    title: 'Assemble Primary & Corroborating Records',
    summary:
      'Collect NAC (if delayed), hospital/MCCD/cremation/home-birth proof, self-declaration or affidavit, and existing certificate extract (if correcting). Keep copies and a checklist.',
  },
  {
    id: 'stage_4',
    step: 4,
    title: 'Submit via Official Portal or Registrar Counter',
    summary:
      'Use only verified official portals (or visit the Registrar counter / assisted kiosk). Obtain a diary number or stamped acknowledgement slip with filing date.',
  },
  {
    id: 'stage_5',
    step: 5,
    title: 'Verification, Inquiry & Order (If Applicable)',
    summary:
      'The Registrar or Magistrate may verify hospital, school, police, or cremation records and inspect witness affidavits before issuing a written order or satisfaction note.',
  },
  {
    id: 'stage_6',
    step: 6,
    title: 'Marginal Note Update & Certified Copy Collection',
    summary:
      'For corrections, ensure the change is entered as a signed, dated marginal note (original entry is never erased). Collect the certified copy and verify DigiLocker sync if supported.',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    status: 'Register Search / NAC Pending',
    meaning: 'The Registrar is checking physical or digital registers to verify whether an earlier entry already exists.',
    nextStep: 'Keep your search receipt; if no record is found, obtain the signed Non-Availability Certificate (NAC).',
  },
  {
    status: 'Returned for Deficiency / Query Raised',
    meaning: 'A supporting proof, affidavit, translation, or fee challan is missing or illegible.',
    nextStep: 'Ask for the deficiency list in writing so you can supply exact records in one visit.',
  },
  {
    status: 'Forwarded to District Registrar / SDM / JMFC',
    meaning: 'Because the delay exceeds 30 days (or 1 year / 2 years), the local Registrar cannot register the event without higher written permission or a Magistrate/JMFC order.',
    nextStep: 'Track the file number at the District Registrar / SDM office or via eCourts for JMFC matters.',
  },
  {
    status: 'Under Inquiry (Section 15 Substantive Correction)',
    meaning: 'The Registrar is verifying corroborating records to ensure the requested change is genuine and not fraudulent or duplicate.',
    nextStep: 'Produce original matching records (school, medical, or municipal) and keep acknowledgement dates.',
  },
  {
    status: 'Approved — Marginal Entry / Entry Recorded',
    meaning: 'The entry or correction has been formally recorded in the civil register.',
    nextStep: 'Download or collect a certified copy and verify every field (name, date, place, parent names, registration number).',
  },
  {
    status: 'Refused / No Action Beyond Expected Timeline',
    meaning: 'An oral refusal is not a final order. Written reasons are needed to challenge or escalate.',
    nextStep: 'Request a written speaking order, then review the State Chief Registrar, Service Guarantee/RTS, RTI, or NALSA/DLSA legal-aid routes.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    level: 'Level 1 — Local Registrar / Sub-Registrar',
    action: 'Request a written deficiency memo or written refusal order citing the exact rule applied.',
    note: 'Keep a photocopy of your stamped application receipt and date of submission.',
  },
  {
    level: 'Level 2 — District Registrar / Additional District Registrar',
    action: 'Escalate unresolved delays, oral refusals, or conflicting local instructions to the District Registrar of Births & Deaths (often District Statistical Officer / CMO / Municipal Commissioner).',
    note: 'Attach copies of your NAC, filing receipt, and written query memo.',
  },
  {
    level: 'Level 3 — State Chief Registrar of Births & Deaths / CPGRAMS',
    action: 'File a formal representation with the State Chief Registrar or through CPGRAMS (for administrative delays only).',
    note: 'Do not use CPGRAMS as a substitute for a required Magistrate/JMFC order under Section 13.',
  },
  {
    level: 'Level 4 — Right to Information (RTI) & Service Guarantee Appeal',
    action: 'If your application is stalled with no written update, file an RTI to the concerned PIO asking for file status and daily progress, or check your State Right to Public Services deadline.',
    note: 'Keep queries factual and concise; avoid unnecessary sensitive attachments.',
  },
  {
    level: 'Level 5 — Free Legal Aid (NALSA / SLSA / DLSA — Helpline 15100)',
    action: 'For JMFC delayed-entry petitions (>2 years), disputed parentage/correction refusals, or High Court writ guidance, eligible citizens can seek free legal assistance from the District Legal Services Authority.',
    note: 'Civic Help Setu cannot file petitions or provide legal representation.',
  },
]);

export const SAFETY_AND_SUPPORT_RESOURCES = Object.freeze([
  {
    name: 'NALSA / DLSA Free Legal Aid Helpline',
    number: '15100',
    description: 'Free legal advice and representation for eligible citizens, including JMFC delayed-entry petitions and disputed correction matters.',
  },
  {
    name: 'Emergency Response Support System (India)',
    number: '112',
    description: 'Use only for immediate physical safety emergencies. Civic Help Setu is NOT an emergency dispatch system.',
  },
]);

export const RELATED_INTERNAL_GUIDES = Object.freeze([
  {
    to: '/learn/municipal-birth-registration-delayed-entry',
    title: 'Delayed Birth Registration Enquiry Checklist',
    description: 'Compact checklist companion for preparing a municipal birth delay enquiry.',
  },
  {
    to: '/learn/death-certificate-delayed-registration-guide',
    title: 'Delayed Death Certificate Registration Guide',
    description: 'Source-first registrar preparation guide focused on delayed death entries.',
  },
  {
    to: '/learn/death-certificate-registration-delay-record-reconciliation',
    title: 'Death Record Delay & Reconciliation Guide',
    description: 'Reconciling mismatches across hospital, cremation, and municipal death records.',
  },
  {
    to: '/learn/municipal-birth-certificate-name-correction-checklist',
    title: 'Birth Certificate Name Correction Checklist',
    description: 'Focused preparation checklist for spelling and name update inquiries.',
  },
  {
    to: '/learn/birth-certificate-digital-copy-access',
    title: 'Birth Certificate Digital Copy Access',
    description: 'Finding and verifying issued digital copies safely.',
  },
  {
    to: '/learn/public-legal-aid-eligibility-lawyer-assignment-tracker',
    title: 'Public Legal Aid Eligibility & Tracker',
    description: 'Check free legal aid routes (NALSA/SLSA/DLSA) for JMFC or refusal cases.',
  },
  {
    to: '/learn/rti-application-transfer-first-appeal-checklist',
    title: 'RTI Application & First Appeal Checklist',
    description: 'Follow up on stalled file status with factual RTI requests.',
  },
  {
    to: '/learn/government-service-delivery-guarantee-deadline-compensation-guide',
    title: 'Service Delivery Guarantee & Deadlines Guide',
    description: 'Understand state Right-to-Services timelines and administrative remedies.',
  },
]);

export const ILLUSTRATIVE_SAMPLE_ENTRIES = Object.freeze([
  {
    id: 'sample_birth_delay',
    label: 'Sample: Birth delayed entry (>2y) — Municipal Ward',
    stateCode: 'DL',
    statusId: 'pending_jmfc_order',
    maskedRef: '****4812',
    milestoneDate: '2026-12-10',
    note: 'Illustrative note only: NAC obtained, checking JMFC filing checklist with DLSA.',
    updatedAt: '2026-12-18',
  },
  {
    id: 'sample_death_corr',
    label: 'Sample: Death certificate spelling correction (Rule 11)',
    stateCode: 'KA',
    statusId: 'filed_local_registrar',
    maskedRef: '****9037',
    milestoneDate: '2026-12-20',
    note: 'Illustrative note only: Hospital Form 4 copy matched against register extract.',
    updatedAt: '2026-12-22',
  },
]);
