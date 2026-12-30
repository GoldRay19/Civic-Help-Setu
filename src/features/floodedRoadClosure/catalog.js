/**
 * @file catalog.js
 * @description Canonical official public portals, safety rules, jurisdiction
 * metadata, and clearly labeled illustrative demo fixtures for the Flooded
 * Road and Underpass Closure Verification Reporting Tool (#8056).
 *
 * Provenance rules:
 * - Official source URLs are strictly HTTPS canonical government portals
 *   already referenced in Civic Help Setu (no fabricated deep links, local
 *   contacts, office hours, or restoration timelines).
 * - Demo community reports and sample official notices carry
 *   dataKind: 'illustrative_demo'. No live municipal, traffic, or weather
 *   API is connected.
 */

export const DEFAULT_AS_OF_ISO = '2026-12-30T10:00:00Z';
export const DEFAULT_AS_OF_DATE = '2026-12-30';

export const COMMUNITY_STALE_HOURS = 6;
export const OFFICIAL_STALE_HOURS = 24;
export const REFERENCE_STALE_DAYS = 180;
export const CLUSTER_DISTANCE_METERS = 500;
export const CLUSTER_WINDOW_HOURS = 4;
export const COORD_DECIMAL_PLACES = 2;

export const HAZARD_TYPES = Object.freeze([
  { id: 'waterlogged_road', label: 'Waterlogged road' },
  { id: 'submerged_underpass', label: 'Submerged underpass / subway' },
  { id: 'closed_route', label: 'Officially closed public route' },
  { id: 'drain_overflow', label: 'Stormwater drain overflow onto carriageway' },
]);

export const SEVERITY_LEVELS = Object.freeze([
  { id: 'ankle_minor', label: 'Ankle-deep (minor ponding — still avoid hidden openings)', rank: 1 },
  { id: 'knee_moderate', label: 'Knee-deep (unsafe for two-wheelers & small vehicles)', rank: 2 },
  { id: 'waist_severe', label: 'Waist-deep or fast-moving (severe hazard — do not enter)', rank: 3 },
  { id: 'unknown_unsafe', label: 'Depth unknown / poor visibility (treat as unsafe)', rank: 2 },
]);

export const AUTHORITY_ROLES = Object.freeze([
  { id: 'community', label: 'Community viewer (read & submit unverified draft)', canPublish: false },
  { id: 'traffic_police', label: 'Traffic Police', canPublish: true },
  { id: 'municipal_body', label: 'Municipal Corporation / ULB', canPublish: true },
  { id: 'disaster_management', label: 'Disaster Management Authority (DDMA / SDMA)', canPublish: true },
  { id: 'highway_authority', label: 'Highway / PWD Authority', canPublish: true },
]);

export const OFFICIAL_CLOSURE_STATUSES = Object.freeze([
  { id: 'verified_closed', label: 'Verified closed' },
  { id: 'verified_restricted', label: 'Verified restricted (authority-controlled)' },
  { id: 'verified_cleared', label: 'Verified cleared (check on-site signage)' },
  { id: 'conflicting', label: 'Conflicting official notices' },
  { id: 'unavailable', label: 'Official source unavailable' },
  { id: 'superseded', label: 'Superseded by newer notice' },
]);

export const SAFETY_WARNINGS = Object.freeze([
  'Do not drive, ride, or walk into flooded roads or submerged underpasses. Water hides depth, stalled vehicles, road collapses, and open manholes.',
  'Keep clear of streetlights, traffic signal poles, feeder pillars, and fallen cables near standing water.',
  'Community reports are always unverified until checked by traffic, municipal, highway, or disaster-management authorities.',
  'Civic Help Setu never generates safe routes or passability guarantees from unverified, stale, conflicting, or unavailable reports.',
]);

/**
 * Only widely established national emergency codes already documented in
 * Civic Help Setu. Local control-room numbers and operating hours are never
 * fabricated.
 */
export const VERIFIED_EMERGENCY_LINES = Object.freeze([
  {
    number: '112',
    label: 'Pan-India Emergency Response (ERSS)',
    scope: 'All States & UTs — immediate life safety, rescue, or traffic hazard',
  },
  {
    number: '1077',
    label: 'District Disaster Control Room',
    scope: 'Most districts — confirm your local district portal before relying on availability',
  },
  {
    number: '1070',
    label: 'State Disaster / Relief Control Room',
    scope: 'Most States & UTs — confirm locally on your State SDMA portal',
  },
  {
    number: '1033',
    label: 'National Highway Helpline (NHAI)',
    scope: 'National Highways only — not municipal ward roads',
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'mh-mumbai',
    state: 'Maharashtra',
    district: 'Mumbai',
    label: 'Mumbai, Maharashtra',
    primaryAuthorities: 'BMC / MCGM Storm Water Drains, Mumbai Traffic Police, MMRDA (select corridors)',
    portalUrl: 'https://www.mcgm.gov.in/',
    lastVerifiedDate: '2026-12-30',
    notes: 'Expressways, rail underbridges, and municipal drains fall under separate agencies.',
  },
  {
    id: 'dl-south',
    state: 'Delhi (NCT)',
    district: 'South Delhi',
    label: 'South Delhi, Delhi (NCT)',
    primaryAuthorities: 'MCD, PWD Delhi, I&FC, Delhi Traffic Police, NHAI (highway stretches)',
    portalUrl: 'https://mcdonline.nic.in/',
    lastVerifiedDate: '2026-12-30',
    notes: 'Road width and asset register split ownership across agencies; conflicting advisories can occur.',
  },
  {
    id: 'tn-chennai',
    state: 'Tamil Nadu',
    district: 'Chennai',
    label: 'Chennai, Tamil Nadu',
    primaryAuthorities: 'Greater Chennai Corporation (GCC), State Highways, Traffic Police, CMWSSB (sewer)',
    portalUrl: 'https://chennaicorporation.gov.in/',
    lastVerifiedDate: '2026-12-30',
    notes: 'Confirm whether an underpass belongs to GCC, State Highways, or Railways.',
  },
  {
    id: 'ka-bengaluru',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    label: 'Bengaluru Urban, Karnataka',
    primaryAuthorities: 'BBMP SWD Wing, Traffic Police, BDA / Metro / NHAI (corridor interfaces)',
    portalUrl: 'https://bbmp.gov.in/',
    lastVerifiedDate: '2026-12-30',
    notes: 'Verify arterial underpass closures directly with local traffic police advisories.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-ndma-sachet',
    title: 'NDMA SACHET Geo-Targeted Disaster Alert Portal',
    authority: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'National (All States & UTs)',
    url: 'https://sachet.ndma.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Official geo-targeted heavy rainfall, flood, and safety alerts.',
    limitations: 'Does not provide street-by-street live underpass barricading status.',
  },
  {
    id: 'src-ndma',
    title: 'NDMA Urban Flood Management Framework',
    authority: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'National (All States & UTs)',
    url: 'https://ndma.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'National urban flooding preparedness guidelines and safety do/don’t advisories.',
    limitations: 'Policy guidance only; local road closures rest with municipal, police, and district authorities.',
  },
  {
    id: 'src-imd',
    title: 'India Meteorological Department (IMD)',
    authority: 'IMD, Ministry of Earth Sciences',
    jurisdiction: 'National (District weather outlooks)',
    url: 'https://mausam.imd.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Official rainfall forecasts and district nowcasts.',
    limitations: 'Rainfall alerts indicate flood risk, not road passability.',
  },
  {
    id: 'src-morth',
    title: 'Ministry of Road Transport and Highways (MoRTH)',
    authority: 'MoRTH, Government of India',
    jurisdiction: 'National Highways',
    url: 'https://morth.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'National highway administration rules and safety circulars.',
    limitations: 'Covers National Highways only; municipal lanes are governed locally.',
  },
  {
    id: 'src-nhai',
    title: 'National Highways Authority of India (NHAI)',
    authority: 'NHAI, MoRTH',
    jurisdiction: 'National Highways',
    url: 'https://www.nhai.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Highway corridor operations, advisories, and closure management.',
    limitations: 'Check on-site signage and NHAI updates before travel; no live feed is connected here.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Government of India',
    jurisdiction: 'National escalation',
    url: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Formal public grievance channel for unresolved civic or highway infrastructure issues.',
    limitations: 'Not for emergency rescue or real-time traffic diversion requests.',
  },
  {
    id: 'src-bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    authority: 'BMC / MCGM',
    jurisdiction: 'Mumbai, Maharashtra',
    url: 'https://www.mcgm.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Official municipal portal for Mumbai civic notices and stormwater grievances.',
    limitations: 'No automated closure feed is integrated in this tool.',
  },
  {
    id: 'src-mcd',
    title: 'Municipal Corporation of Delhi (MCD)',
    authority: 'MCD',
    jurisdiction: 'Delhi (NCT)',
    url: 'https://mcdonline.nic.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Official MCD portal for civic grievances; verify arterial ownership separately.',
    limitations: 'Road ownership splits across MCD, PWD, I&FC, DDA, and NHAI.',
  },
  {
    id: 'src-gcc',
    title: 'Greater Chennai Corporation (GCC)',
    authority: 'GCC',
    jurisdiction: 'Chennai, Tamil Nadu',
    url: 'https://chennaicorporation.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Official municipal portal for Chennai civic and stormwater notices.',
    limitations: 'Rail underbridges and State Highways may have separate advisories.',
  },
  {
    id: 'src-bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    authority: 'BBMP',
    jurisdiction: 'Bengaluru Urban, Karnataka',
    url: 'https://bbmp.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationStatus: 'verified',
    purpose: 'Official municipal portal for Bengaluru stormwater and ward notices.',
    limitations: 'Confirm live closure status with local traffic advisories.',
  },
]);

/**
 * Illustrative demo community reports (NOT live citizen submissions).
 * Designed to exercise duplicate clustering, stale observations, conflicting
 * reports, and strict "unverified never creates a safe route" enforcement.
 */
export const SEED_COMMUNITY_REPORTS = Object.freeze([
  {
    id: 'demo-rpt-101',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'mh-mumbai',
    corridor: 'Sample Railway Underpass North Approach',
    hazardType: 'submerged_underpass',
    severity: 'waist_severe',
    reportedPassable: false,
    approxLat: 19.04,
    approxLng: 72.86,
    observedAt: '2026-12-30T08:40:00Z',
    submittedAt: '2026-12-30T08:45:00Z',
    note: 'Demo report: Standing muddy water across both lanes; depth markers obscured.',
    verificationStatus: 'unverified',
  },
  {
    id: 'demo-rpt-102',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'mh-mumbai',
    corridor: 'Sample Railway Underpass North Approach',
    hazardType: 'submerged_underpass',
    severity: 'knee_moderate',
    reportedPassable: false,
    approxLat: 19.04,
    approxLng: 72.86,
    observedAt: '2026-12-30T09:15:00Z',
    submittedAt: '2026-12-30T09:20:00Z',
    note: 'Demo duplicate report: Traffic slowing down before the subway dip; barricades requested.',
    verificationStatus: 'unverified',
  },
  {
    id: 'demo-rpt-103',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'dl-south',
    corridor: 'Sample Arterial Subway Service Lane',
    hazardType: 'waterlogged_road',
    severity: 'knee_moderate',
    reportedPassable: false,
    approxLat: 28.54,
    approxLng: 77.26,
    observedAt: '2026-12-30T08:30:00Z',
    submittedAt: '2026-12-30T08:35:00Z',
    note: 'Demo report: Water pooling near service road bend; bus traffic stalled.',
    verificationStatus: 'unverified',
  },
  {
    id: 'demo-rpt-104',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'dl-south',
    corridor: 'Sample Arterial Subway Service Lane',
    hazardType: 'waterlogged_road',
    severity: 'ankle_minor',
    reportedPassable: true,
    approxLat: 28.54,
    approxLng: 77.26,
    observedAt: '2026-12-30T09:30:00Z',
    submittedAt: '2026-12-30T09:35:00Z',
    note: 'Demo conflicting report: One lane appeared passable to a commuter; unverified.',
    verificationStatus: 'unverified',
  },
  {
    id: 'demo-rpt-105',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'tn-chennai',
    corridor: 'Sample Low-Lying Bus Corridor',
    hazardType: 'waterlogged_road',
    severity: 'unknown_unsafe',
    reportedPassable: false,
    approxLat: 12.98,
    approxLng: 80.22,
    observedAt: '2026-12-29T23:00:00Z',
    submittedAt: '2026-12-29T23:10:00Z',
    note: 'Demo stale report: Observed overnight (older than 6-hour live freshness threshold).',
    verificationStatus: 'unverified',
  },
]);

/**
 * Illustrative demo official closure notices (NOT live government orders).
 * Exercises verified closure, conflicting official notices, stale notice, and
 * unavailable source states.
 */
export const SEED_OFFICIAL_CLOSURES = Object.freeze([
  {
    id: 'demo-off-201',
    noticeCode: 'DEMO-MUM-UP-01',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'mh-mumbai',
    corridor: 'Sample Railway Underpass North Approach',
    hazardType: 'submerged_underpass',
    status: 'verified_closed',
    authorityRole: 'traffic_police',
    authorityName: 'Sample Traffic Police Advisory (Illustrative)',
    sourceUrl: 'https://www.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-30T09:30:00Z',
    summary: 'Demo closure notice: Underpass closed to all vehicles due to waterlogging. Follow on-site barricades.',
    officialAdvisoryNote: 'Demo only: Follow local traffic police signage on elevated roads; do not attempt to cross the underpass.',
    linkedClusterIds: [],
    history: [
      {
        version: 'v1',
        recordedAt: '2026-12-30T09:30:00Z',
        authorityName: 'Sample Traffic Police Advisory (Illustrative)',
        authorityRole: 'traffic_police',
        status: 'verified_closed',
        summary: 'Initial illustrative closure notice issued pending drainage clearance.',
        sourceUrl: 'https://www.mcgm.gov.in/',
      },
    ],
  },
  {
    id: 'demo-off-202',
    noticeCode: 'DEMO-DEL-SW-02',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'dl-south',
    corridor: 'Sample Arterial Subway Service Lane',
    hazardType: 'waterlogged_road',
    status: 'conflicting',
    authorityRole: 'municipal_body',
    authorityName: 'Sample Multi-Agency Notice (Illustrative)',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-30T08:00:00Z',
    summary: 'Demo conflict: One local bulletin reports partial clearance while another warns of active ponding.',
    officialAdvisoryNote: 'Blocked pending official reconciliation across road-owning agencies.',
    linkedClusterIds: [],
    history: [
      {
        version: 'v1',
        recordedAt: '2026-12-30T08:00:00Z',
        authorityName: 'Sample Multi-Agency Notice (Illustrative)',
        authorityRole: 'municipal_body',
        status: 'conflicting',
        summary: 'Flagged as conflicting until road-owning agency confirms status on-site.',
        sourceUrl: 'https://mcdonline.nic.in/',
      },
    ],
  },
  {
    id: 'demo-off-203',
    noticeCode: 'DEMO-CHN-BC-03',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'tn-chennai',
    corridor: 'Sample Low-Lying Bus Corridor',
    hazardType: 'closed_route',
    status: 'verified_closed',
    authorityRole: 'disaster_management',
    authorityName: 'Sample District Control Notice (Illustrative)',
    sourceUrl: 'https://chennaicorporation.gov.in/',
    lastVerifiedAt: '2026-12-28T06:00:00Z',
    summary: 'Demo stale notice: Last verified more than 24 hours ago. Do not assume current road condition.',
    officialAdvisoryNote: '',
    linkedClusterIds: [],
    history: [
      {
        version: 'v1',
        recordedAt: '2026-12-28T06:00:00Z',
        authorityName: 'Sample District Control Notice (Illustrative)',
        authorityRole: 'disaster_management',
        status: 'verified_closed',
        summary: 'Recorded during illustrative heavy-rain exercise; awaiting re-verification.',
        sourceUrl: 'https://chennaicorporation.gov.in/',
      },
    ],
  },
  {
    id: 'demo-off-204',
    noticeCode: 'DEMO-BLR-OR-04',
    dataKind: 'illustrative_demo',
    jurisdictionId: 'ka-bengaluru',
    corridor: 'Sample Ring Road Underpass (Feed Offline)',
    hazardType: 'submerged_underpass',
    status: 'unavailable',
    authorityRole: 'highway_authority',
    authorityName: 'Sample Corridor Source (Unavailable)',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '',
    summary: 'Demo unavailable state: Official closure feed could not be reached. Treat route condition as unknown.',
    officialAdvisoryNote: '',
    linkedClusterIds: [],
    history: [],
  },
]);
