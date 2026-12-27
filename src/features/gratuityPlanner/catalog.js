/**
 * @file catalog.js
 * @description Official legal rules, service-period & wage-input concepts, statutory forms,
 * deadline checklist, authority contacts, and clearly labeled illustrative examples for
 * Issue #3307: Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner.
 *
 * Legal baseline reflected as of December 2026:
 * - Code on Social Security, 2020 (Act No. 36 of 2020), Chapter V (Sections 53–58) & Section 2(88),
 *   enforced effective 21 November 2025.
 * - Social Security (Central) Rules, 2026 (Draft G.S.R. 935(E) on 30 Dec 2025; Final G.S.R. 344(E)
 *   notified 8 May 2026) — Forms III, IV, V, VI before the Competent Authority (Section 58).
 * - Legacy Payment of Gratuity Act, 1972 & Payment of Gratuity (Central) Rules, 1972
 *   (Forms F, I, J, K, L, M, N, O, T before the Controlling Authority) retained for pre-21 Nov 2025
 *   separations and transitional state-rule cross-reference.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const MISSING_FIELD_LABEL =
  'Not published in summary — verify on the official Labour Ministry or Competent Authority portal';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const STATUTORY_LIMITS = Object.freeze({
  cossEffectiveDate: '2025-11-21',
  centralRulesDraftDate: '2025-12-30',
  centralRulesFinalDate: '2026-05-08',
  statutoryCeilingInr: 2000000,
  formulaMultiplierDays: 15,
  monthlyDivisorDays: 26,
  seasonalDaysPerSeason: 7,
  fiftyPercentExclusionCap: 0.5,
  standardContinuousYears: 5,
  sixDayFourthYearMinDays: 240,
  fiveDayOrMineFourthYearMinDays: 190,
  fteContinuousYears: 1,
  workingJournalistContinuousYears: 3,
  employerPaymentWindowDays: 30,
  employerNoticeWindowDays: 15,
  employeeApplicationWindowDays: 30,
  legalHeirApplicationWindowDays: 365,
  legacyFormNWindowDays: 90,
  centralRulesFormViWindowDays: 180,
  appealWindowDays: 60,
  appealCondonationMaxDays: 60,
});

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'labour.gov.in',
  'clc.gov.in',
  'samadhan.labour.gov.in',
  'shramsuvidha.gov.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'pib.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'labour.maharashtra.gov.in',
  'labour.karnataka.gov.in',
  'labour.tn.gov.in',
  'labour.delhi.gov.in',
  'uplabour.gov.in',
]);

export const ESTIMATE_AND_DISPUTE_GUARDRAIL =
  'Estimate & Competent Authority Notice: Any calculation shown by this planner is a non-binding INDICATIVE ESTIMATE computed only when all required inputs and statutory rules are supported. Civic Help Setu does not verify payroll records, adjudicate employment status or misconduct forfeitures, issue binding gratuity orders, or file claims. For any disputed, short-paid, delayed, or rejected gratuity claim, approach the jurisdictional Competent Authority (Code on Social Security, 2020 Sec. 58) / Controlling Authority via SAMADHAN or your State Labour Commissioner, or call NALSA Free Legal Aid at 15100.';

export const URGENT_HELP_CALLOUT = Object.freeze({
  title: 'Delayed / Denied Gratuity Support, Free Legal Aid & Fraud Protection',
  numbers: [
    '15100 (NALSA Free Legal Aid Helpline)',
    'SAMADHAN Portal (Online Gratuity Claims & Appeals)',
    '1930 (National Cyber Fraud Helpline — fake settlement/OTP scams)',
    '112 (Emergency / Immediate Workplace Threat)',
  ],
  instruction:
    'Filing a gratuity claim before the Competent / Controlling Authority or on SAMADHAN does not require paying middlemen. Never pay processing fees or share bank OTPs, UAN passwords, or Aadhaar biometrics with unverified agents.',
});

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const SERVICE_PERIOD_CONCEPTS = Object.freeze([
  {
    id: 'establishment-threshold',
    title: 'Establishment Coverage (10+ Employees Rule)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 1(3) & First Schedule / PGA 1972 Sec. 1(3)',
    summary:
      'Applies to factories, mines, oilfields, plantations, ports, railway companies, and shops/establishments employing 10 or more persons on any day in the preceding 12 months. Once covered, the establishment remains covered even if employee count later drops below 10.',
    keyWatchout:
      'Micro-establishments that have never employed 10+ employees are generally outside statutory gratuity coverage unless notified or covered by a voluntary employer policy.',
  },
  {
    id: 'regular-five-years',
    title: 'Permanent / Regular Employees (5 Years Continuous Service)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 53(1) / PGA 1972 Sec. 4(1)',
    summary:
      'Regular employees become eligible upon completing at least 5 years of continuous service when separating due to superannuation, retirement, resignation, death, or disablement.',
    keyWatchout:
      'Resignation before completing qualifying continuous service (including the Section 54 240/190-day 5th-year threshold) normally does not trigger statutory gratuity unless death, disablement, FTE, or journalist rules apply.',
  },
  {
    id: 'deemed-continuous-240-190',
    title: 'Deemed Continuous Service (4 Years + 240 / 190 Days Rule)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 54 / PGA 1972 Sec. 2A',
    summary:
      'Continuous service includes uninterrupted employment plus sanctioned leave, sickness, accident, lay-off, legal strike, lock-out, or employer-caused cessation. Under Section 54, working 240 days in the final 12 months (or 190 days in an underground mine or an establishment working fewer than 6 days per week, such as a 5-day workweek) counts as a full year — meaning 4 years + 240 days (or 4 years + 190 days) satisfies the 5-year threshold.',
    keyWatchout:
      'Unexplained unauthorized breaks or disputed attendance logs require verification before the Competent Authority using attendance registers, EPF/ESI challans, and payslips.',
  },
  {
    id: 'fixed-term-one-year',
    title: 'Fixed-Term Employees (FTE — 1 Year Pro-Rata Rule)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 53(1) & 53(2) (effective 21 Nov 2025)',
    summary:
      'Direct Fixed-Term Employees (engaged on a written fixed-term contract directly on the employer’s payroll) qualify for pro-rata gratuity after completing 1 year of continuous service upon contract expiry or covered separation.',
    keyWatchout:
      'Applies strictly to direct Fixed-Term Employees on the principal employer’s rolls — NOT outsourced contract workers supplied by a third-party staffing contractor (where contractor obligations and standard 5-year rules apply unless principal-employer misclassification is established).',
  },
  {
    id: 'working-journalist-three-years',
    title: 'Working Journalists (3 Years Continuous Service)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 53(1) First Proviso',
    summary:
      'Working journalists qualify after completing 3 years of continuous service instead of 5 years.',
    keyWatchout:
      'Confirm newspaper-establishment classification and applicable wage-board / statutory terms on official Ministry notifications.',
  },
  {
    id: 'death-disablement-no-min',
    title: 'Death or Disablement Exception (No Minimum Tenure)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 53(1) Second Proviso / PGA 1972 Sec. 4(1)',
    summary:
      'In case of death or disablement due to accident or disease rendering the employee incapable of continuing work, the 5-year / 3-year / 1-year minimum service requirement is waived completely.',
    keyWatchout:
      'For death claims, payment goes to the valid nominee (Form III / legacy Form F) or legal heirs (Form IV / legacy Form K). When tenure is under 1 year, exact calculation/pro-rata payout should be confirmed with the employer or Competent Authority.',
  },
  {
    id: 'year-rounding-over-six-months',
    title: 'Completed Years Rounding Rule (> 6 Months)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 53(2) / PGA 1972 Sec. 4(2)',
    summary:
      'Any period of service in the final year strictly exceeding 6 months (for example, 6 years and 7 months, or 6 years, 6 months, and 1 day) is rounded up to the next full year. Six months or fewer (e.g., 6 years 6 months 0 days) does not round up.',
    keyWatchout:
      'Where 4 years + 240/190 days satisfies the 5th year of deemed continuous service under Section 54, that 5th year is counted as 5 completed years.',
  },
]);

export const WAGE_INPUT_CONCEPTS = Object.freeze([
  {
    id: 'core-wage-components',
    title: 'Last Drawn "Wages" (Basic + DA + Retaining Allowance)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 2(88) / PGA 1972 Sec. 2(s)',
    summary:
      'Gratuity uses last-drawn monthly wages (not average career salary): Basic Pay + Dearness Allowance (DA) + Retaining Allowance (if any).',
    ruleNote:
      'Do not enter gross CTC or take-home net pay directly into the Basic+DA field; separate core wages from excluded allowances first.',
  },
  {
    id: 'fifty-percent-cap-rule',
    title: '50% Allowance Exclusion Cap (Effective 21 Nov 2025)',
    statutoryRef: 'Code on Social Security, 2020 Sec. 2(88) First Proviso & Ministry Clarifications',
    summary:
      'For separations governed by the Code on Social Security from 21 Nov 2025 onwards, excluded components (such as HRA, conveyance, statutory bonus, overtime, commission, employer PF/pension contribution, and special allowances) are excluded only up to 50% of total remuneration. If excluded allowances exceed 50% of total remuneration, the excess above 50% is added back into "wages" for gratuity.',
    ruleNote:
      'Example: If Basic + DA is ₹30,000 and excluded allowances are ₹50,000 (total ₹80,000), 50% of total remuneration is ₹40,000. The ₹10,000 excess above 50% is added back, raising statutory wages from ₹30,000 to ₹40,000.',
  },
  {
    id: 'pre-nov-2025-transition',
    title: 'Pre-21 Nov 2025 Separations (Legacy PGA 1972 Rule)',
    statutoryRef: 'Payment of Gratuity Act, 1972 Sec. 2(s) & MoLE Prospective Wage Clarification',
    summary:
      'If employment ended before 21 November 2025, legacy Section 2(s) of the Payment of Gratuity Act, 1972 applies (Basic + DA + retaining allowance), without applying the new Section 2(88) 50% allowance add-back retroactively.',
    ruleNote:
      'Always match the wage rule to the employee’s actual date of separation/superannuation; if payroll restructuring across 21 Nov 2025 is contested, refer the dispute to the Competent Authority.',
  },
  {
    id: 'standard-15-26-and-ceiling',
    title: '15/26 Monthly Formula & ₹20,00,000 Statutory Ceiling',
    statutoryRef: 'Code on Social Security, 2020 Sec. 53(2) & 53(3)',
    summary:
      'For monthly-rated non-seasonal employees, each counted year earns 15 days of wages computed on a 26-working-day month: (Effective Monthly Wages × 15 × Counted Years) ÷ 26, capped at the notified statutory ceiling of ₹20,00,000 (unless the employer’s contract/award/scheme provides better terms under Section 53(5)).',
    ruleNote:
      'Piece-rated employees (3-month average wages excluding overtime), seasonal establishments (7 days’ wages per season), and forfeiture claims (Sec. 53(6)) follow specialized rules and are NOT estimated with the standard 15/26 calculator.',
  },
]);

export const COVERAGE_OPTIONS = Object.freeze([
  {
    id: 'covered_10_plus',
    label: 'Covered Establishment (10 or more employees on any day in last 12 months)',
  },
  {
    id: 'covered_scheduled',
    label: 'Factory, Mine, Oilfield, Plantation, Port or Railway Company (10+ employees)',
  },
  {
    id: 'under_10',
    label: 'Fewer than 10 employees throughout (never crossed 10 employees)',
  },
  {
    id: 'unknown',
    label: 'Not sure / Establishment headcount unverified',
  },
]);

export const EMPLOYMENT_CATEGORIES = Object.freeze([
  {
    id: 'regular_employee',
    label: 'Permanent / Regular Employee (Direct Payroll)',
  },
  {
    id: 'fixed_term_employee',
    label: 'Fixed-Term Employee (FTE — Direct Written Fixed-Term Contract)',
  },
  {
    id: 'working_journalist',
    label: 'Working Journalist (Newspaper Establishment)',
  },
  {
    id: 'outsourced_contract_uncertain',
    label: 'Outsourced Contract Worker (Through Third-Party Contractor)',
  },
  {
    id: 'registered_apprentice',
    label: 'Registered Statutory Apprentice (NAPS / NATS — Apprentices Act Sec. 18)',
  },
  {
    id: 'govt_ccs_pension',
    label: 'Central / State Government Civil Service Employee (CCS / State Pension Rules)',
  },
  {
    id: 'independent_consultant',
    label: 'Consultant / Freelancer / Misclassification Dispute',
  },
]);

export const WAGE_STRUCTURE_TYPES = Object.freeze([
  {
    id: 'monthly_rated_standard',
    label: 'Monthly-Rated Non-Seasonal Employee (Standard 15/26 Statutory Formula)',
  },
  {
    id: 'piece_rated',
    label: 'Piece-Rated Employee (Requires 3-Month Preceding Wage Average excl. Overtime)',
  },
  {
    id: 'seasonal_establishment',
    label: 'Seasonal Establishment Employee (7 Days Wages per Season Worked)',
  },
  {
    id: 'enhanced_company_scheme',
    label: 'Employer Better-Terms / Trust Gratuity Scheme Above Statutory Cap (Sec. 53(5))',
  },
]);

export const SEPARATION_REASONS = Object.freeze([
  { id: 'resignation', label: 'Resignation' },
  { id: 'retirement_superannuation', label: 'Retirement / Superannuation' },
  { id: 'fte_contract_expiry', label: 'Fixed-Term Contract Completion / Non-Renewal' },
  { id: 'retrenchment_termination', label: 'Termination / Lay-off / Closure (Non-Misconduct)' },
  { id: 'death_disablement', label: 'Death or Disablement (Accident or Disease)' },
  {
    id: 'misconduct_forfeiture_alleged',
    label: 'Termination Involving Employer Forfeiture Allegation (Sec. 53(6))',
  },
]);

export const SEPARATION_REGIMES = Object.freeze([
  {
    id: 'on_or_after_2025_11_21',
    label: 'On or after 21 November 2025 (Code on Social Security, 2020 — incl. 50% Wage Cap & 1-yr FTE)',
  },
  {
    id: 'before_2025_11_21',
    label: 'Before 21 November 2025 (Legacy Payment of Gratuity Act, 1972 Rules)',
  },
  {
    id: 'unknown',
    label: 'Separation date / applicable regime unknown or still employed (Planning check)',
  },
]);

export const STATUTORY_FORMS = Object.freeze([
  {
    id: 'form-nomination',
    currentForm: 'Form III (Social Security (Central) Rules, 2026)',
    legacyForm: 'Form F (Payment of Gratuity (Central) Rules, 1972)',
    purpose: 'Nomination, Fresh Nomination, or Modification of Nomination',
    whoFiles: 'Employee (in duplicate to employer after completing 1 year of service)',
    timeline: 'Within 30 days of completing 1 year of service (or upon family-status change)',
    authorityLink: 'https://labour.gov.in/',
    authorityLabel: 'Ministry of Labour & Employment',
  },
  {
    id: 'form-application',
    currentForm: 'Form IV (Social Security (Central) Rules, 2026)',
    legacyForm: 'Form I (Employee) / Form J (Nominee) / Form K (Legal Heir)',
    purpose: 'Formal Written Application for Payment of Gratuity to Employer',
    whoFiles: 'Eligible employee, nominee, or legal heir',
    timeline:
      'Within 30 days of gratuity becoming payable (up to 30 days prior to known superannuation; up to 1 year for legal heirs)',
    authorityLink: 'https://labour.gov.in/',
    authorityLabel: 'Ministry of Labour & Employment',
  },
  {
    id: 'form-employer-notice',
    currentForm: 'Form V (Social Security (Central) Rules, 2026)',
    legacyForm: 'Form L (Notice for Payment) / Form M (Notice Rejecting Claim)',
    purpose: 'Employer Notice Specifying Admitted Gratuity Amount or Reasons for Rejection',
    whoFiles: 'Employer (issued to claimant with copy endorsed to Competent / Controlling Authority)',
    timeline: 'Within 15 days of receiving Form IV / application (Sec. 56(2) duty exists even without application)',
    authorityLink: 'https://clc.gov.in/',
    authorityLabel: 'Chief Labour Commissioner (Central)',
  },
  {
    id: 'form-authority-direction',
    currentForm: 'Form VI (Social Security (Central) Rules, 2026)',
    legacyForm: 'Form N (Payment of Gratuity (Central) Rules, 1972 Rule 10)',
    purpose: 'Application for Direction Before Competent / Controlling Authority for Unpaid, Delayed, or Short-Paid Gratuity',
    whoFiles: 'Employee, nominee, or legal heir (or authorized representative)',
    timeline:
      'Within 180 days under Social Security (Central) Rules, 2026 (90 days under legacy Rule 10 Form N); delay can be condoned on sufficient cause',
    authorityLink: 'https://samadhan.labour.gov.in/',
    authorityLabel: 'SAMADHAN Portal',
  },
  {
    id: 'form-hearing-notice',
    currentForm: 'Competent Authority Notice for Appearance (Sec. 56 Inquiry)',
    legacyForm: 'Form O (Notice for Appearance Before Controlling Authority)',
    purpose: 'Quasi-Judicial Hearing Notice Issued to Claimant and Employer',
    whoFiles: 'Competent Authority (Sec. 58) / Controlling Authority',
    timeline: 'Issued after Form VI / Form N scrutiny; Central Rules target disposal within 6 months',
    authorityLink: 'https://clc.gov.in/',
    authorityLabel: 'CLC (Central)',
  },
  {
    id: 'form-recovery-appeal',
    currentForm: 'Sec. 56(8) Appeal (60 Days) & Sec. 129 Collector Recovery Certificate',
    legacyForm: 'Sec. 7(7) Appeal (60 Days) & Form T / Sec. 8 Recovery Certificate',
    purpose: 'Appeal Against Authority Order (Employer Must Pre-Deposit) or Recovery as Arrears of Land Revenue + Compound Interest',
    whoFiles: 'Aggrieved party (Appeal) / Claimant after employer defaults on order (Recovery)',
    timeline: '60 days for Appeal (+ up to 60 days condonable); Recovery application after payment due date in order lapses',
    authorityLink: 'https://samadhan.labour.gov.in/',
    authorityLabel: 'SAMADHAN Portal',
  },
]);

export const AUTHORITY_AND_LAW_RECORDS = Object.freeze([
  {
    id: 'rec-coss-2020-act',
    title: 'Code on Social Security, 2020 (Chapter V: Gratuity, Sec. 53–58 & Sec. 2(88) Wages)',
    category: 'statute_rules',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Act No. 36 of 2020 (Enforced 21 Nov 2025)',
    publishedDate: '2025-11-21',
    lastVerifiedDate: '2026-12-20',
    portalAuthority: 'India Code / Ministry of Law & Justice',
    officialUrl: 'https://www.indiacode.nic.in/',
    summary:
      'Governing central statute for gratuity from 21 Nov 2025: 5-year standard rule, 1-year pro-rata FTE rule, 3-year journalist rule, 240/190-day continuous service (Sec. 54), 50% allowance cap wages (Sec. 2(88)), 30-day payment & simple interest (Sec. 56), Competent Authority (Sec. 58).',
  },
  {
    id: 'rec-central-rules-2026',
    title: 'Social Security (Central) Rules, 2026 — Notified Gratuity Forms (III–VI) & Procedures',
    category: 'statute_rules',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'G.S.R. 344(E) (Final Rules 08 May 2026; Draft G.S.R. 935(E) 30 Dec 2025)',
    publishedDate: '2026-05-08',
    lastVerifiedDate: '2026-12-20',
    portalAuthority: 'e-Gazette of India / Ministry of Labour & Employment',
    officialUrl: 'https://egazette.gov.in/',
    summary:
      'Official Gazette rules notifying Form III (Nomination), Form IV (Claim Application), Form V (Employer Payment/Rejection Notice), Form VI (Application to Competent Authority), and 180-day claim / 15-day notice / 6-month inquiry timelines.',
  },
  {
    id: 'rec-mole-labour-codes',
    title: 'Ministry of Labour & Employment — Labour Codes & Gratuity FAQs',
    category: 'official_guidance',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'MoLE Labour Codes Commencement & Prospective Wage Clarifications',
    publishedDate: '2025-11-21',
    lastVerifiedDate: '2026-12-20',
    portalAuthority: 'Ministry of Labour & Employment (MoLE)',
    officialUrl: 'https://labour.gov.in/',
    summary:
      'Official portal publishing Code commencement notifications, prospective applicability of the Section 2(88) wage definition from 21 Nov 2025, and fixed-term employee gratuity guidance.',
  },
  {
    id: 'rec-pib-fte-release',
    title: 'PIB Releases on Fixed-Term Employment 1-Year Gratuity & Worker Parity',
    category: 'official_guidance',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'PIB Labour Reform Clarifications (FTE vs Outsourced Contract Labour)',
    publishedDate: '2025-11-21',
    lastVerifiedDate: '2026-12-18',
    portalAuthority: 'Press Information Bureau (PIB)',
    officialUrl: 'https://www.pib.gov.in/',
    summary:
      'Explains pro-rata gratuity eligibility after 1 year of continuous service for direct Fixed-Term Employees and distinguishes direct FTE contracts from third-party outsourced contractor staff.',
  },
  {
    id: 'rec-samadhan-portal',
    title: 'SAMADHAN Portal — Online Gratuity Claim, Delay Interest & Appeal Filing',
    category: 'filing_portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Central / Regional Labour Authority Digital Claims Portal',
    publishedDate: '2025-11-21',
    lastVerifiedDate: '2026-12-22',
    portalAuthority: 'Ministry of Labour & Employment / CLC (Central)',
    officialUrl: 'https://samadhan.labour.gov.in/',
    summary:
      'Official online portal for filing gratuity claims and appeals, uploading appointment/relieving/payslip proof and Form IV/Form I copies, and tracking Competent / Controlling Authority proceedings.',
  },
  {
    id: 'rec-clc-central',
    title: 'Chief Labour Commissioner (Central) — Central Sphere Competent Authorities',
    category: 'filing_portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Central Sphere Establishments (Mines, Banks, Insurance, Railways, PSUs, Multi-State)',
    publishedDate: '2026-05-08',
    lastVerifiedDate: '2026-12-22',
    portalAuthority: 'Chief Labour Commissioner (Central)',
    officialUrl: 'https://clc.gov.in/',
    summary:
      'Directory of RLC(C) / ALC(C) Competent & Controlling Authorities and Appellate Authorities for Central Sphere establishments, plus legacy Payment of Gratuity Act texts.',
  },
  {
    id: 'rec-nalsa-legal-aid',
    title: 'NALSA Free Legal Aid (Helpline 15100) — Representation for Disputed Claims',
    category: 'legal_aid',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Legal Services Authorities Act, 1987 (DLSA / SLSA Free Aid)',
    publishedDate: '2026-01-15',
    lastVerifiedDate: '2026-12-20',
    portalAuthority: 'National Legal Services Authority (NALSA)',
    officialUrl: 'https://nalsa.gov.in/',
    summary:
      'Provides free legal counselling and representation before Labour Authorities / Tribunals for eligible workers, industrial workmen, women, senior citizens, SC/ST, and low-income claimants.',
  },
  {
    id: 'rec-cpgrams-grievance',
    title: 'CPGRAMS (Central Public Grievance Portal) & RTI Online Follow-up',
    category: 'filing_portal',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    ruleReference: 'Administrative Delay Escalation (Only After Filing Competent Authority Claim)',
    publishedDate: '2026-01-15',
    lastVerifiedDate: '2026-12-18',
    portalAuthority: 'DARPG / Ministry of Personnel',
    officialUrl: 'https://pgportal.gov.in/',
    summary:
      'Escalation channel for prolonged administrative inaction on a registered gratuity claim or recovery certificate; statutory adjudication still rests strictly with the Competent / Controlling Authority.',
  },
  {
    id: 'rec-demo-fte-cap',
    title: '[Illustrative Demo] 18-Month Fixed-Term Employee & 50% Allowance Cap Walkthrough',
    category: 'illustrative_walkthrough',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    ruleReference: '[Illustrative Demo] CoSS 2020 Sec. 53 FTE + Sec. 2(88) 50% Rule',
    publishedDate: '2026-12-01',
    lastVerifiedDate: '2026-12-20',
    portalAuthority: '[Illustrative Demo] Synthetic Practice Scenario (Not Official Record)',
    officialUrl: 'https://labour.gov.in/',
    summary:
      '[Illustrative Demo] Suppose a direct Fixed-Term Employee exits on 30 Nov 2026 after 1 year 7 months (rounded to 2 years because 7 months > 6 months) with Basic+DA ₹22,000 and HRA/Special Allowances ₹38,000 (total ₹60,000). Because excluded allowances exceed 50% (₹30,000), ₹8,000 is added back -> ₹30,000 effective wage -> indicative (30,000 × 15 × 2) / 26 ≈ ₹34,615.',
  },
  {
    id: 'rec-demo-delay-form-vi',
    title: '[Illustrative Demo] Unpaid Gratuity Past 30 Days Escalated via Form VI / SAMADHAN',
    category: 'illustrative_walkthrough',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    ruleReference: '[Illustrative Demo] Sec. 56(3) Interest + Form IV -> Form VI / SAMADHAN',
    publishedDate: '2026-12-01',
    lastVerifiedDate: '2026-12-20',
    portalAuthority: '[Illustrative Demo] Synthetic Practice Scenario (Not Official Record)',
    officialUrl: 'https://samadhan.labour.gov.in/',
    summary:
      '[Illustrative Demo] If an employee submits Form IV by Day 10 after exit and receives no Form V notice or payout by Day 30, simple statutory interest begins accruing after Day 30. The employee compiles payslips, appointment/relieving letters, and Form IV delivery proof to file Form VI on SAMADHAN (or State Labour Authority) within 180 days.',
  },
]);

export const DEADLINE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-coverage-confirm',
    stage: '1. Service & Eligibility Evidence',
    label: 'Confirm establishment headcount coverage (10+ employees) and direct vs outsourced contractor status',
    deadlineWindow: 'Before exit / Day 0',
    documentRef: 'CoSS 2020 Sec. 1(3) & First Schedule',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'chk-tenure-240-190',
    stage: '1. Service & Eligibility Evidence',
    label: 'Verify continuous service dates (5 yrs regular or 4 yrs + 240/190 days; 3 yrs journalist; 1 yr direct FTE; or death/disablement)',
    deadlineWindow: 'Before exit / Day 0',
    documentRef: 'CoSS 2020 Sec. 53 & Sec. 54',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'chk-appointment-relieving',
    stage: '1. Service & Eligibility Evidence',
    label: 'Collect appointment letter, fixed-term contract (if FTE), relieving/experience letter, and EPF UAN service history',
    deadlineWindow: 'At separation',
    documentRef: 'Supporting Service Proof',
    sourceUrl: 'https://samadhan.labour.gov.in/',
  },
  {
    id: 'chk-payslips-wage-split',
    stage: '1. Service & Eligibility Evidence',
    label: 'Preserve last-drawn payslips & CTC breakup showing Basic, DA, Retaining Allowance, and excluded allowances for 50% rule',
    deadlineWindow: 'At separation',
    documentRef: 'CoSS 2020 Sec. 2(88)',
    sourceUrl: 'https://labour.gov.in/',
  },
  {
    id: 'chk-nomination-check',
    stage: '2. Written Application & Employer Notice',
    label: 'Verify gratuity nomination record (Form III under 2026 Rules / legacy Form F) or legal-heir succession documents',
    deadlineWindow: '1 yr from joining / Claim stage',
    documentRef: 'Form III / Legacy Form F',
    sourceUrl: 'https://labour.gov.in/',
  },
  {
    id: 'chk-submit-form-iv',
    stage: '2. Written Application & Employer Notice',
    label: 'Submit written Gratuity Application (Form IV / legacy Form I, J, or K) with written delivery/email acknowledgement',
    deadlineWindow: 'Within 30 days of payable date (or 30 days pre-retirement)',
    documentRef: 'Form IV / Legacy Form I-K',
    sourceUrl: 'https://egazette.gov.in/',
  },
  {
    id: 'chk-track-form-v',
    stage: '2. Written Application & Employer Notice',
    label: 'Check employer written determination notice (Form V / legacy Form L or Form M) specifying payable amount or rejection grounds',
    deadlineWindow: 'Within 15 days of Form IV receipt',
    documentRef: 'Form V / Legacy Form L-M (Sec. 56(2))',
    sourceUrl: 'https://clc.gov.in/',
  },
  {
    id: 'chk-30-day-payout',
    stage: '3. 30-Day Statutory Payment & Interest',
    label: 'Track mandatory 30-day employer disbursement deadline from the date gratuity became payable',
    deadlineWindow: 'Within 30 days of payable date',
    documentRef: 'CoSS 2020 Sec. 56(3)',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'chk-simple-interest',
    stage: '3. 30-Day Statutory Payment & Interest',
    label: 'Document delay beyond Day 30 and confirm no written Competent Authority delay waiver was granted to employer for simple interest claim',
    deadlineWindow: 'Day 31 onwards until actual payment',
    documentRef: 'CoSS 2020 Sec. 56(3) Proviso',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'chk-disputed-deposit',
    stage: '3. 30-Day Statutory Payment & Interest',
    label: 'If employer short-pays or disputes eligibility, record admitted vs disputed shortfall rather than signing coerced full-and-final waivers',
    deadlineWindow: 'Upon short-payment / Form V notice',
    documentRef: 'CoSS 2020 Sec. 56(4)',
    sourceUrl: 'https://clc.gov.in/',
  },
  {
    id: 'chk-file-form-vi',
    stage: '4. Competent Authority, Appeal & Recovery',
    label: 'File Application for Direction (Form VI under 2026 Rules / legacy Form N) on SAMADHAN or before State Competent Authority',
    deadlineWindow: 'Within 180 days (Form VI) / 90 days (legacy Form N) — condonable on sufficient cause',
    documentRef: 'Form VI / Legacy Form N (Sec. 56 & 58)',
    sourceUrl: 'https://samadhan.labour.gov.in/',
  },
  {
    id: 'chk-legal-aid-15100',
    stage: '4. Competent Authority, Appeal & Recovery',
    label: 'Contact NALSA Helpline (15100) / District Legal Services Authority if disputed, condonation needed, or employer threatens forfeiture',
    deadlineWindow: 'Before or during Form VI / N filing',
    documentRef: 'NALSA Free Legal Services',
    sourceUrl: 'https://nalsa.gov.in/',
  },
  {
    id: 'chk-appeal-60-days',
    stage: '4. Competent Authority, Appeal & Recovery',
    label: 'Track 60-day statutory appeal window against Competent Authority order (employer must pre-deposit admitted/ordered amount)',
    deadlineWindow: 'Within 60 days of order receipt (+60 days condonable)',
    documentRef: 'CoSS 2020 Sec. 56(8)',
    sourceUrl: 'https://www.indiacode.nic.in/',
  },
  {
    id: 'chk-collector-recovery',
    stage: '4. Competent Authority, Appeal & Recovery',
    label: 'If employer defaults on final Competent Authority order, apply for District Collector Recovery Certificate with compound interest',
    deadlineWindow: 'After order compliance deadline expires',
    documentRef: 'CoSS 2020 Sec. 129 / Legacy Form T',
    sourceUrl: 'https://samadhan.labour.gov.in/',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'central_sphere',
    name: 'Central Sphere (Mines, Railways, Banks, Insurance, Major Ports, Airlines, Central PSUs, Multi-State)',
    competentAuthorityTitle: 'Regional Labour Commissioner (Central) / Assistant Labour Commissioner (Central)',
    appellateAuthorityTitle: 'Deputy Chief Labour Commissioner (Central) notified as Appellate Authority',
    primaryPortalLabel: 'SAMADHAN Portal (Gratuity Claims & Appeals)',
    primaryPortalUrl: 'https://samadhan.labour.gov.in/',
    secondaryPortalLabel: 'Chief Labour Commissioner (Central)',
    secondaryPortalUrl: 'https://clc.gov.in/',
    rulesNote:
      'Governed directly by Code on Social Security, 2020 and Social Security (Central) Rules, 2026 (Forms III–VI; 180-day Form VI window; 30-day payout; 60-day appeal).',
    isFallback: false,
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra (State Sphere Shops, Commercial Establishments, Factories & IT)',
    competentAuthorityTitle: 'Controlling / Competent Authority (Labour Court / Assistant Commissioner of Labour, Maharashtra)',
    appellateAuthorityTitle: 'Industrial Court / Appellate Authority notified by Maharashtra Labour Department',
    primaryPortalLabel: 'Maharashtra Labour Department Portal',
    primaryPortalUrl: 'https://labour.maharashtra.gov.in/',
    secondaryPortalLabel: 'SAMADHAN Portal (Central Reference)',
    secondaryPortalUrl: 'https://samadhan.labour.gov.in/',
    rulesNote:
      'Check whether Maharashtra State Rules continue legacy Form I/N titles alongside Code on Social Security commencement.',
    isFallback: false,
  },
  {
    id: 'karnataka',
    name: 'Karnataka (State Sphere Shops, Commercial Establishments, Factories & IT)',
    competentAuthorityTitle: 'Assistant Labour Commissioner / Controlling & Competent Authority, Department of Labour, Karnataka',
    appellateAuthorityTitle: 'Deputy Labour Commissioner / Appellate Authority notified by Karnataka Labour Department',
    primaryPortalLabel: 'Karnataka Labour Department Portal',
    primaryPortalUrl: 'https://labour.karnataka.gov.in/',
    secondaryPortalLabel: 'Ministry of Labour & Employment',
    secondaryPortalUrl: 'https://labour.gov.in/',
    rulesNote:
      'Verify district ALC jurisdiction and whether state rules require Form VI or legacy Form N for your establishment.',
    isFallback: false,
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu (State Sphere Shops, Commercial Establishments & Factories)',
    competentAuthorityTitle: 'Assistant / Deputy Commissioner of Labour (Controlling / Competent Authority), Tamil Nadu',
    appellateAuthorityTitle: 'Joint Commissioner of Labour (Appellate Authority), Tamil Nadu',
    primaryPortalLabel: 'Tamil Nadu Labour Welfare Department',
    primaryPortalUrl: 'https://labour.tn.gov.in/',
    secondaryPortalLabel: 'Ministry of Labour & Employment',
    secondaryPortalUrl: 'https://labour.gov.in/',
    rulesNote:
      'Confirm territorial Assistant Commissioner of Labour office based on workplace address and check applicable state rules.',
    isFallback: false,
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi (State Sphere Establishments & Commercial Offices)',
    competentAuthorityTitle: 'Controlling / Competent Authority, Office of the Labour Commissioner (GNCTD)',
    appellateAuthorityTitle: 'Appellate Authority under Payment of Gratuity / Social Security Rules (GNCTD)',
    primaryPortalLabel: 'Delhi Labour Department Portal',
    primaryPortalUrl: 'https://labour.delhi.gov.in/',
    secondaryPortalLabel: 'SAMADHAN Portal',
    secondaryPortalUrl: 'https://samadhan.labour.gov.in/',
    rulesNote:
      'Check district Labour Commissioner office (South, West, North, Central, East, New Delhi, etc.) matching your last workplace.',
    isFallback: false,
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh (State Sphere Factories, Shops & Commercial Establishments)',
    competentAuthorityTitle: 'Deputy / Assistant Labour Commissioner (Controlling / Competent Authority), UP Labour Dept',
    appellateAuthorityTitle: 'Additional / Joint Labour Commissioner (Appellate Authority), Uttar Pradesh',
    primaryPortalLabel: 'Uttar Pradesh Labour Department Portal',
    primaryPortalUrl: 'https://uplabour.gov.in/',
    secondaryPortalLabel: 'Ministry of Labour & Employment',
    secondaryPortalUrl: 'https://labour.gov.in/',
    rulesNote:
      'Verify regional Labour Commissioner jurisdiction and state rule forms before filing.',
    isFallback: false,
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (Verify Your Own State Labour Portal)',
    competentAuthorityTitle: 'Jurisdictional State / UT Competent or Controlling Authority (Labour Commissioner Office)',
    appellateAuthorityTitle: 'Jurisdictional State / UT Appellate Authority notified under Social Security / Gratuity Rules',
    primaryPortalLabel: null,
    primaryPortalUrl: null,
    secondaryPortalLabel: 'Ministry of Labour & Employment (National Directory)',
    secondaryPortalUrl: 'https://labour.gov.in/',
    rulesNote:
      'Exact state-level portal URL not stored for your State/UT in this summary — never substitute another state’s portal. Confirm your local Labour Commissioner office via labour.gov.in or use SAMADHAN if Central Sphere.',
    isFallback: true,
  },
]);

export const ESCALATION_CONTACTS = Object.freeze([
  {
    id: 'esc-samadhan',
    category: 'competent_authority',
    jurisdictionIds: ['central_sphere', 'maharashtra', 'karnataka', 'tamil_nadu', 'delhi', 'uttar_pradesh', 'other_state_ut'],
    name: 'SAMADHAN Portal — Gratuity Claims & Appeals',
    authority: 'Ministry of Labour & Employment / CLC (Central)',
    whenToUse: 'Primary online filing & tracking for Central Sphere Form VI / Form N gratuity claims, delay interest, and appeals.',
    officialUrl: 'https://samadhan.labour.gov.in/',
    helpline: 'Online portal registration & claim tracking',
  },
  {
    id: 'esc-clc-central',
    category: 'competent_authority',
    jurisdictionIds: ['central_sphere'],
    name: 'Chief Labour Commissioner (Central) — Regional Offices',
    authority: 'CLC(C), Ministry of Labour & Employment',
    whenToUse: 'Locate RLC(C)/ALC(C) Competent Authority for railways, mines, banks, insurance, ports, PSUs, or multi-state establishments.',
    officialUrl: 'https://clc.gov.in/',
    helpline: 'Regional RLC(C) / ALC(C) directory on portal',
  },
  {
    id: 'esc-state-maharashtra',
    category: 'state_labour',
    jurisdictionIds: ['maharashtra'],
    name: 'Maharashtra Commissionerate of Labour',
    authority: 'Government of Maharashtra Labour Department',
    whenToUse: 'State-sphere establishments in Maharashtra for Form IV/VI or legacy Form I/N filings and Labour Court referrals.',
    officialUrl: 'https://labour.maharashtra.gov.in/',
    helpline: 'See district office list on Maharashtra Labour Portal',
  },
  {
    id: 'esc-state-karnataka',
    category: 'state_labour',
    jurisdictionIds: ['karnataka'],
    name: 'Karnataka Department of Labour',
    authority: 'Government of Karnataka',
    whenToUse: 'State-sphere shops, IT/commercial establishments, and factories in Karnataka.',
    officialUrl: 'https://labour.karnataka.gov.in/',
    helpline: 'See district ALC office list on Karnataka Labour Portal',
  },
  {
    id: 'esc-state-tn',
    category: 'state_labour',
    jurisdictionIds: ['tamil_nadu'],
    name: 'Tamil Nadu Labour Welfare & Skill Development Department',
    authority: 'Government of Tamil Nadu',
    whenToUse: 'State-sphere gratuity claims before Assistant/Deputy Commissioner of Labour in Tamil Nadu.',
    officialUrl: 'https://labour.tn.gov.in/',
    helpline: 'See territorial ACL / DCL list on Tamil Nadu Labour Portal',
  },
  {
    id: 'esc-state-delhi',
    category: 'state_labour',
    jurisdictionIds: ['delhi'],
    name: 'Delhi Labour Department (GNCTD)',
    authority: 'Government of NCT of Delhi',
    whenToUse: 'State-sphere offices and establishments in Delhi.',
    officialUrl: 'https://labour.delhi.gov.in/',
    helpline: 'District Labour Commissioner contacts published on portal',
  },
  {
    id: 'esc-state-up',
    category: 'state_labour',
    jurisdictionIds: ['uttar_pradesh'],
    name: 'Uttar Pradesh Labour Department',
    authority: 'Government of Uttar Pradesh',
    whenToUse: 'State-sphere shops, commercial establishments, and factories in Uttar Pradesh.',
    officialUrl: 'https://uplabour.gov.in/',
    helpline: 'Regional ALC / DLC contacts published on portal',
  },
  {
    id: 'esc-nalsa',
    category: 'legal_aid',
    jurisdictionIds: ['central_sphere', 'maharashtra', 'karnataka', 'tamil_nadu', 'delhi', 'uttar_pradesh', 'other_state_ut'],
    name: 'NALSA Free Legal Aid & District Legal Services Authorities (DLSA)',
    authority: 'National Legal Services Authority',
    whenToUse: 'Disputed gratuity claims, employer forfeiture allegations, condonation of filing delay, or insolvent/closed employers.',
    officialUrl: 'https://nalsa.gov.in/',
    helpline: '15100 (Toll-Free National Legal Aid Helpline)',
  },
  {
    id: 'esc-cpgrams',
    category: 'grievance_transparency',
    jurisdictionIds: ['central_sphere', 'maharashtra', 'karnataka', 'tamil_nadu', 'delhi', 'uttar_pradesh', 'other_state_ut'],
    name: 'CPGRAMS & RTI Online (Administrative Delay Follow-up)',
    authority: 'Department of Administrative Reforms & Public Grievances',
    whenToUse: 'Follow up prolonged administrative inaction after filing a statutory claim or recovery request.',
    officialUrl: 'https://pgportal.gov.in/',
    helpline: 'Track administrative grievance status online',
  },
  {
    id: 'esc-cyber-1930',
    category: 'fraud_safety',
    jurisdictionIds: ['central_sphere', 'maharashtra', 'karnataka', 'tamil_nadu', 'delhi', 'uttar_pradesh', 'other_state_ut'],
    name: 'National Cyber Crime Helpline (Fee / OTP Scams)',
    authority: 'Ministry of Home Affairs (I4C)',
    whenToUse: 'Report fake gratuity release emails/calls demanding processing fees, KYC charges, or OTPs.',
    officialUrl: 'https://cybercrime.gov.in/',
    helpline: '1930 (Cyber Fraud) / 112 (Emergency)',
  },
]);

export const DISPUTE_GROUNDS = Object.freeze([
  { id: 'delayed_past_30_days', label: 'Gratuity unpaid past 30 days from separation / payable date (interest claimed)' },
  { id: 'refused_application', label: 'Employer refused to accept Form IV / Form I or failed to issue Form V / Form L-M' },
  { id: 'short_payment_wage_split', label: 'Short-payment due to wage-base / 50% allowance cap calculation mismatch' },
  { id: 'continuous_service_disputed', label: 'Employer disputes 240/190-day continuous service or approved leave/lay-off' },
  { id: 'fte_1yr_denied', label: 'Direct Fixed-Term Employee (1+ year) denied pro-rata gratuity after 21 Nov 2025' },
  { id: 'forfeiture_or_misconduct_disputed', label: 'Disputed forfeiture / withholding allegation under Section 53(6)' },
  { id: 'contractor_or_misclassification', label: 'Third-party contractor / misclassification / clubbing of establishments dispute' },
  { id: 'recovery_after_order', label: 'Employer failed to comply with Competent Authority order (Recovery Certificate needed)' },
]);
