/**
 * @file catalog.js
 * @description Structured jurisdiction catalog, official HTTPS .gov.in/.nic.in
 * source registry, document bundles, hearing preparation guides, process stages,
 * status explanations, escalation steps, correction types, and glossary for the
 * RTI Information Commission Second Appeal & Hearing Preparation workflow (#6948).
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 6948,
  slug: 'rti-second-appeal-hearing-preparation',
  referenceDate: '2026-12-28',
  staleThresholdDays: 180,
  ruleVersion: '2026.12.v1',
  actCitation: 'Right to Information Act, 2005 (Sections 7, 8, 18, 19(1), 19(3), 19(8), 20)',
});

export const TIER_OPTIONS = Object.freeze([
  {
    id: 'central',
    label: 'Central Government / Union Ministry / PSU',
    authorityPattern: 'Central Public Information Officer (CPIO) -> Central First Appellate Authority (FAA) -> Central Information Commission (CIC)',
    routingNote:
      'Appeals and complaints concerning Central Ministries, Departments, Union Territories (including NCT of Delhi), Central PSUs, Railways, Banks, and Central Universities go to the Central Information Commission (CIC).',
    localNuance:
      'No separate State Information Commission applies. Check whether the public authority is registered on rtionline.gov.in or requires postal/direct filing.',
    primarySourceId: 'src_cic_online',
  },
  {
    id: 'state',
    label: 'State Government Department / Secretariat / State PSU',
    authorityPattern: 'State Public Information Officer (SPIO) -> State Departmental FAA -> State Information Commission (SIC)',
    routingNote:
      'Appeals concerning State Ministries, Directorates, State Boards, State Universities, and State PSUs go to that State Information Commission (SIC) — except Union Territories, which route to CIC.',
    localNuance:
      'Filing fees, mandatory copy counts, appeal memo formats, and video-conferencing rules vary by State RTI Appeal Rules notified in the State Gazette.',
    primarySourceId: 'src_dopt_home',
  },
  {
    id: 'district',
    label: 'District Office / Collectorate / Tehsil / District Police',
    authorityPattern: 'District/Block PIO -> District-level FAA (often ADM / Deputy Collector / Nodal Officer) -> SIC (or CIC for UT districts)',
    routingNote:
      'District offices normally operate under State Government departments, so second appeals go to the concerned State Information Commission. Verify whether the district office is a Central field unit (e.g., Post Office, Central Excise, Cantonment) instead.',
    localNuance:
      'District hearings often use NIC district collectorate video-conferencing studios. Always confirm the exact VC studio link or room on the hearing notice.',
    primarySourceId: 'src_india_portal',
  },
  {
    id: 'local_body',
    label: 'Local Body (Municipal Corporation / Municipality / Gram Panchayat)',
    authorityPattern: 'Municipal/Panchayat PIO -> Designated Municipal/Block/Zila FAA -> SIC (or CIC for UT local bodies)',
    routingNote:
      'Urban Local Bodies (ULBs) and Panchayati Raj Institutions (PRIs) are normally state-constituted public authorities, so second appeals go to the State Information Commission. Confirm the exact PIO/FAA designation on the municipal or panchayat proactive disclosure (Section 4) page.',
    localNuance:
      'Local-body RTI portals are frequently offline or incomplete; retain stamped postal receipts or counter acknowledgements when filing physically.',
    primarySourceId: 'src_demo_local_unavailable',
  },
]);

export const PATHWAY_OPTIONS = Object.freeze([
  {
    id: 'faa_order_received',
    label: 'Received First Appellate Authority (FAA) order — still aggrieved',
    statutoryRoute: 'Section 19(3) Second Appeal',
    eligibleForCommission: true,
    summary:
      'A second appeal under Section 19(3) generally lies against the decision of the First Appellate Authority, normally referenced within 90 days from receipt of the order (subject to Commission rules and condonation of delay).',
    keyRisk:
      'Missing the FAA order copy, original RTI copy, or dated proof of delivery frequently leads to a scrutiny defect memo.',
  },
  {
    id: 'faa_no_response',
    label: 'First Appeal filed, no FAA order within 30–45 days',
    statutoryRoute: 'Section 19(3) Second Appeal (Deemed Refusal)',
    eligibleForCommission: true,
    summary:
      'If the First Appellate Authority does not pass an order within the statutory window (30 days, or up to 45 days for reasons recorded in writing under Section 19(6)), applicants commonly proceed to a Second Appeal citing non-disposal.',
    keyRisk:
      'Attach proof of when the First Appeal was received by the FAA so the Commission can verify the 45-day elapsed period.',
  },
  {
    id: 'direct_complaint_s18',
    label: 'No PIO / refused receipt / excessive fee / mala fide denial (Complaint)',
    statutoryRoute: 'Section 18 Complaint',
    eligibleForCommission: true,
    summary:
      'Section 18 allows a direct complaint to the Commission in specific situations (e.g., unable to submit RTI due to no PIO, refused access, no response within time, unreasonable fee, incomplete/misleading info). Note: under settled statutory framing, Section 18 focuses on inquiry/penalty rather than directing disclosure — confirm whether Section 19(3) is more suitable if you want the information itself.',
    keyRisk:
      'Filing only under Section 18 when you actually seek disclosure of records may limit relief; check official Commission FAQs before choosing.',
  },
  {
    id: 'first_appeal_pending',
    label: 'First Appeal NOT filed yet (or within 30–45 day FAA window)',
    statutoryRoute: 'Complete First Appeal (Section 19(1)) First',
    eligibleForCommission: false,
    summary:
      'In routine information-disclosure requests, Commissions generally expect applicants to exhaust the First Appeal under Section 19(1) first. Submitting a premature second appeal often results in remand to the FAA.',
    keyRisk:
      'Do not wait passively past your First Appeal window — track the 30-day PIO reply date and Section 19(1) filing date from official receipts.',
  },
  {
    id: 'non_compliance',
    label: 'Commission already passed an order — PIO has not complied',
    statutoryRoute: 'Non-Compliance Representation / Show-Cause Follow-up',
    eligibleForCommission: true,
    summary:
      'If a public authority fails to obey an Information Commission direction within the ordered deadline, residents typically submit a non-compliance representation referencing the Commission order date and specific unfulfilled direction (never paste private credentials or sensitive third-party IDs in public trackers).',
    keyRisk:
      'Verify whether the authority obtained a High Court stay order before escalating, and follow the specific Commission’s non-compliance filing channel.',
  },
]);

export const HEARING_MODE_OPTIONS = Object.freeze([
  {
    id: 'video_conference',
    label: 'Video Conferencing (VC) / NIC Studio / Hybrid',
    shortLabel: 'Video Conference',
    prepTips: [
      'Confirm the exact VC link, meeting ID, or NIC district studio address from your official hearing notice 24–48 hours beforehand.',
      'Keep your numbered PDF/paper bundle open in the exact same page order as submitted so you can cite page numbers cleanly.',
      'Test microphone, camera, lighting, and a quiet room early; keep a printed 1-page timeline beside you in case audio lags.',
      'State your point calmly if the connection drops and note the exact time so you can send a brief written follow-up if required.',
    ],
  },
  {
    id: 'in_person',
    label: 'In-Person Commission Hearing',
    shortLabel: 'In-Person',
    prepTips: [
      'Arrive early for building security check and cause-list display verification; bring valid photo ID as requested by the Commission notice.',
      'Carry one complete paginated personal copy plus extra self-attested copies of any short written submission you plan to hand over.',
      'Label tabs clearly: (A) Original RTI, (B) PIO Reply, (C) First Appeal, (D) FAA Order, (E) Proof of Dispatch/Receipt.',
      'Note the Bench room number and keep phone on silent inside the hearing room.',
    ],
  },
  {
    id: 'written_only',
    label: 'Written Submission / Link Paper Only (No Oral Appearance)',
    shortLabel: 'Written Submission',
    prepTips: [
      'Submit concise, numbered written submissions well ahead of the hearing date using the official Commission link-paper portal or Speed Post.',
      'State clearly at the top that you are requesting consideration on written merits if you cannot attend orally.',
      'Restrict each point to facts, dates, requested information still pending, and exact enclosure page numbers.',
      'Save the portal acknowledgement or postal tracking receipt privately.',
    ],
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_cic_home',
    title: 'Central Information Commission (CIC) Official Portal',
    authority: 'Central Information Commission, Government of India',
    sourceUrl: 'https://cic.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'India (Central Ministries, PSUs & Union Territories)',
    ruleVersion: '2026.12.v1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Primary official portal for CIC cause lists, hearing notices, decisions, and RTI Act reference.',
  },
  {
    id: 'src_cic_online',
    title: 'CIC Online Second Appeal and Complaint Filing Portal',
    authority: 'Central Information Commission (hosted by NIC)',
    sourceUrl: 'https://dsscic.nic.in/online-appeal-application/onlineappealapplication',
    lastVerifiedAt: '2026-12-28',
    geography: 'India (Central public authorities & UTs including NCT of Delhi)',
    ruleVersion: '2026.12.v1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal to submit online second appeals, complaints, and link papers to CIC. Confirm mandatory PDF checklist before submission.',
  },
  {
    id: 'src_rti_act_pdf',
    title: 'The Right to Information Act, 2005 (Official Text)',
    authority: 'Central Information Commission / Parliament of India',
    sourceUrl: 'https://cic.gov.in/sites/default/files/RTI-Act_English.pdf',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India',
    ruleVersion: 'Act-22-of-2005',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Statutory text covering Sections 7, 8, 18, 19(1), 19(3), 19(6), 19(8), and 20.',
  },
  {
    id: 'src_dopt_home',
    title: 'Department of Personnel and Training (DoPT) — RTI Nodal Ministry',
    authority: 'DoPT, Ministry of Personnel, Public Grievances and Pensions',
    sourceUrl: 'https://dopt.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Central RTI Rules & Office Memoranda)',
    ruleVersion: '2026.12.v1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Issues Central RTI rules, fee rules, and official clarification memoranda.',
  },
  {
    id: 'src_rtionline_central',
    title: 'Central RTI Online Portal (Original Request & First Appeal)',
    authority: 'DoPT / NIC, Government of India',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'India (Central Ministries & participating public authorities)',
    ruleVersion: '2026.12.v1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Use for initial RTI and First Appeal history downloads before filing a Second Appeal at CIC.',
  },
  {
    id: 'src_indiacode',
    title: 'India Code — Official Digital Repository of Central & State Acts',
    authority: 'Legislative Department, Ministry of Law and Justice',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Central & State Acts / Rules)',
    ruleVersion: '2026.12.v1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Check official Gazette amendments and state-specific RTI rules.',
  },
  {
    id: 'src_sic_mh',
    title: 'Maharashtra State Information Commission',
    authority: 'State Information Commission, Maharashtra',
    sourceUrl: 'https://sic.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Maharashtra (State, District & Local Bodies)',
    ruleVersion: 'MH-SIC-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official benches, cause lists, decisions, and appeal guidance for Maharashtra public authorities.',
  },
  {
    id: 'src_kic_ka',
    title: 'Karnataka Information Commission',
    authority: 'Karnataka Information Commission',
    sourceUrl: 'https://www.kic.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Karnataka (State, District & Local Bodies)',
    ruleVersion: 'KA-KIC-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for second appeals, complaints, cause lists, and orders in Karnataka.',
  },
  {
    id: 'src_upsic_up',
    title: 'Uttar Pradesh State Information Commission',
    authority: 'Uttar Pradesh State Information Commission',
    sourceUrl: 'https://upsic.up.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Uttar Pradesh (State, District & Local Bodies)',
    ruleVersion: 'UP-SIC-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for UP SIC filing norms, bench status, and hearing schedules.',
  },
  {
    id: 'src_sic_br',
    title: 'Bihar State Information Commission',
    authority: 'Bihar State Information Commission',
    sourceUrl: 'https://sic.bihar.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Bihar (State, District & Local Bodies)',
    ruleVersion: 'BR-SIC-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for Bihar SIC cause lists, appeal status, and orders.',
  },
  {
    id: 'src_tnsic_tn',
    title: 'Tamil Nadu State Information Commission',
    authority: 'Tamil Nadu State Information Commission',
    sourceUrl: 'https://tnsic.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Tamil Nadu (State, District & Local Bodies)',
    ruleVersion: 'TN-SIC-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for Tamil Nadu SIC second appeals, enquiries, and orders.',
  },
  {
    id: 'src_wbic_wb',
    title: 'West Bengal Information Commission',
    authority: 'West Bengal Information Commission',
    sourceUrl: 'https://wbic.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'West Bengal (State, District & Local Bodies)',
    ruleVersion: 'WB-SIC-2026.1',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for West Bengal SIC filing notices and hearing information.',
  },
  {
    id: 'src_delhi_rti_outdated',
    title: 'NCT of Delhi RTI Online Portal (Freshness Review Pending)',
    authority: 'Government of NCT of Delhi (AR Department)',
    sourceUrl: 'https://rtionline.delhi.gov.in/',
    lastVerifiedAt: '2025-11-10',
    geography: 'NCT of Delhi (Union Territory — Second Appeals go to CIC)',
    ruleVersion: 'DL-2025.2',
    tier: 'state',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    note: 'More than 180 days since last verification. Note: NCT of Delhi is a Union Territory without a separate SIC; second appeals normally route to CIC.',
  },
  {
    id: 'src_nalsa_aid',
    title: 'National Legal Services Authority (NALSA)',
    authority: 'NALSA, Statutory Body under Legal Services Authorities Act, 1987',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (State/District Legal Services Authorities)',
    ruleVersion: '2026.12.v1',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Safe legal-aid escalation directory if you need free or subsidised legal representation (e.g., for High Court writ petitions after a Commission order).',
  },
  {
    id: 'src_india_portal',
    title: 'National Portal of India — State & UT Official Website Directory',
    authority: 'National Informatics Centre (NIC), MeitY',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (State, UT & District Directories)',
    ruleVersion: '2026.12.v1',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Use to locate official State/UT/District portals when a local Commission or PIO link is missing or incomplete.',
  },
  {
    id: 'src_demo_fee_conflict',
    title: 'Illustrative Example: Second Appeal Fee & Format Discrepancy',
    authority: 'Illustrative Review Note (Verify State Gazette Rule)',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Selected State RTI Rules (Illustrative Demo)',
    ruleVersion: 'DEMO-CONFLICT-2026.1',
    tier: 'state',
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    note: 'Example of conflicting information: an older web FAQ lists no second-appeal fee while a state-specific rule amendment references different enclosure or affidavit requirements. Always confirm against the current official State Gazette.',
  },
  {
    id: 'src_demo_local_unavailable',
    title: 'Illustrative Example: Municipal/Panchayat Proactive Disclosure Offline',
    authority: 'Illustrative Local-Body Status Example',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    geography: 'Illustrative District / Local-Body Example',
    ruleVersion: 'DEMO-UNAVAIL-2026.1',
    tier: 'local_body',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    note: 'Example showing what to do when a municipal or panchayat Section 4 PIO/FAA directory page is unreachable: check the district collectorate directory and retain stamped Speed Post proof.',
  },
  {
    id: 'src_demo_other_incomplete',
    title: 'Illustrative Example: Incomplete State/UT Commission Rule Profile',
    authority: 'Illustrative Coverage Placeholder',
    sourceUrl: 'https://cic.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Unlisted State / UT (Verify Official SIC / CIC Portal)',
    ruleVersion: 'DEMO-INCOMP-2026.1',
    tier: 'state',
    freshnessState: 'incomplete',
    dataKind: 'illustrative_demo',
    note: 'This guide does not invent state-specific appeal forms, affidavits, or VC studio lists for unlisted states. Verify directly on the official State Information Commission or CIC portal.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'central_cic',
    name: 'Central / Union Ministries / PSUs / UTs (CIC)',
    commissionName: 'Central Information Commission (CIC)',
    commissionType: 'CIC',
    isUnionTerritory: false,
    ruleVersion: 'CIC-2026.12.v1',
    sourceIds: ['src_cic_home', 'src_cic_online', 'src_rtionline_central'],
    filingFeeNote:
      'Verify current Central Information Commission (Management) Regulations and RTI Rules, 2012 on cic.gov.in before filing (do not rely on third-party fee tables).',
    specificNotes: [
      'Online filing is supported via dsscic.nic.in; postal/in-person submissions must follow the official CIC checklist.',
      'Second Appeals for Union Territories without a separate SIC route here as well.',
      'Check the online defect-removal status and link-paper option for written submissions before the hearing.',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra (SIC Maharashtra)',
    commissionName: 'Maharashtra State Information Commission (Bench-based)',
    commissionType: 'SIC',
    isUnionTerritory: false,
    ruleVersion: 'MH-SIC-2026.1',
    sourceIds: ['src_sic_mh', 'src_india_portal'],
    filingFeeNote:
      'Verify current Maharashtra RTI Rules and any court-fee stamp requirement directly on sic.maharashtra.gov.in.',
    specificNotes: [
      'Maharashtra operates regional benches (e.g., Mumbai, Pune, Nagpur, Nashik, Aurangabad/Chhatrapati Sambhajinagar, Amravati, Konkan) — verify which bench covers your district.',
      'Regional-language (Marathi) or English documents should match the bench instructions listed on the official notice.',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'karnataka',
    name: 'Karnataka (KIC)',
    commissionName: 'Karnataka Information Commission (KIC)',
    commissionType: 'SIC',
    isUnionTerritory: false,
    ruleVersion: 'KA-KIC-2026.1',
    sourceIds: ['src_kic_ka', 'src_india_portal'],
    filingFeeNote:
      'Confirm current prescribed form and fee/exemption rules directly on kic.gov.in before submission.',
    specificNotes: [
      'Verify which Information Commissioner bench/jurisdiction covers your district office or local body.',
      'Check kic.gov.in cause lists for hearing room or NIC video-conferencing updates.',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh (UPSIC)',
    commissionName: 'Uttar Pradesh State Information Commission (UPSIC)',
    commissionType: 'SIC',
    isUnionTerritory: false,
    ruleVersion: 'UP-SIC-2026.1',
    sourceIds: ['src_upsic_up', 'src_demo_fee_conflict'],
    filingFeeNote:
      'Verify UP RTI Rules, 2015 format/self-attestation/fee rules directly on upsic.up.gov.in; older web FAQs may conflict with current rules.',
    specificNotes: [
      'Pay close attention to scrutiny checklists (index, self-attestation, legible copies of original RTI, PIO reply, FAA appeal and order) to avoid rejection/defect memos.',
      'Check whether hearings are scheduled physically in Lucknow or via VC.',
    ],
    uncertaintyFlag: 'conflicting',
  },
  {
    id: 'bihar',
    name: 'Bihar (BSIC)',
    commissionName: 'Bihar State Information Commission (BSIC)',
    commissionType: 'SIC',
    isUnionTerritory: false,
    ruleVersion: 'BR-SIC-2026.1',
    sourceIds: ['src_sic_br', 'src_india_portal'],
    filingFeeNote:
      'Verify Bihar RTI Rule fee, affidavit, and enclosure requirements directly on sic.bihar.gov.in.',
    specificNotes: [
      'Keep clear proof of date of dispatch and receipt for both original RTI and First Appeal when filing with BSIC.',
      'Confirm bench hearing schedules and VC instructions on the official notice.',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu (TNSIC)',
    commissionName: 'Tamil Nadu State Information Commission (TNSIC)',
    commissionType: 'SIC',
    isUnionTerritory: false,
    ruleVersion: 'TN-SIC-2026.1',
    sourceIds: ['src_tnsic_tn', 'src_india_portal'],
    filingFeeNote:
      'Confirm current second appeal filing instructions directly on tnsic.gov.in before dispatching copies.',
    specificNotes: [
      'Include clear legible copies in English or Tamil as originally corresponded, with chronological pagination.',
      'Watch official TNSIC inquiry summons for exact venue and time.',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'west_bengal',
    name: 'West Bengal (WBIC)',
    commissionName: 'West Bengal Information Commission (WBIC)',
    commissionType: 'SIC',
    isUnionTerritory: false,
    ruleVersion: 'WB-SIC-2026.1',
    sourceIds: ['src_wbic_wb', 'src_india_portal'],
    filingFeeNote:
      'Confirm current WBIC submission format, copy counts, and rules directly on wbic.gov.in.',
    specificNotes: [
      'Ensure district and local-body public authorities are clearly identified by designation and postal address.',
      'Retain Speed Post tracking and acknowledgement slips privately.',
    ],
    uncertaintyFlag: null,
  },
  {
    id: 'delhi_nct',
    name: 'NCT of Delhi (Union Territory -> CIC)',
    commissionName: 'Central Information Commission (CIC) — UT Jurisdiction',
    commissionType: 'CIC',
    isUnionTerritory: true,
    ruleVersion: 'DL-UT-2025.2',
    sourceIds: ['src_delhi_rti_outdated', 'src_cic_online'],
    filingFeeNote:
      'NCT of Delhi is a Union Territory without a separate State Information Commission. Verify current filing norms on cic.gov.in / dsscic.nic.in.',
    specificNotes: [
      'Important jurisdiction rule: appeals against Delhi Government departments and municipal bodies route to CIC, not a separate Delhi SIC.',
      'Local portal reference last verified >180 days ago — re-verify live URLs before relying on them.',
    ],
    uncertaintyFlag: 'outdated',
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (Verify Official Commission)',
    commissionName: 'Verify Concerned SIC (States) or CIC (Union Territories)',
    commissionType: 'VERIFY',
    isUnionTerritory: false,
    ruleVersion: 'GENERIC-INCOMPLETE-2026.1',
    sourceIds: ['src_demo_other_incomplete', 'src_india_portal', 'src_cic_home'],
    filingFeeNote:
      'State-specific fees, copy counts, self-attestation wording, and affidavit rules are not pre-filled here to avoid inaccuracy.',
    specificNotes: [
      'If your public authority belongs to a Union Territory, confirm CIC jurisdiction.',
      'If it belongs to a State Government, district office, or local body, locate your official SIC site via india.gov.in.',
    ],
    uncertaintyFlag: 'incomplete',
  },
]);

export const DOCUMENT_BUNDLE_ITEMS = Object.freeze([
  {
    id: 'doc_index',
    label: 'Chronological index / table of contents with page numbers',
    detail: 'List every document with date, sender/recipient, and starting page number so the Commissioner and respondent can navigate instantly.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18', 'non_compliance'],
    required: true,
    privacyHint: 'Do not include passwords, bank details, or unnecessary Aadhaar/PAN numbers on the cover index.',
  },
  {
    id: 'doc_appeal_memo',
    label: 'Signed Second Appeal / Complaint memorandum (concise facts & relief sought)',
    detail: 'State brief dates, exact information still unprovided, factual grounds, and specific relief requested under RTI Act, 2005.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18'],
    required: true,
    privacyHint: 'Keep contact details minimal as required by official filing rules; never share copies publicly with live addresses.',
  },
  {
    id: 'doc_original_rti',
    label: 'Copy of original RTI application + proof of fee/BPL exemption & dispatch',
    detail: 'Include the exact questions asked, submission date, and acknowledgement/Speed Post receipt.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18', 'first_appeal_pending'],
    required: true,
    privacyHint: 'Mask any extraneous personal ID numbers in supporting enclosures where not required.',
  },
  {
    id: 'doc_pio_reply',
    label: 'Copy of CPIO/SPIO reply (or transfer intimation under Section 6(3))',
    detail: 'Include every reply received, or write clearly in your chronology that no reply arrived within 30 days.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18', 'first_appeal_pending'],
    required: false,
    privacyHint: 'Check whether enclosures contain third-party personal data before sending or printing extra sets.',
  },
  {
    id: 'doc_first_appeal',
    label: 'Copy of First Appeal (Section 19(1)) + proof of submission/receipt',
    detail: 'Demonstrates that you exhausted the First Appeal remedy and tracks the 30–45 day FAA window.',
    pathways: ['faa_order_received', 'faa_no_response'],
    required: true,
    privacyHint: 'Keep portal receipt / Speed Post slip privately outside public trackers.',
  },
  {
    id: 'doc_faa_order',
    label: 'Copy of First Appellate Authority (FAA) order',
    detail: 'Mandatory for Section 19(3) appeals against an FAA order; also note the date you actually received the order.',
    pathways: ['faa_order_received'],
    required: true,
    privacyHint: 'Store the original signed order securely.',
  },
  {
    id: 'doc_faa_non_disposal',
    label: 'Written statement recording non-receipt of FAA order after 45 days',
    detail: 'Note the exact date the First Appeal was received and confirm that no order arrived by day 45 (or state any interim notice received).',
    pathways: ['faa_no_response'],
    required: true,
    privacyHint: 'Avoid entering real appeal/diary IDs into this browser demo tool.',
  },
  {
    id: 'doc_condonation',
    label: 'Application for condonation of delay (only if past 90-day reference window)',
    detail: 'State honest, documented reasons for delay (e.g., postal delay, medical issue, late receipt of order). Granting condonation is at the Commission’s discretion.',
    pathways: ['faa_order_received', 'faa_no_response'],
    required: false,
    privacyHint: 'Do not enter sensitive medical diagnoses into public or third-party tools.',
  },
  {
    id: 'doc_commission_order',
    label: 'Copy of prior Information Commission order + proof of non-compliance',
    detail: 'Highlight the specific direction and ordered compliance deadline that remains unfulfilled, plus any reminder sent to the PIO.',
    pathways: ['non_compliance'],
    required: true,
    privacyHint: 'Keep original compliance correspondence confidential.',
  },
  {
    id: 'doc_written_submission',
    label: 'Short 1–2 page written submission / link paper for hearing bench',
    detail: 'Helpful even for in-person or VC hearings: summarizes unresolved points, dates, and exact enclosure page numbers.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18', 'non_compliance'],
    required: false,
    privacyHint: 'Use the official Commission upload/postal channel only.',
  },
  {
    id: 'doc_service_copy',
    label: 'Proof of copy served to CPIO/PIO (if required by Commission rules)',
    detail: 'Some Commissions require serving an advance copy of your Second Appeal / written submission on the respondent public authority.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18', 'non_compliance'],
    required: false,
    privacyHint: 'Confirm rule requirement on the official CIC/SIC website.',
  },
  {
    id: 'doc_self_attest',
    label: 'Self-attestation & verification declaration (check Commission template)',
    detail: 'Ensure all copies are legible, self-attested if required by state/central rules, and signed with the date.',
    pathways: ['faa_order_received', 'faa_no_response', 'direct_complaint_s18', 'non_compliance'],
    required: true,
    privacyHint: 'Sign offline on your final printed/exported copy — never upload signatures here.',
  },
]);

export const HEARING_DAY_CHECKLIST = Object.freeze([
  {
    id: 'hr_notice',
    label: 'Verified official hearing notice date, time, bench, and mode (VC / in-person / written)',
  },
  {
    id: 'hr_opening',
    label: 'Prepared a 60-second factual opening: (1) what was asked, (2) what reply arrived, (3) what exact point remains unresolved',
  },
  {
    id: 'hr_tabs',
    label: 'Numbered/tabbed personal bundle matches the exact page numbers submitted to the Commission',
  },
  {
    id: 'hr_exemptions',
    label: 'Checked whether the PIO cited an exemption clause (e.g., Section 8(1) or 9) and noted why it may or may not apply factually',
  },
  {
    id: 'hr_relief',
    label: 'Wrote down exact relief requested (e.g., certified copy / inspection / speaking order / recorded non-availability)',
  },
  {
    id: 'hr_notes',
    label: 'Kept a pen and notepad ready to record directions, compliance deadlines, and next dates announced during hearing',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage_prep',
    order: 1,
    title: 'Verify Authority, Prerequisite & Bundle',
    summary:
      'Confirm whether First Appeal (Section 19(1)) is complete or whether a direct Section 18 complaint applies. Identify CIC vs. SIC and assemble a paginated bundle.',
    owner: 'Applicant',
  },
  {
    id: 'stage_filing',
    order: 2,
    title: 'Submit via Official Portal / Post & Receive Diary Number',
    summary:
      'File directly through the official CIC (dsscic.nic.in) or concerned SIC channel. Retain the acknowledgement/diary number and postal receipt privately.',
    owner: 'Applicant & Commission Registry',
  },
  {
    id: 'stage_scrutiny',
    order: 3,
    title: 'Registry Scrutiny / Defect Memo (if incomplete)',
    summary:
      'The Commission registry verifies mandatory enclosures, legible copies, and signatures. If a defect memo is issued, cure the exact listed gap within the stated deadline.',
    owner: 'Commission Registry',
  },
  {
    id: 'stage_registered',
    order: 4,
    title: 'Registration & Queueing (File / Appeal Number Allotted)',
    summary:
      'Once cleared in scrutiny, the matter receives a formal appeal/complaint number and waits for listing according to Commission bench seniority/priority rules.',
    owner: 'Information Commission',
  },
  {
    id: 'stage_notice',
    order: 5,
    title: 'Notice of Hearing & Link-Paper Submission',
    summary:
      'The Commission sends hearing notice to both applicant and PIO/FAA stating date, time, bench, and mode (VC/in-person/written). Submit concise written submissions beforehand if needed.',
    owner: 'Commission, Applicant & PIO',
  },
  {
    id: 'stage_hearing',
    order: 6,
    title: 'Hearing / Enquiry',
    summary:
      'Both sides state facts briefly before the Information Commissioner. Stick strictly to the original RTI scope — new questions generally cannot be added at second-appeal stage.',
    owner: 'Information Commissioner Bench',
  },
  {
    id: 'stage_order',
    order: 7,
    title: 'Decision / Direction / Show-Cause Notice',
    summary:
      'The Commission may direct disclosure/inspection, uphold a valid exemption, remand to FAA, close/dispose, or issue a show-cause notice under Section 20 for penalty/disciplinary inquiry.',
    owner: 'Information Commission',
  },
  {
    id: 'stage_compliance',
    order: 8,
    title: 'Compliance & Closure (or Non-Compliance Follow-up)',
    summary:
      'If disclosure is ordered, track the stated compliance deadline. If unfulfilled and no court stay applies, file a factual non-compliance representation.',
    owner: 'PIO / Commission',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    code: 'DIARY_NUMBER',
    badge: '[RECEIVED]',
    meaning: 'Registry received your submission envelope or online upload — NOT yet verified as defect-free or scheduled for hearing.',
    nextStep: 'Watch postal/portal notices for either a scrutiny defect memo or formal registration number.',
  },
  {
    code: 'DEFECT_MEMO',
    badge: '[ACTION NEEDED]',
    meaning: 'One or more mandatory enclosures, legible pages, signatures, or dates were missing during registry check.',
    nextStep: 'Read every numbered point carefully and re-submit only the requested cured documents within the stated deadline.',
  },
  {
    code: 'REGISTERED',
    badge: '[IN QUEUE]',
    meaning: 'Your appeal/complaint passed scrutiny and awaits listing on a Commissioner’s cause list.',
    nextStep: 'Check official cause lists periodically and keep contact details updated directly with the Commission.',
  },
  {
    code: 'NOTICE_ISSUED',
    badge: '[HEARING SET]',
    meaning: 'Hearing date, time, bench, and mode (VC/in-person/written) have been notified.',
    nextStep: 'Confirm VC link/venue, prepare your 60-second factual opening, and submit concise written submissions ahead of time.',
  },
  {
    code: 'ADJOURNED',
    badge: '[RESCHEDULED]',
    meaning: 'The hearing did not conclude on the listed date (e.g., absence, technical failure, or time needed for reply) and was postponed.',
    nextStep: 'Save the new hearing date/order copy and check whether interim written submissions were directed.',
  },
  {
    code: 'SHOW_CAUSE',
    badge: '[EXPLANATION DUE]',
    meaning: 'The Commission asked the PIO to explain in writing why a penalty under Section 20 should not be imposed.',
    nextStep: 'Retain the order copy and verify compliance status after the PIO response deadline.',
  },
  {
    code: 'DISPOSED_COMPLIED',
    badge: '[CLOSED]',
    meaning: 'The Commission passed a final order disposing of the appeal or complaint.',
    nextStep: 'If disclosure was ordered, verify receipt of complete certified records. Otherwise, review whether any legal remedy applies.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    title: 'Cure Registry Defect / Submit Missing Enclosure',
    condition: 'If a defect memo is issued before registration.',
    channel: 'Concerned CIC / SIC Registry (same official portal or Speed Post citing diary reference).',
    outcomeNote: 'Procedural cure only; Civic Help Setu cannot intervene or expedite scrutiny.',
    sourceId: 'src_cic_online',
  },
  {
    step: 2,
    title: 'File Section 19(3) Second Appeal or Section 18 Complaint',
    condition: 'After First Appeal order / 45-day non-disposal, or direct Section 18 statutory ground.',
    channel: 'Central Information Commission (CIC) for Central/UT authorities, or State Information Commission (SIC) for State/District/Local bodies.',
    outcomeNote: 'Hearing schedules and decisions depend solely on the independent Information Commission.',
    sourceId: 'src_rti_act_pdf',
  },
  {
    step: 3,
    title: 'Submit Factual Non-Compliance Representation',
    condition: 'If a Commission order directed disclosure/action and the PIO failed to comply after the deadline.',
    channel: 'Official Commission non-compliance / link-paper filing channel referencing the prior order.',
    outcomeNote: 'Check first that no stay order from a competent court is in force.',
    sourceId: 'src_cic_home',
  },
  {
    step: 4,
    title: 'Seek Legal Aid or Judicial Review Information (Writ Jurisdiction)',
    condition: 'If aggrieved by a final Commission order, or facing persistent statutory non-compliance.',
    channel: 'District/State Legal Services Authority (DLSA/SLSA) via NALSA for eligibility-based legal aid regarding potential High Court writ proceedings under Article 226.',
    outcomeNote: 'Civic Help Setu provides navigation only — consult a qualified lawyer or Legal Services Authority for legal advice.',
    sourceId: 'src_nalsa_aid',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Outdated or broken official .gov.in / .nic.in URL' },
  { id: 'authority_change', label: 'Commission bench, jurisdiction, or UT routing change' },
  { id: 'rule_version', label: 'Updated RTI Appeal Rules / Gazette notification' },
  { id: 'conflicting_guidance', label: 'Conflicting fee, affidavit, or enclosure instructions' },
  { id: 'accessibility_issue', label: 'Keyboard, screen-reader, or mobile accessibility issue' },
  { id: 'privacy_concern', label: 'Privacy or sensitive-data redaction concern' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'CIC (Central Information Commission)',
    definition: 'Independent statutory body handling RTI second appeals and complaints against Central Government bodies, Central PSUs, and Union Territories (including NCT of Delhi).',
  },
  {
    term: 'SIC (State Information Commission)',
    definition: 'Independent statutory body in each State handling RTI second appeals and complaints against State departments, district offices, municipalities, and panchayats.',
  },
  {
    term: 'Section 19(3) Second Appeal',
    definition: 'Appeal to the CIC/SIC against the decision (or 30–45 day non-disposal) of the First Appellate Authority, normally referenced within 90 days of receipt.',
  },
  {
    term: 'Section 18 Complaint',
    definition: 'Direct statutory complaint to the Commission for issues like no PIO appointed, refused receipt, unreasonable fee, or misleading/incomplete response. Focuses on inquiry and accountability.',
  },
  {
    term: 'Condonation of Delay',
    definition: 'Discretionary permission by the Commission to accept a second appeal submitted after the 90-day reference period when sufficient cause prevented timely filing.',
  },
  {
    term: 'Link Paper / Written Submission',
    definition: 'Supplementary concise written note or proof submitted to be placed on the case file before the hearing date.',
  },
  {
    term: 'Cause List',
    definition: 'Official daily/weekly schedule published by a Commission listing cases, bench numbers, hearing times, and VC studio details.',
  },
  {
    term: 'Show-Cause Notice (Section 20)',
    definition: 'Formal notice requiring a PIO to explain delay, denial, or obstruction before the Commission decides on statutory penalty or disciplinary recommendation.',
  },
  {
    term: 'Deemed Refusal',
    definition: 'Failure to supply a response or order within the statutory time limit, treated as a refusal enabling appeal escalation.',
  },
]);
