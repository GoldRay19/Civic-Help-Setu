/**
 * @file governmentSchoolBuildingSources.js
 * @description Versioned, multi-state, 5-tier authoritative public source catalog
 * and structured checklist questions for the Government School Building Safety
 * and Essential Facilities Audit (#4290).
 *
 * Strictly separates:
 *  - Official statutory/scheme requirements (`officialRequirements`)
 *  - Plain-language explanatory tips (`explanatoryTips`)
 *  - Project-maintainer verification notes (`maintainerNotes`)
 *  - Missing / unavailable local contacts (`availabilityState: 'unavailable'` or `'partial'`)
 *
 * Never invents URLs, statutory deadlines, fees, phone numbers, or outcomes.
 */

import {
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  FRESHNESS_INTERVALS_DAYS,
  evaluateSourceProvenance,
  checkSourceCompatibility,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';

export const GOVERNMENT_SCHOOL_SAFETY_CATALOG_VERSION = '2026.12.1';

export const STATE_OPTIONS = Object.freeze([
  { code: 'ALL', label: 'All India / Central Norms' },
  { code: 'DL', label: 'Delhi (NCT)' },
  { code: 'UP', label: 'Uttar Pradesh' },
  { code: 'MH', label: 'Maharashtra' },
  { code: 'TN', label: 'Tamil Nadu' },
  { code: 'KA', label: 'Karnataka' },
  { code: 'HP', label: 'Himachal Pradesh' },
  { code: 'OTHER', label: 'Other State / UT (Unlisted locally)' },
]);

export const SCHOOL_CATEGORIES = Object.freeze([
  { id: 'government', label: 'Government School (State / Local Body)' },
  { id: 'government_aided', label: 'Government-Aided School' },
  { id: 'kv_nvs', label: 'Central Government School (KVS / NVS / EMRS)' },
  { id: 'other', label: 'Other Public / Community-Managed School' },
]);

export const JURISDICTION_AUTHORITIES = Object.freeze({
  central: {
    tier: 'central',
    label: 'Central Government (National Norms & Portals)',
    shortName: 'Central Gov',
    departments: [
      'Ministry of Education (DoSEL / Samagra Shiksha / UDISE+)',
      'Ministry of Jal Shakti (Jal Jeevan Mission — Schools)',
      'Department of Empowerment of Persons with Disabilities (DEPwD)',
      'National Disaster Management Authority (NDMA) & MHA',
      'DARPG CPGRAMS & NCPCR',
    ],
    responsibilityScope:
      'Sets statutory minimum building norms (RTE Act 2009, RPwD Act 2016), national school safety policy, UDISE+ public directory, and central grievance escalation.',
    contactEscalation: 'https://pgportal.gov.in/',
    availabilityState: 'available',
  },
  state: {
    tier: 'state',
    label: 'State / UT Education Department & Technical Wings',
    shortName: 'State Gov',
    departments: [
      'State Department of School Education / Samagra Shiksha SPD',
      'State Public Works Department (PWD) / Rural Engineering',
      'State Fire & Emergency Services / Electrical Inspectorate',
      'State Commission for Protection of Child Rights (SCPCR)',
    ],
    responsibilityScope:
      'Issues state school inspection circulars, sanctions major civil repair grants, conducts fire/electrical clearances, and operates state grievance portals.',
    contactEscalation: 'Varies by State/UT — verify on your State Education portal below.',
    availabilityState: 'partial',
  },
  district: {
    tier: 'district',
    label: 'District & Block Education / Disaster / Water Offices',
    shortName: 'District / Block',
    departments: [
      'District Education Officer (DEO) / Basic Shiksha Adhikari (BSA)',
      'Block Education Officer (BEO)',
      'District Disaster Management Authority (DDMA)',
      'District Water & Sanitation Mission (PHED / JJM)',
    ],
    responsibilityScope:
      'Carries out physical inspections, sanctions block/district repair work orders, tests school drinking water, and resolves unresolved SMC complaints.',
    contactEscalation:
      'Direct officer phone/email rosters are not published centrally; obtain current contacts from the school notice board or State district directory.',
    availabilityState: 'unavailable',
  },
  municipal: {
    tier: 'municipal',
    label: 'Municipal Corporation / Nagar Palika / Gram Panchayat',
    shortName: 'Municipal / ULB',
    departments: [
      'Municipal Education / Engineering Wing (urban local body schools)',
      'Gram Panchayat & Village Water & Sanitation Committee (VWSC)',
      'Municipal Sanitation & Drainage Maintenance Unit',
    ],
    responsibilityScope:
      'Maintains municipal-run school buildings, urban/rural water supply connections, boundary drainage, and local sanitation upkeep.',
    contactEscalation:
      'Ward and Panchayat maintenance desk contacts vary locally and are unavailable in this national dataset.',
    availabilityState: 'unavailable',
  },
  institutional: {
    tier: 'institutional',
    label: 'School Institutional & SMC Governance (RTE Sec. 21)',
    shortName: 'School / SMC',
    departments: [
      'School Management Committee (SMC)',
      'Head Teacher / School Principal',
    ],
    responsibilityScope:
      'Maintains day-to-day cleanliness, minor Composite School Grant repairs (latches, taps, switches, window panes), inspection logbooks, and SMC resolution registers.',
    contactEscalation: 'Verify SMC parent representative roster and Composite Grant notice board at the school.',
    availabilityState: 'partial',
  },
});

/**
 * Structured 7-dimension evidence-led checklist items.
 */
export const CHECKLIST_QUESTIONS_BY_DIMENSION = Object.freeze({
  classrooms: [
    {
      id: 'cls-roof-walls',
      dimension: 'classrooms',
      label: 'Roof, ceiling, and load-bearing walls free from leaks, spalling plaster, or visible structural cracks',
      officialNormRef: 'SRC-RTE-ACT-2009',
      defaultSeverity: 'critical',
    },
    {
      id: 'cls-ventilation-boundary',
      dimension: 'classrooms',
      label: 'Functional doors, ventilated windows, safe flooring, and intact school boundary wall/gate',
      officialNormRef: 'SRC-SAMAGRA-INFRA-2025',
      defaultSeverity: 'moderate',
    },
  ],
  sanitation: [
    {
      id: 'san-separate-toilets',
      dimension: 'sanitation',
      label: 'Separate, unlocked, functional toilets for boys and girls with privacy doors and latches',
      officialNormRef: 'SRC-RTE-ACT-2009',
      defaultSeverity: 'critical',
    },
    {
      id: 'san-water-handwash',
      dimension: 'sanitation',
      label: 'Running water inside toilet blocks and dedicated handwashing station with soap',
      officialNormRef: 'SRC-JJM-SCHOOL-WATER',
      defaultSeverity: 'moderate',
    },
  ],
  drinkingWater: [
    {
      id: 'wat-potable-taps',
      dimension: 'drinkingWater',
      label: 'Working drinking water taps/outlet at child height with clean surroundings and greywater drainage',
      officialNormRef: 'SRC-JJM-SCHOOL-WATER',
      defaultSeverity: 'critical',
    },
    {
      id: 'wat-testing-tank',
      dimension: 'drinkingWater',
      label: 'Dated water tank cleaning notice or Field Test Kit (FTK) water quality check record displayed',
      officialNormRef: 'SRC-JJM-SCHOOL-WATER',
      defaultSeverity: 'moderate',
    },
  ],
  electricalSafety: [
    {
      id: 'elc-wiring-mcb',
      dimension: 'electricalSafety',
      label: 'Insulated concealed/conduit wiring with no hanging live wires and closed distribution boxes (MCB/ELCB)',
      officialNormRef: 'SRC-NDMA-SCHOOL-SAFETY',
      defaultSeverity: 'critical',
    },
    {
      id: 'elc-fixtures-dry',
      dimension: 'electricalSafety',
      label: 'Switchboards mounted away from damp walls/taps and classroom lights/fans securely mounted',
      officialNormRef: 'SRC-NDMA-SCHOOL-SAFETY',
      defaultSeverity: 'moderate',
    },
  ],
  fireExits: [
    {
      id: 'fir-unblocked-exits',
      dimension: 'fireExits',
      label: 'Clear, unlocked evacuation corridors, staircases with railings, and unobstructed exit doors',
      officialNormRef: 'SRC-MHA-FIRE-SAFETY-2019',
      defaultSeverity: 'critical',
    },
    {
      id: 'fir-extinguishers-plan',
      dimension: 'fireExits',
      label: 'Serviced fire extinguisher(s) with valid inspection tag and displayed evacuation route/assembly point',
      officialNormRef: 'SRC-NDMA-SCHOOL-SAFETY',
      defaultSeverity: 'moderate',
    },
  ],
  ramps: [
    {
      id: 'rmp-gradient-rails',
      dimension: 'ramps',
      label: 'Gentle barrier-free ramp (target 1:12 slope) with continuous handrails and non-slip surface',
      officialNormRef: 'SRC-RPWD-HARMONISED-2021',
      defaultSeverity: 'moderate',
    },
    {
      id: 'rmp-accessible-toilet',
      dimension: 'ramps',
      label: 'Wheelchair-accessible doorway width (900 mm+) and at least one accessible toilet with grab bars',
      officialNormRef: 'SRC-RPWD-HARMONISED-2021',
      defaultSeverity: 'moderate',
    },
  ],
  repairFollowUp: [
    {
      id: 'rep-smc-register',
      dimension: 'repairFollowUp',
      label: 'Identified defects entered in SMC / school maintenance register with date and work-order status',
      officialNormRef: 'SRC-SAMAGRA-INFRA-2025',
      defaultSeverity: 'advisory',
    },
    {
      id: 'rep-acknowledgement',
      dimension: 'repairFollowUp',
      label: 'Written acknowledgement reference recorded if escalated to BEO / DEO / State grievance portal',
      officialNormRef: 'SRC-CPGRAMS-NCPCR-2025',
      defaultSeverity: 'advisory',
    },
  ],
});

/**
 * Authoritative & explicitly marked source catalog records.
 */
export const INITIAL_SAFETY_SOURCE_CATALOG = Object.freeze([
  {
    id: 'SRC-RTE-ACT-2009',
    title: 'Right of Children to Free and Compulsory Education (RTE) Act, 2009 (Schedule Infrastructure Norms)',
    issuingAuthority: 'Ministry of Education, Government of India',
    authorityName: 'Ministry of Education, Government of India',
    localAuthority: 'Ministry of Education / State Education Dept / SMC',
    jurisdictionLevel: 'central',
    jurisdiction: 'All India (Central Statutory Norms)',
    stateCode: 'ALL',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'ramps'],
    publicationDate: '2010-04-01',
    effectiveDate: '2010-04-01',
    reviewedAt: '2026-12-10',
    lastVerifiedDate: '2026-12-10',
    volatilityTier: 'statutory_norm',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.statutory_norm,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://www.education.gov.in/',
    officialRequirements:
      'Schedule to the RTE Act, 2009 specifies an all-weather school building with at least one classroom per teacher, separate toilets for boys and girls, safe and adequate drinking water, barrier-free access, boundary wall or fencing, and kitchen where midday meal is cooked.',
    explanatoryTips:
      'Start here to confirm minimum statutory baseline infrastructure for elementary schools (Classes 1–8). Physical conditions still require site documentation.',
    maintainerNotes:
      'Verified statutory baseline; state-level rules notify specific SMC powers and timelines.',
    plainKeywords: ['rte', 'classrooms', 'toilets', 'drinking water', 'ramps', 'boundary wall'],
    revision: 1,
  },
  {
    id: 'SRC-UDISE-KYS-PORTAL',
    title: 'UDISE+ Know Your School Public School Profile Portal',
    issuingAuthority: 'Department of School Education & Literacy (DoSEL), Ministry of Education',
    authorityName: 'Department of School Education & Literacy (DoSEL)',
    localAuthority: 'UDISE+ National School Registry',
    jurisdictionLevel: 'central',
    jurisdiction: 'All India (Public School Registry)',
    stateCode: 'ALL',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'electricalSafety', 'ramps', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-15',
    lastVerifiedDate: '2026-12-15',
    volatilityTier: 'inspection_circular',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.inspection_circular,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://kys.udiseplus.gov.in/',
    officialRequirements:
      'Publishes annual self-reported school management type, building block status, toilet counts, drinking water availability, electricity, and ramp indicators indexed by 11-digit UDISE+ code.',
    explanatoryTips:
      'Use Know Your School to verify school management authority and compare published facility counts against physical conditions. A portal listing does not prove current safety.',
    maintainerNotes:
      'Publication date varies by annual UDISE+ release cycle; marked null instead of guessing.',
    plainKeywords: ['udise', 'school code', 'know your school', 'facility disclosure', 'management'],
    revision: 1,
  },
  {
    id: 'SRC-SAMAGRA-INFRA-2025',
    title: 'Samagra Shiksha Scheme — Infrastructure & Composite School Grant Framework',
    issuingAuthority: 'Department of School Education & Literacy (DoSEL)',
    authorityName: 'Department of School Education & Literacy (DoSEL)',
    localAuthority: 'State Samagra Shiksha Project Office / SMC',
    jurisdictionLevel: 'central',
    jurisdiction: 'All States & UTs (Samagra Shiksha)',
    stateCode: 'ALL',
    categories: ['classrooms', 'sanitation', 'repairFollowUp'],
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-08',
    lastVerifiedDate: '2026-12-08',
    volatilityTier: 'safety_guideline',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.safety_guideline,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://samagra.education.gov.in/',
    officialRequirements:
      'Provides annual Composite School Grants for routine repairs, cleanliness, and minor maintenance via School Management Committees, and civil works funding for major infrastructure gaps.',
    explanatoryTips:
      'Minor repairs (latches, taps, broken switches, cleaning supplies) typically fall under annual SMC Composite School Grant maintenance; major structural rebuilding goes to block/district civil works.',
    maintainerNotes:
      'Exact state-wise grant amounts depend on annual PAB approvals and enrolment slabs.',
    plainKeywords: ['samagra shiksha', 'smc', 'composite school grant', 'repair', 'civil works'],
    revision: 1,
  },
  {
    id: 'SRC-JJM-SCHOOL-WATER',
    title: 'Jal Jeevan Mission — School & Anganwadi Piped Drinking Water and Handwashing Guidelines',
    issuingAuthority: 'Ministry of Jal Shakti (Department of Drinking Water & Sanitation)',
    authorityName: 'Ministry of Jal Shakti (DDWS)',
    localAuthority: 'District Water & Sanitation Mission / PHED / VWSC',
    jurisdictionLevel: 'central',
    jurisdiction: 'All India (Rural & Peri-Urban Schools)',
    stateCode: 'ALL',
    categories: ['drinkingWater', 'sanitation'],
    publicationDate: '2021-10-02',
    effectiveDate: '2021-10-02',
    reviewedAt: '2026-12-05',
    lastVerifiedDate: '2026-12-05',
    volatilityTier: 'safety_guideline',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.safety_guideline,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://jaljeevanmission.gov.in/',
    officialRequirements:
      'Covers potable piped drinking water taps, handwashing units with greywater drainage, overhead tank sanitation, and periodic water quality testing using Field Test Kits (FTKs).',
    explanatoryTips:
      'Check whether water taps actually run during school hours, whether drainage pools near taps, and whether FTK testing dates are logged at the school.',
    maintainerNotes: 'Urban municipal schools fall under municipal water boards rather than Gram Panchayat VWSC.',
    plainKeywords: ['drinking water', 'jal jeevan', 'phed', 'ftk', 'handwashing', 'water tank'],
    revision: 1,
  },
  {
    id: 'SRC-RPWD-HARMONISED-2021',
    title: 'RPwD Act 2016 (Section 16) & Harmonised Guidelines for Barrier-Free Access',
    issuingAuthority: 'Department of Empowerment of Persons with Disabilities (DEPwD) / MoHUA',
    authorityName: 'Ministry of Housing & Urban Affairs / DEPwD',
    localAuthority: 'State Commissioner for Persons with Disabilities / Samagra IE Wing',
    jurisdictionLevel: 'central',
    jurisdiction: 'All India',
    stateCode: 'ALL',
    categories: ['ramps', 'sanitation', 'classrooms'],
    publicationDate: '2021-12-27',
    effectiveDate: '2021-12-27',
    reviewedAt: '2026-12-01',
    lastVerifiedDate: '2026-12-01',
    volatilityTier: 'statutory_norm',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.statutory_norm,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://disabilityaffairs.gov.in/',
    officialRequirements:
      'Requires accessible school entrances with gentle ramps (1:12 target gradient), continuous handrails on both sides, non-slip surfaces, minimum clear door widths, and accessible sanitation.',
    explanatoryTips:
      'A steep concrete slope without handrails does not meet barrier-free ramp guidelines. Note any steps blocking entry between gate, classroom, and toilet.',
    maintainerNotes: 'Covers RPwD Section 16 inclusive education obligations.',
    plainKeywords: ['ramp', 'wheelchair', 'handrails', 'rpwd', 'accessible toilet', 'barrier free'],
    revision: 1,
  },
  {
    id: 'SRC-NDMA-SCHOOL-SAFETY',
    title: 'National School Safety Policy Guidelines (Structural, Electrical & Fire Safety)',
    issuingAuthority: 'National Disaster Management Authority (NDMA)',
    authorityName: 'National Disaster Management Authority (NDMA)',
    localAuthority: 'District Disaster Management Authority (DDMA) / DEO',
    jurisdictionLevel: 'central',
    jurisdiction: 'All India (State & District Disaster Authorities)',
    stateCode: 'ALL',
    categories: ['classrooms', 'electricalSafety', 'fireExits'],
    publicationDate: '2016-02-01',
    effectiveDate: '2016-02-01',
    reviewedAt: '2026-12-12',
    lastVerifiedDate: '2026-12-12',
    volatilityTier: 'safety_guideline',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.safety_guideline,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://ndma.gov.in/',
    officialRequirements:
      'Mandates unobstructed evacuation exits, serviced fire extinguishers, safe electrical panels with circuit breakers/earthing, structural safety reviews, and periodic school safety drills.',
    explanatoryTips:
      'Pay special attention to exposed wiring near wet areas, locked emergency gates during school hours, and overdue extinguisher refill tags.',
    maintainerNotes: 'Fire NOC height thresholds and renewal intervals are governed by respective State Fire Acts.',
    plainKeywords: ['fire exit', 'extinguisher', 'electrical safety', 'mcb', 'ndma', 'evacuation'],
    revision: 1,
  },
  {
    id: 'SRC-CPGRAMS-NCPCR-2025',
    title: 'CPGRAMS & NCPCR Child-Safe Public Grievance Escalation Destinations',
    issuingAuthority: 'DARPG & National Commission for Protection of Child Rights (NCPCR)',
    authorityName: 'DARPG & NCPCR',
    localAuthority: 'Central CPGRAMS / NCPCR / State SCPCR',
    jurisdictionLevel: 'central',
    jurisdiction: 'Central Escalation Portal (All India)',
    stateCode: 'ALL',
    categories: ['repairFollowUp', 'classrooms', 'electricalSafety', 'fireExits'],
    publicationDate: null,
    effectiveDate: '2025-01-15',
    reviewedAt: '2026-12-18',
    lastVerifiedDate: '2026-12-18',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://pgportal.gov.in/',
    officialRequirements:
      'Provides official central grievance filing and tracking for unresolved central school issues (KVS/NVS) or systemic delays after school/district escalation; NCPCR handles child-rights complaints.',
    explanatoryTips:
      'Always keep your earlier SMC, BEO, and State reference dates before escalating. Never include student names or photos of children.',
    maintainerNotes: 'Resolution timelines vary by department; no automatic guarantee of 60-day closure is claimed.',
    plainKeywords: ['cpgrams', 'ncpcr', 'escalation', 'repair follow up', 'grievance'],
    revision: 1,
  },
  {
    id: 'SRC-DL-DOE-INSPECTION',
    title: 'Directorate of Education Delhi — Routine School Building Safety Inspection & Plant Complaint Portal',
    issuingAuthority: 'Directorate of Education, Government of NCT of Delhi',
    authorityName: 'Directorate of Education, Delhi',
    localAuthority: 'Delhi DoE Inspection Cell & School Plant Branch',
    jurisdictionLevel: 'state',
    jurisdiction: 'Delhi (NCT)',
    stateCode: 'DL',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'electricalSafety', 'fireExits', 'repairFollowUp'],
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    reviewedAt: '2026-12-20',
    lastVerifiedDate: '2026-12-20',
    volatilityTier: 'inspection_circular',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.inspection_circular,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://edudel.nic.in/mis/schoolplant/FrmComplaintMaster.aspx',
    officialRequirements:
      'Routine School Inspection circular (2026–27) covers building safety and essential facilities under zonal/district Deputy Directors of Education; School Plant form registers building/facility complaints for DoE schools.',
    explanatoryTips:
      'Confirm the school appears under Directorate of Education Delhi (not MCD primary schools, which use municipal channels) before submitting.',
    maintainerNotes: 'Directs externally to edudel.nic.in; external portal requests contact information.',
    plainKeywords: ['delhi', 'edudel', 'doe', 'school plant', 'inspection', 'repair'],
    revision: 1,
  },
  {
    id: 'SRC-UP-BASIC-JANSUNWAI',
    title: 'Uttar Pradesh Basic Shiksha Parishad & Jansunwai-Samadhan Portal',
    issuingAuthority: 'Department of Basic Education, Government of Uttar Pradesh',
    authorityName: 'Department of Basic Education, UP',
    localAuthority: 'District Basic Shiksha Adhikari (BSA) / BEO / Jansunwai',
    jurisdictionLevel: 'state',
    jurisdiction: 'Uttar Pradesh',
    stateCode: 'UP',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'electricalSafety', 'ramps', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-16',
    lastVerifiedDate: '2026-12-16',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'partial',
    official: true,
    url: 'https://jansunwai.up.nic.in/',
    officialRequirements:
      'State integrated grievance portal routing public school infrastructure and Operation Kayakalp maintenance gaps to District Magistrate, BSA, and Gram Panchayat / Municipal authorities.',
    explanatoryTips:
      'Note your 11-digit UDISE+ code, block/ward name, and prior SMC register entry when filing on Jansunwai.',
    maintainerNotes:
      'Marked partial because Basic Education portal availability varies; Jansunwai acts as the verified state grievance route.',
    plainKeywords: ['uttar pradesh', 'up', 'kayakalp', 'bsa', 'jansunwai', 'repair'],
    revision: 1,
  },
  {
    id: 'SRC-MH-AAPLE-SARKAR',
    title: 'Maharashtra School Education & Aaple Sarkar Grievance Redressal Portal',
    issuingAuthority: 'School Education & Sports Department, Government of Maharashtra',
    authorityName: 'Government of Maharashtra',
    localAuthority: 'Zilla Parishad / Municipal Education Officer / Aaple Sarkar',
    jurisdictionLevel: 'state',
    jurisdiction: 'Maharashtra',
    stateCode: 'MH',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'electricalSafety', 'fireExits', 'ramps', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-18',
    lastVerifiedDate: '2026-12-18',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://grievances.maharashtra.gov.in/en/',
    officialRequirements:
      'Routes local school building and facility grievances to District/Zilla Parishad/Municipal authorities with tracking numbers, reminders, and escalation after dissatisfied feedback.',
    explanatoryTips:
      'Check whether the school is Zilla Parishad, Municipal Corporation, or Government-aided before choosing the department on Aaple Sarkar.',
    maintainerNotes: 'Page update date varies; verified on 2026-12-18.',
    plainKeywords: ['maharashtra', 'aaple sarkar', 'zilla parishad', 'grievance', 'repair'],
    revision: 1,
  },
  {
    id: 'SRC-TN-SCHOOLS-CMCELL',
    title: 'Tamil Nadu School Education Portal & CM Special Cell Grievance Route',
    issuingAuthority: 'School Education Department, Government of Tamil Nadu',
    authorityName: 'Government of Tamil Nadu',
    localAuthority: 'CEO / DEO / CM Special Cell',
    jurisdictionLevel: 'state',
    jurisdiction: 'Tamil Nadu',
    stateCode: 'TN',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'fireExits', 'ramps', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-14',
    lastVerifiedDate: '2026-12-14',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'partial',
    official: true,
    url: 'https://cmcell.tn.gov.in/',
    officialRequirements:
      'State grievance portal forwarding school infrastructure and drinking-water/toilet maintenance petitions to District Chief Educational Officers (CEOs).',
    explanatoryTips:
      'Confirm the school’s educational district and block on UDISE+ Know Your School before submitting a petition.',
    maintainerNotes: 'District CEO phone/email directories must be verified separately.',
    plainKeywords: ['tamil nadu', 'tn', 'cm cell', 'ceo', 'school building'],
    revision: 1,
  },
  {
    id: 'SRC-KA-EDUCATION-IPGRS',
    title: 'Karnataka Department of School Education & Janaspandana (iPGRS) Portal',
    issuingAuthority: 'Department of School Education & Literacy, Government of Karnataka',
    authorityName: 'Government of Karnataka',
    localAuthority: 'DDPI / BEO / Janaspandana iPGRS',
    jurisdictionLevel: 'state',
    jurisdiction: 'Karnataka',
    stateCode: 'KA',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'electricalSafety', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-14',
    lastVerifiedDate: '2026-12-14',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'available',
    official: true,
    url: 'https://ipgrs.karnataka.gov.in/',
    officialRequirements:
      'Unified Karnataka public grievance system routing school facility maintenance requests to Block Education Officers (BEO) and Deputy Directors of Public Instruction (DDPI).',
    explanatoryTips:
      'Include the SDMC (School Development and Monitoring Committee) review date when escalating to the BEO or DDPI.',
    maintainerNotes: 'Verified official Karnataka grievance domain.',
    plainKeywords: ['karnataka', 'sdmc', 'ddpi', 'ipgrs', 'janaspandana'],
    revision: 1,
  },
  {
    id: 'SRC-HP-CMHELPLINE',
    title: 'Himachal Pradesh Directorate of School Education & Mukhyamantri Seva Sankalp (1100)',
    issuingAuthority: 'Government of Himachal Pradesh',
    authorityName: 'Government of Himachal Pradesh',
    localAuthority: 'Deputy Director Elementary/Higher Education / CM Helpline',
    jurisdictionLevel: 'state',
    jurisdiction: 'Himachal Pradesh',
    stateCode: 'HP',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'fireExits', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-04-01',
    reviewedAt: '2026-12-12',
    lastVerifiedDate: '2026-12-12',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'partial',
    official: true,
    url: 'https://cmhelpline.hp.gov.in/',
    officialRequirements:
      'State grievance routing channel for public school infrastructure, snow/rain roof repairs, and sanitation maintenance escalations.',
    explanatoryTips:
      'Verify district education office details locally at the school notice board or state portal.',
    maintainerNotes: 'Direct school-level repair circulars vary by district.',
    plainKeywords: ['himachal pradesh', 'hp', 'cm helpline', 'school repair'],
    revision: 1,
  },
  {
    id: 'SRC-LOCAL-DISTRICT-DIRECTORY-UNAVAILABLE',
    title: 'District BEO / DEO / DDMA & Municipal ULB Direct Contact Roster',
    issuingAuthority: 'District & Municipal Authorities (State-specific)',
    authorityName: 'District / Municipal Authorities',
    localAuthority: 'BEO / DEO / Municipal Engineering / Gram Panchayat VWSC',
    jurisdictionLevel: 'district',
    jurisdiction: 'District & Municipal Local Authorities (Varies by District)',
    stateCode: 'OTHER',
    categories: ['repairFollowUp', 'drinkingWater', 'electricalSafety', 'fireExits'],
    publicationDate: null,
    effectiveDate: '2026-01-01',
    reviewedAt: '2026-12-20',
    lastVerifiedDate: '2026-12-20',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    availabilityState: 'unavailable',
    official: true,
    url: '',
    officialRequirements:
      'Direct officer phone numbers, municipal ward helplines, and Gram Panchayat engineer rosters are not maintained in this national catalog so outdated or incorrect contacts are never invented.',
    explanatoryTips:
      'Check the school’s display board, your state education portal, or the District Collectorate website for current BEO, DEO, or Municipal Ward Engineer contact details.',
    maintainerNotes:
      'Explicitly unavailable by design; do not substitute unverified third-party directories.',
    plainKeywords: ['district', 'beo', 'deo', 'municipal', 'gram panchayat', 'unavailable'],
    revision: 1,
  },
  {
    id: 'SRC-SMC-SCHOOL-REGISTER',
    title: 'School Management Committee (SMC) Register & Composite School Grant Notice Board',
    issuingAuthority: 'School Management Committee (Constituted under RTE Act Section 21)',
    authorityName: 'School Management Committee (SMC)',
    localAuthority: 'School Head Teacher & SMC Parent Representatives',
    jurisdictionLevel: 'institutional',
    jurisdiction: 'School / Institutional Level (All Government & Aided Schools)',
    stateCode: 'ALL',
    categories: ['classrooms', 'sanitation', 'drinkingWater', 'repairFollowUp'],
    publicationDate: '2010-04-01',
    effectiveDate: '2010-04-01',
    reviewedAt: '2026-12-15',
    lastVerifiedDate: '2026-12-15',
    volatilityTier: 'safety_guideline',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.safety_guideline,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    availabilityState: 'partial',
    official: true,
    url: 'https://samagra.education.gov.in/',
    officialRequirements:
      'Under RTE Section 21, every government and aided school maintains an SMC (at least 75% parents/guardians) empowered to monitor school working, inspect basic facilities, and prepare school development plans.',
    explanatoryTips:
      'Record your facility observation in the school SMC register first and request a dated receipt or meeting minute entry for routine repairs.',
    maintainerNotes: 'Individual school SMC rosters are local records not indexed nationally.',
    plainKeywords: ['smc', 'principal', 'head teacher', 'school committee', 'minor repair'],
    revision: 1,
  },
  {
    id: 'SRC-ULB-SANITATION-MUNI',
    title: 'Municipal Corporation / Nagar Palika School Sanitation & Drainage Maintenance Desk',
    issuingAuthority: 'Respective Urban Local Body (Municipal Corporation / Municipality)',
    authorityName: 'Municipal / Urban Local Body',
    localAuthority: 'Municipal School Board / Ward Engineering & Health Wing',
    jurisdictionLevel: 'municipal',
    jurisdiction: 'Municipal / ULB-Managed Schools (City-Specific)',
    stateCode: 'ALL',
    categories: ['sanitation', 'drinkingWater', 'fireExits', 'repairFollowUp'],
    publicationDate: null,
    effectiveDate: '2025-01-01',
    reviewedAt: '2026-12-18',
    lastVerifiedDate: '2026-12-18',
    volatilityTier: 'repair_contact_route',
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS.repair_contact_route,
    sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    availabilityState: 'unavailable',
    official: true,
    url: '',
    officialRequirements:
      'Municipal primary schools (e.g., MCD, BMC, GCC) rely on their Urban Local Body engineering, water, and sanitation wings rather than State rural Panchayat grants.',
    explanatoryTips:
      'Confirm on UDISE+ whether the school management is "Local Body / Municipal" and check your city corporation’s official grievance portal.',
    maintainerNotes:
      'Individual ULB portal URLs are marked unavailable unless explicitly verified per municipality.',
    plainKeywords: ['municipal', 'ulb', 'corporation', 'ward', 'drainage', 'sanitation'],
    revision: 1,
  },
]);

/**
 * Legacy keyed map preserved for compatibility with existing callers/tests.
 */
export const GOV_SCHOOL_SOURCES = Object.freeze(
  Object.fromEntries(INITIAL_SAFETY_SOURCE_CATALOG.map((item) => [item.id, item]))
);

export const STATE_AUTHORITIES = Object.freeze({
  MAHARASHTRA_PWD: {
    state: 'Maharashtra',
    stateCode: 'MH',
    authorityName: 'Maharashtra School Education Dept & PWD / Aaple Sarkar',
    jurisdiction: 'State (Maharashtra)',
    portalUrl: 'https://grievances.maharashtra.gov.in/en/',
    typicalEscalationDays: null,
  },
  TAMIL_NADU_EDU: {
    state: 'Tamil Nadu',
    stateCode: 'TN',
    authorityName: 'Tamil Nadu School Education Department / CM Special Cell',
    jurisdiction: 'State (Tamil Nadu)',
    portalUrl: 'https://cmcell.tn.gov.in/',
    typicalEscalationDays: null,
  },
  UTTAR_PRADESH_EDU: {
    state: 'Uttar Pradesh',
    stateCode: 'UP',
    authorityName: 'Uttar Pradesh Basic Shiksha Parishad / Jansunwai',
    jurisdiction: 'State (Uttar Pradesh)',
    portalUrl: 'https://jansunwai.up.nic.in/',
    typicalEscalationDays: null,
  },
  KARNATAKA_EDU: {
    state: 'Karnataka',
    stateCode: 'KA',
    authorityName: 'Karnataka Department of School Education & Literacy / iPGRS',
    jurisdiction: 'State (Karnataka)',
    portalUrl: 'https://ipgrs.karnataka.gov.in/',
    typicalEscalationDays: null,
  },
  DELHI_EDU: {
    state: 'Delhi',
    stateCode: 'DL',
    authorityName: 'Delhi Directorate of Education',
    jurisdiction: 'State (Delhi NCT)',
    portalUrl: 'https://edudel.nic.in/mis/schoolplant/FrmComplaintMaster.aspx',
    typicalEscalationDays: null,
  },
  HIMACHAL_PRADESH_EDU: {
    state: 'Himachal Pradesh',
    stateCode: 'HP',
    authorityName: 'Himachal Pradesh School Education / CM Helpline',
    jurisdiction: 'State (Himachal Pradesh)',
    portalUrl: 'https://cmhelpline.hp.gov.in/',
    typicalEscalationDays: null,
  },
});

export const COMPLAINT_CHANNELS = Object.freeze({
  'CH-SMC': {
    id: 'CH-SMC',
    tier: 'Tier 1 • Institutional / School Management Committee',
    jurisdictionLevel: 'institutional',
    name: {
      standard: 'School Management Committee (SMC) & Head Teacher Register',
      plain: 'School Committee (SMC) & Principal Register',
    },
    whenToUse: {
      standard:
        'Routine minor repairs (broken latches, taps, switches, window panes, soap/cleaning upkeep) eligible under Composite School Grant maintenance.',
      plain:
        'Start here for everyday fixes like soap, toilet latches, leaking taps, or broken classroom switches.',
    },
    requiredEvidence: {
      standard:
        'Dated facility-only observation note (no student names or faces), block/room count, and SMC entry request.',
      plain:
        'Note the date, exact room or toilet block, and facility-only details with zero children in photos.',
    },
    expectedResponseWindow: 'Verify locally at school SMC review schedule (no fixed central statutory SLA)',
    jurisdiction: 'institutional',
    availabilityState: 'partial',
    portalUrl: 'https://samagra.education.gov.in/',
    authorityMap: {
      classrooms: 'School / SMC (minor) or BEO / DEO (structural)',
      sanitation: 'SMC / Gram Panchayat / ULB Sanitation',
      drinkingWater: 'SMC / Gram Panchayat VWSC / PHED',
      electricalSafety: 'SMC / District Electrical Safety / PWD',
      fireExits: 'SMC / District Disaster Management Authority',
      ramps: 'BEO / DEO / Samagra Inclusive Education Wing',
      repairFollowUp: 'SMC / Block Education Officer',
    },
  },
  'CH-BEO-DEO': {
    id: 'CH-BEO-DEO',
    tier: 'Tier 2 • Block & District Education Office',
    jurisdictionLevel: 'district',
    name: {
      standard: 'Block Education Officer (BEO) / District Education Officer (DEO)',
      plain: 'Block or District Education Officer (BEO / DEO)',
    },
    whenToUse: {
      standard:
        'Unresolved SMC items, missing barrier-free ramps/accessible toilets, major roof/structural cracks, or electrical hazards requiring work orders.',
      plain:
        'Use when the school committee cannot fix an issue or for bigger hazards like damaged roofs, missing ramps, or exposed wiring.',
    },
    requiredEvidence: {
      standard:
        'Structured checklist summary with UDISE+ code, prior SMC date, facility counts/measurements, and redacted evidence inventory.',
      plain:
        'Share your reviewed summary with the school UDISE+ code, earlier SMC date, and exact counts or measurements.',
    },
    expectedResponseWindow: 'Depends on State Citizen Charter / district inspection schedule',
    jurisdiction: 'district',
    availabilityState: 'partial',
    portalUrl: 'https://samagra.education.gov.in/',
    authorityMap: {
      classrooms: 'District DEO / BSA & PWD Engineering Wing',
      sanitation: 'Block Education Office / Gram Panchayat / ULB',
      drinkingWater: 'PHED / District Water Mission',
      electricalSafety: 'PWD Electrical Wing / State Electrical Inspectorate',
      fireExits: 'District Magistrate / DDMA / Fire Services',
      ramps: 'District Disability Welfare / Samagra IE Wing',
      repairFollowUp: 'Block / District Education Office',
    },
  },
  'CH-JJM-PHED': {
    id: 'CH-JJM-PHED',
    tier: 'Tier 2 • Water Supply & Sanitation Engineering',
    jurisdictionLevel: 'district',
    name: {
      standard: 'Public Health Engineering Dept (PHED) / Gram Panchayat VWSC / Municipal Water Board',
      plain: 'Local Water Supply Department (PHED / Village or City Water Board)',
    },
    whenToUse: {
      standard:
        'Dry piped connections, turbid/contaminated drinking water, overdue tank cleaning, or damaged borewell plumbing.',
      plain:
        'Use when school taps are dry, water appears unsafe, or tanks and pipes need engineering repair.',
    },
    requiredEvidence: {
      standard:
        'Working vs. total tap count, FTK check date (if recorded), and tank cleaning log status.',
      plain:
        'Count how many taps work, note any recorded water test dates, and describe pipe or tank issues.',
    },
    expectedResponseWindow: 'Depends on State PHED / JJM service norms',
    jurisdiction: 'district',
    availabilityState: 'available',
    portalUrl: 'https://jaljeevanmission.gov.in/',
    authorityMap: {
      classrooms: 'N/A',
      sanitation: 'VWSC / Municipal Sanitation',
      drinkingWater: 'PHED / VWSC / Municipal Water Board',
      electricalSafety: 'N/A',
      fireExits: 'N/A',
      ramps: 'N/A',
      repairFollowUp: 'PHED / District Water Mission',
    },
  },
  'CH-STATE-INFRA': {
    id: 'CH-STATE-INFRA',
    tier: 'Tier 3 • State Education & Grievance Portal',
    jurisdictionLevel: 'state',
    name: {
      standard: 'State Education Grievance Portal & UDISE+ Data Correction Desk',
      plain: 'State Education Grievance Portal & School Record Desk',
    },
    whenToUse: {
      standard:
        'Mismatch between UDISE+ public status (e.g., marked functional) and physical reality, or unresolved district work orders.',
      plain:
        'Use when official records show a facility works even though it is unusable, or after district follow-up stalls.',
    },
    requiredEvidence: {
      standard:
        'UDISE+ record comparison, dated physical observation log, and earlier BEO/SMC reference numbers.',
      plain:
        'Compare what the official school listing says with your dated observations and earlier complaint dates.',
    },
    expectedResponseWindow: 'Check your State public grievance portal SLA',
    jurisdiction: 'state',
    availabilityState: 'partial',
    portalUrl: 'https://kys.udiseplus.gov.in/',
    authorityMap: {
      classrooms: 'State Education Department / Samagra SPD',
      sanitation: 'State Education / Rural Development / ULB Dept',
      drinkingWater: 'State Water Supply / PHED',
      electricalSafety: 'State Electrical Inspectorate / PWD',
      fireExits: 'State Fire & Emergency Services',
      ramps: 'State Commissioner for Persons with Disabilities',
      repairFollowUp: 'State Project Director / Grievance Cell',
    },
  },
  'CH-CPGRAMS-SCPCR': {
    id: 'CH-CPGRAMS-SCPCR',
    tier: 'Tier 4 • Central Escalation & Statutory Child Rights',
    jurisdictionLevel: 'central',
    name: {
      standard: 'CPGRAMS (Central Grievance Portal) or NCPCR / SCPCR Child Rights Commission',
      plain: 'National CPGRAMS Portal or Child Rights Commission (NCPCR / SCPCR)',
    },
    whenToUse: {
      standard:
        'Unaddressed life-safety hazards (live wiring, unsafe roofs, locked exits), persistent denial of RPwD ramps/toilets, or Central schools (KVS/NVS).',
      plain:
        'Use for serious unresolved safety dangers or after earlier school, block, and state escalations.',
    },
    requiredEvidence: {
      standard:
        'Chronological escalation trail (SMC -> BEO -> State dates), objective measurements, and zero child PII.',
      plain:
        'Attach your timeline of earlier contacts and safety facts while keeping every child’s identity private.',
    },
    expectedResponseWindow: 'Follows CPGRAMS / statutory commission procedure (no guaranteed outcome)',
    jurisdiction: 'central',
    availabilityState: 'available',
    portalUrl: 'https://pgportal.gov.in/',
    authorityMap: {
      classrooms: 'NCPCR / SCPCR / CPGRAMS',
      sanitation: 'NCPCR / SCPCR / CPGRAMS',
      drinkingWater: 'NCPCR / SCPCR / CPGRAMS',
      electricalSafety: 'NCPCR / SCPCR / CPGRAMS',
      fireExits: 'NCPCR / SCPCR / CPGRAMS',
      ramps: 'NCPCR / SCPCR / CCPD',
      repairFollowUp: 'CPGRAMS / NCPCR',
    },
  },
});

export const RELATED_SCHOOL_ROUTES = Object.freeze([
  {
    to: '/school-defect-register',
    title: 'Public School Infrastructure Defect Register',
    summary: 'Ward-level defect aggregates and follow-up board.',
  },
  {
    to: '/learn/school-repair-monitor',
    title: 'School Repair Disclosure & Follow-Up Monitor',
    summary: 'Lightweight in-page repair enquiry note helper.',
  },
  {
    to: '/school-infrastructure-audit-quest',
    title: 'School Infrastructure Audit Quest',
    summary: 'Fictional interactive simulation for learning audit skills.',
  },
  {
    to: '/school-zone-safety',
    title: 'School Zone Safety Audit',
    summary: 'Road, crossing, and perimeter safety outside school gates.',
  },
  {
    to: '/building-accessibility-audit',
    title: 'Public Building Accessibility Audit',
    summary: 'General public-building accessibility surveyor workspace.',
  },
]);

export const SEVERITY_LEVELS = Object.freeze(['critical', 'moderate', 'advisory']);

export const SEVERITY_LEVEL_LABELS = Object.freeze({
  critical: 'Critical Hazard — Immediate safety review needed',
  moderate: 'Moderate Gap — Timely remediation needed',
  advisory: 'Advisory — Routine maintenance or follow-up check',
});

export default {
  GOVERNMENT_SCHOOL_SAFETY_CATALOG_VERSION,
  STATE_OPTIONS,
  SCHOOL_CATEGORIES,
  JURISDICTION_AUTHORITIES,
  CHECKLIST_QUESTIONS_BY_DIMENSION,
  INITIAL_SAFETY_SOURCE_CATALOG,
  GOV_SCHOOL_SOURCES,
  STATE_AUTHORITIES,
  COMPLAINT_CHANNELS,
  RELATED_SCHOOL_ROUTES,
  SEVERITY_LEVELS,
  SEVERITY_LEVEL_LABELS,
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  FRESHNESS_INTERVALS_DAYS,
  evaluateSourceProvenance,
  checkSourceCompatibility,
};
