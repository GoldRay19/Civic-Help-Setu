/**
 * Catalog, jurisdiction taxonomy, plain-language glossary, multilingual-ready UI
 * strings, and illustrative reference records for the Official Portal Outage
 * Notice and Alternate Service Channel Directory (#6135).
 *
 * Honesty & provenance guarantee:
 * - Never fabricates live outage status, deadlines, fees, approvals, or phone contacts.
 * - Seed records are clearly marked `isReferenceSample: true` so residents know they
 *   demonstrate how verified advisories, stale flags, conflicts, and official fallback
 *   channels are presented — confirm live status directly with the issuing authority.
 * - Every sourceUrl and alternate portal URL is grounded in official .gov.in / .nic.in
 *   domains already referenced inside this repository.
 */

export const JURISDICTION_LEVELS = Object.freeze([
  {
    id: 'national',
    label: 'National / Central',
    shortLabel: 'National',
    description: 'Central ministries, nationwide portals, and all-India frameworks.',
  },
  {
    id: 'state',
    label: 'State / UT',
    shortLabel: 'State / UT',
    description: 'State-level e-governance portals, departments, and UT rules.',
  },
  {
    id: 'district',
    label: 'District',
    shortLabel: 'District',
    description: 'District Collectorate, e-District desks, and local court/service centres.',
  },
  {
    id: 'municipal',
    label: 'Municipal / Local Body',
    shortLabel: 'Municipal',
    description: 'City corporations, municipalities, and ward facilitation counters.',
  },
  {
    id: 'agency',
    label: 'Agency-Specific',
    shortLabel: 'Agency',
    description: 'Statutory boards or specialized authorities with standalone portals and rules.',
  },
]);

export const VERIFICATION_STATUSES = Object.freeze({
  verified: {
    id: 'verified',
    label: 'Verified Official Reference',
    shortLabel: 'Verified',
    tone: 'success',
    meaning: 'Linked to an official government domain and reviewed within the freshness window.',
  },
  stale: {
    id: 'stale',
    label: 'Stale — Needs Re-verification',
    shortLabel: 'Stale',
    tone: 'warning',
    meaning: 'Last-verified timestamp is older than the allowed freshness window. Do not assume this is current.',
  },
  conflicting: {
    id: 'conflicting',
    label: 'Conflicting Notices — Review Flagged',
    shortLabel: 'Conflicting',
    tone: 'danger',
    meaning: 'Two active records for the same portal and jurisdiction show different status or guidance.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Source Unavailable',
    shortLabel: 'Unavailable',
    tone: 'warning',
    meaning: 'The referenced official notice or portal could not be confirmed when last reviewed.',
  },
  incomplete: {
    id: 'incomplete',
    label: 'Incomplete — Missing Provenance',
    shortLabel: 'Incomplete',
    tone: 'warning',
    meaning: 'Required metadata such as source URL, authority, or dates is missing. Kept flagged for review.',
  },
  superseded: {
    id: 'superseded',
    label: 'Superseded by Newer Version',
    shortLabel: 'Superseded',
    tone: 'neutral',
    meaning: 'Replaced by an amended notice. Preserved here for amendment history only.',
  },
  unverified: {
    id: 'unverified',
    label: 'Unverified — Pending Review',
    shortLabel: 'Unverified',
    tone: 'neutral',
    meaning: 'Not yet backed by a verified official notice link and reviewer sign-off.',
  },
});

export const CHANNEL_TYPES = Object.freeze([
  {
    id: 'alternate_portal',
    label: 'Authorized Alternate Portal',
    plainHint: 'A secondary official .gov.in or .nic.in portal published by the authority.',
  },
  {
    id: 'physical_counter',
    label: 'In-Person Office / Counter',
    plainHint: 'Authorized municipal, district, or department facilitation desk.',
  },
  {
    id: 'csc_assisted',
    label: 'Assisted Service Centre (CSC / e-Sevai / One)',
    plainHint: 'Government-authorized kiosk for residents without reliable internet access.',
  },
  {
    id: 'postal_or_written',
    label: 'Written / Postal Submission',
    plainHint: 'Paper submission only when the issuing authority explicitly permits it.',
  },
  {
    id: 'official_helpdesk',
    label: 'Official Helpdesk Directory',
    plainHint: 'Use only contact details listed directly on the issuing authority website.',
  },
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Scheduled Maintenance Window',
    meaning: 'A planned period announced in advance when a government website pauses logins, payments, or forms for upgrades.',
  },
  {
    term: 'Authorized Alternate Channel',
    meaning: 'Another official way to access the same service (such as an office counter or secondary government portal) confirmed by the issuing authority.',
  },
  {
    term: 'Jurisdiction Boundary',
    meaning: 'Which level of government handles the rule — National, State, District, Municipal, or a specific Agency. One level cannot override another.',
  },
  {
    term: 'Stale Notice',
    meaning: 'A record whose last-verified date is too old to trust as current without re-checking the official source.',
  },
  {
    term: 'Superseded Record',
    meaning: 'An older version kept for transparency after the authority published an updated or corrected notice.',
  },
  {
    term: 'User-Entered Note',
    meaning: 'A private note you type to track your own attempt or receipt date. It is NOT an official complaint or government case status.',
  },
  {
    term: 'Source Provenance',
    meaning: 'Where a notice came from — the issuing authority, official link, publication/effective dates, and when a reviewer last checked it.',
  },
]);

export const CITIZEN_JOURNEY_STEPS = Object.freeze([
  {
    id: 'confirm-portal-scope',
    title: 'Confirm which authority and jurisdiction own your service',
    detail: 'Match National, State, District, Municipal, or Agency labels before following any notice. Rules from another state or city may not apply.',
  },
  {
    id: 'check-freshness-source',
    title: 'Check the notice freshness and open the official source link',
    detail: 'Look at the verification status and last-verified date. Never rely on stale, incomplete, or unverified records as live status.',
  },
  {
    id: 'choose-alternate-channel',
    title: 'Pick an authorized alternate channel if the portal is unavailable',
    detail: 'Use only official portals (.gov.in / .nic.in), listed facilitation counters, or authorized assisted centres. Avoid paid third-party intermediaries.',
  },
  {
    id: 'record-evidence-safely',
    title: 'Organize non-sensitive proof of your attempt',
    detail: 'Keep error timestamps, notice screenshots with personal details hidden, and receipt dates. Never save passwords, OTPs, or full ID numbers.',
  },
  {
    id: 'print-and-confirm',
    title: 'Print your preparation summary and confirm locally',
    detail: 'Carry your plain-language checklist to the office or check back on the official portal. This summary is personal preparation only, not an official filing.',
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'ev-service-url',
    label: 'Name and official URL of the portal you tried to access',
    required: true,
    note: 'Helps confirm you are on the genuine authority portal rather than a lookalike site.',
  },
  {
    id: 'ev-attempt-datetime',
    label: 'Date, time (IST), and general failure symptom (e.g., timeout, maintenance banner)',
    required: true,
    note: 'Describe the screen message in plain words; omit passwords or OTP prompts.',
  },
  {
    id: 'ev-jurisdiction',
    label: 'Jurisdiction level and authority name (National / State / District / Municipal / Agency)',
    required: true,
    note: 'Ensures you use the alternate channel for the right level of government.',
  },
  {
    id: 'ev-masked-screenshot',
    label: 'Masked screenshot or photo of the outage/maintenance notice (personal info covered)',
    required: false,
    note: 'Optional: cover any name, ID number, phone, or application number before sharing anywhere.',
  },
  {
    id: 'ev-deadline-ref',
    label: 'Link or copy of any published deadline notice (if a deadline may be affected)',
    required: false,
    note: 'Optional: verify directly with the issuing authority whether extensions apply.',
  },
  {
    id: 'ev-counter-receipt',
    label: 'Date-stamped acknowledgement from an authorized alternate channel (if visited)',
    required: false,
    note: 'Optional: retain your original slip safely offline.',
  },
]);

/**
 * Multilingual-ready UI message bundle (English source + ready hi/bn/ta fallbacks).
 * Falls back gracefully to English for any untranslated key.
 */
export const DIRECTORY_MESSAGES = Object.freeze({
  en: {
    pageEyebrow: 'Civic Service Continuity',
    pageTitle: 'Official Portal Outage Notice & Alternate Service Channel Directory',
    pageSubtitle:
      'Review source-attributed portal notices, check freshness and jurisdiction boundaries, and find authorized alternate ways to prepare your next step.',
    notLiveBadge: 'Reference Directory — Not Live Monitoring',
    offlineBanner:
      'You appear to be offline. Showing saved local reference notices and your local draft checklist. Live official sources cannot be opened until you reconnect.',
    userNoteBadge: 'User-entered note — NOT official case status',
    verifiedSourceLabel: 'Verified source',
    generalGuidanceLabel: 'General guidance',
    noResultsTitle: 'No matching notices found',
    noResultsHint: 'Try clearing filters or selecting another jurisdiction level.',
    resetFilters: 'Reset filters',
    retryButton: 'Retry / Refresh',
    printButton: 'Print Summary',
    draftRestoredBanner: 'Saved local draft restored from this browser. Personal notes stay separate from official notices.',
  },
  hi: {
    pageEyebrow: 'नागरिक सेवा निरंतरता',
    pageTitle: 'आधिकारिक पोर्टल आउटेज सूचना एवं वैकल्पिक सेवा चैनल निर्देशिका',
    pageSubtitle:
      'स्रोत-आधारित पोर्टल सूचनाएँ देखें, ताज़गी और अधिकार क्षेत्र की सीमा जाँचें, और अगले कदम की तैयारी के लिए अधिकृत वैकल्पिक माध्यम खोजें।',
    notLiveBadge: 'संदर्भ निर्देशिका — लाइव निगरानी नहीं',
    userNoteBadge: 'उपयोगकर्ता टिप्पणी — आधिकारिक स्थिति नहीं',
    resetFilters: 'फ़िल्टर रीसेट करें',
    retryButton: 'पुनः प्रयास / रीफ़्रेश',
    printButton: 'सारांश प्रिंट करें',
  },
  bn: {
    pageEyebrow: 'নাগরিক পরিষেবা ধারাবাহিকতা',
    pageTitle: 'সরকারি পোর্টাল বিভ্রাট বিজ্ঞপ্তি ও বিকল্প পরিষেবা চ্যানেল নির্দেশিকা',
    notLiveBadge: 'তথ্য নির্দেশিকা — লাইভ মনিটরিং নয়',
    userNoteBadge: 'ব্যবহারকারীর নোট — সরকারি অবস্থা নয়',
    resetFilters: 'ফিল্টার রিসেট করুন',
    printButton: 'সারাংশ প্রিন্ট করুন',
  },
  ta: {
    pageEyebrow: 'குடிமைச் சேவைத் தொடர்ச்சி',
    pageTitle: 'அதிகாரப்பூர்வ போர்டல் தடங்கல் அறிவிப்பு மற்றும் மாற்றுச் சேவை வழிகள் பட்டியல்',
    notLiveBadge: 'குறிப்பு பட்டியல் — நேரலை கண்காணிப்பு அல்ல',
    userNoteBadge: 'பயனர் குறிப்பு — அதிகாரப்பூர்வ நிலை அல்ல',
    resetFilters: 'வடிகட்டிகளை மீட்டமை',
    printButton: 'சுருக்கத்தை அச்சிடு',
  },
});

export function getDirectoryMessage(language, key) {
  const langBundle = DIRECTORY_MESSAGES[language] || DIRECTORY_MESSAGES.en;
  return langBundle[key] || DIRECTORY_MESSAGES.en[key] || key;
}

/**
 * Grounded reference catalog entries.
 * NOTE: No entry fabricates a live outage, fake deadline, fake fee, or fake phone number.
 * Each entry explicitly demonstrates provenance, jurisdiction separation, version history,
 * stale/conflicting/incomplete/unavailable flagging, and official alternate channels.
 */
export const SEED_OUTAGE_RECORDS = Object.freeze([
  {
    id: 'pod-nat-parivahan-v2',
    portalKey: 'parivahan-citizen-portal',
    serviceName: 'Parivahan Transport Services Portal',
    title: 'Reference Template: Scheduled Maintenance & Alternate Facilitation Guidance',
    summary:
      'Illustrative reference record showing how a published national transport portal maintenance advisory and authorized offline counter options are documented. Always verify current availability on parivahan.gov.in before visiting or paying fees.',
    issuingAuthority: 'Ministry of Road Transport and Highways (MoRTH)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'All India (Central Framework)',
    noticeType: 'maintenance_window',
    sourceUrl: 'https://parivahan.gov.in/',
    sourceName: 'Parivahan Sewa Official Portal',
    sourceReachable: true,
    publicationDate: '2026-12-20',
    effectiveDate: '2026-12-20',
    windowStart: '2026-12-20T00:00:00.000Z',
    windowEnd: '2026-12-27T00:00:00.000Z',
    lastVerifiedAt: '2026-12-25T09:00:00.000Z',
    ttlDays: 7,
    verificationStatus: 'verified',
    isReferenceSample: true,
    version: 2,
    amendmentReason: 'Updated to preserve version lineage and clarify that fee/deadline extensions must be confirmed directly with the State RTO.',
    supersededById: null,
    versionHistory: [
      {
        version: 1,
        recordedAt: '2026-12-10T06:00:00.000Z',
        summary: 'Initial reference template linking national Parivahan Sewa entry point.',
        sourceUrl: 'https://parivahan.gov.in/',
        changedBy: 'Civic Editorial Maintainer',
      },
    ],
    alternateChannels: [
      {
        type: 'physical_counter',
        label: 'State / District RTO Facilitation Counter',
        description: 'In-person services depend on your State/UT Transport Department rules and working hours.',
        url: 'https://parivahan.gov.in/',
        authorityVerified: true,
      },
      {
        type: 'alternate_portal',
        label: 'National Government Services Directory',
        description: 'Cross-check official transport service entry points listed on india.gov.in.',
        url: 'https://services.india.gov.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Illustrative record only; does not indicate a live outage. Check official portal directly.',
    terminologyNotes: ['RTO: Regional Transport Office', 'NIC: National Informatics Centre'],
  },
  {
    id: 'pod-nat-parivahan-v1',
    portalKey: 'parivahan-citizen-portal',
    serviceName: 'Parivahan Transport Services Portal',
    title: 'Reference Template (v1): Earlier Transport Maintenance Entry',
    summary:
      'Preserved earlier version demonstrating amendment tracking. Superseded by version 2 after clarification of state-level RTO boundary.',
    issuingAuthority: 'Ministry of Road Transport and Highways (MoRTH)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'All India (Central Framework)',
    noticeType: 'maintenance_window',
    sourceUrl: 'https://parivahan.gov.in/',
    sourceName: 'Parivahan Sewa Official Portal',
    sourceReachable: true,
    publicationDate: '2026-12-10',
    effectiveDate: '2026-12-10',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '2026-12-10T06:00:00.000Z',
    ttlDays: 7,
    verificationStatus: 'superseded',
    isReferenceSample: true,
    version: 1,
    amendmentReason: 'Superseded by pod-nat-parivahan-v2.',
    supersededById: 'pod-nat-parivahan-v2',
    versionHistory: [],
    alternateChannels: [],
    reviewerNotes: 'Kept for audit trail and amendment comparison only.',
    terminologyNotes: [],
  },
  {
    id: 'pod-agency-uidai-01',
    portalKey: 'uidai-myaadhaar-portal',
    serviceName: 'myAadhaar Self-Service Portal',
    title: 'Agency-Specific Channel Guide: In-Person Enrolment & Update Fallback',
    summary:
      'Agency-specific rules managed by UIDAI operate separately from state portals. If online login or appointment booking fails, verify authorized enrolment centre options directly on the official UIDAI domain.',
    issuingAuthority: 'Unique Identification Authority of India (UIDAI)',
    jurisdictionLevel: 'agency',
    jurisdictionLabel: 'UIDAI (Statutory Agency)',
    noticeType: 'alternate_channel_advisory',
    sourceUrl: 'https://myaadhaar.uidai.gov.in/',
    sourceName: 'myAadhaar Official Portal',
    sourceReachable: true,
    publicationDate: '2026-12-18',
    effectiveDate: '2026-12-18',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '2026-12-24T11:30:00.000Z',
    ttlDays: 14,
    verificationStatus: 'verified',
    isReferenceSample: true,
    version: 1,
    amendmentReason: 'Initial agency-scoped reference record.',
    supersededById: null,
    versionHistory: [],
    alternateChannels: [
      {
        type: 'alternate_portal',
        label: 'UIDAI Appointment Booking Portal',
        description: 'Official booking portal for Aadhaar Seva Kendra visits.',
        url: 'https://appointments.uidai.gov.in/',
        authorityVerified: true,
      },
      {
        type: 'physical_counter',
        label: 'Authorized Aadhaar Seva Kendra / Enrolment Centre',
        description: 'Confirm centre list, operating hours, and applicable rules directly on uidai.gov.in.',
        url: 'https://uidai.gov.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Never enter your Aadhaar number or OTP inside Civic Help Setu.',
    terminologyNotes: ['ASK: Aadhaar Seva Kendra', 'Statutory Agency: Body created by a specific law with independent rules'],
  },
  {
    id: 'pod-state-maha-01',
    portalKey: 'maharashtra-aaple-sarkar',
    serviceName: 'Aaple Sarkar Citizen Services Portal',
    title: 'State Portal Reference: Stale-Source Example for Verification Review',
    summary:
      'Demonstrates automatic stale-source flagging when a state-level portal advisory has not been re-verified within its freshness window. Check the official portal before relying on older guidance.',
    issuingAuthority: 'Government of Maharashtra (Aaple Sarkar)',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'Maharashtra',
    noticeType: 'service_advisory',
    sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    sourceName: 'Aaple Sarkar Official Portal',
    sourceReachable: true,
    publicationDate: '2026-10-01',
    effectiveDate: '2026-10-01',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '2026-10-05T08:00:00.000Z',
    ttlDays: 14,
    verificationStatus: 'verified',
    isReferenceSample: true,
    version: 1,
    amendmentReason: 'Seeded stale record to verify automatic freshness expiry.',
    supersededById: null,
    versionHistory: [],
    alternateChannels: [
      {
        type: 'csc_assisted',
        label: 'Aaple Sarkar Seva Kendra (Maha e-Seva)',
        description: 'State-specific assisted service centres; confirm nearest authorised desk via the state portal.',
        url: 'https://aaplesarkar.mahaonline.gov.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Flagged as stale because last-verified timestamp exceeds the 14-day review window.',
    terminologyNotes: ['RTS: Right to Services Act (state-specific timelines)'],
  },
  {
    id: 'pod-dist-up-01',
    portalKey: 'up-edistrict-services',
    serviceName: 'Uttar Pradesh e-District Portal',
    title: 'District Desk Reference (Notice A): Assisted Centre Access',
    summary:
      'First of two intentionally conflicting district reference entries demonstrating how differing notices for the same portal and jurisdiction are flagged for manual review.',
    issuingAuthority: 'District e-Governance Society / UP e-District',
    jurisdictionLevel: 'district',
    jurisdictionLabel: 'Uttar Pradesh (District e-District Centres)',
    noticeType: 'service_advisory',
    sourceUrl: 'https://edistrict.up.gov.in/',
    sourceName: 'UP e-District Official Portal',
    sourceReachable: true,
    publicationDate: '2026-12-22',
    effectiveDate: '2026-12-22',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '2026-12-24T08:00:00.000Z',
    ttlDays: 14,
    verificationStatus: 'verified',
    isReferenceSample: true,
    operationalNote: 'Assisted centre access reported available in reference notice A',
    version: 1,
    amendmentReason: 'Seeded conflict pair entry A.',
    supersededById: null,
    versionHistory: [],
    alternateChannels: [
      {
        type: 'csc_assisted',
        label: 'Jan Seva Kendra / Authorized District Desk',
        description: 'Check your district portal listing before travelling.',
        url: 'https://edistrict.up.gov.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Compare with pod-dist-up-02; conflicts must be resolved by checking the official portal.',
    terminologyNotes: ['e-District: District-level online certificate and service delivery portal'],
  },
  {
    id: 'pod-dist-up-02',
    portalKey: 'up-edistrict-services',
    serviceName: 'Uttar Pradesh e-District Portal',
    title: 'District Desk Reference (Notice B): Partial Window Disruption Reported',
    summary:
      'Second entry for the same portal and jurisdiction reporting a different operational note. Automatically flagged as conflicting until a reviewer confirms against the issuing authority.',
    issuingAuthority: 'District e-Governance Society / UP e-District',
    jurisdictionLevel: 'district',
    jurisdictionLabel: 'Uttar Pradesh (District e-District Centres)',
    noticeType: 'outage_notice',
    sourceUrl: 'https://edistrict.up.gov.in/',
    sourceName: 'UP e-District Official Portal',
    sourceReachable: true,
    publicationDate: '2026-12-23',
    effectiveDate: '2026-12-23',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '2026-12-25T08:00:00.000Z',
    ttlDays: 14,
    verificationStatus: 'verified',
    isReferenceSample: true,
    operationalNote: 'Intermittent disruption reported in reference notice B',
    version: 1,
    amendmentReason: 'Seeded conflict pair entry B.',
    supersededById: null,
    versionHistory: [],
    alternateChannels: [
      {
        type: 'physical_counter',
        label: 'Tehsil / Collectorate Facilitation Counter',
        description: 'Confirm local counter acceptance rules directly with the district office.',
        url: 'https://edistrict.up.gov.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Illustrative conflict pair so residents see when published notices disagree.',
    terminologyNotes: [],
  },
  {
    id: 'pod-muni-mcd-01',
    portalKey: 'mcd-online-civic',
    serviceName: 'Municipal Corporation of Delhi (MCD) Online Portal',
    title: 'Municipal Reference: Source Temporarily Unconfirmed',
    summary:
      'Example municipal record whose notice source could not be confirmed on review. Kept separate from national and state records and flagged as unavailable.',
    issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
    jurisdictionLevel: 'municipal',
    jurisdictionLabel: 'Delhi Municipal Area (MCD)',
    noticeType: 'source_unavailable',
    sourceUrl: 'https://mcdonline.nic.in/',
    sourceName: 'MCD Online Official Portal',
    sourceReachable: false,
    publicationDate: '2026-12-19',
    effectiveDate: '2026-12-19',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '2026-12-23T10:00:00.000Z',
    ttlDays: 14,
    verificationStatus: 'unavailable',
    isReferenceSample: true,
    version: 1,
    amendmentReason: 'Marks source availability explicitly rather than inferring portal status.',
    supersededById: null,
    versionHistory: [],
    alternateChannels: [
      {
        type: 'physical_counter',
        label: 'Ward Zonal Citizen Service Bureau',
        description: 'Verify ward jurisdiction and counter timings directly with MCD before visiting.',
        url: 'https://mcdonline.nic.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Never assume a portal is down just because a reference notice is unavailable.',
    terminologyNotes: ['CSB: Citizen Service Bureau (municipal ward counter)'],
  },
  {
    id: 'pod-muni-pmc-incomplete',
    portalKey: 'pmc-municipal-portal',
    serviceName: 'Pune Municipal Corporation (PMC) Portal',
    title: 'Municipal Draft Example: Incomplete Provenance Metadata',
    summary:
      'Example record intentionally missing publication/effective dates to illustrate how incomplete entries are flagged instead of shown as verified guidance.',
    issuingAuthority: 'Pune Municipal Corporation (PMC)',
    jurisdictionLevel: 'municipal',
    jurisdictionLabel: 'Pune City (Municipal)',
    noticeType: 'service_advisory',
    sourceUrl: 'https://pmc.gov.in/',
    sourceName: 'PMC Official Portal',
    sourceReachable: true,
    publicationDate: '',
    effectiveDate: '',
    windowStart: null,
    windowEnd: null,
    lastVerifiedAt: '',
    ttlDays: 14,
    verificationStatus: 'incomplete',
    isReferenceSample: true,
    version: 1,
    amendmentReason: 'Demonstrates missing-provenance flagging.',
    supersededById: null,
    versionHistory: [],
    alternateChannels: [
      {
        type: 'official_helpdesk',
        label: 'PMC Official Portal Contact Listing',
        description: 'Check official ward office and helpline details directly on pmc.gov.in.',
        url: 'https://pmc.gov.in/',
        authorityVerified: true,
      },
    ],
    reviewerNotes: 'Missing publication date, effective date, and last-verified timestamp. Reviewer follow-up required.',
    terminologyNotes: ['Ward Office: Neighbourhood municipal office handling local services'],
  },
]);
