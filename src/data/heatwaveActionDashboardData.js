/**
 * Heatwave Relief, Cooling-Shelter and Worker Protection Action Dashboard (#3793)
 *
 * Domain models, synthetic test-only records, edge-case fixtures
 * (stale, conflicting, incomplete, unavailable), plain-language steps,
 * glossary, role-specific checklists, and multilingual UI copy.
 *
 * Design invariants:
 * - Authority, geography, service category, and effective period are explicit on every record.
 * - Test records retain source metadata so stale, expired and conflicting paths can be exercised.
 * - Official records are strictly distinguished from community-submitted observations.
 * - Missing, unknown, unavailable, and conflicting values are explicitly surfaced — never inferred.
 * - Zero sensitive personal data or credentials in fixtures.
 */

export const HEATWAVE_MODULE_METADATA = Object.freeze({
  issueNumber: 3793,
  title: 'Heatwave Relief, Cooling-Shelter and Worker Protection Action Dashboard',
  domain: 'heatwave-relief-worker-protection',
  schemaVersion: '1.0.0',
  collectsSensitivePII: false,
  officialReferenceHub: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
});

export const SERVICE_CATEGORIES = Object.freeze({
  HEAT_ALERT: 'heat_alert',
  COOLING_CENTRE: 'cooling_centre',
  WATER_POINT: 'water_point',
  WORKER_ADVISORY: 'worker_advisory',
});

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  heat_alert: 'Official Heat Alert',
  cooling_centre: 'Cooling Centre / Shelter',
  water_point: 'Potable Water & ORS Point',
  worker_advisory: 'Outdoor Worker Advisory',
});

export const RECORD_ORIGIN = Object.freeze({
  OFFICIAL: 'official_record',
  COMMUNITY: 'community_observation',
});

export const DATA_TRUST_STATUS = Object.freeze({
  CURRENT: 'current',
  STALE: 'stale',
  EXPIRED: 'expired',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
  UNKNOWN: 'unknown',
  UNAVAILABLE: 'unavailable',
});

export const HEAT_ALERT_SEVERITY = Object.freeze({
  NORMAL: 'normal',
  WATCH: 'heat_watch',
  ALERT: 'heat_alert',
  SEVERE: 'severe_emergency',
  UNKNOWN: 'unknown',
});

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi', 'ta', 'bn']);

export const WORKER_ROLES = Object.freeze([
  'outdoor_worker',
  'employer_supervisor',
  'vulnerable_resident',
  'civic_responder',
]);

/**
 * Jurisdictions modeled across states/districts, including an intentionally sparse/unavailable
 * jurisdiction (OD-SAMBALPUR) for verifying explicit unavailable & unknown handling.
 */
export const JURISDICTIONS = Object.freeze([
  {
    code: 'UP-LUCKNOW',
    state: 'Uttar Pradesh',
    district: 'Lucknow',
    label: 'Lucknow, Uttar Pradesh (LMC / DDMA)',
    authorityName: 'Lucknow District Disaster Management Authority (DDMA) & LMC',
    officialPortalUrl: 'https://lucknow.nic.in/disaster-management/',
    emergencyHelpline: null,
    ambulanceHelpline: null,
    labourHelpline: null,
  },
  {
    code: 'GJ-AHMEDABAD',
    state: 'Gujarat',
    district: 'Ahmedabad',
    label: 'Ahmedabad, Gujarat (AMC Heat Action Plan)',
    authorityName: 'Ahmedabad Municipal Corporation (AMC) & GSDMA',
    officialPortalUrl: 'https://ahmedabadcity.gov.in/',
    emergencyHelpline: null,
    ambulanceHelpline: null,
    labourHelpline: null,
  },
  {
    code: 'DL-NEWDELHI',
    state: 'NCT of Delhi',
    district: 'New Delhi',
    label: 'New Delhi, NCT of Delhi (DDMA)',
    authorityName: 'Delhi Disaster Management Authority (DDMA)',
    officialPortalUrl: 'https://ddma.delhi.gov.in/',
    emergencyHelpline: null,
    ambulanceHelpline: null,
    labourHelpline: null,
  },
  {
    code: 'MH-NAGPUR',
    state: 'Maharashtra',
    district: 'Nagpur',
    label: 'Nagpur, Maharashtra (NMC / DDMA)',
    authorityName: 'Nagpur Municipal Corporation (NMC) & District Collectorate',
    officialPortalUrl: 'https://www.nmcnagpur.gov.in/',
    emergencyHelpline: null,
    ambulanceHelpline: null,
    labourHelpline: null,
  },
  {
    code: 'OD-SAMBALPUR',
    state: 'Odisha',
    district: 'Sambalpur',
    label: 'Sambalpur, Odisha (No verified dashboard records)',
    authorityName: 'Sambalpur District Administration / District Disaster Management Authority',
    officialPortalUrl: 'https://sambalpur.odisha.gov.in/en/directory/disaster-management',
    emergencyHelpline: null,
    ambulanceHelpline: null,
    labourHelpline: null,
  },
]);

/**
 * Synthetic records for automated tests only. Never show these as public or official data.
 * Deliberately includes:
 * - Synthetic sample records with source-shaped metadata for test coverage only
 * - A conflicting heat alert pair in UP-LUCKNOW
 * - A stale facility record (>14 days since verification)
 * - An expired temporary water point
 * - An incomplete record in DL-NEWDELHI (missing verificationDate / unknown capacity)
 * - Missing/unavailable worker compensation terms (null, never inferred)
 * These records are passed explicitly by tests and are excluded from production snapshots.
 */
export const HEATWAVE_SYNTHETIC_TEST_FIXTURES = Object.freeze([
  // --- UP-LUCKNOW ---
  {
    id: 'ha-up-lko-2026-01',
    title: 'Lucknow Severe Heatwave Red Alert Bulletin',
    serviceCategory: SERVICE_CATEGORIES.HEAT_ALERT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'All Municipal Wards (Zone 1–8)',
    },
    authority: {
      name: 'India Meteorological Department (IMD Lucknow) & Lucknow DDMA',
      department: 'State & District Disaster Management Authority',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://mausam.imd.gov.in/lucknow/',
    effectivePeriod: {
      publicationDate: '2026-05-18',
      effectiveFrom: '2026-05-18',
      effectiveUntil: '2026-05-25',
      verificationDate: '2026-05-19',
      stalenessThresholdDays: 5,
    },
    alertSeverity: HEAT_ALERT_SEVERITY.SEVERE,
    maxTempCelsius: 45.8,
    summary: 'Severe heatwave conditions forecast between 11:30 and 16:00 IST. Public cooling shelters activated across Zone 1–8.',
    eligibilityNote: 'Open to all residents, commuters, and outdoor workers without documentation.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
    conflictGroupId: 'conflict-lko-alert-window',
  },
  {
    id: 'ha-up-lko-2026-02-conflict',
    title: 'LMC Zone-4 Supplementary Heatwave Orange Advisory',
    serviceCategory: SERVICE_CATEGORIES.HEAT_ALERT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'Zone 4 (Gomti Nagar & Chinhat)',
    },
    authority: {
      name: 'Lucknow Municipal Corporation (LMC) Health Wing',
      department: 'Municipal Health & Sanitation',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://lmc.up.nic.in/heat-action-plan',
    effectivePeriod: {
      publicationDate: '2026-05-17',
      effectiveFrom: '2026-05-17',
      effectiveUntil: '2026-05-24',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 5,
    },
    alertSeverity: HEAT_ALERT_SEVERITY.ALERT,
    maxTempCelsius: 43.9,
    summary: 'Orange alert bulletin listing 43.9°C threshold and 12:00–15:30 advisory window; differs from DDMA Red Alert bulletin.',
    eligibilityNote: 'Public cooling shelter access open to all residents without ID.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
    conflictGroupId: 'conflict-lko-alert-window',
  },
  {
    id: 'cc-up-lko-01',
    title: 'Charbagh Municipal Cooling Hall & Transit Shelter',
    serviceCategory: SERVICE_CATEGORIES.COOLING_CENTRE,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'Ward 14 — Charbagh Station Road',
    },
    authority: {
      name: 'Lucknow Municipal Corporation (LMC)',
      department: 'Urban Shelter & Disaster Cell',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://lmc.up.nic.in/cooling-shelters',
    effectivePeriod: {
      publicationDate: '2026-05-10',
      effectiveFrom: '2026-04-15',
      effectiveUntil: '2026-07-15',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 14,
    },
    operationalStatus: 'open',
    operatingHours: '09:00 – 20:00 IST',
    wheelchairAccessible: true,
    hasDrinkingWater: true,
    hasOrsPackets: true,
    hasShadedRestBeds: true,
    capacityEstimate: '120 persons',
    summary: 'Air-cooled municipal hall with mist fans, potable cold water, ORS counter, and step-free ramp access.',
  },
  {
    id: 'cc-up-lko-02-stale',
    title: 'Alambagh Bus Stand Temporary Shade Pavilion',
    serviceCategory: SERVICE_CATEGORIES.COOLING_CENTRE,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'Ward 28 — Alambagh',
    },
    authority: {
      name: 'UPSRTC & Lucknow DDMA',
      department: 'Transport & Disaster Relief',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://upsrtc.up.gov.in/summer-relief',
    effectivePeriod: {
      publicationDate: '2026-04-01',
      effectiveFrom: '2026-04-01',
      effectiveUntil: '2026-06-30',
      verificationDate: '2026-04-20',
      stalenessThresholdDays: 14,
    },
    operationalStatus: 'open',
    operatingHours: '08:00 – 19:00 IST',
    wheelchairAccessible: false,
    hasDrinkingWater: true,
    hasOrsPackets: null,
    hasShadedRestBeds: false,
    capacityEstimate: '45 persons',
    summary: 'Shaded waiting pavilion near platform 2; verification date is older than 14 days and ORS stock is unknown.',
  },
  {
    id: 'wp-up-lko-01',
    title: 'Hazratganj Chilled Piyau & ORS Booth',
    serviceCategory: SERVICE_CATEGORIES.WATER_POINT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'Ward 05 — Hazratganj',
    },
    authority: {
      name: 'UP Jal Nigam & LMC Water Works',
      department: 'Municipal Drinking Water Supply',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://upjn.org/summer-piyau-directory',
    effectivePeriod: {
      publicationDate: '2026-05-12',
      effectiveFrom: '2026-04-10',
      effectiveUntil: '2026-07-10',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 10,
    },
    operationalStatus: 'open',
    operatingHours: '07:00 – 21:00 IST',
    wheelchairAccessible: true,
    hasDrinkingWater: true,
    hasOrsPackets: true,
    summary: 'Verified chilled RO drinking water booth and free ORS sachets managed by municipal staff.',
  },
  {
    id: 'wp-up-lko-02-expired',
    title: 'Gomti Barrage Seasonal Water Tanker Halt',
    serviceCategory: SERVICE_CATEGORIES.WATER_POINT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'Ward 42 — Gomti Nagar',
    },
    authority: {
      name: 'LMC Mobile Water Tanker Unit',
      department: 'Municipal Water Supply',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://lmc.up.nic.in/water-tankers',
    effectivePeriod: {
      publicationDate: '2026-04-01',
      effectiveFrom: '2026-04-01',
      effectiveUntil: '2026-05-10',
      verificationDate: '2026-05-05',
      stalenessThresholdDays: 10,
    },
    operationalStatus: 'temporarily_closed',
    operatingHours: '08:00 – 14:00 IST',
    wheelchairAccessible: null,
    hasDrinkingWater: false,
    hasOrsPackets: false,
    summary: 'Temporary deployment window ended on 2026-05-10; pending renewal order.',
  },
  {
    id: 'wa-up-lko-01',
    title: 'UP Outdoor & Construction Worker Midday Heat Protection Order',
    serviceCategory: SERVICE_CATEGORIES.WORKER_ADVISORY,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'UP-LUCKNOW',
    geography: {
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      wardOrZone: 'District-wide Worksites',
    },
    authority: {
      name: 'Office of Labour Commissioner, Uttar Pradesh & Lucknow DDMA',
      department: 'Labour Welfare & Disaster Management',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://uplabour.gov.in/heatwave-advisory-2026',
    effectivePeriod: {
      publicationDate: '2026-05-15',
      effectiveFrom: '2026-05-15',
      effectiveUntil: '2026-06-30',
      verificationDate: '2026-05-19',
      stalenessThresholdDays: 14,
    },
    recommendedRestWindow: '12:00 – 15:30 IST (staggered outdoor shift schedule)',
    mandatoryEmployerProvisions: [
      'Shaded rest shelter at construction and public works sites',
      'Cool potable drinking water and ORS packets within easy reach',
      'Rescheduling strenuous outdoor work away from peak afternoon hours',
    ],
    eligibilityNote: 'Applies to outdoor construction, sanitation, and municipal contract worksites under UP Labour Commissioner advisory.',
    deadlineNote: 'Report workplace non-compliance on UP Labour Helpline 1800-180-5160 during effective heatwave period.',
    amountNote: null,
    legalOutcomeNote: null,
    summary: 'Advisory directing shaded rest pauses, drinking water, ORS, and staggered shift timings for outdoor workers during Red/Orange alerts.',
  },

  // --- GJ-AHMEDABAD ---
  {
    id: 'ha-gj-amd-01',
    title: 'Ahmedabad Heat Action Plan (HAP) Red Alert',
    serviceCategory: SERVICE_CATEGORIES.HEAT_ALERT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'GJ-AHMEDABAD',
    geography: {
      state: 'Gujarat',
      district: 'Ahmedabad',
      wardOrZone: 'AMC Central & East Zones',
    },
    authority: {
      name: 'Ahmedabad Municipal Corporation (AMC) & IMD Ahmedabad',
      department: 'AMC Health & Heat Action Cell',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://ahmedabadcity.gov.in/HeatActionPlan',
    effectivePeriod: {
      publicationDate: '2026-05-17',
      effectiveFrom: '2026-05-17',
      effectiveUntil: '2026-05-24',
      verificationDate: '2026-05-19',
      stalenessThresholdDays: 5,
    },
    alertSeverity: HEAT_ALERT_SEVERITY.SEVERE,
    maxTempCelsius: 45.2,
    summary: 'AMC Red Alert activated. Municipal gardens, urban health centres, and cooling shelters open with extended afternoon hours.',
    eligibilityNote: 'Open access to municipal cooling shelters and UHCs.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
  },
  {
    id: 'cc-gj-amd-01',
    title: 'Lal Darwaja AMTS Cooling Shelter & UHC',
    serviceCategory: SERVICE_CATEGORIES.COOLING_CENTRE,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'GJ-AHMEDABAD',
    geography: {
      state: 'Gujarat',
      district: 'Ahmedabad',
      wardOrZone: 'Ward Khadia — Central Zone',
    },
    authority: {
      name: 'Ahmedabad Municipal Corporation (AMC)',
      department: 'AMC Urban Health & Transit Relief',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://ahmedabadcity.gov.in/CoolingShelters',
    effectivePeriod: {
      publicationDate: '2026-05-12',
      effectiveFrom: '2026-04-01',
      effectiveUntil: '2026-06-30',
      verificationDate: '2026-05-19',
      stalenessThresholdDays: 14,
    },
    operationalStatus: 'open',
    operatingHours: '10:00 – 19:00 IST',
    wheelchairAccessible: true,
    hasDrinkingWater: true,
    hasOrsPackets: true,
    hasShadedRestBeds: true,
    capacityEstimate: '90 persons',
    summary: 'Air-cooled municipal transit waiting room with ORS station and medical triage nurse.',
  },
  {
    id: 'wp-gj-amd-01',
    title: 'Kalupur Junction Shaded Drinking Water Kiosk',
    serviceCategory: SERVICE_CATEGORIES.WATER_POINT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'GJ-AHMEDABAD',
    geography: {
      state: 'Gujarat',
      district: 'Ahmedabad',
      wardOrZone: 'Ward Saraspur — East Zone',
    },
    authority: {
      name: 'AMC Water Supply Department',
      department: 'Public Drinking Water',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://ahmedabadcity.gov.in/WaterPoints',
    effectivePeriod: {
      publicationDate: '2026-05-14',
      effectiveFrom: '2026-04-10',
      effectiveUntil: '2026-06-30',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 14,
    },
    operationalStatus: 'open',
    operatingHours: '06:30 – 22:00 IST',
    wheelchairAccessible: true,
    hasDrinkingWater: true,
    hasOrsPackets: true,
    summary: 'Continuous chilled potable water station and ORS distribution desk.',
  },
  {
    id: 'wa-gj-amd-01',
    title: 'AMC & Gujarat Labour Dept Outdoor & Gig Worker Heat Protocol',
    serviceCategory: SERVICE_CATEGORIES.WORKER_ADVISORY,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'GJ-AHMEDABAD',
    geography: {
      state: 'Gujarat',
      district: 'Ahmedabad',
      wardOrZone: 'All AMC Zones',
    },
    authority: {
      name: 'Commissioner of Labour, Gujarat & AMC Heat Cell',
      department: 'Labour & Employment Department',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://labour.gujarat.gov.in/heat-protection-advisory',
    effectivePeriod: {
      publicationDate: '2026-05-16',
      effectiveFrom: '2026-05-16',
      effectiveUntil: '2026-06-25',
      verificationDate: '2026-05-19',
      stalenessThresholdDays: 14,
    },
    recommendedRestWindow: '12:00 – 16:00 IST (mandatory shade & hydration breaks)',
    mandatoryEmployerProvisions: [
      'Split shift scheduling avoiding 12:00–16:00 direct sun exposure where feasible',
      'Shaded rest canopies and chilled drinking water at work and delivery staging hubs',
      'On-site ORS supply and immediate transport to UHC for heat exhaustion signs',
    ],
    eligibilityNote: 'Covers outdoor construction workers, street vendors, and platform delivery hubs operating under AMC HAP.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
    summary: 'Municipal Heat Action Plan worker protection protocol with split shifts, shaded rest zones, and UHC medical escalation.',
  },

  // --- DL-NEWDELHI (includes incomplete record fixture) ---
  {
    id: 'ha-dl-nd-01',
    title: 'Delhi DDMA Heatwave Watch (Yellow)',
    serviceCategory: SERVICE_CATEGORIES.HEAT_ALERT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'DL-NEWDELHI',
    geography: {
      state: 'NCT of Delhi',
      district: 'New Delhi',
      wardOrZone: 'NDMC & Central Delhi',
    },
    authority: {
      name: 'Delhi Disaster Management Authority (DDMA)',
      department: 'Revenue & Disaster Management',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://ddma.delhi.gov.in/heat-action-plan',
    effectivePeriod: {
      publicationDate: '2026-05-16',
      effectiveFrom: '2026-05-16',
      effectiveUntil: '2026-05-23',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 7,
    },
    alertSeverity: HEAT_ALERT_SEVERITY.WATCH,
    maxTempCelsius: 42.4,
    summary: 'Yellow Heatwave Watch issued by IMD/DDMA. Daytime hydration points active across NDMC markets.',
    eligibilityNote: 'All public water kiosks open to residents and commuters.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
  },
  {
    id: 'cc-dl-nd-02-incomplete',
    title: 'Connaught Place Metro-Adjacent Cooling Room (Incomplete Record)',
    serviceCategory: SERVICE_CATEGORIES.COOLING_CENTRE,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'DL-NEWDELHI',
    geography: {
      state: 'NCT of Delhi',
      district: 'New Delhi',
      wardOrZone: 'NDMC Circle 3',
    },
    authority: {
      name: 'New Delhi Municipal Council (NDMC)',
      department: 'Civil Relief',
      tier: 'official_authority',
    },
    officialSourceUrl: null,
    effectivePeriod: {
      publicationDate: '2026-05-10',
      effectiveFrom: '2026-05-10',
      effectiveUntil: null,
      verificationDate: null,
      stalenessThresholdDays: 14,
    },
    operationalStatus: null,
    operatingHours: null,
    wheelchairAccessible: null,
    hasDrinkingWater: true,
    hasOrsPackets: null,
    hasShadedRestBeds: null,
    capacityEstimate: null,
    summary: 'Listed in preliminary NDMC circular without official source URL, verification date, or confirmed hours.',
  },
  {
    id: 'wa-dl-nd-01',
    title: 'Delhi Labour Welfare Heat Break Circular',
    serviceCategory: SERVICE_CATEGORIES.WORKER_ADVISORY,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'DL-NEWDELHI',
    geography: {
      state: 'NCT of Delhi',
      district: 'New Delhi',
      wardOrZone: 'NCT-wide',
    },
    authority: {
      name: 'Labour Department, Govt. of NCT of Delhi',
      department: 'Construction & Unorganised Worker Board',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://labour.delhi.gov.in/heat-advisory',
    effectivePeriod: {
      publicationDate: '2026-05-14',
      effectiveFrom: '2026-05-14',
      effectiveUntil: '2026-06-30',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 14,
    },
    recommendedRestWindow: '12:00 – 15:00 IST (advisory rest break)',
    mandatoryEmployerProvisions: [
      'Drinking water and temporary shade structures at construction sites',
      'Flexible rest intervals for outdoor workers when temperature exceeds 42°C',
    ],
    eligibilityNote: 'Applies to registered and unorganised outdoor site workers.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
    summary: 'Official circular recommending afternoon rest breaks and water/shade access; compensation amounts are not specified in this circular.',
  },

  // --- MH-NAGPUR (stale worker advisory fixture) ---
  {
    id: 'ha-mh-ngp-01',
    title: 'Nagpur District Heatwave Orange Alert',
    serviceCategory: SERVICE_CATEGORIES.HEAT_ALERT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'MH-NAGPUR',
    geography: {
      state: 'Maharashtra',
      district: 'Nagpur',
      wardOrZone: 'NMC Zones 1–10',
    },
    authority: {
      name: 'IMD Nagpur & Nagpur DDMA',
      department: 'District Disaster Management Cell',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://nagpur.gov.in/heat-action-plan',
    effectivePeriod: {
      publicationDate: '2026-05-17',
      effectiveFrom: '2026-05-17',
      effectiveUntil: '2026-05-24',
      verificationDate: '2026-05-19',
      stalenessThresholdDays: 5,
    },
    alertSeverity: HEAT_ALERT_SEVERITY.ALERT,
    maxTempCelsius: 44.3,
    summary: 'Orange Alert for Vidarbha heatwave conditions. NMC cool zones and drinking water kiosks operational.',
    eligibilityNote: 'Public access open without registration.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
  },
  {
    id: 'wp-mh-ngp-01',
    title: 'Sitabuldi Zero-Mile Water & ORS Canopy',
    serviceCategory: SERVICE_CATEGORIES.WATER_POINT,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'MH-NAGPUR',
    geography: {
      state: 'Maharashtra',
      district: 'Nagpur',
      wardOrZone: 'Zone 4 — Sitabuldi',
    },
    authority: {
      name: 'Nagpur Municipal Corporation (NMC)',
      department: 'NMC Water & Health Wing',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://www.nmcnagpur.gov.in/cooling-points',
    effectivePeriod: {
      publicationDate: '2026-05-12',
      effectiveFrom: '2026-04-01',
      effectiveUntil: '2026-06-20',
      verificationDate: '2026-05-18',
      stalenessThresholdDays: 14,
    },
    operationalStatus: 'open',
    operatingHours: '08:00 – 20:00 IST',
    wheelchairAccessible: true,
    hasDrinkingWater: true,
    hasOrsPackets: true,
    summary: 'Shaded drinking water booth and ORS sachet point at Sitabuldi interchange.',
  },
  {
    id: 'wa-mh-ngp-02-stale',
    title: 'Nagpur District Outdoor Worksite Advisory (2025 Archived Order)',
    serviceCategory: SERVICE_CATEGORIES.WORKER_ADVISORY,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    jurisdictionCode: 'MH-NAGPUR',
    geography: {
      state: 'Maharashtra',
      district: 'Nagpur',
      wardOrZone: 'Nagpur Urban & Rural',
    },
    authority: {
      name: 'Nagpur Labour Commissionerate',
      department: 'Labour Welfare',
      tier: 'official_authority',
    },
    officialSourceUrl: 'https://mahakamgar.maharashtra.gov.in/',
    effectivePeriod: {
      publicationDate: '2025-04-10',
      effectiveFrom: '2025-04-10',
      effectiveUntil: '2025-06-15',
      verificationDate: '2025-04-20',
      stalenessThresholdDays: 14,
    },
    recommendedRestWindow: '12:00 – 15:30 IST',
    mandatoryEmployerProvisions: ['Drinking water and shade'],
    eligibilityNote: 'From prior season (2025); requires current 2026 renewal verification.',
    deadlineNote: null,
    amountNote: null,
    legalOutcomeNote: null,
    summary: 'Prior-year advisory order; expired and awaiting 2026 re-verification.',
  },
]);

// Production records must be added only after maintainers verify each source and its dates.
export const OFFICIAL_HEATWAVE_RECORDS = Object.freeze([]);

/**
 * Plain-language civic action steps for heatwaves.
 */
export const PLAIN_LANGUAGE_STEPS = Object.freeze([
  {
    stepNumber: 1,
    id: 'step-check-alert',
    title: 'Check dated heat notices for your district',
    description: 'The dashboard shows dated source records when maintainers have verified them. It does not monitor live alerts or predict current conditions.',
    caution: 'Check the issuing authority’s linked source for current status. If the source is stale, conflicting, expired, or unavailable, do not rely on listed timings.',
  },
  {
    stepNumber: 2,
    id: 'step-find-shelter-water',
    title: 'Check for verified cooling centres and water points',
    description: 'When verified listings are available, filter by Cooling Centre or Potable Water & ORS Point. Confirm access and opening details with the authority before travelling. Turn on Low-Bandwidth mode on slow mobile data.',
    caution: 'Observation drafts stay in the browser and are not sent to an authority or moderator.',
  },
  {
    stepNumber: 3,
    id: 'step-worker-protection',
    title: 'Check published outdoor worker advisories',
    description: 'Outdoor and informal workers can review a current, source-linked advisory when one is available and note questions for the relevant labour or local authority.',
    caution: 'Do not treat general preparedness guidance as an employer rule or legal entitlement. Verify any applicable instruction with its issuing authority.',
  },
  {
    stepNumber: 4,
    id: 'step-report-correction',
    title: 'Record a facility observation or a private case milestone',
    description: 'If a cooling centre is locked, out of water, inaccessible, or closed, save a browser-local observation and track your own actions in a downloadable chronology.',
    caution: 'The dashboard does not send observations to authorities or moderators. Never enter Aadhaar numbers, phone numbers, OTPs, passwords, or personal identity documents.',
  },
  {
    stepNumber: 5,
    id: 'step-emergency',
    title: 'Get urgent help if someone appears seriously unwell',
    description: 'Move to a cooler shaded place if it is safe to do so and contact local emergency services or a medical professional. Do not wait for this dashboard or use it to assess a condition.',
    caution: 'This is general preparedness information, not diagnosis or medical treatment advice. Emergency services and clinicians make care decisions.',
  },
]);

/**
 * Plain-language glossary of heatwave civic terms.
 */
export const HEATWAVE_GLOSSARY = Object.freeze([
  {
    id: 'gl-hap',
    term: 'Heat Action Plan (HAP)',
    category: 'Governance',
    plainLanguage: 'A city or district plan that may describe heat preparedness roles and local response measures. Check the relevant authority’s published plan for its actual contents.',
  },
  {
    id: 'gl-alert-tiers',
    term: 'Heat Watch (Yellow) vs Heat Alert (Orange) vs Severe Emergency (Red)',
    category: 'Meteorology',
    plainLanguage: 'India Meteorological Department bulletins may use colour-coded warning levels. Read the current bulletin for its meaning and affected places; do not infer local instructions from the colour alone.',
  },
  {
    id: 'gl-ors',
    term: 'ORS (Oral Rehydration Salts) / Piyau',
    category: 'Relief Facility',
    plainLanguage: 'ORS means oral rehydration salts. Follow the packet directions or advice from a health professional. A piyau is a public or community drinking-water point; its availability and terms need local confirmation.',
  },
  {
    id: 'gl-official-vs-community',
    term: 'Official Record vs Community Observation',
    category: 'Data Provenance',
    plainLanguage: 'An official record is published by an authority and linked to its source. A local observation is only a browser draft and is not published or reviewed by this dashboard.',
  },
  {
    id: 'gl-stale-record',
    term: 'Stale or Expired Record',
    category: 'Data Quality',
    plainLanguage: 'A listing whose verification date exceeds its freshness threshold or whose effective end date has passed. Do not treat stale records as current; confirm details with the linked authority.',
  },
  {
    id: 'gl-midday-rest',
    term: 'Midday Rest-Shade-Water Window',
    category: 'Worker Protection',
    plainLanguage: 'Some official advisories set work, rest, shade, or water measures for hot conditions. Check the current notice for the applicable place, dates, and instructions.',
  },
]);

/**
 * Role-specific actionable checklists.
 */
export const ROLE_CHECKLISTS = Object.freeze({
  outdoor_worker: {
    roleId: 'outdoor_worker',
    roleTitle: 'Outdoor, Gig & Construction Worker',
    summary: 'Practical hydration, shade, and shift-protection steps during heatwave advisories.',
    items: [
      { id: 'ow-1', text: 'Check the latest dated district advisory through the issuing authority before relying on a work or rest instruction.' },
      { id: 'ow-2', text: 'Identify a shaded rest place and drinking-water source that you have confirmed is open.' },
      { id: 'ow-3', text: 'Follow current instructions from your employer and the responsible local authority; ask for clarification when they conflict.' },
      { id: 'ow-4', text: 'If you or a co-worker appears seriously unwell, seek help from local emergency services or a medical professional.' },
      { id: 'ow-5', text: 'Log missing worksite shade/water in your private chronology (without sharing personal IDs).' },
    ],
  },
  employer_supervisor: {
    roleId: 'employer_supervisor',
    roleTitle: 'Employer, Contractor & Site Supervisor',
    summary: 'Worksite preparedness prompts. Check current official instructions for the applicable site and worker group.',
    items: [
      { id: 'es-1', text: 'Verify current state Labour Department and DDMA heat advisory effective dates for your site district.' },
      { id: 'es-2', text: 'Review the current, dated worker-protection instructions issued for the worksite jurisdiction.' },
      { id: 'es-3', text: 'Make water and shaded rest arrangements available and record the source of any applicable requirement.' },
      { id: 'es-4', text: 'Tell workers how to reach local emergency services and medical care using verified local information.' },
      { id: 'es-5', text: 'Do not infer legal duties or wage consequences from this checklist; consult the applicable official instruction.' },
    ],
  },
  vulnerable_resident: {
    roleId: 'vulnerable_resident',
    roleTitle: 'Senior Citizen, Caregiver & Vulnerable Household',
    summary: 'Household preparedness and cooling-shelter access prompts.',
    items: [
      { id: 'vr-1', text: 'Ask the local authority whether a wheelchair-accessible cooling centre is listed and confirm its hours before travelling.' },
      { id: 'vr-2', text: 'Keep ORS sachets, clean water, and wet cotton cloths ready at home during power outages.' },
      { id: 'vr-3', text: 'Confirm facility hours and access with the responsible authority before travelling, especially when a listing is stale or incomplete.' },
      { id: 'vr-4', text: 'Use current local authority or health-service advice for travel and care decisions.' },
    ],
  },
  civic_responder: {
    roleId: 'civic_responder',
    roleTitle: 'Municipal Staff, Volunteer & Ward Responder',
    summary: 'Prompts for staff who maintain source records outside this dashboard; no administration queue is provided here.',
    items: [
      { id: 'cr-1', text: 'Keep stale or conflicting records out of any public update until an authorised maintainer checks them.' },
      { id: 'cr-2', text: 'Record the source and verification date for facility details that an authority confirms.' },
      { id: 'cr-3', text: 'Handle resident observations only through an authorised reporting channel and remove personal details before any public reuse.' },
      { id: 'cr-4', text: 'Retain official source URLs and verification dates on every approved status update.' },
    ],
  },
});

/**
 * Multilingual UI dictionary (English, Hindi, Tamil, Bengali).
 */
export const DASHBOARD_TRANSLATIONS = Object.freeze({
  en: {
    languageName: 'English',
    eyebrow: 'Jurisdiction-Aware Heatwave Relief & Worker Action',
    title: 'Heatwave Relief, Cooling-Shelter & Worker Protection Dashboard',
    subtitle: 'Check dated official notices when available, prepare for heat, and keep private notes. This dashboard does not monitor live alerts or submit facility reports.',
    jurisdictionLabel: 'Select Jurisdiction',
    languageLabel: 'Language',
    lowBandwidthLabel: 'Low-Bandwidth Mode',
    officialBadge: 'Official Record',
    communityBadge: 'Community Observation',
    privateBadge: 'Private (Not Shared)',
    staleAlertHeading: 'Stale & Outdated Data Alerts',
    conflictAlertHeading: 'Conflicting Official Bulletins Detected',
    unavailableNotice: 'Unavailable in current authoritative sources — never inferred.',
    unknownValue: 'Unknown / Not Specified',
    noInferenceNotice: 'Eligibility, deadlines, compensation amounts, and legal outcomes are never inferred without a current authoritative source.',
    staticAlertNotice: 'Dated notices and facility records are snapshots, not live heat alerts or real-time availability. Check the linked authority source before travelling or acting.',
    contactUnavailableNotice: 'No emergency or ambulance contact has been verified for this jurisdiction in this dashboard. Use current local authority information.',
    privacyNotice: 'Do not enter Aadhaar, phone numbers, OTPs, passwords, or personal identity records. Observation drafts stay in this browser and are not shared or submitted by this dashboard.',
    tabs: {
      overview: 'Alerts & Facilities',
      workers: 'Worker Advisories',
      guidance: 'Steps, Checklists & Glossary',
      report: 'Prepare a report',
      chronology: 'Private Milestones',
    },
  },
  hi: {
    languageName: 'हिन्दी (Hindi)',
    eyebrow: 'क्षेत्राधिकार-आधारित हीटवेव राहत और श्रमिक सुरक्षा',
    title: 'हीटवेव राहत, कूलिंग-शेल्टर और श्रमिक सुरक्षा एक्शन डैशबोर्ड',
    subtitle: 'उपलब्ध होने पर तारीख वाले आधिकारिक नोटिस देखें, गर्मी के लिए तैयारी करें और निजी नोट रखें। यह डैशबोर्ड लाइव अलर्ट नहीं देखता और सुविधा रिपोर्ट जमा नहीं करता।',
    jurisdictionLabel: 'क्षेत्र चुनें',
    languageLabel: 'भाषा',
    lowBandwidthLabel: 'लो-बैंडविड्थ मोड',
    officialBadge: 'आधिकारिक रिकॉर्ड',
    communityBadge: 'समुदाय अवलोकन',
    privateBadge: 'निजी (साझा नहीं)',
    staleAlertHeading: 'पुरानी / अप्रचलित डेटा चेतावनी',
    conflictAlertHeading: 'परस्पर विरोधी आधिकारिक बुलेटिन',
    unavailableNotice: 'वर्तमान आधिकारिक स्रोत में उपलब्ध नहीं — अनुमान नहीं लगाया गया।',
    unknownValue: 'अज्ञात / निर्दिष्ट नहीं',
    noInferenceNotice: 'पात्रता, समय-सीमा, राशि या कानूनी परिणाम बिना वर्तमान आधिकारिक स्रोत के अनुमानित नहीं किए जाते।',
    staticAlertNotice: 'तारीख वाले नोटिस और सुविधा रिकॉर्ड केवल स्नैपशॉट हैं, लाइव हीट अलर्ट या वास्तविक समय की उपलब्धता नहीं। यात्रा या कार्रवाई से पहले लिंक किए गए प्राधिकरण स्रोत को देखें।',
    contactUnavailableNotice: 'इस डैशबोर्ड में इस क्षेत्र के लिए किसी आपातकालीन या एम्बुलेंस संपर्क की पुष्टि नहीं की गई है। वर्तमान स्थानीय प्राधिकरण की जानकारी का उपयोग करें।',
    privacyNotice: 'आधार, फोन नंबर, ओटीपी, पासवर्ड या व्यक्तिगत पहचान विवरण दर्ज न करें। अवलोकन का मसौदा इसी ब्राउज़र में रहता है; डैशबोर्ड उसे साझा या जमा नहीं करता।',
    tabs: {
      overview: 'अलर्ट और केंद्र',
      workers: 'श्रमिक परामर्श',
      guidance: 'कदम, चेकलिस्ट और शब्दावली',
      report: 'रिपोर्ट तैयार करें',
      chronology: 'निजी मील के पत्थर',
    },
  },
  ta: {
    languageName: 'தமிழ் (Tamil)',
    eyebrow: 'மாவட்ட வாரியான வெப்ப அலை நிவாரணம் & தொழிலாளர் பாதுகாப்பு',
    title: 'வெப்ப அலை நிவாரணம், குளிர் தங்குமிடம் & தொழிலாளர் பாதுகாப்பு டாஷ்போர்டு',
    subtitle: 'கிடைக்கும்போது தேதியிட்ட அதிகாரப்பூர்வ அறிவிப்புகளைப் பார்த்து, வெப்பத்திற்குத் தயாராகி, தனிப்பட்ட குறிப்புகளை வைத்துக்கொள்ளுங்கள். இந்த டாஷ்போர்டு நேரடி எச்சரிக்கைகளைக் கண்காணிக்கவோ வசதி அறிக்கைகளைச் சமர்ப்பிக்கவோ செய்யாது.',
    jurisdictionLabel: 'பகுதியைத் தேர்ந்தெடுக்கவும்',
    languageLabel: 'மொழி',
    lowBandwidthLabel: 'குறைந்த அலைவரிசை முறை',
    officialBadge: 'அதிகாரப்பூர்வ பதிவு',
    communityBadge: 'சமூக தகவல்',
    privateBadge: 'தனிப்பட்டது (பகிரப்படவில்லை)',
    staleAlertHeading: 'காலாவதியான / பழைய தரவு எச்சரிக்கைகள்',
    conflictAlertHeading: 'முரண்படும் அதிகாரப்பூர்வ அறிவிப்புகள்',
    unavailableNotice: 'தற்போதைய அதிகாரப்பூர்வ மூலத்தில் இல்லை — யூகிக்கப்படவில்லை.',
    unknownValue: 'தெரியவில்லை / குறிப்பிடப்படவில்லை',
    noInferenceNotice: 'தகுதி, காலக்கெடு, தொகை அல்லது சட்ட முடிவுகள் தற்போதைய அதிகாரப்பூர்வ ஆதாரமின்றி யூகிக்கப்படாது.',
    staticAlertNotice: 'தேதியிட்ட அறிவிப்புகளும் வசதி பதிவுகளும் நிலையான நகல்கள்; அவை நேரடி வெப்ப எச்சரிக்கையோ தற்போதைய கிடைப்போ அல்ல. பயணம் அல்லது நடவடிக்கைக்கு முன் இணைக்கப்பட்ட அதிகாரப்பூர்வ மூலத்தைச் சரிபார்க்கவும்.',
    contactUnavailableNotice: 'இந்தப் பகுதிக்கான அவசர அல்லது ஆம்புலன்ஸ் தொடர்பு இந்த டாஷ்போர்டில் சரிபார்க்கப்படவில்லை. தற்போதைய உள்ளூர் அதிகாரப்பூர்வ தகவலைப் பயன்படுத்தவும்.',
    privacyNotice: 'ஆதார், தொலைபேசி எண், OTP அல்லது கடவுச்சொற்களை உள்ளிட வேண்டாம். கவனிப்பு வரைவு இந்த உலாவியில் மட்டுமே இருக்கும்; இந்த டாஷ்போர்டு அதை பகிரவோ சமர்ப்பிக்கவோ செய்யாது.',
    tabs: {
      overview: 'எச்சரிக்கை & மையங்கள்',
      workers: 'தொழிலாளர் அறிவுரை',
      guidance: 'படிகள் & சொற்களஞ்சியம்',
      report: 'அறிக்கையைத் தயாரிக்கவும்',
      chronology: 'தனிப்பட்ட காலவரிசை',
    },
  },
  bn: {
    languageName: 'বাংলা (Bengali)',
    eyebrow: 'এলাকাভিত্তিক তাপপ্রবাহ ত্রাণ ও শ্রমিক সুরক্ষা',
    title: 'তাপপ্রবাহ ত্রাণ, কুলিং শেল্টার ও শ্রমিক সুরক্ষা অ্যাকশন ড্যাশবোর্ড',
    subtitle: 'যেখানে পাওয়া যায় সেখানে তারিখযুক্ত সরকারি বিজ্ঞপ্তি দেখুন, গরমের জন্য প্রস্তুত হন এবং ব্যক্তিগত নোট রাখুন। এই ড্যাশবোর্ড সরাসরি সতর্কতা পর্যবেক্ষণ বা সুবিধার রিপোর্ট জমা দেয় না।',
    jurisdictionLabel: 'এলাকা নির্বাচন করুন',
    languageLabel: 'ভাষা',
    lowBandwidthLabel: 'লো-ব্যান্ডউইথ মোড',
    officialBadge: 'সরকারি নথি',
    communityBadge: 'কমিউনিটি পর্যবেক্ষণ',
    privateBadge: 'ব্যক্তিগত (শেয়ার করা হয়নি)',
    staleAlertHeading: 'পুরনো বা মেয়াদোত্তীর্ণ তথ্যের সতর্কতা',
    conflictAlertHeading: 'পরস্পরবিরোধী সরকারি বিজ্ঞপ্তি',
    unavailableNotice: 'বর্তমান সরকারি সূত্রে উপলব্ধ নয় — অনুমান করা হয়নি।',
    unknownValue: 'অজানা / উল্লেখ নেই',
    noInferenceNotice: 'বর্তমান প্রামাণ্য সূত্র ছাড়া যোগ্যতা, সময়সীমা, অর্থের পরিমাণ বা আইনি ফলাফল অনুমান করা হয় না।',
    staticAlertNotice: 'তারিখযুক্ত বিজ্ঞপ্তি ও সুবিধার তথ্য স্থির নথি; এগুলি সরাসরি তাপ সতর্কতা বা বর্তমান প্রাপ্যতা নয়। যাত্রা বা পদক্ষেপের আগে সংযুক্ত কর্তৃপক্ষের সূত্র যাচাই করুন।',
    contactUnavailableNotice: 'এই এলাকার জন্য কোনও জরুরি বা অ্যাম্বুলেন্স যোগাযোগ এই ড্যাশবোর্ডে যাচাই করা হয়নি। বর্তমান স্থানীয় কর্তৃপক্ষের তথ্য ব্যবহার করুন।',
    privacyNotice: 'আধার, ফোন নম্বর, OTP বা পাসওয়ার্ড লিখবেন না। পর্যবেক্ষণের খসড়া এই ব্রাউজারেই থাকে; ড্যাশবোর্ড এটি শেয়ার বা জমা দেয় না।',
    tabs: {
      overview: 'সতর্কতা ও কেন্দ্র',
      workers: 'শ্রমিক নির্দেশিকা',
      guidance: 'ধাপ, চেকলিস্ট ও শব্দকোষ',
      report: 'রিপোর্ট প্রস্তুত করুন',
      chronology: 'ব্যক্তিগত সময়রেখা',
    },
  },
});
