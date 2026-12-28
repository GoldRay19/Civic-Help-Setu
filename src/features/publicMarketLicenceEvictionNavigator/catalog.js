/**
 * @file catalog.js
 * @description Official-source-linked reference catalog for the Public Market
 * Licence Renewal and Eviction Grievance Navigator (#7333).
 *
 * Safeguards:
 * - Every rule, fee note, deadline note, and authority detail links to an
 *   entry in OFFICIAL_SOURCES with an HTTPS .gov.in / .nic.in URL, jurisdiction,
 *   and lastVerifiedAt ISO date.
 * - No municipal stall fee amounts, penalty percentages, or unverified ward
 *   deadlines are invented. Missing, outdated, conflicting, incomplete, and
 *   unavailable details are surfaced explicitly.
 * - Civic Help Setu is an independent informational platform and does not imply
 *   government affiliation, guarantee outcomes, or provide live status.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7333,
  slug: 'public-market-licence-renewal-eviction-grievance-navigator',
  title: 'Public Market Licence Renewal and Eviction Grievance Navigator',
  version: '1.0.0',
  catalogUpdatedAt: '2026-12-29',
  staleThresholdDays: 180,
  disclaimer:
    'Civic Help Setu is an independent information and navigation aid only. It is not affiliated with any municipal corporation, market committee, or government department, does not provide live licence or notice status, does not give legal advice, and cannot guarantee renewal, fee waiver, or eviction outcomes.',
  dataBoundaryNotice:
    'No live municipal API integration is connected. Fee amounts, ward deadlines, and notice validity must always be verified directly on the official authority portal or from the stamped physical notice/circular issued to the stall holder.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_indiacode_street_vendors_2014',
    title: 'Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014 (Act 7 of 2014)',
    authority: 'Legislative Department, Ministry of Law and Justice (India Code)',
    geography: 'All India (subject to state/UT rules and schemes)',
    tier: 'central',
    category: 'statute',
    ruleVersion: 'Central Act No. 7 of 2014',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-20',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Statutory baseline for vending certificates, Town Vending Committees (TVCs), relocation notice principles, and Grievance Redressal Committees (GRCs). State-specific rules and municipal schemes govern exact fees and notice periods.',
  },
  {
    id: 'src_indiacode_public_premises_1971',
    title: 'Public Premises (Eviction of Unauthorised Occupants) Act, 1971 (Act 40 of 1971)',
    authority: 'Legislative Department, Ministry of Law and Justice (India Code)',
    geography: 'All India (Central Government, railway, port, cantonment, and notified public premises)',
    tier: 'central',
    category: 'statute',
    ruleVersion: 'Central Act No. 40 of 1971',
    sourceUrl: 'https://www.indiacode.nic.in/handle/123456789/1609',
    lastVerifiedAt: '2026-12-20',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Governs show-cause notices, Estate Officer eviction proceedings, damages recovery, and District Judge appeals for central public premises. Exact timelines depend on the specific section invoked in the issued notice.',
  },
  {
    id: 'src_mohua_urban_policy',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) — Urban Livelihoods & Municipal Guidelines',
    authority: 'Ministry of Housing and Urban Affairs, Government of India',
    geography: 'All India',
    tier: 'central',
    category: 'policy',
    ruleVersion: 'MoHUA Portal Reference',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-18',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Central ministry publishing urban local body (ULB) advisories, model vending guidelines, and housing/market policy updates. Not a substitute for local municipal bylaws.',
  },
  {
    id: 'src_pmsvanidhi_portal',
    title: 'PM SVANidhi Official Portal — Street Vendor Identification Reference',
    authority: 'Ministry of Housing and Urban Affairs, Government of India',
    geography: 'All India',
    tier: 'central',
    category: 'portal',
    ruleVersion: 'PM SVANidhi Reference',
    sourceUrl: 'https://pmsvanidhi.mohua.gov.in/',
    lastVerifiedAt: '2026-12-15',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote:
      'Relevant to vendor identification records and Letter of Recommendation (LoR) workflows only. Does not renew municipal covered-market shop/stall licences or adjudicate eviction notices.',
  },
  {
    id: 'src_enam_apmc_portal',
    title: 'National Agriculture Market (eNAM) — APMC Mandi Network Portal',
    authority: 'Small Farmers Agribusiness Consortium (SFAC) / Ministry of Agriculture & Farmers Welfare',
    geography: 'Participating States & UTs (APMC Regulated Mandis)',
    tier: 'central',
    category: 'market_portal',
    ruleVersion: 'eNAM Reference Portal',
    sourceUrl: 'https://enam.gov.in/',
    lastVerifiedAt: '2026-12-12',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote:
      'Lists participating APMC mandis. Stall allotment, mandi licence renewal fees, and commission-agent dispute procedures are governed by each State Agricultural Produce Marketing Act and local Mandi Samiti bylaws, which are not centrally consolidated here.',
  },
  {
    id: 'src_mcd_online',
    title: 'Municipal Corporation of Delhi (MCD) — Online Civic & Trade Licence Portal',
    authority: 'Municipal Corporation of Delhi (MCD)',
    geography: 'NCT of Delhi (MCD Jurisdiction)',
    tier: 'municipal',
    category: 'portal',
    ruleVersion: 'MCD Online Services',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-10',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    coverageNote:
      'Official MCD portal for trade/health licence services and civic records. Municipal market circulars and trade-licence integration notices have changed periodically; verify the active circular for your specific zone before paying arrears or penalties.',
  },
  {
    id: 'src_ndmc_portal',
    title: 'New Delhi Municipal Council (NDMC) — Official Citizen Portal',
    authority: 'New Delhi Municipal Council (NDMC)',
    geography: 'NCT of Delhi (NDMC Area)',
    tier: 'municipal',
    category: 'portal',
    ruleVersion: 'NDMC Citizen Services',
    sourceUrl: 'https://www.ndmc.gov.in/',
    lastVerifiedAt: '2026-12-08',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote:
      'NDMC operates separate Estate & Municipal Market rules from MCD. Exact stall licence fee slabs, sub-letting rules, and transfer/mutation charges require checking the specific market allotment file and latest NDMC Estate Department circular.',
  },
  {
    id: 'src_mcgm_portal',
    title: 'Municipal Corporation of Greater Mumbai (MCGM / BMC) — Official Portal',
    authority: 'Brihanmumbai Municipal Corporation (MCGM)',
    geography: 'Maharashtra — Greater Mumbai Municipal Markets',
    tier: 'municipal',
    category: 'portal',
    ruleVersion: 'MCGM Civic Portal',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-04-12',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    coverageNote:
      'Official BMC portal for municipal markets and licence departments. Last verified over 180 days ago — re-verify current Market Department fee schedules, redevelopment policies, and ward office contact details before acting.',
  },
  {
    id: 'src_gcc_portal',
    title: 'Greater Chennai Corporation (GCC) — Official Civic Portal',
    authority: 'Greater Chennai Corporation (GCC)',
    geography: 'Tamil Nadu — Greater Chennai Municipal Markets',
    tier: 'municipal',
    category: 'portal',
    ruleVersion: 'GCC Civic Portal',
    sourceUrl: 'https://chennaicorporation.gov.in/',
    lastVerifiedAt: '2026-12-05',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    coverageNote:
      'Official portal for GCC Revenue & Market services. Exact stall rent revision orders, trade licence renewals, and temporary relocation notices vary by zone and market resolution; confirm directly with the Zonal Office.',
  },
  {
    id: 'src_cpgrams_portal',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    geography: 'All India (Central departments & participating state grievances)',
    tier: 'central',
    category: 'grievance',
    ruleVersion: 'CPGRAMS Official Portal',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-22',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Official portal for grievances against Central Ministries (including railway/port/central estate markets) and participating state bodies. Purely municipal matters should first be raised with the ULB grievance desk before escalating.',
  },
  {
    id: 'src_rti_online_central',
    title: 'RTI Online Portal (Central Public Authorities)',
    authority: 'Department of Personnel and Training (DoPT), Government of India',
    geography: 'All India (Central Public Authorities)',
    tier: 'central',
    category: 'records',
    ruleVersion: 'Right to Information Act, 2005',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-21',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Request certified copies of allotment orders, market fee revision circulars, inspection memos, or eviction file notings from central authorities. State/municipal authorities use state RTI portals or written applications to the local PIO.',
  },
  {
    id: 'src_rti_maharashtra',
    title: 'RTI Online Maharashtra',
    authority: 'Government of Maharashtra',
    geography: 'Maharashtra (State & participating local bodies)',
    tier: 'state',
    category: 'records',
    ruleVersion: 'Maharashtra RTI Portal',
    sourceUrl: 'https://rtionline.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-19',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'State portal for requesting allotment records, fee revision approvals, and market redevelopment notices where the target municipal body is onboarded.',
  },
  {
    id: 'src_nalsa_legal_aid',
    title: 'National Legal Services Authority (NALSA) — Free Legal Aid & Lok Adalat',
    authority: 'National Legal Services Authority (NALSA)',
    geography: 'All India (via SLSA / DLSA / TLSC network)',
    tier: 'central',
    category: 'legal_aid',
    ruleVersion: 'Legal Services Authorities Act, 1987',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-22',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Provides free legal services information for eligible vendors, small traders, women, SC/ST, and low-income citizens facing eviction, sealing, or disputed arrears recovery notices.',
  },
  {
    id: 'src_ecourts_portal',
    title: 'e-Courts Services Portal — Indian Judiciary',
    authority: 'eCommittee, Supreme Court of India',
    geography: 'All India (District & High Courts)',
    tier: 'central',
    category: 'appeal',
    ruleVersion: 'e-Courts Reference Portal',
    sourceUrl: 'https://ecourts.gov.in/',
    lastVerifiedAt: '2026-12-22',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Reference portal for checking published cause lists and orders if a statutory appeal or writ petition is already filed. This guide does not connect live to e-Courts.',
  },
  {
    id: 'src_unverified_local_ulb',
    title: 'Local Municipal / State Market Bylaw Repository (Not Centrally Indexed)',
    authority: 'Respective Urban Local Body (ULB) / Mandi Samiti / State Urban Development Dept.',
    geography: 'Other States, UTs, Towns & Gram Panchayats',
    tier: 'local',
    category: 'bylaw',
    ruleVersion: 'Unverified — Local Circular Required',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-01',
    freshnessState: 'unavailable',
    dataKind: 'official_reference',
    coverageNote:
      'Specific market stall fee schedules, renewal grace periods, transfer/succession fees, and eviction notice durations for non-indexed ULBs are NOT available in this guide. Obtain the latest gazetted market bylaws directly from your ULB notice board or via RTI.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_framework',
    label: 'All India — General Statutory Framework',
    shortLabel: 'National Baseline',
    tier: 'central',
    primarySourceIds: [
      'src_indiacode_street_vendors_2014',
      'src_indiacode_public_premises_1971',
      'src_mohua_urban_policy',
    ],
    recordsSourceId: 'src_rti_online_central',
    grievanceSourceId: 'src_cpgrams_portal',
    legalAidSourceId: 'src_nalsa_legal_aid',
    coverageStatus: 'verified',
    summary:
      'Applies central statutory baselines (Street Vendors Act 2014 for vending zones; Public Premises Act 1971 for central public premises). Exact stall licence fees and municipal renewal calendars are set locally.',
    jurisdictionNote:
      'Always overlay your specific State Municipal Act, APMC Act, or Estate Department circular before relying on a renewal deadline or eviction response window.',
  },
  {
    id: 'delhi_mcd_ndmc',
    label: 'NCT of Delhi (MCD / NDMC Market Area)',
    shortLabel: 'Delhi (MCD/NDMC)',
    tier: 'municipal',
    primarySourceIds: ['src_mcd_online', 'src_ndmc_portal', 'src_indiacode_street_vendors_2014'],
    recordsSourceId: 'src_rti_online_central',
    grievanceSourceId: 'src_cpgrams_portal',
    legalAidSourceId: 'src_nalsa_legal_aid',
    coverageStatus: 'conflicting',
    summary:
      'Delhi has distinct civic authorities (MCD and NDMC) with separate market/estate rules. Confirm which civic body issued your stall allotment or notice before filing any fee objection or renewal request.',
    jurisdictionNote:
      'Conflicting/changing circulars flag: MCD trade-licence integration and NDMC estate fee circulars are revised independently. Verify the active order carrying your market zone name and notification date.',
  },
  {
    id: 'maharashtra_mumbai',
    label: 'Maharashtra — Mumbai (MCGM / BMC Municipal Markets)',
    shortLabel: 'Mumbai (BMC)',
    tier: 'municipal',
    primarySourceIds: ['src_mcgm_portal', 'src_indiacode_street_vendors_2014'],
    recordsSourceId: 'src_rti_maharashtra',
    grievanceSourceId: 'src_cpgrams_portal',
    legalAidSourceId: 'src_nalsa_legal_aid',
    coverageStatus: 'outdated',
    summary:
      'Covers BMC Market Department stalls, licences, and redevelopment transitions. Record links for BMC are flagged as outdated (last verified >180 days ago) and require fresh portal verification.',
    jurisdictionNote:
      'Maharashtra state RTI Online can be used to seek certified allotment files and market redevelopment circulars where applicable.',
  },
  {
    id: 'tamil_nadu_chennai',
    label: 'Tamil Nadu — Chennai (Greater Chennai Corporation)',
    shortLabel: 'Chennai (GCC)',
    tier: 'municipal',
    primarySourceIds: ['src_gcc_portal', 'src_indiacode_street_vendors_2014'],
    recordsSourceId: 'src_rti_online_central',
    grievanceSourceId: 'src_cpgrams_portal',
    legalAidSourceId: 'src_nalsa_legal_aid',
    coverageStatus: 'incomplete',
    summary:
      'Covers GCC Revenue & Market Department stall licences, rent revisions, and vending zone grievances. Zone-specific fee revision orders are not fully indexed here.',
    jurisdictionNote:
      'Check the Zonal Office market resolution and latest demand notice to verify whether a trade licence and a stall occupancy rent are billed separately.',
  },
  {
    id: 'other_state_ulb',
    label: 'Other State / UT / Town Local Body (Unindexed Bylaws)',
    shortLabel: 'Other Local Body',
    tier: 'local',
    primarySourceIds: ['src_unverified_local_ulb', 'src_indiacode_street_vendors_2014'],
    recordsSourceId: 'src_rti_online_central',
    grievanceSourceId: 'src_cpgrams_portal',
    legalAidSourceId: 'src_nalsa_legal_aid',
    coverageStatus: 'unavailable',
    summary:
      'No local stall fee schedule, renewal deadline, or eviction rule is indexed for this local body. Use this tool for evidence preparation, record requests, and statutory appeal checklists only.',
    jurisdictionNote:
      'Do not rely on rules from another city. Request a signed copy of the applicable market bylaw, current fee resolution, and your stall allotment ledger entry.',
  },
]);

export const MARKET_TYPES = Object.freeze([
  {
    id: 'municipal_retail',
    label: 'Municipal Retail / Covered Market Stall',
    authorityLabel: 'ULB Market / Estate / Revenue Department',
    sourceId: 'src_mohua_urban_policy',
    ruleNote:
      'Governed by the local State Municipal Act and market-specific licence/tenancy terms. Stall occupancy fee (tehbazari/rent/licence fee) may be separate from trade/health licence fees.',
    renewalWindowNote: 'Check the expiry date printed on your licence/allotment card and the current ULB circular.',
    evictionProtectionNote:
      'Before cancellation or eviction, obtain written grounds (alleged arrears, sub-letting, violation, or public purpose) and verify the show-cause opportunity under local bylaws.',
  },
  {
    id: 'wholesale_mandi',
    label: 'Wholesale / APMC Regulated Market Yard',
    authorityLabel: 'State Agricultural Marketing Board / Mandi Samiti (APMC)',
    sourceId: 'src_enam_apmc_portal',
    ruleNote:
      'Regulated under the State APMC Act and Mandi Samiti bylaws. Covers shop/godown/platform licences, arhatiya/commission agent registrations, and market fee disputes.',
    renewalWindowNote: 'Incomplete centrally — confirm financial-year or block-year renewal dates with the Mandi Secretary.',
    evictionProtectionNote:
      'Appeal channels usually run from Mandi Secretary/Committee to the Director of Agricultural Marketing or State Marketing Board under the state APMC Act.',
  },
  {
    id: 'street_vending_zone',
    label: 'Designated Street Vending / Hawking Zone',
    authorityLabel: 'Town Vending Committee (TVC) & ULB Vending Cell',
    sourceId: 'src_indiacode_street_vendors_2014',
    ruleNote:
      'Protected under the Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014, subject to state rules and local vending schemes.',
    renewalWindowNote: 'Certificate of Vending (CoV) validity and renewal fee are fixed by the state scheme and TVC.',
    evictionProtectionNote:
      'Verify whether written notice and relocation process under the Act/state scheme were followed before removal or confiscation of goods; prepare inventory records if goods were seized.',
  },
  {
    id: 'public_premises_special',
    label: 'Central Public Premises (Railway / Port / Cantonment / Estate)',
    authorityLabel: 'Notified Estate Officer / Controlling Central Department',
    sourceId: 'src_indiacode_public_premises_1971',
    ruleNote:
      'Eviction and damages recovery may proceed under the Public Premises (Eviction of Unauthorised Occupants) Act, 1971 rather than municipal market bylaws.',
    renewalWindowNote: 'Follow the renewal clause and tender/licence term stated in the executed licence deed.',
    evictionProtectionNote:
      'Check the exact statutory section cited in the Estate Officer show-cause notice and preserve every written reply and acknowledgement receipt for appeal before the District Judge.',
  },
  {
    id: 'redevelopment_heritage',
    label: 'Market Under Redevelopment / Relocation / Heritage Work',
    authorityLabel: 'ULB Market Redevelopment Cell / Project Authority',
    sourceId: 'src_mcgm_portal',
    ruleNote:
      'Involves temporary shifting, eligibility survey lists, transit accommodation, area entitlement disputes, and post-redevelopment re-allotment records.',
    renewalWindowNote: 'Verify whether existing licence renewals are frozen, continued on provisional receipts, or adjusted against transit stalls.',
    evictionProtectionNote:
      'Never surrender original allotment documents without an official receipt and signed transit-eligibility acknowledgement showing stall number, area/dimensions, and relocation terms.',
  },
]);

export const ISSUE_TYPES = Object.freeze([
  {
    id: 'licence_renewal',
    label: 'Stall Licence Renewal & Missing Renewal Option',
    summary: 'Prepare renewal records, handle lapsed portals, missing ledger updates, or late-fee questions.',
    sourceId: 'src_mohua_urban_policy',
  },
  {
    id: 'fee_dispute',
    label: 'Fee Revision, Penalty, or Arrears Dispute',
    summary: 'Check official circular backing, compare demand notice heads, and prepare a written objection.',
    sourceId: 'src_mohua_urban_policy',
  },
  {
    id: 'eviction_notice',
    label: 'Eviction, Sealing, Cancellation, or Show-Cause Notice',
    summary: 'Organize notice timelines, procedural checks, written reply evidence, and urgent appeal steps.',
    sourceId: 'src_indiacode_public_premises_1971',
  },
  {
    id: 'allotment_record',
    label: 'Allotment Record Lookup, Duplicate Copy, or Succession/Transfer',
    summary: 'Verify ledger status, request certified copies via RTI/records desk, or prepare mutation checklists.',
    sourceId: 'src_rti_online_central',
  },
  {
    id: 'appeal_grievance',
    label: 'Appeal, TVC/GRC Hearing, or Administrative Grievance',
    summary: 'Map escalation levels from local Market Officer to Commissioner, GRC/TVC, Legal Aid, or Court.',
    sourceId: 'src_cpgrams_portal',
  },
]);

export const NOTICE_TYPES = Object.freeze([
  {
    id: 'none',
    label: 'No formal notice received yet (proactive check)',
    severity: 'routine',
    sourceId: 'src_mohua_urban_policy',
    guidance: 'Use this time to verify your allotment ledger, past receipts, and current fee circular before renewal closes.',
  },
  {
    id: 'fee_demand',
    label: 'Fee / Arrears Demand Notice',
    severity: 'moderate',
    sourceId: 'src_mohua_urban_policy',
    guidance: 'Compare each line item (licence fee, rent, penalty, interest, arrears period) against the cited circular and your past receipts. Do not pay unverified heads silently if disputing — request a written breakup.',
  },
  {
    id: 'show_cause',
    label: 'Show-Cause Notice (Alleged Violation / Sub-letting / Non-renewal)',
    severity: 'high',
    sourceId: 'src_indiacode_public_premises_1971',
    guidance: 'Read the exact date of issue, alleged ground, authority signature, and response deadline printed on the notice. Submit a point-by-point written reply with stamped acknowledgement inside the notice window.',
  },
  {
    id: 'eviction_sealing',
    label: 'Eviction, Sealing, Demolition, or Cancellation Order',
    severity: 'urgent',
    sourceId: 'src_indiacode_public_premises_1971',
    guidance: 'Check immediately whether this is a final order after hearing or an initial notice. Preserve photographs, prior replies, and allotment records. Consult NALSA/DLSA legal aid or a qualified lawyer urgently regarding statutory appeal/stay options.',
  },
  {
    id: 'relocation_survey',
    label: 'Relocation / Redevelopment / Vending Survey Notice',
    severity: 'moderate',
    sourceId: 'src_indiacode_street_vendors_2014',
    guidance: 'Verify survey list entry, proposed transit stall terms, measurements, and objection filing window. Retain certified copies of every submission.',
  },
  {
    id: 'verbal_or_undated',
    label: 'Verbal Warning or Undated / Unsigned Paper',
    severity: 'high',
    sourceId: 'src_cpgrams_portal',
    guidance: 'An undated or unsigned sheet lacks key procedural metadata. Log the date, time, issuing desk claimed, and request a signed, numbered written order on official letterhead before complying with irreversible demands.',
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  // Core records (all workflows)
  {
    id: 'doc_allotment_order',
    label: 'Copy of original stall allotment letter, licence deed, or Certificate of Vending (CoV)',
    requiredForIssues: ['licence_renewal', 'fee_dispute', 'eviction_notice', 'allotment_record', 'appeal_grievance'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'Keep the original safe; submit self-attested photocopies and obtain a stamped receipt.',
    sourceId: 'src_mohua_urban_policy',
    mandatory: true,
  },
  {
    id: 'doc_payment_receipts',
    label: 'Last 3–5 years of fee, rent, tehbazari, or penalty payment receipts (and bank/challan proofs)',
    requiredForIssues: ['licence_renewal', 'fee_dispute', 'eviction_notice', 'allotment_record', 'appeal_grievance'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'Sort chronologically and note any missing ledger postings or partial payments separately.',
    sourceId: 'src_mohua_urban_policy',
    mandatory: true,
  },
  {
    id: 'doc_photo_id',
    label: 'Permitted identity/address proof of recorded allottee (do not enter ID numbers into this tool)',
    requiredForIssues: ['licence_renewal', 'allotment_record', 'appeal_grievance'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'Carry originals for physical inspection only if explicitly required by the official checklist.',
    sourceId: 'src_mohua_urban_policy',
    mandatory: true,
  },
  {
    id: 'doc_notice_copy',
    label: 'Complete copy of the notice/order (all pages, envelope/delivery proof, dispatch number, and date)',
    requiredForIssues: ['fee_dispute', 'eviction_notice', 'appeal_grievance'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'Photograph posted notices clearly with the date visible; missing dispatch numbers should be flagged.',
    sourceId: 'src_indiacode_public_premises_1971',
    mandatory: true,
  },
  {
    id: 'doc_fee_circular',
    label: 'Copy of the fee revision circular, gazette order, or market committee resolution cited in the demand',
    requiredForIssues: ['fee_dispute', 'licence_renewal', 'appeal_grievance'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'If the circular is not attached or unavailable online, file a written request / RTI for its certified copy.',
    sourceId: 'src_rti_online_central',
    mandatory: true,
  },
  {
    id: 'doc_prior_replies',
    label: 'Copies of earlier written objections, renewal applications, and stamped acknowledgement slips',
    requiredForIssues: ['licence_renewal', 'fee_dispute', 'eviction_notice', 'appeal_grievance'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'Essential to show good-faith compliance, timely objections, or refusal of desk staff to accept fees.',
    sourceId: 'src_cpgrams_portal',
    mandatory: false,
  },
  // Market-specific items
  {
    id: 'doc_tvc_survey_proof',
    label: 'Town Vending Committee (TVC) survey slip, biometric/vendor ID, or vending-zone list extract',
    requiredForIssues: ['licence_renewal', 'eviction_notice', 'allotment_record', 'appeal_grievance'],
    requiredForMarkets: ['street_vending_zone'],
    evidenceTip: 'Helpful to establish prior vending status if a CoV is delayed or disputed.',
    sourceId: 'src_indiacode_street_vendors_2014',
    mandatory: true,
  },
  {
    id: 'doc_seizure_inventory',
    label: 'Signed seizure list / panchnama (if goods, cart, or stall fixtures were removed)',
    requiredForIssues: ['eviction_notice', 'appeal_grievance'],
    requiredForMarkets: ['street_vending_zone', 'municipal_retail'],
    evidenceTip: 'Note item count, condition, time, and officer designation immediately if no list was issued.',
    sourceId: 'src_indiacode_street_vendors_2014',
    mandatory: false,
  },
  {
    id: 'doc_mandi_ledger',
    label: 'APMC Mandi Samiti licence book, market-fee returns, and auction/trade ledger summary',
    requiredForIssues: ['licence_renewal', 'fee_dispute', 'allotment_record'],
    requiredForMarkets: ['wholesale_mandi'],
    evidenceTip: 'Keep separate proof for platform/godown rent versus commodity market-fee cess.',
    sourceId: 'src_enam_apmc_portal',
    mandatory: true,
  },
  {
    id: 'doc_licence_deed_clause',
    label: 'Executed licence/lease agreement clauses covering term, renewal, termination, and damages',
    requiredForIssues: ['licence_renewal', 'fee_dispute', 'eviction_notice', 'appeal_grievance'],
    requiredForMarkets: ['public_premises_special'],
    evidenceTip: 'Check arbitration, Estate Officer notice period, and appeal forum clauses.',
    sourceId: 'src_indiacode_public_premises_1971',
    mandatory: true,
  },
  {
    id: 'doc_redev_eligibility',
    label: 'Redevelopment survey record, stall dimension memo, and transit-stall allotment undertaking',
    requiredForIssues: ['eviction_notice', 'allotment_record', 'appeal_grievance'],
    requiredForMarkets: ['redevelopment_heritage'],
    evidenceTip: 'Record exact carpet/frontage area before vacating any structure.',
    sourceId: 'src_mcgm_portal',
    mandatory: true,
  },
  {
    id: 'doc_succession_records',
    label: 'Succession/legal-heir proof, death certificate, and family NOC (only for inheritance/transfer cases)',
    requiredForIssues: ['allotment_record'],
    requiredForMarkets: ['municipal_retail', 'wholesale_mandi', 'public_premises_special', 'redevelopment_heritage'],
    evidenceTip: 'Mutation/transfer fees and eligibility differ sharply between local bodies; verify before submitting originals.',
    sourceId: 'src_rti_online_central',
    mandatory: false,
  },
]);

export const ESCALATION_STEPS = Object.freeze([
  {
    level: 1,
    id: 'esc_local_desk',
    role: 'Market Superintendent / Zone Revenue Desk / Mandi Secretary',
    action: 'Submit renewal file, written fee breakup request, or factual reply to show-cause notice with stamped inward receipt.',
    applicableMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    timelineNote: 'Deadline depends on the specific notice/circular; preserve stamped proof of submission date.',
    sourceId: 'src_mohua_urban_policy',
  },
  {
    level: 2,
    id: 'esc_records_rti',
    role: 'Public Information Officer (RTI) / Certified Records Branch',
    action: 'Request certified copies of your allotment ledger, inspection memo, fee revision approval resolution, and file notings if missing or withheld.',
    applicableMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    timelineNote: 'Statutory RTI timelines are governed by the RTI Act, 2005; verify your state portal fees separately.',
    sourceId: 'src_rti_online_central',
  },
  {
    level: 3,
    id: 'esc_committee_appellate',
    role: 'Town Vending Committee (TVC) / Grievance Redressal Committee (GRC) / Deputy Commissioner / Marketing Director',
    action: 'File structured written appeal enclosing notice copy, receipts, fee circular gaps, and prior inward acknowledgements.',
    applicableMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'redevelopment_heritage'],
    timelineNote: 'Street vending disputes route via GRC/TVC under the 2014 Act; APMC & municipal appeals follow respective state acts.',
    sourceId: 'src_indiacode_street_vendors_2014',
  },
  {
    level: 3,
    id: 'esc_estate_officer_district_judge',
    role: 'Estate Officer Hearing / Statutory Appeal before District Judge (Public Premises)',
    action: 'Present written reply to show-cause notice; appeal final eviction/damages orders before the statutory appellate officer (District Judge) if applicable.',
    applicableMarkets: ['public_premises_special'],
    timelineNote: 'Appeal windows under the Public Premises Act, 1971 are strict — verify the exact order date and seek legal review promptly.',
    sourceId: 'src_indiacode_public_premises_1971',
  },
  {
    level: 4,
    id: 'esc_cpgrams_ombudsman',
    role: 'Municipal Commissioner Grievance Cell / State Grievance Portal / CPGRAMS',
    action: 'Escalate administrative delay, missing receipts, refusal to accept renewal application, or non-speaking orders with reference numbers only.',
    applicableMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    timelineNote: 'CPGRAMS handles central authorities and participating state channels; it does not stay an active eviction order.',
    sourceId: 'src_cpgrams_portal',
  },
  {
    level: 5,
    id: 'esc_legal_aid_court',
    role: 'DLSA / SLSA Legal Aid (NALSA) or High Court / Civil Court Counsel',
    action: 'If eviction, sealing, or coercive recovery is imminent, consult free legal aid (if eligible) or independent counsel to evaluate stay/writ remedies.',
    applicableMarkets: ['municipal_retail', 'wholesale_mandi', 'street_vending_zone', 'public_premises_special', 'redevelopment_heritage'],
    timelineNote: 'Verify published case status only on official e-Courts portals after filing.',
    sourceId: 'src_nalsa_legal_aid',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_circular', label: 'Outdated fee circular or renewal deadline' },
  { id: 'conflicting_rule', label: 'Conflicting municipal / zone notices' },
  { id: 'broken_official_link', label: 'Broken or changed official portal link' },
  { id: 'missing_local_body', label: 'Missing local body / APMC mandi bylaw' },
  { id: 'wrong_authority_channel', label: 'Incorrect appeal or grievance authority' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Licence vs. Lease',
    definition:
      'A licence typically grants conditional permission to occupy a stall for a fixed period without transferring ownership rights; a lease creates a defined tenancy interest under specific terms. Remedies and transfer rules differ.',
    sourceId: 'src_mohua_urban_policy',
  },
  {
    term: 'Tehbazari / Ground Rent',
    definition:
      'Periodic occupancy charge collected by a municipal body for using a designated market platform, kiosk, or stall space — often billed separately from a trade or health licence.',
    sourceId: 'src_mohua_urban_policy',
  },
  {
    term: 'Show-Cause Notice',
    definition:
      'A formal written notice asking why action (cancellation, penalty, sealing, or eviction) should not be taken, giving an opportunity to reply with evidence before a final order.',
    sourceId: 'src_indiacode_public_premises_1971',
  },
  {
    term: 'Town Vending Committee (TVC)',
    definition:
      'Statutory local committee constituted under the Street Vendors Act, 2014 that oversees surveys, Certificates of Vending (CoV), vending plans, and relocation matters.',
    sourceId: 'src_indiacode_street_vendors_2014',
  },
  {
    term: 'Grievance Redressal Committee (GRC)',
    definition:
      'Dispute-resolution committee under the Street Vendors Act, 2014 where vendors can raise grievances about certificates, evictions, harassment, or vending-zone exclusions.',
    sourceId: 'src_indiacode_street_vendors_2014',
  },
  {
    term: 'Estate Officer',
    definition:
      'Designated officer authorized under the Public Premises (Eviction of Unauthorised Occupants) Act, 1971 to conduct summary eviction and damages proceedings for notified public premises.',
    sourceId: 'src_indiacode_public_premises_1971',
  },
  {
    term: 'Non-Speaking Order',
    definition:
      'An order that cancels a licence or demands fees without stating specific reasons, circular references, or addressing the stall holder’s written objections — a common ground for appeal.',
    sourceId: 'src_ecourts_portal',
  },
  {
    term: 'Mutation / Succession Transfer',
    definition:
      'Updating an official allotment ledger to reflect a permitted transfer or legal-heir succession. Eligibility, fees, and restrictions vary strictly by local body.',
    sourceId: 'src_rti_online_central',
  },
]);
