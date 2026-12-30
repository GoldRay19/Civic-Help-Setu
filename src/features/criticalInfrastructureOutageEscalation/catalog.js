/**
 * Official reference catalog and illustrative jurisdiction records for the
 * Critical Public Infrastructure Emergency Outage Escalation Planner (#8048).
 *
 * Rules enforced in this catalog:
 * - Official government/statutory URLs only (`dataKind: 'official_reference'`).
 * - Escalation timelines appear ONLY where verified from an official source;
 *   when no single national/verified timeline applies, `timelineHours` /
 *   `timelineLabel` stay null and `timelineStatus` explains the uncertainty.
 * - No fabricated phone numbers, emails, personal names, live outage status,
 *   or contractor availability.
 * - Sample jurisdiction profiles use generic ward/zone descriptions
 *   (`dataKind: 'illustrative_demo'`) to demonstrate complete, cross-agency,
 *   incomplete, stale, and unavailable-source states safely.
 */

export const PLANNER_META = {
  id: 'critical-infrastructure-outage-escalation',
  issueNumber: 8048,
  referenceDate: '2026-12-30',
  staleSourceDays: 180,
  staleNoticeDays: 7,
  duplicateWindowHours: 72,
  disclaimer:
    'Planning and reference tool only. Civic Help Setu does not submit reports to government authorities, confirm live outage status, dispatch crews, or guarantee restoration timelines.',
  emergencyNotice:
    'For immediate life-safety danger (fallen live wires, structural collapse, blocked active evacuation, or medical emergency), contact local emergency services (112 in India) or follow official district alerts on SACHET rather than waiting on this planning log.',
  privacyNotice:
    'Keep personal data out of outage notes. Local drafts redact phones, emails, UPI handles, Aadhaar/PAN, OTPs, coordinates, and reference codes before saving in your browser.',
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official source reference',
  illustrative_demo: 'Illustrative demo record (not live status)',
};

export const AUTHORITY_TIERS = [
  {
    id: 'municipal',
    label: 'Municipal Authority (ULB)',
    shortLabel: 'Municipal',
    scope:
      'Streetlight poles, fixtures, luminaires, public/relief-site toilet O&M, drains, and municipal building upkeep inside urban local body limits.',
  },
  {
    id: 'utility',
    label: 'Power or Water Utility',
    shortLabel: 'Utility',
    scope:
      'Distribution feeders, transformers, metered supply lines, DISCOM fault restoration, and piped water/sewerage pumping networks.',
  },
  {
    id: 'district',
    label: 'District Administration / DDMA',
    shortLabel: 'District',
    scope:
      'Emergency coordination across agencies, designated relief camps, evacuation corridors, PWD civil works tasking, and unresolved escalation.',
  },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'ndma',
    title: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National (India)',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Disaster Resilience Maintainers',
    timelinePolicy:
      'Sets Disaster Management Act Sec. 12 minimum standards framework (shelter, water, sanitation, lighting safety). Does not publish one national repair-hour SLA for individual fixtures.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'ndmindia',
    title: 'MHA Disaster Management Division (NDM India)',
    url: 'https://ndmindia.mha.gov.in/',
    jurisdiction: 'National (India)',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Disaster Resilience Maintainers',
    timelinePolicy:
      'Publishes national disaster management advisories and response coordination notices. No single fixture-level repair SLA.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'sachet',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    url: 'https://sachet.ndma.gov.in/',
    jurisdiction: 'National (India)',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Disaster Resilience Maintainers',
    timelinePolicy:
      'Official geo-targeted emergency alert portal; not a municipal ticket portal or repair SLA schedule.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'powermin',
    title: 'Ministry of Power — Electricity (Rights of Consumers) Rules, 2020',
    url: 'https://powermin.gov.in/',
    jurisdiction: 'National (India) — State ERC sets specific hours',
    authorityTier: 'utility',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Energy & Utility Maintainers',
    timelinePolicy:
      'Requires immediate electronic intimation with estimated restoration time and 24x7 call center info; exact restoration hours and compensation are set by each State Electricity Regulatory Commission (SERC).',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'depwd',
    title: 'DEPwD — Barrier-Free Environment & RPwD Act Framework',
    url: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
    jurisdiction: 'National (India)',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Accessibility Maintainers',
    timelinePolicy:
      'RPwD Act 2016 (Sections 40, 44, 45) mandates accessible built environments including ramps. No single national emergency repair-hour SLA is published centrally here.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'indiacode',
    title: 'India Code — Digital Repository of Central & State Acts',
    url: 'https://www.indiacode.nic.in/',
    jurisdiction: 'National (India)',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Legal Reference Maintainers',
    timelinePolicy:
      'Primary statutory text lookup for the Disaster Management Act 2005 and RPwD Act 2016; check state-specific rules for local repair timelines.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'sbmurban',
    title: 'Swachh Bharat Mission — Urban (MoHUA)',
    url: 'https://sbmurban.org/',
    jurisdiction: 'National — Urban Local Bodies (India)',
    authorityTier: 'municipal',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Sanitation Maintainers',
    timelinePolicy:
      'Public toilet quality and municipal sanitation programme portal. Operational repair timelines depend on each Urban Local Body citizen charter or O&M contract.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS — Public Grievance Redressal Portal (DARPG)',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'National (India) — General administrative grievance ceiling',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Grievance Escalation Maintainers',
    timelinePolicy:
      'Maximum 21 days for general grievance redressal; 30 days for appeal disposal after "Poor" feedback. This is an administrative ceiling — NOT an emergency outage restoration SLA.',
    hasVerifiedTimeline: true,
    officialTimelineLabel:
      'Up to 21 days for grievance redressal (30 days for appeal disposal) — administrative ceiling only, not an emergency response SLA.',
  },
  {
    id: 'india-states',
    title: 'National Portal of India — Official State & UT Websites',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'National / State & UT Fallback Directory',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Directory Maintainers',
    timelinePolicy:
      'Verified fallback directory when a district, municipal, or utility jurisdiction record is incomplete.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'osdma',
    title: 'Odisha SDMA (OSDMA) — Emergency Contacts & Shelter Portal',
    url: 'https://www.osdma.org/emergency-contacts/',
    jurisdiction: 'State — Odisha',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Odisha Desk Maintainers',
    timelinePolicy:
      'Official state disaster authority contact directory. Check active district notices for event-specific restoration windows.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'ksdma',
    title: 'Kerala SDMA (KSDMA) — Official Portal',
    url: 'https://sdma.kerala.gov.in/',
    jurisdiction: 'State — Kerala',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Kerala Desk Maintainers',
    timelinePolicy:
      'Official state disaster management portal. Local LSGD / KSEB / PWD timelines must be verified on the respective official portal.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'asdma',
    title: 'Assam SDMA (ASDMA) — Official Portal',
    url: 'https://asdma.assam.gov.in/',
    jurisdiction: 'State — Assam',
    authorityTier: 'district',
    lastVerified: '2026-12-30',
    sourceStatus: 'verified',
    dataKind: 'official_reference',
    owner: 'Civic Help Setu — Assam Desk Maintainers',
    timelinePolicy:
      'Official state disaster management portal. Local municipal and power-utility restoration timelines depend on district advisories.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'archived-charter-ref',
    title: 'Archived Municipal Lighting Citizen Charter Summary (Stale Reference)',
    url: 'https://sbmurban.org/',
    jurisdiction: 'National — Illustrative Stale Snapshot',
    authorityTier: 'municipal',
    lastVerified: '2026-03-15',
    sourceStatus: 'stale',
    dataKind: 'illustrative_demo',
    owner: 'Civic Help Setu — Verification Queue',
    timelinePolicy:
      'Outdated snapshot (>180 days old). Do not rely on archived charter timelines; re-verify on the current municipal portal.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
  {
    id: 'live-outage-feed-unavailable',
    title: 'Automated Local Utility & Municipal Outage Status Feed (Unavailable)',
    url: 'https://powermin.gov.in/',
    jurisdiction: 'Municipal / Utility — Integration Unavailable',
    authorityTier: 'utility',
    lastVerified: '2026-12-30',
    sourceStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    owner: 'Civic Help Setu — Integration Status',
    timelinePolicy:
      'No verified live outage API is connected in this low-bandwidth client. Use official portals directly to confirm live repair status.',
    hasVerifiedTimeline: false,
    officialTimelineLabel: null,
  },
];

export const INFRASTRUCTURE_CATEGORIES = [
  {
    id: 'evacuation_street_lighting',
    label: 'Street lighting on evacuation routes',
    shortLabel: 'Evacuation Lighting',
    summary:
      'Prolonged dark corridors on designated evacuation roads, shelter approaches, pedestrian bridges, or assembly-point paths.',
    primaryTier: 'municipal',
    crossAgencyNote:
      'Lamp fixtures and poles usually sit with the municipal electrical wing, while feeder power, transformers, and area outages belong to the electricity distribution utility (DISCOM). DDMA coordinates corridor priority during active alerts.',
    sourceIds: ['ndma', 'powermin', 'cpgrams'],
    subCauses: [
      {
        id: 'fixture_or_pole_fault',
        label: 'Lamp fixture, timer, or single pole fault (power present nearby)',
        primaryTier: 'municipal',
        supportingTiers: ['district'],
        crossAgency: false,
        handoffTrigger:
          'Escalate to DDMA only if the unlit stretch serves an active evacuation route or remains unresolved beyond the official local citizen charter.',
        handoffSteps: [
          'Log nearest pole number or generic corridor landmark (no personal addresses).',
          'Submit to the municipal street-lighting / electrical maintenance wing first.',
          'Keep the masked acknowledgement reference and confirm corridor priority with DDMA if an active alert is in force.',
        ],
      },
      {
        id: 'feeder_or_grid_outage',
        label: 'Area feeder / transformer outage affecting street lighting and buildings',
        primaryTier: 'utility',
        supportingTiers: ['municipal', 'district'],
        crossAgency: true,
        handoffTrigger:
          'Cross-agency handoff: if the utility restores feeder supply yet streetlights stay dark, transfer the reference back to the municipal electrical wing.',
        handoffSteps: [
          'Report the feeder/area outage to the electricity distribution utility (DISCOM) and request an estimated restoration time under the Electricity (Rights of Consumers) Rules, 2020.',
          'If emergency evacuation is active, notify the district control room (DDMA) so temporary lighting can be prioritized.',
          'After utility power returns, file or reopen the municipal lighting ticket if corridor lamps remain off.',
        ],
      },
      {
        id: 'storm_damage_shared',
        label: 'Fallen pole, damaged overhead wire, or blocked evacuation corridor',
        primaryTier: 'district',
        supportingTiers: ['utility', 'municipal'],
        crossAgency: true,
        handoffTrigger:
          'Multi-agency safety handoff: district emergency control coordinates immediate isolation by the utility before municipal debris/pole clearance.',
        handoffSteps: [
          'Stay clear of downed wires and alert emergency services (112) immediately for active electrical hazard.',
          'Notify DDMA for corridor warning signage or detour.',
          'Confirm power isolation by the utility before municipal electrical/roads crews restore lighting.',
        ],
      },
    ],
    evidenceChecklist: [
      { id: 'sl-corridor', label: 'Generic route segment or landmark (avoid home addresses)', required: true },
      { id: 'sl-pole-count', label: 'Approximate count of dark poles or length of unlit stretch', required: true },
      { id: 'sl-duration', label: 'Date/time outage started and total hours unlit', required: true },
      { id: 'sl-nearby-power', label: 'Whether adjacent buildings or traffic signals have power (helps separate municipal vs. utility)', required: true },
      { id: 'sl-safe-photo', label: 'Safe-distance daylight or dusk photo of pole number/dark stretch (no faces, plates, or live-wire approach)', required: false },
      { id: 'sl-prior-ref', label: 'Masked reference code from any prior municipal or utility report', required: false },
    ],
  },
  {
    id: 'relief_site_toilets',
    label: 'Public toilets at relief sites',
    shortLabel: 'Relief-Site Toilets',
    summary:
      'Extended closure, blocked drains, missing water supply, broken locks/lighting, or inaccessible toilets serving designated relief camps.',
    primaryTier: 'municipal',
    crossAgencyNote:
      'Cleaning, doors, locks, and lighting belong to the municipal sanitation/O&M wing or site operator, while bulk water supply and sewer mains often sit with the water/PHE utility. Relief-camp nodal officers (DDMA) oversee minimum camp standards.',
    sourceIds: ['ndma', 'sbmurban', 'cpgrams'],
    subCauses: [
      {
        id: 'sanitation_maintenance',
        label: 'Locked cubicles, broken latches/lights, waste overflow, or uncleaned unit',
        primaryTier: 'municipal',
        supportingTiers: ['district'],
        crossAgency: false,
        handoffTrigger:
          'Loop in the district relief-camp nodal officer if usable gender-segregated or accessible toilets drop below safe availability.',
        handoffSteps: [
          'Record which unit (generic zone/block label), gender/accessible compartment, and failure type without photographing residents.',
          'Submit to the municipal sanitation / O&M team responsible for the site.',
          'Notify the relief-camp nodal officer (DDMA) if alternative sanitation or privacy repairs are urgently needed.',
        ],
      },
      {
        id: 'water_or_sewer_supply',
        label: 'No water supply for flushing/washing or blocked main sewer line',
        primaryTier: 'utility',
        supportingTiers: ['municipal', 'district'],
        crossAgency: true,
        handoffTrigger:
          'Cross-agency handoff: water/PHE utility restores main line or tanker supply while municipal sanitation restores internal plumbing and reopening.',
        handoffSteps: [
          'Confirm whether the water outage affects only the toilet block or the broader relief site.',
          'Route main-line water/sewer interruption to the water supply / PHE utility and log the masked reference.',
          'Alert DDMA camp management to arrange temporary water or mobile sanitation if outage persists.',
        ],
      },
      {
        id: 'relief_site_accessibility_closure',
        label: 'Accessible or women-specific toilet locked/unusable during active camp',
        primaryTier: 'district',
        supportingTiers: ['municipal'],
        crossAgency: true,
        handoffTrigger:
          'Direct DDMA oversight required under minimum relief-camp standards for dignity, accessibility, and menstrual hygiene continuity.',
        handoffSteps: [
          'Flag the specific access/privacy barrier (lock, step, light, water, disposal bin) to the camp nodal officer.',
          'Copy the municipal sanitation / O&M ticket reference for maintenance follow-up.',
          'Keep a local masked log of repeated outages to support formal escalation.',
        ],
      },
    ],
    evidenceChecklist: [
      { id: 'rt-site-label', label: 'Relief site / toilet block generic identifier (no occupant names)', required: true },
      { id: 'rt-issue-type', label: 'Exact failure: locked, no water, overflow, broken light/latch, or blocked accessible unit', required: true },
      { id: 'rt-duration', label: 'Date/time first observed and hours out of service', required: true },
      { id: 'rt-alt-access', label: 'Whether any safe, working alternative toilet is open nearby (note accessible/gender-segregated gap)', required: true },
      { id: 'rt-safe-photo', label: 'Optional exterior notice/closure sign photo (never photograph people or occupied interiors)', required: false },
      { id: 'rt-prior-ref', label: 'Masked reference code from camp desk or municipal sanitation portal', required: false },
    ],
  },
  {
    id: 'emergency_access_ramps',
    label: 'Access ramps at emergency facilities',
    shortLabel: 'Access Ramps',
    summary:
      'Damaged, flooded, obstructed, steep/broken-handrail, or unusable wheelchair and stretcher access ramps at hospitals, clinics, shelters, or emergency centres.',
    primaryTier: 'district',
    crossAgencyNote:
      'Civil repair may belong to PWD/building engineering or municipal engineering, while temporary obstruction removal and safe alternate entry belong to the facility nodal officer and DDMA.',
    sourceIds: ['depwd', 'indiacode', 'ndma', 'cpgrams'],
    subCauses: [
      {
        id: 'blocked_or_obstructed_ramp',
        label: 'Vehicles, debris, or temporary stalls blocking the ramp entrance',
        primaryTier: 'municipal',
        supportingTiers: ['district'],
        crossAgency: true,
        handoffTrigger:
          'Cross-agency handoff: facility nodal officer provides immediate assisted/alternate access while municipal enforcement clears external obstructions.',
        handoffSteps: [
          'Ask the facility duty desk / nodal officer for immediate safe alternate step-free access.',
          'Report external debris or parked obstructions to the municipal enforcement / roads wing.',
          'Record the date/time and masked reference if the obstruction recurs.',
        ],
      },
      {
        id: 'structural_ramp_damage',
        label: 'Broken concrete, missing handrail, unsafe slope, or collapsed kerb ramp',
        primaryTier: 'district',
        supportingTiers: ['municipal'],
        crossAgency: true,
        handoffTrigger:
          'PWD / facility engineering handles structural repair; DDMA tracks continuity of step-free emergency entry and accessibility compliance under RPwD Act 2016.',
        handoffSteps: [
          'Document the hazard clearly (slip/gap/missing rail/waterlogging) from a safe position.',
          'Log the complaint with the facility nodal officer and district administration (DDMA / engineering wing).',
          'If unresolved through administrative channels, cite RPwD Act 2016 barrier-free obligations in formal escalation.',
        ],
      },
    ],
    evidenceChecklist: [
      { id: 'ar-facility', label: 'Facility type and entrance wing (generic label, no patient/resident details)', required: true },
      { id: 'ar-barrier', label: 'Specific hazard: blocked, steep/broken surface, missing handrail, or flooded landing', required: true },
      { id: 'ar-duration', label: 'Date/time observed and whether the barrier prevents wheelchair/stretcher entry', required: true },
      { id: 'ar-alt-entry', label: 'Whether another working step-free entry is open and signposted', required: true },
      { id: 'ar-safe-photo', label: 'Optional safe-distance photo of ramp surface/obstruction (no faces or medical records)', required: false },
      { id: 'ar-prior-ref', label: 'Masked reference code from facility desk or civic grievance portal', required: false },
    ],
  },
  {
    id: 'relief_backup_power_water',
    label: 'Backup lighting power & water pumping at relief sites',
    shortLabel: 'Backup Power / Pumping',
    summary:
      'Extended failure of generator/solar backup lighting or drinking-water/sanitation pumping caused by combined utility and site-operations faults.',
    primaryTier: 'utility',
    crossAgencyNote:
      'Grid supply faults belong to the electricity utility, while site generator fuel, pump maintenance, and water-tanker contingency belong to municipal/PHE and DDMA logistics.',
    sourceIds: ['powermin', 'ndma', 'sbmurban', 'cpgrams'],
    subCauses: [
      {
        id: 'grid_supply_and_pump_trip',
        label: 'Grid voltage/phase loss tripping relief-site water pump and camp lights',
        primaryTier: 'utility',
        supportingTiers: ['municipal', 'district'],
        crossAgency: true,
        handoffTrigger:
          'Utility restores feeder phase/voltage; if pump remains down after restoration, municipal/PHE electrical team inspects motor/switchgear while DDMA arranges interim water.',
        handoffSteps: [
          'Report phase/supply failure to the electricity distribution utility (DISCOM) with generic site landmark.',
          'Escalate simultaneously to DDMA logistics if drinking water or night-time lighting fails at an active camp.',
          'Track municipal/PHE pump restart once utility power is confirmed stable.',
        ],
      },
      {
        id: 'backup_equipment_fault',
        label: 'Backup generator/solar inverter or pump out of service while grid is unreliable',
        primaryTier: 'district',
        supportingTiers: ['municipal', 'utility'],
        crossAgency: true,
        handoffTrigger:
          'DDMA relief logistics coordinates emergency replacement/fuel while municipal/PHE handles permanent pump or inverter repair.',
        handoffSteps: [
          'Confirm grid power status first so the report is routed accurately.',
          'Log the outage duration and affected camp services (lighting, water pumping, charging).',
          'Notify DDMA logistics cell for interim generator/water-tanker backup and municipal engineering for repair.',
        ],
      },
    ],
    evidenceChecklist: [
      { id: 'bp-site', label: 'Relief site generic zone/block identifier', required: true },
      { id: 'bp-grid-state', label: 'Grid power status vs. backup generator/inverter status', required: true },
      { id: 'bp-services', label: 'Which services are down (night lighting, water pump, accessible washroom)', required: true },
      { id: 'bp-duration', label: 'Date/time outage started and total hours affected', required: true },
      { id: 'bp-prior-ref', label: 'Masked utility or district reference code, if already reported', required: false },
    ],
  },
];

export const JURISDICTION_RECORDS = [
  {
    id: 'odisha-balasore-zone',
    label: 'Odisha / Balasore — Coastal Evacuation Corridor (Illustrative)',
    state: 'Odisha',
    district: 'Balasore',
    localBody: 'Municipal Electrical & Sanitation Wing (verify exact ward desk on OSDMA / ULB portal)',
    utilityZone: 'State Electricity Distribution Utility — Local Feeder Desk',
    districtAuthority: 'Balasore District Disaster Management Authority (DDMA)',
    recordStatus: 'verified',
    dataKind: 'illustrative_demo',
    lastVerified: '2026-12-30',
    sourceIds: ['osdma', 'ndma', 'powermin', 'cpgrams'],
    notes:
      'Demonstrates complete cross-agency mapping without inventing unpublished helpline numbers or local hour SLAs.',
  },
  {
    id: 'kerala-wayanad-sector',
    label: 'Kerala / Wayanad — Relief Camp & Hill Route Sector (Illustrative)',
    state: 'Kerala',
    district: 'Wayanad',
    localBody: 'Local Self-Government Department (LSGD) Ward Maintenance Office',
    utilityZone: 'State Electricity Board & Water Authority Section Office',
    districtAuthority: 'Wayanad District Disaster Management Authority (DDMA)',
    recordStatus: 'verified',
    dataKind: 'illustrative_demo',
    lastVerified: '2026-12-29',
    sourceIds: ['ksdma', 'depwd', 'ndma', 'cpgrams'],
    notes:
      'Illustrates coordination across LSGD, water/power utilities, PWD access engineering, and DDMA.',
  },
  {
    id: 'assam-kamrup-hub',
    label: 'Assam / Kamrup Metropolitan — Emergency Facility Hub (Illustrative)',
    state: 'Assam',
    district: 'Kamrup Metropolitan',
    localBody: 'Municipal Corporation Lighting & Public Health Engineering Wing',
    utilityZone: 'Power Distribution Utility Feeder Subdivision',
    districtAuthority: 'Kamrup Metropolitan DDMA',
    recordStatus: 'verified',
    dataKind: 'illustrative_demo',
    lastVerified: '2026-12-28',
    sourceIds: ['asdma', 'sbmurban', 'depwd', 'cpgrams'],
    notes:
      'Complete illustrative zone covering evacuation corridor lighting, relief sanitation, and emergency facility ramps.',
  },
  {
    id: 'incomplete-jurisdiction-demo',
    label: 'Unmapped / Incomplete Jurisdiction Record (Illustrative)',
    state: 'Not recorded',
    district: '',
    localBody: '',
    utilityZone: '',
    districtAuthority: '',
    recordStatus: 'incomplete',
    dataKind: 'illustrative_demo',
    lastVerified: '2026-12-30',
    sourceIds: ['india-states', 'cpgrams', 'sachet'],
    notes:
      'Intentionally incomplete record to test safe fallback routing: no authority contact or repair SLA is invented; users are directed to official state/UT directories.',
  },
  {
    id: 'stale-jurisdiction-demo',
    label: 'Stale Municipal Snapshot — Re-verify Before Escalating (Illustrative)',
    state: 'Odisha',
    district: 'Sample Coastal Ward',
    localBody: 'Municipal Maintenance Desk (snapshot >7 days old)',
    utilityZone: 'Local Feeder Desk (snapshot >7 days old)',
    districtAuthority: 'District Control Room (verify current notice)',
    recordStatus: 'stale',
    dataKind: 'illustrative_demo',
    lastVerified: '2026-12-01',
    sourceIds: ['archived-charter-ref', 'osdma'],
    notes:
      'Demonstrates stale-data detection: both the notice snapshot (>7 days old) and linked charter reference (>180 days old) are flagged for re-verification.',
  },
  {
    id: 'unavailable-source-demo',
    label: 'Source Unavailable — Offline Feed Gap (Illustrative)',
    state: 'National Demo Scope',
    district: 'District Feed Unavailable',
    localBody: 'Municipal Outage Portal (live status unreachable)',
    utilityZone: 'Utility Outage Feed (live status unreachable)',
    districtAuthority: 'District Authority Portal (verify directly)',
    recordStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    lastVerified: '2026-12-30',
    sourceIds: ['live-outage-feed-unavailable', 'india-states', 'sachet'],
    notes:
      'Demonstrates honest handling when a source or live status feed is unreachable: shows fallback official links rather than stale cached claims.',
  },
];

export const REPORT_STATUS_META = [
  { id: 'draft_local', label: 'Local Draft (Not Submitted)' },
  { id: 'logged_externally', label: 'Reported on Official Portal (User Logged)' },
  { id: 'awaiting_handoff', label: 'Awaiting Cross-Agency Handoff' },
  { id: 'escalated_externally', label: 'Escalated Externally (User Logged)' },
  { id: 'resolved_confirmed', label: 'Confirmed Restored' },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'Cross-agency responsibility',
    definition:
      'When fixing one outage needs two or more public bodies — for example, a power utility restores the feeder line while the municipal electrical wing repairs individual streetlight fixtures.',
  },
  {
    term: 'Masked reference code',
    definition:
      'Only the last 4 characters of a complaint or acknowledgement number are stored in your local log (for example, ••••4821) to reduce privacy risk on shared devices.',
  },
  {
    term: 'Official timeline vs. unverified SLA',
    definition:
      'This planner only displays a timeline when backed by a verified official source. If no single national repair-hour SLA exists, it states that clearly instead of guessing.',
  },
  {
    term: 'Stale data',
    definition:
      'Reference entries older than 180 days (or operational snapshots older than 7 days) are flagged so you re-check the official portal before relying on them.',
  },
  {
    term: 'Incomplete jurisdiction record',
    definition:
      'A location record missing its district, local body, or utility zone mapping. The planner refuses to invent a contact and routes you to verified state/UT portals.',
  },
  {
    term: 'CPGRAMS 21-day ceiling',
    definition:
      'DARPG’s general administrative grievance redressal timeline (with 30 days for appeal disposal). It is NOT an emergency life-safety outage response SLA.',
  },
];
