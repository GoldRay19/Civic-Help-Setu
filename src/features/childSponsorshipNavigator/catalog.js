/**
 * @file catalog.js
 * @description Verified statutory frameworks, child-protection sponsorship pathways,
 * scholarship-separation boundaries, district authority roles, referral documents,
 * school re-entry & record-transfer steps, source-backed caveats, and privacy-safe
 * preparation checklists for Issue #3299: Child Sponsorship and Educational
 * Continuity Support Navigator.
 *
 * Baseline statutory & policy context verified for December 2026:
 * - Juvenile Justice (Care and Protection of Children) Act, 2015:
 *   Section 2(14) (CNCP), Section 27-30 (CWC), Section 44 (Foster Care),
 *   Section 45 (Sponsorship), Section 46 (After Care), Section 74 (Identity Protection).
 * - Mission Vatsalya Guidelines (2022), Ministry of Women & Child Development (MWCD):
 *   Preventive & Rehabilitative Sponsorship, Kinship/Foster Care, After Care,
 *   DCPU / DCPO / PO-NIC / SFCAC governance, Social Investigation Report (SIR),
 *   Individual Care Plan (ICP), and Child-Guardian Joint Bank Account DBT norms.
 * - Right of Children to Free and Compulsory Education (RTE) Act, 2009:
 *   Section 4 (age-appropriate admission & Special Training for out-of-school children),
 *   Section 5 (immediate TC right & bar on admission denial/delay),
 *   Section 12(1)(c) (25% disadvantaged/weaker section reservation context),
 *   Section 14 (no denial of admission for lack of age proof).
 * - UDISE+ Student Module (SDMS) Drop Box & 12-digit Permanent Education Number (PEN),
 *   Samagra Shiksha (KGBV / Bridge Courses / Inclusive Education), and NIOS options.
 * - PM CARES for Children Scheme (COVID-19 pandemic orphan cutoff verification gate).
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const MISSING_OFFICE_DETAIL_LABEL =
  'Not confirmed in this national summary — verify exact local office desk details via State WCD / Mission Vatsalya directory or 1098';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'wcd.gov.in',
  'wcd.nic.in',
  'missionvatsalya.wcd.gov.in',
  'trackchild.gov.in',
  'cara.wcd.gov.in',
  'pmcaresforchildren.in',
  'ncpcr.gov.in',
  'indiacode.nic.in',
  'dsel.education.gov.in',
  'education.gov.in',
  'udiseplus.gov.in',
  'samagra.education.gov.in',
  'nios.ac.in',
  'cbse.gov.in',
  'cisce.org',
  'digilocker.gov.in',
  'nalsa.gov.in',
  'pgportal.gov.in',
  'services.india.gov.in',
  '112.gov.in',
  'cybercrime.gov.in',
]);

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_SOURCE: 'official_source',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const PRIVACY_AND_BOUNDARY_GUARDRAIL = Object.freeze({
  heading:
    'CHILD DATA PRIVACY (JJ ACT SEC. 74) · CARE-CONTINUITY NAVIGATOR ONLY · NOT A SCHOLARSHIP CATALOGUE',
  summary:
    'Civic Help Setu guides caregivers toward statutory child-protection sponsorship and school re-entry pathways. It is NOT a general merit/means scholarship directory, does NOT determine binding eligibility or grant funds, does NOT submit applications to any government office, and keeps all preparation drafts strictly local and off-network.',
  points: [
    'JJ Act Section 74 Privacy Rule: Never enter a child’s real name, photo, date of birth, Aadhaar, 12-digit UDISE+ PEN/APAAR ID, school name, roll/admission number, bank account, phone number, or home address. Use non-identifying aliases (such as "Child A — Class 6").',
    'Not a General Scholarship Catalogue: Routine academic merit, pre-matric/post-matric, or caste/category scholarships belong on NSP / State Scholarship desks. This tool covers child-protection sponsorship (preventing family separation, child labour, or dropout due to hardship) and school re-entry/record-transfer continuity.',
    'Opt-In Local Persistence Only: Nothing is written to browser storage on load or during browsing. Local saving turns on only if you explicitly enable browser storage in Tab 4, and you can wipe it immediately at any time.',
  ],
});

export const URGENT_HELPLINES = Object.freeze([
  {
    id: 'childline-1098',
    name: 'Childline / Mission Vatsalya Helpline',
    number: '1098',
    availability: '24x7 Toll-Free',
    scope: 'Immediate child distress, orphan/abandoned child care, CWC/DCPU linkage, school-dropout/child-labour rescue.',
    sourceUrl: 'https://missionvatsalya.wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'erss-112',
    name: 'Emergency Response Support System (ERSS)',
    number: '112',
    availability: '24x7 Toll-Free',
    scope: 'Urgent physical safety, police, medical emergency, or missing-child dispatch.',
    sourceUrl: 'https://112.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'women-181',
    name: 'Women Helpline / One Stop Centre (Sakhi)',
    number: '181',
    availability: '24x7 Toll-Free',
    scope: 'Caregiver safety, domestic violence, sudden abandonment, or shelter/support coordination.',
    sourceUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'nalsa-15100',
    name: 'NALSA Free Legal Aid Helpline',
    number: '15100',
    availability: 'National Legal Aid Desk',
    scope: 'Free legal aid under LSA Act Sec. 12(c) for children and women (guardianship, missing birth/death records, RTE disputes).',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'cyber-1930',
    name: 'National Cyber Crime Helpline',
    number: '1930',
    availability: '24x7 Fraud Reporting',
    scope: 'Report fake sponsorship agents, fee-demanding intermediaries, or Aadhaar/bank OTP fraud.',
    sourceUrl: 'https://cybercrime.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
]);

export const HARDSHIP_SITUATION_OPTIONS = Object.freeze([
  {
    id: 'single_parent_hardship',
    label: 'Single parent (widow, divorced, deserted, or separated) facing household hardship',
  },
  {
    id: 'kinship_extended_family',
    label: 'Orphaned or parentally unsupported child staying with extended family / relatives',
  },
  {
    id: 'parent_illness_incapacity',
    label: 'Parent(s) with terminal/chronic illness, disability, or severe accident incapacity',
  },
  {
    id: 'post_institutional_reintegration',
    label: 'Child returning home from a Child Care Institution (CCI) or shelter home',
  },
  {
    id: 'guardian_loss_calamity_covid',
    label: 'Parental/guardian loss from pandemic (COVID-19) or sudden calamity / crisis',
  },
  {
    id: 'youth_aftercare_transition',
    label: 'Youth (18–21, up to 23) leaving institutional/foster care needing study/skill continuity',
  },
  {
    id: 'general_merit_scholarship_check',
    label: 'Looking only for routine academic merit or pre/post-matric student scholarships',
  },
]);

export const AGE_CARE_STAGE_OPTIONS = Object.freeze([
  { id: 'early_childhood', label: 'Under 6 years (Early childhood / Anganwadi / Balvatika)' },
  { id: 'elementary_rte', label: '6–14 years (Classes I–VIII — RTE Act statutory protection)' },
  { id: 'secondary_adolescent', label: '14–18 years (Classes IX–XII — Adolescent & Board/NIOS continuity)' },
  { id: 'aftercare_18_23', label: '18–21 / up to 23 years (Post-care After Care transition)' },
]);

export const SCHOOLING_STATUS_OPTIONS = Object.freeze([
  { id: 'enrolled_at_risk', label: 'Currently enrolled, but at risk of dropout due to hardship or fee stress' },
  { id: 'dropped_out_gap', label: 'Out of school / dropped out mid-session and needs re-entry' },
  { id: 'inter_district_relocation', label: 'Moving across school/district/state due to family crisis or relocation' },
  { id: 'exiting_cci_shelter', label: 'Transitioning from CCI / residential shelter into a community school' },
]);

export const AREA_CONTEXT_OPTIONS = Object.freeze([
  { id: 'rural_area', label: 'Rural block / Gram Panchayat area' },
  { id: 'urban_area', label: 'Urban / Municipal area' },
  { id: 'uncertain_verify_state', label: 'Unsure — show all State/UT income & rule verification caveats' },
]);

export const CARE_SPONSORSHIP_PATHWAYS = Object.freeze([
  {
    id: 'mission_vatsalya_preventive',
    title: 'Mission Vatsalya Preventive Sponsorship (JJ Act Sec. 45)',
    categoryTag: 'Family Preservation & Continuity',
    legalBasis: 'Juvenile Justice (Care and Protection of Children) Act, 2015 Sec. 45; Mission Vatsalya Guidelines (2022)',
    whoItSupports:
      'Children living with a widowed/divorced/abandoned mother, extended family after parental loss, or parents incapacitated by terminal illness/accident, where support keeps the child in family care and in school.',
    normativeSupportBenchmark:
      'Normative central guideline benchmark: ₹4,000/month per child (non-institutional care) routed to a joint child–guardian bank/post-office account via DBT; typically up to 2 children per family up to age 18.',
    distinguishingFeature:
      'Not a merit scholarship: selection relies on vulnerability assessment via DCPU Social Investigation Report (SIR), Individual Care Plan (ICP), and district SFCAC sanction rather than exam marks.',
    primaryAuthorities: ['DCPU / DCPO', 'Protection Officer (NIC)', 'SFCAC (chaired by DM)', 'CWC (where CNCP inquiry applies)'],
    officialUrl: 'https://missionvatsalya.wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveats: [
      'Guideline economic thresholds (such as ₹72,000/year rural and ₹96,000/year other/urban for preventive deprivation cases, alongside specified vulnerable categories) vary by State/UT Child Protection Society notifications — verify current district rules with DCPU.',
      'Sanction depends on verified SIR/ICP, district budget allocation, and annual SFCAC continuation review.',
    ],
  },
  {
    id: 'mission_vatsalya_rehabilitative',
    title: 'Mission Vatsalya Rehabilitative Sponsorship (CCI-to-Family Restoration)',
    categoryTag: 'Post-Institutional Restoration',
    legalBasis: 'JJ Act 2015 Secs. 40, 45 & 53; JJ Model Rules 2016; Mission Vatsalya Guidelines (2022)',
    whoItSupports:
      'Children leaving Child Care Institutions (CCIs) or shelter homes to reintegrate safely with biological parents or kinship caregivers and continue community schooling.',
    normativeSupportBenchmark:
      'Normative ₹4,000/month non-institutional care grant benchmark linked to CWC restoration order, Individual Care Plan (ICP), and periodic DCPU social-worker follow-up.',
    distinguishingFeature:
      'Bridges institutional release and home stabilization so financial strain does not push the child back into institutional care or child labour.',
    primaryAuthorities: ['CWC (Restoration Order)', 'DCPU / DCPO', 'SFCAC', 'BEO / Receiving School'],
    officialUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveats: [
      'Requires formal CWC restoration/follow-up documentation and an updated Individual Care Plan (ICP) recording educational re-enrolment.',
      'Quarterly/annual follow-up by DCPU social worker checks child safety and school attendance.',
    ],
  },
  {
    id: 'kinship_foster_care_distinction',
    title: 'Kinship Sponsorship vs. CWC Foster Care vs. CARA Adoption Boundary',
    categoryTag: 'Care-Arrangement Clarification',
    legalBasis: 'JJ Act 2015 Sec. 44 (Foster Care), Sec. 45 (Sponsorship), Chapter VIII (Adoption)',
    whoItSupports:
      'Extended-family caregivers (grandparents, aunts/uncles, adult siblings) and unrelated fit caregivers needing clarity on which legal pathway matches their child-care arrangement.',
    normativeSupportBenchmark:
      'Kinship support generally runs through Sponsorship (extended family care); Foster Care requires formal CWC placement order with vetted foster parents; Adoption transfers permanent legal parentage strictly via CARA.',
    distinguishingFeature:
      'Prevents caregivers from confusing temporary sponsorship/foster care with permanent adoption or informal custody.',
    primaryAuthorities: ['CWC', 'DCPU / DCPO', 'SFCAC', 'CARA (only for legal adoption)'],
    officialUrl: 'https://cara.wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveats: [
      'Never use informal notarized stamp-paper agreements to transfer custody or adoption; only CWC orders (care/foster) or CARA/Court orders (adoption) are legally valid.',
      'Ask DLSA (15100) or DCPU if formal guardianship clarity is required for bank/school records.',
    ],
  },
  {
    id: 'aftercare_youth_18_23',
    title: 'After Care Continuity Support (Age 18–21, Extendable to 23)',
    categoryTag: 'Youth Transition Continuity',
    legalBasis: 'JJ Act 2015 Sec. 46; Mission Vatsalya After Care Component',
    whoItSupports:
      'Young adults turning 18 while in a Child Care Institution or foster care who need continued housing, vocational skill, or higher/secondary school continuity.',
    normativeSupportBenchmark:
      'Normative ₹4,000/month Mission Vatsalya After Care benchmark from age 18 up to 21 years (extendable up to 23 years in documented cases) alongside state After Care homes/skill linkages.',
    distinguishingFeature:
      'Specifically addresses the age-18 cliff when juvenile care ends before schooling or vocational training completes.',
    primaryAuthorities: ['DCPU / DCPO', 'CWC (pre-18 transition plan)', 'SFCAC', 'State After Care Organisation'],
    officialUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveats: [
      'Transition planning should begin before the youth turns 18 via the CCI/DCPU Individual Care Plan.',
      'Extension from 21 to 23 requires documented need and state/district sanction.',
    ],
  },
  {
    id: 'pm_cares_and_state_crisis_check',
    title: 'PM CARES for Children & State Crisis / Orphan Continuity Verification Gate',
    categoryTag: 'Historical Pandemic / Crisis Scheme Check',
    legalBasis: 'PM CARES for Children Scheme (MWCD); State Disaster / Orphan Care Notifications',
    whoItSupports:
      'Children who lost both parents, surviving parent, or legal/adoptive guardian due to COVID-19 (specific statutory window) or non-COVID calamity/hardship routed to State orphan care schemes.',
    normativeSupportBenchmark:
      'PM CARES for Children tracks registered beneficiaries (corpus, health insurance, education continuity); non-COVID parental loss routes to Mission Vatsalya Sponsorship and active State orphan/single-parent continuity schemes.',
    distinguishingFeature:
      'Explicitly separates closed COVID-19 intake windows from active district Mission Vatsalya and State child-protection continuity routes.',
    primaryAuthorities: ['District Magistrate / Collector', 'DCPU / DCPO', 'State WCD / Social Welfare Dept'],
    officialUrl: 'https://pmcaresforchildren.in/',
    lastVerifiedDate: '2026-12-27',
    caveats: [
      'PM CARES for Children applied strictly to eligible COVID-19 parental losses within the notified window (11 Mar 2020 to 28 Feb 2022); verify active status on the portal before assuming new registration.',
      'For recent non-COVID bereavement or crisis, apply through DCPU under Mission Vatsalya and verify active State WCD child-continuity schemes.',
    ],
  },
  {
    id: 'rte_samagra_school_continuity',
    title: 'RTE Educational Continuity, Special Training & Residential Bridge (Secs. 4, 5 & 14)',
    categoryTag: 'Statutory School Continuity',
    legalBasis: 'RTE Act 2009 Secs. 4, 5, 12(1)(c), 14; Samagra Shiksha Framework',
    whoItSupports:
      'Out-of-school, migrating, CCI-exiting, or hardship-affected children needing immediate school admission, Transfer Certificate protection, bridge Special Training, or KGBV/hostel support.',
    normativeSupportBenchmark:
      'Free elementary education (Classes I–VIII) with statutory bar on denial for missing TC or birth certificate, plus age-appropriate Special Training bridge and Samagra Shiksha / KGBV residential options.',
    distinguishingFeature:
      'Statutory right to continuous schooling — operates independently of merit exams and protects displaced children against record-transfer barriers.',
    primaryAuthorities: ['School Head / SMC', 'BEO / DEO', 'Samagra Shiksha BRC/CRC', 'DCPU (for linked child-care cases)'],
    officialUrl: 'https://dsel.education.gov.in/rte',
    lastVerifiedDate: '2026-12-27',
    caveats: [
      'RTE statutory age-appropriate & no-TC-denial guarantees apply specifically to elementary education (Classes I–VIII, ages 6–14).',
      'For Classes IX–XII (ages 14–18), confirm State Education Department, Board registration cut-offs, or NIOS open-schooling rules with the DEO/school.',
    ],
  },
]);

export const SPONSORSHIP_VS_SCHOLARSHIP_BOUNDARY = Object.freeze([
  {
    dimension: 'Primary Legal Mandate',
    childProtectionSponsorship:
      'Juvenile Justice Act 2015 (Sec. 45) & Mission Vatsalya — preventing family separation, child labour, child marriage, or institutionalization during family crisis.',
    generalStudentScholarship:
      'Education / Social Justice / Minority / State Department circulars — academic merit, post-matric tuition, or category-based study grants.',
  },
  {
    dimension: 'Who Evaluates & Approves',
    childProtectionSponsorship:
      'DCPU Protection Officer / Social Worker conducts Social Investigation Report (SIR); CWC evaluates CNCP status where required; DM-chaired SFCAC sanctions funds.',
    generalStudentScholarship:
      'School/College Nodal Officer verifies enrolment & marks; District Education/Welfare Officer or NSP/State Scholarship portal verifies income/caste/percentage rules.',
  },
  {
    dimension: 'Core Triggering Need',
    childProtectionSponsorship:
      'Caregiver bereavement, abandonment, terminal illness, disability incapacity, CCI restoration, or extreme livelihood vulnerability risking care breakdown.',
    generalStudentScholarship:
      'Routine academic progression, exam score thresholds, category certificates, or institution fee reimbursement.',
  },
  {
    dimension: 'Where Caregivers Start',
    childProtectionSponsorship:
      'District Child Protection Unit (DCPU / DCPO), Child Welfare Committee (CWC), Childline 1098, or Mission Vatsalya portal; linked with BEO/DEO for school re-entry.',
    generalStudentScholarship:
      'National Scholarship Portal (NSP), State Scholarship portals, or School Scholarship Desk (covered in Civic Help Setu’s dedicated scholarship/fee-waiver tools).',
  },
  {
    dimension: 'Benefit Stacking / Non-Duplication Rule',
    childProtectionSponsorship:
      'Statutory RTE free textbooks/uniforms/PM POSHAN meals normally complement sponsorship; ask DCPU before combining multiple cash maintenance grants so annual SFCAC audit has no duplication conflict.',
    generalStudentScholarship:
      'Often prohibits holding two concurrent central/state scholarship awards under the same fee/maintenance head.',
  },
]);

export const DISTRICT_AUTHORITY_ROLES = Object.freeze([
  {
    id: 'auth_dcpu_dcpo',
    name: 'District Child Protection Unit (DCPU) & District Child Protection Officer (DCPO)',
    shortRole: 'Nodal Intake, Verification & DBT Facilitation',
    roleScope: 'care_assessment',
    statutoryBasis: 'JJ Act 2015 Sec. 106; Mission Vatsalya Guidelines (2022)',
    whatTheyDo: [
      'Receive preventive and rehabilitative sponsorship applications from caregivers or CWC/social workers.',
      'Assign a Protection Officer (Non-Institutional Care) or Social Worker to conduct home visits and draft the Social Investigation Report (SIR) & Individual Care Plan (ICP).',
      'Place completed sponsorship files before the DM-chaired SFCAC and coordinate joint child–guardian bank/post-office account opening for DBT.',
      'Conduct periodic follow-up reviews (school attendance, nutrition, and family stability) for annual renewal.',
    ],
    whatTheyDoNotDo: [
      'Do NOT act as a court to adjudicate property/succession disputes or override CWC judicial orders.',
      'Do NOT charge application processing fees or ask caregivers to pay intermediaries.',
    ],
    whenCaregiverApproaches:
      'Primary first stop when a vulnerable family needs preventive sponsorship, kinship support, or post-CCI reintegration follow-up.',
    officialUrl: 'https://missionvatsalya.wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'auth_cwc',
    name: 'Child Welfare Committee (CWC)',
    shortRole: 'Statutory Bench for Children in Need of Care & Protection (CNCP)',
    roleScope: 'care_assessment',
    statutoryBasis: 'JJ Act 2015 Secs. 27–30, 36–40, 44 & 74',
    whatTheyDo: [
      'Assess children in crisis (orphaned, abandoned, rescued from labour/trafficking, or unsafe home environment) as CNCP.',
      'Issue statutory orders for Rehabilitative Sponsorship, Foster Care placement, fit-person custody, or temporary shelter only as a last resort.',
      'Approve safe family restoration orders and trigger DCPU school/health continuity follow-up.',
      'Hold exclusive authority under Section 74 to record written best-interest exceptions regarding identity confidentiality.',
    ],
    whatTheyDoNotDo: [
      'Do NOT administer general student merit scholarships or school exam boards.',
      'Do NOT replace Civil/Family Court permanent guardianship or CARA adoption decrees.',
    ],
    whenCaregiverApproaches:
      'Approach via 1098/DCPU/SJPU when a child lacks safe parental care, is exiting a CCI, needs a fit-person/foster order, or needs urgent protection.',
    officialUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'auth_sfcac',
    name: 'Sponsorship & Foster Care Approval Committee (SFCAC)',
    shortRole: 'District Sanction & Annual Continuity Review Committee',
    roleScope: 'sanction_disbursal',
    statutoryBasis: 'Mission Vatsalya Guidelines (2022) District Governance Structure',
    whatTheyDo: [
      'Chaired by the District Magistrate / Collector (with DCPO as convener and CWC/education/social-welfare representation).',
      'Review SIR, ICP, hardship proof, and school enrolment records forwarded by DCPU/CWC.',
      'Sanction eligible sponsorship and foster-care grants within district allocation and review annual renewal compliance.',
    ],
    whatTheyDoNotDo: [
      'Caregivers do NOT submit petitions directly to the DM’s general inbox without DCPU intake and SIR verification (unless escalating unexplained delay).',
    ],
    whenCaregiverApproaches:
      'Applications reach SFCAC through DCPU; caregivers engage if DCPU flags missing verification or if long pendency needs DM/DCPO review.',
    officialUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'auth_po_nic',
    name: 'Protection Officer (Non-Institutional Care — PO-NIC) & Social Worker',
    shortRole: 'Confidential Home Inquiry, SIR & Care-Plan Follow-Up',
    roleScope: 'care_assessment',
    statutoryBasis: 'JJ Model Rules 2016; Mission Vatsalya DCPU Staffing Norms',
    whatTheyDo: [
      'Visit the family home confidentially without public disclosure or neighbourhood stigma.',
      'Verify caregiver capacity, child safety, schooling gap, and household income/hardship facts to author the Social Investigation Report (SIR).',
      'Co-develop the Individual Care Plan (ICP) linking health, nutrition, Anganwadi, and school re-entry milestones.',
    ],
    whatTheyDoNotDo: [
      'Cannot sanction funds personally or ask for bank PINs, Aadhaar biometrics, or cash commissions.',
    ],
    whenCaregiverApproaches:
      'During DCPU inquiry stage after filing the sponsorship request or when updating school re-enrolment for renewal.',
    officialUrl: 'https://trackchild.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'auth_beo_deo',
    name: 'Block / District Education Officer (BEO / DEO) & School Management Committee (SMC)',
    shortRole: 'School Re-Entry, UDISE+ Drop Box & RTE Enforcement',
    roleScope: 'school_continuity',
    statutoryBasis: 'RTE Act 2009 Secs. 4, 5, 14 & 21; Samagra Shiksha / UDISE+ Guidelines',
    whatTheyDo: [
      'Enforce immediate elementary admission (Classes I–VIII) even when a Transfer Certificate or Birth Certificate is delayed or missing.',
      'Resolve UDISE+ Student Module (SDMS) Drop Box bottlenecks so the receiving school can import the child’s 12-digit PEN cleanly.',
      'Arrange Special Training bridge classes for out-of-school children and verify KGBV/residential school or Samagra Shiksha CWSN support.',
    ],
    whatTheyDoNotDo: [
      'Do NOT sanction Mission Vatsalya ₹4,000 monthly sponsorship funds or replace DCPU/CWC social assessments.',
    ],
    whenCaregiverApproaches:
      'Whenever a school delays admission over missing TC/age proof, refuses to release UDISE+ PEN/TC, or an out-of-school child needs bridge placement.',
    officialUrl: 'https://udiseplus.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'auth_sjpu_1098',
    name: 'Childline (1098) & Special Juvenile Police Unit (SJPU) / CWPO',
    shortRole: '24x7 Rescue, Immediate Protection & CWC Referral',
    roleScope: 'legal_emergency',
    statutoryBasis: 'JJ Act 2015 Sec. 107; Mission Vatsalya Integrated Helpline 1098 / 112',
    whatTheyDo: [
      'Provide 24x7 emergency rescue, medical aid linkage, and non-punitive referral to CWC/DCPU for unaccompanied, abandoned, or working children.',
      'Maintain strict Section 74 identity protection and assist in missing/tracing workflows via TrackChild.',
    ],
    whatTheyDoNotDo: [
      'Do NOT detain destitute children in police lockups or publish identifying photos/details online.',
    ],
    whenCaregiverApproaches:
      'Immediate crisis when a child is found abandoned, facing domestic abuse/trafficking/child-labour pressure, or urgent night shelter is needed.',
    officialUrl: 'https://trackchild.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'auth_dlsa',
    name: 'District Legal Services Authority (DLSA — Helpline 15100)',
    shortRole: 'Free Legal Aid for Caregivers & Vulnerable Children',
    roleScope: 'legal_emergency',
    statutoryBasis: 'Legal Services Authorities Act, 1987 Sec. 12(c) (Children & Women)',
    whatTheyDo: [
      'Provide free legal representation for children and women regardless of income under LSA Act Sec. 12(c).',
      'Assist caregivers with delayed birth/death registration orders, guardianship certificates, maintenance claims, or RTE admission refusal remedies.',
    ],
    whatTheyDoNotDo: [
      'Do NOT charge legal fees or replace DCPU/CWC social assessments.',
    ],
    whenCaregiverApproaches:
      'When missing parental death certificates, disputed custody/guardianship, or persistent school-admission denials block care continuity.',
    officialUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
]);

export const REFERRAL_DOCUMENTS = Object.freeze([
  {
    id: 'doc_application_referral',
    title: 'Caregiver Sponsorship Request / Referral Application (DCPU / CWC / Frontline)',
    category: 'statutory_referral',
    issuedBy: 'Caregiver (or referred by Anganwadi Worker, ASHA, School Head, Childline 1098, or CWC)',
    requiredStage: 'Initial Intake at DCPU',
    fallbackIfMissing:
      'Caregivers do not need a lawyer or paid typist; DCPU / PO-NIC or 1098 caseworkers help record basic non-public intake particulars on the prescribed form.',
    privacyNote: 'Submit directly at DCPU / verified official desk only; never share copies on social media or public WhatsApp groups.',
  },
  {
    id: 'doc_sir_icp',
    title: 'Social Investigation Report (SIR) & Individual Care Plan (ICP)',
    category: 'statutory_referral',
    issuedBy: 'Protection Officer (NIC) / Social Worker at DCPU (after home visit & CWC review if applicable)',
    requiredStage: 'Pre-SFCAC Verification',
    fallbackIfMissing:
      'Caregivers do NOT create the SIR/ICP themselves — ask DCPU for an acknowledgement slip and confirm when the home visit / school follow-up is scheduled.',
    privacyNote: 'Confidential statutory case record protected under JJ Act Sec. 74.',
  },
  {
    id: 'doc_cwc_order',
    title: 'CWC Care / Restoration / Fit-Person Order (where CNCP or CCI-exit applies)',
    category: 'statutory_referral',
    issuedBy: 'Child Welfare Committee (CWC)',
    requiredStage: 'Rehabilitative Sponsorship / Foster Care / Kinship CNCP cases',
    fallbackIfMissing:
      'For preventive family-preservation sponsorship with biological mother/parents, DCPU may process directly through SFCAC per state guidelines without prior institutionalization.',
    privacyNote: 'Keep sealed/confidential; share only with authorized school heads or banks when strictly required.',
  },
  {
    id: 'doc_hardship_status',
    title: 'Parental Loss / Hardship Status Proof (Death Certificate, Illness Record, or Desertion Note)',
    category: 'family_hardship_proof',
    issuedBy: 'Local Registrar (Births & Deaths), Government Hospital/Medical Board, or Competent Authority / Affidavit per State rule',
    requiredStage: 'Initial Intake & SIR Verification',
    fallbackIfMissing:
      'If a parent’s death certificate is delayed or a spouse vanished without court decree, ask DCPU/PO-NIC what interim verification (Panchayat/Ward report, hospital record, or DLSA 15100 legal-aid affidavit) is accepted while formal records are processed.',
    privacyNote: 'Do not upload medical diagnoses or death records into third-party websites or unverified mobile apps.',
  },
  {
    id: 'doc_income_vulnerability',
    title: 'Family Income Certificate / Vulnerability Linkage (BPL / Ration / Revenue Certificate)',
    category: 'family_hardship_proof',
    issuedBy: 'Tehsildar / Revenue Authority / Civil Supplies Dept (per State DCPU circular)',
    requiredStage: 'Preventive Sponsorship Eligibility Check',
    fallbackIfMissing:
      'If revenue income certificate takes weeks, ask DCPU whether Antyodaya/BPL card, MGNREGA card, or temporary ward verification lets the SIR proceed provisionally.',
    privacyNote: 'Verify exact annual income limit in your State (2022 central preventive benchmark: ₹72,000 rural / ₹96,000 urban unless revised/exempted by State order).',
  },
  {
    id: 'doc_caregiver_child_id_age',
    title: 'Child Age Proof & Caregiver Identity / Local Residence Record',
    category: 'child_continuity_proof',
    issuedBy: 'Birth Registrar / Hospital / Anganwadi / School Record / Local Body',
    requiredStage: 'DCPU Intake & School Admission',
    fallbackIfMissing:
      'For school admission (Classes I–VIII), RTE Act Sec. 14 forbids denial for lack of a birth certificate — hospital, Anganwadi, or caregiver age declaration suffices while DCPU/DLSA helps obtain formal birth registration.',
    privacyNote: 'Never type Aadhaar, DOB, or ID numbers into this browser tool.',
  },
  {
    id: 'doc_school_enrolment_tc',
    title: 'School Enrolment / Attendance Proof, UDISE+ PEN Reference, or Out-of-School Bridge Note',
    category: 'child_continuity_proof',
    issuedBy: 'Current or Receiving School Head / BEO / Samagra Shiksha Bridge Centre',
    requiredStage: 'SFCAC Approval & Annual Renewal',
    fallbackIfMissing:
      'If the child is currently out of school, do not wait for sponsorship money before re-enrolling: use RTE Sec. 4 & 5 to secure provisional admission first, then submit the new enrolment slip to DCPU.',
    privacyNote: 'Keep the 12-digit UDISE+ PEN private with parent/caregiver and school administration.',
  },
  {
    id: 'doc_joint_bank_account',
    title: 'Joint Bank / Post Office Account Details (Child + Mother/Guardian/Fit Person)',
    category: 'child_continuity_proof',
    issuedBy: 'Public Sector Bank / Post Office Savings Bank',
    requiredStage: 'DBT Sanction & Disbursal Stage',
    fallbackIfMissing:
      'Ask DCPU/DCPO for an official sponsorship sanction/facilitation letter if a bank asks for guardian relationship clarification for a minor’s joint account.',
    privacyNote: 'Never share account numbers, IFSC codes, debit card details, or OTPs online or with any agent.',
  },
]);

export const SCHOOL_REENTRY_STEPS = Object.freeze([
  {
    stepNumber: 1,
    id: 'step_rte_provisional_entry',
    title: 'Assert Immediate Provisional Admission (No Denial Over Missing TC or Age Proof)',
    legalCitation: 'RTE Act 2009 Secs. 4, 5 & 14',
    applicableStages: ['classes_1_to_5', 'classes_6_to_8'],
    actionSummary:
      'Approach the nearest government or government-aided school (or local SMC/BEO) for immediate age-appropriate admission in Classes I–VIII. Under RTE Section 5, delay in producing a Transfer Certificate cannot block admission; under Section 14, lack of a birth certificate cannot block admission.',
    secondaryNote:
      'For Classes IX–XII (beyond RTE elementary age 14), ask the DEO and receiving school about State board admission windows, mid-year hardship transfer exemptions, or NIOS (nios.ac.in) flexible stream registration.',
    privacyGuard:
      'Share only the minimum admission details with the School Head; do not disclose sensitive family-hardship or CWC case notes in open parent groups.',
  },
  {
    stepNumber: 2,
    id: 'step_udise_pen_dropbox',
    title: 'Check UDISE+ Student Module (SDMS) Drop Box & 12-Digit PEN Transfer',
    legalCitation: 'Ministry of Education UDISE+ Student Module Workflow',
    applicableStages: ['classes_1_to_5', 'classes_6_to_8', 'classes_9_to_10', 'classes_11_to_12'],
    actionSummary:
      'Ask the previous school to mark the student’s exit cleanly in UDISE+ ("Left School already with TC") so the child’s 12-digit Permanent Education Number (PEN) enters the UDISE+ Drop Box. The receiving school can then import the verified academic profile without duplicate ID errors.',
    secondaryNote:
      'If the previous school is closed, non-cooperative, or in another district/state, submit a written request to the receiving school’s Block Education Officer (BEO) / DEO to coordinate the Drop Box release.',
    privacyGuard:
      'Never paste a child’s 12-digit PEN, APAAR ID, or Aadhaar into unverified apps or public tools.',
  },
  {
    stepNumber: 3,
    id: 'step_tc_or_record_recovery',
    title: 'Resolve Withheld TCs, Missing Marksheets, or Age Records in Parallel',
    legalCitation: 'RTE Act 2009 Sec. 5(2)–(3); DigiLocker Official Issued Records',
    applicableStages: ['classes_1_to_5', 'classes_6_to_8', 'classes_9_to_10', 'classes_11_to_12'],
    actionSummary:
      'If an earlier private or aided school withholds a TC over unpaid fee arrears, seek provisional admission at a government/aided school under RTE Sec. 5 and file a written BEO/DEO complaint (and DCPU referral if under sponsorship review). For Class X/XII board records, check DigiLocker (digilocker.gov.in) through the authorized adult/student account.',
    secondaryNote:
      'Where birth records were lost in displacement or calamity, attach hospital discharge slips, Anganwadi immunisation cards, or a caregiver declaration for elementary entry while applying for a delayed birth certificate with DLSA (15100) help.',
    privacyGuard:
      'Never share DigiLocker passwords or OTPs with agents; carry sealed copies to the school office.',
  },
  {
    stepNumber: 4,
    id: 'step_bridge_inclusive_residential',
    title: 'Request Age-Appropriate Special Training, PM POSHAN & Residential Care Linkages',
    legalCitation: 'RTE Act Sec. 4; Samagra Shiksha Guidelines (Special Training / KGBV / CWSN)',
    applicableStages: ['classes_1_to_5', 'classes_6_to_8', 'classes_9_to_10', 'classes_11_to_12'],
    actionSummary:
      'If the child missed months or years of school, ask the School Head and Block Resource Centre (BRC) for Special Training (residential or non-residential bridge curriculum) to reach age-appropriate learning levels, plus PM POSHAN mid-day meals and free textbooks/uniforms under Samagra Shiksha.',
    secondaryNote:
      'For adolescent girls from single-parent/orphan/hardship households, ask BEO/DCPU about Kasturba Gandhi Balika Vidyalaya (KGBV) seats. For Children with Special Needs (CWSN), request Block IE resource teacher assessment.',
    privacyGuard:
      'Bridge assessments must protect the child from classroom labelling or peer stigma.',
  },
  {
    stepNumber: 5,
    id: 'step_link_school_to_dcpu_icp',
    title: 'Feed New School Enrolment & Attendance Back to DCPU Individual Care Plan (ICP)',
    legalCitation: 'Mission Vatsalya Guidelines (2022) — Annual SFCAC Continuity Review',
    applicableStages: ['classes_1_to_5', 'classes_6_to_8', 'classes_9_to_10', 'classes_11_to_12'],
    actionSummary:
      'Once provisional or confirmed school admission is complete, obtain a dated Bonafide / Enrolment Confirmation slip from the School Head and share it privately with the DCPU Social Worker / PO-NIC so the child’s ICP and annual SFCAC sponsorship review stay uninterrupted.',
    secondaryNote:
      'Do not wait for sponsorship disbursal before completing school re-entry; school re-enrolment strengthens the DCPU continuity plan.',
    privacyGuard:
      'Hand physical copies only to the assigned DCPU caseworker or keep receipts in a locked caregiver folder.',
  },
  {
    stepNumber: 6,
    id: 'step_protect_child_privacy_at_school',
    title: 'Enforce Confidential School Handling Under JJ Act Section 74',
    legalCitation: 'JJ Act 2015 Sec. 74 (Prohibition on Disclosure of Child Identity)',
    applicableStages: ['classes_1_to_5', 'classes_6_to_8', 'classes_9_to_10', 'classes_11_to_12'],
    actionSummary:
      'Remind school staff politely that CWC orders, parental illness, domestic crisis, or sponsorship status are strictly confidential administrative records — never to be announced in assemblies, pasted on noticeboards, or circulated in parent chat groups.',
    secondaryNote:
      'If unauthorized disclosure or discrimination occurs, report confidentially to the District Education Officer (DEO), DCPU, or SCPCR / NCPCR.',
    privacyGuard:
      'Contravention of JJ Act Sec. 74 identity protections is a statutory offence.',
  },
]);

export const SOURCE_BACKED_CAVEATS = Object.freeze([
  {
    id: 'cav_income_state_variation',
    title: 'Income Ceiling & State-Specific Eligibility Rules Vary',
    topic: 'eligibility_ceiling',
    sourceAuthority: 'MWCD Mission Vatsalya Guidelines (2022) & State Child Protection Societies (SCPS)',
    sourceUrl: 'https://missionvatsalya.wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveatText:
      'Mission Vatsalya preventive guidelines reference ₹72,000/year (rural) and ₹96,000/year (other/urban) economic benchmarks alongside specified hardship categories, while some State notifications apply distinct limits or orphan/single-parent waivers. Always verify the active district ceiling with DCPU before assuming qualification or disqualification.',
  },
  {
    id: 'cav_two_child_and_duration',
    title: 'Two-Child Household Norm, Age-18 Cutoff & Annual SFCAC Review',
    topic: 'duration_quota',
    sourceAuthority: 'JJ Act 2015 Sec. 45 & Mission Vatsalya Operational Norms',
    sourceUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveatText:
      'Sponsorship generally covers children up to age 18 and up to two children per family under standard Mission Vatsalya norms (unless State rules record twin/orphan exceptions). Continuation is not automatic: SFCAC conducts periodic/annual reviews of school attendance, health, and family status.',
  },
  {
    id: 'cav_budget_not_entitlement',
    title: 'District Sanction Depends on SIR/ICP Verification & Budget Releases',
    topic: 'sanction_timing',
    sourceAuthority: 'District SFCAC / DCPU Governance Rules',
    sourceUrl: 'https://wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveatText:
      'Submitting an application to DCPU does not guarantee immediate approval or fixed payout dates. Release depends on Protection Officer home verification (SIR), Individual Care Plan (ICP), DM-chaired SFCAC approval, joint-account DBT validation, and State/District fund releases.',
  },
  {
    id: 'cav_rte_elementary_vs_secondary',
    title: 'RTE No-TC-Denial Protects Classes I–VIII; Classes IX–XII Follow Board/State Rules',
    topic: 'school_transfer',
    sourceAuthority: 'RTE Act 2009 Secs. 4, 5 & 14; Dept. of School Education & Literacy',
    sourceUrl: 'https://dsel.education.gov.in/rte',
    lastVerifiedDate: '2026-12-27',
    caveatText:
      'Statutory no-denial guarantees for missing TC or birth certificate under RTE Sections 5 and 14 apply directly to elementary schooling (Classes I–VIII, ages 6–14). Secondary/senior secondary transfers (Classes IX–XII) require checking Board registration windows, migration rules, or NIOS registration.',
  },
  {
    id: 'cav_pmcares_window',
    title: 'PM CARES for Children Covers Notified COVID-19 Orphan Window Only',
    topic: 'closed_or_specific_window',
    sourceAuthority: 'MWCD PM CARES for Children Portal',
    sourceUrl: 'https://pmcaresforchildren.in/',
    lastVerifiedDate: '2026-12-27',
    caveatText:
      'PM CARES for Children applied specifically to children orphaned by COVID-19 between 11 March 2020 and 28 February 2022 under District Magistrate verification. Non-COVID parental loss or current hardship routes to Mission Vatsalya sponsorship and active State orphan/widow-child schemes.',
  },
  {
    id: 'cav_no_fee_middlemen',
    title: 'Zero Application Fees — Beware of Fake Sponsorship Agents & OTP Fraud',
    topic: 'fraud_safety',
    sourceAuthority: 'MWCD / NCPCR / Cyber Crime Helpline 1930',
    sourceUrl: 'https://ncpcr.gov.in/',
    lastVerifiedDate: '2026-12-27',
    caveatText:
      'DCPU, CWC, SFCAC, and government schools charge zero brokerage or form-processing fees for sponsorship or RTE admission. Never pay agents, never hand over original parent death/birth documents without an official receipt, and never share Aadhaar/bank OTPs.',
  },
]);

export const OFFICIAL_PORTALS_DIRECTORY = Object.freeze([
  {
    id: 'portal_mission_vatsalya',
    name: 'Mission Vatsalya Portal (MWCD)',
    authority: 'Ministry of Women and Child Development, Govt. of India',
    scope: 'Non-institutional Sponsorship, Foster Care, After Care, CCI monitoring & Childline 1098 integration',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://missionvatsalya.wcd.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'National Helpline 1098 / State WCD & District DCPU Directory',
  },
  {
    id: 'portal_trackchild',
    name: 'TrackChild National Portal',
    authority: 'Ministry of Women and Child Development / NIC',
    scope: 'CWC / DCPU / SJPU statutory child-tracking coordination and missing/vulnerable child linkage',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://trackchild.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Helpline 1098 / 112 (do not upload unverified child photos publicly)',
  },
  {
    id: 'portal_ncpcr',
    name: 'National Commission for Protection of Child Rights (NCPCR)',
    authority: 'Statutory Child Rights Commission (CPCR Act, 2005)',
    scope: 'Monitoring JJ Act, RTE Act Sec. 12(1)(c)/transfer safeguards, and child-rights grievance escalation',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://ncpcr.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'National & State SCPCR escalation channels',
  },
  {
    id: 'portal_udise_plus',
    name: 'UDISE+ Student Module (PEN & Drop Box Reference)',
    authority: 'Department of School Education & Literacy, Ministry of Education',
    scope: '12-digit Permanent Education Number (PEN) and school-to-school Drop Box record transfer',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://udiseplus.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Operated by Schools & BEO/DEO SDMS nodal officers',
  },
  {
    id: 'portal_rte_dsel',
    name: 'Right to Education (RTE Act, 2009) — DSEL Official Portal',
    authority: 'Department of School Education & Literacy, Ministry of Education',
    scope: 'Statutory free & compulsory elementary education rules (Secs. 4, 5, 14 Special Training & TC transfer)',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://dsel.education.gov.in/rte',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'State Education Dept / District Education Officer (DEO) / BEO',
  },
  {
    id: 'portal_samagra',
    name: 'Samagra Shiksha Portal (KGBV, Special Training & CWSN)',
    authority: 'Ministry of Education, Govt. of India',
    scope: 'Out-of-school Special Training centres, Kasturba Gandhi Balika Vidyalayas, and CWSN support',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://samagra.education.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Block Resource Centre (BRC) / District Project Office (Samagra Shiksha)',
  },
  {
    id: 'portal_nios',
    name: 'National Institute of Open Schooling (NIOS)',
    authority: 'Ministry of Education Autonomous Institution',
    scope: 'Flexible secondary & senior-secondary re-entry when hardship disrupted regular Classes IX–XII attendance',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://www.nios.ac.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Official NIOS Accredited Institutions (AIs) — avoid unverified private agents',
  },
  {
    id: 'portal_nalsa',
    name: 'National Legal Services Authority (NALSA)',
    authority: 'Statutory Legal Aid Authority (LSA Act, 1987 Sec. 12(c))',
    scope: 'Free legal aid for children & women (delayed birth/death certificates, guardianship, RTE disputes)',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Helpline 15100 / District Legal Services Authority (DLSA)',
  },
  {
    id: 'portal_digilocker',
    name: 'DigiLocker (Authorized Adult / Board Certificate Retrieval)',
    authority: 'Ministry of Electronics & IT (MeitY)',
    scope: 'Official retrieval of issued Class X/XII marksheets and civil certificates when physical copies are lost',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://www.digilocker.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Access strictly via verified family/student device; never share OTPs',
  },
  {
    id: 'portal_pmcares',
    name: 'PM CARES for Children Portal',
    authority: 'Ministry of Women and Child Development, Govt. of India',
    scope: 'Status tracking for registered COVID-19 orphan beneficiaries (verify specific window restrictions)',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://pmcaresforchildren.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'District Magistrate / DCPU verification desk',
  },
  {
    id: 'portal_cpgrams',
    name: 'CPGRAMS Public Grievance Portal',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    scope: 'Escalating prolonged DCPU/BEO/school record-transfer inaction with redacted non-public summaries',
    provenance: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    url: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-27',
    contactDetail: 'Submit only via official authenticated account with child privacy precautions',
  },
  {
    id: 'demo_district_desk_card',
    name: '[Illustrative Demo] Sample District DCPU + BEO Coordination Workflow',
    authority: 'Fictional District Sample ("Model District Child Protection & Education Desk")',
    scope: 'Shows how caregivers use non-identifying labels when contacting DCPU for sponsorship and BEO for UDISE+ Drop Box transfer. Not a live district office.',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    url: '',
    lastVerifiedDate: '2026-12-27',
    contactDetail: `${MISSING_OFFICE_DETAIL_LABEL} (Illustrative demo entry — no fabricated local phone/email)`,
  },
]);

export const PREPARATION_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk_verify_non_scholarship_route',
    stage: '1. Pathway & Authority Verification',
    title: 'Confirm child-protection sponsorship vs. general scholarship separation',
    detail:
      'Verify whether the need is family-crisis care continuity (DCPU/CWC/SFCAC under Mission Vatsalya) rather than an exam-merit/category scholarship (NSP/State portal).',
  },
  {
    id: 'chk_confirm_state_income_rule',
    stage: '1. Pathway & Authority Verification',
    title: 'Verify active State/UT income & category circular with local DCPU',
    detail:
      'Check how your State Child Protection Society applies the Mission Vatsalya income ceiling (or single-parent/orphan waiver) and the 2-child family norm.',
  },
  {
    id: 'chk_check_cwc_or_dcpu_intake',
    stage: '1. Pathway & Authority Verification',
    title: 'Identify whether intake starts at DCPU directly or via CWC',
    detail:
      'Preventive family cases start at DCPU/PO-NIC; CCI-exit, unaccompanied, or foster-care cases require a CWC assessment/order.',
  },
  {
    id: 'chk_prepare_hardship_records',
    stage: '2. Referral & Hardship Documents (Offline Folder)',
    title: 'Gather parental hardship/status evidence (or note missing-record fallback)',
    detail:
      'Keep death certificate, hospital/medical-board incapacity record, or family-crisis verification privately in an offline folder; ask DCPU/DLSA 15100 if any document is delayed.',
  },
  {
    id: 'chk_prepare_income_and_age_proof',
    stage: '2. Referral & Hardship Documents (Offline Folder)',
    title: 'Collect family income record & child age/residence record privately',
    detail:
      'Prepare revenue income certificate / BPL linkage and birth/hospital/Anganwadi age record without sharing Aadhaar/ID numbers on public apps.',
  },
  {
    id: 'chk_note_sir_icp_visit',
    stage: '2. Referral & Hardship Documents (Offline Folder)',
    title: 'Note DCPU receipt date and Social Investigation Report (SIR) home visit',
    detail:
      'Record your application acknowledgement number offline and confirm when the PO-NIC / Social Worker will complete the confidential SIR and Individual Care Plan (ICP).',
  },
  {
    id: 'chk_rte_provisional_entry',
    stage: '3. School Re-Entry & Record Transfer',
    title: 'Request immediate provisional school admission (do not wait for TC or cash grant)',
    detail:
      'For Classes I–VIII, cite RTE Secs. 4, 5 & 14 so delayed TC or missing birth certificate does not pause the child’s schooling.',
  },
  {
    id: 'chk_udise_dropbox_release',
    stage: '3. School Re-Entry & Record Transfer',
    title: 'Ask prior school or BEO/DEO to move child profile into UDISE+ Drop Box',
    detail:
      'Ensure the sending school marks the exit cleanly so the receiving school can import the 12-digit PEN without duplicate-record blocks.',
  },
  {
    id: 'chk_bridge_or_kgbv_support',
    stage: '3. School Re-Entry & Record Transfer',
    title: 'Ask School Head / BRC about Special Training bridge, PM POSHAN, or KGBV',
    detail:
      'Request age-appropriate bridge instruction after any attendance gap, plus mid-day meals, textbooks, CWSN support, or KGBV residential options if eligible.',
  },
  {
    id: 'chk_enrolment_slip_for_icp',
    stage: '4. Joint Account, Renewal & Privacy Guard',
    title: 'Submit dated school enrolment confirmation privately to DCPU for ICP',
    detail:
      'Keep enrolment and attendance slips ready for SFCAC sanction and annual continuity renewal.',
  },
  {
    id: 'chk_joint_account_dbt_check',
    stage: '4. Joint Account, Renewal & Privacy Guard',
    title: 'Confirm child–caregiver joint bank/post-office account readiness for DBT',
    detail:
      'Open the joint account only after confirming DCPU facilitation instructions; never share passbook, IFSC, or OTPs with agents.',
  },
  {
    id: 'chk_jj_sec74_privacy_audit',
    stage: '4. Joint Account, Renewal & Privacy Guard',
    title: 'Verify child identity privacy under JJ Act Section 74 across every step',
    detail:
      'Confirm no child photo, real name, school name, or family crisis details were posted in public chats, and clear shared-device browser drafts when finished.',
  },
]);

export const QUERY_TARGET_AUTHORITIES = Object.freeze([
  { id: 'dcpu_dcpo', label: 'District Child Protection Unit (DCPU / DCPO)' },
  { id: 'cwc', label: 'Child Welfare Committee (CWC)' },
  { id: 'beo_deo', label: 'Block / District Education Officer (BEO / DEO)' },
  { id: 'receiving_school', label: 'Receiving School Head / SMC' },
  { id: 'dlsa', label: 'District Legal Services Authority (DLSA — 15100)' },
]);
