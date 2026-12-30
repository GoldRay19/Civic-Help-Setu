/**
 * @file catalog.js
 * @description Sourced reference catalog for the Disaster Relief Camp
 * Registration and Entitlement Status Navigator (#8039).
 *
 * All URLs use clean HTTPS `.gov.in` or `.nic.in` domains already present in
 * Civic Help Setu catalogs. No rupee amounts, local phone numbers, camp
 * vacancies, or statutory timelines are fabricated here.
 */

export const NAVIGATOR_META = Object.freeze({
  issueRef: '#8039',
  routePath: '/learn/disaster-relief-camp-registration-navigator',
  referenceDate: '2026-12-30',
  staleAfterDays: 180,
  sourceOwner: 'Civic Help Setu Disaster Relief Documentation Maintainers',
  emergencyNotice:
    'For immediate life-safety danger, rescue, or urgent shelter need, call India Emergency Response 112 and check official NDMA SACHET alerts.',
  nonDeterminationNotice:
    'This navigator provides public procedural guidance only. It does not register anyone in a camp, check live application status, confirm document acceptance, or determine eligibility or entitlement.',
  privacyNotice:
    'Do not enter Aadhaar, PAN, ration card numbers, bank account numbers, IFSC codes, UPI IDs, OTPs, phone numbers, email addresses, precise GPS locations, or document copies.',
});

export const FRESHNESS_META = Object.freeze({
  verified: { label: 'Verified', symbol: '[OK]', tone: 'success' },
  stale: { label: 'Stale (>180 days)', symbol: '[STALE]', tone: 'warning' },
  superseded: { label: 'Superseded rule', symbol: '[CHANGED]', tone: 'warning' },
  conflict: { label: 'Conflicting references', symbol: '[CONFLICT]', tone: 'warning' },
  unavailable: { label: 'Source unavailable', symbol: '[UNAVAILABLE]', tone: 'danger' },
});

export const PATHWAYS = Object.freeze([
  {
    id: 'camp_registration',
    title: 'Relief camp registration',
    shortLabel: 'Camp registration',
    summary:
      'Entry and household headcount recording managed at an officially notified temporary relief camp.',
    primaryAuthority: 'Camp-in-Charge appointed by District Collector / DDMA / local revenue officer',
    scopeNote:
      'Camp admission and headcount registration record presence at a notified camp; they do not by themselves establish long-term compensation entitlement.',
    sourceIds: ['src-ndmindia', 'src-ndma', 'src-sachet'],
  },
  {
    id: 'temporary_assistance',
    title: 'Temporary assistance',
    shortLabel: 'Temporary assistance',
    summary:
      'Immediate, short-term relief support such as notified camp supplies, interim rations, or emergency assistance under active disaster orders.',
    primaryAuthority: 'State Relief Commissioner / SDMA via District Collector / DDMA and Tehsildar',
    scopeNote:
      'Whether interim assistance is open, who qualifies, and how it is delivered depend strictly on the active central/state disaster notification for the event.',
    sourceIds: ['src-ndmindia', 'src-india-code', 'src-states-dir'],
  },
  {
    id: 'compensation',
    title: 'Disaster compensation / ex-gratia',
    shortLabel: 'Compensation',
    summary:
      'Formal claim and verification process for notified loss categories (such as household damage, livelihood loss, or ex-gratia) under SDRF/NDRF or state orders.',
    primaryAuthority: 'Revenue & Disaster Management Department / District Collector (DDMA) / SDM',
    scopeNote:
      'Verification, assessment visits, and formal sanction orders are handled only by the competent authority; this tool never calculates payouts or determines entitlement.',
    sourceIds: ['src-ndmindia', 'src-pfms', 'src-dbt'],
  },
  {
    id: 'rehabilitation',
    title: 'Rehabilitation & recovery support',
    shortLabel: 'Rehabilitation',
    summary:
      'Post-emergency relocation, house reconstruction, or livelihood recovery programmes announced after the initial response phase.',
    primaryAuthority: 'State Government / SDMA / line departments designated in the post-disaster recovery order',
    scopeNote:
      'Rehabilitation guidelines are issued separately from camp entry rules and may require prior verification records or non-duplication declarations.',
    sourceIds: ['src-ndma', 'src-india-code', 'src-states-dir'],
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-ndmindia',
    title: 'MHA Disaster Management Division (NDMIndia)',
    authority: 'Ministry of Home Affairs, Government of India',
    jurisdiction: 'All India (Central framework)',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://ndmindia.mha.gov.in/',
    ruleVersion: 'Central portal reference',
    lastVerifiedAt: '2026-10-15',
    freshnessState: 'verified',
    owner: 'Ministry of Home Affairs',
    notes:
      'Central reference hub for national disaster management norms, response guidelines, and state coordination.',
  },
  {
    id: 'src-ndma',
    title: 'National Disaster Management Authority (NDMA)',
    authority: 'National Disaster Management Authority',
    jurisdiction: 'All India (Central framework)',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://ndma.gov.in/',
    ruleVersion: 'NDMA guidelines index',
    lastVerifiedAt: '2026-10-12',
    freshnessState: 'verified',
    owner: 'NDMA',
    notes:
      'National guidelines covering relief camps, minimum standards, and post-disaster recovery frameworks.',
  },
  {
    id: 'src-sachet',
    title: 'NDMA SACHET Common Alerting Protocol Portal',
    authority: 'National Disaster Management Authority',
    jurisdiction: 'All India (Live alert channel)',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    ruleVersion: 'CAP alert portal',
    lastVerifiedAt: '2026-10-20',
    freshnessState: 'verified',
    owner: 'NDMA / IMD / SDMAs',
    notes:
      'Check official event alerts and advisories issued by competent authorities. This app does not fetch live SACHET feeds.',
  },
  {
    id: 'src-india-code',
    title: 'India Code — Statutory Repository',
    authority: 'Legislative Department, Ministry of Law and Justice',
    jurisdiction: 'All India (Statutes)',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://www.indiacode.nic.in/',
    ruleVersion: 'Statutory index',
    lastVerifiedAt: '2026-09-25',
    freshnessState: 'verified',
    owner: 'Ministry of Law and Justice',
    notes:
      'Official repository for Disaster Management statutes and notified rules; check for amendments before quoting clauses.',
  },
  {
    id: 'src-states-dir',
    title: 'National Portal of India — States & UTs Directory',
    authority: 'National Informatics Centre (NIC)',
    jurisdiction: 'All States & UTs',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    ruleVersion: 'Official directory',
    lastVerifiedAt: '2026-10-05',
    freshnessState: 'verified',
    owner: 'NIC',
    notes:
      'Starting directory to locate your State or UT Disaster Management / Revenue portal when a state-specific rule is not listed here.',
  },
  {
    id: 'src-pfms',
    title: 'Public Financial Management System (PFMS)',
    authority: 'Controller General of Accounts, Ministry of Finance',
    jurisdiction: 'All India (Disbursement reference)',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://pfms.nic.in/',
    ruleVersion: 'Official payment portal reference',
    lastVerifiedAt: '2026-09-18',
    freshnessState: 'verified',
    owner: 'Ministry of Finance',
    notes:
      'Reference portal explaining public benefit transfer frameworks. Civic Help Setu never checks payment status or collects bank details.',
  },
  {
    id: 'src-dbt',
    title: 'DBT Bharat Mission Portal',
    authority: 'Direct Benefit Transfer Mission, Government of India',
    jurisdiction: 'All India (Scheme transfer reference)',
    jurisdictionId: 'national_baseline',
    sourceUrl: 'https://dbtbharat.gov.in/',
    ruleVersion: 'DBT framework reference',
    lastVerifiedAt: '2026-09-18',
    freshnessState: 'verified',
    owner: 'DBT Mission',
    notes:
      'Official reference on direct benefit transfer mechanisms and scheme transparency.',
  },
  {
    id: 'src-kerala-sdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    authority: 'Kerala State Disaster Management Authority',
    jurisdiction: 'Kerala',
    jurisdictionId: 'kerala',
    sourceUrl: 'https://sdma.kerala.gov.in/',
    ruleVersion: 'State SDMA portal',
    lastVerifiedAt: '2026-10-10',
    freshnessState: 'verified',
    owner: 'KSDMA',
    notes:
      'Official authority portal for Kerala relief camp circulars, advisories, and district coordination links.',
  },
  {
    id: 'src-ernakulam',
    title: 'Ernakulam District Administration Portal',
    authority: 'District Collectorate, Ernakulam (Kerala)',
    jurisdiction: 'Ernakulam, Kerala',
    jurisdictionId: 'kerala',
    sourceUrl: 'https://ernakulam.nic.in/',
    ruleVersion: 'District portal reference',
    lastVerifiedAt: '2026-09-30',
    freshnessState: 'verified',
    owner: 'District Collectorate, Ernakulam',
    notes:
      'District-level notices and relief administration reference. Check your own district portal if outside Ernakulam.',
  },
  {
    id: 'src-asdma',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    authority: 'Assam State Disaster Management Authority',
    jurisdiction: 'Assam',
    jurisdictionId: 'assam',
    sourceUrl: 'https://asdma.assam.gov.in/',
    ruleVersion: 'State SDMA portal',
    lastVerifiedAt: '2026-10-08',
    freshnessState: 'verified',
    owner: 'ASDMA',
    notes:
      'Official state portal for disaster notices, flood response orders, and district relief guidance in Assam.',
  },
  {
    id: 'src-odisha-gov',
    title: 'Government of Odisha Official Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha',
    jurisdictionId: 'odisha',
    sourceUrl: 'https://odisha.gov.in/',
    ruleVersion: 'State portal reference',
    lastVerifiedAt: '2026-10-01',
    freshnessState: 'verified',
    owner: 'Government of Odisha',
    notes:
      'Official entry point for Odisha Revenue & Disaster Management and Special Relief notices.',
  },
  {
    id: 'src-odisha-balasore',
    title: 'Balasore District Disaster Management Page',
    authority: 'District Administration, Balasore (Odisha)',
    jurisdiction: 'Balasore, Odisha',
    jurisdictionId: 'odisha',
    sourceUrl: 'https://balasore.nic.in/disaster-management/',
    ruleVersion: 'District page reference',
    lastVerifiedAt: '2026-09-22',
    freshnessState: 'verified',
    owner: 'District Administration, Balasore',
    notes:
      'Example district administration page publishing local disaster management references.',
  },
  {
    id: 'src-odisha-janasunani',
    title: 'Odisha Janasunani Grievance Portal',
    authority: 'Government of Odisha',
    jurisdiction: 'Odisha',
    jurisdictionId: 'odisha',
    sourceUrl: 'https://janasunani.odisha.gov.in/',
    ruleVersion: 'Public grievance portal',
    lastVerifiedAt: '2026-10-01',
    freshnessState: 'verified',
    owner: 'Government of Odisha',
    notes:
      'Official state public grievance portal for escalating unresolved administrative issues after district contact.',
  },
  {
    id: 'src-up-rahat',
    title: 'UP Rahat (Relief Commissioner) Portal',
    authority: 'Office of the Relief Commissioner, Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionId: 'uttar_pradesh',
    sourceUrl: 'https://rahat.up.gov.in/',
    ruleVersion: 'Active Rahat portal (.gov.in)',
    lastVerifiedAt: '2026-10-18',
    freshnessState: 'verified',
    supersedesId: 'src-up-rahat-legacy',
    owner: 'Relief Commissioner, Uttar Pradesh',
    notes:
      'Primary Relief Commissioner portal. Prefer this over the legacy mirror when checking updated relief circulars.',
  },
  {
    id: 'src-up-rahat-legacy',
    title: 'UP Rahat Legacy Mirror Reference',
    authority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionId: 'uttar_pradesh',
    sourceUrl: 'https://rahat.up.nic.in/',
    ruleVersion: 'Legacy mirror (.nic.in) — superseded',
    lastVerifiedAt: '2026-04-10',
    freshnessState: 'superseded',
    supersededById: 'src-up-rahat',
    owner: 'Government of Uttar Pradesh',
    notes:
      'Older mirror domain retained only to explain domain conflict. Do not rely on older document lists found here without checking rahat.up.gov.in.',
  },
  {
    id: 'src-up-jansunwai',
    title: 'UP Jansunwai (Samadhan) Grievance Portal',
    authority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionId: 'uttar_pradesh',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    ruleVersion: 'Public grievance portal',
    lastVerifiedAt: '2026-10-18',
    freshnessState: 'verified',
    owner: 'Government of Uttar Pradesh',
    notes:
      'Official state grievance portal for escalation if a district/tehsil relief inquiry remains unanswered.',
  },
  {
    id: 'src-wbdmd',
    title: 'Dept. of Disaster Management & Civil Defence, West Bengal',
    authority: 'Government of West Bengal',
    jurisdiction: 'West Bengal',
    jurisdictionId: 'west_bengal',
    sourceUrl: 'https://wbdmd.gov.in/',
    ruleVersion: 'Department portal',
    lastVerifiedAt: '2026-09-10',
    freshnessState: 'verified',
    owner: 'Government of West Bengal',
    notes:
      'Official state department portal; verify event-specific relief circulars issued by the District Magistrate.',
  },
  {
    id: 'src-delhi-dm',
    title: 'NCT of Delhi Disaster Management Portal',
    authority: 'Revenue Department / DDMA, Government of NCT of Delhi',
    jurisdiction: 'NCT of Delhi',
    jurisdictionId: 'delhi',
    sourceUrl: 'https://delhi.gov.in/disaster-management',
    ruleVersion: 'Prior review snapshot (needs re-check)',
    lastVerifiedAt: '2026-03-15',
    freshnessState: 'verified',
    owner: 'Revenue Department / DDMA, Delhi',
    notes:
      'Last verified more than 180 days before the reference date; automatically marked stale so users re-check current DDMA orders.',
  },
  {
    id: 'src-maharashtra-gov',
    title: 'Government of Maharashtra Official Portal',
    authority: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    jurisdictionId: 'maharashtra',
    sourceUrl: 'https://maharashtra.gov.in/',
    ruleVersion: 'General state portal',
    lastVerifiedAt: '2026-09-01',
    freshnessState: 'conflict',
    owner: 'Government of Maharashtra',
    notes:
      'State-wide camp and compensation circulars vary by district and municipal corporation (for example BMC). Check active district orders before preparing documents.',
  },
  {
    id: 'src-bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC) Portal',
    authority: 'Municipal Corporation of Greater Mumbai',
    jurisdiction: 'Mumbai, Maharashtra',
    jurisdictionId: 'maharashtra',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    ruleVersion: 'Urban local body portal',
    lastVerifiedAt: '2026-09-01',
    freshnessState: 'verified',
    owner: 'BMC',
    notes:
      'Urban local body reference for Mumbai notices; rules may differ from rural district collectorate circulars.',
  },
  {
    id: 'src-live-camp-feed',
    title: 'Live District Camp Registration & Status Feed',
    authority: 'Competent District Authority (external live system)',
    jurisdiction: 'All India (not integrated)',
    jurisdictionId: 'other_state_ut',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    ruleVersion: 'Unavailable — no live feed',
    lastVerifiedAt: '2026-12-30',
    freshnessState: 'unavailable',
    owner: 'Not connected to Civic Help Setu',
    notes:
      'Civic Help Setu has no live connection to camp registers, bed occupancy, application status databases, or PFMS/DBT payout trackers.',
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'national_baseline',
    name: 'All India (Central framework baseline)',
    authorityChain: [
      'Camp-in-Charge / Local Body (at notified temporary relief camp)',
      'Tehsildar / Sub-Divisional Magistrate (field verification & interim relief)',
      'District Collector / District Disaster Management Authority (DDMA)',
      'State Disaster Management Authority (SDMA) / Relief Commissioner',
      'Ministry of Home Affairs (NDMIndia) & NDMA (central policy & NDRF norms)',
    ],
    documentRuleStatus: 'not_confirmed',
    documentRuleNote:
      'Central portal summaries do not set one uniform nationwide document list for every camp or claim. Only submit documents requested by your active District/State disaster notification.',
    sourceIds: ['src-ndmindia', 'src-ndma', 'src-sachet', 'src-india-code', 'src-states-dir'],
    appealSourceIds: ['src-states-dir', 'src-ndmindia'],
    dataAvailability: 'baseline',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    authorityChain: [
      'Camp Officer / Village Officer / Local Self-Government Institution',
      'Tahsildar / Revenue Divisional Officer',
      'District Collector / DDMA (example portal: Ernakulam)',
      'Kerala State Disaster Management Authority (KSDMA) / Revenue Dept.',
    ],
    documentRuleStatus: 'confirmed_reference_only',
    documentRuleNote:
      'This summary links to KSDMA and District Collectorate portals; confirm event-specific document lists directly in the notified Kerala Government / DDMA order before carrying originals.',
    sourceIds: ['src-kerala-sdma', 'src-ernakulam', 'src-ndmindia'],
    appealSourceIds: ['src-kerala-sdma', 'src-ernakulam'],
    dataAvailability: 'portal_linked',
  },
  {
    id: 'assam',
    name: 'Assam',
    authorityChain: [
      'Camp-in-Charge / Circle Officer staff',
      'Revenue Circle Officer / Sub-Divisional Officer',
      'District Commissioner / DDMA',
      'Assam State Disaster Management Authority (ASDMA) / Revenue & DM Dept.',
    ],
    documentRuleStatus: 'not_confirmed',
    documentRuleNote:
      'Event-specific flood and erosion orders vary by notification. Confirm accepted documents directly on ASDMA or your District Commissioner office notice.',
    sourceIds: ['src-asdma', 'src-ndmindia'],
    appealSourceIds: ['src-asdma', 'src-states-dir'],
    dataAvailability: 'portal_linked',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    authorityChain: [
      'Camp-in-Charge / Block / ULB Officer',
      'Tahasildar / Sub-Collector',
      'District Collector / DDMA (example portal: Balasore)',
      'Special Relief Commissioner / Odisha Revenue & DM Dept.',
    ],
    documentRuleStatus: 'confirmed_reference_only',
    documentRuleNote:
      'Relief camp and ex-gratia instructions are notified per cyclone/flood event. Verify the exact required documents in the active District / Special Relief Commissioner order.',
    sourceIds: ['src-odisha-gov', 'src-odisha-balasore', 'src-ndmindia'],
    appealSourceIds: ['src-odisha-janasunani', 'src-odisha-gov'],
    dataAvailability: 'portal_linked',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    authorityChain: [
      'Camp-in-Charge / Lekhpal / Local Body Officer',
      'Tehsildar / Sub-Divisional Magistrate (SDM)',
      'District Magistrate (DM) / DDMA',
      'Office of the Relief Commissioner, Uttar Pradesh (Rahat)',
    ],
    documentRuleStatus: 'superseded_check_latest',
    documentRuleNote:
      'A legacy mirror domain (rahat.up.nic.in) exists alongside the active Rahat portal (rahat.up.gov.in). Do not rely on older document lists until confirmed on the active Relief Commissioner order.',
    sourceIds: ['src-up-rahat', 'src-up-rahat-legacy', 'src-ndmindia'],
    appealSourceIds: ['src-up-jansunwai', 'src-up-rahat'],
    dataAvailability: 'changed_rule',
  },
  {
    id: 'west_bengal',
    name: 'West Bengal',
    authorityChain: [
      'Camp-in-Charge / Block / Municipal Relief Officer',
      'Block Development Officer (BDO) / SDO',
      'District Magistrate / DDMA',
      'Department of Disaster Management & Civil Defence, West Bengal',
    ],
    documentRuleStatus: 'not_confirmed',
    documentRuleNote:
      'Document lists are not confirmed in this static catalog. Verify with the active department circular or BDO/DM notice.',
    sourceIds: ['src-wbdmd', 'src-ndmindia'],
    appealSourceIds: ['src-wbdmd', 'src-states-dir'],
    dataAvailability: 'portal_linked',
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi',
    authorityChain: [
      'Camp-in-Charge / District Relief Staff',
      'Sub-Divisional Magistrate (SDM)',
      'District Magistrate / DDMA',
      'Revenue Department / DDMA, Government of NCT of Delhi',
    ],
    documentRuleStatus: 'stale_recheck',
    documentRuleNote:
      'The catalog reference for Delhi is older than 180 days. Re-check the latest DDMA / Revenue Department notice before preparing any paperwork.',
    sourceIds: ['src-delhi-dm', 'src-ndmindia'],
    appealSourceIds: ['src-delhi-dm', 'src-states-dir'],
    dataAvailability: 'stale',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    authorityChain: [
      'Ward / Municipal Relief Officer (e.g., BMC in Mumbai) or Talathi / Circle Officer',
      'Tahsildar / Assistant Municipal Commissioner',
      'District Collector / DDMA (or Municipal Commissioner in notified ULBs)',
      'Relief & Rehabilitation / Disaster Management, Government of Maharashtra',
    ],
    documentRuleStatus: 'conflict_check_local',
    documentRuleNote:
      'Urban municipal notices (for example BMC) and district collectorate circulars may differ. Always confirm which rule applies to your locality before preparing documents.',
    sourceIds: ['src-maharashtra-gov', 'src-bmc', 'src-ndmindia'],
    appealSourceIds: ['src-maharashtra-gov', 'src-bmc'],
    dataAvailability: 'conflict',
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (source unavailable here)',
    authorityChain: [
      'Local Camp-in-Charge / Revenue Officer',
      'Tehsildar / Sub-Divisional Magistrate',
      'District Collector / DDMA',
      'State / UT Disaster Management Authority (via National Portal Directory)',
    ],
    documentRuleStatus: 'unavailable',
    documentRuleNote:
      'No state-specific rule record is loaded in this catalog. Use the National Portal States & UTs Directory to find your official SDMA/Revenue notice.',
    sourceIds: ['src-live-camp-feed', 'src-states-dir', 'src-ndmindia'],
    appealSourceIds: ['src-states-dir'],
    dataAvailability: 'unavailable',
  },
]);

/**
 * Document items are explicitly tagged with `confirmationStatus`:
 * - `confirmed_by_official_rule`: shown under confirmed procedural records.
 * - `verify_with_office`: NEVER presented as mandatory; user must confirm in the active order.
 */
export const DOCUMENT_RULES = Object.freeze([
  {
    id: 'doc-camp-entry-note',
    pathwayId: 'camp_registration',
    title: 'Headcount / family presence record kept by the camp office',
    confirmationStatus: 'confirmed_by_official_rule',
    detail:
      'Relief camps maintain an official camp register/headcount entry issued or logged by camp staff. Keep any camp-issued acknowledgment slip privately; do not upload copies here.',
    sourceId: 'src-ndma',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra'],
  },
  {
    id: 'doc-camp-id-flexibility',
    pathwayId: 'camp_registration',
    title: 'Identity proof (only if required by the local notified camp rule)',
    confirmationStatus: 'verify_with_office',
    detail:
      'Not confirmed as universally mandatory for emergency entry. Emergency shelter access should not be delayed solely because papers were lost in a disaster — confirm local procedure with the Camp-in-Charge or DDMA.',
    sourceId: 'src-ndmindia',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra', 'other_state_ut'],
  },
  {
    id: 'doc-temp-assistance-order',
    pathwayId: 'temporary_assistance',
    title: 'Active district/state disaster notification covering your locality',
    confirmationStatus: 'confirmed_by_official_rule',
    detail:
      'Temporary assistance rules apply only to areas and periods notified by the competent authority. Verify the notice directly on the official portal or district notice board.',
    sourceId: 'src-ndmindia',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra'],
  },
  {
    id: 'doc-temp-bank-detail',
    pathwayId: 'temporary_assistance',
    title: 'Direct transfer account details (submit only to the authorized government office)',
    confirmationStatus: 'verify_with_office',
    detail:
      'If an official order specifies Direct Benefit Transfer, share bank details only through the authorized official office or portal — never enter them in this guide.',
    sourceId: 'src-dbt',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra', 'other_state_ut'],
  },
  {
    id: 'doc-comp-field-survey',
    pathwayId: 'compensation',
    title: 'Official field verification / damage assessment record by revenue/competent officer',
    confirmationStatus: 'confirmed_by_official_rule',
    detail:
      'Formal compensation/ex-gratia notices rely on official assessment conducted by notified officers. Keep only private reminders of dates visited; do not upload personal records here.',
    sourceId: 'src-ndmindia',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra'],
  },
  {
    id: 'doc-comp-ownership-tenancy',
    pathwayId: 'compensation',
    title: 'Residence, tenancy, or loss-specific proof lists',
    confirmationStatus: 'verify_with_office',
    detail:
      'Exact accepted proofs for owners, tenants, informal residents, or livelihood loss differ by State/UT and event notification. Confirm with the Tehsildar/SDM or active official circular.',
    sourceId: 'src-states-dir',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra', 'other_state_ut'],
  },
  {
    id: 'doc-rehab-prior-record',
    pathwayId: 'rehabilitation',
    title: 'Prior disaster-assessment / non-duplication declaration (when required by scheme order)',
    confirmationStatus: 'verify_with_office',
    detail:
      'Rehabilitation and reconstruction schemes may require disclosures of earlier temporary relief or compensation received. Confirm the exact rule text before submitting.',
    sourceId: 'src-ndma',
    applicableJurisdictions: ['national_baseline', 'kerala', 'assam', 'odisha', 'uttar_pradesh', 'west_bengal', 'delhi', 'maharashtra', 'other_state_ut'],
  },
]);

export const RULE_CHANGE_NOTICES = Object.freeze([
  {
    id: 'chg-up-domain',
    jurisdictionId: 'uttar_pradesh',
    severity: 'warning',
    changeType: 'superseded_source',
    title: 'UP Relief Commissioner portal domain superseded',
    summary:
      'Older references on rahat.up.nic.in are superseded by the active portal rahat.up.gov.in. Always re-verify document lists and application steps on the active circular.',
    oldSourceId: 'src-up-rahat-legacy',
    newSourceId: 'src-up-rahat',
    effectiveNote: 'Check latest notification date on rahat.up.gov.in before acting.',
  },
  {
    id: 'chg-delhi-stale',
    jurisdictionId: 'delhi',
    severity: 'warning',
    changeType: 'stale_verification',
    title: 'NCT of Delhi rule snapshot is older than 180 days',
    summary:
      'Disaster relief instructions change after each seasonal or event order. Re-verify Delhi DDMA / Revenue Department guidance before relying on cached descriptions.',
    oldSourceId: 'src-delhi-dm',
    newSourceId: 'src-ndmindia',
    effectiveNote: 'Catalog snapshot verified 2026-03-15; re-verification required.',
  },
  {
    id: 'chg-mh-local-divergence',
    jurisdictionId: 'maharashtra',
    severity: 'warning',
    changeType: 'jurisdiction_conflict',
    title: 'Urban municipal vs. district collectorate rules may differ',
    summary:
      'In Maharashtra, municipal bodies (such as BMC in Mumbai) and rural district collectorates can publish separate camp and relief notices. Confirm which authority covers your exact area.',
    oldSourceId: 'src-maharashtra-gov',
    newSourceId: 'src-bmc',
    effectiveNote: 'Do not assume a rural circular applies inside a municipal ward, or vice versa.',
  },
]);

export const OVERLAPPING_SCHEMES = Object.freeze([
  {
    id: 'ovl-camp-temp',
    pathwayIds: ['camp_registration', 'temporary_assistance'],
    title: 'Camp registration vs. temporary assistance',
    riskLevel: 'info',
    explanation:
      'Being recorded in a relief camp headcount does not automatically enroll a household in every temporary cash or ration assistance order, and interim supplies inside a camp may be treated separately from post-camp assistance.',
    residentAction:
      'Ask the Camp-in-Charge whether camp support and separate temporary assistance orders require distinct acknowledgment steps.',
    sourceId: 'src-ndma',
  },
  {
    id: 'ovl-temp-comp',
    pathwayIds: ['temporary_assistance', 'compensation'],
    title: 'Immediate temporary assistance vs. formal compensation',
    riskLevel: 'warning',
    explanation:
      'Some disaster orders adjust or separate immediate ex-gratia/temporary relief from later formal damage compensation. Rules on offsetting or non-duplication change by notification.',
    residentAction:
      'Keep records of temporary assistance separate from formal compensation records and verify disclosure rules with the Tehsildar/SDM. This tool does not determine entitlement.',
    sourceId: 'src-ndmindia',
  },
  {
    id: 'ovl-comp-rehab',
    pathwayIds: ['compensation', 'rehabilitation'],
    title: 'Damage compensation vs. rehabilitation / reconstruction schemes',
    riskLevel: 'warning',
    explanation:
      'Receiving disaster damage compensation can interact with separate state or central housing/livelihood rehabilitation schemes that prohibit duplicate claims for the same loss category.',
    residentAction:
      'Before applying to a rehabilitation scheme, confirm in writing whether prior compensation must be declared or adjusted.',
    sourceId: 'src-india-code',
  },
  {
    id: 'ovl-external-aid',
    pathwayIds: ['compensation', 'external_insurance_or_sector'],
    title: 'Government relief vs. insurance / separate sector schemes',
    riskLevel: 'warning',
    explanation:
      'Insurance claims, agricultural/fisheries packages, or welfare board benefits operate under separate rules from SDRF/NDRF disaster relief and may carry different non-duplication clauses.',
    residentAction:
      'Maintain separate folders for government relief notices and insurance or sector-scheme correspondence. Do not assume receiving one blocks or guarantees the other.',
    sourceId: 'src-states-dir',
  },
  {
    id: 'ovl-temp-rehab',
    pathwayIds: ['temporary_assistance', 'rehabilitation'],
    title: 'Temporary relief vs. long-term relocation / rehabilitation',
    riskLevel: 'info',
    explanation:
      'Temporary shelter and relief allowances are time-bound emergency measures notified separately from long-term relocation or rehabilitation eligibility.',
    residentAction:
      'Track camp closure notices and separate rehabilitation application windows published by the District Collector / SDMA.',
    sourceId: 'src-ndma',
  },
]);

export const APPLICATION_STAGES = Object.freeze([
  {
    id: 'stage-camp-entry',
    order: 1,
    pathwayIds: ['camp_registration'],
    title: '1. Relief camp entry & headcount recording',
    authority: 'Camp-in-Charge / notified camp staff',
    whatHappens:
      'Staff record displaced residents present at the notified camp. Keep any camp-issued acknowledgment reference safely offline.',
    timelineNote: 'No standard processing timeline is assumed here — check the active camp notice.',
    sourceId: 'src-ndma',
  },
  {
    id: 'stage-notification-check',
    order: 2,
    pathwayIds: ['temporary_assistance', 'compensation', 'rehabilitation'],
    title: '2. Official disaster notification & scope check',
    authority: 'State Government / SDMA / District Collector',
    whatHappens:
      'Verify that the competent authority has published an active order naming the event, affected locality, and assistance category.',
    timelineNote: 'Windows open and close per official circular; do not rely on unverified rumours.',
    sourceId: 'src-ndmindia',
  },
  {
    id: 'stage-field-verification',
    order: 3,
    pathwayIds: ['temporary_assistance', 'compensation', 'rehabilitation'],
    title: '3. Field inquiry / official assessment',
    authority: 'Revenue officer / Tehsildar / notified inspection team',
    whatHappens:
      'Authorized officers verify camp presence, household impact, or damage category against the active rule. Keep a personal note of the visit date without storing officer IDs online.',
    timelineNote: 'Inspection pace varies by disaster scale and district workload.',
    sourceId: 'src-ndmindia',
  },
  {
    id: 'stage-sanction-order',
    order: 4,
    pathwayIds: ['temporary_assistance', 'compensation', 'rehabilitation'],
    title: '4. Competent authority review & sanction order',
    authority: 'District Collector / DDMA / Relief Commissioner',
    whatHappens:
      'The competent office decides whether a request meets official criteria and records approval, query/deficiency, or rejection. Civic Help Setu never predicts this outcome.',
    timelineNote: 'Status updates must be checked only through official channels.',
    sourceId: 'src-states-dir',
  },
  {
    id: 'stage-disbursement-notice',
    order: 5,
    pathwayIds: ['temporary_assistance', 'compensation', 'rehabilitation'],
    title: '5. Assistance delivery / disbursement notice',
    authority: 'Treasury / authorized DBT office / local camp office',
    whatHappens:
      'Approved relief may be delivered in camp, in kind, or via direct transfer depending on the active order. Never enter bank account details or PFMS numbers on this site.',
    timelineNote: 'Payment verification happens only through official PFMS / DBT / district offices.',
    sourceId: 'src-pfms',
  },
  {
    id: 'stage-grievance-appeal',
    order: 6,
    pathwayIds: ['camp_registration', 'temporary_assistance', 'compensation', 'rehabilitation'],
    title: '6. Clarification, grievance, or appeal',
    authority: 'District Collector / SDM / State public grievance portal',
    whatHappens:
      'If a name is missing, a rule appears misapplied, or a rejection/deficiency notice arrives, ask for the written reason and use the official state/district grievance or appeal route.',
    timelineNote: 'Appeal filing limits depend strictly on the applicable state/central order.',
    sourceId: 'src-states-dir',
  },
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'changed_rule', label: 'Rule or circular changed / superseded' },
  { id: 'broken_or_moved_url', label: 'Official URL moved or unavailable' },
  { id: 'document_rule_update', label: 'Confirmed document rule update' },
  { id: 'jurisdiction_overlap', label: 'Overlapping authority or scheme conflict' },
]);

export const GLOSSARY = Object.freeze([
  {
    term: 'SDRF / NDRF',
    definition:
      'State Disaster Response Fund and National Disaster Response Fund — statutory public funds governed by notified central and state guidelines.',
  },
  {
    term: 'SDMA / DDMA',
    definition:
      'State and District Disaster Management Authorities responsible for planning, notifications, relief camps, and coordination.',
  },
  {
    term: 'Ex-gratia / temporary assistance',
    definition:
      'Immediate notified support provided as relief following a disaster under official government orders; not a guaranteed entitlement.',
  },
  {
    term: 'Superseded rule',
    definition:
      'An older circular or mirror portal replaced by a newer official notification. Do not rely on superseded lists.',
  },
  {
    term: 'Non-determination',
    definition:
      'This tool explains official procedures and links only. Only the competent government authority can decide eligibility or entitlement.',
  },
  {
    term: 'Overlapping schemes',
    definition:
      'Two or more relief, compensation, rehabilitation, or insurance pathways that may apply to the same disaster event and require disclosure or separate tracking.',
  },
]);
