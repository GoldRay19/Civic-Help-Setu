/**
 * @file catalog.js
 * @description Official statutory frameworks, employer-category separation, eligibility,
 * notice & benefit rules, rule-change flags, POSH Act (sexual-harassment) boundary matrix,
 * private preparation checklist, employer-request template definitions, and verified
 * official sources for Issue #3300: Maternity Benefit Claim and Employer-Compliance
 * Preparation Guide.
 *
 * Legal baseline reflected as of December 2026:
 * - Code on Social Security, 2020 (Act No. 36 of 2020) — Chapter VI (Secs. 59–72),
 *   Chapter IV (ESIC Secs. 28–52), Chapter IX (Unorganised/Gig/Platform), Sec. 2(88) Wages,
 *   enforced effective 21 November 2025.
 * - Social Security (Central) Rules, 2026 (Draft G.S.R. 935(E) on 30 Dec 2025; Final
 *   G.S.R. 344(E) notified 8 May 2026) — Chapter VI Rules 35–40, Forms X & XI.
 * - Legacy Maternity Benefit Act, 1961 (with 2017 Amendment) & ESI Act, 1948 retained for
 *   transitional/pre-21 Nov 2025 periods and State-rule cross-reference.
 * - Central Civil Services (Leave) Rules, 1972 (DoPT) Rules 43, 43-AA (2024 Amendment),
 *   43-B, 43-C, and Special Maternity Leave OM (2 Sep 2022).
 * - Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act,
 *   2013 (POSH Act) — referenced strictly to separate sexual-harassment redressal
 *   (IC / Local Committee / SHe-Box) from maternity-benefit claims and compliance routes.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const MISSING_DETAIL_LABEL =
  'Not confirmed in this summary — verify on the official Labour Ministry, ESIC, DoPT, or State portal';

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'labour.gov.in',
  'clc.gov.in',
  'samadhan.labour.gov.in',
  'shramsuvidha.gov.in',
  'esic.gov.in',
  'dopt.gov.in',
  'wcd.gov.in',
  'pmmvy.wcd.gov.in',
  'nhm.gov.in',
  'shebox.wcd.gov.in',
  'missionshakti.wcd.gov.in',
  'eshram.gov.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'pib.gov.in',
  'pgportal.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  '112.gov.in',
  'labour.maharashtra.gov.in',
  'labour.karnataka.gov.in',
  'labour.tn.gov.in',
  'labour.delhi.gov.in',
  'uplabour.gov.in',
]);

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_SOURCE: 'official_source',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const NO_DETERMINATION_GUARDRAIL = Object.freeze({
  heading:
    'PREPARATION GUIDE ONLY · NO FINAL LEGAL ELIGIBILITY DETERMINATION · DISTINCT FROM POSH REDRESSAL',
  summary:
    'Civic Help Setu explains statutory pathways, notice rules, employer-compliance duties, and complaint routes to help you prepare privately. It does NOT make a final legal eligibility determination, does NOT verify payroll or ESIC contribution records, does NOT file official claims or notices, and is NOT a POSH sexual-harassment redressal portal.',
  points: [
    'Eligibility, wage calculations, and threshold applicability depend on verified facts (actual days worked, ESI contribution history, establishment headcount, Central/State sphere, and active State rules). Confirm binding status with HR, ESIC, a Labour Inspector-cum-Facilitator, or qualified legal aid.',
    'Maternity benefit disputes, medical bonus withholding, crèche/nursing-break violations, and pregnancy dismissal go to Labour / ESIC / Service Authorities — NOT the POSH Internal Committee (IC) or District Local Committee (LC), which handle workplace sexual harassment.',
    'Use a personal device and private network when preparing notes or requests. Nothing is uploaded; local browser storage activates only if you interact with checklist or template controls.',
  ],
});

export const URGENT_HELP_CALLOUT = Object.freeze({
  title: 'Retaliation Protection, Free Legal Aid & Fraud-Safety Helplines',
  numbers: [
    '181 (Women Helpline / One Stop Centre — urgent distress or workplace coercion)',
    '15100 (NALSA Free Legal Aid Helpline — contested dismissal, unpaid claim, or EI Court help)',
    '112 (Emergency — immediate physical threat or safety crisis)',
    '1930 (National Cyber Crime Helpline — report fake maternity-portal or OTP scams)',
  ],
  instruction:
    'Official labour, ESIC, PMMVY, and SHe-Box portals never charge worker filing fees through middlemen. Never share Aadhaar biometrics, UAN/ESIC passwords, or bank OTPs with intermediaries.',
});

export const STATUTORY_BENCHMARKS = Object.freeze({
  cossEffectiveDate: '2025-11-21',
  centralRulesDraftDate: '2025-12-30',
  centralRulesFinalDate: '2026-05-08',
  doptSurrogacyAmendmentDate: '2024-06-18',
  doptStillbirthOmDate: '2022-09-02',
  establishmentHeadcountMin: 10,
  crecheHeadcountMin: 50,
  crecheDailyVisits: 4,
  crecheAllowanceInrMonthly: 500,
  crecheAllowanceMaxChildren: 2,
  minDaysWorked12Months: 80,
  esiContributionMinDays: 70,
  esiWageCeilingInr: 21000,
  esiPwdWageCeilingInr: 25000,
  standardWeeksFirstTwoChildren: 26,
  maxPreDeliveryWeeksFirstTwo: 8,
  standardWeeksThirdPlusChild: 12,
  maxPreDeliveryWeeksThirdPlus: 6,
  adoptiveCommissioningWeeks: 12,
  adoptiveChildMaxMonthsCoSS: 3,
  miscarriageWeeks: 6,
  tubectomyWeeks: 2,
  illnessExtensionMonths: 1,
  mandatoryPostDeliveryRestWeeks: 6,
  nursingBreakCountDaily: 2,
  nursingBreakMinutesCentralRule: 15,
  nursingBreakMaxChildMonths: 15,
  medicalBonusInr: 3500,
  esiConfinementExpenseInr: 7500,
  postDeliveryPaymentHours: 48,
  inspectorOrderAppealDays: 30,
  misconductDeprivationAppealDays: 60,
  ccsMaternityDays: 180,
  ccsMiscarriageLifetimeDays: 45,
  ccsAdoptionMaxChildYears: 1,
  ccsStillbirthSpecialLeaveDays: 60,
  ccsChildCareLeaveDays: 730,
});

export const APPLICABLE_LAW_FRAMEWORKS = Object.freeze([
  {
    id: 'coss_chapter_vi_mb_act',
    shortName: 'Code on Social Security, 2020 (Ch. VI) & Legacy MB Act, 1961',
    effectiveStatus: 'Enforced 21 Nov 2025; Central Rules notified 8 May 2026 (State rules transitioning)',
    primaryForum: 'Inspector-cum-Facilitator (Sec. 72) / SAMADHAN / State Labour Commissionerate',
    whoItCovers:
      'Women employed directly or through a contractor/agency in factories, mines, plantations, circus, shops & establishments (10+ employees on any day in preceding 12 months, or lower if State-notified), when NOT receiving ESI maternity cash benefit.',
    coreBenefitsSummary:
      '26 weeks paid leave (first 2 children, up to 8 wks pre-delivery); 12 weeks (3rd+ child, adopting <3 months, commissioning mother); 6 weeks miscarriage/MTP; 2 weeks tubectomy; ₹3,500 medical bonus (unless free care given); 2 nursing breaks until 15 months; 50+ staff crèche (4 visits/day); dismissal protection (Sec. 68); WFH by mutual agreement (Sec. 60(5)).',
    ruleChangeWatch:
      'Sec. 2(88) 50% allowance exclusion cap on "wages" (21 Nov 2025) and Central Rules 2026 Forms X & XI + ₹500/child crèche allowance option (check State vs Central sphere).',
    officialUrl: 'https://www.indiacode.nic.in/',
    sourceId: 'src-coss-2020',
  },
  {
    id: 'esic_chapter_iv',
    shortName: 'ESIC Route (CoSS Ch. IV Secs. 28–52 & ESI Act, 1948 + Sec. 61 Continuity)',
    effectiveStatus: 'Active nationwide in ESI-implemented areas; wage ceiling & Code Chapter IV alignment in effect',
    primaryForum: 'ESIC Branch Office / Regional Director / Samagam -> Employees’ Insurance Court (Sec. 49)',
    whoItCovers:
      'Insured women in ESI-covered establishments earning up to the notified ESI wage ceiling (₹21,000/month; ₹25,000 for PwD — confirm updated Central threshold) who satisfy the 70-day contributory rule across 2 consecutive contribution periods.',
    coreBenefitsSummary:
      '100% average daily wage cash benefit from ESIC (26 / 12 / 6 weeks + up to 1 month sickness extension) plus ₹7,500 ESIC Confinement Expenses (up to 2 confinements if ESIC free care unavailable). Crucial: Employer remains bound by workplace protections (no dismissal, nursing breaks, crèche, no arduous work), and Sec. 61 preserves employer liability under Ch. VI until ESI 70-day eligibility vests.',
    ruleChangeWatch:
      'Verify whether establishment newly entered ESI coverage (Sec. 61 transition) and check Aadhaar-seeded ESIC IP portal bank-credit requirements.',
    officialUrl: 'https://www.esic.gov.in/',
    sourceId: 'src-esic-note',
  },
  {
    id: 'ccs_leave_rules',
    shortName: 'Central Civil Services (Leave) Rules, 1972 (DoPT Rules 43, 43-AA, 43-B, 43-C)',
    effectiveStatus: 'Amended 18 Jun 2024 (Surrogacy Rule 43-AA) & 2 Sep 2022 (60-day Stillbirth OM)',
    primaryForum: 'Head of Department / Cadre Controlling Authority -> CPGRAMS -> CAT / Administrative Tribunal',
    whoItCovers:
      'Female Central Government civil servants (including apprentices under CCS rules; separate railway/defence/all-India service rules exist). Not automatically applicable to State Govts or PSUs.',
    coreBenefitsSummary:
      '180 days full-pay maternity leave (<2 surviving children, Rule 43(1)); 180 days Child Adoption Leave for child <1 year (Rule 43-B); 180 days Surrogacy/Commissioning Maternity Leave (Rule 43-AA, 2024); 45 days miscarriage/abortion leave in entire service (Rule 43(3)); 60 days Special Maternity Leave for stillbirth/early infant death (2022 OM); 730 days Child Care Leave (Rule 43-C).',
    ruleChangeWatch:
      'June 2024 DoPT amendment added 180 days maternity leave for both surrogate and commissioning Central Govt mothers plus 15 days commissioning paternity leave.',
    officialUrl: 'https://dopt.gov.in/',
    sourceId: 'src-dopt-ccs',
  },
  {
    id: 'state_psu_bank_service_rules',
    shortName: 'State Civil Services, PSU, Public-Sector Bank & Autonomous Body Service Rules',
    effectiveStatus: 'Institution- & State-specific; varies by Cadre Rules, Certified Standing Orders, or Bipartite Settlements',
    primaryForum: 'Employer HR / Vigilance / Staff Grievance Officer -> State Service Tribunal / High Court / Labour Authority (for non-exempt industrial staff)',
    whoItCovers:
      'State Government employees, Central/State PSU employees, public-sector bank staff, municipal bodies, and public universities.',
    coreBenefitsSummary:
      'Many State Governments and PSUs grant 180 days or 26 weeks maternity leave and CCL under their own service regulations, while industrial/commercial PSU establishments must meet at least Chapter VI statutory minimums if covered.',
    ruleChangeWatch:
      'Do NOT assume DoPT CCS (Leave) Rules automatically govern State Govt or PSU staff; obtain the exact published State Service Rules or PSU HR Manual.',
    officialUrl: 'https://clc.gov.in/state-labour-departments/',
    sourceId: 'src-clc-states',
  },
  {
    id: 'micro_unorganised_gig_schemes',
    shortName: 'Micro-Establishments (<10), BOCW Welfare Boards, Gig/Platform (Ch. IX) & PMMVY / JSY',
    effectiveStatus: 'PMMVY / JSY active; CoSS Ch. IX gig/platform schemes rolling out via official notifications',
    primaryForum: 'District WCD / Anganwadi (PMMVY), NHM Health Facility (JSY), State BOCW Board, e-Shram GMS',
    whoItCovers:
      'Women working in establishments with <10 workers (unless State-notified under Chapter VI), self-employed / informal workers, gig & platform workers, and registered construction workers.',
    coreBenefitsSummary:
      'Employer-paid Chapter VI leave is generally NOT mandated below 10 workers (unless covered by a State notification or contract). Alternative support routes include PMMVY (Mission Shakti maternity cash benefit for eligible births), Janani Suraksha Yojana (institutional delivery support), and State BOCW Board maternity assistance.',
    ruleChangeWatch:
      'CoSS Chapter IX (Secs. 109–114) empowers Central/State Social Security Funds for unorganised/gig/platform workers — check live notified schemes rather than assuming paid employer leave.',
    officialUrl: 'https://pmmvy.wcd.gov.in/',
    sourceId: 'src-pmmvy',
  },
  {
    id: 'posh_distinct_track',
    shortName: 'DISTINCT FRAMEWORK — POSH Act, 2013 (Sexual Harassment Redressal Only)',
    effectiveStatus: 'Active nationwide (Supreme Court Aureliano Fernandes compliance & upgraded SHe-Box)',
    primaryForum: 'Internal Committee (IC, 10+ staff) / District Local Committee (LC, <10 or vs employer) / SHe-Box',
    whoItCovers:
      'Aggrieved women facing unwelcome sexual behaviour, quid-pro-quo sexual demands, or a sexually hostile work environment across organised and unorganised workplaces.',
    coreBenefitsSummary:
      'Handles ONLY workplace sexual harassment (within 3 months of last incident, extendable by 3 months). Does NOT adjudicate maternity leave entitlement, 80-day counts, medical bonus, crèche compliance, or ESIC cash payouts — keep maternity claims on the Labour/ESIC/Service track!',
    ruleChangeWatch:
      'Upgraded SHe-Box portal tracks IC/LC registration; never misfile a standalone maternity-benefit denial into SHe-Box/IC.',
    officialUrl: 'https://shebox.wcd.gov.in/',
    sourceId: 'src-shebox',
  },
]);

export const EMPLOYER_CATEGORIES = Object.freeze([
  {
    id: 'covered_private_non_esi',
    label: 'Private / Corporate / IT / Shop / Factory / Mine (10+ Employees, Non-ESI / Above ESI Ceiling)',
    primaryLawId: 'coss_chapter_vi_mb_act',
    secondaryLawIds: [],
    eligibilityBasis: '80 days actual work in 12 months before expected delivery date (Ch. VI Sec. 60).',
    noticeAndFormTrack:
      'Written notice to employer in Form XI + Medical Certificate in Form X (Central Rules 2026 Rule 35) or legacy Forms A–E where State rules are still transitioning.',
    complaintForum:
      'Inspector-cum-Facilitator (Sec. 72) via SAMADHAN (Central Sphere) or jurisdictional State Labour Commissionerate; appeal within 30 days (Sec. 72(3)) or 60 days for misconduct deprivation (Sec. 68(2)).',
    poshSeparationNote:
      'Send leave/bonus/crèche/dismissal disputes to HR & Labour Inspector-cum-Facilitator — NOT the POSH Internal Committee (unless concurrent sexual harassment also occurred).',
    authorityPortalUrl: 'https://samadhan.labour.gov.in/',
    authorityPortalLabel: 'SAMADHAN Portal (Central Sphere / Labour Claims)',
  },
  {
    id: 'esi_covered_or_transition',
    label: 'ESI-Covered Establishment / Insured Wage Earner (or Newly ESI-Covered Sec. 61 Transition)',
    primaryLawId: 'esic_chapter_iv',
    secondaryLawIds: ['coss_chapter_vi_mb_act'],
    eligibilityBasis:
      'ESIC cash benefit requires contributions payable for at least 70 days in 2 consecutive contribution periods. If newly covered under ESI and 70-day condition is not yet met, Sec. 61 keeps employer liable under Ch. VI.',
    noticeAndFormTrack:
      'ESIC Insured Person (IP) portal & ESIC Branch Office maternity claim with confinement/expected-delivery medical certificates, PLUS written workplace leave/nursing-break notice to employer.',
    complaintForum:
      'Cash payout / wage calculation dispute -> ESIC Branch Office / Regional Director / Samagam / CPGRAMS -> Employees’ Insurance Court (Sec. 49 / Legacy Sec. 75). Workplace dismissal / crèche / nursing-break violation -> Inspector-cum-Facilitator (Sec. 72).',
    poshSeparationNote:
      'ESIC cash benefit delays and Branch Office refusals are handled by ESIC / EI Court, never by the workplace POSH IC/LC.',
    authorityPortalUrl: 'https://www.esic.gov.in/',
    authorityPortalLabel: 'ESIC Official Portal',
  },
  {
    id: 'contract_outsourced_fte',
    label: 'Contract, Agency / Outsourced or Fixed-Term Employee at Covered Workplace (10+ Employees)',
    primaryLawId: 'coss_chapter_vi_mb_act',
    secondaryLawIds: ['esic_chapter_iv'],
    eligibilityBasis:
      'Chapter VI covers women employed directly OR through any agency (contractor). Fixed-term employees who meet the 80-day work rule qualify (though benefits beyond contract expiry or contractor vs principal-employer liability often require factual verification). Check ESI coverage first if below ESI ceiling.',
    noticeAndFormTrack:
      'Serve Form XI + Form X (or ESIC claim if ESI-insured) on the direct contractor/agency AND keep a dated copy marked to the Principal Employer HR / Compliance desk.',
    complaintForum:
      'Inspector-cum-Facilitator (Sec. 72) in the Principal Employer’s jurisdiction sphere (Central vs State) — or ESIC / EI Court if ESI-insured.',
    poshSeparationNote:
      'Contractor non-payment or contract non-renewal because of pregnancy is a Chapter VI / Labour compliance issue (Sec. 68 / Sec. 72), separate from POSH IC/LC sexual harassment proceedings.',
    authorityPortalUrl: 'https://clc.gov.in/',
    authorityPortalLabel: 'Chief Labour Commissioner (Central) / Sphere Rules',
  },
  {
    id: 'central_government_civil',
    label: 'Central Government Civil Servant / Ministry / Department (CCS Leave Rules, 1972)',
    primaryLawId: 'ccs_leave_rules',
    secondaryLawIds: [],
    eligibilityBasis:
      'Regular/eligible female Central Govt civil servants (and apprentices covered by CCS Leave Rules) — NO 80-day private-sector work threshold required under Rule 43(1); <2 surviving children condition applies to standard 180-day leave.',
    noticeAndFormTrack:
      'Departmental leave application with medical certificate under CCS (Leave) Rules 43 / 43-AA (surrogacy) / 43-B (adoption <1 yr) / 43-C (CCL) / DoPT 2022 Special Maternity Leave.',
    complaintForum:
      'Sanctioning Authority / Head of Department -> Departmental Grievance -> CPGRAMS -> Central Administrative Tribunal (CAT).',
    poshSeparationNote:
      'Service leave refusals go through HoD / CPGRAMS / CAT; only sexual harassment complaints go to the department’s POSH Internal Committee or SHe-Box.',
    authorityPortalUrl: 'https://dopt.gov.in/',
    authorityPortalLabel: 'DoPT Official Portal',
  },
  {
    id: 'state_govt_psu_bank',
    label: 'State Government, PSU, Public-Sector Bank or Statutory / Autonomous Body Employee',
    primaryLawId: 'state_psu_bank_service_rules',
    secondaryLawIds: ['coss_chapter_vi_mb_act'],
    eligibilityBasis:
      'Governed primarily by State Civil Service Leave Rules, PSU HR Manual, or Bank Bipartite Settlement — subject to Chapter VI statutory floors where the establishment is not exempted.',
    noticeAndFormTrack:
      'Institution HR leave form + medical certificate; verify whether State Service Rules or Social Security Rules apply.',
    complaintForum:
      'Competent HR / Appellate Authority -> CPGRAMS / State Grievance Portal -> State Administrative Tribunal / High Court (or Labour Inspector-cum-Facilitator for covered non-exempt industrial staff).',
    poshSeparationNote:
      'Service-rule leave grievances belong to HR / Appellate Authority / Tribunal, completely distinct from the PSU/Bank POSH Internal Committee.',
    authorityPortalUrl: 'https://pgportal.gov.in/',
    authorityPortalLabel: 'CPGRAMS Official Grievance Portal',
  },
  {
    id: 'micro_establishment',
    label: 'Micro-Establishment (<10 Employees — Small Shop, Clinic, Office, Startup)',
    primaryLawId: 'micro_unorganised_gig_schemes',
    secondaryLawIds: ['coss_chapter_vi_mb_act'],
    eligibilityBasis:
      'Chapter VI applies automatically at 10+ employees in the preceding 12 months. Below 10, statutory employer-paid maternity leave applies ONLY if the State Government has specifically notified smaller establishments or if the employer’s contract/policy grants it.',
    noticeAndFormTrack:
      'Ask employer in writing whether headcount reached 10+ (including contract/part-time staff) or whether a voluntary policy applies; simultaneously check PMMVY / JSY public schemes.',
    complaintForum:
      'Verify headcount/coverage with State Labour Office; public scheme queries go to District WCD / PMMVY or NHM JSY office.',
    poshSeparationNote:
      'Note the sharp jurisdictional difference: for <10 employees, POSH sexual-harassment complaints go to the District Local Committee (LC), whereas maternity benefit is NOT heard by the POSH LC!',
    authorityPortalUrl: 'https://clc.gov.in/state-labour-departments/',
    authorityPortalLabel: 'State Labour Departments Directory',
  },
  {
    id: 'unorganised_gig_bocw',
    label: 'Unorganised, Self-Employed, Gig/Platform, Domestic or BOCW Construction Worker',
    primaryLawId: 'micro_unorganised_gig_schemes',
    secondaryLawIds: [],
    eligibilityBasis:
      'Typically outside employer-paid Chapter VI unless an employer-employee relationship in a covered 10+ establishment is established. Check e-Shram registration, State BOCW Welfare Board maternity scheme (if construction worker), PMMVY, and JSY.',
    noticeAndFormTrack:
      'PMMVY / Anganwadi registration, JSY hospital registration, or State BOCW Board benefit claim (do not rely on employer Form XI unless covered as an employee).',
    complaintForum:
      'PMMVY / WCD Block or District Officer, State BOCW Welfare Board, e-Shram Grievance (gms.eshram.gov.in), or State Labour Helpline.',
    poshSeparationNote:
      'Domestic, gig, and unorganised workers facing sexual harassment approach the District Local Committee (LC) under POSH Act / SHe-Box — separate from PMMVY / BOCW maternity welfare claims.',
    authorityPortalUrl: 'https://pmmvy.wcd.gov.in/',
    authorityPortalLabel: 'PMMVY Official Portal (MWCD)',
  },
]);

export const JURISDICTION_SPHERES = Object.freeze([
  {
    id: 'central_sphere',
    label: 'Central Sphere (Central Govt Offices, Railways, Mines, Major Ports, Banks, Insurance, Telecom, Airlines, CPSUs)',
    appropriateGovernment: 'Central Government',
    authorityName: 'Chief Labour Commissioner (Central) / Regional Labour Commissioner (Central) — Inspector-cum-Facilitator',
    portalLabel: 'SAMADHAN Portal (Central Sphere)',
    portalUrl: 'https://samadhan.labour.gov.in/',
    secondaryLabel: 'CLC (Central) Portal',
    secondaryUrl: 'https://clc.gov.in/',
    rulesSummary:
      'Social Security (Central) Rules, 2026 (G.S.R. 344(E) notified 8 May 2026) directly apply (Forms X & XI, Rule 36 nursing breaks, Rule 37 crèche / ₹500/child allowance, Rule 39–40). Central Govt civil posts follow DoPT CCS (Leave) Rules instead.',
    isFallback: false,
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra (State Sphere — Shops, Commercial, IT, Private Factories)',
    appropriateGovernment: 'Government of Maharashtra',
    authorityName: 'Maharashtra Labour Commissionerate / Jurisdictional Inspector-cum-Facilitator',
    portalLabel: 'Maharashtra Labour Department',
    portalUrl: 'https://labour.maharashtra.gov.in/',
    secondaryLabel: 'CLC State Labour Departments Directory',
    secondaryUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesSummary:
      'Verify Maharashtra State Rules under Code on Social Security vs transitioning Maharashtra Maternity Benefit Rules (1965) on the official state portal.',
    isFallback: false,
  },
  {
    id: 'karnataka',
    label: 'Karnataka (State Sphere — Shops, Commercial, IT/ITES, Private Factories)',
    appropriateGovernment: 'Government of Karnataka',
    authorityName: 'Department of Labour, Karnataka / Jurisdictional Labour Inspector',
    portalLabel: 'Karnataka Labour Department',
    portalUrl: 'https://labour.karnataka.gov.in/',
    secondaryLabel: 'CLC State Labour Departments Directory',
    secondaryUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesSummary:
      'Verify Karnataka State Social Security / Maternity Benefit Rules (including State crèche circulars) on the official Karnataka Labour portal.',
    isFallback: false,
  },
  {
    id: 'tamil_nadu',
    label: 'Tamil Nadu (State Sphere — Shops, Commercial, IT, Private Factories)',
    appropriateGovernment: 'Government of Tamil Nadu',
    authorityName: 'Tamil Nadu Labour Department / Inspector-cum-Facilitator',
    portalLabel: 'Tamil Nadu Labour Department',
    portalUrl: 'https://labour.tn.gov.in/',
    secondaryLabel: 'CLC State Labour Departments Directory',
    secondaryUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesSummary:
      'Verify Tamil Nadu State Social Security / Maternity Benefit Rules on the official Tamil Nadu Labour portal.',
    isFallback: false,
  },
  {
    id: 'delhi',
    label: 'NCT of Delhi (State Sphere — Shops, Commercial, Services, Private Factories)',
    appropriateGovernment: 'Government of NCT of Delhi',
    authorityName: 'Labour Department, GNCTD / District Labour Officer',
    portalLabel: 'Delhi Labour Department',
    portalUrl: 'https://labour.delhi.gov.in/',
    secondaryLabel: 'CLC State Labour Departments Directory',
    secondaryUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesSummary:
      'Verify GNCTD State rules under Code on Social Security vs legacy Delhi rules on labour.delhi.gov.in.',
    isFallback: false,
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh (State Sphere — Shops, Commercial, Private Factories)',
    appropriateGovernment: 'Government of Uttar Pradesh',
    authorityName: 'Labour Department, Uttar Pradesh / Regional Labour Office',
    portalLabel: 'UP Labour Department',
    portalUrl: 'https://uplabour.gov.in/',
    secondaryLabel: 'CLC State Labour Departments Directory',
    secondaryUrl: 'https://clc.gov.in/state-labour-departments/',
    rulesSummary:
      'Verify Uttar Pradesh State Social Security Rules and transitioning forms on uplabour.gov.in.',
    isFallback: false,
  },
  {
    id: 'other_state_ut',
    label: 'Other State / Union Territory (Non-Substituting Official Directory Lookup)',
    appropriateGovernment: 'Respective State / UT Government (Verify on CLC Directory)',
    authorityName: 'State Labour Commissionerate / Jurisdictional Inspector-cum-Facilitator',
    portalLabel: 'CLC State Labour Departments Directory',
    portalUrl: 'https://clc.gov.in/state-labour-departments/',
    secondaryLabel: 'Ministry of Labour & Employment',
    secondaryUrl: 'https://labour.gov.in/',
    rulesSummary:
      'This guide does NOT substitute another State’s forms or crèche circulars for your State/UT. Check your State/UT Labour portal via the official CLC directory before filing.',
    isFallback: true,
  },
]);

export const MATERNITY_VS_POSH_BOUNDARY_MATRIX = Object.freeze([
  {
    dimension: 'Core Violation / Trigger',
    maternityCompliance:
      'Denial or underpayment of 26/12-week maternity leave, refusal of ₹3,500 medical bonus / ₹7,500 ESIC confinement benefit, denial of 2 daily nursing breaks or 50+ crèche access, wage deduction, or dismissal/demotion due to pregnancy or maternity leave.',
    poshSexualHarassment:
      'Unwelcome physical contact/advances, demand or request for sexual favours, sexually coloured remarks, showing pornography, or any unwelcome verbal/non-verbal conduct of a sexual nature (including pregnancy-linked sexual humiliation or quid-pro-quo threats).',
  },
  {
    dimension: 'Governing Law',
    maternityCompliance:
      'Code on Social Security, 2020 (Ch. VI Secs. 59–72; Ch. IV ESIC Secs. 28–52) + Social Security (Central) Rules, 2026 (Rules 35–40); Legacy MB Act, 1961 / ESI Act, 1948; CCS (Leave) Rules, 1972 (DoPT) or State/PSU Service Rules.',
    poshSexualHarassment:
      'Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 (POSH Act) & POSH Rules, 2013 (plus applicable criminal provisions under BNS, 2023 if criminal assault/stalking occurs).',
  },
  {
    dimension: 'Primary Redressal Forum & Portal',
    maternityCompliance:
      'Employer HR/Competent Officer -> Inspector-cum-Facilitator (Sec. 72) via SAMADHAN / State Labour Dept; ESIC Branch Office -> Employees’ Insurance Court (Sec. 49); or HoD -> CPGRAMS -> CAT (Central Govt).',
    poshSexualHarassment:
      'Employer Internal Committee (IC) for workplaces with 10+ staff; District Local Committee (LC) for <10 staff or complaints against the employer; online reporting & IC/LC registry via SHe-Box (shebox.wcd.gov.in).',
  },
  {
    dimension: 'Statutory Timeline',
    maternityCompliance:
      'Post-delivery payout within 48 hours of delivery proof; 30 days to appeal Inspector-cum-Facilitator order (Sec. 72(3)); 60 days to appeal employer misconduct-deprivation notice (Sec. 68(2)).',
    poshSexualHarassment:
      'Written complaint to IC/LC within 3 months of incident (or last incident in a series), extendable by up to 3 further months on recorded sufficient cause; IC/LC inquiry targeted within 90 days.',
  },
  {
    dimension: 'What If Both Occur Together?',
    maternityCompliance:
      'File maternity leave/wage/dismissal claim strictly with Labour Inspector-cum-Facilitator / ESIC / Service Authority with Form XI/X, payslips, attendance, and termination/HR emails.',
    poshSexualHarassment:
      'Keep a SEPARATE sealed complaint for sexual harassment with IC / District LC / SHe-Box. Do NOT combine maternity wage claims into POSH IC or ask a Labour Inspector to adjudicate POSH sexual harassment.',
  },
]);

export const ELIGIBILITY_AND_BENEFIT_RULES = Object.freeze([
  {
    id: 'rule-first-two-children',
    scenario: 'Biological Mother — Fewer Than 2 Surviving Children',
    cossRule:
      '26 weeks paid maternity leave (up to 8 weeks before expected delivery date; remaining 18+ weeks post-delivery). Requires >= 80 days actual work in preceding 12 months (Sec. 60).',
    esicRule:
      '26 weeks at 100% average daily wage (up to 8 weeks pre-delivery) if >= 70 days ESI contribution payable in 2 consecutive contribution periods (Sec. 32 / ESI Act Sec. 50).',
    ccsGovRule:
      '180 days full-pay maternity leave (not debited to leave account; combinable with up to 2 years continuous leave). No 80-day count rule (CCS Rule 43(1)).',
    sourceIds: ['src-coss-2020', 'src-esic-note', 'src-dopt-ccs'],
  },
  {
    id: 'rule-third-plus-child',
    scenario: 'Biological Mother — 2 or More Surviving Children (3rd Child Onwards)',
    cossRule:
      '12 weeks paid maternity leave (up to 6 weeks preceding expected delivery date and 6 weeks after delivery), subject to >= 80 days worked in preceding 12 months (Sec. 60(3)).',
    esicRule:
      '12 weeks paid maternity benefit at 100% average daily wage (up to 6 weeks pre-delivery), subject to 70-day contributory rule.',
    ccsGovRule:
      'CCS Rule 43(1) restricts 180-day maternity leave to female govt servants with fewer than 2 surviving children; confirm special leave / CCL or exceptional DoPT circulars with cadre authority.',
    sourceIds: ['src-coss-2020', 'src-esic-note', 'src-dopt-ccs'],
  },
  {
    id: 'rule-adoption',
    scenario: 'Adoptive Mother (Important Law Difference in Child Age & Duration!)',
    cossRule:
      '12 weeks maternity benefit from date child is handed over, ONLY where adopted child is below 3 months of age (Sec. 60(4)).',
    esicRule:
      '12 weeks ESI maternity benefit from handover date for adopting child below 3 months (subject to ESI insured qualifying conditions).',
    ccsGovRule:
      '180 days Child Adoption Leave for adopting a child below 1 YEAR of age (CCS Rule 43-B — wider age limit & longer leave than private sector!).',
    sourceIds: ['src-coss-2020', 'src-dopt-ccs'],
  },
  {
    id: 'rule-commissioning-surrogacy',
    scenario: 'Commissioning Mother / Surrogate Mother (2024 CCS Rule Change!)',
    cossRule:
      '12 weeks maternity benefit from handover date for a commissioning mother (biological mother using own egg via surrogate, Sec. 60(4)).',
    esicRule:
      '12 weeks maternity benefit from handover date for commissioning insured woman meeting ESI qualifying conditions.',
    ccsGovRule:
      '180 days maternity leave for BOTH surrogate mother and commissioning Central Govt mother (<2 surviving children) + 15 days commissioning paternity leave (CCS Rule 43-AA, 18 Jun 2024 Amendment).',
    sourceIds: ['src-coss-2020', 'src-dopt-surrogacy-2024'],
  },
  {
    id: 'rule-miscarriage-stillbirth-tubectomy',
    scenario: 'Miscarriage, Medical Termination of Pregnancy (MTP), Tubectomy, Illness & Stillbirth',
    cossRule:
      '6 weeks leave immediately after miscarriage/MTP (Sec. 65(1)); 2 weeks after tubectomy (Sec. 65(2)); up to 1 additional month paid leave for pregnancy/delivery/MTP/tubectomy illness (Sec. 65(3)).',
    esicRule:
      '6 weeks for miscarriage/MTP and up to 1 month additional sickness extension at 100% daily wage upon medical certification.',
    ccsGovRule:
      '45 days miscarriage/abortion leave in entire service irrespective of surviving children (Rule 43(3)); 60 days Special Maternity Leave for stillbirth / neonatal death within 28 days (DoPT OM 2 Sep 2022).',
    sourceIds: ['src-coss-2020', 'src-dopt-ccs', 'src-dopt-stillbirth-2022'],
  },
  {
    id: 'rule-medical-bonus-and-confinement',
    scenario: 'Medical Bonus / Confinement Expense',
    cossRule:
      '₹3,500 medical bonus from employer unless employer provides free pre-natal confinement and post-natal care (Sec. 64).',
    esicRule:
      '₹7,500 ESIC Confinement Expenses (revised from ₹5,000, up to 2 confinements) if confinement occurs where ESIC medical facilities are unavailable.',
    ccsGovRule:
      'Covered through CGHS / CS (MA) Rules medical reimbursement rather than the Chapter VI ₹3,500 private-sector medical bonus.',
    sourceIds: ['src-coss-2020', 'src-esic-note'],
  },
  {
    id: 'rule-workplace-compliance',
    scenario: 'Workplace Protections, Nursing Breaks, Crèche (50+ Staff) & WFH (Bind Employers Even Under ESI!)',
    cossRule:
      '6-week mandatory post-delivery work ban & no arduous pre-leave work (Sec. 59); 2 nursing breaks/day (15 min + travel under Rule 36) until 15 months without wage cut (Secs. 66, 69); crèche for 50+ employees with 4 daily visits / ₹500/mo per child allowance up to 2 children under Central Rules 2026 Rule 37 (Sec. 67); WFH by mutual agreement post-leave (Sec. 60(5)); protection from dismissal during maternity absence (Sec. 68).',
    esicRule:
      'While ESIC pays cash wages, ALL employer workplace duties (no dismissal during maternity absence, nursing breaks, crèche access, no arduous work) STILL bind the covered employer.',
    ccsGovRule:
      'Central Govt ministries follow DoPT crèche/workplace welfare instructions, 730 days Child Care Leave (Rule 43-C: 100% salary first 365 days, 80% next 365 days), and service protection rules.',
    sourceIds: ['src-coss-2020', 'src-ss-central-rules-2026', 'src-dopt-ccs'],
  },
]);

export const NOTICE_AND_APPEAL_RULES = Object.freeze([
  {
    id: 'notice-form-xi-x',
    title: 'Written Claim Notice & Medical Certificate (Forms XI & X — Central Rules 2026)',
    timeline: 'Give written notice before expected leave/delivery (or as soon as possible post-delivery)',
    ruleRef: 'Code on Social Security Sec. 62 & Social Security (Central) Rules, 2026 Rule 35 (Legacy MB Rules Forms A–E)',
    detail:
      'State expected date of absence, certify non-employment elsewhere during leave, nominate a recipient in case of death (Sec. 63), and attach medical/pregnancy/delivery proof (Form X). Crucial safeguard (Sec. 62(6)): failure to give prior notice does NOT deprive a woman of maternity benefit if otherwise entitled.',
  },
  {
    id: 'payout-48-hours',
    title: 'Advance Pre-Delivery Payout & 48-Hour Post-Delivery Balance Rule',
    timeline: 'Pre-delivery share in advance on pregnancy proof; balance within 48 hours of delivery proof',
    ruleRef: 'Code on Social Security Sec. 62(3)–(4)',
    detail:
      'On producing proof of pregnancy, the employer pays the pre-delivery portion in advance; the remaining maternity benefit for the subsequent period must be paid within 48 hours of producing proof of delivery.',
  },
  {
    id: 'inspector-complaint-sec72',
    title: 'Complaint to Inspector-cum-Facilitator for Withheld Pay, Bonus, or Dismissal',
    timeline: 'Promptly upon denial, short payment, crèche/nursing-break refusal, or termination notice',
    ruleRef: 'Code on Social Security Sec. 72 & Central Rules 2026 Rules 39–40 (Legacy MB Act Sec. 17)',
    detail:
      'Inspector-cum-Facilitator conducts an inquiry, inspects employer registers (Rule 40 rectification notice, e.g., 15 days), and can issue a binding written order directing payment or setting aside unlawful dismissal.',
  },
  {
    id: 'appeal-30-60-days',
    title: 'Statutory Appeal Windows (30 Days vs 60 Days — Distinct Deadlines!)',
    timeline: '30 days (against Inspector’s Sec. 72 order) | 60 days (against Gross Misconduct deprivation)',
    ruleRef: 'Code on Social Security Sec. 72(3) (30 days) & Sec. 68(2) (60 days)',
    detail:
      'An employee (or employer) aggrieved by an Inspector-cum-Facilitator order may appeal to the prescribed authority within 30 days. Separately, if an employer issues a written order depriving maternity benefit/medical bonus for prescribed gross misconduct (Rule 38), the employee may appeal to the prescribed authority within 60 days of communication.',
  },
  {
    id: 'esic-eicourt-route',
    title: 'ESIC Cash-Claim Disputes & Employees’ Insurance Court',
    timeline: 'Raise Branch/Samagam/CPGRAMS grievance first; EI Court petition within statutory limitation',
    ruleRef: 'Code on Social Security Sec. 49 (Legacy ESI Act Sec. 75)',
    detail:
      'Disputes over ESIC 70-day contributory eligibility, standard daily wage rate, or unpaid ESIC maternity/confinement cash payouts go to the ESIC Branch Office / Regional Director / Samagam and, if unresolved, to the Employees’ Insurance Court (not a Chapter VI Labour Inspector).',
  },
]);

export const RULE_CHANGE_ALERTS = Object.freeze([
  {
    id: 'chg-coss-nov2025',
    effectiveDate: '2025-11-21',
    severity: 'major',
    title: 'Code on Social Security, 2020 Enforced (Subsumes MB Act, 1961 & ESI Act, 1948)',
    impact:
      'Maternity provisions moved to Chapter VI (Secs. 59–72) and ESI to Chapter IV. Critically, Section 2(88) introduces a 50% cap on excluded allowances in "wages": if excluded allowances (HRA, conveyance, special allowances, etc.) exceed 50% of total remuneration, the excess is added back to daily wages used for maternity benefit calculations.',
    verificationPrompt:
      'Check whether your leave/delivery period falls before or on/after 21 Nov 2025 and verify your Basic + DA vs >50% allowance split on payslips.',
    sourceId: 'src-coss-2020',
  },
  {
    id: 'chg-central-rules-may2026',
    effectiveDate: '2026-05-08',
    severity: 'major',
    title: 'Social Security (Central) Rules, 2026 Notified (G.S.R. 344(E), following Draft G.S.R. 935(E))',
    impact:
      'Replaces legacy Central Forms A–E with Form X (medical certificate) & Form XI (notice of claim & nomination) under Rule 35; specifies 15-minute nursing breaks + reasonable travel time (Rule 36); specifies crèche standards and ₹500/month per child allowance option up to 2 children where physical crèche is not provided (Rule 37); and sets gross-misconduct & Inspector-cum-Facilitator complaint/rectification rules (Rules 38–40).',
    verificationPrompt:
      'Confirm whether your workplace falls in the Central Sphere (Central Rules apply immediately) or State Sphere (check whether your State has notified parallel 2026 State Rules or is still accepting legacy forms).',
    sourceId: 'src-ss-central-rules-2026',
  },
  {
    id: 'chg-dopt-surrogacy-jun2024',
    effectiveDate: '2024-06-18',
    severity: 'moderate',
    title: 'DoPT CCS (Leave) Amendment Rules, 2024 — Surrogacy Maternity Leave (Rule 43-AA)',
    impact:
      'Extends 180 days maternity leave to BOTH surrogate mothers and commissioning mothers in Central Government civil service (<2 surviving children), plus 15 days commissioning paternity leave and CCL eligibility.',
    verificationPrompt:
      'Applies to Central Govt civil services governed by CCS (Leave) Rules; State Govt / PSU / private-sector employees remain under their own rules (12 weeks for commissioning mothers under Ch. VI).',
    sourceId: 'src-dopt-surrogacy-2024',
  },
  {
    id: 'chg-dopt-stillbirth-sep2022',
    effectiveDate: '2022-09-02',
    severity: 'moderate',
    title: 'DoPT Special Maternity Leave (60 Days) for Stillbirth / Neonatal Death',
    impact:
      'Grants 60 days Special Maternity Leave to eligible Central Government women employees in case of stillbirth or death of a child soon after birth (within 28 days of birth).',
    verificationPrompt:
      'Verify applicability for State Govt/PSU roles; private-sector establishments follow Ch. VI Sec. 65 (6 weeks miscarriage/MTP + up to 1 month illness extension).',
    sourceId: 'src-dopt-stillbirth-2022',
  },
  {
    id: 'chg-gig-platform-rollout',
    effectiveDate: '2025-11-21',
    severity: 'watch',
    title: 'Gig, Platform & Unorganised Social Security Framework (Chapter IX Transition)',
    impact:
      'While the Code on Social Security recognizes gig, platform, and unorganised workers for Social Security Funds and notified welfare schemes, statutory aggregator-funded maternity benefits depend on active Central/State scheme notifications rather than direct employer Ch. VI leave.',
    verificationPrompt:
      'Check live notifications on eshram.gov.in, labour.gov.in, and pmmvy.wcd.gov.in instead of assuming automatic employer-paid leave.',
    sourceId: 'src-eshram',
  },
]);

export const PREPARATION_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-law-sphere',
    stage: '1. Coverage & Non-POSH Route Check',
    label: 'Confirm establishment headcount (10+ vs <10, 50+ for crèche), Central vs State sphere, and whether ESI or Service Rules apply.',
    hint: 'Do not guess coverage from job title alone; check payslip ESI deductions and establishment sphere.',
  },
  {
    id: 'chk-non-posh-separation',
    stage: '1. Coverage & Non-POSH Route Check',
    label: 'Keep maternity benefit/compliance issues separate from any POSH sexual-harassment complaint.',
    hint: 'Route maternity claims to HR / Inspector-cum-Facilitator / ESIC / CAT; route sexual harassment strictly to POSH IC / LC / SHe-Box.',
  },
  {
    id: 'chk-work-or-contrib-days',
    stage: '2. Eligibility, Service Days & Notice Timing',
    label: 'Count actual days worked in the past 12 months (80-day Ch. VI reference) OR verify 70-day ESI contribution periods (Apr–Sep / Oct–Mar).',
    hint: 'Check Sec. 61 continuity if your workplace recently crossed into ESI coverage.',
  },
  {
    id: 'chk-wage-split-rule',
    stage: '2. Eligibility, Service Days & Notice Timing',
    label: 'Check payslip Basic + DA vs excluded allowances (post-21 Nov 2025 Sec. 2(88) 50% cap rule) without entering bank/PAN data here.',
    hint: 'If excluded allowances exceed 50% of total pay, verify add-back calculations with HR or Labour Authority.',
  },
  {
    id: 'chk-rule-changes',
    stage: '2. Eligibility, Service Days & Notice Timing',
    label: 'Check current 2026 Rules vs legacy forms (Form XI & Form X under Central Rules 2026 vs State transitioning forms).',
    hint: 'Check Rule 37 crèche / ₹500/month allowance applicability in your jurisdiction.',
  },
  {
    id: 'chk-written-notice',
    stage: '3. Application & Employer-Compliance Prep',
    label: 'Prepare dated written claim notice (Form XI / CCS leave form / ESIC IP claim) with expected absence dates and nominee details.',
    hint: 'Keep a time-stamped email/receipt on your personal email/device; prior-notice delay does not forfeit Ch. VI entitlement (Sec. 62(6)).',
  },
  {
    id: 'chk-medical-proof',
    stage: '3. Application & Employer-Compliance Prep',
    label: 'Arrange official medical/pregnancy/delivery/miscarriage certificate (Form X / ESIC certificate / CGHS certificate) offline.',
    hint: 'Never upload clinical diagnoses, hospital UHID/MRN, or Aadhaar scans into unverified tools.',
  },
  {
    id: 'chk-medical-bonus-creche',
    stage: '3. Application & Employer-Compliance Prep',
    label: 'Confirm whether employer provides free pre/post-natal care or owes the ₹3,500 medical bonus (or ₹7,500 ESIC confinement expense) plus 50+ crèche / WFH options.',
    hint: 'Ask HR in writing for crèche location/allowance and post-leave nursing-break schedule (2 breaks/day up to 15 months).',
  },
  {
    id: 'chk-48hr-payment-check',
    stage: '4. Payment Verification & Escalation Records',
    label: 'Track pre-delivery advance payment and confirm post-delivery balance arrives within 48 hours of submitting delivery proof (Sec. 62).',
    hint: 'Retain dated acknowledgement receipts and payslip variance notes privately.',
  },
  {
    id: 'chk-dismissal-protection',
    stage: '4. Payment Verification & Escalation Records',
    label: 'Preserve any warning, role-change, or termination notice issued during pregnancy/leave in your personal backup (Sec. 68 protection).',
    hint: 'Note the 60-day appeal window if misconduct deprivation is alleged (Sec. 68(2)).',
  },
  {
    id: 'chk-authority-route',
    stage: '4. Payment Verification & Escalation Records',
    label: 'Identify your exact grievance route (Inspector-cum-Facilitator / SAMADHAN, ESIC Branch / EI Court, or HoD / CPGRAMS / CAT) and 30-day appeal deadline.',
    hint: 'Note docket/diary numbers privately; call NALSA 15100 for free legal aid if contested.',
  },
  {
    id: 'chk-personal-device-safety',
    stage: '4. Payment Verification & Escalation Records',
    label: 'Keep all drafts, medical proofs, and complaint dockets on a personal device/network (not employer hardware or company email).',
    hint: 'Clear local browser notes if using a shared computer.',
  },
]);

export const REQUEST_TEMPLATE_MODES = Object.freeze([
  {
    id: 'initial_leave_and_bonus',
    label: 'Initial Maternity Leave, Nominee Notice & Medical Bonus Request (Form XI / Form X Track)',
    summary:
      'Requests written confirmation of maternity leave dates, pre-delivery advance payout, post-delivery 48-hour settlement, and ₹3,500 medical bonus (if free care not provided) or ESIC coordination.',
  },
  {
    id: 'return_nursing_creche_wfh',
    label: 'Return-to-Work Nursing Breaks, Crèche Access / Allowance & WFH Mutual-Agreement Request',
    summary:
      'Requests written confirmation of 2 daily nursing breaks (until 15 months), crèche access / allowance (for 50+ employee establishments), and optional mutual-agreement WFH discussion under Sec. 60(5).',
  },
  {
    id: 'miscarriage_tubectomy_illness',
    label: 'Miscarriage / MTP / Tubectomy / Pregnancy-Illness Leave & Medical Proof Submission',
    summary:
      'Submits request for statutory paid leave (6 weeks miscarriage/MTP, 2 weeks tubectomy, up to 1 month illness extension, or 45/60 days under CCS rules) with medical certificate attached offline.',
  },
  {
    id: 'delay_shortpay_compliance_query',
    label: 'Written Clarification Request on Delayed/Short-Paid Benefit or Adverse Service Change',
    summary:
      'Requests written reasons, wage-calculation breakdown (Sec. 2(88) vs legacy), and immediate rectification timeline before approaching Inspector-cum-Facilitator / ESIC / Service Authority.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-coss-2020',
    title: 'Code on Social Security, 2020 (Act No. 36 of 2020 — Chapter VI Secs. 59–72, Chapter IV ESIC, Sec. 2(88))',
    authority: 'Ministry of Law and Justice / Ministry of Labour and Employment, Govt of India',
    jurisdiction: 'All India (enforced effective 21 November 2025)',
    publishedOrEffectiveDate: '2025-11-21',
    lastVerifiedDate: '2026-12-27',
    url: 'https://www.indiacode.nic.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Primary Central statute governing maternity benefit (Secs. 59–72), ESIC (Secs. 28–52), Sec. 61 continuity, and Sec. 2(88) 50% allowance cap on wages.',
  },
  {
    id: 'src-ss-central-rules-2026',
    title: 'Social Security (Central) Rules, 2026 (G.S.R. 344(E) dated 8 May 2026; Draft G.S.R. 935(E))',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'Central Sphere establishments & Central Rules framework (Rules 35–40, Forms X & XI)',
    publishedOrEffectiveDate: '2026-05-08',
    lastVerifiedDate: '2026-12-27',
    url: 'https://egazette.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Notifies Form X (Medical Certificate), Form XI (Notice of Claim & Nomination), Rule 36 nursing-break duration, Rule 37 crèche / ₹500 allowance, Rule 38 gross misconduct, and Rules 39–40 complaints.',
  },
  {
    id: 'src-mb-act-1961-2017',
    title: 'Maternity Benefit Act, 1961 & Maternity Benefit (Amendment) Act, 2017 (Legacy Cross-Reference)',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'India (pre-21 Nov 2025 claims & transitioning State rules reference)',
    publishedOrEffectiveDate: '2017-03-28',
    lastVerifiedDate: '2026-12-27',
    url: 'https://labour.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Read alongside Code on Social Security Chapter VI for pre-21 Nov 2025 periods and State rules still transitioning from legacy Forms A–E.',
  },
  {
    id: 'src-esic-note',
    title: 'Employees’ State Insurance Corporation (ESIC) — Maternity Benefit & Confinement Expenses',
    authority: 'Employees’ State Insurance Corporation (ESIC), MoLE',
    jurisdiction: 'ESI-covered establishments & insured employees nationwide',
    publishedOrEffectiveDate: '2025-01-01',
    lastVerifiedDate: '2026-12-27',
    url: 'https://www.esic.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Confirms 70-day contributory rule across 2 consecutive contribution periods, 26/12-week cash payouts, ₹7,500 confinement expenses, and Branch/EI Court route.',
  },
  {
    id: 'src-dopt-ccs',
    title: 'Central Civil Services (Leave) Rules, 1972 (Rules 43, 43-B Adoption, 43-C Child Care Leave)',
    authority: 'Department of Personnel and Training (DoPT), Government of India',
    jurisdiction: 'Central Government civil posts (separate from private-sector / State Govt / PSU rules)',
    publishedOrEffectiveDate: '2023-10-18',
    lastVerifiedDate: '2026-12-27',
    url: 'https://dopt.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Governs 180-day maternity leave, 180-day adoption leave (child <1 yr), 45-day miscarriage leave, and 730-day CCL for covered Central Govt employees.',
  },
  {
    id: 'src-dopt-surrogacy-2024',
    title: 'CCS (Leave) Amendment Rules, 2024 — Surrogacy Maternity & Paternity Leave (Rule 43-AA)',
    authority: 'Department of Personnel and Training (DoPT) / PIB',
    jurisdiction: 'Central Government civil services',
    publishedOrEffectiveDate: '2024-06-18',
    lastVerifiedDate: '2026-12-27',
    url: 'https://www.pib.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Grants 180 days maternity leave to both surrogate and commissioning Central Govt mothers (<2 surviving children) and 15 days commissioning paternity leave.',
  },
  {
    id: 'src-dopt-stillbirth-2022',
    title: 'DoPT Special Maternity Leave (60 Days) for Stillbirth / Early Infant Death OM',
    authority: 'Department of Personnel and Training (DoPT)',
    jurisdiction: 'Central Government civil services',
    publishedOrEffectiveDate: '2022-09-02',
    lastVerifiedDate: '2026-12-27',
    url: 'https://dopt.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Allows 60 days Special Maternity Leave in case of stillbirth or death of a child soon after birth (within 28 days).',
  },
  {
    id: 'src-samadhan',
    title: 'SAMADHAN Portal — Central Sphere Labour Disputes & Inspector-cum-Facilitator Claims',
    authority: 'Chief Labour Commissioner (Central), MoLE',
    jurisdiction: 'Central Sphere establishments nationwide',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://samadhan.labour.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Official portal to initiate Central Sphere workplace/maternity compliance disputes before Regional/Assistant Labour Commissioners (Central).',
  },
  {
    id: 'src-clc-states',
    title: 'Chief Labour Commissioner (Central) — State Labour Departments Directory',
    authority: 'Chief Labour Commissioner (Central), MoLE',
    jurisdiction: 'All States and Union Territories',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://clc.gov.in/state-labour-departments/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Authoritative directory for locating State Labour Commissionerates and State-sphere Inspector-cum-Facilitator offices.',
  },
  {
    id: 'src-pmmvy',
    title: 'Pradhan Mantri Matru Vandana Yojana (PMMVY) & Mission Shakti',
    authority: 'Ministry of Women and Child Development (MWCD)',
    jurisdiction: 'All India (State/UT-administered; check Telangana/Odisha variations directly)',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://pmmvy.wcd.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Public maternity assistance scheme for unorganised/non-salaried eligible beneficiaries; distinct from employer-funded Ch. VI leave.',
  },
  {
    id: 'src-nhm-jsy',
    title: 'Janani Suraksha Yojana (JSY) — National Health Mission',
    authority: 'Ministry of Health and Family Welfare (MoHFW)',
    jurisdiction: 'All India (public health facilities)',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://nhm.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Public health cash assistance for institutional delivery; check current State/district instructions directly.',
  },
  {
    id: 'src-eshram',
    title: 'e-Shram National Database & Grievance Portal (Unorganised & Gig Workers)',
    authority: 'Ministry of Labour and Employment, Govt of India',
    jurisdiction: 'All India (unorganised, gig, platform & migrant workers)',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://eshram.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Check notified Chapter IX unorganised/gig welfare scheme rollouts; registration does not itself create employer-paid Ch. VI leave.',
  },
  {
    id: 'src-shebox',
    title: 'SHe-Box Portal — POSH Act Workplace Sexual Harassment Only (Separate Track)',
    authority: 'Ministry of Women and Child Development (MWCD)',
    jurisdiction: 'All India (Private, Public & Unorganised workplaces — sexual harassment ONLY)',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://shebox.wcd.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Use ONLY for workplace sexual harassment under POSH Act, 2013 (IC / District LC). Do NOT use for standalone maternity-benefit denials.',
  },
  {
    id: 'src-nalsa',
    title: 'NALSA Free Legal Aid Helpline (15100) & Legal Services Portal',
    authority: 'National Legal Services Authority (NALSA)',
    jurisdiction: 'All India',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://nalsa.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Free legal advice and representation for contested dismissal, EI Court petitions, Labour Authority proceedings, or dual POSH + maternity disputes.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    jurisdiction: 'Central Ministries, Central PSUs, ESIC & Central Govt Departments',
    publishedOrEffectiveDate: null,
    lastVerifiedDate: '2026-12-27',
    url: 'https://pgportal.gov.in/',
    provenanceType: PROVENANCE_TYPES.OFFICIAL_SOURCE,
    note: 'Secondary escalation route for Central Govt service grievances and ESIC/Labour administrative delays.',
  },
]);

export const ILLUSTRATIVE_DEMO_SCENARIOS = Object.freeze([
  {
    id: 'demo-it-50plus-creche',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    title: '[Illustrative Demo] Private IT Firm (120 Staff, Non-ESI) — Form XI Notice & Crèche / WFH Request',
    employerCategoryId: 'covered_private_non_esi',
    jurisdictionId: 'karnataka',
    scenarioKey: 'rule-first-two-children',
    requestModeId: 'initial_leave_and_bonus',
    summary:
      'Invented example: Employee above ESI wage ceiling in a 120-person Bengaluru software office prepares Form XI notice + offline Form X medical proof, checks Sec. 2(88) 50% allowance cap on payslips, and asks HR about Sec. 67 crèche access/allowance and post-leave WFH.',
  },
  {
    id: 'demo-factory-esi-transition',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    title: '[Illustrative Demo] Factory Worker in Newly ESI-Covered Unit — Sec. 61 Continuity Check',
    employerCategoryId: 'esi_covered_or_transition',
    jurisdictionId: 'maharashtra',
    scenarioKey: 'rule-first-two-children',
    requestModeId: 'delay_shortpay_compliance_query',
    summary:
      'Invented example: Manufacturing employee whose unit recently entered ESI coverage checks whether 70 contributory days in 2 contribution periods are complete; if not yet vested, Sec. 61 points to employer Chapter VI continuity.',
  },
  {
    id: 'demo-central-govt-surrogacy',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    title: '[Illustrative Demo] Central Govt Civil Servant — Adoption (<1 yr) / Surrogacy Rule 43-AA Check',
    employerCategoryId: 'central_government_civil',
    jurisdictionId: 'central_sphere',
    scenarioKey: 'rule-commissioning-surrogacy',
    requestModeId: 'initial_leave_and_bonus',
    summary:
      'Invented example: Central Ministry employee compares DoPT CCS Rule 43-AA (180 days surrogacy leave) & Rule 43-B (180 days adoption <1 yr) against private-sector Ch. VI (12 weeks / <3 months), preparing a departmental leave note.',
  },
  {
    id: 'demo-micro-posh-separation',
    provenanceType: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    title: '[Illustrative Demo] 7-Employee Clinic — Separating Maternity Welfare from POSH Local Committee',
    employerCategoryId: 'micro_establishment',
    jurisdictionId: 'delhi',
    scenarioKey: 'rule-first-two-children',
    requestModeId: 'delay_shortpay_compliance_query',
    summary:
      'Invented example: Worker at a 7-person clinic verifies whether headcount ever hit 10+ (or check PMMVY/JSY) for maternity support, and keeps any concurrent sexual-harassment complaint strictly on the separate District Local Committee / SHe-Box track.',
  },
]);
