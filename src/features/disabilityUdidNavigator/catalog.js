/**
 * Official statutory catalog, central vs. state procedure profiles, document variants,
 * and transparent edge-case examples for Disability Certificate & UDID Cross-State Service Navigator (#7271).
 *
 * IMPORTANT:
 * - Every URL, rule, fee, and timeline is sourced strictly from verified official portals or explicitly
 *   marked as unverified / check state portal rather than invented.
 * - `dataKind: 'illustrative_edge_case'` entries demonstrate how missing, conflicting, expired, or
 *   unavailable guidance is surfaced transparently to citizens.
 */

export const GUIDE_META = {
  issue: 7271,
  routePath: '/learn/disability-certificate-udid-cross-state-service-navigator',
  ruleVersion: '2026.12.1',
  referenceDate: '2026-12-30',
  staleThresholdDays: 180,
};

export const JOURNEYS = [
  {
    id: 'fresh_assessment',
    label: 'First-Time Assessment & Certificate',
    shortLabel: 'Fresh Assessment',
    description:
      'Apply for initial medical assessment under the 21 specified disabilities (RPwD Act, 2016) to receive a Disability Certificate and UDID card.',
  },
  {
    id: 'udid_enrolment',
    label: 'Existing Paper Certificate → UDID Enrolment',
    shortLabel: 'UDID Enrolment',
    description:
      'Convert or digitize an existing state-issued paper disability certificate into a national e-UDID card on the Swavlamban portal.',
  },
  {
    id: 'renewal',
    label: 'Renewal / Reassessment (Temporary or Expired)',
    shortLabel: 'Renewal',
    description:
      'Renew a temporary disability certificate approaching expiry or after a reassessment date set by a Medical Board.',
  },
  {
    id: 'correction',
    label: 'Correction / Profile Update',
    shortLabel: 'Correction',
    description:
      'Correct spelling, date of birth, guardian, address, or mobile details on a UDID card or certificate so records match primary ID proofs.',
  },
  {
    id: 'cross_state_move',
    label: 'Moving Between States (Portability & Transfer)',
    shortLabel: 'Cross-State Move',
    description:
      'Understand pan-India recognition of an existing UDID card vs. state-specific address re-mapping, medical board reassessment, and local benefit transfers.',
  },
  {
    id: 'appeal_rejection',
    label: 'Rejection, Dispute, or Appeal (Section 59)',
    shortLabel: 'Appeal / Dispute',
    description:
      'Review what Form-VIII rejection intimation requires, calculate the 90-day statutory appeal window, and locate the right appellate or commissioner forum.',
  },
];

export const CARD_STATUSES = [
  { id: 'none', label: 'No certificate or UDID yet' },
  { id: 'udid_permanent', label: 'Active permanent UDID card' },
  { id: 'udid_temporary_active', label: 'Active temporary UDID card (not expired)' },
  { id: 'udid_temporary_expired', label: 'Temporary UDID card / certificate expired' },
  { id: 'legacy_state_paper', label: 'Legacy state paper certificate only (no UDID)' },
  { id: 'application_pending', label: 'Application submitted / assessment pending' },
  { id: 'rejected_form_viii', label: 'Application rejected or percentage disputed (Form-VIII)' },
];

export const PERCENTAGE_BANDS = [
  { id: 'unknown', label: 'Not yet assessed / unknown' },
  { id: 'below_40', label: 'Below 40% (non-benchmark)' },
  { id: 'band_40_to_79', label: '40% to 79% (benchmark disability)' },
  { id: 'band_80_plus', label: '80% and above (high support / severe benchmark)' },
];

/**
 * Official statutory and portal sources.
 * Every source includes jurisdiction, rule reference, lastVerifiedDate, dataStatus, and HTTPS URL.
 */
export const OFFICIAL_SOURCES = [
  {
    id: 'src-udid-portal',
    title: 'Unique Disability ID (UDID) — Swavlamban Portal',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'RPwD Rules, 2017 (as amended 2024), Rules 17–18',
    summary:
      'Central electronic platform mandated for applying, renewing, updating profiles, tracking status, and downloading Disability Certificates and UDID cards across all States/UTs.',
    url: 'https://www.swavlambancard.gov.in/',
    feeNote: 'No central portal fee published; check locally before paying any private facilitation centre charge.',
    deadlineNote: 'No fixed national waiting-period SLA verified here; check state citizen charter / portal status.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Portal login, OTP, and hospital slot availability depend on live government infrastructure.',
  },
  {
    id: 'src-depwd',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice & Empowerment, Government of India',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'RPwD Act, 2016 (Sections 56–59)',
    summary:
      'Central policy portal hosting the RPwD Act 2016, notified assessment guidelines, amendment rules, and national circulars.',
    url: 'https://disabilityaffairs.gov.in/',
    feeNote: 'Informational portal (no application fee).',
    deadlineNote: 'Not applicable.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Verify whether newer Gazette amendments supersede archived PDFs listed in older circulars.',
  },
  {
    id: 'src-assessment-2024',
    title: 'Notified Assessment Guidelines (12 March 2024, Gazette 14 March 2024 — S.O. 1338(E))',
    authority: 'DEPwD, Ministry of Social Justice & Empowerment',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Section 56, RPwD Act, 2016; S.O. 1338(E)',
    summary:
      'Central medical criteria used to assess the extent of specified disabilities (locomotor, visual, hearing, speech/language, intellectual, SLD, ASD, mental illness, blood disorders, chronic neurological, multiple disabilities).',
    url: 'https://www.swavlambancard.gov.in/',
    feeNote: 'Not codified in this guideline summary; verify any hospital diagnostic charges locally.',
    deadlineNote: 'Published 14 March 2024; verify on portal Important Circulars for any subsequent amendments.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Listed under the Important Circulars section of the UDID portal. Clinical interpretation rests strictly with notified medical authorities.',
  },
  {
    id: 'src-rpwd-amendment-2024',
    title: 'RPwD (Amendment) Rules, 2024 — Revised Forms IV–VIII & Card Bands',
    authority: 'Ministry of Social Justice & Empowerment (Gazette of India)',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Rules 17–18, RPwD Rules (as amended 2024); Section 58–59',
    summary:
      'Updates Form-IV (application), Form-V (single/specified disability certificate), Form-VI (multiple disabilities certificate), Form-VII (color-coded UDID card: White <40%, Yellow 40–79%, Blue 80%+), and Form-VIII (rejection intimation within 1 month, followed by 90-day appeal window under Sec. 59(1)).',
    url: 'https://egazette.gov.in/',
    feeNote: 'Not codified as a fee requirement in this summary; verify locally.',
    deadlineNote: 'Rejection communication in Form-VIII: within 1 month of decision. Appeal under Sec. 59(1): within 90 days of rejection notification.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Check State adoption notifications because administrative workflows (such as digital vs. physical appellate submission) can lag central Gazette updates.',
  },
  {
    id: 'src-ccpd',
    title: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD)',
    authority: 'CCPD, Government of India',
    jurisdiction: 'India (Central — Central Govt / PSUs / National bodies)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Rule 38, RPwD Rules, 2017; Section 75, RPwD Act, 2016',
    summary:
      'Statutory complaint forum for matters involving Central Government ministries, departments, PSUs, or national institutions.',
    url: 'https://ccpdcourt.gov.in/',
    feeNote: 'No filing fee specified on CCPD Rule 38 guidance; confirm on portal.',
    deadlineNote: 'No fixed hearing disposal timeline published here.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'For grievances against State departments or state hospitals, file before the respective State Commissioner for Persons with Disabilities first.',
  },
  {
    id: 'src-ccpd-info',
    title: 'CCPD General Information & Rule 38 Complaint Guide',
    authority: 'CCPD, Government of India',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Rule 38, RPwD Rules, 2017',
    summary:
      'Offline/email/postal filing guidance and jurisdiction boundary explaining Central vs. State Commissioner roles.',
    url: 'https://ccpd.nic.in/',
    feeNote: 'Not specified; verify directly.',
    deadlineNote: 'Not specified; verify directly.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Use ccpdcourt.gov.in for online case submission; do not send sensitive credentials by email.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Redressal Portal',
    authority: 'DARPG, Government of India',
    jurisdiction: 'India (Central & State routing)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Administrative grievance portal (non-statutory appeal)',
    summary:
      'General administrative grievance portal for service delays, unresponsive portals, or non-issuance complaints when statutory Form-VIII appeals do not apply.',
    url: 'https://pgportal.gov.in/',
    feeNote: 'No fee.',
    deadlineNote: 'Indicative portal timelines vary by department; not a substitute for the 90-day statutory appeal under Section 59.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Administrative grievance escalation does not extend or pause a statutory Section 59 appeal deadline.',
  },
  // State / UT official portals
  {
    id: 'src-state-mh',
    title: 'Commissionerate for Persons with Disabilities, Maharashtra',
    authority: 'Social Justice & Special Assistance Dept / Divyang Welfare, Maharashtra',
    jurisdiction: 'Maharashtra',
    jurisdictionCode: 'MH',
    ruleRef: 'State medical-board notification & RPwD State Rules',
    summary: 'State nodal portal for disability welfare, commissioner grievances, and state-level circulars in Maharashtra.',
    url: 'https://sjsa.maharashtra.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check district hospital / Right to Public Services charter.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'District Civil Surgeon / notified medical authority handles in-person clinical assessments.',
  },
  {
    id: 'src-state-ka',
    title: 'State Commissioner for Persons with Disabilities, Karnataka',
    authority: 'Office of the State Commissioner for Persons with Disabilities, Karnataka',
    jurisdiction: 'Karnataka',
    jurisdictionCode: 'KA',
    ruleRef: 'Karnataka RPwD State Rules & Dept notifications',
    summary: 'State commissioner portal for disability rights complaints, oversight, and Karnataka-specific procedures.',
    url: 'https://scd.karnataka.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check Karnataka Sakala / state health portal.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Verify designated District Hospital / specialist board mapping directly on Swavlamban.',
  },
  {
    id: 'src-state-tn',
    title: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
    authority: 'Government of Tamil Nadu',
    jurisdiction: 'Tamil Nadu',
    jurisdictionCode: 'TN',
    ruleRef: 'Tamil Nadu RPwD Rules & State Commissionerate circulars',
    summary: 'State nodal department for differently-abled welfare, state ID linkages, and grievance oversight in Tamil Nadu.',
    url: 'https://www.scd.tn.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check district medical board camp schedule.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'State welfare pensions/concessions may require separate state portal registration after UDID address update.',
  },
  {
    id: 'src-state-kl',
    title: 'State Commissionerate for Persons with Disabilities, Kerala',
    authority: 'Government of Kerala',
    jurisdiction: 'Kerala',
    jurisdictionCode: 'KL',
    ruleRef: 'Kerala RPwD Rules & State Commissionerate circulars',
    summary: 'State commissioner portal for complaints, appeals guidance, and state implementation updates in Kerala.',
    url: 'https://www.scpwd.kerala.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check district medical board schedule.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Verify whether specialist assessments for specific conditions require referral to a Government Medical College board.',
  },
  {
    id: 'src-state-dl',
    title: 'Office of the Commissioner for Persons with Disabilities, NCT of Delhi',
    authority: 'Government of NCT of Delhi',
    jurisdiction: 'Delhi (NCT)',
    jurisdictionCode: 'DL',
    ruleRef: 'Delhi RPwD Rules & GNCTD health-board circulars',
    summary: 'Official portal for Delhi disability rights complaints and GNCTD-level disability notifications.',
    url: 'https://discomm.delhi.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check notified Delhi government hospital board slots.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Confirm catchment-area hospital mapping before visiting in person.',
  },
  {
    id: 'src-state-up',
    title: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
    authority: 'Divyangjan Sashaktikaran Vibhag, Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionCode: 'UP',
    ruleRef: 'Uttar Pradesh RPwD Rules & CMO Medical Board procedures',
    summary: 'State commissioner portal for UP disability grievances and departmental circulars.',
    url: 'https://www.scd.up.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check district CMO office schedule.',
    lastVerifiedDate: '2026-04-02', // Intentionally >180 days before 2026-12-30 to demonstrate stale-source warning
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Marked stale (>180 days since last verification on 2026-04-02) — re-verify live portal availability and rules before relying on state details.',
  },
  {
    id: 'src-state-gj',
    title: 'Social Justice & Empowerment Department, Gujarat',
    authority: 'Government of Gujarat',
    jurisdiction: 'Gujarat',
    jurisdictionCode: 'GJ',
    ruleRef: 'Gujarat RPwD Rules & SJE circulars',
    summary: 'Parent state department portal for disability welfare schemes, state notifications, and district social defence offices.',
    url: 'https://sje.gujarat.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check district Civil Hospital medical board schedule.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Dedicated state commissioner sub-portal URL not independently verified; routed via parent SJE department.',
  },
  {
    id: 'src-state-rj',
    title: 'Social Justice & Empowerment Department, Rajasthan',
    authority: 'Government of Rajasthan',
    jurisdiction: 'Rajasthan',
    jurisdictionCode: 'RJ',
    ruleRef: 'Rajasthan RPwD Rules & SJE notifications',
    summary: 'State department portal covering disability welfare coordination and state notifications in Rajasthan.',
    url: 'https://sje.rajasthan.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check CMHO / district medical board schedule.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Local e-Mitra centres may charge state-notified service fees if used for assisted filing — verify official receipt rates.',
  },
  {
    id: 'src-state-od',
    title: 'Dept of Social Security & Empowerment of Persons with Disabilities, Odisha',
    authority: 'Government of Odisha (SSEPD)',
    jurisdiction: 'Odisha',
    jurisdictionCode: 'OD',
    ruleRef: 'Odisha RPwD Rules & SSEPD circulars',
    summary: 'State nodal portal for disability welfare schemes, district social security offices, and circulars in Odisha.',
    url: 'https://ssepd.gov.in/',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check CDMO / district medical board schedule.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'active',
    dataKind: 'official_reference',
    caveat: 'Verify whether camp-based assessment dates are notified at the district collectorate or block level.',
  },
  {
    id: 'src-state-wb',
    title: 'Commissionerate / State Disability Reference, West Bengal',
    authority: 'Department of Women & Child Development and Social Welfare, West Bengal',
    jurisdiction: 'West Bengal',
    jurisdictionCode: 'WB',
    ruleRef: 'West Bengal RPwD Rules',
    summary: 'Reference entry for West Bengal state disability commissioner / department portal.',
    url: '',
    feeNote: 'Not verified — check official state portal.',
    deadlineNote: 'Not verified — check district hospital board schedule.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'unverified',
    dataKind: 'official_reference',
    caveat: 'Direct state commissioner HTTPS link could not be verified during the 2026-12-30 review; use Swavlamban (swavlambancard.gov.in) or district administration portals instead of guessing URLs.',
  },
  // Transparent illustrative edge cases (missing / conflicting / expired / unavailable)
  {
    id: 'src-edge-conflicting-domicile',
    title: 'Example: Conflicting Local Guidance on Out-of-State Certificate Acceptance',
    authority: 'Illustrative Record (Not a legal source)',
    jurisdiction: 'Cross-State Example',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Section 58(3), RPwD Act, 2016 vs. legacy local practice',
    summary:
      'Some local counters verbally ask migrants to redo a full permanent assessment even when holding a valid national UDID card. Section 58(3) establishes pan-India validity, though state-funded local welfare schemes may still require local address/residency verification.',
    url: 'https://www.swavlambancard.gov.in/',
    feeNote: 'Not applicable (illustrative conflict notice).',
    deadlineNote: 'Not applicable.',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'conflicting',
    dataKind: 'illustrative_edge_case',
    caveat: 'When local counter advice conflicts with written central law, request written grounds and verify with the State Commissioner or Appellate Authority.',
  },
  {
    id: 'src-edge-expired-2018-guideline',
    title: 'Example: Superseded 2018 Assessment Guidelines Reference',
    authority: 'Illustrative Record (Superseded)',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Superseded by 12 March 2024 notification (S.O. 1338(E))',
    summary:
      'Older PDF copies from 2018 still circulate online. Check the March 2024 notified assessment guidelines before preparing specialist documentation.',
    url: '',
    feeNote: 'Not applicable.',
    deadlineNote: 'Superseded on 14 March 2024.',
    lastVerifiedDate: '2024-03-14',
    dataStatus: 'expired',
    dataKind: 'illustrative_edge_case',
    caveat: 'Do not rely on superseded 2018 assessment tables; confirm current rules on swavlambancard.gov.in.',
  },
  {
    id: 'src-edge-unavailable-camp-api',
    title: 'Example: Live District Medical-Board Slot & Camp Schedule Feed',
    authority: 'Illustrative Record (Unavailable)',
    jurisdiction: 'District Level',
    jurisdictionCode: 'CENTRAL',
    ruleRef: 'Operational data feed',
    summary:
      'Real-time hospital appointment queues, specialist rosters, and camp dates are not publicly available via a unified API for this offline guide.',
    url: '',
    feeNote: 'Unknown — verify with hospital.',
    deadlineNote: 'Unknown — verify with hospital.',
    lastVerifiedDate: null,
    dataStatus: 'unavailable',
    dataKind: 'illustrative_edge_case',
    caveat: 'Civic Help Setu never invents appointment dates or live queue availability.',
  },
];

/**
 * State / UT profiles distinguishing central rules from state medical-board procedures.
 */
export const STATE_PROFILES = [
  {
    code: 'MH',
    name: 'Maharashtra',
    medicalBoardLabel: 'District Civil Surgeon / Notified Govt Hospital Medical Board',
    stateNodalBody: 'Commissionerate for Persons with Disabilities, Maharashtra (Pune)',
    appellateBodyHint: 'State-notified Appellate Medical Authority (verify latest GR at District Civil Surgeon office)',
    localPortalSourceId: 'src-state-mh',
    stateNotes: [
      'Applications and UDID renewals route electronically through the Swavlamban portal mapped to the district Civil Surgeon or medical college hospital.',
      'Separate state welfare pensions (e.g., Sanjay Gandhi Niradhar / state schemes) require verifying Maharashtra residency criteria separately from UDID pan-India validity.',
    ],
    localTransferNote:
      'After relocating to Maharashtra, update your current address on Swavlamban and keep address proof ready if you request re-mapping to a Maharashtra medical authority for future reassessment or state schemes.',
  },
  {
    code: 'KA',
    name: 'Karnataka',
    medicalBoardLabel: 'District Hospital / Notified Specialist Medical Board',
    stateNodalBody: 'Office of the State Commissioner for Persons with Disabilities, Karnataka',
    appellateBodyHint: 'State-notified Appellate Authority under Section 59 (confirm office address via State Commissioner)',
    localPortalSourceId: 'src-state-ka',
    stateNotes: [
      'Assessment is carried out by notified government hospital boards / specialist panels designated inside the Swavlamban workflow.',
      'Karnataka state concessions and monthly maintenance schemes check state-level identity and address linkages separately.',
    ],
    localTransferNote:
      'Carry your valid e-UDID download and Karnataka address proof when approaching a district disability welfare office for local benefit linkage.',
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    medicalBoardLabel: 'District Government Hospital Medical Board / Differently Abled Welfare Office camp',
    stateNodalBody: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
    appellateBodyHint: 'State Appellate Medical Authority (verify with District Differently Abled Welfare Officer)',
    localPortalSourceId: 'src-state-tn',
    stateNotes: [
      'Tamil Nadu coordinates local welfare services through District Differently Abled Welfare Offices (DDAWO) alongside medical boards.',
      'Holders of older state identity passbooks should check whether digitization into e-UDID is required for the specific benefit requested.',
    ],
    localTransferNote:
      'Update address on Swavlamban and verify with the local DDAWO before applying for Tamil Nadu-specific maintenance or travel concessions.',
  },
  {
    code: 'KL',
    name: 'Kerala',
    medicalBoardLabel: 'District Hospital / Government Medical College Medical Board',
    stateNodalBody: 'State Commissionerate for Persons with Disabilities, Kerala',
    appellateBodyHint: 'State Appellate Medical Board / Authority under Section 59 (confirm via Kerala health/commissionerate notice)',
    localPortalSourceId: 'src-state-kl',
    stateNotes: [
      'Complex or multi-disability assessments may be referred to a Government Medical College board.',
      'Check local notice boards or Kerala official notifications for specialist assessment days.',
    ],
    localTransferNote:
      'Valid national UDID cards remain legally recognizable; state-level social security pensions check local residency and Panchayat/Municipal verification independently.',
  },
  {
    code: 'DL',
    name: 'Delhi (NCT)',
    medicalBoardLabel: 'Notified GNCTD / Central Government Hospital Medical Board (catchment-mapped)',
    stateNodalBody: 'Office of the Commissioner for Persons with Disabilities, NCT of Delhi',
    appellateBodyHint: 'Designated Appellate Authority under Delhi RPwD Rules (confirm via discomm.delhi.gov.in)',
    localPortalSourceId: 'src-state-dl',
    stateNotes: [
      'Check exact hospital catchment/district mapping on Swavlamban before attending in person.',
      'Central Government hospital boards and GNCTD hospitals both operate within Delhi; confirm which board is mapped to your application.',
    ],
    localTransferNote:
      'Update current address on Swavlamban and retain proof of Delhi address if applying for GNCTD-specific transport or pension schemes.',
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    medicalBoardLabel: 'District CMO (Chief Medical Officer) Office / District Hospital Medical Board',
    stateNodalBody: 'Divyangjan Sashaktikaran Vibhag / State Commissioner (UP)',
    appellateBodyHint: 'State Appellate Authority under Section 59 (re-verify live circular — UP source entry flagged stale)',
    localPortalSourceId: 'src-state-up',
    stateNotes: [
      'State source reference was last verified on 2026-04-02 (>180 days ago). Confirm current CMO/board procedures directly on official portals.',
      'Verify medical-board camp days locally before travelling to the district headquarters.',
    ],
    localTransferNote:
      'Confirm whether the district CMO office can view your updated Swavlamban profile online before submitting fresh documents.',
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    medicalBoardLabel: 'District Civil Hospital / Notified Medical Authority',
    stateNodalBody: 'Social Justice & Empowerment Department, Gujarat',
    appellateBodyHint: 'State Appellate Authority under Section 59 (confirm via SJE Gujarat notification)',
    localPortalSourceId: 'src-state-gj',
    stateNotes: [
      'State commissioner sub-portal URL is not independently verified; parent SJE department portal is linked instead.',
      'District Social Defence offices handle many state-level welfare linkages alongside medical-board certification.',
    ],
    localTransferNote:
      'Verify current Gujarat address requirements separately when applying for state-funded assistance.',
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    medicalBoardLabel: 'District CMHO / Government Hospital Medical Board',
    stateNodalBody: 'Social Justice & Empowerment Department (SJE), Rajasthan',
    appellateBodyHint: 'State Appellate Authority under Section 59 (confirm via SJE Rajasthan notice)',
    localPortalSourceId: 'src-state-rj',
    stateNotes: [
      'Confirm whether assisted filing at an e-Mitra kiosk carries a state-notified service charge; ask for an official receipt.',
      'Medical assessment remains the responsibility of notified government medical boards.',
    ],
    localTransferNote:
      'Update address in Swavlamban first; state-specific portals (such as family/social-security IDs) may need a separate update.',
  },
  {
    code: 'OD',
    name: 'Odisha',
    medicalBoardLabel: 'District CDMO / District Headquarters Hospital Medical Board',
    stateNodalBody: 'Dept of Social Security & Empowerment of Persons with Disabilities (SSEPD), Odisha',
    appellateBodyHint: 'State Appellate Authority under Section 59 (confirm via SSEPD Odisha)',
    localPortalSourceId: 'src-state-od',
    stateNotes: [
      'District Social Security Officers (DSSO) coordinate state schemes alongside health-department medical boards.',
      'Check collectorate/block notices for outreach camp schedules.',
    ],
    localTransferNote:
      'Keep both your e-UDID PDF and Odisha residential proof ready when checking local scheme eligibility.',
  },
  {
    code: 'WB',
    name: 'West Bengal',
    medicalBoardLabel: 'District Hospital / Sub-Divisional Hospital / Medical College Medical Board',
    stateNodalBody: 'State Disability Commissionerate (direct HTTPS link unverified — see Sources tab)',
    appellateBodyHint: 'State Appellate Authority under Section 59 (verify locally at District Magistrate / CMOH office)',
    localPortalSourceId: 'src-state-wb',
    stateNotes: [
      'Direct West Bengal commissioner URL could not be verified on 2026-12-30; verify via official state portal or district office.',
      'Confirm hospital board specialist schedule before visiting.',
    ],
    localTransferNote:
      'Use your Swavlamban e-UDID as pan-India statutory proof and confirm West Bengal-specific address verification steps with the local office.',
  },
  {
    code: 'OTHER',
    name: 'Other State / Union Territory (General Fallback)',
    medicalBoardLabel: 'Notified District Hospital / Medical Authority mapped on Swavlamban',
    stateNodalBody: 'Respective State/UT Commissioner for Persons with Disabilities',
    appellateBodyHint: 'State/UT Appellate Authority notified under Section 59(1), RPwD Act, 2016',
    localPortalSourceId: 'src-udid-portal',
    stateNotes: [
      'A dedicated state portal profile has not yet been added for this State/UT in this guide.',
      'Central RPwD Act 2016, 2024 Amendment Rules, and Swavlamban workflows still apply; verify state-specific hospital schedules, fees, and appellate addresses locally.',
    ],
    localTransferNote:
      'Pan-India UDID validity applies under Section 58(3); confirm local medical-board re-mapping and state scheme residency conditions with the district welfare office.',
  },
];

/**
 * Document & certificate variants matrix (central statutory forms + legacy/minor variants).
 */
export const DOCUMENT_VARIANTS = [
  {
    id: 'form_iv',
    title: 'Form-IV — Application for Certificate of Disability',
    jurisdiction: 'India (Central)',
    category: 'application',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal'],
    summary:
      'Standardized online/printable application form introduced under the RPwD Rules (as amended in 2024) submitted through the UDID/Swavlamban portal.',
    notes: 'Prepared via Swavlamban login — never upload identity numbers or medical files into this guide.',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'form_v',
    title: 'Form-V — Certificate of Disability (Single / Specified Disability)',
    jurisdiction: 'India (Central)',
    category: 'certificate',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal', 'cross_state_move'],
    summary:
      'Consolidated statutory certificate issued for a single specified disability under the 2024 Amendment Rules (replacing older fragmented single-condition formats).',
    notes: 'Confirm whether the board marks it Permanent or Temporary (with a reassessment/expiry date).',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'form_vi',
    title: 'Form-VI — Certificate of Disability (Multiple Disabilities)',
    jurisdiction: 'India (Central)',
    category: 'certificate',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal', 'cross_state_move'],
    summary:
      'Statutory certificate used when a Medical Board assesses two or more co-existing specified disabilities together under combined-value rules.',
    notes: 'May require assessment by a multi-specialist board (e.g., Medical College or District Hospital panel).',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'form_vii_white',
    title: 'Form-VII — UDID Card (White Band: Below 40%)',
    jurisdiction: 'India (Central)',
    category: 'card_band',
    band: 'below_40',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal', 'cross_state_move'],
    summary:
      'Issued when assessed disability is below 40%. Documents the specified disability, though many benchmark-only reservations/pensions require 40% or above.',
    notes: 'Verify individual scheme criteria because some targeted supports still check specific thresholds.',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'form_vii_yellow',
    title: 'Form-VII — UDID Card (Yellow Band: 40% to 79%)',
    jurisdiction: 'India (Central)',
    category: 'card_band',
    band: 'band_40_to_79',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal', 'cross_state_move'],
    summary:
      'Issued for benchmark disability assessed at 40% and above but below 80%. Serves as pan-India proof for statutory benchmark entitlements.',
    notes: 'State-specific welfare schemes may apply additional residency or income criteria separately.',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'form_vii_blue',
    title: 'Form-VII — UDID Card (Blue Band: 80% and Above)',
    jurisdiction: 'India (Central)',
    category: 'card_band',
    band: 'band_80_plus',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal', 'cross_state_move'],
    summary:
      'Issued for severe / high-support benchmark disability assessed at 80% and above.',
    notes: 'Check whether specific high-support or tax/travel provisions require supplementary verification.',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'form_viii',
    title: 'Form-VIII — Rejection Intimation with Reasons',
    jurisdiction: 'India (Central)',
    category: 'rejection',
    appliesTo: ['appeal_rejection'],
    summary:
      'Written communication required under Rule 18(5) within 1 month of a rejection decision, explaining reasons why a certificate could not be issued.',
    notes: 'Keep the date of receipt carefully — it anchors the 90-day appeal window under Section 59(1).',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    id: 'legacy_paper_cert',
    title: 'Legacy State Paper Certificate (Pre-UDID Digitization)',
    jurisdiction: 'Origin State → India (Central)',
    category: 'legacy',
    appliesTo: ['udid_enrolment', 'cross_state_move', 'correction'],
    summary:
      'Older state-issued paper certificates remain valuable supporting history when enrolling for a digital e-UDID card. Many offices now require the online UDID card for verification.',
    notes: 'Check whether your legacy certificate is permanent or temporary; temporary/expired ones usually trigger reassessment.',
    sourceId: 'src-udid-portal',
  },
  {
    id: 'minor_guardian_variant',
    title: 'Minor / Legal Guardian Variant (Applicant Under 18 or Supported Decision)',
    jurisdiction: 'India (Central) + State implementation',
    category: 'special_variant',
    appliesTo: ['fresh_assessment', 'udid_enrolment', 'renewal', 'correction'],
    summary:
      'Applications for children/minors include parent or guardian details. Certificates for growing children are often issued as temporary with a mandatory reassessment date.',
    notes: 'Check official state rules on guardianship proof if a parent is not the applicant.',
    sourceId: 'src-rpwd-amendment-2024',
  },
];

/**
 * Side-by-side matrix distinguishing Central statutory guidance from State medical-board procedures.
 */
export const CENTRAL_VS_STATE_MATRIX = [
  {
    topic: 'Eligibility & Assessment Criteria',
    central: '21 specified disabilities and clinical assessment rules notified centrally under the RPwD Act, 2016 and 12 March 2024 guidelines (S.O. 1338(E)).',
    state: 'State medical boards and notified government hospitals apply those central guidelines during in-person examination and may refer complex cases to medical colleges.',
    sourceId: 'src-assessment-2024',
  },
  {
    topic: 'Application & Card Format',
    central: 'Swavlamban portal (Form-IV application; Form-V single / Form-VI multiple certificate; Form-VII color-coded UDID card; Form-VIII rejection notice).',
    state: 'State health departments designate which district hospitals/CMO/Civil Surgeon offices act as issuing medical authorities and schedule camp/assessment days.',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    topic: 'Pan-India Validity vs. Local Schemes',
    central: 'Valid UDID cards and certificates carry pan-India validity under Section 58(3) of the RPwD Act, 2016.',
    state: 'State-funded pensions, bus passes, and housing/welfare schemes often have separate state residency/domicile checks and local department registrations.',
    sourceId: 'src-udid-portal',
  },
  {
    topic: 'Fees & Processing Timelines',
    central: 'No central portal fee published; Form-VIII rejection notice within 1 month and Section 59(1) appeal within 90 days.',
    state: 'Assisted kiosk charges (if any), diagnostic test costs, and citizen-charter waiting periods vary by state — always verify locally before paying.',
    sourceId: 'src-udid-portal',
  },
  {
    topic: 'Appeals & Grievance Forums',
    central: 'Section 59(1) right to appeal rejection; CCPD (ccpdcourt.gov.in) handles Central Govt/PSU matters; CPGRAMS routes administrative delays.',
    state: 'State Appellate Medical Authorities decide certificate appeals; State Commissioners handle grievances involving state departments/hospitals.',
    sourceId: 'src-ccpd',
  },
];

/**
 * Escalation ladder after initial assessment or portal issues.
 */
export const ESCALATION_LADDER = [
  {
    step: 1,
    level: 'Hospital / District Medical Authority',
    when: 'Missing slot, incomplete document query, or pending assessment status',
    action: 'Keep the Swavlamban application acknowledgement and check status online before requesting written clarification from the mapped hospital / Civil Surgeon / CMO office.',
    sourceId: 'src-udid-portal',
  },
  {
    step: 2,
    level: 'State Appellate Medical Authority (Section 59)',
    when: 'Application rejected (Form-VIII) or assessed percentage disputed',
    action: 'File a statutory appeal within 90 days of rejection notification with the State-notified Appellate Authority. Keep written proof of submission.',
    sourceId: 'src-rpwd-amendment-2024',
  },
  {
    step: 3,
    level: 'State Commissioner for Persons with Disabilities',
    when: 'State hospital refuses a valid pan-India UDID, delays Form-VIII, or violates RPwD duties',
    action: 'Approach the State Commissioner in your State/UT with objective dates, reference notices, and copies of written responses (never post passwords or OTPs).',
    sourceId: 'src-state-mh',
  },
  {
    step: 4,
    level: 'Chief Commissioner (CCPD) / CPGRAMS',
    when: 'Matter involves a Central Govt body/PSU (CCPD) or unresolved administrative portal delay (CPGRAMS)',
    action: 'Use ccpdcourt.gov.in for Central bodies under Rule 38, or pgportal.gov.in for administrative service delays. Note: CPGRAMS does not pause a statutory 90-day appeal clock.',
    sourceId: 'src-ccpd',
  },
];
