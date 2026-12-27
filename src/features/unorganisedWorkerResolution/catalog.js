/**
 * @file catalog.js
 * @description Source-linked rule records, 5-tier jurisdiction boundaries,
 * service-centre support routes, duplicate-profile resolution scenarios,
 * required-vs-optional evidence items, plain-language glossary, and
 * multilingual-ready UI copy for Unorganised Worker Scheme Enrollment and
 * Duplicate Profile Resolution (#6103).
 *
 * All official URLs below are verified government portals already recorded in
 * this repository. Unverified State/UT, District, Municipal, and local-centre
 * details are explicitly marked as unverified or unavailable rather than
 * fabricated. No personal data, live case statuses, fees, or invented contacts
 * appear in this file.
 */

export const DATASET_VERSION = '6103.2026-12-27.1';
export const DEFAULT_VERIFIED_AT = '2026-12-24';

export const JURISDICTION_SCOPES = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_LABELS = Object.freeze({
  national: 'National',
  state: 'State / UT',
  district: 'District',
  municipal: 'Municipal / Local Body',
  agency: 'Agency-Specific',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
]);

export const VERIFICATION_STATUS_META = Object.freeze({
  verified: {
    label: 'Verified published source',
    tone: 'ok',
    description: 'Checked against a linked official government source within the review period.',
  },
  unverified: {
    label: 'Unverified — confirm directly',
    tone: 'warn',
    description: 'Not yet verified against a current official circular or portal page.',
  },
  stale: {
    label: 'Stale — review overdue',
    tone: 'warn',
    description: 'Past the scheduled review window. Rules, steps, or links may have changed.',
  },
  conflicting: {
    label: 'Conflicting sources — flagged',
    tone: 'danger',
    description: 'Two or more official references disagree or leave a rule unclear. Confirm with the authority.',
  },
  incomplete: {
    label: 'Incomplete record — review needed',
    tone: 'warn',
    description: 'Required provenance fields (authority, URL, or dates) are missing from this record.',
  },
  unavailable: {
    label: 'Unavailable locally',
    tone: 'muted',
    description: 'No verified public contact or local portal record is published here yet.',
  },
  superseded: {
    label: 'Superseded — historical version',
    tone: 'muted',
    description: 'Replaced by a newer version or official amendment. Kept for audit history only.',
  },
});

export const RULE_RECORDS = Object.freeze([
  {
    id: 'nat-eshram-objectives',
    title: 'e-Shram National Database objectives and scope',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'national',
    sourceUrl: 'https://eshram.gov.in/e-shram-objectives',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 180,
    verificationStatus: 'verified',
    version: '2.0',
    category: 'enrollment',
    summary: 'Establishes e-Shram as a national database for unorganised workers. It helps map workers to welfare schemes but is not an automatic cash-transfer or pension entitlement by itself.',
    caveat: 'Registration does not guarantee approval for any separate scheme benefit. Check each scheme independently.',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2024-08-01',
        summary: 'Initial repository record linking e-Shram overview pages.',
        status: 'superseded',
      },
      {
        version: '2.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Aligned with repository issue #3797 verification and clarified non-automatic benefit caveats.',
        status: 'verified',
      },
    ],
  },
  {
    id: 'nat-eshram-portal',
    title: 'e-Shram official portal — registration and self-service update',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'national',
    sourceUrl: 'https://eshram.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 180,
    verificationStatus: 'verified',
    version: '2.0',
    category: 'enrollment',
    summary: 'Official destination for worker self-registration, profile updates, and published portal advisories. Never enter OTPs, passwords, or Aadhaar numbers in unofficial tools or third-party forms.',
    caveat: 'Civic Help Setu does not connect to or submit forms on e-Shram.',
    amendmentHistory: [
      {
        version: '2.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Verified portal root URL against Ministry directory.',
        status: 'verified',
      },
    ],
  },
  {
    id: 'nat-eshram-faqs',
    title: 'e-Shram FAQs — exclusions, updates, and duplicate profile guidance',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'national',
    sourceUrl: 'https://eshram.gov.in/faqs',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 120,
    verificationStatus: 'verified',
    version: '2.0',
    category: 'duplicate_resolution',
    summary: 'Published answers covering profile updates, eligibility exclusions to verify (such as EPFO/ESIC membership or income-tax payer status), and portal help steps.',
    caveat: 'FAQ wording can change without notice. Always read the live page before acting.',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-06-15',
        summary: 'Recorded portal FAQ URL for update guidance.',
        status: 'superseded',
      },
      {
        version: '2.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Flagged FAQ for 120-day review cycle because update rules may evolve.',
        status: 'verified',
      },
    ],
  },
  {
    id: 'nat-eshram-gms',
    title: 'e-Shram Grievance Management System (GMS)',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'national',
    sourceUrl: 'https://gms.eshram.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 120,
    verificationStatus: 'verified',
    version: '1.1',
    category: 'grievance',
    summary: 'Official grievance destination for raising issues such as duplicate records, stuck profile updates, or portal errors directly with the administering ministry.',
    caveat: 'Do not post live status claims or private complaint IDs on Civic Help Setu.',
    amendmentHistory: [
      {
        version: '1.1',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Confirmed official GMS destination recorded in repo.',
        status: 'verified',
      },
    ],
  },
  {
    id: 'nat-social-security-code',
    title: 'Code on Social Security, 2020 — reference text',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'national',
    sourceUrl: 'https://labour.gov.in/whatsnew/code-social-security-2020',
    publicationDate: '2020-09-29',
    effectiveDate: null,
    lastVerifiedAt: '2025-08-01',
    reviewIntervalDays: 180,
    verificationStatus: 'stale',
    version: '1.0',
    category: 'enrollment',
    summary: 'Statutory framework reference for social security definitions affecting unorganised, gig, and platform workers.',
    caveat: 'Effective dates and state rules may be notified separately. Verify current enforcement status before relying on this record.',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-08-01',
        summary: 'Linked statutory reference; effective date remains unconfirmed for individual provisions.',
        status: 'stale',
      },
    ],
  },
  {
    id: 'nat-eshram-legacy-guidelines',
    title: 'Archived e-Shram guidelines (superseded reference)',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'national',
    sourceUrl: 'https://eshram.gov.in/guidelines',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2025-01-15',
    reviewIntervalDays: 180,
    verificationStatus: 'superseded',
    version: '0.9',
    category: 'enrollment',
    summary: 'Retained strictly for historical version comparison. Check the current e-Shram portal and FAQs for active instructions.',
    caveat: 'Superseded by newer portal instructions; do not cite as current operational rule.',
    amendmentHistory: [
      {
        version: '0.9',
        date: '2025-01-15',
        summary: 'Marked superseded during repository provenance audit.',
        status: 'superseded',
      },
    ],
  },
  {
    id: 'state-board-enrolment',
    title: 'State / UT Labour Welfare Board & BOCW enrolment rules',
    issuingAuthority: 'Respective State / UT Labour Department or Welfare Board',
    jurisdiction: 'state',
    sourceUrl: 'https://services.india.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 90,
    verificationStatus: 'unverified',
    version: '1.0',
    category: 'enrollment',
    summary: 'State and Union Territory boards maintain their own eligibility rules, renewal schedules, fees, and benefit lists separate from the national e-Shram database.',
    caveat: 'No individual State/UT board circular is verified in this guide yet. Confirm directly with your State/UT Labour Department.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Recorded generic national discovery portal until state-specific circulars are reviewed.',
        status: 'unverified',
      },
    ],
  },
  {
    id: 'state-portability-conflict',
    title: 'Inter-state migration & dual State/UT board registration',
    issuingAuthority: 'Origin and Destination State / UT Labour Departments',
    jurisdiction: 'state',
    sourceUrl: 'https://www.labour.gov.in/offerings',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 90,
    verificationStatus: 'conflicting',
    version: '1.0',
    category: 'duplicate_resolution',
    summary: 'Procedures for moving or reconciling worker board records across two States/UTs differ by state. Some states prohibit dual active board membership while allowing separate e-Shram database entries.',
    caveat: 'Conflicting guidance across jurisdictions: confirm written rules with both the prior and destination authorities.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Flagged as conflicting because portability and cancellation steps vary between State/UT boards.',
        status: 'conflicting',
      },
    ],
  },
  {
    id: 'district-csc-verification',
    title: 'District Labour Office / Assistant Labour Commissioner desk',
    issuingAuthority: 'District Labour Office (State / UT Administration)',
    jurisdiction: 'district',
    sourceUrl: '',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: null,
    reviewIntervalDays: 90,
    verificationStatus: 'unavailable',
    version: '1.0',
    category: 'service_centre',
    summary: 'District offices typically handle escalated board disputes, duplicate cancellation approvals, or offline grievance submissions when self-service updates fail.',
    caveat: 'Local office addresses, timings, and phone numbers are unavailable here and must not be guessed. Confirm via your State/UT portal.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Placeholder record to separate district responsibilities without fabricating contacts.',
        status: 'unavailable',
      },
    ],
  },
  {
    id: 'municipal-facilitation-desk',
    title: 'Municipal ward / Urban Local Body facilitation counter',
    issuingAuthority: 'Municipal Corporation / Nagar Palika / Panchayat',
    jurisdiction: 'municipal',
    sourceUrl: '',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: null,
    reviewIntervalDays: 90,
    verificationStatus: 'incomplete',
    version: '1.0',
    category: 'service_centre',
    summary: 'Some local bodies run facilitation desks for street vendors, urban wage workers, or sanitation workers. Scope and fees vary locally.',
    caveat: 'Incomplete record: local circular URL, effective date, and official fee schedule are not verified in this workspace.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Marked incomplete to avoid inventing municipal office rules.',
        status: 'incomplete',
      },
    ],
  },
  {
    id: 'agency-csc-locator',
    title: 'Common Service Centres (CSC) — official centre locator',
    issuingAuthority: 'CSC e-Governance Services India Limited (MeitY ecosystem)',
    jurisdiction: 'agency',
    sourceUrl: 'https://locator.csccloud.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 120,
    verificationStatus: 'verified',
    version: '1.0',
    category: 'service_centre',
    summary: 'Official locator to identify authorised assisted-registration centres when biometric help or offline assistance is needed.',
    caveat: 'Confirm any authorised service charge directly on the official portal or printed centre rate board. Never share your OTP.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Linked official CSC locator already recorded in repository.',
        status: 'verified',
      },
    ],
  },
  {
    id: 'agency-csc-main',
    title: 'Digital Seva / CSC official portal',
    issuingAuthority: 'CSC e-Governance Services India Limited',
    jurisdiction: 'agency',
    sourceUrl: 'https://csc.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 180,
    verificationStatus: 'verified',
    version: '1.0',
    category: 'service_centre',
    summary: 'Agency portal describing CSC-assisted citizen services. CSC centres facilitate applications; they do not make official eligibility or duplicate-cancellation decisions.',
    caveat: 'Always collect an official printed acknowledgement receipt and verify the URL.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Verified agency portal URL recorded in repository.',
        status: 'verified',
      },
    ],
  },
  {
    id: 'agency-labour-grievance',
    title: 'Ministry of Labour & Employment grievance redressal page',
    issuingAuthority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'agency',
    sourceUrl: 'https://labour.gov.in/grievance-redressal',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: DEFAULT_VERIFIED_AT,
    reviewIntervalDays: 180,
    verificationStatus: 'verified',
    version: '1.0',
    category: 'grievance',
    summary: 'Published grievance redressal escalation path for matters outside routine self-service profile updates.',
    caveat: 'Use only when your issue falls under the administering authority; municipal or state board claims follow separate escalation chains.',
    amendmentHistory: [
      {
        version: '1.0',
        date: DEFAULT_VERIFIED_AT,
        summary: 'Linked official grievance redressal reference.',
        status: 'verified',
      },
    ],
  },
]);

export const STATE_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands',
  'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
]);

export const WORKER_CATEGORIES = Object.freeze([
  { id: 'construction', label: 'Construction / building worker', relatedPath: '/construction-worker-welfare' },
  { id: 'domestic', label: 'Domestic worker', relatedPath: '/domestic-worker-welfare' },
  { id: 'street-vendor', label: 'Street vendor / hawker', relatedPath: '/street-vendor-certificate' },
  { id: 'gig-platform', label: 'Gig / platform worker', relatedPath: '/gig-worker-registration-journey' },
  { id: 'home-based', label: 'Home-based / piece-rate worker', relatedPath: null },
  { id: 'agriculture', label: 'Agricultural / casual wage worker', relatedPath: null },
  { id: 'other', label: 'Other or mixed unorganised work', relatedPath: null },
]);

export const REGISTRATION_PORTALS = Object.freeze([
  { id: 'eshram', label: 'e-Shram (National database)' },
  { id: 'state-labour-board', label: 'State / UT Labour Welfare Board' },
  { id: 'bocw-board', label: 'BOCW Construction Welfare Board' },
  { id: 'csc-assisted', label: 'CSC / Seva Kendra assisted entry' },
  { id: 'unsure', label: 'Not sure / need to verify' },
]);

export const ISSUE_TYPES = Object.freeze([
  { id: 'new-enrollment', label: 'New scheme enrollment readiness' },
  { id: 'duplicate-profile', label: 'Two or more worker profiles found' },
  { id: 'mobile-mismatch', label: 'Old or lost mobile number blocking update' },
  { id: 'name-dob-mismatch', label: 'Spelling or date mismatch across records' },
  { id: 'migration-overlap', label: 'Records in both prior and current State/UT' },
  { id: 'scheme-gap', label: 'Registered on database, welfare benefit missing' },
]);

export const JOURNEY_STEPS = Object.freeze([
  {
    id: 'step-scope',
    order: 1,
    title: 'Confirm which authority owns your record',
    plainLanguage: 'Separate the national e-Shram database from State/UT welfare boards and municipal vendor registers. One registration does not automatically enrol you in another.',
    officialNextStep: 'Check the portal name printed on your existing acknowledgement before starting any new registration.',
    jurisdiction: 'national',
  },
  {
    id: 'step-readiness',
    order: 2,
    title: 'Review eligibility exclusions before applying',
    plainLanguage: 'Do not assume automatic eligibility or cash payouts. Check whether EPFO/ESIC membership, income-tax filing, or age rules apply to the exact scheme you want.',
    officialNextStep: 'Read the active eligibility criteria on the official scheme page or ask an authorised desk.',
    jurisdiction: 'national',
  },
  {
    id: 'step-duplicate-check',
    order: 3,
    title: 'Compare non-sensitive details for duplicate entries',
    plainLanguage: 'Duplicate profiles often happen after a mobile change, a second visit to a service centre, or moving to another state. Compare only safe details here—never enter full Aadhaar, UAN, or OTPs.',
    officialNextStep: 'If two records appear likely, pause before creating a third registration and ask the authority which record should be kept or deactivated.',
    jurisdiction: 'agency',
  },
  {
    id: 'step-evidence',
    order: 4,
    title: 'Gather required vs. optional evidence categories',
    plainLanguage: 'Carry only the document categories the official authority asks for. Keep originals with you and protect personal numbers.',
    officialNextStep: 'Verify whether self-attested copies, online e-KYC, or in-person verification is required by that specific office.',
    jurisdiction: 'state',
  },
  {
    id: 'step-centre',
    order: 5,
    title: 'Choose self-service portal or verified service centre',
    plainLanguage: 'Use the official portal directly if you can authenticate safely. If you need biometric or language help, locate an authorised CSC or District Labour Office independently.',
    officialNextStep: 'Confirm any official fee notice on the centre board and collect a dated acknowledgement receipt.',
    jurisdiction: 'district',
  },
  {
    id: 'step-track',
    order: 6,
    title: 'Keep a separate private chronology and escalate if stuck',
    plainLanguage: 'Your notes help you stay organised, but they are not official case status. If an update or duplicate removal stalls, use the official grievance portal.',
    officialNextStep: 'Keep your dated reference safe offline and cite the published source when contacting the grievance desk.',
    jurisdiction: 'agency',
  },
]);

export const EVIDENCE_ITEMS = Object.freeze([
  {
    id: 'ev-ack-note',
    label: 'Masked reference / acknowledgement date from prior registration (last 4 characters only)',
    requirement: 'required',
    stage: 'step-duplicate-check',
    explanation: 'Helps staff locate an earlier entry without exposing full identity numbers.',
  },
  {
    id: 'ev-authority-confirm',
    label: 'Confirmed issuing portal or board name (e-Shram vs. State/UT board)',
    requirement: 'required',
    stage: 'step-scope',
    explanation: 'Prevents submitting a duplicate request to the wrong department.',
  },
  {
    id: 'ev-id-category',
    label: 'Identity proof category checked against the official checklist (keep actual document private)',
    requirement: 'required',
    stage: 'step-evidence',
    explanation: 'Do not upload or type the number into this guide.',
  },
  {
    id: 'ev-occupation-proof',
    label: 'Work or occupation proof category required by the chosen State/UT board (if applicable)',
    requirement: 'required',
    stage: 'step-evidence',
    explanation: 'Separate welfare boards often ask for work-day certificates or trade proof.',
  },
  {
    id: 'ev-mismatch-note',
    label: 'Plain-language summary of which field differs (spelling, mobile, state, or occupation)',
    requirement: 'optional',
    stage: 'step-duplicate-check',
    explanation: 'Speeds up enquiries at a service centre without writing sensitive values.',
  },
  {
    id: 'ev-old-receipt',
    label: 'Earlier CSC / Seva Kendra payment or submission acknowledgement date (optional)',
    requirement: 'optional',
    stage: 'step-centre',
    explanation: 'Useful when asking why a previous assisted update did not complete.',
  },
  {
    id: 'ev-migration-record',
    label: 'Prior State/UT cancellation or NOC enquiry note (only if you moved between states)',
    requirement: 'optional',
    stage: 'step-track',
    explanation: 'Required by some State/UT boards before registering in a new state.',
  },
]);

export const DUPLICATE_SCENARIOS = Object.freeze([
  {
    id: 'dup-mobile-change',
    title: 'Changed mobile number led to a second registration attempt',
    whyItHappens: 'Workers who lose access to an older mobile number sometimes create a fresh profile instead of updating the existing one.',
    safeNextStep: 'Use the official account recovery or assisted update route at an authorised CSC. Ask whether the older entry should be updated rather than duplicated.',
    avoid: 'Do not share OTPs with an agent and do not submit a third registration.',
  },
  {
    id: 'dup-self-and-csc',
    title: 'Both self-registration and CSC-assisted registration were tried',
    whyItHappens: 'A delayed acknowledgement receipt can look like a failed attempt, prompting a repeat visit to a service centre.',
    safeNextStep: 'Compare dates and masked acknowledgements side by side. If two records exist, file a duplicate-profile enquiry via the official GMS portal.',
    avoid: 'Do not assume Civic Help Setu can merge or cancel records.',
  },
  {
    id: 'dup-interstate',
    title: 'Active State/UT welfare records in two different states',
    whyItHappens: 'Migrant workers may register with a new state board without cancelling an earlier state board record.',
    safeNextStep: 'Confirm written cancellation or portability rules with both State/UT Labour Departments before claiming benefits.',
    avoid: 'Do not assume e-Shram automatically transfers a State/UT board membership.',
  },
  {
    id: 'dup-name-spelling',
    title: 'Name, date-of-birth, or occupation mismatch across cards',
    whyItHappens: 'Transliteration differences or typos at assisted counters can cause separate unlinked entries.',
    safeNextStep: 'List which field category differs (without typing private values) and request official correction guidance from the issuing authority.',
    avoid: 'Do not alter official documents or rely on unverified middlemen.',
  },
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'e-Shram / NDUW',
    plainMeaning: 'India’s National Database of Unorganised Workers. It is a central worker record, not a cash-transfer scheme by itself.',
  },
  {
    term: 'UAN (Universal Account Number)',
    plainMeaning: 'A 12-digit number issued on an e-Shram card. Never type your full UAN into public forms or unverified websites.',
  },
  {
    term: 'CSC / Seva Kendra',
    plainMeaning: 'Authorised Common Service Centre or state facilitation desk that helps workers submit forms or biometric updates.',
  },
  {
    term: 'NCO code',
    plainMeaning: 'National Classification of Occupations code used by portals to label the type of work you do.',
  },
  {
    term: 'EPFO / ESIC',
    plainMeaning: 'Formal-sector provident fund and employee health-insurance bodies. Active membership can exclude a worker from some unorganised-worker registrations.',
  },
  {
    term: 'BOCW Board',
    plainMeaning: 'Building and Other Construction Workers welfare board run separately by each State/UT government.',
  },
  {
    term: 'e-KYC',
    plainMeaning: 'Electronic identity check performed only on an official government portal or authorised centre.',
  },
  {
    term: 'DBT',
    plainMeaning: 'Direct Benefit Transfer to a linked bank account when a separate eligible scheme approves a payment.',
  },
  {
    term: 'GMS',
    plainMeaning: 'Grievance Management System — the official portal used to raise e-Shram record issues.',
  },
]);

export const MYTH_VS_FACT = Object.freeze([
  {
    myth: 'An e-Shram card sends automatic monthly money or a guaranteed pension.',
    fact: 'Published Ministry objectives describe e-Shram as a worker database. Separate schemes have independent eligibility rules and applications.',
  },
  {
    myth: 'A civic helper website can merge duplicate profiles or approve your scheme.',
    fact: 'Only the official issuing authority can modify, merge, deactivate, or approve government records.',
  },
  {
    myth: 'One State/UT welfare board card automatically works across all states.',
    fact: 'Each State/UT board publishes its own rules, fees, and renewal terms. Always confirm portability with both states.',
  },
]);

export const MULTILINGUAL_COPY = Object.freeze({
  en: {
    eyebrow: 'Independent civic information guide · #6103',
    title: 'Unorganised Worker Scheme Enrollment & Duplicate Profile Resolution',
    subtitle: 'Understand published registration steps, detect potential duplicate entries safely without sharing sensitive IDs, and find verified service-centre routes across jurisdictions.',
    disclaimer: 'Civic Help Setu is an independent civic-information platform, not a government authority. This workspace does not submit applications, access live government databases, make eligibility decisions, merge duplicate profiles, or guarantee outcomes.',
    privacyWarning: 'Privacy rule: Never enter passwords, OTPs, full Aadhaar/UAN/PAN numbers, bank credentials, IFSC, UPI IDs, phone numbers, or emails. Sensitive patterns are automatically flagged and redacted.',
    loadingText: 'Loading published reference records…',
    offlineBanner: 'You appear to be offline. Drafts and cached reference rules remain available locally, and changes will stay in your browser.',
    errorBanner: 'Unable to load reference data in this session. You can retry without losing saved guidance.',
    retryButton: 'Retry loading',
    userNoteLabel: 'User-entered note — NOT official case status',
    officialRefLabel: 'Official published reference',
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक जानकारी मार्गदर्शिका · #6103',
    title: 'असंगठित श्रमिक योजना पंजीकरण और डुप्लिकेट प्रोफ़ाइल समाधान',
    subtitle: 'प्रकाषित पंजीकरण चरण समझें, संवेदनशील नंबर साझा किए बिना संभावित डुप्लिकेट प्रविष्टियाँ जाँचें, और सत्यापित सेवा-केंद्र मार्ग खोजें।',
    disclaimer: 'Civic Help Setu एक स्वतंत्र नागरिक-सूचना मंच है, सरकारी प्राधिकरण नहीं। यह आवेदन जमा नहीं करता, लाइव सरकारी डेटा नहीं देखता, पात्रता तय नहीं करता, और न ही किसी परिणाम की गारंटी देता है।',
    privacyWarning: 'गोपनीयता नियम: पासवर्ड, OTP, पूरा आधार/UAN/PAN नंबर, बैंक विवरण, IFSC, UPI, फ़ोन नंबर या ईमेल कभी दर्ज न करें।',
    loadingText: 'प्रकाशित संदर्भ रिकॉर्ड लोड हो रहे हैं…',
    offlineBanner: 'आप ऑफ़लाइन दिखाई दे रहे हैं। ड्राफ़्ट और संदर्भ नियम स्थानीय रूप से उपलब्ध रहेंगे।',
    errorBanner: 'इस सत्र में संदर्भ डेटा लोड नहीं हो सका। आप दोबारा प्रयास कर सकते हैं।',
    retryButton: 'पुनः प्रयास करें',
    userNoteLabel: 'उपयोगकर्ता द्वारा दर्ज नोट — यह आधिकारिक स्थिति नहीं है',
    officialRefLabel: 'आधिकारिक प्रकाशित संदर्भ',
  },
});

export function getLocalizedCopy(language = 'en') {
  return MULTILINGUAL_COPY[language] || MULTILINGUAL_COPY.en;
}
