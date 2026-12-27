/**
 * @file catalog.js
 * @description Verified official portals, statutory rules (Apprentices Act, 1961;
 * Apprenticeship Rules, 1992; G.S.R. 610(E) 2025 amendment), worker/trainee/apprentice
 * status comparisons, contract/stipend/training discrepancy checklist, escalation contacts,
 * and clearly labeled illustrative demos for Issue #3308.
 *
 * Provenance policy:
 * - Official portal & rule records (`isIllustrativeDemo: false`) link ONLY to verified
 *   HTTPS authority domains, with unverified local contact/deadline fields left `null`.
 * - Illustrative workflow examples (`isIllustrativeDemo: true`) carry explicit
 *   `[Illustrative Demo]` prefixes and synthetic references solely for educational walkthroughs.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_FIELD_LABEL =
  'Not published in summary — verify on the official apprenticeship portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'apprenticeshipindia.gov.in',
  'nats.education.gov.in',
  'education.gov.in',
  'msde.gov.in',
  'dgt.gov.in',
  'indiacode.gov.in',
  'egazette.gov.in',
  'pib.gov.in',
  'skillindiadigital.gov.in',
  'ncvet.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'labour.gov.in',
  'samadhan.labour.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'bopter.gov.in',
  'boatwr.education.gov.in',
  'boat-srp.com',
  'boatnr.org',
  'rdsdemaharashtra.dgt.gov.in',
  'rdsdetamilnadu.dgt.gov.in',
  'rdsdekarnataka.dgt.gov.in',
  'rdsdeuttarpradesh.dgt.gov.in',
  'dvet.gov.in',
  'grievanceredressal.dvet.gov.in',
  'mahaswayam.gov.in',
  'sewayojan.up.nic.in',
]);

export const URGENT_HELP_CALLOUT = Object.freeze({
  title: 'Workplace Safety Risk, Fraudulent Fee Demand, or Urgent Legal Aid',
  numbers: [
    '112 (Emergency / Workplace Injury or Immediate Threat)',
    '15100 (NALSA Free Legal Aid Helpline)',
    '1930 (National Cyber Fraud Helpline — for fake apprenticeship fee/DBT scams)',
    'Zero Registration Fee on NAPS / NATS',
  ],
  instruction:
    'Official apprenticeship registration on Apprenticeship India (NAPS) and NATS is free for candidates. Do not pay intermediaries, share OTPs, or hand over original certificates. Report workplace injury/coercion to 112 and fee/OTP fraud to 1930 or cybercrime.gov.in.',
});

export const NON_APPRENTICE_AND_NON_ADJUDICATION_GUARDRAIL =
  'Statutory Status & Non-Adjudication Notice: Not every workplace trainee, intern, or probationer is legally an apprentice. Under the Apprentices Act, 1961 (Section 18), statutory apprentice status requires a registered contract under a covered framework (such as NAPS or NATS). Civic Help Setu does NOT adjudicate employment status, verify individual contracts, calculate binding payouts, or file official grievances.';

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const WORKER_STATUS_CATEGORIES = Object.freeze([
  {
    id: 'statutory_apprentice_naps',
    title: 'Statutory Apprentice — Designated / Optional Trade (NAPS)',
    legallyApprentice: true,
    legalLabel: 'Yes — Statutory Trainee under Apprentices Act, 1961 (when contract registered)',
    governingFramework: 'Apprentices Act, 1961 (Sec. 4, 18) & Apprenticeship Rules, 1992 (NAPS)',
    contractRequirement:
      'Mandatory digital contract signed and registered/approved on Apprenticeship India (apprenticeshipindia.gov.in) through the establishment and Apprenticeship Adviser.',
    wageOrStipendRule:
      'Minimum monthly stipend under Rule 11 (revised by G.S.R. 610(E), effective 11 Sep 2025: ₹6,800–₹12,300 by qualification); payable by the 10th of the next month; no deductions for sanctioned casual/medical leave.',
    socialSecurityAndLabourLaw:
      'Section 18 treats a registered apprentice as a trainee and NOT a worker; regular EPF/ESI/Industrial Disputes worker protections generally do not apply unless contract/statute provides otherwise.',
    trainingObligations:
      'Structured Basic Training / Related Instruction + On-the-Job Training under a qualified mentor, Rule 12 working hours (42–48 hrs/wk; under-18 limited to 8 AM–6 PM), Rule 13 leave, safety compliance, and assessment leading to NAC/CoP.',
    grievanceChannel:
      'Apprenticeship India grievance route -> Jurisdictional Apprenticeship Adviser / Regional Directorate (RDSDE) / State Apprenticeship Directorate -> CPGRAMS.',
    portalUrl: 'https://www.apprenticeshipindia.gov.in/',
    portalLabel: 'Apprenticeship India (NAPS)',
  },
  {
    id: 'statutory_apprentice_nats',
    title: 'Statutory Apprentice — Graduate / Technician / Diploma (NATS)',
    legallyApprentice: true,
    legalLabel: 'Yes — Statutory Trainee under Apprentices Act, 1961 (when contract registered)',
    governingFramework:
      'Apprentices Act, 1961 & Apprenticeship Rules, 1992 (Ministry of Education — BOAT / BOPT / NATS 2.0)',
    contractRequirement:
      'Mandatory digital apprenticeship contract generated and approved on NATS 2.0 (nats.education.gov.in) via the establishment and regional BOAT/BOPT.',
    wageOrStipendRule:
      'Minimum monthly stipend by qualification (e.g., Diploma/Technician ₹10,900; Graduate/Degree ₹12,300 under G.S.R. 610(E) Sept 2025, subject to applicable notification/BOAT circular date).',
    socialSecurityAndLabourLaw:
      'Section 18 trainee status during registered training period; government reimbursement/DBT under NATS 2.0 does not convert the engagement into permanent employment.',
    trainingObligations:
      'Departmental training hours aligned with the establishment department (Rule 12), structured engineering/vocational training schedule, Rule 13 leave, and Certificate of Proficiency (CoP) upon completion.',
    grievanceChannel:
      'NATS 2.0 Portal -> Regional Board of Apprenticeship / Practical Training (BOAT NR / SR / WR / BOPT ER) -> Central Apprenticeship Adviser / CPGRAMS.',
    portalUrl: 'https://nats.education.gov.in/',
    portalLabel: 'NATS 2.0 Portal',
  },
  {
    id: 'regular_employee',
    title: 'Regular Employee / Contract Worker',
    legallyApprentice: false,
    legalLabel: 'No — Regular Worker / Employee (NOT a statutory apprentice)',
    governingFramework:
      'Appointment Letter / Standing Orders, Minimum Wages Act, Payment of Wages Act, Industrial Disputes Act / Labour Codes, EPF & ESI Acts',
    contractRequirement:
      'Employment / appointment contract (full-time, fixed-term, or contract worker); NOT registered on NAPS or NATS.',
    wageOrStipendRule:
      'Entitled to agreed salary/statutory minimum wages (not apprenticeship stipend floors), overtime wages where applicable, and statutory bonus/gratuity on eligibility.',
    socialSecurityAndLabourLaw:
      'Covered as a worker/employee under applicable labour laws, EPF, ESI, maternity/workplace safety statutes, and Industrial Disputes remedies.',
    trainingObligations:
      'Job duties and induction governed by employment contract and workplace policies; employer cannot bypass minimum wage or EPF/ESI obligations simply by calling a regular worker an "apprentice" without a registered Act contract.',
    grievanceChannel:
      'Establishment HR / Internal Grievance Committee -> Jurisdictional Labour Commissioner / Ministry of Labour SAMADHAN Portal (samadhan.labour.gov.in).',
    portalUrl: 'https://samadhan.labour.gov.in/',
    portalLabel: 'SAMADHAN Labour Portal',
  },
  {
    id: 'other_trainee_intern',
    title: 'Company Trainee / Unregistered Intern / Probationer',
    legallyApprentice: false,
    legalLabel: 'No — Not Automatically an Apprentice under the Apprentices Act, 1961',
    governingFramework:
      'Private Offer Letter / University MoU / AICTE-College Internship Guidelines (or Labour Law if performing regular work)',
    contractRequirement:
      'Company-issued "Trainee", "GET/DET", "Probationer", or "Intern" letter without NAPS/NATS statutory contract registration.',
    wageOrStipendRule:
      'Governed by the offer letter, university scheme, or applicable minimum wage rules if actually functioning as a worker — statutory NAPS/NATS stipend floor & DBT do NOT automatically apply without registered contract.',
    socialSecurityAndLabourLaw:
      'Does NOT confer Section 18 apprentice status, NAC/CoP statutory certification, or Apprenticeship Adviser dispute jurisdiction. If assigned routine production/worker duties without statutory training registration, labour authorities may examine actual employment status.',
    trainingObligations:
      'Set by the private offer letter or academic institution; Apprenticeship Rules 1992 leave/hours/termination rules apply only when a valid contract is registered under the Act.',
    grievanceChannel:
      'Academic Placement Cell (for college internships) / Employer HR -> Labour Commissioner (SAMADHAN) if performing regular employee work without lawful pay -> NALSA 15100 for legal aid.',
    portalUrl: 'https://labour.gov.in/',
    portalLabel: 'Ministry of Labour & Employment',
  },
]);

export const STIPEND_TIERS_GSR_610E = Object.freeze([
  {
    id: 'class_5_9',
    qualification: 'School pass-outs (Class 5th to Class 9th)',
    previousMinInr: 5000,
    revisedMinInr: 6800,
    typicalTrack: 'NAPS (Optional / Trade)',
  },
  {
    id: 'class_10',
    qualification: 'School pass-outs (Class 10th)',
    previousMinInr: 6000,
    revisedMinInr: 8200,
    typicalTrack: 'NAPS (Designated / Optional Trade)',
  },
  {
    id: 'class_12',
    qualification: 'School pass-outs (Class 12th)',
    previousMinInr: 7000,
    revisedMinInr: 9600,
    typicalTrack: 'NAPS (Designated / Optional Trade)',
  },
  {
    id: 'iti_certificate',
    qualification: 'National or State Trade Certificate Holder (ITI)',
    previousMinInr: 7000,
    revisedMinInr: 9600,
    typicalTrack: 'NAPS (Designated Trade)',
  },
  {
    id: 'technician_vocational',
    qualification: 'Technician (Vocational) Apprentice / Vocational Certificate / Diploma Sandwich',
    previousMinInr: 7000,
    revisedMinInr: 9600,
    typicalTrack: 'NATS / NAPS',
  },
  {
    id: 'diploma_technician',
    qualification: 'Technician Apprentices / Diploma Holder (any stream) / Degree Sandwich',
    previousMinInr: 8000,
    revisedMinInr: 10900,
    typicalTrack: 'NATS (BOAT / BOPT)',
  },
  {
    id: 'graduate_degree',
    qualification: 'Graduate Apprentices / Degree Apprentices (any stream)',
    previousMinInr: 9000,
    revisedMinInr: 12300,
    typicalTrack: 'NATS / Degree Apprenticeship',
  },
]);

export const TRAINING_OBLIGATION_RULES = Object.freeze([
  {
    id: 'rule_11_stipend_timing',
    ruleRef: 'Rule 11, Apprenticeship Rules, 1992 & G.S.R. 610(E) (Sep 2025)',
    topic: 'Minimum Stipend, 10th-of-Month Payment & Leave Deductions',
    summary:
      'Establishments must pay at least the prescribed minimum monthly stipend (₹6,800–₹12,300 under G.S.R. 610(E) effective 11 Sep 2025; earlier contracts prior to revision must verify applicable transitional/circular date) by the 10th day of the following month. No stipend deduction is permitted for sanctioned casual or medical leave.',
    sourceUrl: 'https://egazette.gov.in/',
    sourceLabel: 'Official Gazette of India (egazette.gov.in)',
  },
  {
    id: 'rule_12_working_hours',
    ruleRef: 'Rule 12, Apprenticeship Rules, 1992',
    topic: 'Weekly Working Hours, Shift Timing & Related Instruction',
    summary:
      'Trade apprentices work 42–48 hours/week inclusive of Related Instruction (typically 42 hrs in basic training, 42–45 hrs in 2nd year, normal worker hours in 3rd+ year). Graduate/Technician apprentices follow the attached department hours. Apprentices under 18 years cannot be engaged outside 8:00 AM – 6:00 PM without specific Apprenticeship Adviser approval.',
    sourceUrl: 'https://www.indiacode.gov.in/',
    sourceLabel: 'India Code — Apprentices Act & Rules',
  },
  {
    id: 'rule_13_leave',
    ruleRef: 'Rule 13, Apprenticeship Rules, 1992',
    topic: 'Casual, Medical & Extraordinary Leave Entitlements',
    summary:
      'Apprentices are eligible for up to 12 days Casual Leave, 15 days Medical Leave (with Registered Medical Practitioner certificate where required), and up to 10 days Extraordinary Leave per year under Rule 13 norms. Unutilized leave ordinarily does not carry forward or convert to cash.',
    sourceUrl: 'https://dgt.gov.in/',
    sourceLabel: 'Directorate General of Training (DGT)',
  },
  {
    id: 'rule_8_termination',
    ruleRef: 'Section 7, Apprentices Act, 1961 & Rule 8, Apprenticeship Rules, 1992',
    topic: 'Premature Termination, Novation & Adviser Approval',
    summary:
      'A registered apprenticeship contract cannot be arbitrarily cancelled on verbal notice. Either party seeking premature termination must apply to the jurisdictional Apprenticeship Adviser, who evaluates breach/mutual consent and any statutory compensation under Section 7 / Rule 8.',
    sourceUrl: 'https://www.msde.gov.in/',
    sourceLabel: 'Ministry of Skill Development & Entrepreneurship (MSDE)',
  },
  {
    id: 'sec_14_16_mentor_safety',
    ruleRef: 'Sections 11, 14–16, Apprentices Act, 1961',
    topic: 'Safety, Qualified Training & Basic Instruction Obligations',
    summary:
      'Employers must provide training aligned to the registered trade curriculum, appoint qualified instructional/supervisory staff, ensure Factories/workplace health & safety protections (including compensation for employment injury under Sec. 16), and release apprentices for required assessments.',
    sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
    sourceLabel: 'Apprenticeship India Portal',
  },
  {
    id: 'naps_nats_dbt_split',
    ruleRef: 'NAPS-2 Guidelines & NATS 2.0 BOAT/BOPT Guidelines',
    topic: 'Government DBT Share vs Employer Payment Responsibility',
    summary:
      'Under NAPS-2, central support (25% of prescribed minimum stipend up to ₹1,500/month via Aadhaar-seeded DBT) does NOT excuse the employer from paying its share on time. Under NATS 2.0, establishments disburse full stipend and claim/process the BOAT/BOPT government share per active DBT/reimbursement circulars.',
    sourceUrl: 'https://nats.education.gov.in/',
    sourceLabel: 'NATS 2.0 Portal (Ministry of Education)',
  },
]);

export const FRAMEWORK_RECORDS = Object.freeze([
  {
    id: 'naps-apprenticeship-india',
    title: 'Apprenticeship India Portal (NAPS / Designated & Optional Trades)',
    frameworkTrack: 'naps',
    jurisdictionId: 'central',
    jurisdictionName: 'Central / All India (MSDE & DGT)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Apprentices Act, 1961 & NAPS-2 Operational Framework',
    summary:
      'Primary national portal for candidate registration, contract generation/signing, attendance tracking, DBT stipend status, and NAPS portal grievance tickets for designated and optional trade apprentices.',
    appliesTo: 'Trade / ITI / School pass-out / Optional Trade apprentices (NOT NATS engineering graduates/diploma holders unless registered on NAPS).',
    keyObligationNote:
      'Verify that contract status reads "Approved/Registered" (not merely "Offered" or "Pending") and confirm employer + DBT share breakdown.',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://www.apprenticeshipindia.gov.in/',
    portalAuthority: 'Directorate General of Training (DGT), MSDE',
    localNoticeRef: null,
  },
  {
    id: 'nats-education-portal',
    title: 'National Apprenticeship Training Scheme (NATS 2.0) Portal',
    frameworkTrack: 'nats',
    jurisdictionId: 'central',
    jurisdictionName: 'Central / Regional BOAT & BOPT (Ministry of Education)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Apprentices Act, 1961 (Graduate, Technician & Technician Vocational)',
    summary:
      'Official Ministry of Education portal operated with regional Boards (BOAT NR, SR, WR and BOPT ER) for engineering/non-engineering graduate, diploma, and vocational apprenticeship contracts and Certificate of Proficiency (CoP).',
    appliesTo: 'Graduate, Diploma/Technician, and Technician (Vocational) apprentices with active NATS enrolment and approved contract.',
    keyObligationNote:
      'Check which regional Board (NR/SR/WR/ER) supervises your establishment state and confirm monthly attendance & stipend upload status.',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://nats.education.gov.in/',
    portalAuthority: 'Department of Higher Education, Ministry of Education / BOAT-BOPT',
    localNoticeRef: null,
  },
  {
    id: 'gsr-610e-stipend-amendment',
    title: 'Apprenticeship (Amendment) Rules, 2025 — Gazette G.S.R. 610(E)',
    frameworkTrack: 'statutory_rules',
    jurisdictionId: 'central',
    jurisdictionName: 'All India Statutory Notification (MSDE)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'G.S.R. 610(E) dated 03 Sep 2025 (effective 11 Sep 2025)',
    summary:
      'Revises statutory minimum monthly stipends across seven qualification categories (₹6,800 to ₹12,300), integrates Degree Apprenticeships, and updates establishment engagement quota (2.5%–15% for 30+ staff establishments) and PwBD inclusion.',
    appliesTo: 'Registered apprentices under the Apprentices Act, 1961 subject to effective-date & portal implementation circulars.',
    keyObligationNote:
      'Compare your contract start/renewal date and NAPS/NATS portal rate against G.S.R. 610(E) and current PIB/MSDE/BOAT implementation notices before asserting arrears.',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://egazette.gov.in/',
    portalAuthority: 'Gazette of India / Ministry of Skill Development & Entrepreneurship',
    localNoticeRef: 'G.S.R. 610(E)',
  },
  {
    id: 'indiacode-apprentices-act',
    title: 'The Apprentices Act, 1961 (Section 18, Section 7, Section 16 & Penalties)',
    frameworkTrack: 'statutory_rules',
    jurisdictionId: 'central',
    jurisdictionName: 'Central Statute (India Code)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Act No. 52 of 1961 (as amended)',
    summary:
      'Primary statute defining registered apprentices as trainees rather than workers (Section 18), setting contract termination rules (Section 7), injury compensation (Section 16), and Apprenticeship Adviser dispute jurisdiction.',
    appliesTo: 'Applies ONLY where a covered apprenticeship engagement/contract exists under the Act — NOT automatically to arbitrary company trainees or unregistered interns.',
    keyObligationNote:
      'Section 18 does not let an employer mislabel an unregistered regular worker as an apprentice to evade labour laws.',
    publishedDate: null,
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://www.indiacode.gov.in/',
    portalAuthority: 'Legislative Department / India Code',
    localNoticeRef: 'Act 52 of 1961',
  },
  {
    id: 'msde-dgt-policy-circulars',
    title: 'MSDE & DGT Official Rules, NAPS-2 Guidelines & AITT Schedules',
    frameworkTrack: 'naps',
    jurisdictionId: 'central',
    jurisdictionName: 'Central Policy & Trade Testing (MSDE / DGT)',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'MSDE / DGT Circulars & Skill India Digital Hub',
    summary:
      'Official ministry/directorate publications for trade curricula, NAPS-2 DBT guidelines, All India Trade Test (AITT) assessment, and National Apprenticeship Certificate (NAC) issuance.',
    appliesTo: 'Trade & Optional Trade apprentices, Basic Training Providers (BTPs), and establishments.',
    keyObligationNote:
      'Verify latest NAPS-2 DBT circulars and AITT assessment timelines directly on msde.gov.in, dgt.gov.in, or skillindiadigital.gov.in.',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://www.msde.gov.in/',
    portalAuthority: 'Ministry of Skill Development and Entrepreneurship',
    localNoticeRef: null,
  },
  {
    id: 'samadhan-regular-worker-route',
    title: 'SAMADHAN Portal (Non-Apprentice / Regular Worker & Misclassification Route)',
    frameworkTrack: 'non_apprentice_route',
    jurisdictionId: 'central',
    jurisdictionName: 'Central / State Labour Commissioners',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Industrial Disputes / Wage Claims / Labour Codes Portal',
    summary:
      'Official Ministry of Labour & Employment portal for regular workers, contract employees, and unregistered trainees performing regular employee duties whose disputes fall outside Apprentices Act jurisdiction.',
    appliesTo: 'Regular employees, contract staff, or unregistered trainees NOT holding a statutory apprenticeship contract.',
    keyObligationNote:
      'Use this route (or State Labour Department) when you are NOT a registered apprentice under NAPS/NATS and face unpaid wages, illegal deductions, or wrongful termination.',
    publishedDate: null,
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://samadhan.labour.gov.in/',
    portalAuthority: 'Office of Chief Labour Commissioner (Central), MoLE',
    localNoticeRef: null,
  },
  {
    id: 'demo-naps-stipend-shortfall',
    title: '[Illustrative Demo] NAPS Contract Stipend Below Revised G.S.R. 610(E) Floor & Held Leave Pay',
    frameworkTrack: 'naps',
    jurisdictionId: 'maharashtra',
    jurisdictionName: 'Maharashtra (Illustrative Case Walkthrough)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    ruleReference: 'DEMO-NAPS-2026-041 (Synthetic Training Scenario)',
    summary:
      'Illustrates an ITI certificate apprentice on a valid NAPS contract receiving ₹6,500/month with deductions for 2 days of sanctioned medical leave — below both ₹7,000 legacy floor and ₹9,600 revised G.S.R. 610(E) tier.',
    appliesTo: 'Educational walkthrough for checking contract rate vs Rule 11 deduction bar and escalating via Apprenticeship India + RDSDE Maharashtra.',
    keyObligationNote:
      'Synthetic demo only. Always inspect your signed contract version, attendance approval status, and bank credit dates before raising a discrepancy note.',
    publishedDate: '2026-10-15',
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://rdsdemaharashtra.dgt.gov.in/',
    portalAuthority: 'RDSDE Maharashtra (Reference Portal Link)',
    localNoticeRef: 'DEMO-NAPS-2026-041',
  },
  {
    id: 'demo-unregistered-company-trainee',
    title: '[Illustrative Demo] Unregistered "Shop-Floor Trainee" Offered Without NAPS/NATS Contract',
    frameworkTrack: 'non_apprentice_route',
    jurisdictionId: 'tamil_nadu',
    jurisdictionName: 'Tamil Nadu (Illustrative Misclassification Walkthrough)',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    ruleReference: 'DEMO-TRAINEE-2026-019 (Synthetic Status Walkthrough)',
    summary:
      'Illustrates a diploma graduate hired on a private "Technical Trainee" letter for 12-hour production shifts without NATS or NAPS contract registration, zero training syllabus, and no mentor.',
    appliesTo: 'Demonstrates why not every workplace trainee is legally an apprentice: no NATS/NAPS contract means no CoP/NAC or Section 18 apprentice classification.',
    keyObligationNote:
      'Synthetic demo only. Clarify contract registration in writing; if unregistered and performing regular work, check minimum-wage and Labour Commissioner (SAMADHAN) channels rather than assuming apprenticeship status.',
    publishedDate: '2026-11-02',
    lastVerifiedDate: '2026-12-27',
    officialUrl: 'https://samadhan.labour.gov.in/',
    portalAuthority: 'Ministry of Labour SAMADHAN (Reference Portal Link)',
    localNoticeRef: 'DEMO-TRAINEE-2026-019',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'central',
    name: 'All India / Central Baseline (MSDE, DGT & MoE NATS)',
    napsAuthority: 'Directorate General of Training (DGT) / Central Apprenticeship Adviser, MSDE',
    natsAuthority: 'Boards of Apprenticeship / Practical Training (BOAT / BOPT), Ministry of Education',
    portalUrl: 'https://www.apprenticeshipindia.gov.in/',
    secondaryPortalUrl: 'https://nats.education.gov.in/',
    nonApprenticeUrl: 'https://samadhan.labour.gov.in/',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    summary:
      'Always identify whether your contract is registered on Apprenticeship India (NAPS), NATS 2.0 (BOAT/BOPT), or unregistered (outside the Apprentices Act) before selecting a grievance channel.',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra (RDSDE Mumbai / DVET / BOAT-WR)',
    napsAuthority: 'RDSDE Maharashtra (Mumbai) & DVET Maharashtra State Apprenticeship Adviser',
    natsAuthority: 'Board of Apprenticeship Training — Western Region (BOAT-WR, Mumbai)',
    portalUrl: 'https://rdsdemaharashtra.dgt.gov.in/',
    secondaryPortalUrl: 'https://grievanceredressal.dvet.gov.in/',
    nonApprenticeUrl: 'https://samadhan.labour.gov.in/',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    summary:
      'Central-sector establishments route NAPS grievances via RDSDE Maharashtra; state-sector and ITI/DVET matters route through DVET Maharashtra Grievance Redressal; graduate/diploma NATS routes via BOAT-WR.',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu (RDSDE Chennai / BOAT-SR)',
    napsAuthority: 'RDSDE Tamil Nadu (Chennai) & State Directorate of Employment and Training',
    natsAuthority: 'Board of Apprenticeship Training — Southern Region (BOAT-SR, Chennai)',
    portalUrl: 'https://www.rdsdetamilnadu.dgt.gov.in/',
    secondaryPortalUrl: 'https://www.boat-srp.com/',
    nonApprenticeUrl: 'https://samadhan.labour.gov.in/',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    summary:
      'Verify whether the establishment falls under central jurisdiction (RDSDE Tamil Nadu / BOAT-SR) or state vocational administration before filing a written representation.',
  },
  {
    id: 'karnataka',
    name: 'Karnataka (RDSDE Bengaluru / BOAT-SR)',
    napsAuthority: 'RDSDE Karnataka (Bengaluru)',
    natsAuthority: 'Board of Apprenticeship Training — Southern Region (BOAT-SR)',
    portalUrl: 'https://rdsdekarnataka.dgt.gov.in/',
    secondaryPortalUrl: 'https://nats.education.gov.in/',
    nonApprenticeUrl: 'https://samadhan.labour.gov.in/',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    summary:
      'Compare registered portal contract, attendance sheets, and bank credit dates before escalating trade-apprenticeship grievances to RDSDE Karnataka or NATS grievances to BOAT-SR.',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh (RDSDE Kanpur / BOAT-NR)',
    napsAuthority: 'RDSDE Uttar Pradesh (Kanpur) & State Apprenticeship Adviser',
    natsAuthority: 'Board of Apprenticeship Training — Northern Region (BOAT-NR, Kanpur)',
    portalUrl: 'https://rdsdeuttarpradesh.dgt.gov.in/',
    secondaryPortalUrl: 'https://www.boatnr.org/',
    nonApprenticeUrl: 'https://sewayojan.up.nic.in/',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    summary:
      'Note that Sewayojan is a state employment/listing portal, not a substitute for an approved NAPS or NATS contract. Confirm registered contract ID before escalating to RDSDE Kanpur or BOAT-NR.',
  },
  {
    id: 'west_bengal_east',
    name: 'Eastern Region / West Bengal, Odisha, Bihar, Jharkhand (BOPT-ER)',
    napsAuthority: 'Jurisdictional Regional Directorate (RDSDE) / State Apprenticeship Adviser',
    natsAuthority: 'Board of Practical Training — Eastern Region (BOPT-ER, Kolkata)',
    portalUrl: 'https://www.bopter.gov.in/',
    secondaryPortalUrl: 'https://nats.education.gov.in/',
    nonApprenticeUrl: 'https://samadhan.labour.gov.in/',
    publishedDate: '2025-09-11',
    lastVerifiedDate: '2026-12-27',
    summary:
      'Graduate, diploma, and technician apprentices across Eastern Region states escalate NATS contract and stipend issues to BOPT-ER Kolkata; trade/optional apprentices verify RDSDE/NAPS portal status.',
  },
  {
    id: 'other_state_ut',
    name: 'Other State / UT (Verify Regional Directorate or State Portal)',
    napsAuthority: 'Jurisdictional RDSDE via DGT directory / State Directorate of Skill Development',
    natsAuthority: 'Corresponding Regional BOAT / BOPT on NATS 2.0 Portal',
    portalUrl: 'https://dgt.gov.in/',
    secondaryPortalUrl: 'https://pgportal.gov.in/',
    nonApprenticeUrl: 'https://samadhan.labour.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-27',
    summary:
      'State-specific apprenticeship office pages for this State/UT are not pre-loaded in this local directory. Do NOT substitute another state’s RDSDE or DVET contact — verify the active jurisdictional office on dgt.gov.in, apprenticeshipindia.gov.in, or nats.education.gov.in.',
  },
]);

export const DISCREPANCY_CHECKLIST = Object.freeze([
  {
    id: 'chk-contract-portal-reg',
    stage: '1. Contract Registration & Status',
    label: 'Confirm active "Registered / Approved" contract on NAPS or NATS (not just a private offer letter)',
    detail:
      'Verify your candidate profile and contract status directly on apprenticeshipindia.gov.in or nats.education.gov.in. An unregistered "Trainee" or "Intern" letter does NOT confer statutory apprentice status under Section 18.',
    documentRef: 'Apprentices Act, 1961 — Sec. 4 & Sec. 18; NAPS/NATS Portal Contract PDF',
    sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
  },
  {
    id: 'chk-establishment-trade-match',
    stage: '1. Contract Registration & Status',
    label: 'Match legal establishment name, site address, trade name, and training duration',
    detail:
      'Check that the actual workplace location, assigned trade/curriculum, and start/end dates match the registered contract rather than unrecorded transfers or verbal extensions.',
    documentRef: 'Apprenticeship Rules, 1992 — Schedule V / Registered Contract Schedule',
    sourceUrl: 'https://dgt.gov.in/',
  },
  {
    id: 'chk-status-misclassification',
    stage: '1. Contract Registration & Status',
    label: 'Check for employee vs apprentice misclassification (EPF/ESI deductions or standalone production shift)',
    detail:
      'If treated like a regular worker without a registered contract or subjected to unexplained PF/ESI deductions alongside an "apprentice" label, clarify written employment status immediately.',
    documentRef: 'Apprentices Act, 1961 — Sec. 18 vs Regular Labour Codes',
    sourceUrl: 'https://www.indiacode.gov.in/',
  },
  {
    id: 'chk-stipend-floor',
    stage: '2. Stipend Floor, Deductions & DBT',
    label: 'Compare contracted & paid monthly stipend against Rule 11 & G.S.R. 610(E) minimum floor',
    detail:
      'Cross-check your qualification tier (₹6,800 to ₹12,300/month under G.S.R. 610(E), effective 11 Sep 2025; check prior baseline/BOAT circulars for earlier contracts) and any multi-year increase terms.',
    documentRef: 'Rule 11, Apprenticeship Rules, 1992 & Gazette G.S.R. 610(E)',
    sourceUrl: 'https://egazette.gov.in/',
  },
  {
    id: 'chk-10th-day-deadline',
    stage: '2. Stipend Floor, Deductions & DBT',
    label: 'Verify stipend credit date against the 10th-of-following-month rule',
    detail:
      'Record the exact month(s) delayed or paid late past the 10th of the succeeding month, along with portal attendance approval status for each affected month.',
    documentRef: 'Rule 11(2), Apprenticeship Rules, 1992 — Monthly Stipend Payment Timeline',
    sourceUrl: 'https://www.msde.gov.in/',
  },
  {
    id: 'chk-no-leave-deductions',
    stage: '2. Stipend Floor, Deductions & DBT',
    label: 'Check payslips/portal records for improper deductions during casual/medical leave or training',
    detail:
      'Stipend cannot be cut for sanctioned casual leave (up to 12 days) or medical leave (up to 15 days), nor should unauthorised fees, tool charges, or security deposits be deducted.',
    documentRef: 'Rule 11 & Rule 13, Apprenticeship Rules, 1992',
    sourceUrl: 'https://www.indiacode.gov.in/',
  },
  {
    id: 'chk-dbt-split-audit',
    stage: '2. Stipend Floor, Deductions & DBT',
    label: 'Reconcile employer share vs NAPS-2 / NATS government DBT share',
    detail:
      'Check Aadhaar-bank seeding status on the portal and confirm the employer did not withhold or delay its share while blaming government DBT processing.',
    documentRef: 'NAPS-2 Operational Guidelines / NATS 2.0 DBT Records',
    sourceUrl: 'https://nats.education.gov.in/',
  },
  {
    id: 'chk-working-hours',
    stage: '3. Training Hours, Leave, Safety & Mentorship',
    label: 'Audit weekly working hours (42–48 hrs/wk trade; department hours grad/diploma) & night-shift rules',
    detail:
      'Confirm Related Instruction hours are counted within weekly limits and that apprentices under 18 are not scheduled outside 8:00 AM – 6:00 PM without Apprenticeship Adviser approval.',
    documentRef: 'Rule 12, Apprenticeship Rules, 1992 — Hours of Work',
    sourceUrl: 'https://dgt.gov.in/',
  },
  {
    id: 'chk-leave-register',
    stage: '3. Training Hours, Leave, Safety & Mentorship',
    label: 'Verify approved attendance register and Rule 13 leave accounting (12 CL / 15 ML / 10 EL)',
    detail:
      'Ask for written correction if approved attendance days were under-recorded before stipend processing.',
    documentRef: 'Rule 13, Apprenticeship Rules, 1992 — Grant of Leave',
    sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
  },
  {
    id: 'chk-mentor-curriculum-safety',
    stage: '3. Training Hours, Leave, Safety & Mentorship',
    label: 'Confirm designated mentor, Basic/Related Instruction, and workplace safety gear',
    detail:
      'Verify you receive structured trade training under qualified staff and statutory health/safety protections (Sec. 14–16), not unmentored menial or hazardous labour.',
    documentRef: 'Apprentices Act, 1961 — Sec. 11, Sec. 14–16',
    sourceUrl: 'https://www.indiacode.gov.in/',
  },
  {
    id: 'chk-no-fee-or-original-docs',
    stage: '3. Training Hours, Leave, Safety & Mentorship',
    label: 'Ensure no registration fees paid and no original certificates unlawfully impounded',
    detail:
      'Official NAPS/NATS portals charge zero candidate registration fees. Retain self-attested copies and request written return if original mark sheets/certificates are held.',
    documentRef: 'MSDE / NAPS Candidate Safeguard Notice',
    sourceUrl: 'https://www.skillindiadigital.gov.in/',
  },
  {
    id: 'chk-termination-adviser',
    stage: '4. Termination, Assessment & Escalation',
    label: 'Check whether any premature contract termination followed Rule 8 / Adviser approval',
    detail:
      'Verbal dismissal or forced resignation without an Apprenticeship Adviser application violates Section 7 / Rule 8 contract termination safeguards.',
    documentRef: 'Apprentices Act, 1961 — Sec. 7 & Rule 8',
    sourceUrl: 'https://www.msde.gov.in/',
  },
  {
    id: 'chk-assessment-certificate',
    stage: '4. Termination, Assessment & Escalation',
    label: 'Verify completion assessment (AITT) / attendance upload for NAC or CoP issuance',
    detail:
      'Ensure practical marks, attendance, and completion upload are submitted on time so National Apprenticeship Certificate (NAC) or Certificate of Proficiency (CoP) is not blocked.',
    documentRef: 'Apprentices Act, 1961 — Sec. 21 & DGT / BOAT Certification Rules',
    sourceUrl: 'https://nats.education.gov.in/',
  },
  {
    id: 'chk-written-trail-escalation',
    stage: '4. Termination, Assessment & Escalation',
    label: 'Preserve dated written query to establishment before filing RDSDE / BOAT / CPGRAMS escalation',
    detail:
      'Keep portal ticket IDs, written HR/mentor responses, and contract reference numbers (never share OTPs or full bank passwords) to support Apprenticeship Adviser or CPGRAMS review.',
    documentRef: 'Portal Grievance Ticket & CPGRAMS / RTI Reference',
    sourceUrl: 'https://pgportal.gov.in/',
  },
]);

export const DISCREPANCY_GROUNDS = Object.freeze([
  {
    id: 'contract_unregistered_mislabel',
    label: 'Promised apprenticeship without NAPS/NATS contract registration (status ambiguity)',
  },
  {
    id: 'stipend_below_minimum_floor',
    label: 'Monthly stipend below Rule 11 / G.S.R. 610(E) minimum tier for qualification',
  },
  {
    id: 'stipend_delayed_past_10th',
    label: 'Stipend delayed past the 10th of the following month or DBT share mismatch',
  },
  {
    id: 'unlawful_stipend_deduction',
    label: 'Improper deduction for sanctioned casual/medical leave, tools, or fees',
  },
  {
    id: 'excess_hours_or_minor_shift',
    label: 'Working hours exceed Rule 12 limits or under-18 shift outside 8 AM–6 PM',
  },
  {
    id: 'no_training_plan_or_safety',
    label: 'No structured trade training, missing mentor, or unsafe workplace conditions',
  },
  {
    id: 'arbitrary_termination_or_cert_hold',
    label: 'Termination without Apprenticeship Adviser approval (Rule 8) or withheld completion/NAC/CoP',
  },
]);

export const ESCALATION_CONTACTS = Object.freeze([
  {
    id: 'esc-naps-portal',
    name: 'Apprenticeship India Portal Support & Grievance Module (NAPS)',
    channelCategory: 'portal_grievance',
    track: 'NAPS (Designated & Optional Trades)',
    jurisdictionId: 'central',
    role: 'First-line digital ticket for contract approval delays, attendance mismatches, DBT pending status, and trade/AITT queries.',
    whenToUse: 'Registered or pending NAPS contracts on apprenticeshipindia.gov.in.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://www.apprenticeshipindia.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-nats-portal',
    name: 'NATS 2.0 Portal & Regional BOAT / BOPT Grievance Desk',
    channelCategory: 'boat_bopt',
    track: 'NATS (Graduate, Diploma & Technician Vocational)',
    jurisdictionId: 'central',
    role: 'Contract verification, DBT stipend disbursement tracking, Certificate of Proficiency (CoP), and establishment disputes for NATS.',
    whenToUse: 'Registered or enrolled NATS 2.0 apprentices supervised by BOAT/BOPT.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://nats.education.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-boat-nr',
    name: 'BOAT Northern Region (Kanpur) — UP, Delhi, Rajasthan, Haryana, Punjab, UK, HP, J&K',
    channelCategory: 'boat_bopt',
    track: 'NATS Northern Region',
    jurisdictionId: 'uttar_pradesh',
    role: 'Regional Board under Ministry of Education overseeing NATS contracts, stipend reimbursement/DBT, and apprentice grievances in Northern India.',
    whenToUse: 'Graduate/Diploma NATS apprentices whose establishment is in Northern Region.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://www.boatnr.org/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-boat-sr',
    name: 'BOAT Southern Region (Chennai) — TN, KA, KL, AP, TS, Puducherry',
    channelCategory: 'boat_bopt',
    track: 'NATS Southern Region',
    jurisdictionId: 'tamil_nadu',
    role: 'Regional Board under Ministry of Education handling NATS contract registration, CoP certification, and stipend compliance in Southern states.',
    whenToUse: 'Graduate/Diploma NATS apprentices in Tamil Nadu, Karnataka, Kerala, AP, or Telangana.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://www.boat-srp.com/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-boat-wr',
    name: 'BOAT Western Region (Mumbai) — MH, GJ, MP, CG, Goa, DNH&DD',
    channelCategory: 'boat_bopt',
    track: 'NATS Western Region',
    jurisdictionId: 'maharashtra',
    role: 'Regional Board under Ministry of Education administering NATS graduate/diploma contracts and employer compliance in Western India.',
    whenToUse: 'Graduate/Diploma NATS apprentices in Maharashtra, Gujarat, MP, Chhattisgarh, or Goa.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://boatwr.education.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-bopt-er',
    name: 'BOPT Eastern Region (Kolkata) — WB, OD, BR, JH, North-East',
    channelCategory: 'boat_bopt',
    track: 'NATS Eastern Region',
    jurisdictionId: 'west_bengal_east',
    role: 'Board of Practical Training (Eastern Region) administering NATS graduate/diploma contracts, stipend checks, and grievance resolution.',
    whenToUse: 'Graduate/Diploma NATS apprentices in Eastern and North-Eastern states.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://www.bopter.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-rdsde-mh',
    name: 'RDSDE Maharashtra (Mumbai) & DVET Maharashtra Grievance Cell',
    channelCategory: 'adviser_rdsde',
    track: 'NAPS / Central & State Apprenticeship Advisers',
    jurisdictionId: 'maharashtra',
    role: 'Statutory Central Apprenticeship Adviser for central-sector establishments in Maharashtra; DVET handles state-sector trade grievances.',
    whenToUse: 'Unresolved NAPS stipend, hours, termination (Rule 8), or AITT issues in Maharashtra.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://rdsdemaharashtra.dgt.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-dvet-mh',
    name: 'DVET Maharashtra Apprenticeship & Vocational Grievance Portal',
    channelCategory: 'state_directorate',
    track: 'Maharashtra State Trade & ITI Administration',
    jurisdictionId: 'maharashtra',
    role: 'State-level grievance redressal portal for state-administered establishments and ITI-linked apprenticeship disputes in Maharashtra.',
    whenToUse: 'State-sector apprenticeship establishments or ITI/BTP training issues in Maharashtra.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://grievanceredressal.dvet.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-rdsde-tn',
    name: 'RDSDE Tamil Nadu (Chennai) — Regional Apprenticeship Adviser',
    channelCategory: 'adviser_rdsde',
    track: 'NAPS / Central Apprenticeship Adviser',
    jurisdictionId: 'tamil_nadu',
    role: 'Regional Directorate of Skill Development & Entrepreneurship handling central-sector trade apprenticeship compliance in Tamil Nadu.',
    whenToUse: 'Trade/Optional Trade apprenticeship disputes unresolved by establishment in Tamil Nadu.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://www.rdsdetamilnadu.dgt.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-rdsde-ka',
    name: 'RDSDE Karnataka (Bengaluru) — Regional Apprenticeship Adviser',
    channelCategory: 'adviser_rdsde',
    track: 'NAPS / Central Apprenticeship Adviser',
    jurisdictionId: 'karnataka',
    role: 'Regional Directorate overseeing NAPS establishments, contract termination disputes, and trade training oversight in Karnataka.',
    whenToUse: 'Trade/Optional Trade apprenticeship contract or stipend disputes in Karnataka.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://rdsdekarnataka.dgt.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-rdsde-up',
    name: 'RDSDE Uttar Pradesh (Kanpur) — Regional Apprenticeship Adviser',
    channelCategory: 'adviser_rdsde',
    track: 'NAPS / Central Apprenticeship Adviser',
    jurisdictionId: 'uttar_pradesh',
    role: 'Regional Directorate handling NAPS statutory supervision, Rule 8 contract termination requests, and compliance in Uttar Pradesh.',
    whenToUse: 'Trade/Optional Trade apprenticeship disputes in Uttar Pradesh.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://rdsdeuttarpradesh.dgt.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-cpgrams',
    name: 'CPGRAMS Central Public Grievance Redressal Portal',
    channelCategory: 'central_escalation',
    track: 'MSDE / DGT / Ministry of Education Escalation',
    jurisdictionId: 'central',
    role: 'Formal time-tracked central grievance escalation to MSDE (for NAPS/DGT) or Dept. of Higher Education (for NATS/BOAT/BOPT) when portal/regional tickets stall.',
    whenToUse: 'When establishment and initial portal/RDSDE/BOAT tickets remain unresolved without written reply.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-rti-online',
    name: 'RTI Online Portal (Statutory Record & Action-Taken Requests)',
    channelCategory: 'central_escalation',
    track: 'Public Authority Records (MSDE / DGT / BOAT / BOPT / PSUs)',
    jurisdictionId: 'central',
    role: 'Request factual copies of inspection/action-taken records, registered contract status, or DBT release status from covered public authorities under RTI Act, 2005.',
    whenToUse: 'When seeking official records on a complaint filed with a public authority or PSU establishment.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://rtionline.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-samadhan-labour',
    name: 'SAMADHAN Portal — Ministry of Labour & Employment (Non-Apprentice Route)',
    channelCategory: 'non_apprentice_labour',
    track: 'Regular Employees & Unregistered Workplace Trainees',
    jurisdictionId: 'central',
    role: 'Statutory Labour Commissioner conciliation/claims portal for regular workers and mislabeled trainees who do NOT hold a registered NAPS/NATS contract.',
    whenToUse: 'When the worker is an employee, contract staff, or unregistered trainee performing regular work with unpaid wages or unlawful deductions.',
    phoneOrHelpline: MISSING_FIELD_LABEL,
    officialUrl: 'https://samadhan.labour.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-nalsa-legal-aid',
    name: 'NALSA Free Legal Services Helpline (15100)',
    channelCategory: 'non_apprentice_labour',
    track: 'Free Legal Advice & Worker/Apprentice Representation',
    jurisdictionId: 'central',
    role: 'Provides access to District/State Legal Services Authorities for free legal guidance on misclassification, wage recovery, or workplace injury claims.',
    whenToUse: 'When facing severe wage withholding, injury disputes, or uncertainty over statutory remedies.',
    phoneOrHelpline: '15100 (National Toll-Free Legal Aid Helpline)',
    officialUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
  {
    id: 'esc-cybercrime-fee-scam',
    name: 'National Cyber Crime Portal & Helpline (1930) — Fake Fee/Placement Scams',
    channelCategory: 'portal_grievance',
    track: 'Fraudulent Recruitment / OTP / Fee Demands',
    jurisdictionId: 'central',
    role: 'Report fake apprenticeship agents demanding security deposits, registration fees, or bank OTPs under the guise of NAPS/NATS.',
    whenToUse: 'Immediately if money was demanded or debited for an apprenticeship offer or DBT activation.',
    phoneOrHelpline: '1930 (National Cyber Fraud Helpline)',
    officialUrl: 'https://cybercrime.gov.in/',
    lastVerifiedDate: '2026-12-27',
  },
]);
