/**
 * @file catalog.js
 * @description Source-backed domain catalog modeling Indian rental housing
 * public authorities, state/UT jurisdiction regimes, official references,
 * illustrative conflict/edge cases, multi-stage processes, and evidence rules
 * (#7487).
 *
 * IMPORTANT:
 * - Official statutory and portal entries are marked dataKind: 'official_reference'.
 * - Demonstration edge cases (conflicting guidance, unavailable link, stale
 *   portal check) are explicitly marked dataKind: 'illustrative_edge_case'.
 * - Unverified state fees, filing charges, and SLA timelines are never guessed;
 *   they explicitly state "Not verified — check official portal".
 */

import { DEFAULT_REFERENCE_DATE, RULE_VERSION } from './schema.js';

export const CATALOG_META = Object.freeze({
  ruleVersion: RULE_VERSION,
  defaultReferenceDate: DEFAULT_REFERENCE_DATE,
  reviewCadenceDays: 180,
  disclaimer:
    'Independent informational decision tree. Not legal advice, not an official government determination, and never submits applications or complaints.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-mohua-mta',
    title: 'Model Tenancy Act, 2021 (MoHUA Reference Framework)',
    authority: 'Ministry of Housing and Urban Affairs, Government of India',
    url: 'https://mohua.gov.in/',
    jurisdictionIds: ['all'],
    effectiveDate: '2021-06-02',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Blueprint only — housing and land are State subjects. Applies only where a State/UT enacts or notifies aligned rules.',
  },
  {
    id: 'src-indiacode-tpa',
    title: 'India Code — Transfer of Property Act, 1882 & Central Acts',
    authority: 'Legislative Department, Ministry of Law & Justice',
    url: 'https://www.indiacode.nic.in/',
    jurisdictionIds: ['all'],
    effectiveDate: '1882-07-01',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Fallback civil framework for leases exempted from State rent control or modern tenancy statutes.',
  },
  {
    id: 'src-tn-tenancy',
    title: 'Tamil Nadu Tenancy Portal (TNRRRLT Act, 2017)',
    authority: 'Housing and Urban Development Department, Government of Tamil Nadu',
    url: 'https://www.tenancy.tn.gov.in/',
    jurisdictionIds: ['tamil_nadu'],
    effectiveDate: '2019-02-22',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Official digital tenancy registration interface for written agreements submitted to the Rent Authority.',
  },
  {
    id: 'src-up-awas',
    title: 'UP Housing & Urban Planning — Online Tenancy Registration (2021 Act)',
    authority: 'Housing and Urban Planning Department, Government of Uttar Pradesh',
    url: 'https://upawas.up.gov.in/',
    jurisdictionIds: ['uttar_pradesh'],
    effectiveDate: '2021-08-18',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'State portal referencing UP Regulation of Urban Premises Tenancy Act, 2021.',
  },
  {
    id: 'src-mh-housing',
    title: 'Maharashtra Housing Department — MRC Act, 1999 (Acts & Rules)',
    authority: 'Housing Department, Government of Maharashtra',
    url: 'https://housing.maharashtra.gov.in/',
    jurisdictionIds: ['maharashtra'],
    effectiveDate: '2000-03-31',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Covers Maharashtra Rent Control Act, 1999, including leave-and-license framework.',
  },
  {
    id: 'src-mh-maharera',
    title: 'MahaRERA Official Portal',
    authority: 'Maharashtra Real Estate Regulatory Authority',
    url: 'https://maharerait.maharashtra.gov.in/',
    jurisdictionIds: ['maharashtra'],
    effectiveDate: '2017-05-01',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Applies to registered real estate projects, developers, and registered agents — not routine landlord-tenant deposit disputes.',
  },
  {
    id: 'src-ka-kaveri',
    title: 'Karnataka Kaveri Online Services (Registration & E-Stamping)',
    authority: 'Department of Stamps and Registration, Government of Karnataka',
    url: 'https://kaveri.karnataka.gov.in/',
    jurisdictionIds: ['karnataka'],
    effectiveDate: '2023-03-01',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Official portal for lease registration and stamp duty. Does not adjudicate rental disputes.',
  },
  {
    id: 'src-ejagriti',
    title: 'e-Jagriti Unified Consumer Dispute Portal (integrating e-Daakhil)',
    authority: 'Department of Consumer Affairs, Government of India',
    url: 'https://e-jagriti.gov.in/',
    jurisdictionIds: ['all'],
    effectiveDate: '2024-01-01',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'For deficient paid services (e.g., broker, rental platform, managed PG service contract). Generally excluded for pure landlord-tenant title/eviction disputes.',
  },
  {
    id: 'src-nch-1915',
    title: 'National Consumer Helpline (NCH 1915 / INGRAM)',
    authority: 'Department of Consumer Affairs, Government of India',
    url: 'https://consumerhelpline.gov.in/',
    jurisdictionIds: ['all'],
    effectiveDate: '2019-07-20',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Pre-litigation grievance facilitation and helpline (1915) for consumer-service complaints.',
  },
  {
    id: 'src-nalsa',
    title: 'NALSA Free Legal Aid & Lok Adalat Portal',
    authority: 'National Legal Services Authority',
    url: 'https://nalsa.gov.in/',
    jurisdictionIds: ['all'],
    effectiveDate: '1995-11-09',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Free legal representation and mediation through DLSA/SLSA for eligible citizens under Legal Services Authorities Act, 1987.',
  },
  {
    id: 'src-lsams',
    title: 'Legal Services Management System (Online Legal Aid Application)',
    authority: 'NALSA / Supreme Court & State Legal Services Committees',
    url: 'https://scourtapp.nic.in/lsams/',
    jurisdictionIds: ['all'],
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Official online intake portal; Civic Help Setu never submits applications on your behalf.',
  },
  {
    id: 'src-assam-stale-check',
    title: 'Assam Tenancy Act, 2021 — State Gazette Reference (Needs Re-check)',
    authority: 'Government of Assam (Urban Development / Revenue)',
    url: 'https://www.indiacode.nic.in/',
    jurisdictionIds: ['assam'],
    effectiveDate: '2021-12-01',
    lastVerifiedDate: '2026-04-10',
    status: 'stale',
    dataKind: 'official_reference',
    notes:
      'Last verified more than 180 days ago relative to 2026-12-29. Confirm current district Rent Authority notification before relying.',
  },
  {
    id: 'src-ap-stale-check',
    title: 'Andhra Pradesh Residential & Non-Residential Tenancy Act, 2017 (Act 10 of 2018)',
    authority: 'Government of Andhra Pradesh',
    url: 'https://www.indiacode.nic.in/',
    jurisdictionIds: ['andhra_pradesh'],
    effectiveDate: '2018-04-16',
    lastVerifiedDate: '2026-03-15',
    status: 'stale',
    dataKind: 'official_reference',
    notes:
      'Marked stale (>180 days since verification). Check current Municipal/State Rent Authority portal for latest rules and fees.',
  },
  {
    id: 'src-dl-drc-old',
    title: 'Delhi Rent Control Act, 1958 — Historical Threshold Reference',
    authority: 'Government of NCT of Delhi / Parliament Digital Library',
    url: 'https://sansad.in/rs/elibrary',
    jurisdictionIds: ['delhi'],
    effectiveDate: '1959-02-09',
    lastVerifiedDate: '2026-05-01',
    status: 'verified_current',
    dataKind: 'official_reference',
    notes:
      'Generally applies only to low-rent covered premises (statutory ₹3,500/month threshold); higher-rent tenancies typically proceed under Transfer of Property Act / civil courts.',
  },
  {
    id: 'src-legacy-edaakhil-superseded',
    title: 'Legacy e-Daakhil Filing Reference (Integrated into e-Jagriti)',
    authority: 'Department of Consumer Affairs (Historical)',
    url: 'https://e-jagriti.gov.in/',
    jurisdictionIds: ['all'],
    effectiveDate: '2020-09-07',
    lastVerifiedDate: '2026-12-29',
    status: 'superseded',
    dataKind: 'official_reference',
    notes:
      'Superseded as standalone workflow by unified e-Jagriti portal. Retain only for audit continuity.',
  },
  {
    id: 'src-illustrative-conflict-municipal',
    title: 'Illustrative Case: Municipal Circular vs. State Tenancy Deposit Cap Guidance',
    authority: 'Illustrative Edge Case (NOT an official order)',
    url: '',
    jurisdictionIds: ['maharashtra', 'karnataka', 'delhi', 'other_ut'],
    effectiveDate: '2026-06-01',
    lastVerifiedDate: '2026-06-01',
    status: 'conflicting',
    dataKind: 'illustrative_edge_case',
    notes:
      'Demonstrates transparent handling when a local notice, housing-society bye-law, or broker FAQ conflicts with State statute. Users must review and confirm with primary gazette/legal aid.',
  },
  {
    id: 'src-illustrative-unavailable-portal',
    title: 'Illustrative Case: State Rent Authority Sub-Portal Temporarily Unavailable',
    authority: 'Illustrative Edge Case (NOT an official outage notice)',
    url: '',
    jurisdictionIds: ['other_ut', 'assam', 'andhra_pradesh'],
    effectiveDate: '2026-09-01',
    lastVerifiedDate: '2026-09-01',
    status: 'unavailable',
    dataKind: 'illustrative_edge_case',
    notes:
      'Demonstrates graceful fallback when a dedicated online Rent Authority URL is missing or unreachable — route to offline district office / DLSA check instead of guessing URLs.',
  },
]);

export const AUTHORITIES = Object.freeze({
  emergency_police: {
    id: 'emergency_police',
    name: 'Emergency 112 / Local Police Station',
    level: 'emergency_law_order',
    handles: [
      'Illegal forcible lockout, physical intimidation, trespass, or immediate threat to personal safety',
      'Tenant police-verification intimation (where required by local order)',
    ],
    cannotHandle: [
      'Civil rent calculation, security deposit refund adjudication, or lease interpretation',
    ],
    officialChannelHint: 'Dial 112 in immediate danger; otherwise file a non-cognizable/written report at the local police station.',
    feeAndTimeline: 'Emergency 112: No fee. Formal civil timelines: Not applicable.',
    sourceIds: ['src-indiacode-tpa'],
  },
  rent_authority: {
    id: 'rent_authority',
    name: 'State Designated Rent Authority',
    level: 'quasi_judicial_tier_1',
    handles: [
      'Written tenancy agreement intimation / registration under MTA-aligned State Acts',
      'Essential service disconnection restoration (interim directions where empowered)',
      'Security deposit refund disputes & minor maintenance obligations under covered agreements',
    ],
    cannotHandle: [
      'Disputes outside the State statute’s scope (e.g., exempted properties or non-notified areas)',
      'Builder-buyer RERA project defects',
    ],
    officialChannelHint: 'Verify your district’s notified Rent Authority (often SDM/Additional Collector/Housing office) on the State portal.',
    feeAndTimeline: 'Fees & statutory SLA: Not verified — check official State portal.',
    sourceIds: ['src-mohua-mta', 'src-tn-tenancy', 'src-up-awas'],
  },
  rent_court: {
    id: 'rent_court',
    name: 'Rent Court / Rent Controller / Small Causes Court',
    level: 'quasi_judicial_tier_2',
    handles: [
      'Eviction/recovery of possession under State rent laws',
      'Standard/fair rent fixation and statutory arrears disputes',
      'Appeals from Rent Authority orders (where prescribed by State Act)',
    ],
    cannotHandle: [
      'Criminal assault/lockout emergencies (route to Police 112 first)',
      'Consumer platform fee refunds unrelated to tenancy rights',
    ],
    officialChannelHint: 'File through the notified Rent Court / Small Causes Court registry or consult DLSA for filing procedure.',
    feeAndTimeline: 'Court fee & hearing timeline: Not verified — check official State/eCourts portal.',
    sourceIds: ['src-mohua-mta', 'src-mh-housing', 'src-dl-drc-old'],
  },
  rent_tribunal: {
    id: 'rent_tribunal',
    name: 'Rent Tribunal (Appellate Forum)',
    level: 'quasi_judicial_tier_3',
    handles: [
      'Appeals against final orders passed by a Rent Court under MTA-aligned Acts',
    ],
    cannotHandle: [
      'First-instance tenancy complaints before approaching Rent Authority / Rent Court',
    ],
    officialChannelHint: 'Verify State limitation period and appellate registry before approaching.',
    feeAndTimeline: 'Limitation period & fees: Not verified — check official State notification.',
    sourceIds: ['src-mohua-mta'],
  },
  civil_court: {
    id: 'civil_court',
    name: 'Competent Civil Court (Transfer of Property Act)',
    level: 'judicial_general',
    handles: [
      'Exempted leases, high-rent tenancies outside legacy Rent Control Acts, oral/unregistered disputes',
      'Civil suits for injunction against illegal dispossession and recovery of money/deposit',
    ],
    cannotHandle: [
      'Matters exclusively barred from civil courts by an applicable modern State Tenancy Act',
    ],
    officialChannelHint: 'Verify whether your State Act bars civil court jurisdiction before filing; consult DLSA/lawyer.',
    feeAndTimeline: 'Court fee & timeline: Not verified — check State court fee rules.',
    sourceIds: ['src-indiacode-tpa', 'src-dl-drc-old'],
  },
  sub_registrar: {
    id: 'sub_registrar',
    name: 'Sub-Registrar / Stamps & Registration Department',
    level: 'registration_admin',
    handles: [
      'Stamp duty payment, e-stamping, and formal registration of lease / leave-and-license agreements',
      'Certified copies of registered rental instruments',
    ],
    cannotHandle: [
      'Adjudicating eviction, deposit withholding, or habitability disputes',
    ],
    officialChannelHint: 'Use official State registration portal (e.g., Kaveri in Karnataka, IGR in Maharashtra) for certified records.',
    feeAndTimeline: 'Stamp duty/registration fee: Not verified — check State schedule.',
    sourceIds: ['src-ka-kaveri', 'src-mh-housing'],
  },
  ulb_municipal: {
    id: 'ulb_municipal',
    name: 'Urban Local Body (ULB) / Municipal Corporation & Utility Ombudsman',
    level: 'civic_service_admin',
    handles: [
      'Public building structural safety, sanitation, drainage, water main/supply defects',
      'Electricity/water utility billing & meter disputes (via utility grievance officer/ombudsman)',
    ],
    cannotHandle: [
      'Private landlord-tenant rent or security deposit contracts',
    ],
    officialChannelHint: 'Use the municipal corporation public grievance desk or electricity/water consumer forum.',
    feeAndTimeline: 'Citizen charter timeline: Not verified — check local ULB portal.',
    sourceIds: ['src-mohua-mta'],
  },
  public_housing_authority: {
    id: 'public_housing_authority',
    name: 'State Public Housing Board / Allotment Authority / RERA (where applicable)',
    level: 'statutory_housing_body',
    handles: [
      'Public housing allotment, government quarter maintenance, or slum rehab transit-rent grievances',
      'Registered builder/project compliance issues under RERA (not routine private leases)',
    ],
    cannotHandle: [
      'Unregistered private residential leases between individuals',
    ],
    officialChannelHint: 'Check the specific housing board/CPWD/state authority portal named on your official allotment letter.',
    feeAndTimeline: 'Timeline & fee: Not verified — check issuing authority portal.',
    sourceIds: ['src-mh-maharera'],
  },
  consumer_commission: {
    id: 'consumer_commission',
    name: 'Consumer Commission (e-Jagriti) & NCH 1915',
    level: 'consumer_redressal',
    handles: [
      'Deficient paid services by rental brokers, listing platforms, packers, or commercial managed PG/co-living operators',
    ],
    cannotHandle: [
      'Pure private landlord-tenant rent, eviction, or deposit claims without a consumer-service relationship',
    ],
    officialChannelHint: 'Call 1915 (NCH) for pre-litigation mediation, or check e-Jagriti for formal commission filing.',
    feeAndTimeline: 'Filing fee varies by claim slab: Not verified — verify on e-jagriti.gov.in.',
    sourceIds: ['src-ejagriti', 'src-nch-1915', 'src-legacy-edaakhil-superseded'],
  },
  legal_aid_dlsa: {
    id: 'legal_aid_dlsa',
    name: 'District / State Legal Services Authority (DLSA / SLSA / NALSA)',
    level: 'legal_aid_mediation',
    handles: [
      'Free legal advice, document review, Lok Adalat pre-litigation mediation, and counsel for eligible citizens',
      'Clarifying jurisdiction conflicts when overlapping State laws apply',
    ],
    cannotHandle: [
      'Issuing binding unilateral eviction or deposit orders outside court/Lok Adalat settlement',
    ],
    officialChannelHint: 'Apply via LSAMS (scourtapp.nic.in/lsams) or visit the district court DLSA front office.',
    feeAndTimeline: 'No fee for eligible applicants under Section 12, Legal Services Authorities Act, 1987.',
    sourceIds: ['src-nalsa', 'src-lsams'],
  },
});

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    regimeType: 'hybrid_legacy_and_leave_license',
    statuteName: 'Maharashtra Rent Control Act, 1999',
    depositCapSummary: 'No uniform statutory MTA 2-month cap confirmed for all leave-and-license contracts — governed by written agreement.',
    primaryForum: 'rent_court',
    hasOnlineTenancyPortal: false,
    civilCourtNote: 'Section 24 leave-and-license matters go to Competent Authority; standard rent/tenancy matters to Small Causes / Civil Court depending on area.',
    sourceIds: ['src-mh-housing', 'src-mh-maharera', 'src-illustrative-conflict-municipal'],
    verificationStatus: 'verified_current',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    regimeType: 'mta_aligned',
    statuteName: 'TNRRRLT Act, 2017 (as amended)',
    depositCapSummary: 'Written agreement registration mandatory on tenancy.tn.gov.in; check Act rules for deposit terms.',
    primaryForum: 'rent_authority',
    hasOnlineTenancyPortal: true,
    civilCourtNote: 'Tiered structure: Rent Authority -> Rent Court -> Rent Tribunal; civil courts generally barred for covered matters.',
    sourceIds: ['src-tn-tenancy', 'src-mohua-mta'],
    verificationStatus: 'verified_current',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    regimeType: 'mta_aligned',
    statuteName: 'UP Regulation of Urban Premises Tenancy Act, 2021',
    depositCapSummary: 'Aligned with MTA residential/non-residential cap framework; confirm latest notified limits on upawas.up.gov.in.',
    primaryForum: 'rent_authority',
    hasOnlineTenancyPortal: true,
    civilCourtNote: 'Rent Authority -> Rent Tribunal structure applies to notified urban premises; civil court jurisdiction restricted.',
    sourceIds: ['src-up-awas', 'src-mohua-mta'],
    verificationStatus: 'verified_current',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    regimeType: 'legacy_with_exemptions',
    statuteName: 'Karnataka Rent Act, 1999 / Transfer of Property Act, 1882',
    depositCapSummary: 'No universal MTA cap confirmed; newer buildings & higher rents commonly fall under contract/TPA.',
    primaryForum: 'civil_court',
    hasOnlineTenancyPortal: false,
    civilCourtNote: 'Kaveri portal handles registration/e-stamping only; dispute forum depends on building age, area, and rent threshold.',
    sourceIds: ['src-ka-kaveri', 'src-indiacode-tpa', 'src-illustrative-conflict-municipal'],
    verificationStatus: 'verified_current',
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi',
    regimeType: 'legacy_with_exemptions',
    statuteName: 'Delhi Rent Control Act, 1958 / Transfer of Property Act, 1882',
    depositCapSummary: 'DRC Act covers narrow low-rent threshold (₹3,500/month statutory cap); higher rents rely on contract & civil law.',
    primaryForum: 'rent_court',
    hasOnlineTenancyPortal: false,
    civilCourtNote: 'Rent Controller applies only to covered premises; other residential leases generally route to Civil Court.',
    sourceIds: ['src-dl-drc-old', 'src-indiacode-tpa', 'src-illustrative-conflict-municipal'],
    verificationStatus: 'verified_current',
  },
  {
    id: 'assam',
    name: 'Assam',
    regimeType: 'mta_aligned',
    statuteName: 'Assam Tenancy Act, 2021',
    depositCapSummary: 'MTA-aligned statute replaces 1972 Act; verify current district Rent Authority notification (source marked stale).',
    primaryForum: 'rent_authority',
    hasOnlineTenancyPortal: false,
    civilCourtNote: 'Rent Authority -> Rent Court -> Rent Tribunal model; confirm district notification status locally.',
    sourceIds: ['src-assam-stale-check', 'src-mohua-mta', 'src-illustrative-unavailable-portal'],
    verificationStatus: 'stale',
  },
  {
    id: 'andhra_pradesh',
    name: 'Andhra Pradesh',
    regimeType: 'mta_aligned',
    statuteName: 'AP Residential & Non-Residential Premises Tenancy Act, 2017',
    depositCapSummary: 'MTA-predecessor framework; verify latest municipal/state rules (source marked stale).',
    primaryForum: 'rent_authority',
    hasOnlineTenancyPortal: false,
    civilCourtNote: 'Covers urban/municipal areas with Rent Authority, Rent Court, and Rent Tribunal tiers.',
    sourceIds: ['src-ap-stale-check', 'src-mohua-mta', 'src-illustrative-unavailable-portal'],
    verificationStatus: 'stale',
  },
  {
    id: 'other_ut',
    name: 'Other State / Union Territory (Fallback)',
    regimeType: 'unknown_verify_state',
    statuteName: 'State-specific Rent / Tenancy Act or Transfer of Property Act, 1882',
    depositCapSummary: 'Not verified for this unlisted State/UT — verify your State gazette or consult DLSA.',
    primaryForum: 'civil_court',
    hasOnlineTenancyPortal: false,
    civilCourtNote: 'Fallback routing flags uncertainty because tenancy laws differ sharply across Indian States and UTs.',
    sourceIds: ['src-mohua-mta', 'src-indiacode-tpa', 'src-illustrative-conflict-municipal', 'src-illustrative-unavailable-portal'],
    verificationStatus: 'unverified',
  },
]);

export const TENANCY_TYPES = Object.freeze([
  { id: 'residential_private', label: 'Private Residential Tenancy / Leave & License' },
  { id: 'managed_pg_coliving', label: 'Managed PG / Hostel / Co-living Service Contract' },
  { id: 'commercial_premises', label: 'Non-Residential / Commercial Rental' },
  { id: 'public_housing', label: 'Public Housing / Government Quarter / Slum Rehab Transit' },
  { id: 'informal_shared', label: 'Informal / Roommate / Sub-let Arrangement' },
]);

export const ISSUE_CATEGORIES = Object.freeze([
  { id: 'security_deposit', label: 'Security deposit withheld or disputed deductions' },
  { id: 'illegal_eviction', label: 'Threatened / illegal eviction or forcible lockout' },
  { id: 'essential_services', label: 'Water, electricity, lift, or access cut-off' },
  { id: 'habitability_repair', label: 'Structural hazard, seepage, sanitation, or urgent repair' },
  { id: 'agreement_registration', label: 'Agreement execution, stamp duty, or registration refusal' },
  { id: 'rent_hike_arrears', label: 'Rent escalation, receipt refusal, or arrears dispute' },
  { id: 'broker_platform_fee', label: 'Broker, listing platform, or PG service-fee dispute' },
  { id: 'public_allotment', label: 'Public housing allotment / transit rent / agency defect' },
]);

export const AGREEMENT_STATUSES = Object.freeze([
  { id: 'written_registered', label: 'Written & registered / intimated to authority' },
  { id: 'written_unregistered', label: 'Written on stamp paper / signed, NOT registered' },
  { id: 'oral_informal', label: 'Oral agreement or chat/message only' },
  { id: 'expired_holding_over', label: 'Expired agreement, tenant still in occupation' },
]);

export const RENT_BANDS = Object.freeze([
  { id: 'low_legacy_threshold', label: 'Covered low-rent legacy band (e.g., ≤ ₹3,500/mo in Delhi)' },
  { id: 'standard_market', label: 'Standard market rent (typical urban residential)' },
  { id: 'exempt_high_value', label: 'High-rent / newly constructed / exempted category' },
  { id: 'unknown_unsure', label: 'Not sure which statutory band applies' },
]);

export const CONFLICT_CATALOG = Object.freeze([
  {
    id: 'conflict-mta-deposit-cap',
    title: 'MTA 2-Month Deposit Cap vs. State Contract Practice',
    jurisdictionIds: ['maharashtra', 'karnataka', 'delhi', 'other_ut'],
    issueCategories: ['security_deposit'],
    positionA: {
      label: 'Central Model Tenancy Act, 2021 (MoHUA)',
      sourceDate: '2021-06-02',
      claim: 'Suggests residential security deposit capped at 2 months’ rent.',
      dataKind: 'official_reference',
    },
    positionB: {
      label: 'State Rent Laws / Practice (Non-MTA States)',
      sourceDate: '2026-12-29',
      claim: 'Model Act is not automatically binding until adopted by the State legislature; higher deposits remain contractually common where State law is silent.',
      dataKind: 'official_reference',
    },
    guidance:
      'Do not assume the 2-month cap applies in your State unless verified in a notified State Tenancy Act.',
    severity: 'high',
    dataKind: 'official_reference',
  },
  {
    id: 'conflict-consumer-vs-tenancy',
    title: 'Consumer Commission (e-Jagriti) vs. Rent Authority / Civil Court',
    jurisdictionIds: ['all'],
    issueCategories: ['security_deposit', 'broker_platform_fee', 'habitability_repair'],
    positionA: {
      label: 'User/Broker FAQ (Unverified)',
      sourceDate: '2026-06-01',
      claim: 'Sometimes advises filing all landlord deposit disputes on NCH 1915 / Consumer Court.',
      dataKind: 'illustrative_edge_case',
    },
    positionB: {
      label: 'Statutory Jurisdiction Boundary',
      sourceDate: '2026-12-29',
      claim: 'Consumer Commissions cover deficient paid services (brokers, platforms, managed PG contracts), not ordinary landlord-tenant lease/deposit claims.',
      dataKind: 'official_reference',
    },
    guidance:
      'Verify whether a commercial service provider (broker/platform/PG) or a private landlord holds the disputed amount before choosing e-Jagriti.',
    severity: 'high',
    dataKind: 'official_reference',
  },
  {
    id: 'conflict-unregistered-agreement',
    title: 'Unregistered Agreement Evidentiary Split',
    jurisdictionIds: ['tamil_nadu', 'uttar_pradesh', 'maharashtra', 'assam', 'andhra_pradesh'],
    issueCategories: ['agreement_registration', 'illegal_eviction', 'security_deposit'],
    positionA: {
      label: 'Mandatory Registration / Intimation Rule',
      sourceDate: '2021-08-18',
      claim: 'MTA-aligned Acts restrict access to fast-track Rent Authority relief if the tenancy is not reported within the statutory window.',
      dataKind: 'official_reference',
    },
    positionB: {
      label: 'Illustrative Local Notice',
      sourceDate: '2026-06-01',
      claim: 'Some local intermediaries state WhatsApp chats suffice for Rent Authority filing.',
      dataKind: 'illustrative_edge_case',
    },
    guidance:
      'If unregistered or oral, preserve payment proofs/utility receipts and check with DLSA or Rent Authority registry whether collateral relief applies.',
    severity: 'medium',
    dataKind: 'illustrative_edge_case',
  },
]);

export const EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'ev-written-agreement',
    category: 'official_instrument',
    label: 'Signed / registered rental or leave-and-license agreement copy',
    officiality: 'official_or_executed',
  },
  {
    id: 'ev-payment-trail',
    category: 'financial_proof',
    label: 'Bank/UPI payment receipts for rent and security deposit (redact account nos. before sharing)',
    officiality: 'corroborating_record',
  },
  {
    id: 'ev-handover-condition',
    category: 'condition_record',
    label: 'Dated move-in / move-out photos & inventory notes (unverified until jointly signed)',
    officiality: 'user_observation',
  },
  {
    id: 'ev-written-notice',
    category: 'communication',
    label: 'Dated written notice or demand sent to the other party (email / registered post receipt)',
    officiality: 'corroborating_record',
  },
  {
    id: 'ev-utility-bills',
    category: 'utility_record',
    label: 'Electricity/water bill or disconnection memo (if essential services cut)',
    officiality: 'official_or_executed',
  },
  {
    id: 'ev-allotment-order',
    category: 'public_housing',
    label: 'Official public housing allotment letter or slum rehab eligibility memo (if public housing)',
    officiality: 'official_or_executed',
  },
]);

export const STAGE_LABELS = Object.freeze({
  fact_gathering: 'Fact & Record Gathering',
  notice_prepared: 'Written Notice Prepared',
  authority_identified: 'Jurisdiction Identified',
  portal_check_pending: 'Official Portal / Registry Verification',
  submitted_externally_unverified: 'Filed Externally (Self-Reported, Unverified)',
  closed_locally: 'Closed Locally',
});

export function getJurisdictionById(stateId) {
  return JURISDICTION_PROFILES.find((p) => p.id === stateId) || JURISDICTION_PROFILES[JURISDICTION_PROFILES.length - 1];
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

export function getAuthorityById(authorityId) {
  return AUTHORITIES[authorityId] || AUTHORITIES.civil_court;
}
