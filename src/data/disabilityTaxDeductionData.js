/**
 * @file disabilityTaxDeductionData.js
 * @description Structured, jurisdiction-aware, tax-year-specific data for the
 * Disability Tax Deduction and Filing Document Preparation Assistant (#3740).
 *
 * Truthfulness, provenance, and non-fabrication rules:
 * - Every factual rule records issuingAuthority, officialSourceUrl, publicationDate
 *   (or null if unprinted on the official source page), effectiveDate (or null),
 *   jurisdiction ({ level, states, districts, localBody }), lastVerifiedAt, and status.
 * - Tax-year / assessment-year sensitivity is explicitly modeled so rules can be refreshed
 *   every assessment year and stale records (>180 days) trigger re-verification warnings.
 * - Never invent unverified ITR form numbers, filing deadlines, local contacts, or tax outcomes.
 */

import { INDIAN_STATES_AND_UTS } from './jurisdictions.js';

export const TAX_RULE_STATUSES = Object.freeze([
  'active',
  'expired',
  'paused',
  'unavailable',
  'awaiting_verification',
]);

export const STALE_SOURCE_MAX_AGE_DAYS = 180;

export const NON_FILING_DISCLAIMER =
  'Informational and document-preparation guidance only. Civic Help Setu is not a tax authority, chartered accountant, or e-filing intermediary, and cannot file ITRs, compute exact tax liability, or guarantee deduction approval. Always verify active rules, filing dates, and forms on incometax.gov.in before filing.';

const nationalJurisdiction = () => ({
  level: 'national',
  states: [],
  districts: [],
  localBody: '',
});

const stateJurisdiction = (stateName) => ({
  level: 'state',
  states: [stateName],
  districts: [],
  localBody: '',
});

export const TAX_YEAR_OPTIONS = Object.freeze([
  {
    id: 'AY_2026_27',
    label: 'AY 2026-27 (FY 2025-26)',
    statute: 'Income-tax Act, 1961 (Sections 80U, 80DD, 80DDB, 10(14)(ii) / Rule 2BB)',
    status: 'active',
    note: 'Current filing cycle for income earned between 1 April 2025 and 31 March 2026 under the 1961 Act.',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'TAX_YEAR_2026_27',
    label: 'Tax Year 2026-27 (FY 2026-27)',
    statute: 'Income-tax Act, 2025 (Sections 154 & 127 — effective 1 April 2026)',
    status: 'active',
    note: 'Unified "Tax Year" replaces Previous Year / Assessment Year from 1 April 2026. Core limits (₹75,000 / ₹1,25,000) continue; new subordinate Rule/Form numbers remain awaiting CBDT notification verification.',
    officialSourceUrl: 'https://www.pib.gov.in/',
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'AY_2025_26',
    label: 'AY 2025-26 (FY 2024-25)',
    statute: 'Income-tax Act, 1961 (Sections 80U, 80DD, 80DDB, 10(14)(ii) / Rule 2BB)',
    status: 'active',
    note: 'Income earned 1 April 2024 – 31 March 2025. Standard due dates have passed; verify whether belated/updated return (Section 139(8A)) rules apply before relying on deductions.',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'AY_2024_25',
    label: 'AY 2024-25 (FY 2023-24)',
    statute: 'Income-tax Act, 1961 (Sections 80U, 80DD, 80DDB, 10(14)(ii) / Rule 2BB)',
    status: 'active',
    note: 'Historical statutory reference for income earned 1 April 2023 – 31 March 2024 (rectification / updated return context only; verify portal window on incometax.gov.in).',
    officialSourceUrl: 'https://incometaxindia.gov.in/',
    lastVerifiedAt: '2026-12-19',
  },
  {
    id: 'AY_2023_24',
    label: 'AY 2023-24 (FY 2022-23)',
    statute: 'Income-tax Act, 1961 (Expired regular filing window)',
    status: 'expired',
    note: 'Regular and belated/revised filing deadlines u/s 139(1)/(4)/(5) for AY 2023-24 have expired. Check official Section 139(8A) / CBDT condonation notices if an appeal or updated return is pending.',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    lastVerifiedAt: '2026-12-19',
  },
]);

export const TAX_DEDUCTION_VS_CASH_BENEFIT = Object.freeze({
  summary:
    'An income-tax deduction (such as Section 80U or 80DD) reduces your taxable income before tax is calculated—it is NOT a cash grant or direct bank payout. If your income already owes ₹0 tax (for example below the basic exemption / Section 87A rebate limit, or when filing under the default New Tax Regime u/s 115BAC), a deduction produces ₹0 in extra cash.',
  plainLanguageSummary:
    'A tax deduction only cuts the tax you owe if you actually pay income tax and choose the Old Tax Regime. It does NOT pay money into your bank account if your income tax is already zero. Direct monthly pensions or reimbursements are cash benefits, not tax deductions.',
  comparisonRows: [
    {
      id: 'mechanism',
      dimension: 'How it helps financially',
      taxDeduction: 'Subtracted from Gross Total Income before calculating tax (saves only tax % of the deduction, e.g., 5%, 20%, or 30% + cess).',
      cashBenefit: 'Direct monetary transfer, pension, stipend, or medical reimbursement paid into a beneficiary bank account.',
    },
    {
      id: 'zero-tax-income',
      dimension: 'If taxable income already owes ₹0 tax',
      taxDeduction: '₹0 benefit — unused Section 80U / 80DD deductions are NOT refunded as cash.',
      cashBenefit: 'Paid regardless of income-tax liability, subject to scheme income/BPL/disability criteria.',
    },
    {
      id: 'regime-dependency',
      dimension: 'Tax regime requirement',
      taxDeduction: '80U and 80DD (1961 Act) / 154 and 127 (2025 Act) require opting for the Old / non-default regime. Default New Regime u/s 115BAC disallows them (except salaried PwD Transport Allowance u/s 10(14)(ii)/Rule 2BB).',
      cashBenefit: 'Independent of income-tax regime choice.',
    },
    {
      id: 'portal-and-proof',
      dimension: 'Portal & certifying document',
      taxDeduction: 'Claimed in ITR on incometax.gov.in with Form 10-IA / prescribed medical certificate details under Rule 11A.',
      cashBenefit: 'Applied on Central/State welfare portals (e.g., NSAP, State Social Welfare, National Trust Niramaya) using UDID / Disability Certificate.',
    },
  ],
});

export const DISABILITY_TAX_RULES = Object.freeze([
  {
    id: 'sec-80u-self-deduction',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27'],
    category: 'self_deduction',
    statutoryProvision: 'Section 80U, Income-tax Act, 1961',
    title: 'Section 80U: Flat Deduction for Resident Individual with Disability (Self)',
    summary:
      'A resident individual certified by a prescribed medical authority to have at least 40% disability can claim a fixed deduction of ₹75,000 (40% to <80% disability) or ₹1,25,000 (80%+ severe disability) under the Old Tax Regime, irrespective of actual medical spending.',
    plainLanguage:
      'If you are a resident taxpayer with a certified disability of 40% or more, you can reduce your taxable income by ₹75,000 (or ₹1,25,000 for 80%+ severe disability) under the Old Tax Regime—no medical bills are needed.',
    status: 'active',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Income Tax Department, Government of India',
    officialSourceUrl: 'https://incometaxindia.gov.in/Pages/acts/income-tax-act.aspx',
    publicationDate: null,
    effectiveDate: '2015-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote:
        'Check Finance Act amendments each year for any revision to ₹75,000 / ₹1,25,000 limits and ITR Schedule VI-A reporting fields.',
    },
    caveats: [
      'Available ONLY to Resident individuals (Non-Residents cannot claim Section 80U).',
      'Not allowed under the default New Tax Regime (Section 115BAC).',
      'If you claim Section 80U for yourself, no family member can claim Section 80DD for you.',
    ],
    translations: {
      hi: {
        title: 'धारा 80U: दिव्यांग निवासी करदाता (स्वयं) के लिए निश्चित कर कटौती',
        plainLanguage:
          'यदि आप 40% या उससे अधिक प्रमाणित दिव्यांगता वाले निवासी करदाता हैं, तो पुरानी कर व्यवस्था (Old Tax Regime) में अपनी करयोग्य आय से ₹75,000 (या 80%+ गंभीर दिव्यांगता पर ₹1,25,000) की निश्चित कटौती ले सकते हैं—इसके लिए खर्च की रसीदें आवश्यक नहीं हैं।',
      },
    },
  },
  {
    id: 'sec-80dd-dependant-deduction',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27'],
    category: 'dependant_deduction',
    statutoryProvision: 'Section 80DD, Income-tax Act, 1961',
    title: 'Section 80DD: Flat Deduction for Maintenance or Treatment of a Dependant with Disability',
    summary:
      'A resident individual or HUF incurring expenditure for medical treatment (including nursing), training, or rehabilitation of a wholly or mainly dependant relative (spouse, child, parent, sibling, or HUF member), or paying into an approved LIC/specified insurer maintenance scheme, may claim ₹75,000 (40%–<80%) or ₹1,25,000 (80%+ severe disability) under the Old Tax Regime.',
    plainLanguage:
      'If you support a dependant family member with a certified disability (40%+) and pay for their care, training, or an approved maintenance policy, you can deduct a fixed ₹75,000 (or ₹1,25,000 for 80%+ severe disability) under the Old Tax Regime—even if actual bills were lower.',
    status: 'active',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Income Tax Department, Government of India',
    officialSourceUrl: 'https://incometaxindia.gov.in/Pages/acts/income-tax-act.aspx',
    publicationDate: null,
    effectiveDate: '2015-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote:
        'Confirm ITR Schedule VI-A fields (PAN/relationship of dependant and Form 10-IA acknowledgment number) for the relevant AY.',
    },
    caveats: [
      'Dependant must be wholly or mainly dependent on you for support and maintenance, and must NOT have claimed Section 80U in their own return.',
      'Not available under the default New Tax Regime (Section 115BAC).',
      'If an approved annuity/insurance policy payout is later received because the dependant ceases to be covered as specified, check statutory tax-back rules.',
    ],
    translations: {
      hi: {
        title: 'धारा 80DD: दिव्यांग आश्रित के भरण-पोषण एवं उपचार हेतु कटौती',
        plainLanguage:
          'यदि आप 40%+ दिव्यांग आश्रित परिवारजन (जीवनसाथी, संतान, माता-पिता, भाई-बहन) के उपचार, प्रशिक्षण या अनुमोदित योजना में खर्च करते हैं, तो पुरानी कर व्यवस्था में ₹75,000 (या 80%+ गंभीर दिव्यांगता पर ₹1,25,000) की निश्चित कटौती मिलती है।',
      },
    },
  },
  {
    id: 'rule-11a-form-10ia',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27'],
    category: 'certificate_form_10ia',
    statutoryProvision: 'Rule 11A, Income-tax Rules, 1962 & Form No. 10-IA',
    title: 'Form No. 10-IA & Rule 11A Medical Certification Requirements',
    summary:
      'Claiming Section 80DD or Section 80U requires a valid certificate issued by a notified medical authority—including Form No. 10-IA under Rule 11A(2) signed by a Neurologist (MD), Paediatric Neurologist (for children), or Civil Surgeon / Chief Medical Officer (CMO) of a Government hospital for autism, cerebral palsy, multiple disabilities, and other prescribed disabilities. Temporary certificates must be renewed before expiry.',
    plainLanguage:
      'To claim 80U or 80DD, you need a valid medical certificate in Form 10-IA (or prescribed medical authority certificate under Rule 11A) from a Government Civil Surgeon/CMO or specialist neurologist. If your certificate has an expiry/reassessment date, renew it before filing.',
    status: 'active',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Ministry of Finance',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1',
    publicationDate: null,
    effectiveDate: '2004-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote:
        'Verify whether online Form 10-IA filing/acknowledgment number is mandatory in the active ITR schema for the target Assessment Year.',
    },
    caveats: [
      'A general hospital discharge slip or private clinic letter is NOT sufficient if it is not issued by the notified Rule 11A medical authority.',
      'For temporary/reassessment certificates, deduction cannot be claimed for years after expiry without renewal.',
      'UDID card helps establish RPwD Act 2016 disability status, but verify Form 10-IA / medical certificate details requested by the ITR utility.',
    ],
    translations: {
      hi: {
        title: 'फॉर्म 10-IA एवं नियम 11A: दिव्यांगता प्रमाणपत्र की शर्तें',
        plainLanguage:
          'धारा 80U या 80DD का दावा करने के लिए सरकारी अस्पताल के सिविल सर्जन/सीएमओ या अधिसूचित न्यूरोलॉजिस्ट द्वारा जारी फॉर्म 10-IA / नियम 11A प्रमाणपत्र आवश्यक है। अस्थायी प्रमाणपत्र की अवधि समाप्त होने पर नवीनीकरण जरूरी है।',
      },
    },
  },
  {
    id: 'regime-115bac-vs-old',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27'],
    category: 'regime_eligibility',
    statutoryProvision: 'Section 115BAC, Income-tax Act, 1961 (Default New Regime vs Old Regime)',
    title: 'New Tax Regime (Default) vs Old Tax Regime Applicability',
    summary:
      'From AY 2024-25 onward, the New Tax Regime under Section 115BAC(1A) is the default regime and does NOT allow Chapter VI-A deductions under Section 80U, Section 80DD, or Section 80DDB. Taxpayers wanting 80U/80DD must explicitly opt out into the Old Tax Regime when filing ITR (and file Form 10-IEA before due date if having business/professional income).',
    plainLanguage:
      'Under the default New Tax Regime, you CANNOT claim Section 80U or 80DD. To use them, you must switch to the Old Tax Regime when filing your return—and compare total tax under both regimes first, because sometimes the New Regime still costs less overall.',
    status: 'active',
    issuingAuthority: 'Income Tax Department, Government of India',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/help/new-tax-vs-old-tax-regime-faqs',
    publicationDate: null,
    effectiveDate: '2023-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote:
        'Re-verify New Regime slabs and standard deduction changes each Budget / Assessment Year before choosing Old vs New Regime.',
    },
    caveats: [
      'Taxpayers with business/professional income (ITR-3/4) generally must submit Form 10-IEA on or before the Section 139(1) due date to opt out of New Regime.',
      'Salaried/non-business taxpayers (ITR-1/2) exercise the Old Regime option directly in the ITR within the due date—verify active portal rules.',
    ],
    translations: {
      hi: {
        title: 'नई कर व्यवस्था (डिफ़ॉल्ट) बनाम पुरानी कर व्यवस्था',
        plainLanguage:
          'डिफ़ॉल्ट नई कर व्यवस्था में धारा 80U और 80DD की कटौती नहीं मिलती। इनका लाभ लेने के लिए आपको रिटर्न भरते समय पुरानी कर व्यवस्था चुननी होगी (व्यापार/पेशेवर आय होने पर नियत तिथि से पहले फॉर्म 10-IEA सहित)।',
      },
    },
  },
  {
    id: 'sec-10-14-transport-allowance',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27', 'TAX_YEAR_2026_27'],
    category: 'transport_allowance',
    statutoryProvision: 'Section 10(14)(ii) read with Rule 2BB, Income-tax Rules',
    title: 'Salaried PwD Transport Allowance Exemption (₹3,200/month — Old & New Regime)',
    summary:
      'A salaried employee who is blind, deaf and dumb, or orthopaedically handicapped with disability of the lower extremities receives an exemption up to ₹3,200 per month (₹38,400 per year) for commuting allowance between residence and workplace. Per amended Rule 2BB, this specific exemption remains available under BOTH the Old Regime and the New Tax Regime (u/s 115BAC).',
    plainLanguage:
      'If you are a salaried employee who is blind, deaf and dumb, or has lower-limb orthopaedic disability, up to ₹3,200/month of Transport Allowance is tax-exempt in BOTH the Old and New Tax Regimes.',
    status: 'active',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Ministry of Finance',
    officialSourceUrl: 'https://incometaxindia.gov.in/Pages/rules/income-tax-rules-1962.aspx',
    publicationDate: null,
    effectiveDate: '2020-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote:
        'Verify Rule 2BB equivalent rule numbering under Income-tax Rules 2026 for Tax Year 2026-27.',
    },
    caveats: [
      'Applies only to salaried employees actually granted transport/commuting allowance in salary structure (check Form 16 Part B).',
      'Applies specifically to blind, deaf and dumb, or orthopaedically handicapped (lower extremities) employees—not all RPwD categories.',
    ],
    translations: {
      hi: {
        title: 'वेतनभोगी दिव्यांग कर्मचारियों के लिए परिवहन भत्ता छूट (₹3,200/माह)',
        plainLanguage:
          'यदि आप दृष्टिबाधित, मूक-बधिर या निचले अंग की अस्थि-दिव्यांगता वाले वेतनभोगी कर्मचारी हैं, तो ₹3,200/माह तक परिवहन भत्ता पुरानी और नई दोनों कर व्यवस्थाओं में कर-मुक्त है।',
      },
    },
  },
  {
    id: 'sec-80ddb-distinction',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27'],
    category: 'medical_treatment_distinction',
    statutoryProvision: 'Section 80DDB, Income-tax Act, 1961 (Rule 11DD)',
    title: 'Section 80DDB vs Section 80DD: Actual Treatment of Specified Diseases (Not Flat Disability)',
    summary:
      'Section 80DDB covers actual expenditure incurred on medical treatment of notified specified diseases/ailments (such as certain neurological diseases, malignant cancers, chronic renal failure, etc.) up to ₹40,000 (or ₹1,00,000 if the patient is a senior citizen aged 60+). Unlike 80DD/80U, Section 80DDB requires actual payment proof, specialist prescription under Rule 11DD, and is reduced by any insurance/employer reimbursement received.',
    plainLanguage:
      'Do not confuse Section 80DDB with Section 80DD. 80DDB is ONLY for actual medical bills for specific listed diseases (up to ₹40,000 or ₹1,00,000 for senior citizens) and needs bills plus a specialist prescription, while 80DD is a flat ₹75,000/₹1,25,000 deduction for a disabled dependant.',
    status: 'active',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Income Tax Department',
    officialSourceUrl: 'https://incometaxindia.gov.in/Pages/acts/income-tax-act.aspx',
    publicationDate: null,
    effectiveDate: '2018-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote: 'Available under Old Tax Regime only; verify notified diseases in Rule 11DD.',
    },
    caveats: [
      'Any amount reimbursed by Niramaya, employer, or health insurer reduces the eligible 80DDB deduction.',
      'Not available under the default New Tax Regime (Section 115BAC).',
    ],
    translations: {
      hi: {
        title: 'धारा 80DDB बनाम धारा 80DD: निर्दिष्ट रोगों का वास्तविक उपचार व्यय',
        plainLanguage:
          'धारा 80DDB को 80DD न समझें। 80DDB केवल सूचीबद्ध गंभीर बीमारियों के वास्तविक चिकित्सा बिल (₹40,000 या वरिष्ठ नागरिक हेतु ₹1,00,000 तक) पर मिलती है और बीमा भुगतान घटता है।',
      },
    },
  },
  {
    id: 'act-2025-sec-154-127-framework',
    taxYearIds: ['TAX_YEAR_2026_27'],
    category: 'act_2025_transition',
    statutoryProvision: 'Sections 154 & 127, Income-tax Act, 2025 (replacing 80U & 80DD)',
    title: 'Tax Year 2026-27 (Income-tax Act, 2025): Renumbered Sections 154 & 127',
    summary:
      'From 1 April 2026, the Income-tax Act, 2025 replaces "Previous Year" and "Assessment Year" with a unified "Tax Year". Section 154 corresponds to former Section 80U (self disability) and Section 127 corresponds to former Section 80DD (dependant disability), retaining the ₹75,000 (40%–<80%) and ₹1,25,000 (80%+ severe) deduction caps for taxpayers opting out of the default tax regime.',
    plainLanguage:
      'Starting April 2026 (Tax Year 2026-27), the new Income-tax Act, 2025 uses "Tax Year" instead of Assessment Year. Section 80U becomes Section 154 and Section 80DD becomes Section 127, with the same ₹75,000 and ₹1,25,000 limits if you opt out of the default regime.',
    status: 'active',
    issuingAuthority: 'Ministry of Finance / Press Information Bureau & Income Tax Department',
    officialSourceUrl: 'https://www.pib.gov.in/',
    publicationDate: '2025-08-21',
    effectiveDate: '2026-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote:
        'Verify final ITR-2026-27 schedules and CBDT circulars before filing Tax Year 2026-27 returns in 2027.',
    },
    caveats: [
      'Tax Year 2026-27 returns are filed after 31 March 2027; exact ITR form numbers and notified rule numbers are tracked separately until live schema release.',
      'Previous income up to 31 March 2026 (AY 2026-27 and earlier) continues under the Income-tax Act, 1961.',
    ],
    translations: {
      hi: {
        title: 'कर वर्ष 2026-27 (आयकर अधिनियम, 2025): धारा 154 एवं धारा 127',
        plainLanguage:
          '1 अप्रैल 2026 से आयकर अधिनियम, 2025 लागू होने पर "कर वर्ष (Tax Year)" प्रणाली लागू हुई है। धारा 80U अब धारा 154 और धारा 80DD अब धारा 127 है, और ₹75,000 / ₹1,25,000 की सीमाएँ जारी हैं।',
      },
    },
  },
  {
    id: 'act-2025-new-forms-unverified',
    taxYearIds: ['TAX_YEAR_2026_27'],
    category: 'certificate_form_10ia',
    statutoryProvision: 'Subordinate Rules & Renumbered Medical Certificate Forms (Income-tax Rules, 2026)',
    title: 'Tax Year 2026-27 Renumbered Form & ITR Schedule Field Mapping (Awaiting Verification)',
    summary:
      'While statutory limits under Sections 127 and 154 are confirmed in the Income-tax Act, 2025, the corresponding renumbered subordinate Income-tax Rules 2026 form code (replacing Form 10-IA) and e-filing JSON/ITR utility schedule labels have not yet been verified against live 2027 e-filing release notes. Do not assume legacy form numbers without checking incometax.gov.in.',
    plainLanguage:
      'Exact new form numbers (replacing Form 10-IA) and ITR portal boxes for Tax Year 2026-27 are marked "Awaiting verification" until CBDT publishes the live Tax Year 2026-27 filing utilities.',
    status: 'awaiting_verification',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Income Tax Department',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    publicationDate: null,
    effectiveDate: '2026-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote: 'Pending live CBDT Rules & ITR schema publication for Tax Year 2026-27.',
    },
    caveats: [
      'Do not guess or use unverified rule numbers on tax filings; check incometax.gov.in Downloads -> Forms.',
    ],
  },
  {
    id: 'ay-2023-24-expired-filing-window',
    taxYearIds: ['AY_2023_24'],
    category: 'filing_window',
    statutoryProvision: 'Sections 139(1), 139(4), 139(5), Income-tax Act, 1961',
    title: 'AY 2023-24 (FY 2022-23) Original, Belated & Revised Return Filing Window (Expired)',
    summary:
      'The statutory windows to file an original, belated (Section 139(4)), or revised (Section 139(5)) return for AY 2023-24 expired on 31 December 2023. Claiming fresh deductions or refunds for AY 2023-24 is generally unavailable unless an existing assessment, rectification u/s 154, or CBDT Section 119(2)(b) condonation order applies.',
    plainLanguage:
      'The normal deadline to file or revise an ITR for AY 2023-24 has expired. Check official CBDT condonation or rectification rules before relying on deductions for that year.',
    status: 'expired',
    issuingAuthority: 'Income Tax Department, Government of India',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    publicationDate: null,
    effectiveDate: '2023-04-01',
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote: 'Window closed for AY 2023-24; retained only to warn taxpayers checking past years.',
    },
    caveats: [
      'Section 139(8A) Updated Return (ITR-U) cannot be filed to claim a refund or increase a refund.',
    ],
  },
  {
    id: 'legacy-manual-paper-10ia-paused',
    taxYearIds: ['AY_2024_25', 'AY_2025_26', 'AY_2026_27'],
    category: 'certificate_form_10ia',
    statutoryProvision: 'CBDT Electronic Verification / ITR Portal Schema Alignment',
    title: 'Unregistered Paper-Only Claims Without Form 10-IA Details / Electronic Validation',
    summary:
      'Submitting an ITR claiming Section 80DD or 80U without entering valid Form 10-IA / medical certificate particulars (where prompted by the e-filing utility) is paused/disallowed during automated CPC processing, leading to prima-facie adjustment notices under Section 143(1)(a).',
    plainLanguage:
      'Paper-only claims without entering your Form 10-IA certificate details (date, certificate number, medical authority / UDID link as prompted) can trigger automated tax mismatch notices.',
    status: 'paused',
    issuingAuthority: 'Centralised Processing Centre (CPC), Income Tax Department',
    officialSourceUrl: 'https://eportal.incometax.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    assessmentYearFlag: {
      isAssessmentYearSensitive: true,
      refreshNote: 'Check current ITR validation rules for mandatory Form 10-IA acknowledgment fields.',
    },
    caveats: [
      'Always retain the signed Form 10-IA and UDID certificate securely in case of Section 143(1) or verification queries.',
    ],
  },
]);

export const WORKED_TAX_EXAMPLES = Object.freeze([
  {
    id: 'ex-80u-salaried-old-vs-new',
    title: 'Example 1: Salaried Resident with 55% Disability (Section 80U — Old vs New Regime)',
    taxYearId: 'AY_2026_27',
    provision: 'Section 80U (40% to <80% disability → ₹75,000 flat deduction)',
    scenario:
      'Assume an illustrative resident taxpayer under 60 has ₹75,000 deduction eligibility under Section 80U (valid Form 10-IA) and falls in the 20% Old Regime slab after other deductions.',
    illustration:
      'Deduction reduces taxable income by ₹75,000. At a 20% marginal slab + 4% Health & Education Cess, tax reduction = ₹75,000 × 20.8% = ₹15,600 (NOT ₹75,000 in cash).',
    caveats: [
      'If total tax under the New Tax Regime (with higher standard deduction and lower slab rates) is STILL lower than Old Regime tax even after subtracting ₹75,000 under 80U, choosing the New Regime saves more tax overall.',
      'Exact savings depend on total income, Section 80C/80D/HRA claims, and active Finance Act slabs—use the official incometax.gov.in Tax Calculator before choosing a regime.',
    ],
  },
  {
    id: 'ex-80dd-dependant-flat-limit',
    title: 'Example 2: Parent Supporting Dependant Child with 85% Severe Disability (Section 80DD)',
    taxYearId: 'AY_2026_27',
    provision: 'Section 80DD (80%+ severe disability → ₹1,25,000 flat deduction)',
    scenario:
      'A resident parent spends ₹45,000 in the financial year on physiotherapy and special schooling for a wholly dependent child with 85% certified cerebral palsy (valid Form 10-IA).',
    illustration:
      'Because Section 80DD is a flat statutory deduction, the parent may deduct the full ₹1,25,000 under the Old Tax Regime even though actual expenses were ₹45,000. At a 30% marginal slab + 4% cess, tax saved = ₹1,25,000 × 31.2% = ₹39,000.',
    caveats: [
      'Valid ONLY in the Old Tax Regime; disallowed in default New Tax Regime (Section 115BAC).',
      'Cannot be claimed if the dependant child files their own return claiming Section 80U.',
      'If the Form 10-IA specifies a reassessment date (e.g., after 3 years), a renewed certificate is mandatory for later tax years.',
    ],
  },
  {
    id: 'ex-zero-tax-income-caveat',
    title: 'Example 3: Why Low / Zero-Tax Income Receives ₹0 Cash From a Tax Deduction',
    taxYearId: 'AY_2026_27',
    provision: 'Section 80U / 80DD vs Cash Benefit Distinction',
    scenario:
      'A resident adult with 60% disability earns ₹3,50,000 per year and already owes ₹0 income tax after basic exemption and Section 87A rebate.',
    illustration:
      'Claiming a ₹75,000 Section 80U deduction reduces taxable income on paper, but tax payable remains ₹0. The taxpayer receives ₹0 cash payout from Section 80U.',
    caveats: [
      'Unlike disability pensions or State caregiver allowances, income-tax deductions do NOT generate cash transfers when tax liability is already zero.',
      'Explore direct social protection schemes on Civic Help Setu (Caregiver Benefit Directory, Niramaya Health Insurance Guide) for non-tax financial support.',
    ],
  },
  {
    id: 'ex-new-regime-transport-allowance',
    title: 'Example 4: Salaried Blind / Lower-Limb Orthopaedically Disabled Employee in New Regime',
    taxYearId: 'AY_2026_27',
    provision: 'Section 10(14)(ii) read with Rule 2BB (₹3,200/month)',
    scenario:
      'An eligible salaried employee opts for the default New Tax Regime (Section 115BAC) because they have no housing loan or 80C deductions. Their salary includes ₹3,200/month Transport Allowance.',
    illustration:
      'Although Section 80U is unavailable in the New Tax Regime, the employee still retains the ₹3,200/month (₹38,400/year) Transport Allowance exemption under Rule 2BB alongside New Regime slab rates.',
    caveats: [
      'Applies only if Transport Allowance is paid by the employer and the disability falls within the notified Rule 2BB categories (blind, deaf and dumb, or orthopaedic disability of lower extremities).',
      'Verify employer reporting in Form 16 Part B before filing.',
    ],
  },
]);

export const TAX_FILING_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'tax_year_and_act',
    step: 'Confirm Tax Year / Assessment Year and applicable Act',
    required: true,
    detail:
      'Verify whether the income falls under Income-tax Act, 1961 (AY 2026-27 and earlier) or Income-tax Act, 2025 (Tax Year 2026-27 from 1 April 2026).',
  },
  {
    id: 'residential_status',
    step: 'Verify Resident status for the financial year',
    required: true,
    detail:
      'Sections 80U and 80DD (and Sections 154 / 127) are available only to Resident individuals (or Resident HUFs for 80DD/127).',
  },
  {
    id: 'udid_and_10ia',
    step: 'Obtain and verify Form 10-IA / Rule 11A Medical Certificate (and UDID)',
    required: true,
    detail:
      'Confirm percentage (40%–79% vs 80%+), issuing Government hospital CMO/Civil Surgeon or specialist Neurologist details, date of issue, and expiry/reassessment date.',
  },
  {
    id: 'non_duplication_check',
    step: 'Confirm non-duplication between 80U (self) and 80DD (dependant)',
    required: true,
    detail:
      'Ensure the dependant is wholly or mainly dependent and has NOT claimed Section 80U independently for the same year.',
  },
  {
    id: 'regime_comparison',
    step: 'Compare total tax in Old Regime vs New Regime before opting out',
    required: true,
    detail:
      'Use incometax.gov.in calculator. If choosing Old Regime to claim 80U/80DD, verify Form 10-IEA requirement if you have business/professional income.',
  },
  {
    id: 'transport_allowance_form16',
    step: 'Check Form 16 Part B for Section 10(14)(ii) Transport Allowance (if salaried)',
    required: false,
    detail:
      'Up to ₹3,200/month is exempt for eligible blind, deaf & dumb, or lower-extremity orthopaedically disabled employees under both Old and New Regimes.',
  },
  {
    id: 'dependant_expense_or_policy_records',
    step: 'Keep dependant care, therapy, or approved LIC/insurer policy receipts (for 80DD)',
    required: false,
    detail:
      'While deduction amount is flat, maintain proof of medical treatment, training, rehabilitation, or policy premium payments in case of verification.',
  },
  {
    id: 'itr_schedule_verification',
    step: 'Enter Form 10-IA / certificate particulars accurately in ITR Schedule VI-A',
    required: true,
    detail:
      'Match certificate number, authority name, and filing date on incometax.gov.in before e-verification to prevent CPC mismatch notices.',
  },
]);

export const ANNUAL_REFRESH_CHECKLIST = Object.freeze([
  'Verify Finance Act / Union Budget changes to Sections 80U, 80DD, 80DDB, 115BAC, and Sections 127 / 154 of Income-tax Act, 2025.',
  'Confirm notified Income-tax Rules 2026 form numbers and e-filing ITR schedule field labels on incometax.gov.in.',
  'Verify statutory ITR filing due dates (Section 139(1) / belated / revised) and Form 10-IEA rules from official CBDT notifications.',
  'Mark superseded Assessment Years as expired and update lastVerifiedAt across DISABILITY_TAX_RULES.',
]);

const RESEARCHED_JURISDICTION_RECORDS = [
  {
    id: 'central-incometax-efiling-portal',
    title: 'Income Tax Department e-Filing Portal & Aaykar Sampark Kendra (National)',
    category: 'filing_portal',
    plainLanguage:
      'Official national portal for filing ITRs, submitting Form 10-IA / Form 10-IEA, comparing Old vs New Regimes, and accessing official taxpayer helplines (1800-180-1961 / 1961).',
    status: 'active',
    issuingAuthority: 'Central Board of Direct Taxes (CBDT), Department of Revenue, Ministry of Finance',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    portalUrl: 'https://eportal.incometax.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'e-Filing portal: incometax.gov.in | Official Taxpayer Helpline: 1800-180-1961 / 1961',
  },
  {
    id: 'central-swavlamban-udid-portal',
    title: 'Swavlamban UDID Portal — Disability Certificate & Medical Authority Route (National)',
    category: 'medical_certification',
    plainLanguage:
      'Official central portal for Disability Certificate / UDID applications through district medical boards under RPwD Act 2016 (prerequisite context for Rule 11A / Form 10-IA assessment).',
    status: 'active',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD), MSJE',
    officialSourceUrl: 'https://www.swavlambancard.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: nationalJurisdiction(),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Official UDID portal: swavlambancard.gov.in (District Medical Authority routing)',
  },
  {
    id: 'state-delhi-tax-facilitation',
    title: 'Delhi — Office of Commissioner for Persons with Disabilities & District Medical Boards',
    category: 'state_facilitation',
    plainLanguage:
      'Income-tax deductions remain Central (CBDT). For underlying Disability Certificate / Form 10-IA medical authority evaluation in Delhi, verify designated Delhi Government hospitals via Swavlamban / Delhi PwD portal; local ASK clinic schedules are not published here.',
    status: 'active',
    issuingAuthority: 'Department of Social Welfare, Government of NCT of Delhi / DEPwD',
    officialSourceUrl: 'https://socialwelfare.delhi.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Delhi'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Verify designated Government hospital Civil Surgeon / Neurologist via swavlambancard.gov.in.',
  },
  {
    id: 'state-maharashtra-tax-facilitation',
    title: 'Maharashtra — Commissionerate for Persons with Disabilities & Medical Authority Routing',
    category: 'state_facilitation',
    plainLanguage:
      'Income-tax deductions follow Central CBDT rules. In Maharashtra, underlying disability certification / medical board verification is routed through State Commissionerate & designated Government hospitals on Swavlamban.',
    status: 'active',
    issuingAuthority: 'Commissionerate for Persons with Disabilities, Government of Maharashtra',
    officialSourceUrl: 'https://divyang.maharashtra.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Maharashtra'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Verify designated district medical board on swavlambancard.gov.in or divyang.maharashtra.gov.in.',
  },
  {
    id: 'state-karnataka-tax-facilitation',
    title: 'Karnataka — Department for Empowerment of Differently Abled & Senior Citizens',
    category: 'state_facilitation',
    plainLanguage:
      'Income-tax deductions follow Central CBDT rules. Use Karnataka Welfare Department or Swavlamban UDID portal to locate authorized Government medical authorities for Form 10-IA / disability certification.',
    status: 'active',
    issuingAuthority: 'Department for Empowerment of Differently Abled and Senior Citizens, Karnataka',
    officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Karnataka'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Verify district medical board and helpline details via dwdsc.karnataka.gov.in.',
  },
  {
    id: 'state-kerala-tax-facilitation',
    title: 'Kerala — Social Justice Department & State Medical Board Facilitation',
    category: 'state_facilitation',
    plainLanguage:
      'Income-tax deductions follow Central CBDT rules. Verify Kerala Government Medical Board assessments and UDID support centres via sjd.kerala.gov.in and swavlambancard.gov.in.',
    status: 'active',
    issuingAuthority: 'Social Justice Department, Government of Kerala',
    officialSourceUrl: 'https://sjd.kerala.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Kerala'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Verify district medical authority & local facilitation desk on sjd.kerala.gov.in.',
  },
  {
    id: 'state-tamil-nadu-tax-facilitation',
    title: 'Tamil Nadu — Welfare of Differently Abled Persons Department',
    category: 'state_facilitation',
    plainLanguage:
      'Income-tax deductions follow Central CBDT rules. Verify District Differently Abled Welfare Office (DDAWO) & designated Government Medical Board schedules on scd.tn.gov.in.',
    status: 'active',
    issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Government of Tamil Nadu',
    officialSourceUrl: 'https://www.scd.tn.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Tamil Nadu'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Verify DDAWO & Government medical board timings via scd.tn.gov.in.',
  },
  {
    id: 'state-uttar-pradesh-tax-facilitation',
    title: 'Uttar Pradesh — Divyangjan Sashaktikaran Vibhag & CMO Medical Board Route',
    category: 'state_facilitation',
    plainLanguage:
      'Income-tax deductions follow Central CBDT rules. Verify CMO office disability assessment schedules and Divyangjan facilitation in Uttar Pradesh via upswd.gov.in / swavlambancard.gov.in.',
    status: 'active',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities, Government of Uttar Pradesh',
    officialSourceUrl: 'https://upswd.gov.in/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Uttar Pradesh'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Verify district CMO Medical Board schedule via upswd.gov.in or swavlambancard.gov.in.',
  },
  {
    id: 'state-ladakh-ask-unavailable',
    title: 'Ladakh — Dedicated Regional Aaykar Sampark Kendra Schedule Unavailable',
    category: 'state_facilitation',
    plainLanguage:
      'Central Income Tax deductions apply identically across Ladakh, but state-specific offline ASK tax-clinic camp timings are currently unavailable here. Use the national e-filing portal (incometax.gov.in) or verify Leh/Kargil hospital medical board schedule on swavlambancard.gov.in.',
    status: 'unavailable',
    issuingAuthority: 'Income Tax Department / DEPwD (National fallback)',
    officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
    portalUrl: 'https://www.swavlambancard.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    jurisdiction: stateJurisdiction('Ladakh'),
    lastVerifiedAt: '2026-12-19',
    contactSummary: 'Local ASK schedule unavailable — use incometax.gov.in (1800-180-1961) or swavlambancard.gov.in.',
  },
];

function buildAllJurisdictionSupportRecords() {
  const coveredStates = new Set(
    RESEARCHED_JURISDICTION_RECORDS.flatMap((rec) => rec.jurisdiction?.states || [])
  );
  const placeholders = INDIAN_STATES_AND_UTS.filter((stateName) => !coveredStates.has(stateName)).map(
    (stateName) => ({
      id: `state-${stateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-facilitation`,
      title: `${stateName} — State Medical Board & Tax Facilitation Verification`,
      category: 'state_facilitation',
      plainLanguage: `Central Income Tax deductions (80U/80DD/154/127) apply across ${stateName}. State-specific offline medical board camp schedules and local tax facilitation desks for ${stateName} are awaiting live verification; verify directly on incometax.gov.in and swavlambancard.gov.in.`,
      status: 'awaiting_verification',
      issuingAuthority: `Central Board of Direct Taxes & ${stateName} Designated Medical Authority`,
      officialSourceUrl: 'https://www.incometax.gov.in/iec/foportal/',
      portalUrl: 'https://www.swavlambancard.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      jurisdiction: stateJurisdiction(stateName),
      lastVerifiedAt: '2026-12-19',
      contactSummary: `Unverified local schedule for ${stateName} — verify via incometax.gov.in or swavlambancard.gov.in.`,
    })
  );
  return Object.freeze([...RESEARCHED_JURISDICTION_RECORDS, ...placeholders]);
}

export const TAX_JURISDICTION_RECORDS = buildAllJurisdictionSupportRecords();
