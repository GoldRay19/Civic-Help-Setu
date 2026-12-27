/**
 * @file catalog.js
 * @description Verified statutory route data, forum jurisdiction matrix, document preparation
 * categories, neutral checklist items, safety/coercion notice, non-prediction guardrails,
 * and official Indian legal-aid/authority links for Issue #3303:
 * Family Maintenance Application Route and Document Preparation Explainer.
 *
 * Strictly educational and preparation-focused:
 * - Does NOT predict maintenance amounts, income percentages, or legal outcomes.
 * - Does NOT submit applications or determine individual statutory eligibility.
 * - All external URLs are strict HTTPS on verified Indian government/authority domains.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-27';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const MISSING_FIELD_LABEL = 'Not specified — confirm directly with DLSA / counsel';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'nalsa.gov.in',
  'scourtapp.nic.in',
  'tele-law.in',
  'www.tele-law.in',
  'sclsc.gov.in',
  'ecourts.gov.in',
  'services.ecourts.gov.in',
  'districts.ecourts.gov.in',
  'indiacode.nic.in',
  'www.indiacode.nic.in',
  'upload.indiacode.nic.in',
  'socialjustice.gov.in',
  'wcd.gov.in',
  'www.wcd.gov.in',
  'wcd.nic.in',
  '112.gov.in',
  'cybercrime.gov.in',
]);

export const URGENT_SAFETY_NOTICE = Object.freeze({
  heading: 'SAFETY NOTICE: COERCION, THREATS, OR URGENT PROTECTION NEEDS',
  summary:
    'If you or a child or older parent face physical violence, threats, intimidation, document confiscation, forced eviction, or coercive control, prioritise immediate safety over routine paperwork. Do not wait for a maintenance hearing date to seek urgent protection.',
  guidancePoints: [
    'Use a trusted phone or computer, or private browsing mode, and clear local browser drafts if someone monitors your device.',
    'Maintenance applications can run alongside urgent protection steps: police emergency response (112), Protection Officers / One Stop Centres (181) for Domestic Violence Act Section 18 Protection Orders and Section 19 Residence Orders, Childline (1098), or Elderline (14567).',
    'If original identity, marriage, or bank records are locked away or withheld by another person, note that safely offline and ask a legal-aid lawyer or Protection Officer about seeking certified copies or court production orders.',
  ],
  helplines: [
    { label: 'Emergency Response (Police / Fire / Medical)', number: '112', telHref: 'tel:112' },
    { label: 'Women Helpline (24x7 / One Stop Centre Sakhi)', number: '181', telHref: 'tel:181' },
    { label: 'Childline Emergency Care & Protection', number: '1098', telHref: 'tel:1098' },
    { label: 'Elderline (Senior Citizens Helpline)', number: '14567', telHref: 'tel:14567' },
    { label: 'NALSA Free Legal Aid Helpline', number: '15100', telHref: 'tel:15100' },
    { label: 'National Cyber Crime Helpline (Digital / Financial Abuse)', number: '1930', telHref: 'tel:1930' },
  ],
});

export const NO_PREDICTION_GUARDRAIL = Object.freeze({
  heading: 'NO AMOUNT OR OUTCOME PREDICTION · NOT LEGAL ADVICE OR AN OFFICIAL FILING PORTAL',
  body:
    'This explainer distinguishes statutory routes, competent forums, documents to ask about, and official legal-aid links. It does NOT calculate or predict rupee maintenance amounts, income percentages, interim awards, or case outcomes—because Indian courts and tribunals decide maintenance case-by-case after examining verified disclosures, reasonable needs, earning capacity, dependants, and applicable law. Confirm all filing steps and timelines with a qualified advocate or District Legal Services Authority (DLSA).',
});

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_PORTAL: 'official_portal',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const CLAIMANT_ROLES = Object.freeze([
  {
    id: 'spouse_wife',
    label: 'Spouse (Wife)',
    shortNote: 'Can explore secular BNSS Sec. 144, DV Act Sec. 20 (if domestic violence applies), or personal-law civil routes.',
  },
  {
    id: 'spouse_husband',
    label: 'Spouse (Husband unable to support self)',
    shortNote: 'May ask counsel about ancillary maintenance under HMA Sec. 24/25 or Parsi/other applicable personal-law provisions (not BNSS Sec. 144).',
  },
  {
    id: 'child_minor_dependent',
    label: 'Minor Child or Dependent Major Child',
    shortNote: 'Claimed through parent/guardian under BNSS Sec. 144, DV Act Sec. 20(1)(d), or civil personal law (e.g., HAMA Sec. 20 / HMA Sec. 26).',
  },
  {
    id: 'parent_senior',
    label: 'Parent / Senior Citizen (60+ years)',
    shortNote: 'May compare MWPSC Act 2007 (SDM Maintenance Tribunal) vs BNSS Sec. 144 vs HAMA Sec. 20—noting Section 12 anti-duplication election.',
  },
  {
    id: 'parent_under_60',
    label: 'Parent (Under 60 years, unable to maintain self)',
    shortNote: 'Biological/adoptive/step-parent may ask about MWPSC Act 2007 (covers parents irrespective of 60+ threshold) or BNSS Sec. 144.',
  },
  {
    id: 'mixed_household',
    label: 'Combined Claim (e.g., Spouse + Children, or Multi-Route Overlap)',
    shortNote: 'Requires careful coordination and mandatory prior-proceeding disclosure (Affidavit of Assets & Liabilities).',
  },
]);

export const PERSONAL_LAW_CONTEXTS = Object.freeze([
  { id: 'secular_any', label: 'Any / Secular Route Comparison (Religion-Neutral Focus)' },
  { id: 'hindu_buddhist_sikh_jain', label: 'Hindu / Buddhist / Sikh / Jain Marriage or Family Law' },
  { id: 'special_marriage_act', label: 'Special Marriage Act, 1954 (Civil / Inter-faith Registered Marriage)' },
  { id: 'muslim', label: 'Muslim Personal Law / Muslim Women (Protection of Rights on Divorce) Act, 1986' },
  { id: 'christian', label: 'Christian Marriage / Indian Divorce Act, 1869' },
  { id: 'parsi', label: 'Parsi Marriage and Divorce Act, 1936' },
]);

export const CASE_POSTURES = Object.freeze([
  {
    id: 'standalone_maintenance',
    label: 'Standalone Maintenance (No Divorce or Matrimonial Suit Pending)',
  },
  {
    id: 'ancillary_matrimonial',
    label: 'Matrimonial Case Already Pending or Planned (Divorce, Separation, Nullity, RCR)',
  },
  {
    id: 'domestic_violence_safety',
    label: 'Domestic Abuse, Coercion, Financial Control, or Residence / Protection Needed',
  },
  {
    id: 'property_transfer_neglect',
    label: 'Parent / Senior Citizen Neglect or Conditional Gift / Property Transfer Dispute',
  },
]);

export const FORUM_PRESENCE_OPTIONS = Object.freeze([
  {
    id: 'family_court_exists',
    label: 'District Has a Notified Family Court',
  },
  {
    id: 'no_family_court_or_unsure',
    label: 'No Family Court in Area / Rural Sub-Division / Unsure',
  },
]);

export const COERCION_RISK_OPTIONS = Object.freeze([
  { id: 'none_reported', label: 'No immediate threats or coercion reported' },
  {
    id: 'financial_coercion_or_threats',
    label: 'Verbal threats, intimidation, or document/money withholding',
  },
  {
    id: 'immediate_danger_or_eviction',
    label: 'Immediate physical danger, violence, or threat of forced eviction',
  },
]);

export const EXISTING_PROCEEDING_OPTIONS = Object.freeze([
  { id: 'none', label: 'No known prior or pending maintenance case' },
  { id: 'prior_order_or_pending', label: 'Another maintenance, DV, or divorce case is pending or decided' },
  { id: 'unsure', label: 'Unsure whether another case or order exists' },
]);

export const STATUTORY_ROUTES = Object.freeze([
  {
    id: 'bnss_144',
    title: 'Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS) — Section 144',
    formerReference: 'Replaces Code of Criminal Procedure, 1973 (CrPC) — Section 125 (effective 1 July 2024 for fresh proceedings)',
    applicableClaimants: ['Wife unable to maintain herself', 'Minor child (legitimate or illegitimate)', 'Major child unable to maintain self due to physical or mental abnormality/injury (excluding married daughter)', 'Father or mother unable to maintain themselves'],
    religionScope: 'Secular — applies regardless of religion or personal law.',
    primaryForumWithFamilyCourt: 'Family Court (Section 7(2)(a) of the Family Courts Act, 1984 vests BNSS Sec. 144 / CrPC 125 jurisdiction exclusively in Family Courts where established).',
    fallbackForumWithoutFamilyCourt: 'Court of the Judicial Magistrate of the First Class (JMFC) where no Family Court is notified.',
    territorialJurisdictionNote:
      'Under BNSS Section 145 (former CrPC Section 126), proceedings against a person may be taken in any district where the respondent is, or where the respondent or wife resides, or where the respondent last resided with the wife (or mother of an illegitimate child). For parents claiming against children, confirm territorial venue rules with DLSA counsel.',
    natureOfRelief:
      'Summary statutory maintenance, interim maintenance during pendency, expenses of proceedings, alteration on change in circumstances (BNSS Sec. 146), and enforcement/recovery (BNSS Sec. 144(3) / Sec. 147).',
    overlapAndLimitations:
      'If a parent applies under the MWPSC Act, 2007, Section 12 of that Act bars simultaneously claiming maintenance under BNSS Section 144 / CrPC 125. For spouses/children, disclose any overlapping civil or DV Act maintenance orders so courts apply set-off/adjustment rules under Supreme Court Rajnesh v. Neha guidelines.',
    documentsToAskAbout: [
      'Marriage proof or relationship proof (marriage certificate, photographs/invitation, birth certificate for child, parent-child ID linkage).',
      'Residence proof within the territorial jurisdiction of the Family Court or JMFC.',
      'Basic expense records (rent/utilities, groceries, school fees, medical prescriptions/bills kept offline).',
      'Details known to you regarding the respondent’s occupation/income and your own income/bank/tax records for the Affidavit of Assets & Liabilities.',
      'Copies of any earlier court orders, pending petitions, or mediation records.',
    ],
    questionsForAuthority: [
      'Does a notified Family Court exercise BNSS Section 144 jurisdiction for my taluk/district, or should the filing go to the JMFC?',
      'Which Affidavit of Assets and Liabilities format applies (Rajnesh v. Neha enclosure), and which income/expense records should I bring to the first consultation?',
      'If an earlier CrPC Section 125 order or petition exists from before 1 July 2024, should enforcement/modification proceed under the transition rules?',
    ],
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Central Acts Repository (BNSS 2023 / Family Courts Act 1984)',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'pwdva_20',
    title: 'Protection of Women from Domestic Violence Act, 2005 (PWDVA) — Sections 12, 20 & 23',
    formerReference: 'Standalone civil-remedy statute (paired with Sec. 18 Protection, Sec. 19 Residence, Sec. 21 Custody, Sec. 22 Compensation)',
    applicableClaimants: ['Aggrieved woman in a domestic relationship (marriage, blood/consanguinity, adoption, joint family, or relationship in the nature of marriage)', 'Children in her custody or care'],
    religionScope: 'Secular — applies to all women in qualifying domestic relationships in India.',
    primaryForumWithFamilyCourt: 'Judicial Magistrate First Class (JMFC) / Metropolitan Magistrate (Section 27); OR any Family Court / Civil Court where another legal proceeding is already pending under Section 26.',
    fallbackForumWithoutFamilyCourt: 'Judicial Magistrate First Class (JMFC) having local jurisdiction where the aggrieved person permanently or temporarily resides or carries on business, where the respondent resides/works, or where the cause of action arose.',
    territorialJurisdictionNote:
      'Section 27 grants flexible territorial jurisdiction at the aggrieved woman’s permanent or temporary residence, place of employment/business, respondent’s residence/business, or place of cause of action. Support may also begin through a Protection Officer (PO), Service Provider, or One Stop Centre (Sakhi).',
    natureOfRelief:
      'Monetary relief (Section 20) covering expenses and losses—including maintenance for the woman and her children in addition to or independent of BNSS Section 144 / CrPC 125—plus urgent interim/ex parte orders (Section 23), residence protection against dispossession (Section 19), and protection orders (Section 18).',
    overlapAndLimitations:
      'Any maintenance granted under Section 20(1)(d) must be disclosed in other maintenance proceedings (and vice versa) under Rajnesh v. Neha so amounts are adjusted rather than duplicated. Ask a Protection Officer or DLSA counsel whether filing separately before the JMFC or invoking Section 26 in an existing Family Court matter is appropriate.',
    documentsToAskAbout: [
      'Domestic Incident Report (DIR) prepared with a Protection Officer or registered Service Provider (ask PO whether an application under Sec. 12 can also be filed directly).',
      'Proof of domestic relationship and shared household (marriage/residence documents, utility/ration/school records).',
      'Safe chronological log of incidents, threats, financial deprivation, or lock-outs (dates, medical MLC/prescription notes if any, police GD/FIR number if reported).',
      'Expense and income records for interim monetary relief and Affidavit of Assets & Liabilities.',
    ],
    questionsForAuthority: [
      'Who is the notified Protection Officer for my area, and how can a One Stop Centre (181) help prepare a Domestic Incident Report safely?',
      'Should urgent Section 18 protection and Section 19 residence relief be sought immediately alongside Section 20/23 interim monetary relief?',
      'Because a Family Court case is or is not pending, should the DV claim be filed before the JMFC (Sec. 27) or sought under Section 26?',
    ],
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Protection of Women from Domestic Violence Act, 2005',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'mwpsc_2007',
    title: 'Maintenance and Welfare of Parents and Senior Citizens Act, 2007 — Sections 4, 5, 9 & 23',
    formerReference: 'Central Act 56 of 2007 (implemented with State Rules & Notified Maintenance Tribunals)',
    applicableClaimants: ['Parents (father or mother—biological, adoptive, or step-parent—regardless of whether aged 60+)', 'Senior citizens (Indian citizens aged 60 years or above) unable to maintain themselves from own earning or property'],
    religionScope: 'Secular — applies to all parents and senior citizens across India.',
    primaryForumWithFamilyCourt: 'Maintenance Tribunal presided over by the Sub-Divisional Officer / Sub-Divisional Magistrate (SDO/SDM) under Section 7 (NOT a Family Court).',
    fallbackForumWithoutFamilyCourt: 'Maintenance Tribunal (SDO/SDM office) in the sub-division/district where the parent/senior citizen resides or last resided, or where the child/relative resides (Section 6); Appellate Tribunal is the District Magistrate / Collector (Section 15).',
    territorialJurisdictionNote:
      'Applications under Section 5 can be made to the Tribunal in any district where the parent/senior citizen resides or last resided, or where the child/relative resides. State governments notify Tribunal offices, Conciliation Officers, and state-specific rules.',
    natureOfRelief:
      'Summary maintenance order against adult children (or legal heirs in possession of/likely to inherit property for childless senior citizens), Conciliation Officer referral (Sec. 6(6)), 90-day statutory disposal timeframe target (Sec. 5(4), extendable by 30 days), and Section 23 declaration rendering certain conditional property/gift transfers void if basic amenities and physical needs are refused.',
    overlapAndLimitations:
      'CRITICAL ELECTION RULE (Section 12): A parent entitled to maintenance under both MWPSC Act and CrPC 125 / BNSS 144 may claim under EITHER Act, not both simultaneously. Also note Section 17 restricts legal practitioner representation before the Tribunal (subject to statutory/judicial rules and legal aid availability—confirm directly with the Tribunal/DLSA). Statutory wording in Section 9(2) refers to a maximum ceiling and state rules vary—never assume an amount without verifying current state rules.',
    documentsToAskAbout: [
      'Age and identity proof of the parent/senior citizen (for 60+ senior citizen status, or parent-child relationship proof if under 60).',
      'Proof of residence within the sub-division of the SDM/SDO Maintenance Tribunal.',
      'Details of own pension, savings, or property income (or lack thereof) and basic monthly medical/living needs.',
      'If claiming Section 23 relief: copy of the registered gift deed / settlement / transfer deed executed after commencement of the Act and details of refusal of care.',
      'Names and service addresses of adult children (or relevant relatives for childless senior citizens).',
    ],
    questionsForAuthority: [
      'Which office serves as the notified Maintenance Tribunal (SDM/SDO) and Maintenance Officer for my sub-division under State Rules?',
      'How does Section 12 election affect choosing between the SDM Maintenance Tribunal and BNSS Section 144?',
      'What are the current rules on representation (Section 17), Conciliation Officer referral, and whether a registered transfer deed qualifies under Section 23?',
    ],
    sourceUrl: 'https://www.indiacode.nic.in/handle/123456789/2009',
    sourceLabel: 'India Code — Maintenance and Welfare of Parents and Senior Citizens Act, 2007',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'hma_24_25',
    title: 'Hindu Marriage Act, 1955 (HMA) — Sections 24, 25 & 26',
    formerReference: 'Ancillary matrimonial maintenance route (Hindus, Buddhists, Sikhs, Jains)',
    applicableClaimants: ['Either spouse (wife OR husband) having no independent income sufficient for support and necessary expenses—only when an HMA matrimonial petition is pending or decreed', 'Minor children (custody, maintenance & education orders under Section 26 within HMA proceedings)'],
    religionScope: 'Applies to marriages governed by the Hindu Marriage Act, 1955 (Hindus, Buddhists, Sikhs, Jains).',
    primaryForumWithFamilyCourt: 'Family Court hearing the underlying HMA petition (restitution of conjugal rights, judicial separation, nullity, or divorce).',
    fallbackForumWithoutFamilyCourt: 'District Court / Principal Civil Court of Original Jurisdiction where the HMA matrimonial suit is pending or decided.',
    territorialJurisdictionNote:
      'Filed within the same court holding jurisdiction over the substantive HMA matrimonial proceeding (Section 19 HMA venue rules: place of marriage, respondent residence, last resided together, or petitioner residence in specified cases).',
    natureOfRelief:
      'Section 24 provides temporary maintenance pendente lite and litigation expenses during the matrimonial case. Section 25 provides permanent alimony and maintenance at or after the passing of a decree (subject to statutory conditions and modification).',
    overlapAndLimitations:
      'Cannot be filed as an independent standalone claim if no HMA matrimonial case has been filed. If a spouse also has a BNSS Sec. 144 or DV Act Sec. 20 claim, all orders must be disclosed so the courts adjust overlapping maintenance.',
    documentsToAskAbout: [
      'Pending or decreed HMA petition number, filing date, and court details.',
      'Marriage proof and basic timeline of marriage/separation.',
      'Affidavit of Assets and Liabilities with income/bank/tax/expense disclosures as directed by the Family Court.',
      'Receipts for interim legal expenses and child education/medical expenses if Section 26 is invoked.',
    ],
    questionsForAuthority: [
      'Since an HMA petition is pending/decided, should interim maintenance be requested via a Section 24 application in that same proceeding?',
      'Which Affidavit of Assets & Liabilities annexures are required by this Family Court?',
      'If urgent protection or residence relief is also needed, how does Section 26 of the DV Act interact with this Family Court case?',
    ],
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Hindu Marriage Act, 1955',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'hama_18_20',
    title: 'Hindu Adoptions and Maintenance Act, 1956 (HAMA) — Sections 18, 19 & 20',
    formerReference: 'Standalone civil maintenance statute (Hindus, Buddhists, Sikhs, Jains)',
    applicableClaimants: ['Hindu wife seeking standalone maintenance without filing for divorce (Sec. 18 on statutory grounds)', 'Widowed daughter-in-law unable to maintain herself (Sec. 19, subject to statutory conditions)', 'Legitimate/illegitimate minor children, unmarried adult daughter unable to maintain self, and aged or infirm parents unable to maintain self (Sec. 20)'],
    religionScope: 'Applies to Hindus, Buddhists, Sikhs, and Jains as defined in HAMA.',
    primaryForumWithFamilyCourt: 'Family Court (Family Courts Act Section 7(1)(f) covers suits or proceedings for maintenance).',
    fallbackForumWithoutFamilyCourt: 'Competent Civil Court / District Court where no Family Court is established.',
    territorialJurisdictionNote:
      'Governed by Code of Civil Procedure (CPC) territorial rules and Family Courts Act jurisdiction—confirm correct civil/family court venue and court-fee exemptions (including DLSA legal aid fee-waiver rules) with an advocate.',
    natureOfRelief:
      'Full civil maintenance adjudication without requiring divorce/separation proceedings; notably covers an unmarried major daughter unable to maintain herself out of her own earnings or property (Section 20(3)) and widowed daughter-in-law under Section 19 conditions.',
    overlapAndLimitations:
      'Civil suits follow civil pleadings and evidence rather than summary criminal procedure under BNSS Sec. 144. Ask counsel whether HAMA, BNSS Sec. 144, or MWPSC Act (for parents) is more suitable—and disclose any parallel case.',
    documentsToAskAbout: [
      'Marriage proof, birth/parentage records, or widowhood/estate records (for Section 19 claims).',
      'Records showing grounds under Section 18 (for wife) or inability of unmarried daughter / aged parent to self-maintain (Section 20).',
      'Income, property, and monthly living/medical/educational expense details for Affidavit of Assets & Liabilities.',
    ],
    questionsForAuthority: [
      'Would a standalone civil proceeding under HAMA (e.g., for an unmarried major daughter under Sec. 20(3) or wife under Sec. 18) or summary BNSS Sec. 144 better fit my situation?',
      'Are court-fee exemptions or DLSA legal-aid counsel available for a Family Court civil maintenance petition?',
    ],
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Hindu Adoptions and Maintenance Act, 1956',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'sma_personal_civil',
    title: 'Special Marriage Act, 1954 (Secs. 36–37) & Other Personal-Law Maintenance Routes',
    formerReference: 'Covers Special Marriage Act, Indian Divorce Act 1869 (Secs. 36–37), Parsi Act 1936 (Secs. 39–40), and MWPRD Act 1986',
    applicableClaimants: ['Wife in a marriage registered under Special Marriage Act, 1954 (Secs. 36–37 ancillary to SMA suit)', 'Christian wife under Indian Divorce Act, 1869 (Secs. 36–37)', 'Parsi spouse under Parsi Marriage & Divorce Act, 1936 (Secs. 39–40)', 'Divorced Muslim woman under Muslim Women (Protection of Rights on Divorce) Act, 1986 (alongside secular BNSS Sec. 144 option clarified by Supreme Court)'],
    religionScope: 'Civil registered / inter-faith marriages (SMA) and community-specific personal laws.',
    primaryForumWithFamilyCourt: 'Family Court (for SMA, Christian, and Parsi matrimonial proceedings where Family Court exists; Parsi Chief/District Matrimonial Court where applicable).',
    fallbackForumWithoutFamilyCourt: 'District Court (for SMA and Indian Divorce Act); Judicial Magistrate First Class (JMFC) for applications under MWPRD Act, 1986.',
    territorialJurisdictionNote:
      'Ancillary civil claims follow the court hearing the matrimonial petition; standalone secular claims remain available under BNSS Section 144 (including for divorced Muslim women per Supreme Court constitutional rulings—verify specifics with DLSA counsel).',
    natureOfRelief:
      'Alimony pendente lite and litigation expenses during matrimonial suits, permanent alimony upon decree, or statutory iddat/reasonable & fair provision orders.',
    overlapAndLimitations:
      'Note statutory variations across acts (for example, SMA Secs. 36–37 apply to the wife whereas HMA Secs. 24–25 and Parsi Act Secs. 39–40 cover either spouse). Confirm exact statutory applicability and whether BNSS Sec. 144 or DV Act Sec. 20 offers broader interim or standalone relief.',
    documentsToAskAbout: [
      'Special Marriage Act certificate / church marriage certificate / nikahnama / Parsi marriage certificate.',
      'Any divorce decree, talaq/khula record, or pending matrimonial petition details.',
      'Affidavit of Assets & Liabilities inputs (income, bank, property, dependants, essential expenses).',
    ],
    questionsForAuthority: [
      'Does my marriage registration or personal-law status make an ancillary claim (SMA/IDA/Parsi Act) or a standalone secular claim (BNSS Sec. 144 / DV Act Sec. 20) more appropriate?',
      'Which forum—Family Court, District Court, or JMFC—has territorial jurisdiction where I currently reside?',
    ],
    sourceUrl: 'https://www.indiacode.nic.in/',
    sourceLabel: 'India Code — Special Marriage Act, 1954 & Personal Law Statutes',
    lastVerifiedDate: '2026-12-20',
  },
]);

export const FORUM_JURISDICTIONS = Object.freeze([
  {
    id: 'family_court',
    name: 'Family Court (Family Courts Act, 1984)',
    handlesRoutes: 'BNSS Section 144 (formerly CrPC 125), HMA Secs. 24–26, HAMA Secs. 18–20, SMA Secs. 36–37, Christian/Parsi matrimonial maintenance, and DV Act reliefs sought in pending proceedings under DV Act Sec. 26.',
    doesNotHandle: 'Maintenance applications under the Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (those go to the SDM/SDO Maintenance Tribunal).',
    authorityHead: 'Principal Judge / Judge, Family Court (plus Family Court Counsellors / Mediation Centre)',
    representationNote: 'Section 13 of the Family Courts Act restricts automatic lawyer representation unless permitted by the court/amicus; ask DLSA or the court front office about representation and free legal-aid panel advocates.',
    verifyStep: 'Check your district court list on districts.ecourts.gov.in or with the local DLSA to confirm whether a Family Court is notified for your area.',
  },
  {
    id: 'jmfc_magistrate',
    name: 'Judicial Magistrate of the First Class (JMFC) / Metropolitan Magistrate',
    handlesRoutes: 'PWDVA / Domestic Violence Act Sec. 12, 20 & 23 applications (everywhere unless sought in an existing Family Court suit under Sec. 26); BNSS Sec. 144 claims in sub-divisions/districts WITHOUT a Family Court; MWPRD Act, 1986 claims.',
    doesNotHandle: 'Matrimonial divorce/nullity petitions under HMA/SMA or MWPSC Act 2007 parent/senior-citizen tribunal claims.',
    authorityHead: 'Judicial Magistrate First Class (JMFC) / Metropolitan Magistrate (supported by Protection Officers in DV Act matters)',
    representationNote: 'Advocates appear routinely; eligible applicants (including women and children under NALSA Section 12(c)) can request a free DLSA panel advocate.',
    verifyStep: 'Confirm local police-station / residence jurisdiction at the District Court filing counter or DLSA Front Office.',
  },
  {
    id: 'sdm_tribunal',
    name: 'Maintenance Tribunal (SDO / SDM) & Appellate Tribunal (DM / Collector)',
    handlesRoutes: 'Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (Sections 4, 5, 9, and Section 23 property/gift-deed transfer revocation).',
    doesNotHandle: 'Spousal maintenance between husband and wife, or child maintenance claims.',
    authorityHead: 'Sub-Divisional Officer / Sub-Divisional Magistrate (Presiding Officer); District Magistrate / Collector (Appellate Tribunal); Conciliation Officer.',
    representationNote: 'Section 17 of the MWPSC Act prohibits legal practitioner representation before the Tribunal unless permitted/modified by applicable law—ask the Tribunal/Maintenance Officer or DLSA how assistance is provided.',
    verifyStep: 'Confirm your Sub-Divisional Magistrate (SDM/SDO) Tribunal location and State Rules at the District Collectorate, Social Welfare office, or Elderline (14567).',
  },
  {
    id: 'district_civil_court',
    name: 'District Court / Competent Civil Court (Where No Family Court Exists)',
    handlesRoutes: 'HMA Secs. 24–26, HAMA Secs. 18–20, SMA Secs. 36–37, and Indian Divorce Act maintenance petitions in areas without a notified Family Court.',
    doesNotHandle: 'Summary BNSS Sec. 144 criminal-procedure claims (which go to JMFC where no Family Court exists) or MWPSC Act 2007 tribunal claims.',
    authorityHead: 'District Judge / Additional District Judge / Civil Judge (as notified by the High Court)',
    representationNote: 'Follows civil procedure; ask DLSA about free legal-aid counsel and court-fee exemption.',
    verifyStep: 'Verify local court notification through districts.ecourts.gov.in or your Taluk Legal Services Committee (TLSC).',
  },
  {
    id: 'dlsa_osc_mediation',
    name: 'DLSA / TLSC Front Office, Tele-Law & One Stop Centre (Sakhi) — Support Channels (Not Adjudicating Courts)',
    handlesRoutes: 'Free legal aid applications (Section 12 Legal Services Authorities Act, 1987), pre-litigation legal advice (Tele-Law), Protection Officer referrals & shelter/medical aid (One Stop Centre), and voluntary safe mediation/Lok Adalat where appropriate.',
    doesNotHandle: 'Cannot pass binding maintenance or protection orders unless formalized through a court/tribunal or consented Lok Adalat award.',
    authorityHead: 'DLSA Secretary / TLSC Panel Advocate / Para-Legal Volunteer / Protection Officer / Centre Administrator',
    representationNote: 'IMPORTANT SAFETY RULE: Never feel pressured into mediation or joint settlement sessions if domestic abuse, coercion, or intimidation is present—inform the DLSA/Protection Officer immediately.',
    verifyStep: 'Call NALSA Helpline 15100, Women Helpline 181, or Elderline 14567, or visit the DLSA Front Office at your district court complex.',
  },
]);

export const DOCUMENT_CATEGORIES_TO_ASK = Object.freeze([
  {
    id: 'doc_relationship',
    category: '1. Relationship, Age & Locus Proof',
    appliesTo: 'All routes (spouses, children, parents/senior citizens)',
    examplesToAskAbout:
      'Marriage certificate, wedding card/photographs, nikahnama/registration extract; child birth certificate or school admission record; parent-child identity linkage; age proof (for 60+ senior citizen status under MWPSC Act).',
    ifMissingOrWithheld:
      'Ask counsel/Protection Officer about alternative proof (joint bank/ration/electoral records, affidavits, or seeking court/Magistrate production orders if the respondent withholds original certificates).',
  },
  {
    id: 'doc_residence_jurisdiction',
    category: '2. Residence & Territorial Jurisdiction Proof',
    appliesTo: 'Family Court, JMFC (BNSS 145 / PWDVA 27), SDM Tribunal (MWPSC 6)',
    examplesToAskAbout:
      'Aadhaar/voter/ration address record, rent agreement, utility bill, shelter/hostel letter, or employer/school letter showing current or temporary residence in the district.',
    ifMissingOrWithheld:
      'Never post full address or ID numbers in public/web drafts. If living temporarily with relatives or at a shelter due to safety risk, ask a lawyer how to file safely under temporary-residence provisions without exposing your safe location unnecessarily.',
  },
  {
    id: 'doc_income_assets_rajnesh',
    category: '3. Income, Assets & Liabilities Disclosure (Rajnesh v. Neha Format)',
    appliesTo: 'BNSS Sec. 144, PWDVA Sec. 20, HMA Secs. 24–25, HAMA, SMA',
    examplesToAskAbout:
      'Salary slips, ITRs, bank account statements (typically 3 years as directed by court format), Form 16, loan/EMI records, property/asset details, and known employment/business details of the respondent.',
    ifMissingOrWithheld:
      'Supreme Court Rajnesh v. Neha guidelines require verified disclosure affidavits; if you have zero income or limited knowledge of the respondent’s income, ask counsel how to declare "not known" accurately and request court-ordered employer/ITR disclosure.',
  },
  {
    id: 'doc_expenses_need',
    category: '4. Essential Living, Medical & Child-Care Expense Records',
    appliesTo: 'All routes (including MWPSC Act parent medical/care needs)',
    examplesToAskAbout:
      'Monthly rent/utilities, grocery estimates, school/college fee receipts, medical prescriptions, diagnostic bills, disability or geriatric caregiver bills kept safely offline.',
    ifMissingOrWithheld:
      'Maintain a simple dated notebook/ledger of recurring household, medical, and education costs; courts consider corroborated baseline needs even when informal receipts are missing.',
  },
  {
    id: 'doc_prior_proceedings_orders',
    category: '5. Prior Orders, Parallel Cases & Property/Gift Deeds',
    appliesTo: 'Overlapping claims & MWPSC Section 23 cases',
    examplesToAskAbout:
      'Any prior CrPC 125 / BNSS 144, DV Act, HMA/SMA/divorce petition numbers and orders; Protection Officer DIR; Police FIR/GD entry; registered gift/settlement deed (for MWPSC Sec. 23 transfer revocation).',
    ifMissingOrWithheld:
      'Search public case numbers via eCourts Services (services.ecourts.gov.in) or ask DLSA to retrieve certified copies from the court record/Sub-Registrar.',
  },
]);

export const ASSESSMENT_FACTORS_NO_PREDICTION = Object.freeze([
  {
    factor: 'Reasonable Needs of Claimant(s)',
    whatAuthoritiesExamine: 'Food, housing/rent, clothing, medical/geriatric care, and children’s educational expenses.',
    whyNoFormulaHere: 'Costs and basic living standards vary dramatically across cities, villages, and medical conditions.',
  },
  {
    factor: 'Verified Income, Assets & Earning Capacity',
    whatAuthoritiesExamine: 'Actual income, investments, property, debts, and genuine earning capacity of both claimant and respondent.',
    whyNoFormulaHere: 'Indian law has no fixed universal percentage rule; informal/agricultural/self-employed income requires judicial evaluation.',
  },
  {
    factor: 'Other Dependants & Liabilities',
    whatAuthoritiesExamine: 'Other minor children, elderly parents, disability care obligations, and verified statutory liabilities.',
    whyNoFormulaHere: 'Apportionment across dependants or multiple adult children (under MWPSC Act) depends on evidence before the court/tribunal.',
  },
  {
    factor: 'Prior or Parallel Maintenance Orders',
    whatAuthoritiesExamine: 'Existing interim or final orders under BNSS 144, DV Act 20, HMA 24/25, or MWPSC Act 2007.',
    whyNoFormulaHere: 'Courts adjust/set off overlapping awards (Rajnesh v. Neha) and enforce statutory election rules (MWPSC Sec. 12).',
  },
]);

export const PREPARATION_CHECKLIST = Object.freeze([
  {
    id: 'chk_safety_first',
    stage: '1. Safety, Forum & Overlap Check',
    title: 'Screen for coercion, threats, eviction risk, or urgent child/elder protection needs first',
    detail:
      'If unsafe, contact 112, Women Helpline 181, Childline 1098, or Elderline 14567 and use a safe device before gathering documents.',
  },
  {
    id: 'chk_confirm_forum',
    stage: '1. Safety, Forum & Overlap Check',
    title: 'Confirm whether your district has a notified Family Court, JMFC, or SDM Maintenance Tribunal',
    detail:
      'Verify the competent forum on eCourts / District Collectorate or with your DLSA Front Office so you do not file in the wrong venue.',
  },
  {
    id: 'chk_disclose_parallel',
    stage: '1. Safety, Forum & Overlap Check',
    title: 'List any existing or past matrimonial, DV, or maintenance proceedings for disclosure',
    detail:
      'Under Rajnesh v. Neha and MWPSC Section 12, prior orders and overlapping claims must be disclosed to legal-aid counsel.',
  },
  {
    id: 'chk_relationship_proof',
    stage: '2. Relationship & Dependency Records to Ask About',
    title: 'Identify relationship, marriage, birth, or parent-age documents available offline',
    detail:
      'Check what proof exists offline (and note which certificates are missing or withheld by another person so counsel can advise on copies).',
  },
  {
    id: 'chk_residence_proof',
    stage: '2. Relationship & Dependency Records to Ask About',
    title: 'Confirm residence or temporary-stay proof establishing territorial jurisdiction',
    detail:
      'Keep full home addresses and Aadhaar numbers offline—note only whether temporary or permanent residence proof is ready to show counsel.',
  },
  {
    id: 'chk_protection_or_deed',
    stage: '2. Relationship & Dependency Records to Ask About',
    title: 'Note whether a Domestic Incident Report (DV Act) or conditional gift deed (MWPSC Sec. 23) applies',
    detail:
      'Ask a Protection Officer (for DV Act) or Sub-Registrar/counsel (for Sec. 23 transfer deeds) what records are needed.',
  },
  {
    id: 'chk_expense_ledger',
    stage: '3. Income, Assets & Expense Preparation (Offline)',
    title: 'Prepare a dated offline summary of monthly living, medical, and education expenses',
    detail:
      'Group essential costs clearly (rent, food, medicines, school fees) without assuming any guaranteed award figure.',
  },
  {
    id: 'chk_rajnesh_affidavit',
    stage: '3. Income, Assets & Expense Preparation (Offline)',
    title: 'Ask counsel which bank, ITR, salary, and asset records are needed for the Disclosure Affidavit',
    detail:
      'Verify the exact period (often 3 years of bank/ITR statements in matrimonial/maintenance courts) before photocopying.',
  },
  {
    id: 'chk_no_pii_online',
    stage: '3. Income, Assets & Expense Preparation (Offline)',
    title: 'Keep Aadhaar, PAN, bank account numbers, OTPs, and private IDs out of browser tools',
    detail:
      'Only carry originals or attested copies directly to your verified legal-aid advocate, court counter, or Tribunal.',
  },
  {
    id: 'chk_nalsa_sec12',
    stage: '4. Free Legal Aid & Authority Follow-Up',
    title: 'Check NALSA Section 12 free legal-aid categories with your DLSA / TLSC or Helpline 15100',
    detail:
      'Women and children qualify under Section 12(c) of the Legal Services Authorities Act, 1987; senior citizens and others should verify state income/category rules.',
  },
  {
    id: 'chk_tele_law',
    stage: '4. Free Legal Aid & Authority Follow-Up',
    title: 'Consider Tele-Law pre-litigation legal advice or Protection Officer / Elderline consultation',
    detail:
      'Ask specific questions about interim maintenance, representation rules (e.g., MWPSC Sec. 17), and service of notice.',
  },
  {
    id: 'chk_masked_receipts',
    stage: '4. Free Legal Aid & Authority Follow-Up',
    title: 'Track court/tribunal filing receipts and next hearing dates using masked labels only',
    detail:
      'Verify official next dates directly on services.ecourts.gov.in or from the Maintenance Tribunal order sheet.',
  },
]);

export const OFFICIAL_RESOURCES = Object.freeze([
  {
    id: 'res_nalsa_legal_aid',
    title: 'NALSA — Free Legal Aid & Eligibility Categories (Section 12)',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'legal_aid',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://nalsa.gov.in/legal-aid/',
    summary:
      'Official overview of free legal aid eligibility (including women and children under Section 12(c), SC/ST, persons with disability, and income-ceiling categories) and application steps.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_nalsa_faqs',
    title: 'NALSA — FAQs, Grievance Guidance & Helpline 15100',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'legal_aid',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://nalsa.gov.in/faqs/',
    summary:
      'Guidance on applying for free legal services, helpline 15100, and raising concerns about legal aid assignment.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_nalsa_directory',
    title: 'NALSA — National, State (SLSA) & District (DLSA) Directory',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'legal_aid',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://nalsa.gov.in/directory/',
    summary:
      'Locate State Legal Services Authorities and District Legal Services Authorities across India.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_nalsa_lsms',
    title: 'NALSA LSMS — Legal Services Management System Application Portal',
    authority: 'National Legal Services Authority (NIC)',
    category: 'legal_aid',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://scourtapp.nic.in/lsams/',
    summary:
      'Official online legal-aid application and status tracking portal (confirm local availability with your DLSA).',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_tele_law',
    title: 'Tele-Law — Pre-Litigation Legal Advice Portal',
    authority: 'Department of Justice, Ministry of Law & Justice',
    category: 'legal_aid',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://www.tele-law.in/',
    summary:
      'Connects citizens with panel lawyers for pre-litigation legal advice through CSCs and official Tele-Law channels.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_ecourts_services',
    title: 'eCourts Services — Case Status, Court Orders & Cause Lists',
    authority: 'eCommittee, Supreme Court of India / NIC',
    category: 'court_locator',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://services.ecourts.gov.in/',
    summary:
      'Check pending or decided Family Court / JMFC / District Court maintenance case status and next hearing dates.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_ecourts_districts',
    title: 'District eCourts Locator — District & Family Court Websites',
    authority: 'eCommittee, Supreme Court of India',
    category: 'court_locator',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://districts.ecourts.gov.in/',
    summary:
      'Find district judiciary portals, notified Family Court lists, and court complex contact pages by state and district.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_indiacode_family_courts',
    title: 'India Code — Family Courts Act, 1984 (Section 7 Jurisdiction)',
    authority: 'Legislative Department, Ministry of Law & Justice',
    category: 'statutory_text',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://www.indiacode.nic.in/handle/123456789/1844',
    summary:
      'Official statute text governing Family Court jurisdiction over matrimonial and maintenance proceedings.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_indiacode_mwpsc',
    title: 'India Code — Maintenance and Welfare of Parents and Senior Citizens Act, 2007',
    authority: 'Legislative Department / Ministry of Social Justice & Empowerment',
    category: 'statutory_text',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://www.indiacode.nic.in/handle/123456789/2009',
    summary:
      'Official Central Act text covering SDM Maintenance Tribunals, Section 12 election rule, Section 17 representation, and Section 23 transfer revocation.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_indiacode_central',
    title: 'India Code — Search BNSS 2023 (Sec. 144), PWDVA 2005, HMA 1955, HAMA 1956, SMA 1954',
    authority: 'Legislative Department, Ministry of Law & Justice',
    category: 'statutory_text',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://www.indiacode.nic.in/',
    summary:
      'Verified central statutory repository to check current bare-act sections and state amendments.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_wcd_portal',
    title: 'Ministry of Women and Child Development — Protection Officers, One Stop Centres (181) & Childline (1098)',
    authority: 'Ministry of Women and Child Development (MWCD)',
    category: 'safety_helpline',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://wcd.gov.in/',
    summary:
      'Information on Mission Shakti / One Stop Centres (Sakhi), Women Helpline 181, Protection Officers under PWDVA, and Childline 1098.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_socialjustice_elderline',
    title: 'Ministry of Social Justice & Empowerment — Senior Citizens & Elderline (14567)',
    authority: 'Department of Social Justice and Empowerment',
    category: 'safety_helpline',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://socialjustice.gov.in/',
    summary:
      'Senior citizen welfare divisions, Elderline 14567 guidance, and state maintenance tribunal links.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_erss_112',
    title: 'ERSS 112 — Immediate Emergency Response Support System',
    authority: 'Ministry of Home Affairs',
    category: 'safety_helpline',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://112.gov.in/',
    summary:
      'National emergency helpline 112 for immediate physical danger, domestic violence threats, or urgent police assistance.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'res_cybercrime_1930',
    title: 'National Cyber Crime Reporting Portal & Helpline 1930',
    authority: 'Indian Cyber Crime Coordination Centre (I4C), MHA',
    category: 'safety_helpline',
    provenance: PROVENANCE_TYPES.OFFICIAL_PORTAL,
    isIllustrativeDemo: false,
    url: 'https://cybercrime.gov.in/',
    summary:
      'Report online stalking, intimate-image blackmail, device surveillance, or unauthorized financial/account coercion.',
    lastVerifiedDate: '2026-12-20',
  },
  {
    id: 'demo_preparation_packet',
    title: '[Illustrative Demo] Sample Masked DLSA Maintenance Intake Question List (Fictional Case)',
    authority: 'Civic-Help-Setu Educational Illustration (Not an Official Record)',
    category: 'legal_aid',
    provenance: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    url: '',
    summary:
      'Fictional illustration showing how a resident phrases neutral questions for a DLSA panel lawyer (no real names, IDs, or rupee predictions).',
    lastVerifiedDate: '2026-12-20',
  },
]);
