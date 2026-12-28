/**
 * @file catalog.js
 * @description Source-grounded catalog for the Cross-State Civic Service
 * Eligibility Rules and Jurisdiction Engine (#7339).
 *
 * Every official portal URL in this file is drawn strictly from HTTPS .gov.in
 * or .nic.in sources already documented in this repository:
 *  - src/data/issue2490PmVishwakarmaEligibilityData.js
 *  - src/data/eligibilityPolicyOfficialRuleSets.js
 *  - src/features/lokAdalatSettlementGuide/catalog.js
 *  - src/features/serviceDeliveryGuaranteeGuide/catalog.js
 *  - src/data/aadhaarGuideData.js, busPassNavigatorData.js,
 *    communityHallDisputeData.js, cemeteryNavigatorData.js
 *
 * Honesty policy:
 *  - Fees and statutory deadlines that have not been extracted from a primary
 *    notified schedule are explicitly set to `value: null` with status
 *    `'missing'` or `'unavailable'`. Never invent numeric fees or dates.
 *  - Where official documents disagree (e.g., PM Vishwakarma self-registration
 *    vs CSC-only enrolment), both claims are preserved with status `'conflicting'`.
 *  - No live portal integration is implied.
 */

export const CATALOG_META = Object.freeze({
  version: '2026.12.1',
  referenceDate: '2026-12-28',
  staleThresholdDays: 180,
  issueRef: '#7339',
});

/**
 * Reusable applicant categories across civic services.
 */
export const APPLICANT_CATEGORIES = Object.freeze([
  { id: 'general', label: 'General Resident / Applicant' },
  { id: 'artisan_unorganised', label: 'Traditional Artisan (Unorganised Sector)' },
  { id: 'senior_citizen', label: 'Senior Citizen' },
  { id: 'woman_applicant', label: 'Woman Applicant' },
  { id: 'pwd_applicant', label: 'Person with Disability (PwD)' },
  { id: 'economically_weaker', label: 'Economically Weaker / Low-Income Household' },
]);

/**
 * Verified administrative jurisdiction directory for cascading UI routing.
 * Derived from official portals documented in this repository.
 */
export const JURISDICTION_DIRECTORY = Object.freeze([
  {
    state: 'Maharashtra',
    districts: [
      {
        district: 'Pune',
        municipalities: ['Pune Municipal Corporation (PMC)'],
      },
      {
        district: 'Mumbai City',
        municipalities: ['Brihanmumbai Municipal Corporation (BMC)'],
      },
    ],
  },
  {
    state: 'Karnataka',
    districts: [
      {
        district: 'Bengaluru Urban',
        municipalities: ['Bruhat Bengaluru Mahanagara Palike (BBMP)'],
      },
    ],
  },
  {
    state: 'Delhi',
    districts: [
      {
        district: 'New Delhi',
        municipalities: ['Municipal Corporation of Delhi (MCD)'],
      },
    ],
  },
  {
    state: 'Tamil Nadu',
    districts: [
      {
        district: 'Chennai',
        municipalities: ['Greater Chennai Corporation (GCC)'],
      },
    ],
  },
]);

/**
 * Official source registry. Every rule, criterion, fee, deadline, authority,
 * portal link, and document checklist item references an id here.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_pmv_guidelines',
    title: 'PM Vishwakarma Guidelines for Implementation (PDF)',
    authority: 'Ministry of Micro, Small and Medium Enterprises (MSME)',
    url: 'https://pmvishwakarma.gov.in/cdn/MiscFiles/eng_v30.0_PM_Vishwakarma_Guidelines_final.pdf',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: '2026-12-07',
    effectiveTo: null,
    lastVerifiedAt: '2026-12-07',
    status: 'verified',
    locator: 'Para 1.6, 2.3, 4, 5.1.3, 8.3',
    note: 'Primary guidelines PDF read on 2026-12-07; scheme period stated as "up to 2027-28" without a printed notification start date.',
  },
  {
    id: 'src_pmv_pib_2026',
    title: 'PIB Backgrounder on PM Vishwakarma Enrolment Channel (2026)',
    authority: 'Press Information Bureau, Government of India',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310717&reg=48&lang=2',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: '2026-09-16',
    effectiveTo: null,
    lastVerifiedAt: '2026-12-07',
    status: 'conflicting',
    locator: 'PIB Release PRID 2310717 (16 Sep 2026)',
    note: 'States enrolment is through Common Service Centres (CSCs) only, which conflicts with Guidelines Para 5.1.3 mentioning portal self-application.',
  },
  {
    id: 'src_pmv_portal',
    title: 'PM Vishwakarma Official Portal',
    authority: 'Ministry of Micro, Small and Medium Enterprises (MSME)',
    url: 'https://pmvishwakarma.gov.in/',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-07',
    status: 'verified',
    locator: 'Home / FAQ / Contact Us',
    note: 'Official portal for information and CSC/applicant routes. Civic Help Setu does not submit applications or display live window status.',
  },
  {
    id: 'src_cpgrams',
    title: 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
    authority: 'DARPG, Government of India',
    url: 'https://pgportal.gov.in/',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-07',
    status: 'verified',
    locator: 'Portal home',
    note: 'Central grievance escalation portal for Union Ministry administrative delays.',
  },
  {
    id: 'src_nalsa_legalaid',
    title: 'NALSA Legal Aid Eligibility & Directory Portal',
    authority: 'National Legal Services Authority (NALSA)',
    url: 'https://nalsa.gov.in/legal-aid/',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    locator: 'Legal Services Authorities Act, 1987 — Section 12',
    note: 'Statutory legal-aid portal covering central/national guidance and category eligibility.',
  },
  {
    id: 'src_india_code',
    title: 'India Code — Digital Repository of Central Acts',
    authority: 'Legislative Department, Ministry of Law and Justice',
    url: 'https://www.indiacode.nic.in/',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-28',
    status: 'verified',
    locator: 'Legal Services Authorities Act, 1987',
    note: 'Official statutory text repository. Check for state amendments and notified rules.',
  },
  {
    id: 'src_mh_aaple_sarkar',
    title: 'Maharashtra Right to Public Services (Aaple Sarkar RTS Acts)',
    authority: 'Government of Maharashtra',
    url: 'https://aaplesarkar.mahaonline.gov.in/en/Home/RTSActs',
    jurisdictionLabel: 'Maharashtra (State)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-20',
    status: 'verified',
    locator: 'State RTS portal',
    note: 'Official Maharashtra RTS portal listing notified public service rules and appellate hierarchy.',
  },
  {
    id: 'src_mh_slsa',
    title: 'Maharashtra State Legal Services Authority',
    authority: 'Maharashtra State Legal Services Authority (MSLSA)',
    url: 'https://legalservices.maharashtra.gov.in/',
    jurisdictionLabel: 'Maharashtra (State)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-20',
    status: 'verified',
    locator: 'State authority portal',
    note: 'Official Maharashtra SLSA portal for district legal services and state income-threshold notifications.',
  },
  {
    id: 'src_pmc_portal',
    title: 'Pune Municipal Corporation (PMC) Official Portal',
    authority: 'Pune Municipal Corporation',
    url: 'https://pmc.gov.in/',
    jurisdictionLabel: 'PMC, Pune, Maharashtra',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-15',
    status: 'verified',
    locator: 'Municipal portal',
    note: 'Official PMC portal for local ward verification, citizen charters, and municipal service desks.',
  },
  {
    id: 'src_ka_seva_sindhu',
    title: 'Karnataka Seva Sindhu Citizen Portal',
    authority: 'Government of Karnataka',
    url: 'https://sevasindhu.karnataka.gov.in/',
    jurisdictionLabel: 'Karnataka (State)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-04-10',
    status: 'verified',
    locator: 'State citizen services portal',
    note: 'Older verification timestamp (>180 days from 2026-12-28) intentionally demonstrates stale-source detection.',
  },
  {
    id: 'src_ka_bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Portal',
    authority: 'BBMP, Bengaluru Urban',
    url: 'https://bbmp.gov.in/',
    jurisdictionLabel: 'BBMP, Bengaluru Urban, Karnataka',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-18',
    status: 'verified',
    locator: 'Municipal portal',
    note: 'Official BBMP portal for ward-level verification and grievance links.',
  },
  {
    id: 'src_ka_kslsa',
    title: 'Karnataka State Legal Services Authority (KSLSA)',
    authority: 'Karnataka State Legal Services Authority',
    url: 'https://kslsa.kar.nic.in/',
    jurisdictionLabel: 'Karnataka (State)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-18',
    status: 'verified',
    locator: 'State authority portal',
    note: 'Official Karnataka SLSA portal for district legal-aid referrals and state rules.',
  },
  {
    id: 'src_dl_edistrict',
    title: 'e-District Delhi Citizen Services Portal',
    authority: 'Government of NCT of Delhi',
    url: 'https://edistrict.delhigovt.nic.in/',
    jurisdictionLabel: 'Delhi (UT)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-10',
    status: 'verified',
    locator: 'State/UT citizen services portal',
    note: 'Official e-District portal for NCT of Delhi citizen certificates and schedules.',
  },
  {
    id: 'src_dl_mcd',
    title: 'Municipal Corporation of Delhi (MCD) Portal',
    authority: 'Municipal Corporation of Delhi',
    url: 'https://mcdonline.nic.in/',
    jurisdictionLabel: 'MCD, New Delhi, Delhi',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-10',
    status: 'verified',
    locator: 'Municipal portal',
    note: 'Official MCD citizen portal for local licences and zonal desks.',
  },
  {
    id: 'src_dl_dslsa',
    title: 'Delhi State Legal Services Authority Directory',
    authority: 'Delhi State Legal Services Authority (DSLSA)',
    url: 'https://delhi.nalsa.gov.in/directory/',
    jurisdictionLabel: 'Delhi (UT)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-10',
    status: 'verified',
    locator: 'Directory page',
    note: 'Official directory of Delhi district legal services offices.',
  },
  {
    id: 'src_tn_esevai',
    title: 'Tamil Nadu e-Sevai Portal',
    authority: 'Tamil Nadu e-Governance Agency (TNeGA)',
    url: 'https://www.tnesevai.tn.gov.in/',
    jurisdictionLabel: 'Tamil Nadu (State)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-12',
    status: 'verified',
    locator: 'State citizen service portal',
    note: 'Official Tamil Nadu e-Sevai portal for notified citizen services.',
  },
  {
    id: 'src_tn_gcc',
    title: 'Greater Chennai Corporation (GCC) Citizen Services',
    authority: 'Greater Chennai Corporation',
    url: 'https://chennaicorporation.gov.in/gcc/citizen-services/',
    jurisdictionLabel: 'GCC, Chennai, Tamil Nadu',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-12',
    status: 'verified',
    locator: 'Citizen services index',
    note: 'Official GCC portal for Chennai zonal offices and municipal services.',
  },
  {
    id: 'src_national_services',
    title: 'National Government Services Portal',
    authority: 'National Informatics Centre (NIC), Government of India',
    url: 'https://services.india.gov.in/',
    jurisdictionLabel: 'National (All-India)',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-20',
    status: 'verified',
    locator: 'Central services directory',
    note: 'Official directory linking to state and central public services. Use to verify local notified schedules.',
  },
  {
    id: 'src_mh_legacy_notice',
    title: 'Legacy Notice Reference (Expired Window Example)',
    authority: 'Government of Maharashtra',
    url: 'https://aaplesarkar.maharashtra.gov.in/',
    jurisdictionLabel: 'Maharashtra (State)',
    effectiveFrom: '2024-01-01',
    effectiveTo: '2025-12-31',
    lastVerifiedAt: '2025-01-15',
    status: 'expired',
    locator: 'Archived window marker (no longer in effect)',
    note: 'Represents a superseded / expired rule window so the engine never silently applies outdated rules after effectiveTo.',
  },
  {
    id: 'src_future_schedule_placeholder',
    title: 'State Schedule Not Yet Indexed',
    authority: 'National Government Services Portal',
    url: 'https://services.india.gov.in/',
    jurisdictionLabel: 'State / Municipal schedule unverified',
    effectiveFrom: null,
    effectiveTo: null,
    lastVerifiedAt: '2026-12-20',
    status: 'unavailable',
    locator: 'Schedule not extracted locally',
    note: 'Specific fee or statutory timeline schedule has not been verified locally; check the official state/municipal portal directly.',
  },
]);

/**
 * Reusable civic service definitions with declarative question specs.
 */
export const CIVIC_SERVICES = Object.freeze([
  {
    id: 'pm-vishwakarma-registration',
    title: 'PM Vishwakarma Artisan Registration Eligibility',
    shortTitle: 'PM Vishwakarma',
    summary:
      'Checks published central registration conditions and routes verification to the appropriate State, District, and Municipal/ULB desk.',
    description:
      'Grounded in PM Vishwakarma Guidelines PDF (Para 2.3, 4, 5.1.3, 8.3). Transparently flags the conflicting enrolment-channel guidance (CSC vs portal self-application) and unannounced application window.',
    fieldSpecs: [
      {
        field: 'age',
        kind: 'number',
        min: 0,
        max: 120,
        label: 'Applicant age (completed years)',
        help: 'Guidelines Para 4 (ii) set a minimum age of 18 years on the date of registration.',
      },
      {
        field: 'listedTraditionalTrade',
        kind: 'boolean',
        label: 'Works with hands and tools in one of the 18 listed traditional trades?',
        help: 'Includes carpenter, blacksmith, potter, sculptor, mason, weaver, tailor, cobbler, and other trades listed in Para 2.3.',
      },
      {
        field: 'selfEmployedUnorganised',
        kind: 'boolean',
        label: 'Self-employed in the unorganised sector?',
        help: 'Guidelines require working on a self-employment basis in the unorganised sector.',
      },
      {
        field: 'priorSimilarLoanStatus',
        kind: 'choice',
        label: 'Similar credit-based loan in the last 5 years',
        help: 'Loans under PMEGP, PM SVANidhi, MUDRA, or similar schemes.',
        options: [
          { value: 'none', label: 'No such loan in last 5 years' },
          { value: 'mudra_svanidhi_repaid', label: 'MUDRA or PM SVANidhi loan, fully repaid' },
          { value: 'outstanding_or_other', label: 'Outstanding loan or non-exempt scheme loan' },
        ],
      },
      {
        field: 'anotherFamilyMemberRegistered',
        kind: 'boolean',
        label: 'Has another member of your nuclear family already registered?',
        help: 'One member per family (husband, wife, and unmarried children) may register.',
      },
      {
        field: 'governmentServiceInFamily',
        kind: 'boolean',
        label: 'Is you or a family member in government service?',
        help: 'Families with a government-service member are excluded under Guidelines Para 4.',
      },
    ],
    evidenceLabels: {
      trade_work_proof: 'Proof of engagement in the listed traditional trade (as required by local verification)',
      bank_passbook_reference: 'Bank account readiness note (do NOT enter account numbers here)',
      disability_certificate_ref: 'Official PwD certificate readiness (verify at portal; do not upload here)',
    },
  },
  {
    id: 'free-legal-aid-eligibility',
    title: 'Free Legal Aid Screening & Authority Routing',
    shortTitle: 'Free Legal Aid',
    summary:
      'Informational screening under Legal Services Authorities Act, 1987 (Section 12) with State SLSA and District DLSA authority routing.',
    description:
      'Separates national statutory category eligibility from state-specific income thresholds (which vary by state notification and are intentionally left null where not extracted locally).',
    fieldSpecs: [
      {
        field: 'statutoryCategoryQualifies',
        kind: 'boolean',
        label: 'Do you fall under a Section 12 statutory category (e.g., woman, child, PwD, SC/ST, disaster victim, industrial workman, person in custody)?',
        help: 'Check Section 12 of the Legal Services Authorities Act, 1987 on India Code or NALSA.',
      },
      {
        field: 'annualIncomeKnown',
        kind: 'choice',
        label: 'Have you checked your State SLSA income threshold notification?',
        help: 'Income ceilings differ across states/UTs. Civic Help Setu does not assume a single figure.',
        options: [
          { value: 'below_state_limit', label: 'Confirmed below my State/UT notified limit' },
          { value: 'above_state_limit', label: 'Above my State/UT notified limit' },
          { value: 'not_checked', label: 'Not sure / not yet checked' },
        ],
      },
      {
        field: 'caseForum',
        kind: 'choice',
        label: 'Where is the dispute or legal need located?',
        help: 'Used to route between central/state/district legal services authorities.',
        options: [
          { value: 'district_or_prelitigation', label: 'District court or pre-litigation dispute' },
          { value: 'high_court', label: 'High Court matter' },
          { value: 'supreme_court', label: 'Supreme Court matter' },
        ],
      },
    ],
    evidenceLabels: {
      category_certificate_ref: 'Category eligibility supporting document (confirm exact requirement with DLSA/SLSA)',
      income_declaration_ref: 'Income affidavit/certificate (only if claiming under the state income ceiling)',
      dispute_summary_ref: 'Brief chronology of the dispute/notice (no sensitive IDs here)',
    },
  },
  {
    id: 'municipal-service-charter-check',
    title: 'Municipal Citizen Service & RTS Timeline Routing',
    shortTitle: 'Municipal / RTS Service',
    summary:
      'Routes local municipal citizen-service requests across State RTS/RTPS frameworks and Municipal Corporation portals without inventing fees or statutory deadlines.',
    description:
      'Shows how state-level RTS portals, municipal citizen charters, expired legacy rules, and stale portal verifications combine transparently.',
    fieldSpecs: [
      {
        field: 'withinMunicipalLimits',
        kind: 'boolean',
        label: 'Is the property, residence, or request located within the selected municipal corporation limits?',
        help: 'Requests outside municipal limits route to the relevant Gram Panchayat or Cantonment Board.',
      },
      {
        field: 'hasAcknowledgementSlip',
        kind: 'boolean',
        label: 'Do you already have a dated application acknowledgement slip from the official portal/counter?',
        help: 'Statutory RTS appeal deadlines generally anchor to the dated acknowledgement receipt (do not type the receipt number here).',
      },
      {
        field: 'serviceNotifiedUnderRts',
        kind: 'choice',
        label: 'Is this specific service notified under your State Right to Public Services (RTS/RTPS) Act?',
        help: 'Statutory timelines/penalties apply only when notified in the state schedule.',
        options: [
          { value: 'yes', label: 'Yes — listed in State RTS/RTPS schedule' },
          { value: 'no', label: 'No — covered only by administrative Citizen Charter' },
          { value: 'unsure', label: 'Unsure — need to verify official schedule' },
        ],
      },
    ],
    evidenceLabels: {
      acknowledgement_slip: 'Dated acknowledgement slip from official portal or counter (keep privately)',
      residence_proof_ref: 'Address/ward residency proof accepted by the local body',
      senior_age_proof_ref: 'Age proof for senior-citizen priority counter eligibility (if offered locally)',
    },
  },
]);

/**
 * Layered rules across National -> State -> District -> Municipality -> Applicant Category.
 */
export const RULE_LAYERS = Object.freeze([
  // =========================================================================
  // SERVICE 1: PM Vishwakarma Registration Eligibility
  // =========================================================================
  {
    id: 'pmv_national_base',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'national',
    title: 'PM Vishwakarma National Baseline Eligibility (MSME Guidelines)',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    effectiveFrom: '2026-12-07',
    effectiveTo: null,
    sourceId: 'src_pmv_guidelines',
    ruleSet: {
      id: 'pmv-national-core',
      service: 'pm-vishwakarma-registration',
      version: 1,
      effectiveFrom: '2026-12-07',
      title: 'PM Vishwakarma baseline eligibility',
      appealPath:
        'Grievances go to the District Implementation Committee (Guidelines Para 8.3 (xi)) or CPGRAMS (pgportal.gov.in). This tool is informational only.',
      evidenceLabels: {
        trade_work_proof: 'Proof of engagement in the listed traditional trade',
      },
      rule: {
        all: [
          { id: 'pmv_age_18', field: 'age', op: 'gte', value: 18, text: 'Applicant is at least 18 years old on the date of registration.' },
          { id: 'pmv_listed_trade', field: 'listedTraditionalTrade', op: 'eq', value: true, text: 'Works with hands and tools in one of the 18 listed traditional trades.' },
          { id: 'pmv_self_employed', field: 'selfEmployedUnorganised', op: 'eq', value: true, text: 'Self-employed in the unorganised sector.' },
          { id: 'pmv_prior_loan', field: 'priorSimilarLoanStatus', op: 'in', value: ['none', 'mudra_svanidhi_repaid'], text: 'No similar self-employment loan in the last 5 years (unless MUDRA/PM SVANidhi is fully repaid).' },
          { id: 'pmv_one_per_family', field: 'anotherFamilyMemberRegistered', op: 'eq', value: false, text: 'No other member of the nuclear family has already registered.' },
          { id: 'pmv_no_govt_service', field: 'governmentServiceInFamily', op: 'eq', value: false, text: 'No member of the family is in government service.' },
        ],
      },
    },
    criterionSources: {
      pmv_age_18: 'src_pmv_guidelines',
      pmv_listed_trade: 'src_pmv_guidelines',
      pmv_self_employed: 'src_pmv_guidelines',
      pmv_prior_loan: 'src_pmv_guidelines',
      pmv_one_per_family: 'src_pmv_guidelines',
      pmv_no_govt_service: 'src_pmv_guidelines',
    },
    fee: {
      value: 'No registration fee (borne by Government)',
      status: 'verified',
      sourceId: 'src_pmv_guidelines',
      note: 'Guidelines state enrolment, registration, certificate, and ID card costs are borne by the Government. Do not pay intermediaries.',
    },
    deadline: {
      value: null,
      status: 'missing',
      sourceId: 'src_pmv_guidelines',
      note: 'No dated application window was found in official notices read on 2026-12-07. Confirm whether registration is open at a CSC or official helpline.',
    },
    authority: {
      value: 'Ministry of MSME (nodal); verified via ULB/Gram Panchayat → District Committee → State Committee',
      status: 'verified',
      sourceId: 'src_pmv_guidelines',
      note: 'Three-tier verification structure specified in the implementation guidelines.',
    },
    portal: {
      value: 'https://pmvishwakarma.gov.in/',
      status: 'conflicting',
      sourceId: 'src_pmv_pib_2026',
      note: 'Enrolment channel guidance conflicts between two official documents; check locally before applying.',
      competingClaims: [
        {
          claim: 'Enrolment allowed through a CSC or by self-application on the official portal (Para 5.1.3).',
          sourceId: 'src_pmv_guidelines',
        },
        {
          claim: 'Applications are routed through Common Service Centres (CSCs) only (PIB release, 16 Sep 2026).',
          sourceId: 'src_pmv_pib_2026',
        },
      ],
    },
    evidenceChecklist: [
      {
        id: 'pmv_doc_trade',
        label: 'Local proof or confirmation of engagement in the listed traditional trade',
        required: true,
        sourceId: 'src_pmv_guidelines',
        appliesTo: 'National baseline',
      },
      {
        id: 'pmv_doc_bank_note',
        label: 'Active bank account ready for official verification (never enter account numbers in this app)',
        required: true,
        sourceId: 'src_pmv_portal',
        appliesTo: 'National baseline',
      },
    ],
    followUpSteps: [
      'Verify on pmvishwakarma.gov.in or a local CSC whether the registration window is currently open.',
      'Confirm whether self-registration or CSC-assisted enrolment is active in your district due to conflicting official wording.',
      'Keep supporting trade/residency proof ready for ULB/Gram Panchayat Stage-1 verification.',
    ],
  },
  {
    id: 'pmv_mh_state',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'state',
    title: 'Maharashtra State Screening & RTS Routing Overlay',
    jurisdiction: { level: 'state', states: ['Maharashtra'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_mh_aaple_sarkar',
    authority: {
      value: 'Maharashtra State Screening Committee (with State RTS information via Aaple Sarkar)',
      status: 'verified',
      sourceId: 'src_mh_aaple_sarkar',
      note: 'Stage-3 state oversight complements central MSME guidelines. Check Aaple Sarkar for Maharashtra-notified allied certificates.',
    },
    followUpSteps: [
      'If allied state certificates are requested during verification, consult Aaple Sarkar RTS Acts for notified timelines.',
    ],
  },
  {
    id: 'pmv_mh_pune_district',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'district',
    title: 'Pune District Implementation Committee Routing',
    jurisdiction: { level: 'district', states: ['Maharashtra'], districts: ['Pune'], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_pmv_guidelines',
    authority: {
      value: 'District Implementation Committee — Pune (Stage-2 verification & grievance desk)',
      status: 'verified',
      sourceId: 'src_pmv_guidelines',
      note: 'District-level Stage-2 verification authority per PM Vishwakarma Guidelines Para 8.3 (xi).',
    },
  },
  {
    id: 'pmv_mh_pune_pmc',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'municipality',
    title: 'Pune Municipal Corporation (PMC) Stage-1 ULB Verification Desk',
    jurisdiction: {
      level: 'municipality',
      states: ['Maharashtra'],
      districts: ['Pune'],
      municipality: 'Pune Municipal Corporation (PMC)',
    },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_pmc_portal',
    authority: {
      value: 'Pune Municipal Corporation (PMC) — Stage-1 Urban Local Body verification desk',
      status: 'verified',
      sourceId: 'src_pmc_portal',
      note: 'For urban applicants inside PMC limits, Stage-1 verification routes through the ULB ward desk.',
    },
    portal: {
      value: 'https://pmc.gov.in/',
      status: 'verified',
      sourceId: 'src_pmc_portal',
      note: 'Use PMC portal to locate the relevant ward office; enrolment itself remains governed by pmvishwakarma.gov.in.',
    },
    evidenceChecklist: [
      {
        id: 'pmv_pmc_ward_proof',
        label: 'PMC ward/address reference confirming residence inside municipal limits',
        required: false,
        sourceId: 'src_pmc_portal',
        appliesTo: 'PMC, Pune',
      },
    ],
  },
  {
    id: 'pmv_ka_state',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'state',
    title: 'Karnataka State Portal & Screening Context',
    jurisdiction: { level: 'state', states: ['Karnataka'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_ka_seva_sindhu',
    authority: {
      value: 'Karnataka State Screening Committee (verify allied state services on Seva Sindhu)',
      status: 'stale',
      sourceId: 'src_ka_seva_sindhu',
      note: 'Seva Sindhu portal record was last checked on 2026-04-10 (>180 days ago). Confirm current state notices before relying on it.',
    },
  },
  {
    id: 'pmv_ka_bbmp',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'municipality',
    title: 'BBMP Urban Local Body Stage-1 Verification',
    jurisdiction: {
      level: 'municipality',
      states: ['Karnataka'],
      districts: ['Bengaluru Urban'],
      municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_ka_bbmp',
    authority: {
      value: 'BBMP Ward Office — Stage-1 Urban Local Body verification desk',
      status: 'verified',
      sourceId: 'src_ka_bbmp',
      note: 'Confirm your local BBMP ward office on bbmp.gov.in for Stage-1 verification inquiries.',
    },
  },
  {
    id: 'pmv_cat_pwd',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'applicant_category',
    applicantCategory: 'pwd_applicant',
    title: 'Applicant Category Note — Persons with Disabilities (PwD)',
    effectiveFrom: '2026-12-07',
    effectiveTo: null,
    sourceId: 'src_pmv_portal',
    evidenceChecklist: [
      {
        id: 'pmv_pwd_note',
        label: 'Official disability certificate if requesting accessibility assistance or category-linked support at a CSC',
        required: false,
        sourceId: 'src_pmv_portal',
        appliesTo: 'PwD applicant',
      },
    ],
    followUpSteps: [
      'Confirm accessible counter or assisted CSC enrolment options using the official contact details on pmvishwakarma.gov.in.',
    ],
  },
  {
    id: 'pmv_mh_expired_legacy',
    serviceId: 'pm-vishwakarma-registration',
    scope: 'state',
    title: 'Archived Maharashtra Window Marker (Expired Example)',
    jurisdiction: { level: 'state', states: ['Maharashtra'], districts: [], localBody: '' },
    effectiveFrom: '2024-01-01',
    effectiveTo: '2025-12-31',
    sourceId: 'src_mh_legacy_notice',
    deadline: {
      value: '2025-12-31 (superseded historical window)',
      status: 'expired',
      sourceId: 'src_mh_legacy_notice',
      note: 'Expired historical record retained solely to demonstrate date-bounded rule filtering.',
    },
  },

  // =========================================================================
  // SERVICE 2: Free Legal Aid Screening & Authority Routing
  // =========================================================================
  {
    id: 'la_national_base',
    serviceId: 'free-legal-aid-eligibility',
    scope: 'national',
    title: 'Legal Services Authorities Act, 1987 — National Framework',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_nalsa_legalaid',
    ruleSet: {
      id: 'la-national-core',
      service: 'free-legal-aid-eligibility',
      version: 1,
      effectiveFrom: '2026-01-01',
      title: 'Free legal aid national screening',
      appealPath:
        'Approach the concerned DLSA / SLSA / NALSA office directly if you believe an eligibility screening is incorrect. Civic Help Setu cannot approve or deny legal aid.',
      evidenceLabels: {
        category_certificate_ref: 'Category supporting document',
      },
      rule: {
        any: [
          { id: 'la_statutory_cat', field: 'statutoryCategoryQualifies', op: 'eq', value: true, text: 'Applicant belongs to a statutory category listed under Section 12 of the Legal Services Authorities Act, 1987.' },
          { id: 'la_income_limit', field: 'annualIncomeKnown', op: 'eq', value: 'below_state_limit', text: 'Applicant confirms household income is below the notified State/UT SLSA threshold.' },
        ],
      },
    },
    criterionSources: {
      la_statutory_cat: 'src_india_code',
      la_income_limit: 'src_nalsa_legalaid',
    },
    fee: {
      value: null,
      status: 'missing',
      sourceId: 'src_nalsa_legalaid',
      note: 'Confirm exact applicable exemption/fee rules with the relevant DLSA/SLSA; Civic Help Setu does not assume fee waivers without the local authority notification.',
    },
    deadline: {
      value: null,
      status: 'unavailable',
      sourceId: 'src_nalsa_legalaid',
      note: 'Processing timelines depend on the specific court/authority docket and are not published as a uniform national figure here.',
    },
    authority: {
      value: 'NALSA / State Legal Services Authority (SLSA) / District Legal Services Authority (DLSA)',
      status: 'verified',
      sourceId: 'src_nalsa_legalaid',
      note: 'Tier depends on whether the matter is before a District Court, High Court, or Supreme Court.',
    },
    portal: {
      value: 'https://nalsa.gov.in/legal-aid/',
      status: 'verified',
      sourceId: 'src_nalsa_legalaid',
      note: 'Official NALSA legal-aid portal and authority directory.',
    },
    evidenceChecklist: [
      {
        id: 'la_doc_chronology',
        label: 'Plain chronology of the dispute/notice and hearing date (keep sensitive identifiers private)',
        required: true,
        sourceId: 'src_nalsa_legalaid',
        appliesTo: 'National baseline',
      },
    ],
    followUpSteps: [
      'Confirm the latest notified income threshold for your State/UT if applying outside a statutory category.',
      'Locate the exact DLSA, SLSA, or SCLSC desk matching your court forum.',
    ],
  },
  {
    id: 'la_mh_state',
    serviceId: 'free-legal-aid-eligibility',
    scope: 'state',
    title: 'Maharashtra SLSA Authority Routing',
    jurisdiction: { level: 'state', states: ['Maharashtra'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_mh_slsa',
    authority: {
      value: 'Maharashtra State Legal Services Authority (MSLSA) / concerned DLSA',
      status: 'verified',
      sourceId: 'src_mh_slsa',
      note: 'Consult MSLSA for Maharashtra-specific income ceiling notifications and High Court Legal Services Committee desks.',
    },
    portal: {
      value: 'https://legalservices.maharashtra.gov.in/',
      status: 'verified',
      sourceId: 'src_mh_slsa',
      note: 'Official Maharashtra SLSA website.',
    },
  },
  {
    id: 'la_ka_state',
    serviceId: 'free-legal-aid-eligibility',
    scope: 'state',
    title: 'Karnataka SLSA Authority Routing',
    jurisdiction: { level: 'state', states: ['Karnataka'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_ka_kslsa',
    authority: {
      value: 'Karnataka State Legal Services Authority (KSLSA) / concerned DLSA',
      status: 'verified',
      sourceId: 'src_ka_kslsa',
      note: 'Consult KSLSA for Karnataka-specific income threshold notifications and DLSA contacts.',
    },
    portal: {
      value: 'https://kslsa.kar.nic.in/',
      status: 'verified',
      sourceId: 'src_ka_kslsa',
      note: 'Official Karnataka SLSA website.',
    },
  },
  {
    id: 'la_dl_state',
    serviceId: 'free-legal-aid-eligibility',
    scope: 'state',
    title: 'Delhi SLSA Authority Routing',
    jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_dl_dslsa',
    authority: {
      value: 'Delhi State Legal Services Authority (DSLSA) / District Legal Services Authority',
      status: 'verified',
      sourceId: 'src_dl_dslsa',
      note: 'Consult the official DSLSA directory for district court complexes in Delhi.',
    },
    portal: {
      value: 'https://delhi.nalsa.gov.in/directory/',
      status: 'verified',
      sourceId: 'src_dl_dslsa',
      note: 'Official DSLSA directory.',
    },
  },
  {
    id: 'la_cat_woman',
    serviceId: 'free-legal-aid-eligibility',
    scope: 'applicant_category',
    applicantCategory: 'woman_applicant',
    title: 'Category Overlay — Woman Applicant (Section 12(c))',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_india_code',
    evidenceChecklist: [
      {
        id: 'la_woman_doc',
        label: 'No separate income proof assumed solely for Section 12(c) — confirm documentation checklist with your DLSA',
        required: false,
        sourceId: 'src_india_code',
        appliesTo: 'Woman applicant',
      },
    ],
  },
  {
    id: 'la_cat_ew',
    serviceId: 'free-legal-aid-eligibility',
    scope: 'applicant_category',
    applicantCategory: 'economically_weaker',
    title: 'Category Overlay — Income-Based Legal Aid Claim',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_nalsa_legalaid',
    evidenceChecklist: [
      {
        id: 'la_income_doc',
        label: 'Official income certificate or affidavit accepted by the concerned State SLSA/DLSA',
        required: true,
        sourceId: 'src_nalsa_legalaid',
        appliesTo: 'Economically weaker household',
      },
    ],
  },

  // =========================================================================
  // SERVICE 3: Municipal Citizen Service & RTS Timeline Routing
  // =========================================================================
  {
    id: 'mun_national_base',
    serviceId: 'municipal-service-charter-check',
    scope: 'national',
    title: 'Municipal & RTS Routing Baseline',
    jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_national_services',
    ruleSet: {
      id: 'mun-national-core',
      service: 'municipal-service-charter-check',
      version: 1,
      effectiveFrom: '2026-01-01',
      title: 'Municipal service routing baseline',
      appealPath:
        'Check whether the service is notified under your State RTS/RTPS Act (Designated Officer → First Appellate Authority → Second Appellate Authority). Otherwise raise an administrative grievance on the municipal portal or CPGRAMS (for central bodies).',
      evidenceLabels: {
        acknowledgement_slip: 'Dated acknowledgement slip from official portal or counter',
      },
      rule: {
        all: [
          { id: 'mun_within_limits', field: 'withinMunicipalLimits', op: 'eq', value: true, text: 'Request falls within the selected municipal corporation limits.' },
          { id: 'mun_has_ack', field: 'hasAcknowledgementSlip', op: 'eq', value: true, text: 'Dated acknowledgement slip is available to anchor follow-up/appeal timelines.' },
          { id: 'mun_rts_check', field: 'serviceNotifiedUnderRts', op: 'in', value: ['yes', 'no'], text: 'Confirmed whether the service is notified under the State RTS/RTPS Act or an administrative Citizen Charter.' },
        ],
      },
    },
    criterionSources: {
      mun_within_limits: 'src_national_services',
      mun_has_ack: 'src_national_services',
      mun_rts_check: 'src_national_services',
    },
    fee: {
      value: null,
      status: 'unavailable',
      sourceId: 'src_future_schedule_placeholder',
      note: 'Municipal fee schedules vary by service type and local bye-law and are not locally indexed here. Verify directly on your municipal portal.',
    },
    deadline: {
      value: null,
      status: 'unavailable',
      sourceId: 'src_future_schedule_placeholder',
      note: 'Notified working-day timelines vary by State RTS schedule. Never assume a default day count.',
    },
    authority: {
      value: 'Concerned Municipal Corporation / Urban Local Body (verify ward jurisdiction)',
      status: 'verified',
      sourceId: 'src_national_services',
      note: 'Select a State, District, and Municipality above to route to the specific official portal.',
    },
    portal: {
      value: 'https://services.india.gov.in/',
      status: 'verified',
      sourceId: 'src_national_services',
      note: 'National directory to locate state and municipal portals.',
    },
    evidenceChecklist: [
      {
        id: 'mun_doc_ack',
        label: 'Dated acknowledgement slip or token receipt (store privately; do not paste numbers here)',
        required: true,
        sourceId: 'src_national_services',
        appliesTo: 'National baseline',
      },
    ],
    followUpSteps: [
      'Confirm on the municipal/state RTS portal whether the exact service is legally notified with enforceable timelines.',
      'Use the dated acknowledgement slip to calculate any published appeal window.',
    ],
  },
  {
    id: 'mun_mh_state',
    serviceId: 'municipal-service-charter-check',
    scope: 'state',
    title: 'Maharashtra Aaple Sarkar RTS Framework',
    jurisdiction: { level: 'state', states: ['Maharashtra'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_mh_aaple_sarkar',
    portal: {
      value: 'https://aaplesarkar.mahaonline.gov.in/en/Home/RTSActs',
      status: 'verified',
      sourceId: 'src_mh_aaple_sarkar',
      note: 'Check notified municipal services and RTS appellate authorities in Maharashtra.',
    },
  },
  {
    id: 'mun_mh_pmc',
    serviceId: 'municipal-service-charter-check',
    scope: 'municipality',
    title: 'Pune Municipal Corporation (PMC) Desk',
    jurisdiction: {
      level: 'municipality',
      states: ['Maharashtra'],
      districts: ['Pune'],
      municipality: 'Pune Municipal Corporation (PMC)',
    },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_pmc_portal',
    authority: {
      value: 'Pune Municipal Corporation (PMC) — Ward Office / Municipal Commissioner RTS desk',
      status: 'verified',
      sourceId: 'src_pmc_portal',
      note: 'Verify ward jurisdiction and notified fee schedule on pmc.gov.in.',
    },
    portal: {
      value: 'https://pmc.gov.in/',
      status: 'verified',
      sourceId: 'src_pmc_portal',
      note: 'Official PMC portal.',
    },
  },
  {
    id: 'mun_tn_state',
    serviceId: 'municipal-service-charter-check',
    scope: 'state',
    title: 'Tamil Nadu e-Sevai Portal Routing',
    jurisdiction: { level: 'state', states: ['Tamil Nadu'], districts: [], localBody: '' },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_tn_esevai',
    portal: {
      value: 'https://www.tnesevai.tn.gov.in/',
      status: 'verified',
      sourceId: 'src_tn_esevai',
      note: 'Official Tamil Nadu e-Sevai portal for notified citizen services.',
    },
  },
  {
    id: 'mun_tn_gcc',
    serviceId: 'municipal-service-charter-check',
    scope: 'municipality',
    title: 'Greater Chennai Corporation (GCC) Citizen Desk',
    jurisdiction: {
      level: 'municipality',
      states: ['Tamil Nadu'],
      districts: ['Chennai'],
      municipality: 'Greater Chennai Corporation (GCC)',
    },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_tn_gcc',
    authority: {
      value: 'Greater Chennai Corporation (GCC) — Zonal Office / Citizen Services',
      status: 'verified',
      sourceId: 'src_tn_gcc',
      note: 'Confirm zone-specific fees and timelines on the GCC citizen services portal.',
    },
    portal: {
      value: 'https://chennaicorporation.gov.in/gcc/citizen-services/',
      status: 'verified',
      sourceId: 'src_tn_gcc',
      note: 'Official GCC citizen services page.',
    },
  },
  {
    id: 'mun_dl_mcd',
    serviceId: 'municipal-service-charter-check',
    scope: 'municipality',
    title: 'Municipal Corporation of Delhi (MCD) Desk',
    jurisdiction: {
      level: 'municipality',
      states: ['Delhi'],
      districts: ['New Delhi'],
      municipality: 'Municipal Corporation of Delhi (MCD)',
    },
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_dl_mcd',
    authority: {
      value: 'Municipal Corporation of Delhi (MCD) — Zonal Citizen Desk',
      status: 'verified',
      sourceId: 'src_dl_mcd',
      note: 'Confirm exact fee/timeline schedules on mcdonline.nic.in and e-District Delhi.',
    },
    portal: {
      value: 'https://mcdonline.nic.in/',
      status: 'verified',
      sourceId: 'src_dl_mcd',
      note: 'Official MCD citizen portal.',
    },
  },
  {
    id: 'mun_cat_senior',
    serviceId: 'municipal-service-charter-check',
    scope: 'applicant_category',
    applicantCategory: 'senior_citizen',
    title: 'Category Overlay — Senior Citizen Priority Inquiry',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    sourceId: 'src_national_services',
    evidenceChecklist: [
      {
        id: 'mun_senior_doc',
        label: 'Age proof document (only if verifying local priority-counter or fee-concession rules on the official municipal portal)',
        required: false,
        sourceId: 'src_national_services',
        appliesTo: 'Senior citizen',
      },
    ],
    followUpSteps: [
      'Ask the official municipal ward desk whether senior-citizen priority slots or doorstep services are currently notified in your area.',
    ],
  },
]);

export const DEFAULT_CATALOG = Object.freeze({
  meta: CATALOG_META,
  applicantCategories: APPLICANT_CATEGORIES,
  jurisdictionDirectory: JURISDICTION_DIRECTORY,
  sources: OFFICIAL_SOURCES,
  services: CIVIC_SERVICES,
  layers: RULE_LAYERS,
});
