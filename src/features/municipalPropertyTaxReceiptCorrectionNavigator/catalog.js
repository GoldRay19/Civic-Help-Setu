export const NAVIGATOR_META = Object.freeze({
  id: 'municipal-property-tax-receipt-correction-navigator',
  issueNumber: 7893,
  asOfDate: '2026-12-30',
  staleAfterDays: 180,
  disclaimer:
    'Independent civic preparation tool. Civic Help Setu is NOT affiliated with any municipal corporation, state government, bank, or ombudsman. Nothing entered here is submitted to any authority, and refund, credit, waiver, or turnaround outcomes are never guaranteed.',
  privacyWarning:
    'Do NOT enter Aadhaar, PAN, full bank account or card numbers, UPI IDs, OTPs, phone numbers, email addresses, or actual UPIC/PID/PTIN/UTR/RRN/receipt numbers. Use offline placeholders when submitting on the official municipal portal.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-mcd',
    authority: 'Assessment & Collection Department, Municipal Corporation of Delhi (MCD)',
    jurisdiction: 'NCT of Delhi — MCD',
    title: 'MCD Official Property Tax Portal',
    url: 'https://mcdonline.nic.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Use the official portal to look up receipt reprints, UPIC account ledgers, and rectification guidance issued for your zone.',
  },
  {
    id: 'src-bbmp',
    authority: 'Revenue Department, Bruhat Bengaluru Mahanagara Palike (BBMP)',
    jurisdiction: 'Karnataka — Bengaluru (BBMP)',
    title: 'BBMP Property Tax Portal',
    url: 'https://bbmptax.karnataka.gov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Primary official portal for SAS/PID property tax payment status, e-Khata linkage, and duplicate receipt download.',
  },
  {
    id: 'src-bmc',
    authority: 'Assessor & Collector Department, Brihanmumbai Municipal Corporation (BMC/MCGM)',
    jurisdiction: 'Maharashtra — Mumbai (BMC)',
    title: 'BMC Property Tax Portal',
    url: 'https://ptaxportal.mcgm.gov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Official portal for bill ledger lookup, online payment verification, and ward-level Assessor & Collector follow-up.',
  },
  {
    id: 'src-ghmc',
    authority: 'Revenue / Property Tax Wing, Greater Hyderabad Municipal Corporation (GHMC)',
    jurisdiction: 'Telangana — Hyderabad (GHMC)',
    title: 'GHMC Online Property Tax Payments Portal',
    url: 'https://onlinepayments.ghmc.gov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Official payment and receipt verification portal; verify current citizen-service instructions with the GHMC circle office.',
  },
  {
    id: 'src-ghmc-main',
    authority: 'Greater Hyderabad Municipal Corporation (GHMC)',
    jurisdiction: 'Telangana — Hyderabad (GHMC)',
    title: 'GHMC Main Civic Portal',
    url: 'https://www.ghmc.gov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Main municipal portal for department notices, grievance links, and circle office directory updates.',
  },
  {
    id: 'src-pmc',
    authority: 'Property Tax Department, Pune Municipal Corporation (PMC)',
    jurisdiction: 'Maharashtra — Pune (PMC)',
    title: 'PMC Property Tax Portal',
    url: 'https://propertytax.punecorporation.org/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-03-15',
    dataStatus: 'verified',
    notes: 'Verification date is older than 180 days as of 2026-12-30. Re-check the live URL and active ward counter notice before relying on portal menu labels.',
  },
  {
    id: 'src-gcc',
    authority: 'Revenue Department, Greater Chennai Corporation (GCC)',
    jurisdiction: 'Tamil Nadu — Chennai (GCC)',
    title: 'Greater Chennai Corporation Official Portal',
    url: 'https://chennaicorporation.gov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Official portal for zone/ward bill status, payment history, and Revenue Department contact references.',
  },
  {
    id: 'src-kmc',
    authority: 'Assessment-Collection Department, Kolkata Municipal Corporation (KMC)',
    jurisdiction: 'West Bengal — Kolkata (KMC)',
    title: 'Kolkata Municipal Corporation Official Portal',
    url: 'https://www.kmcgov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Official portal for Assessee Number ledger checks, receipt reprints, and Assessment-Collection unit notices.',
  },
  {
    id: 'src-amc',
    authority: 'Tax Department, Ahmedabad Municipal Corporation (AMC)',
    jurisdiction: 'Gujarat — Ahmedabad (AMC)',
    title: 'Ahmedabad Municipal Corporation Official Portal',
    url: 'https://ahmedabadcity.gov.in/',
    category: 'municipal_portal',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Official portal for Tenement Number tax lookup, online receipt reprints, and zone tax office details.',
  },
  {
    id: 'src-mohua',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
    jurisdiction: 'All India (Urban Governance Context)',
    title: 'MoHUA Official Website',
    url: 'https://mohua.gov.in/',
    category: 'policy_context',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'National urban-governance context only. Actual receipt correction forms, fees, and timelines are set by each municipality.',
  },
  {
    id: 'src-indiacode',
    authority: 'Ministry of Law and Justice, Government of India',
    jurisdiction: 'All India (Central & State Acts)',
    title: 'India Code — Digital Repository of Legislation',
    url: 'https://www.indiacode.nic.in/',
    category: 'statute',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'Consult your applicable State Municipal Act for formal account rectification, notice, and appeal procedures.',
  },
  {
    id: 'src-cpgrams',
    authority: 'DARPG, Government of India',
    jurisdiction: 'All India (General Public Grievance)',
    title: 'CPGRAMS — Public Grievance Portal',
    url: 'https://pgportal.gov.in/',
    category: 'escalation',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'General grievance escalation channel. It does not replace statutory municipal tax deadlines or bank chargeback windows.',
  },
  {
    id: 'src-rbi-cms',
    authority: 'Reserve Bank of India (RBI)',
    jurisdiction: 'All India (Banking & UPI Payment Disputes)',
    title: 'RBI Complaint Management System (CMS) — Integrated Ombudsman',
    url: 'https://cms.rbi.org.in/',
    category: 'payment_escalation',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    notes: 'For unresolved failed debits, duplicate UPI/bank charges, or delayed reversals after first raising the complaint with your bank/payment app. Official RBI helpline noted in RBI CMS guidance: 14440 / 14448.',
  },
  {
    id: 'src-local-fee-unavailable',
    authority: 'Local Municipal Corporation (Jurisdiction-Specific)',
    jurisdiction: 'Varies by Municipality / Ward',
    title: 'Receipt Correction Fee Schedule & Turnaround Notice',
    url: '',
    category: 'fee_and_timeline',
    lastVerifiedDate: null,
    dataStatus: 'unavailable',
    notes: 'No single nationwide fee or turnaround time exists. Verify directly on your municipal portal or printed counter notice instead of relying on estimates.',
  },
  {
    id: 'src-portal-vs-counter-conflict',
    authority: 'Municipal Portal FAQ vs. Local Ward Notice (Illustrative Conflict Pattern)',
    jurisdiction: 'Verify Locally Before Filing',
    title: 'Online vs. In-Person Correction Submission Channel',
    url: 'https://mohua.gov.in/',
    category: 'submission_channel',
    lastVerifiedDate: '2026-11-15',
    dataStatus: 'conflicting',
    notes: 'Where a portal FAQ says receipt mismatches are resolved online while a ward notice asks for an in-person signed memo, confirm the active instruction with the local tax office before visiting or paying again.',
  },
]);

export const MUNICIPALITIES = Object.freeze([
  {
    id: 'mcd',
    name: 'Municipal Corporation of Delhi (MCD)',
    state: 'NCT of Delhi',
    authorityLabel: 'Assessment & Collection Department (Zonal Office)',
    primaryIdLabel: 'UPIC (Unique Property Identification Code)',
    alternateTerms: ['UPIC', 'Unique Property Identification Code', 'Property Tax ID', 'A&C Receipt', 'Challan', 'PTR'],
    officeUnitLabel: 'Zone / Ward',
    sourceIds: ['src-mcd', 'src-local-fee-unavailable', 'src-portal-vs-counter-conflict'],
    receiptLabels: {
      billTerm: 'Self-Assessment / Property Tax Demand',
      ledgerTerm: 'UPIC Account Ledger / Payment History',
      paymentRefTerm: 'Portal Receipt / Bank Transaction Reference',
    },
    localNotes:
      'Confirm whether the issue is a receipt reprint mismatch or a self-assessment return entry error before choosing a correction request type on the MCD portal.',
  },
  {
    id: 'bbmp',
    name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    state: 'Karnataka',
    authorityLabel: 'Revenue Department — Assistant Revenue Officer (ARO) / Ward Office',
    primaryIdLabel: 'PID (Property Identification Number) / SAS Application Number',
    alternateTerms: ['PID', 'SAS', 'SAS Application Number', 'e-Khata', 'Khata', 'EPID', 'BBMP Challan'],
    officeUnitLabel: 'Zone / Ward / ARO Jurisdiction',
    sourceIds: ['src-bbmp', 'src-local-fee-unavailable', 'src-portal-vs-counter-conflict'],
    receiptLabels: {
      billTerm: 'SAS Property Tax Return / Demand',
      ledgerTerm: 'Year-wise Payment Receipt Status',
      paymentRefTerm: 'Bank Challan / Online Payment Reference',
    },
    localNotes:
      'Verify whether the payment is reflected under the linked PID / SAS application number. If paid against an older application number, keep both redacted references noted offline.',
  },
  {
    id: 'bmc',
    name: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    state: 'Maharashtra',
    authorityLabel: 'Assessor & Collector Department (Ward Tax Office)',
    primaryIdLabel: 'Property Account Number / SAC Number',
    alternateTerms: ['SAC', 'Property Account Number', 'CVS', 'Ward Account', 'Bill No', 'Assessor & Collector'],
    officeUnitLabel: 'Administrative Ward',
    sourceIds: ['src-bmc', 'src-local-fee-unavailable', 'src-portal-vs-counter-conflict'],
    receiptLabels: {
      billTerm: 'Property Tax Bill (Capital Value System)',
      ledgerTerm: 'Account Outstanding & Payment History',
      paymentRefTerm: 'Receipt / Electronic Payment Reference',
    },
    localNotes:
      'Check the administrative ward printed on the bill before submitting a reconciliation request to the Assessor & Collector Department.',
  },
  {
    id: 'ghmc',
    name: 'Greater Hyderabad Municipal Corporation (GHMC)',
    state: 'Telangana',
    authorityLabel: 'Revenue / Property Tax Wing (Circle Office)',
    primaryIdLabel: 'PTIN (Property Tax Identification Number)',
    alternateTerms: ['PTIN', 'Property Tax Identification Number', 'Circle Office', 'Demand Notice', 'Assessment Number'],
    officeUnitLabel: 'Circle / Ward',
    sourceIds: ['src-ghmc', 'src-ghmc-main', 'src-local-fee-unavailable'],
    receiptLabels: {
      billTerm: 'Property Tax Demand / Half-Yearly Assessment',
      ledgerTerm: 'PTIN Payment & Arrears Statement',
      paymentRefTerm: 'Online Receipt / Bank Reference',
    },
    localNotes:
      'Cross-check both the online payment portal receipt status and the main GHMC civic portal notices for your circle office.',
  },
  {
    id: 'pmc',
    name: 'Pune Municipal Corporation (PMC)',
    state: 'Maharashtra',
    authorityLabel: 'Property Tax Department (Ward / Regional Office)',
    primaryIdLabel: 'Property ID / Section-Ward-Account Number',
    alternateTerms: ['Property ID', 'PMC Account', 'Peth / Ward No', 'Section-Peth-Account', 'Tax Bill'],
    officeUnitLabel: 'Ward / Regional Office / Peth',
    sourceIds: ['src-pmc', 'src-local-fee-unavailable', 'src-portal-vs-counter-conflict'],
    receiptLabels: {
      billTerm: 'Property Tax Bill / Demand Notice',
      ledgerTerm: 'Account Receipt & Arrears Ledger',
      paymentRefTerm: 'Receipt No. / Transaction Reference',
    },
    localNotes:
      'The stored PMC portal verification date is stale (>180 days). Re-verify the active portal menu, ward desk address, and current correction form directly on PMC before acting.',
  },
  {
    id: 'gcc',
    name: 'Greater Chennai Corporation (GCC)',
    state: 'Tamil Nadu',
    authorityLabel: 'Revenue Department (Zone / Division Office)',
    primaryIdLabel: 'Zone-Ward-Bill Number (Assessment Number)',
    alternateTerms: ['Bill No', 'Zone-Ward-Bill', 'Assessment Number', 'CMC', 'Half-Yearly Tax', 'Division'],
    officeUnitLabel: 'Zone / Ward / Division',
    sourceIds: ['src-gcc', 'src-local-fee-unavailable'],
    receiptLabels: {
      billTerm: 'Half-Yearly Property Tax Assessment',
      ledgerTerm: 'Bill-wise Payment Collection Ledger',
      paymentRefTerm: 'Online Receipt / Gateway Reference',
    },
    localNotes:
      'Because Chennai uses Zone-Ward-Bill identifiers, confirm the zone and division prefix from a prior official bill offline before filing a mismatch request.',
  },
  {
    id: 'kmc',
    name: 'Kolkata Municipal Corporation (KMC)',
    state: 'West Bengal',
    authorityLabel: 'Assessment-Collection Department (Borough / Unit Office)',
    primaryIdLabel: 'Assessee Number',
    alternateTerms: ['Assessee Number', 'Assessee No', 'Borough', 'Premises No', 'PD Bill', 'Suspense Account'],
    officeUnitLabel: 'Borough / Ward / Assessment Unit',
    sourceIds: ['src-kmc', 'src-local-fee-unavailable'],
    receiptLabels: {
      billTerm: 'Property Tax Bill / PD / Supplementary Bill',
      ledgerTerm: 'Assessee Ledger & Suspense Reconciliation',
      paymentRefTerm: 'Official Receipt / Bank Scroll Reference',
    },
    localNotes:
      'Verify the Assessee Number and premises/ward details with the Assessment-Collection Department unit listed on your official bill.',
  },
  {
    id: 'amc',
    name: 'Ahmedabad Municipal Corporation (AMC)',
    state: 'Gujarat',
    authorityLabel: 'Tax Department (Zone / Ward Civic Centre)',
    primaryIdLabel: 'Tenement Number',
    alternateTerms: ['Tenement Number', 'Tenement No', 'Tax Bill', 'Civic Centre', 'Ward Tax'],
    officeUnitLabel: 'Zone / Ward',
    sourceIds: ['src-amc', 'src-local-fee-unavailable'],
    receiptLabels: {
      billTerm: 'Annual Municipal Property Tax Bill',
      ledgerTerm: 'Tenement Payment History',
      paymentRefTerm: 'Receipt / e-Challan Reference',
    },
    localNotes:
      'Confirm whether the Tenement Number printed on the bill matches the receipt ledger before requesting an account transfer or spelling update.',
  },
  {
    id: 'other',
    name: 'Other / Unlisted Municipality or Nagar Palika',
    state: 'Any State / UT',
    authorityLabel: 'Local Urban Local Body (Municipal Corporation / Municipal Council / Nagar Panchayat) — Revenue or Tax Section',
    primaryIdLabel: 'Local Property Account / Assessment / Holding / House Tax Number',
    alternateTerms: ['Holding Number', 'House Tax No', 'Assessment No', 'Municipal Account', 'Nagar Palika', 'Nagar Nigam', 'ULB'],
    officeUnitLabel: 'Ward / Zone / Circle',
    sourceIds: ['src-local-fee-unavailable', 'src-mohua', 'src-indiacode'],
    receiptLabels: {
      billTerm: 'Local Property / House Tax Demand Bill',
      ledgerTerm: 'Municipal Tax Payment Ledger',
      paymentRefTerm: 'Official Counter Receipt / Bank Reference',
    },
    localNotes:
      'This municipality is not in the pre-verified directory. Do NOT guess a portal URL from search ads. Locate the official .gov.in / .nic.in site via your printed demand bill or state urban-development department directory.',
  },
]);

export const DISCREPANCY_TYPES = Object.freeze([
  {
    id: 'payment_debited_no_receipt',
    label: 'Money debited from bank/UPI, but no municipal receipt issued',
    routing: 'bank_and_municipality',
    plainSummary:
      'Payment may be pending settlement, auto-reversed by your bank, or sitting unmapped in a municipal suspense ledger. Check settlement status before paying a second time.',
    separateWarning:
      'Do not immediately make a duplicate payment without checking bank settlement status and obtaining written confirmation of failed/pending status.',
  },
  {
    id: 'receipt_not_reflected_in_ledger',
    label: 'Receipt exists, but payment still shows unpaid / arrears in account',
    routing: 'municipality_reconciliation',
    plainSummary:
      'Commonly a ledger posting lag or mapping mismatch between payment gateway scroll and the property account. Request manual ledger reconciliation with redacted copies attached only through official channels.',
    separateWarning:
      'Receipt posting correction is separate from challenging the underlying property tax rate or built-up area assessment.',
  },
  {
    id: 'wrong_property_account',
    label: 'Payment credited to wrong property ID / assessment / tenement',
    routing: 'municipality_reconciliation',
    plainSummary:
      'A typo in the property identifier or using a neighbour/previous unit number sends credit to another account. Request payment transfer/re-allocation using the official municipal procedure.',
    separateWarning:
      'Outcome depends on municipal verification of both accounts; never assume an automatic reversal.',
  },
  {
    id: 'name_spelling_on_receipt',
    label: 'Owner name spelling or mailing address typo on receipt',
    routing: 'municipality_record',
    plainSummary:
      'Minor typographical corrections usually follow a separate clerical-correction workflow from ownership transfer (mutation) after sale or inheritance.',
    separateWarning:
      'Do not confuse a receipt spelling fix with a formal property title mutation or ownership transfer request.',
  },
  {
    id: 'wrong_period_or_category',
    label: 'Wrong financial year, financial period, or duplicate receipt amount',
    routing: 'municipality_reconciliation',
    plainSummary:
      'If the receipt shows the wrong financial year, half-year cycle, or mismatched paid amount compared to bank debit, request period/amount reconciliation with proof of both records.',
    separateWarning:
      'If the dispute is about how tax was calculated (usage, carpet area, rebate), use the municipal assessment objection process instead.',
  },
  {
    id: 'double_payment',
    label: 'Duplicate payment debited twice for the same tax period',
    routing: 'bank_and_municipality',
    plainSummary:
      'Check whether one debit is an automatic reversal candidate with your bank/UPI app and whether both transactions created municipal receipts before asking for adjustment or refund.',
    separateWarning:
      'Refund vs. carry-forward adjustment policies differ across municipalities; confirm locally without assuming cash refund.',
  },
]);

export const APPLICANT_ROLES = Object.freeze([
  { id: 'owner', label: 'Property owner / taxpayer named on the bill' },
  {
    id: 'authorised_representative',
    label: 'Authorised representative / family member / tenant acting with consent',
  },
]);

export const PAYMENT_CHANNELS = Object.freeze([
  { id: 'upi', label: 'UPI app / QR payment' },
  { id: 'netbanking_card', label: 'Net banking / debit or credit card via portal' },
  { id: 'counter_cheque_dd', label: 'Municipal counter / cash / cheque / DD' },
  { id: 'third_party_centre', label: 'Citizen service centre / authorised bank branch' },
  { id: 'unsure', label: 'Not sure / mixed payment records' },
]);

export const TERMINOLOGY_GLOSSARY = Object.freeze([
  {
    term: 'UPIC',
    meaning: 'Unique Property Identification Code used to identify a property account in Delhi (MCD).',
    municipalityId: 'mcd',
  },
  {
    term: 'PID / SAS / e-Khata',
    meaning: 'Property Identification Number, Self-Assessment Scheme application number, and electronic Khata record used in Bengaluru (BBMP).',
    municipalityId: 'bbmp',
  },
  {
    term: 'SAC / CVS Account',
    meaning: 'Street/Property Account Code under the Capital Value System bill used in Mumbai (BMC).',
    municipalityId: 'bmc',
  },
  {
    term: 'PTIN',
    meaning: 'Property Tax Identification Number printed on demand notices in Hyderabad (GHMC).',
    municipalityId: 'ghmc',
  },
  {
    term: 'Section-Peth-Account / Property ID',
    meaning: 'Legacy regional section/peth and account identifier format used on bills in Pune (PMC).',
    municipalityId: 'pmc',
  },
  {
    term: 'Zone-Ward-Bill No',
    meaning: 'Composite zone, ward/division, and bill identifier format used in Chennai (GCC).',
    municipalityId: 'gcc',
  },
  {
    term: 'Assessee Number',
    meaning: 'Primary taxpayer assessment account number used in Kolkata (KMC).',
    municipalityId: 'kmc',
  },
  {
    term: 'Tenement Number',
    meaning: 'Unique property unit tax account identifier used in Ahmedabad (AMC).',
    municipalityId: 'amc',
  },
  {
    term: 'Holding Number / House Tax No',
    meaning: 'Common terminology in many Municipal Councils, Nagar Nigams, and Nagar Palikas across Indian states.',
    municipalityId: 'other',
  },
  {
    term: 'UTR / RRN / Challan Ref',
    meaning: 'Bank or UPI settlement reference kept strictly offline; share only through verified official municipal or bank channels.',
    municipalityId: null,
  },
]);

export const SAFE_DOCUMENT_GUIDANCE = Object.freeze([
  {
    id: 'doc-demand-bill',
    label: 'Latest official property tax bill / demand notice showing authority name and ward/zone',
    safeHandling: 'Keep the full copy offline; mask barcodes or personal phone numbers if not required.',
    requiredFor: 'all',
  },
  {
    id: 'doc-payment-proof',
    label: 'Bank/UPI payment debit screenshot or counter receipt showing date, amount, and settlement status',
    safeHandling: 'Crop/redact unrelated transactions, full account number, card digits, and UPI balance.',
    requiredFor: 'all',
  },
  {
    id: 'doc-portal-status',
    label: 'Dated screenshot of the municipal portal showing unpaid arrears or missing/mismatched receipt',
    safeHandling: 'Capture only the relevant status panel and date/time; do not enter the ID into third-party tools.',
    requiredFor: 'all',
  },
  {
    id: 'doc-prior-receipt',
    label: 'Previous year official receipt (for confirming exact spelling, ward prefix, or identifier format)',
    safeHandling: 'Redact extra family names or contact details when sharing informally for guidance.',
    requiredFor: 'municipality_record',
  },
  {
    id: 'doc-bank-response',
    label: 'Bank/payment-app complaint ticket or settlement status email (for debited/duplicate payments)',
    safeHandling: 'Do NOT attach OTPs, ATM PINs, or full passbook pages.',
    requiredFor: 'bank_and_municipality',
  },
  {
    id: 'doc-auth-letter',
    label: 'Signed authorisation letter from property owner (only if acting as representative)',
    safeHandling: 'Confirm locally whether the municipality requires a specific format or ID verification.',
    requiredFor: 'authorised_representative',
  },
  {
    id: 'doc-correction-memo',
    label: 'Brief written cover note listing exact discrepancy and requested ledger/receipt check',
    safeHandling: 'Insert actual IDs and payment references ONLY on the official portal or signed offline submission.',
    requiredFor: 'all',
  },
]);
