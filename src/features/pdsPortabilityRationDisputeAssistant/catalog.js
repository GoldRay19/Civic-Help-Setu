/**
 * @file catalog.js
 * @description Grounded, multi-jurisdiction authority and official-source catalog
 * for Public Distribution System Portability and Ration Entitlement Dispute
 * Assistant (Issue #6874).
 *
 * Grounding rules:
 *  - Every URL is strictly HTTPS on an allowlisted official `.gov.in`/`.nic.in` host.
 *  - `publicationDate` is `null` wherever the exact gazette notification date was
 *    not verified from an inspected primary PDF (never fabricated).
 *  - Official facts, state variations, and conflict/outdated/unavailable caveats
 *    are stored in separate explicit fields so uncertainty is always transparent.
 *  - Zero citizen PII, zero fabricated officer names, zero private phone numbers.
 */

export const SUPPORTED_STATES = Object.freeze([
  Object.freeze({ code: 'MH', name: 'Maharashtra' }),
  Object.freeze({ code: 'KA', name: 'Karnataka' }),
  Object.freeze({ code: 'TN', name: 'Tamil Nadu' }),
  Object.freeze({ code: 'UP', name: 'Uttar Pradesh' }),
  Object.freeze({ code: 'DL', name: 'NCT of Delhi' }),
  Object.freeze({ code: 'BR', name: 'Bihar' }),
  Object.freeze({ code: 'WB', name: 'West Bengal' }),
  Object.freeze({ code: 'RJ', name: 'Rajasthan' }),
  Object.freeze({ code: 'KL', name: 'Kerala' }),
  Object.freeze({ code: 'GJ', name: 'Gujarat' }),
  Object.freeze({ code: 'OTHER', name: 'Other / Unlisted State or UT' }),
]);

/**
 * Curated official sources spanning central, state, district, local-body,
 * FPS counter, and scope-boundary layers. Intentionally includes `partial`,
 * `conflicting`, `outdated`, `unavailable`, and `out_of_scope` examples to
 * surface real-world information gaps honestly.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  // ── Central / Statutory ──────────────────────────────────────────────────
  Object.freeze({
    id: 'SRC-IN-NFSA',
    title: 'National Food Security Portal (NFSA) — Central Hub',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    geography: 'All India (Central framework administered via States/UTs)',
    url: 'https://nfsa.gov.in/',
    ruleOrNoticeVersion: 'NFSA 2013 framework hub (live portal)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'statutory_framework',
    verificationStatus: 'verified',
    officialSummary:
      'Establishes the national statutory framework for Priority Households (PHH) and Antyodaya Anna Yojana (AAY) administered jointly with States/UTs, and indexes state food-department portals.',
    conflictOrGapNote: '',
    limitationNotice:
      'Does not approve individual ration cards or resolve shop-level complaints directly.',
  }),
  Object.freeze({
    id: 'SRC-IN-IMPDS',
    title: 'IM-PDS — One Nation One Ration Card (ONORC) Portal',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'DFPD / National Informatics Centre (NIC)',
    geography: 'All India (Inter-State & Intra-State ONORC)',
    url: 'https://impds.nic.in/',
    ruleOrNoticeVersion: 'ONORC / IM-PDS live platform (Mera Ration linked)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'portability_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Supports inter-state and intra-state portability validation, transaction lookup dashboards, and deduplication between home and destination State/UT PDS systems.',
    conflictOrGapNote: '',
    limitationNotice:
      'Civic Help Setu cannot query live IM-PDS transactions or override authentication failures.',
  }),
  Object.freeze({
    id: 'SRC-IN-DFPD-RULES',
    title: 'TPDS (Control) Order, 2015 & Food Security Allowance Rules, 2015',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'Department of Food and Public Distribution (DFPD), Government of India',
    geography: 'All India (baseline rules; State control orders add local procedures)',
    url: 'https://dfpd.gov.in/',
    ruleOrNoticeVersion: 'TPDS (Control) Order, 2015 & FSA Rules, 2015 (root archive)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'statutory_framework',
    verificationStatus: 'partial',
    officialSummary:
      'Statutory baseline covering Fair Price Shop (FPS) duties, weighment/display norms, and Section 8 Food Security Allowance claims when entitled foodgrains are not supplied. Central PMGKAY provides free NFSA foodgrains for five years w.e.f. 1 Jan 2024.',
    conflictOrGapNote:
      'Exact gazette PDF deep links rotate on dfpd.gov.in and state-notified MSP/allowance rates differ across States/UTs. Always inspect the latest PDF notice directly.',
    limitationNotice:
      'Root portal link only; exact clause PDF should be downloaded from DFPD before formal citation.',
  }),
  Object.freeze({
    id: 'SRC-IN-STATE-GRIEVANCE',
    title: 'NFSA Directory — Online Grievance Registration on State Portals',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'DFPD (linking decentralized State/UT portals)',
    geography: 'All India (per-State / UT redirect directory)',
    url: 'https://nfsa.gov.in/portal/online_grievance_portal.aspx',
    ruleOrNoticeVersion: 'Directory snapshot (verified Dec 2026)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Primary fallback directory for finding the official State/UT online grievance portal — especially important when a State/UT is not profiled separately here or a URL changes.',
    conflictOrGapNote: '',
    limitationNotice:
      'External State portals may require mobile OTP verification directly on the government site.',
  }),
  Object.freeze({
    id: 'SRC-IN-HELPLINES',
    title: 'NFSA Toll-Free Helpline Directory (14445 ONORC / 1967 / State 1800)',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'DFPD & State/UT Food Departments',
    geography: 'All India (telecom/State routing varies)',
    url: 'https://nfsa.gov.in/portal/toll_free_no.aspx',
    ruleOrNoticeVersion: 'Helpline directory (telecom routing varies)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'helpline_notice',
    verificationStatus: 'conflicting',
    officialSummary:
      'ONORC central helpline 14445 supports portability issues nationwide. Many States also publish 1967 alongside State-specific 1800 toll-free numbers.',
    conflictOrGapNote:
      'Conflicting reachability: 1967 routing varies by telecom operator and State circle, and several States list both 1967 and separate 1800 numbers. Always confirm the active number for your State/UT.',
    limitationNotice:
      'Civic Help Setu does not place calls or guarantee live call-centre wait times.',
  }),
  Object.freeze({
    id: 'SRC-IN-CPGRAMS',
    title: 'CPGRAMS — Central Public Grievance Portal (Escalation)',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'DARPG, Government of India',
    geography: 'All India (DFPD central matters & participating State referrals)',
    url: 'https://pgportal.gov.in/',
    ruleOrNoticeVersion: 'CPGRAMS live portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Accepts central-ministry grievances (e.g., DFPD/FCI policy or persistent cross-state ONORC escalations) and forwards state-subject FPS complaints to the State Government.',
    conflictOrGapNote: '',
    limitationNotice:
      'Does not replace DGRO (Sec 15) or State Food Commission (Sec 16) statutory appeals; forwarding state complaints adds processing time.',
  }),
  Object.freeze({
    id: 'SRC-IN-RTI',
    title: 'RTI Online — Central Public Authorities Only',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'DoPT, Government of India',
    geography: 'Central ministries & listed central authorities only',
    url: 'https://www.rtionline.gov.in/',
    ruleOrNoticeVersion: 'RTI Online (Central portal)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'statutory_framework',
    verificationStatus: 'partial',
    officialSummary:
      'For requesting central DFPD records only. Shop-level e-PoS logs, allocation orders, and stock registers usually lie with State/District Public Information Officers (PIOs).',
    conflictOrGapNote:
      'Common gap: citizens frequently submit state FPS requests to this central portal by mistake. Check your State RTI portal or send post to the District Supply Office PIO.',
    limitationNotice:
      'Not connected to most State/UT District Supply Offices.',
  }),
  Object.freeze({
    id: 'SRC-IN-LEGACY-ANN',
    title: 'Legacy DFPD Circular Snapshot — Earlier Biometric Advisory Record',
    authorityLevel: 'central',
    stateCode: 'ALL',
    issuingAuthority: 'DFPD (archived reference requiring re-verification)',
    geography: 'All India',
    url: 'https://dfpd.gov.in/',
    ruleOrNoticeVersion: 'Archived 2017–2023 circular family (re-verification overdue)',
    publicationDate: null,
    lastVerifiedDate: '2025-11-10',
    freshnessTier: 'statutory_framework',
    verificationStatus: 'outdated',
    officialSummary:
      'Earlier central advisories prohibiting denial solely for biometric authentication failure remain important context, but subsequent Smart PDS / e-KYC updates may amend operational steps.',
    conflictOrGapNote:
      'Outdated verification record: last checked more than 12 months ago. Do not rely solely on older printed circulars — check DFPD and your current State circular before quoting a notice number.',
    limitationNotice:
      'Displayed transparently so residents can spot stale guidance rather than treating old copies as current.',
  }),
  Object.freeze({
    id: 'SRC-IN-NCH-BOUNDARY',
    title: 'National Consumer Helpline (NCH) — Scope Boundary Notice',
    authorityLevel: 'boundary',
    stateCode: 'ALL',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    geography: 'All India (commercial consumer disputes only)',
    url: 'https://consumerhelpline.gov.in/',
    ruleOrNoticeVersion: 'Scope boundary reference',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'helpline_notice',
    verificationStatus: 'out_of_scope',
    officialSummary:
      'Handles commercial consumer disputes for paid goods/services. Statutory NFSA/PDS ration denials, ONORC portability failures, and card category disputes must go to State Food Departments, DGRO (Sec 15), and State Food Commissions (Sec 16).',
    conflictOrGapNote: '',
    limitationNotice:
      'Out of scope for statutory NFSA entitlement disputes — included to prevent misrouting.',
  }),

  // ── District & Local-Body Statutory Layers ───────────────────────────────
  Object.freeze({
    id: 'SRC-IN-DGRO',
    title: 'District Grievance Redressal Officer (DGRO — NFSA Section 15)',
    authorityLevel: 'district',
    stateCode: 'ALL',
    issuingAuthority: 'State/UT Government (designated per district under Section 15 NFSA 2013)',
    geography: 'District / Rationing Zone level across States/UTs',
    url: 'https://nfsa.gov.in/portal/online_grievance_portal.aspx',
    ruleOrNoticeVersion: 'NFSA 2013 Section 15 statutory tier',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'local_directory',
    verificationStatus: 'unavailable',
    officialSummary:
      'Statutory district-level officer mandated to receive and redress non-distribution, denial, and entitlement complaints within State-notified timelines.',
    conflictOrGapNote:
      'District-level roster unavailable here: individual DGRO office addresses, emails, and officer ranks change frequently and are not verified in this static catalog.',
    limitationNotice:
      'Always confirm the current DGRO contact and filing mode on your State Food Department portal.',
  }),
  Object.freeze({
    id: 'SRC-IN-SFC',
    title: 'State Food Commission (Appeal — NFSA Section 16)',
    authorityLevel: 'district',
    stateCode: 'ALL',
    issuingAuthority: 'State Food Commissions constituted under Section 16 NFSA 2013',
    geography: 'State / UT level appellate body',
    url: 'https://nfsa.gov.in/',
    ruleOrNoticeVersion: 'NFSA 2013 Sections 16–20 statutory tier',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'statutory_framework',
    verificationStatus: 'partial',
    officialSummary:
      'Monitors NFSA implementation and hears appeals against DGRO orders within State-specified appeal deadlines. Includes mandated representation (Chairperson, five members, Member-Secretary).',
    conflictOrGapNote:
      'Filing fees, postal addresses, online portals, and appeal deadlines differ by State/UT and are not individually pinned in this catalog.',
    limitationNotice:
      'Confirm whether State rules require a DGRO order (or elapsed response deadline) before appealing.',
  }),
  Object.freeze({
    id: 'SRC-IN-VIGILANCE',
    title: 'Vigilance Committees — State, District, Block & FPS Level (Section 29)',
    authorityLevel: 'local_body',
    stateCode: 'ALL',
    issuingAuthority: 'Local Authorities & State/UT Food Departments (NFSA Section 29)',
    geography: 'Ward / Gram Panchayat / Block / Taluka / FPS level',
    url: 'https://nfsa.gov.in/',
    ruleOrNoticeVersion: 'NFSA 2013 Section 29 transparency framework',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'local_directory',
    verificationStatus: 'unavailable',
    officialSummary:
      'Four-tier oversight committees supervising TPDS implementation, checking leakages, reviewing distribution records, and reporting violations in writing to the DGRO.',
    conflictOrGapNote:
      'Local committee rosters unavailable: member names and personal phone numbers are intentionally excluded for privacy and because local committees change after elections/orders.',
    limitationNotice:
      'Enquire at your municipal ward office or Gram Panchayat for current Vigilance Committee meeting notices.',
  }),
  Object.freeze({
    id: 'SRC-IN-FPS-DUTY',
    title: 'Fair Price Shop (FPS) Counter — First-Point Documentation Duty',
    authorityLevel: 'fps_counter',
    stateCode: 'ALL',
    issuingAuthority: 'Licensed FPS Dealer under State/UT TPDS Control Order',
    geography: 'Individual Fair Price Shop counter',
    url: 'https://nfsa.gov.in/',
    ruleOrNoticeVersion: 'State/UT TPDS Control Order obligations',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'statutory_framework',
    verificationStatus: 'partial',
    officialSummary:
      'FPS dealers operate under State licensing conditions covering stock/price board display, electronic weighing, receipt/SMS issuance, and authorized fallback recording when biometric auth fails.',
    conflictOrGapNote:
      'Fallback rules (OTP, iris, proxy/nominee, manual exception register) vary by State circular. Dealers cannot unilaterally cancel or alter statutory entitlements.',
    limitationNotice:
      'First-point documentation only — FPS dealers do not adjudicate disputes or appeals.',
  }),

  // ── State / UT Specific Sources ──────────────────────────────────────────
  Object.freeze({
    id: 'SRC-MH-MAHAFOOD',
    title: 'Maharashtra Food, Civil Supplies & Consumer Protection (MahaFood / RCMS)',
    authorityLevel: 'state',
    stateCode: 'MH',
    issuingAuthority: 'Food, Civil Supplies & Consumer Protection Department, Government of Maharashtra',
    geography: 'Maharashtra (non-metro districts via DSO; metro zone via Controller of Rationing)',
    url: 'https://mahafood.gov.in/',
    ruleOrNoticeVersion: 'MahaFood / RCMS live portal (helplines 1800-22-4950 / 1967)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official portal for Maharashtra ration-card services (rcms.mahafood.gov.in), circulars, and grievance channels. Separate AePDS portal available at mahaepos.gov.in.',
    conflictOrGapNote: '',
    limitationNotice:
      'Confirm state-specific GR notifications directly on MahaFood.',
  }),
  Object.freeze({
    id: 'SRC-MH-RCMS',
    title: 'Maharashtra RCMS — Ration Card Management System',
    authorityLevel: 'state',
    stateCode: 'MH',
    issuingAuthority: 'Food, Civil Supplies & Consumer Protection Department, Maharashtra',
    geography: 'Maharashtra',
    url: 'https://rcms.mahafood.gov.in/',
    ruleOrNoticeVersion: 'RCMS live portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'portability_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Online portal for card status, member addition/deletion, address change, and duplicate card applications.',
    conflictOrGapNote: '',
    limitationNotice:
      'Card changes take effect only after verification by the competent Maharashtra rationing/supply office.',
  }),
  Object.freeze({
    id: 'SRC-MH-MAHAEPOS',
    title: 'Maharashtra AePDS / e-PoS Transaction Portal',
    authorityLevel: 'state',
    stateCode: 'MH',
    issuingAuthority: 'Food, Civil Supplies & Consumer Protection Department, Maharashtra',
    geography: 'Maharashtra FPS network',
    url: 'https://mahaepos.gov.in/',
    ruleOrNoticeVersion: 'AePDS Maharashtra (high-volatility portal tier)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'portability_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Publishes FPS-level e-PoS distribution reports and monthly allotment/transaction records for Maharashtra.',
    conflictOrGapNote: '',
    limitationNotice:
      'Do not screenshot or redistribute other households’ details visible in public tables.',
  }),
  Object.freeze({
    id: 'SRC-MH-MUMBAI-COR',
    title: 'Controller of Rationing & Director Civil Supplies, Mumbai',
    authorityLevel: 'district',
    stateCode: 'MH',
    issuingAuthority: 'Controller of Rationing & Director Civil Supplies, Mumbai (Govt. of Maharashtra)',
    geography: 'Mumbai–Thane Rationing Zone (distinct from rural DSOs)',
    url: 'https://controllerofrationing-mumbai.gov.in/',
    ruleOrNoticeVersion: 'Regional rationing authority portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Metro rationing zone jurisdiction handling Rationing Offices (ROs) in Mumbai/Thane instead of District Supply Officers used in other Maharashtra districts.',
    conflictOrGapNote: '',
    limitationNotice:
      'Verify exact Rationing Office boundary (A–G/zones) before visiting.',
  }),
  Object.freeze({
    id: 'SRC-KA-AHARA',
    title: 'Karnataka Ahara — Food, Civil Supplies & Anna Bhagya Portal',
    authorityLevel: 'state',
    stateCode: 'KA',
    issuingAuthority: 'Department of Food, Civil Supplies & Consumer Affairs, Karnataka',
    geography: 'Karnataka (NFSA + State Anna Bhagya guarantee)',
    url: 'https://ahara.karnataka.gov.in/',
    ruleOrNoticeVersion: 'Ahara Karnataka portal (helplines 1800-425-9339 / 1967)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'conflicting',
    officialSummary:
      'Covers Karnataka BPL/AAY ration-card services, e-status checks, and state Anna Bhagya entitlements beyond the central NFSA baseline.',
    conflictOrGapNote:
      'Legacy domain conflict: older printed shop notices still reference ahara.kar.nic.in instead of canonical ahara.karnataka.gov.in. Always verify the HTTPS .karnataka.gov.in domain.',
    limitationNotice:
      'State Anna Bhagya top-up rules (grain vs DBT terms) change by state order — confirm current terms on Ahara.',
  }),
  Object.freeze({
    id: 'SRC-TN-TNPDS',
    title: 'Tamil Nadu Public Distribution System (TNPDS)',
    authorityLevel: 'state',
    stateCode: 'TN',
    issuingAuthority: 'Civil Supplies & Consumer Protection Department, Tamil Nadu',
    geography: 'Tamil Nadu (Universal PDS + NFSA alignment)',
    url: 'https://www.tnpds.gov.in/',
    ruleOrNoticeVersion: 'TNPDS smart-card portal (helplines 1800-425-5901 / 1967)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Smart-card PDS portal for entitlement queries, member updates, card downloads, and FPS grievances. Tamil Nadu operates a universal PDS with state-specific commodities beyond the central NFSA-only baseline.',
    conflictOrGapNote: '',
    limitationNotice:
      'Do not apply central PHH/AAY-only grain assumptions to Tamil Nadu state add-on commodities; confirm on TNPDS.',
  }),
  Object.freeze({
    id: 'SRC-UP-FCS',
    title: 'Uttar Pradesh Food & Civil Supplies Portal (FCS UP)',
    authorityLevel: 'state',
    stateCode: 'UP',
    issuingAuthority: 'Food & Civil Supplies Department, Government of Uttar Pradesh',
    geography: 'Uttar Pradesh',
    url: 'https://fcs.up.gov.in/',
    ruleOrNoticeVersion: 'FCS UP live portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official UP portal for ration-card transparency reports, FPS dealer lists, and state food-supply grievance redressal links.',
    conflictOrGapNote: '',
    limitationNotice:
      'Availability may slow during peak monthly allotment windows.',
  }),
  Object.freeze({
    id: 'SRC-DL-NFS',
    title: 'Delhi Food Supplies & Consumer Affairs (NFS Portal)',
    authorityLevel: 'state',
    stateCode: 'DL',
    issuingAuthority: 'Department of Food Supplies & Consumer Affairs, GNCTD',
    geography: 'NCT of Delhi (Circle Offices)',
    url: 'https://nfs.delhi.gov.in/',
    ruleOrNoticeVersion: 'GNCTD NFS portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Ration-card lookup, circle-office directory, FPS lists, and grievance routes across Delhi’s Food & Supply Circle Offices.',
    conflictOrGapNote: '',
    limitationNotice:
      'Delhi routes complaints via Circle Offices rather than rural block offices.',
  }),
  Object.freeze({
    id: 'SRC-DL-EPOS',
    title: 'Delhi e-PoS Portal (Smart PDS Transition Notice)',
    authorityLevel: 'state',
    stateCode: 'DL',
    issuingAuthority: 'Department of Food Supplies & Consumer Affairs, GNCTD',
    geography: 'NCT of Delhi FPS network',
    url: 'https://epos.delhi.gov.in/',
    ruleOrNoticeVersion: 'Delhi e-PoS / Smart PDS transition',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'portability_portal',
    verificationStatus: 'conflicting',
    officialSummary:
      'Tracks e-PoS FPS transactions for Delhi ration shops.',
    conflictOrGapNote:
      'Conflicting portal references: some notices point to Smart PDS migration links while legacy guides cite epos.delhi.gov.in. Always launch the current link from nfs.delhi.gov.in.',
    limitationNotice:
      'Historical receipt visibility may vary during portal migration.',
  }),
  Object.freeze({
    id: 'SRC-BR-EPOS',
    title: 'Bihar AePDS / e-PoS Portal',
    authorityLevel: 'state',
    stateCode: 'BR',
    issuingAuthority: 'Food & Consumer Protection Department, Government of Bihar',
    geography: 'Bihar FPS network',
    url: 'https://epos.bihar.gov.in/',
    ruleOrNoticeVersion: 'Bihar AePDS live portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'portability_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Provides e-PoS transaction status and FPS distribution dashboards for Bihar. Broader state grievance links are indexed via nfsa.gov.in.',
    conflictOrGapNote: '',
    limitationNotice:
      'Verify district/block grievance portal link via the NFSA State directory before filing.',
  }),
  Object.freeze({
    id: 'SRC-WB-FOOD',
    title: 'West Bengal Food & Supplies Department',
    authorityLevel: 'state',
    stateCode: 'WB',
    issuingAuthority: 'Department of Food & Supplies, Government of West Bengal',
    geography: 'West Bengal (Khadya Sathi / NFSA & State categories)',
    url: 'https://food.wb.gov.in/',
    ruleOrNoticeVersion: 'WB Food & Supplies portal (helplines 1800-345-5505 / 1967)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official portal for West Bengal ration-card services, state Khadya Sathi categories, and Food & Supplies helpdesk guidance.',
    conflictOrGapNote: '',
    limitationNotice:
      'State-specific card categories (SPHH/RKSY/etc.) carry different quotas — verify directly on food.wb.gov.in.',
  }),
  Object.freeze({
    id: 'SRC-RJ-FOOD',
    title: 'Rajasthan Food, Civil Supplies & Consumer Affairs',
    authorityLevel: 'state',
    stateCode: 'RJ',
    issuingAuthority: 'Food, Civil Supplies & Consumer Affairs Dept, Rajasthan',
    geography: 'Rajasthan (helplines 181 / 1800-180-6127)',
    url: 'https://food.rajasthan.gov.in/',
    ruleOrNoticeVersion: 'Rajasthan Food Dept portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official Rajasthan portal for ration-card status, FPS allocation, and grievance linkage to Rajasthan Sampark (sampark.rajasthan.gov.in).',
    conflictOrGapNote: '',
    limitationNotice:
      'Use only HTTPS official portals when entering lookup details.',
  }),
  Object.freeze({
    id: 'SRC-RJ-SAMPARK',
    title: 'Rajasthan Sampark — State Public Grievance Portal',
    authorityLevel: 'state',
    stateCode: 'RJ',
    issuingAuthority: 'Government of Rajasthan',
    geography: 'Rajasthan (unified public grievance intake)',
    url: 'https://sampark.rajasthan.gov.in/',
    ruleOrNoticeVersion: 'Rajasthan Sampark portal (helpline 181)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'partial',
    officialSummary:
      'Unified Rajasthan grievance intake where residents track food-supply complaints under department categories alongside helpline 181.',
    conflictOrGapNote:
      'Some older PDFs link to http://sampark.rajasthan.gov.in subpaths; always verify HTTPS on the main portal domain.',
    limitationNotice:
      'External portal login required for live ticket tracking.',
  }),
  Object.freeze({
    id: 'SRC-KL-CIVIL',
    title: 'Kerala Civil Supplies & Consumer Affairs Department',
    authorityLevel: 'state',
    stateCode: 'KL',
    issuingAuthority: 'Civil Supplies & Consumer Affairs Department, Government of Kerala',
    geography: 'Kerala (priority/non-priority color-coded cards)',
    url: 'https://civilsupplieskerala.gov.in/',
    ruleOrNoticeVersion: 'Kerala Civil Supplies portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official portal covering Kerala ration card categories (yellow/pink/blue/white), Taluk Supply Office contacts, and entitlement notices.',
    conflictOrGapNote: '',
    limitationNotice:
      'Confirm Taluk Supply Office hours and state-specific quota notices directly on the portal.',
  }),
  Object.freeze({
    id: 'SRC-KL-PG',
    title: 'Kerala PG-CSD — Civil Supplies Public Grievance Portal',
    authorityLevel: 'state',
    stateCode: 'KL',
    issuingAuthority: 'Civil Supplies Department, Government of Kerala',
    geography: 'Kerala',
    url: 'https://pg.civilsupplieskerala.gov.in/',
    ruleOrNoticeVersion: 'PG-CSD live grievance portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Dedicated public grievance portal for Kerala Civil Supplies Department FPS and ration entitlement complaints.',
    conflictOrGapNote: '',
    limitationNotice:
      'Do not share Aadhaar or OTPs outside the official HTTPS form.',
  }),
  Object.freeze({
    id: 'SRC-GJ-FCSCA',
    title: 'Gujarat Food, Civil Supplies & Consumer Affairs (DCS / PGRS)',
    authorityLevel: 'state',
    stateCode: 'GJ',
    issuingAuthority: 'Food, Civil Supplies & Consumer Affairs Dept, Gujarat',
    geography: 'Gujarat (helplines 1800-233-5500 / 1967)',
    url: 'https://fcsca.gujarat.gov.in/',
    ruleOrNoticeVersion: 'FCSCA Gujarat portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official Gujarat department portal for PDS schemes, circulars, and notices. Companion DCS portal: dcs-dof.gujarat.gov.in.',
    conflictOrGapNote: '',
    limitationNotice:
      'Confirm current state-level add-on commodities and distribution dates directly on the portal.',
  }),
  Object.freeze({
    id: 'SRC-GJ-PGRS',
    title: 'Gujarat E2E PDS Grievance Redressal System (PGRS)',
    authorityLevel: 'state',
    stateCode: 'GJ',
    issuingAuthority: 'Food, Civil Supplies & Consumer Affairs Dept, Gujarat',
    geography: 'Gujarat',
    url: 'https://ipds.gujarat.gov.in/PGRS/Complaint.aspx',
    ruleOrNoticeVersion: 'Gujarat PGRS complaint portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    freshnessTier: 'grievance_portal',
    verificationStatus: 'verified',
    officialSummary:
      'Official end-to-end PDS complaint submission and tracking page for Gujarat ration cardholders.',
    conflictOrGapNote: '',
    limitationNotice:
      'Complaint lodging occurs solely on the external government site.',
  }),
]);

/**
 * State-specific governance nuances so rules from one jurisdiction are NEVER
 * applied blindly across all of India.
 */
export const STATE_PROFILES = Object.freeze({
  MH: Object.freeze({
    code: 'MH',
    name: 'Maharashtra',
    departmentName: 'Food, Civil Supplies & Consumer Protection Department, Maharashtra',
    helplines: '1800-22-4950, 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'District Supply Officer (DSO) / Tahsil Supply Office',
    districtAuthorityMetro: 'Controller of Rationing & Director Civil Supplies (Mumbai/Thane Rationing Zone)',
    districtAuthorityRural: 'District Supply Officer (DSO) & Taluka Supply Inspector',
    localOversight: 'Municipal Ward / Gram Panchayat FPS Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Mumbai–Thane uses a dedicated Controller of Rationing & numbered Rationing Offices rather than the DSO/Taluka structure used in other Maharashtra districts.',
    sourceIds: ['SRC-MH-MAHAFOOD', 'SRC-MH-RCMS', 'SRC-MH-MAHAEPOS', 'SRC-MH-MUMBAI-COR'],
  }),
  KA: Object.freeze({
    code: 'KA',
    name: 'Karnataka',
    departmentName: 'Department of Food, Civil Supplies & Consumer Affairs, Karnataka',
    helplines: '1800-425-9339, 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'Deputy Director (Food & Civil Supplies) / Range Office',
    districtAuthorityMetro: 'Deputy Director (Food & Civil Supplies), Bengaluru Urban zones',
    districtAuthorityRural: 'Deputy Director (Food & Civil Supplies) & Tahsildar Food Wing',
    localOversight: 'Ward / Gram Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Karnataka administers state Anna Bhagya guarantees alongside central NFSA entitlements; verify active grain-vs-DBT policy terms directly on ahara.karnataka.gov.in (not legacy ahara.kar.nic.in).',
    sourceIds: ['SRC-KA-AHARA'],
  }),
  TN: Object.freeze({
    code: 'TN',
    name: 'Tamil Nadu',
    departmentName: 'Civil Supplies & Consumer Protection Department, Tamil Nadu',
    helplines: '1800-425-5901, 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'Assistant Commissioner (Civil Supplies) / District Supply Officer',
    districtAuthorityMetro: 'Assistant Commissioner (Civil Supplies) Zone Office (Chennai)',
    districtAuthorityRural: 'Taluk Supply Officer (TSO) & District Supply Officer',
    localOversight: 'FPS / Ward / Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Tamil Nadu runs a universal smart-card PDS with state-specific commodities and pricing beyond central NFSA-only PHH/AAY quotas. Never assume central-only quotas describe all Tamil Nadu entitlements.',
    sourceIds: ['SRC-TN-TNPDS'],
  }),
  UP: Object.freeze({
    code: 'UP',
    name: 'Uttar Pradesh',
    departmentName: 'Food & Civil Supplies Department, Uttar Pradesh',
    helplines: 'Check state directory on nfsa.gov.in / 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'District Supply Officer (DSO) / Regional Food Officer',
    districtAuthorityMetro: 'District Supply Officer (DSO) / Area Rationing Officer',
    districtAuthorityRural: 'District Supply Officer (DSO) & Supply Inspector (Block)',
    localOversight: 'Ward / Gram Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Verify FPS transaction transparency directly on fcs.up.gov.in; heavy traffic during monthly distribution windows can delay portal updates.',
    sourceIds: ['SRC-UP-FCS'],
  }),
  DL: Object.freeze({
    code: 'DL',
    name: 'NCT of Delhi',
    departmentName: 'Department of Food Supplies & Consumer Affairs, GNCTD',
    helplines: 'Check state directory on nfsa.gov.in / 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'Assistant Commissioner (F&S) & Circle Food & Supply Officer',
    districtAuthorityMetro: 'Circle Food & Supply Officer (FSO) — Assembly Circle Office',
    districtAuthorityRural: 'Circle Food & Supply Officer (FSO)',
    localOversight: 'Ward / FPS Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Delhi uses Circle Offices (not rural blocks). Legacy e-PoS and Smart PDS links may differ during rollout — always follow links published on nfs.delhi.gov.in.',
    sourceIds: ['SRC-DL-NFS', 'SRC-DL-EPOS'],
  }),
  BR: Object.freeze({
    code: 'BR',
    name: 'Bihar',
    departmentName: 'Food & Consumer Protection Department, Bihar',
    helplines: 'Check state directory on nfsa.gov.in / 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'Sub-Divisional Officer (SDO) / District Supply Officer',
    districtAuthorityMetro: 'Sub-Divisional Officer (SDO) / Rationing Office (Patna urban)',
    districtAuthorityRural: 'Block Supply Officer (BSO) & Sub-Divisional Officer (SDO)',
    localOversight: 'Block / Gram Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Bihar routes FPS licensing and supply complaints through Block Supply Officers (BSO) and SDOs, with AePDS dashboards hosted at epos.bihar.gov.in.',
    sourceIds: ['SRC-BR-EPOS'],
  }),
  WB: Object.freeze({
    code: 'WB',
    name: 'West Bengal',
    departmentName: 'Department of Food & Supplies, West Bengal',
    helplines: '1800-345-5505, 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'Rationing Officer / Deputy Director of Rationing (Statutory Rationing areas)',
    districtAuthorityMetro: 'Rationing Officer / Sub-Controller of Food & Supplies',
    districtAuthorityRural: 'Inspector (F&S) & Sub-Divisional Controller (F&S)',
    localOversight: 'Municipality / Gram Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'West Bengal maintains State Khadya Sathi card categories alongside NFSA categories, and distinguishes Statutory Rationing areas from Modified Rationing areas.',
    sourceIds: ['SRC-WB-FOOD'],
  }),
  RJ: Object.freeze({
    code: 'RJ',
    name: 'Rajasthan',
    departmentName: 'Food, Civil Supplies & Consumer Affairs Department, Rajasthan',
    helplines: '181 (Sampark), 1800-180-6127 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'District Supply Officer (DSO) — Urban circle',
    districtAuthorityMetro: 'District Supply Officer (DSO)',
    districtAuthorityRural: 'Enforcement Inspector / DSO (Block & District)',
    localOversight: 'Ward / Gram Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Rajasthan integrates PDS grievance intake into the Rajasthan Sampark platform (181) alongside District Supply Offices.',
    sourceIds: ['SRC-RJ-FOOD', 'SRC-RJ-SAMPARK'],
  }),
  KL: Object.freeze({
    code: 'KL',
    name: 'Kerala',
    departmentName: 'Civil Supplies & Consumer Affairs Department, Kerala',
    helplines: 'Check state directory on nfsa.gov.in / 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'City Rationing Officer / Taluk Supply Officer (TSO)',
    districtAuthorityMetro: 'City Rationing Officer (CRO) / District Supply Officer',
    districtAuthorityRural: 'Taluk Supply Officer (TSO) & District Supply Officer',
    localOversight: 'Ward / Grama Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Kerala uses color-coded Priority/Non-Priority ration cards and routes online complaints through PG-CSD (pg.civilsupplieskerala.gov.in) alongside TSOs/CROs.',
    sourceIds: ['SRC-KL-CIVIL', 'SRC-KL-PG'],
  }),
  GJ: Object.freeze({
    code: 'GJ',
    name: 'Gujarat',
    departmentName: 'Food, Civil Supplies & Consumer Affairs Department, Gujarat',
    helplines: '1800-233-5500, 1967 (plus 14445 for ONORC)',
    districtAuthorityUrban: 'Zonal Officer (Food & Civil Supplies) / District Supply Officer',
    districtAuthorityMetro: 'Controller of Food & Civil Supplies / Zonal Officer',
    districtAuthorityRural: 'Mamlatdar (Supply Branch) & District Supply Officer',
    localOversight: 'Ward / Gram Panchayat Vigilance Committee (NFSA Sec 29)',
    variationNote:
      'Gujarat tracks complaints via the E2E PGRS portal (ipds.gujarat.gov.in/PGRS/Complaint.aspx) and processes rural supply administration through Mamlatdar Supply offices.',
    sourceIds: ['SRC-GJ-FCSCA', 'SRC-GJ-PGRS'],
  }),
  OTHER: Object.freeze({
    code: 'OTHER',
    name: 'Other / Unlisted State or UT',
    departmentName: 'State / UT Food & Civil Supplies Department (verify via NFSA directory)',
    helplines: '14445 (ONORC central) or State-specific number on nfsa.gov.in',
    districtAuthorityUrban: 'District Supply Officer / Assistant Commissioner / DGRO (unverified here)',
    districtAuthorityMetro: 'Municipal / Zone Rationing Office (verify on State portal)',
    districtAuthorityRural: 'Block Supply Officer / District Supply Officer (verify on State portal)',
    localOversight: 'Ward / Gram Panchayat Vigilance Committee (NFSA Sec 29 — local roster unavailable)',
    variationNote:
      'Detailed State-level portals and rules are not pinned for this State/UT in this catalog yet. Do not assume another State’s rules apply — use the central NFSA State directory links below.',
    sourceIds: ['SRC-IN-STATE-GRIEVANCE', 'SRC-IN-NFSA'],
  }),
});

/**
 * Plain-language decoder for common e-PoS, ONORC, and grievance statuses.
 */
export const STATUS_EXPLANATIONS = Object.freeze([
  Object.freeze({
    id: 'transaction_not_found',
    label: '“Card / Transaction Not Found” on destination e-PoS',
    meaning:
      'The destination shop device could not retrieve your active home-State card record via IM-PDS.',
    safeNextStep:
      'Do not assume your card was cancelled. Confirm home State vs destination State, check e-KYC/active status via the official State portal or Mera Ration app, and call 14445.',
    caution: 'Never share an OTP or full Aadhaar number with an unverified helper.',
  }),
  Object.freeze({
    id: 'ekyc_pending',
    label: '“e-KYC Pending / Member Seed Mismatch”',
    meaning:
      'One or more household members appear flagged for verification update in the home State database.',
    safeNextStep:
      'Verify the member’s seeding status directly with the issuing State food department or official RCMS portal. Ask whether unaffected members can still draw ration under State rules.',
    caution: 'Rules on temporary hold vs partial draw vary by State circular.',
  }),
  Object.freeze({
    id: 'already_drawn',
    label: '“Already Drawn / Duplicate Transaction”',
    meaning:
      'The system shows monthly quota was already recorded as collected, possibly at the same or another shop.',
    safeNextStep:
      'Request the date, shop ID, and masked transaction reference — do not retry repeatedly. Escalate immediately to the State helpline / DGRO if your household did not collect it.',
    caution: 'Preserve any SMS alert or prior slip with timestamps.',
  }),
  Object.freeze({
    id: 'biometric_or_otp_failed',
    label: '“Biometric Mismatch / OTP Timeout / Server Error”',
    meaning:
      'Authentication failed at the e-PoS terminal due to scanner wear, network outage, or gateway delay.',
    safeNextStep:
      'Ask which authorized fallback mechanism applies under your State circular (iris, OTP, proxy/nominee, or manual exception register). Record date, time, and exact error category.',
    caution: 'Biometric failure alone should be documented rather than accepted as a permanent refusal.',
  }),
  Object.freeze({
    id: 'stock_short_or_pending',
    label: '“Stock Exhausted / Allotment Pending”',
    meaning:
      'The FPS dealer claims current-month supply has not arrived or has finished.',
    safeNextStep:
      'Check the shop display board and official AePDS/State distribution dashboard for monthly allotment status. Note the visit date during distribution hours in case of a Section 8 FSA query.',
    caution: 'Civic Help Setu does not verify live shop inventory.',
  }),
  Object.freeze({
    id: 'dgro_pending',
    label: '“Complaint Registered / Pending with DGRO”',
    meaning:
      'A complaint ticket exists but no final order has been issued yet.',
    safeNextStep:
      'Keep only a masked reference code locally. Check your State grievance portal for the statutory response window; if lapsed or unsatisfactory, prepare a Section 16 State Food Commission appeal.',
    caution: 'Civic Help Setu cannot inspect live ticket status or extend legal deadlines.',
  }),
]);

/**
 * Privacy-minimized document preparation checklist items.
 */
export const PREP_CHECKLIST = Object.freeze([
  Object.freeze({
    id: 'prep-jurisdiction-note',
    label: 'Home State/UT and destination State/UT (plus circle/block/ward name — no street address needed)',
    requiredFor: 'all',
  }),
  Object.freeze({
    id: 'prep-visit-datetime',
    label: 'Date, approximate time, and Fair Price Shop ID/name visited during distribution hours',
    requiredFor: 'all',
  }),
  Object.freeze({
    id: 'prep-error-category',
    label: 'Exact e-PoS error message or verbal refusal reason (plain words — no biometric image)',
    requiredFor: 'all',
  }),
  Object.freeze({
    id: 'prep-slip-or-sms',
    label: 'Note whether a printed slip or SMS arrived (keep full copies offline — never upload sensitive IDs here)',
    requiredFor: 'all',
  }),
  Object.freeze({
    id: 'prep-weighment-diff',
    label: 'Observed quantity/price vs displayed board entitlement (only when disputing shortfall or overcharge)',
    requiredFor: 'dispute',
  }),
  Object.freeze({
    id: 'prep-fallback-check',
    label: 'Note whether iris, OTP, nominee/proxy, or manual exception register was offered',
    requiredFor: 'biometric',
  }),
  Object.freeze({
    id: 'prep-prior-refs',
    label: 'Prior helpline / portal / DGRO acknowledgement date & masked reference (last 4 characters only)',
    requiredFor: 'escalation',
  }),
  Object.freeze({
    id: 'prep-official-only-submission',
    label: 'Keep full ration card / Aadhaar ready strictly for the official HTTPS government portal or DGRO office — never enter them in this assistant',
    requiredFor: 'all',
  }),
]);
