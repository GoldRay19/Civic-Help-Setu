/**
 * Structured data for the Urban Tree Census, Pruning Permission and Citizen
 * Objection Register (#6087).
 *
 * Source integrity rules:
 * - Official URLs are restricted to portals already recorded in this repository
 *   (`src/data/treeProtectionData.js`). Entries without a confirmed source URL
 *   are marked `unavailable` or `incomplete` rather than fabricated.
 * - No real personal data, emails, phone numbers, credentials, or live case
 *   statuses appear in these records.
 * - National, state, district, municipal, and agency authorities remain
 *   strictly separated; rules from different authorities are never merged into
 *   one unqualified checklist.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_STALE_DAYS = 180;

export const JURISDICTION_LEVELS = [
  {
    id: 'national',
    label: 'National / Central',
    description: 'Central forestry, environmental protection, and general statutory reference frameworks.',
  },
  {
    id: 'state',
    label: 'State / UT',
    description: 'State-specific tree preservation Acts, Forest Departments, and statutory Tree Officer rules.',
  },
  {
    id: 'district',
    label: 'District',
    description: 'District Green Committees and collectorate-level review panels where notified.',
  },
  {
    id: 'municipal',
    label: 'Municipal / ULB',
    description: 'Municipal Tree Authorities, garden departments, tree census registers, and ward notice boards.',
  },
  {
    id: 'agency',
    label: 'Agency / Board',
    description: 'Single-window portals, biodiversity wings, and utility/development agency clearance desks.',
  },
];

export const REGISTER_CATEGORIES = [
  { id: 'tree-census', label: 'Tree Census & Inventory' },
  { id: 'pruning-permission', label: 'Pruning & Felling Permission' },
  { id: 'public-notice', label: 'Public Tree Notices' },
  { id: 'objection-channel', label: 'Citizen Objection Channels' },
];

export const VERIFICATION_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
  'guidance',
];

export const CONTENT_TYPES = {
  OFFICIAL_SOURCE: 'official-source',
  GENERAL_GUIDANCE: 'general-guidance',
};

export const RELATED_EXISTING_ROUTES = [
  {
    to: '/tree-health',
    label: 'Tree Health Inventory',
    description: 'Existing tree health condition records, inspections, and work orders.',
  },
  {
    to: '/tree-plantation-survival',
    label: 'Tree Plantation Survival Registry',
    description: 'Track compensatory plantation batches and survival observations.',
  },
  {
    to: '/services/tree-permission-guide',
    label: 'Tree Permission Guide',
    description: 'Statutory overview of pruning, transplantation, removal, and protected species.',
  },
  {
    to: '/public-tree-permission-guide',
    label: 'Public Tree Permission Guide',
    description: 'Step-by-step guide distinguishing routine pruning, hazards, and felling permits.',
  },
  {
    to: '/public-street-tree-hazard-reporting',
    label: 'Public Street Tree Hazard Reporting',
    description: 'Prepare hazard reports for leaning or storm-damaged street trees.',
  },
];

export const INITIAL_TREE_REGISTER_RECORDS = [
  {
    id: 'utc-nat-objection-guidance',
    title: 'How to Read a Public Tree Notice & File a Citizen Objection',
    category: 'objection-channel',
    contentType: CONTENT_TYPES.GENERAL_GUIDANCE,
    authority: 'Civic Help Setu (General Civic Guidance)',
    jurisdictionLevel: 'national',
    state: 'All States & UTs',
    cityOrDistrict: 'General Reference',
    portalName: 'Civic Help Setu Plain-Language Reference',
    sourceUrl: '',
    publishedDate: '2026-10-01',
    effectiveDate: '2026-10-01',
    lastVerifiedAt: '2026-11-15T00:00:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'guidance',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Objection windows vary by state Act and municipal notice — always verify the exact date printed on the official notice.',
    summary:
      'General step-by-step guidance explaining how to separate tree census entries, notice numbers, species/count lists, and objection deadlines without assuming uniform national rules.',
    caveats: [
      'General civic guidance only — not an official notification, legal advice, or statutory rulebook.',
      'Never rely on a single national timeline; state tree preservation statutes differ widely.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-10-01',
        summary: 'Initial plain-language citizen guidance published.',
        sourceUrl: '',
      },
    ],
  },
  {
    id: 'utc-state-delhi-dpta-permission',
    title: 'Delhi e-Forest Tree Felling & Pruning Permission Desk',
    category: 'pruning-permission',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Department of Forests and Wildlife, GNCTD / Tree Officer',
    jurisdictionLevel: 'state',
    state: 'Delhi (NCT)',
    cityOrDistrict: 'Delhi',
    portalName: 'Delhi e-Forest Online Citizen Services Portal',
    sourceUrl: 'https://forest.delhigovt.nic.in/tree-felling-permission',
    publishedDate: '2026-09-01',
    effectiveDate: '2026-09-01',
    lastVerifiedAt: '2026-10-15T10:00:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '2.0',
    supersededBy: '',
    objectionWindowNote: 'Reference record notes a 15-day public objection window under DPTA 1994 practice; confirm dates printed on each specific notice.',
    summary:
      'Published statutory permission channel under the Delhi Preservation of Trees Act, 1994 (Sections 8, 9, and 24). Distinguishes minor maintenance branch trimming from lopping, heading, or felling requiring prior written Tree Officer permission.',
    caveats: [
      'Civic Help Setu cannot confirm live portal uptime, fee revisions, or application status.',
      'Girth thresholds and exemptions must be re-verified directly on the Delhi e-Forest portal before filing.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-11-01',
        summary: 'Initial reference linking to Delhi Forest department root portal.',
        sourceUrl: 'https://forest.delhigovt.nic.in',
      },
      {
        version: '2.0',
        date: '2026-09-01',
        summary: 'Updated to dedicated tree-felling permission reference path and DPTA 1994 notice scope.',
        sourceUrl: 'https://forest.delhigovt.nic.in/tree-felling-permission',
      },
    ],
  },
  {
    id: 'utc-state-telangana-walta-clearance',
    title: 'Telangana Forest Department & WALTA Tree Protection Reference',
    category: 'pruning-permission',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Telangana Forest Department (WALTA Framework)',
    jurisdictionLevel: 'state',
    state: 'Telangana',
    cityOrDistrict: 'Statewide',
    portalName: 'Telangana Forest Department Portal',
    sourceUrl: 'https://forests.telangana.gov.in',
    publishedDate: '2026-10-01',
    effectiveDate: '2026-10-01',
    lastVerifiedAt: '2026-10-25T10:30:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Verify notice-specific objection deadlines under Telangana WALTA Act, 2002 directly with the designated Tree Officer.',
    summary:
      'State-level reference for Telangana Water, Land and Trees Act, 2002 (Sections 28, 29, and 35) covering urban tree clearance, compensatory planting requirements, and transplantation considerations.',
    caveats: [
      'State statutory framework; municipal procedures in GHMC areas are maintained separately under the Agency / Board tier.',
      'Do not treat this reference as an eligibility ruling or fee quote.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-10-01',
        summary: 'Recorded verified Telangana Forest Department portal reference.',
        sourceUrl: 'https://forests.telangana.gov.in',
      },
    ],
  },
  {
    id: 'utc-district-chennai-green-committee',
    title: 'Chennai District Green Committee & GCC Tree Services',
    category: 'objection-channel',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Greater Chennai Corporation (GCC) & District Green Committee',
    jurisdictionLevel: 'district',
    state: 'Tamil Nadu',
    cityOrDistrict: 'Chennai District',
    portalName: 'Greater Chennai Corporation Online Services',
    sourceUrl: 'https://chennaicorporation.gov.in/gcc/online-services',
    publishedDate: '2026-09-01',
    effectiveDate: '2026-09-01',
    lastVerifiedAt: '2026-10-05T08:45:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '1.1',
    supersededBy: '',
    objectionWindowNote: 'Confirm the active District Green Committee meeting agenda and public representation deadline with the zonal office.',
    summary:
      'District-level oversight channel where the District Green Committee reviews felling proposals exceeding local thresholds alongside Greater Chennai Corporation parks and tree services.',
    caveats: [
      'District committee approval criteria differ from routine municipal branch-clearance requests.',
      'Link verified against repository source register; confirm current online form availability on the GCC portal.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-04-01',
        summary: 'Initial GCC parks portal entry.',
        sourceUrl: 'https://chennaicorporation.gov.in',
      },
      {
        version: '1.1',
        date: '2026-09-01',
        summary: 'Updated source URL to GCC online services gateway.',
        sourceUrl: 'https://chennaicorporation.gov.in/gcc/online-services',
      },
    ],
  },
  {
    id: 'utc-muni-mumbai-bmc-tree-authority',
    title: 'BMC Tree Authority Notices & Heritage Tree Protection Portal',
    category: 'public-notice',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Brihanmumbai Municipal Corporation (BMC) Tree Authority',
    jurisdictionLevel: 'municipal',
    state: 'Maharashtra',
    cityOrDistrict: 'Mumbai',
    portalName: 'BMC Citizen Portal / Gardens & Tree Authority',
    sourceUrl: 'https://www.mcgm.gov.in/irj/portal/anonymous/qlgarden',
    publishedDate: '2026-09-15',
    effectiveDate: '2026-09-15',
    lastVerifiedAt: '2026-10-20T11:00:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Repository reference notes a 7-day objection window for standard notices; confirm the exact deadline printed on the official BMC notice.',
    summary:
      'Municipal Tree Authority portal reference under the Maharashtra (Urban Areas) Protection and Preservation of Trees Act, 1975 (as amended 2021), including pre-monsoon pruning guidance and Heritage Tree provisions.',
    caveats: [
      'Verify each ward-level notice individually; do not assume Mumbai rules apply to Pune or other Maharashtra ULBs.',
      'No live proposal counts or objection acknowledgements are retrieved by Civic Help Setu.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-09-15',
        summary: 'Added verified BMC Tree Authority portal reference.',
        sourceUrl: 'https://www.mcgm.gov.in/irj/portal/anonymous/qlgarden',
      },
    ],
  },
  {
    id: 'utc-muni-pune-pmc-tree-census',
    title: 'PMC Tree Authority Census & Cutting Permission Portal',
    category: 'tree-census',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Pune Municipal Corporation (PMC) Tree Authority',
    jurisdictionLevel: 'municipal',
    state: 'Maharashtra',
    cityOrDistrict: 'Pune',
    portalName: 'PMC Citizen Online Tree Permission Portal',
    sourceUrl: 'https://pmc.gov.in/en/tree-cutting-permission',
    publishedDate: '2026-08-15',
    effectiveDate: '2026-08-15',
    lastVerifiedAt: '2026-10-10T14:00:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Verify published objection dates on the ward tree authority notice board or official PMC portal.',
    summary:
      'Municipal portal reference covering Pune Tree Authority census references, non-emergency tree permission procedures, and compensatory native planting disclosures under the Maharashtra Act.',
    caveats: [
      'Census figures and tree ages must be verified directly from PMC records; Civic Help Setu does not host live census counts.',
      'Rules specific to PMC are kept separate from BMC Mumbai entries.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-08-15',
        summary: 'Recorded PMC tree permission and census reference.',
        sourceUrl: 'https://pmc.gov.in/en/tree-cutting-permission',
      },
    ],
  },
  {
    id: 'utc-muni-bengaluru-bbmp-forest-cell',
    title: 'BBMP Forest Cell Tree Census & Public Notice Channel',
    category: 'tree-census',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'BBMP Forest Cell / Karnataka Forest Department',
    jurisdictionLevel: 'municipal',
    state: 'Karnataka',
    cityOrDistrict: 'Bengaluru',
    portalName: 'BBMP Forest Cell Online Single Window',
    sourceUrl: 'https://bbmp.gov.in/forest.html',
    publishedDate: '2026-08-01',
    effectiveDate: '2026-08-01',
    lastVerifiedAt: '2026-10-18T09:30:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Repository reference notes 10-day objection windows and expanded newspaper publication when >50 trees are proposed; confirm on the active notice.',
    summary:
      'Municipal Forest Cell entry referencing Karnataka Preservation of Trees Act, 1976 (Sections 8, 14, and 22) permissions, public hearing notices, and ward-level tree officer coordination.',
    caveats: [
      'Do not combine BBMP Sakala timelines with other state jurisdictions.',
      'Confirm whether the specific ward notice is still open before submitting objections.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-08-01',
        summary: 'Recorded BBMP Forest Cell portal link.',
        sourceUrl: 'https://bbmp.gov.in/forest.html',
      },
    ],
  },
  {
    id: 'utc-agency-hyderabad-tsbpass-clearance',
    title: 'TS-bPASS / GHMC Urban Biodiversity Wing Single-Window Clearance',
    category: 'pruning-permission',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'GHMC Urban Biodiversity Wing / TS-bPASS Single Window',
    jurisdictionLevel: 'agency',
    state: 'Telangana',
    cityOrDistrict: 'Hyderabad',
    portalName: 'TS-bPASS Online Portal',
    sourceUrl: 'https://tsbpass.telangana.gov.in',
    publishedDate: '2026-10-01',
    effectiveDate: '2026-10-01',
    lastVerifiedAt: '2026-10-25T10:30:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'verified',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Verify active notice windows and transplantation feasibility orders directly via GHMC / TS-bPASS.',
    summary:
      'Agency single-window clearance channel coordinating tree pruning, felling, and mandatory transplantation review under Telangana WALTA guidelines for Hyderabad urban jurisdictions.',
    caveats: [
      'Applies only inside participating TS-bPASS / GHMC boundaries.',
      'Civic Help Setu does not file applications or verify payment receipts.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-10-01',
        summary: 'Added TS-bPASS single-window tree clearance reference.',
        sourceUrl: 'https://tsbpass.telangana.gov.in',
      },
    ],
  },
  {
    id: 'utc-muni-sample-stale-notice',
    title: 'Older Ward Pruning Notice Archive (Re-verification Required)',
    category: 'public-notice',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Municipal Gardens Department (Historical Reference)',
    jurisdictionLevel: 'municipal',
    state: 'Maharashtra',
    cityOrDistrict: 'Pune',
    portalName: 'PMC Citizen Portal',
    sourceUrl: 'https://pmc.gov.in',
    publishedDate: '2026-01-15',
    effectiveDate: '2026-01-15',
    lastVerifiedAt: '2026-02-20T00:00:00Z',
    maxStaleDays: 180,
    verificationStatus: 'stale',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Stale archive record — do not assume listed dates or notices remain active.',
    summary:
      'Historical municipal notice link retained strictly to demonstrate automatic staleness flagging when last-verified age exceeds the 180-day freshness threshold.',
    caveats: [
      'Verification timestamp is older than 180 days; reviewers must re-check the live official portal before citing.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-01-15',
        summary: 'Initial historical archive reference logged.',
        sourceUrl: 'https://pmc.gov.in',
      },
    ],
  },
  {
    id: 'utc-state-pruning-threshold-conflict',
    title: 'Cross-Source Review: Branch Girth Exemption Threshold Discrepancy',
    category: 'pruning-permission',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'State Tree Officer Guidance (Pending Clarification)',
    jurisdictionLevel: 'state',
    state: 'Delhi (NCT)',
    cityOrDistrict: 'Delhi',
    portalName: 'Delhi Forest Department Root Portal',
    sourceUrl: 'https://forest.delhigovt.nic.in',
    publishedDate: '2026-07-01',
    effectiveDate: '2026-07-01',
    lastVerifiedAt: '2026-10-15T10:00:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'conflicting',
    version: '1.0',
    supersededBy: '',
    objectionWindowNote: 'Conflicting summaries exist between older circulars and current portal guidance on minor trimming limits.',
    summary:
      'Flagged record highlighting conflicting secondary summaries of permissible maintenance-pruning branch girth thresholds. Preserved visibly until a reviewer attaches the latest dated official circular.',
    caveats: [
      'Do not prune branches based on conflicting summaries; request written Tree Officer clarification directly.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-07-01',
        summary: 'Flagged for human review after identifying conflicting girth threshold descriptions.',
        sourceUrl: 'https://forest.delhigovt.nic.in',
      },
    ],
  },
  {
    id: 'utc-muni-ward-census-unavailable',
    title: 'Ward-Level Open GeoJSON Tree Census Export (Source Unavailable)',
    category: 'tree-census',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Local Municipal Tree Authority (Dataset Unconfirmed)',
    jurisdictionLevel: 'municipal',
    state: 'Karnataka',
    cityOrDistrict: 'Bengaluru',
    portalName: 'Official open-data export URL not yet confirmed',
    sourceUrl: '',
    publishedDate: '2026-09-01',
    effectiveDate: '',
    lastVerifiedAt: '2026-10-18T09:30:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'unavailable',
    version: '0.1',
    supersededBy: '',
    objectionWindowNote: 'Dataset URL is currently unconfirmed or unavailable. Check the BBMP Forest Cell portal directly.',
    summary:
      'Placeholder entry documenting that a downloadable ward-level GeoJSON tree census URL has not been confirmed for this register. Shown explicitly so gaps are transparent instead of silently omitted or fabricated.',
    caveats: [
      'No dataset URL is attached because Civic Help Setu will not invent unverified endpoints.',
      'Effective date is incomplete pending official dataset publication.',
    ],
    amendmentHistory: [
      {
        version: '0.1',
        date: '2026-09-01',
        summary: 'Logged transparency placeholder for unconfirmed ward-level census export.',
        sourceUrl: '',
      },
    ],
  },
  {
    id: 'utc-state-delhi-root-superseded',
    title: 'Delhi Forest Department General Portal Tree Permission Entry (Superseded)',
    category: 'pruning-permission',
    contentType: CONTENT_TYPES.OFFICIAL_SOURCE,
    authority: 'Department of Forests and Wildlife, GNCTD',
    jurisdictionLevel: 'state',
    state: 'Delhi (NCT)',
    cityOrDistrict: 'Delhi',
    portalName: 'Delhi Forest Department Root Portal',
    sourceUrl: 'https://forest.delhigovt.nic.in',
    publishedDate: '2025-11-01',
    effectiveDate: '2025-11-01',
    lastVerifiedAt: '2026-09-01T00:00:00Z',
    maxStaleDays: DEFAULT_STALE_DAYS,
    verificationStatus: 'superseded',
    version: '1.0',
    supersededBy: 'utc-state-delhi-dpta-permission',
    objectionWindowNote: 'Replaced by the dedicated Delhi e-Forest Tree Felling & Pruning Permission Desk entry.',
    summary:
      'Superseded source version preserved for auditability so residents and reviewers can trace how the Delhi reference link evolved.',
    caveats: [
      'Do not rely on this superseded version as the current route; open the linked replacement record instead.',
    ],
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-11-01',
        summary: 'Initial root portal entry.',
        sourceUrl: 'https://forest.delhigovt.nic.in',
      },
      {
        version: '1.1',
        date: '2026-09-01',
        summary: 'Marked superseded by utc-state-delhi-dpta-permission.',
        sourceUrl: 'https://forest.delhigovt.nic.in/tree-felling-permission',
      },
    ],
  },
];

export const GUIDED_JOURNEY_STEPS = [
  {
    id: 'step-jurisdiction',
    title: 'Confirm the exact authority & boundary',
    description:
      'Check whether the tree falls under a municipal Tree Authority, District Green Committee, State Forest Department, or single-window agency. Do not apply another city’s timeline or rule.',
    tip: 'Keep the authority name and jurisdiction level attached to every note you save.',
  },
  {
    id: 'step-census-notice',
    title: 'Inspect the tree census entry or public notice',
    description:
      'Verify the notice number, publication date, tree count/species list, whether felling vs pruning vs transplantation is proposed, and the exact objection closing date printed on the official notice.',
    tip: 'Compare the date on the posted site notice against the latest portal amendment; flag discrepancies as conflicts.',
  },
  {
    id: 'step-evidence',
    title: 'Organize safe, non-sensitive site evidence',
    description:
      'Use public vantage points without trespassing or obstructing traffic. Capture neutral contextual photos, ward/landmark notes, and census tag numbers — never upload identity numbers, passwords, or private neighbour data.',
    tip: 'Label every note you record as a user-entered observation, never as an official status.',
  },
  {
    id: 'step-objection',
    title: 'Prepare & verify the official objection channel',
    description:
      'Use only the verified portal or office channel listed on the notice. Record the date and acknowledgement receipt number locally if you choose to submit directly with the authority.',
    tip: 'Civic Help Setu does not submit objections or guarantee outcomes on your behalf.',
  },
  {
    id: 'step-followup',
    title: 'Track amendments, inspections & compensatory commitments',
    description:
      'Re-check the official portal for revised orders, site inspection minutes, or compensatory plantation undertakings. Print or export your redacted summary before attending public hearings.',
    tip: 'Cross-link surviving sapling checks with the Tree Plantation Survival Registry.',
  },
];

export const EVIDENCE_CHECKLIST_ITEMS = [
  {
    id: 'chk-authority-confirmed',
    label: 'Confirmed responsible authority and jurisdiction tier (never mixed with another city’s rules)',
    required: true,
    category: 'Scope',
  },
  {
    id: 'chk-notice-date',
    label: 'Recorded official notice reference, publication date, and stated objection closing date',
    required: true,
    category: 'Notice',
  },
  {
    id: 'chk-action-distinction',
    label: 'Separated pruning, transplantation, removal/felling, and emergency hazard notices',
    required: true,
    category: 'Scope',
  },
  {
    id: 'chk-source-freshness',
    label: 'Checked source URL, last-verified timestamp, and any stale/conflicting/superseded flags',
    required: true,
    category: 'Provenance',
  },
  {
    id: 'chk-privacy-screen',
    label: 'Verified draft notes exclude passwords, OTPs, Aadhaar/PAN, bank details, phone numbers, and emails',
    required: true,
    category: 'Privacy',
  },
  {
    id: 'chk-census-tag',
    label: 'Noted visible municipal tree census tag number or species label (if displayed publicly)',
    required: false,
    category: 'Evidence',
  },
  {
    id: 'chk-context-photo',
    label: 'Saved neutral wide-angle reference photo description from a public vantage point',
    required: false,
    category: 'Evidence',
  },
  {
    id: 'chk-amendment-check',
    label: 'Checked whether a later circular or amendment supersedes the posted notice',
    required: false,
    category: 'Provenance',
  },
];

export const TREE_CENSUS_GLOSSARY = [
  {
    term: 'Tree Census / Tree Inventory',
    plainMeaning:
      'A municipal count and location catalogue of standing trees (often with species, girth, canopy condition, and tag ID) used to track urban tree cover and evaluate permission requests.',
  },
  {
    term: 'Designated Tree Officer',
    plainMeaning:
      'The statutory forest or municipal officer empowered under state tree preservation law to inspect trees, issue public notices, and grant or refuse pruning/felling permission.',
  },
  {
    term: 'Pruning vs Lopping vs Felling',
    plainMeaning:
      'Pruning is light maintenance trimming of small branches. Lopping removes major limbs or the crown. Felling removes the standing tree entirely — stricter statutory permission usually applies as severity increases.',
  },
  {
    term: 'Public Objection Window',
    plainMeaning:
      'The dated period printed on an official tree notice during which residents may submit written objections or representations before a final decision is issued.',
  },
  {
    term: 'Heritage Tree',
    plainMeaning:
      'An older or ecologically significant tree given heightened statutory protection in certain jurisdictions (for example, age-based thresholds notified under state amendments).',
  },
  {
    term: 'Compensatory Plantation',
    plainMeaning:
      'A statutory condition requiring an applicant or agency to plant and maintain replacement native saplings when felling is officially permitted. Survival ratios vary by jurisdiction.',
  },
  {
    term: 'Superseded Record',
    plainMeaning:
      'An older source link or notice retained for history after a newer official version replaced it. Always follow the linked current version.',
  },
  {
    term: 'Stale / Unverified Source',
    plainMeaning:
      'A source whose last-verified date is older than the freshness threshold (default 180 days) or whose URL/details could not be confirmed. Treat it as needing re-verification.',
  },
];
