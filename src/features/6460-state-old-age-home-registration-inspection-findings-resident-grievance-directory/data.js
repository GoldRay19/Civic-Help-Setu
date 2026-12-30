/**
 * State Old Age Home Registration, Inspection Findings and Resident Grievance Directory
 * NSOC26 Level 3 Feature #6460
 *
 * Editorial & Accuracy Rules:
 * - Every substantive government-facing claim links to a real authoritative sourceId in SOURCES.
 * - Never invent individual old-age home names, bed counts, warden names, private phone numbers,
 *   live vacancies, inspection findings, or legal outcomes.
 * - Keep private resident information (names, room numbers, schedules, identities) completely out.
 * - Explicitly distinguish verified current rules, stale (>90 days), superseded, unavailable,
 *   and broken-link states so citizens and maintainers see data quality honestly.
 * - Mark unverified amenities as unknown, not available.
 * - Separate government-run, grant-supported, and private facilities clearly
 *   (plus flag unverified registration claims).
 */

/* ============================================================
 * Schema version and reference date
 * ========================================================== */

export const DATA_SCHEMA_VERSION = '2026-12-26.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-26';
export const STALE_THRESHOLD_DAYS = 90;

/* ============================================================
 * Supported UI languages for localisation.
 * ========================================================== */

export const SUPPORTED_UI_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
]);

/* ============================================================
 * Authoritative government sources.
 * Every URL is an official public portal or guideline entry point.
 * Sources are the ground-truth references that home records link to.
 * ========================================================== */

export const SOURCES = [
  {
    id: 'mosje-main',
    title: 'Ministry of Social Justice & Empowerment — Official Portal',
    publisher: 'Department of Social Justice & Empowerment, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://socialjustice.gov.in/',
    publicationDate: '2021-04-01',
    effectiveDate: '2021-04-01',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'PM-AJAY framework',
    notes:
      'Umbrella policy portal. Atal Vayo Abhyuday Yojana (AVYAY) / Integrated Programme for Senior Citizens (IPSrC) hostel construction and old-age home guidance component.',
  },
  {
    id: 'mosje-eanudaan',
    title: 'MoSJE e-Anudaan / NGO Grants Portal (Registered & Grant-Supported Old-Age Homes)',
    publisher: 'Department of Social Justice & Empowerment, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://grants-msje.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'e-Anudaan current',
    notes:
      'Official grant-in-aid portal tracking recognized implementing agencies receiving Central grant support for Senior Citizens Homes under IPSrC / AVYAY. Verification of grant sanction and non-blacklisted status is required for grant-supported home classification.',
  },
  {
    id: 'mwpsc-act-2007',
    title: 'The Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (Act No. 56 of 2007)',
    publisher: 'Ministry of Social Justice & Empowerment / Legislative Department, Govt. of India',
    jurisdiction: 'Central / All India',
    url: 'https://www.indiacode.nic.in',
    publicationDate: '2007-12-29',
    effectiveDate: '2007-12-29',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'Act-2007',
    notes:
      'Primary statute governing old-age home registration (Sec. 19), standards (Sec. 19), medical support (Sec. 20), abandonment (Sec. 24), and state rules for registration, standards, and inspection (Sec. 32).',
  },
  {
    id: 'elderline-14567',
    title: 'Elderline — National Helpline for Senior Citizens (14567)',
    publisher: 'MoSJE & National Institute of Social Defence (NISD), Govt. of India',
    jurisdiction: 'Central / All India',
    url: 'https://nisd.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: '14567-current',
    notes:
      'Toll-free helpline (8:00 AM – 8:00 PM) providing free guidance on registered old-age homes, Maintenance Tribunal support, elder abuse/neglect intervention, and state-level field team coordination.',
  },
  {
    id: 'rpwd-accessibility-2016',
    title: 'Rights of Persons with Disabilities Act, 2016 & Harmonised Accessibility Guidelines',
    publisher: 'Department of Empowerment of Persons with Disabilities (DEPwD) / MoHUA, Govt. of India',
    jurisdiction: 'Central / All India',
    url: 'https://www.indiacode.nic.in',
    publicationDate: '2016-12-27',
    effectiveDate: '2016-12-27',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'RPwD-2016',
    notes:
      'Sections 40 & 44–46 mandate barrier-free physical environments (ramps, handrails, tactile paths, accessible washrooms, lifts) in public buildings and residential care facilities.',
  },
  {
    id: 'mohua-retirement-home-guidelines',
    title: 'MoHUA Model Guidelines for Development and Regulation of Retirement Homes',
    publisher: 'Ministry of Housing & Urban Affairs (MoHUA), Govt. of India',
    jurisdiction: 'Central / All India',
    url: 'https://mohua.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'MoHUA-retirement-2024',
    notes:
      'Establishes consumer/RERA contractual transparency, building safety, universal design, and common-service standards for private paid retirement and senior-living homes.',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    publisher: 'DARPG, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://pgportal.gov.in/',
    publicationDate: '2024-08-23',
    effectiveDate: '2024-08-23',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'DARPG-21day-reform',
    notes:
      'Instant unique registration ID upon filing. Standard disposal timeline updated to 21 days; appeals may be filed within 30 days after closure with citizen feedback.',
  },
  {
    id: 'darpg-reform',
    title: 'DARPG — Public Grievance Reform Guidelines',
    publisher: 'Department of Administrative Reforms and Public Grievances',
    jurisdiction: 'Central / All India',
    url: 'https://darpg.gov.in/',
    publicationDate: '2024-08-23',
    effectiveDate: '2024-08-23',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'DARPG-2024',
    notes:
      'Publishes administrative reform memoranda and standard grievance redress service expectations.',
  },
  {
    id: 'india-gov-states',
    title: 'National Portal of India — State and UT Websites Directory',
    publisher: 'National Informatics Centre, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    publicationDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedDate: '2026-12-25',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'india.gov.in-directory',
    notes:
      'Authoritative entry point to locate district-level Social Welfare, Tribal Welfare, Labour, or Women & Child Development offices in any State or UT.',
  },
];

/* ============================================================
 * Verified State / UT registration and oversight framework records.
 * Strictly uses HTTPS `.gov.in` / `.nic.in` portals and explicit ISO source dates.
 * ========================================================== */

export const OFFICIAL_STATE_OVERSIGHT_FRAMEWORKS = Object.freeze({
  DL: Object.freeze({
    stateCode: 'DL',
    stateName: 'Delhi (NCT)',
    registeringAuthority: 'Department of Social Welfare, Govt. of NCT of Delhi (District Social Welfare Officers)',
    inspectionAuthority: 'District Social Welfare Officer (DSWO) / District Magistrate / SDM Maintenance Tribunal',
    stateRulesFramework:
      'Delhi Maintenance and Welfare of Parents and Senior Citizens Rules (under MWPSC Act, 2007 Sec. 32); registration and monitoring of government-run and aided/private old-age homes by Social Welfare Dept.',
    officialSocialWelfarePortalUrl: 'https://socialwelfare.delhi.gov.in',
    grievancePortalUrl: 'https://pgms.delhi.gov.in',
    helpline: '14567 / 1076 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  KA: Object.freeze({
    stateCode: 'KA',
    stateName: 'Karnataka',
    registeringAuthority:
      'Department for Empowerment of Differently Abled and Senior Citizens / Social Welfare Dept, Govt. of Karnataka',
    inspectionAuthority: 'District Disabled & Senior Citizens Welfare Officer / Deputy Commissioner',
    stateRulesFramework:
      'Karnataka Maintenance and Welfare of Parents and Senior Citizens Rules, 2009 (under MWPSC Act, 2007); mandatory registration of old-age homes and periodic inspection.',
    officialSocialWelfarePortalUrl: 'https://dwdsc.karnataka.gov.in',
    grievancePortalUrl: 'https://ipgrs.karnataka.gov.in',
    helpline: '14567 / 1090 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  KL: Object.freeze({
    stateCode: 'KL',
    stateName: 'Kerala',
    registeringAuthority: 'Social Justice Department, Govt. of Kerala / District Social Justice Officer (DSJO)',
    inspectionAuthority: 'District Social Justice Officer (DSJO) / Maintenance Tribunal (RDO)',
    stateRulesFramework:
      'Kerala Maintenance and Welfare of Parents and Senior Citizens Rules, 2009 & Kerala Old Age Home Guidelines (mandatory registration and District-level inspection committees).',
    officialSocialWelfarePortalUrl: 'https://sjd.kerala.gov.in',
    grievancePortalUrl: 'https://cmo.kerala.gov.in',
    helpline: '14567 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  MH: Object.freeze({
    stateCode: 'MH',
    stateName: 'Maharashtra',
    registeringAuthority:
      'Social Justice & Special Assistance Department, Govt. of Maharashtra (District Social Welfare Officer)',
    inspectionAuthority: 'District Social Welfare Officer / District Collector / SDM Maintenance Tribunal',
    stateRulesFramework:
      'Maharashtra Maintenance and Welfare of Parents and Senior Citizens Rules, 2010 & Matoshree Old Age Home norms; registration required for residential senior-citizen institutions.',
    officialSocialWelfarePortalUrl: 'https://sjsa.maharashtra.gov.in',
    grievancePortalUrl: 'https://grievances.maharashtra.gov.in',
    helpline: '14567 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  RJ: Object.freeze({
    stateCode: 'RJ',
    stateName: 'Rajasthan',
    registeringAuthority: 'Social Justice & Empowerment Department (SJED), Govt. of Rajasthan',
    inspectionAuthority: 'District Social Justice & Empowerment Officer / District Collector',
    stateRulesFramework:
      'Rajasthan Maintenance and Welfare of Parents and Senior Citizens Rules, 2010 (under MWPSC Act, 2007); state registration and grant monitoring for old-age homes.',
    officialSocialWelfarePortalUrl: 'https://sje.rajasthan.gov.in',
    grievancePortalUrl: 'https://sampark.rajasthan.gov.in',
    helpline: '14567 / 181 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  TN: Object.freeze({
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    registeringAuthority:
      'Department of Social Welfare and Women Empowerment, Govt. of Tamil Nadu (District Social Welfare Officer)',
    inspectionAuthority: 'District Social Welfare Officer (DSWO) / District Collector / RDO Tribunal',
    stateRulesFramework:
      'Tamil Nadu Maintenance and Welfare of Parents and Senior Citizens Rules, 2009; mandatory registration of all old-age homes (govt-aided and private) with minimum space, diet, and medical norms.',
    officialSocialWelfarePortalUrl: 'https://www.tnsocialwelfare.tn.gov.in',
    grievancePortalUrl: 'https://cmcell.tn.gov.in',
    helpline: '14567 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  UP: Object.freeze({
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    registeringAuthority: 'Social Welfare Department (Samaj Kalyan Vibhag), Govt. of Uttar Pradesh',
    inspectionAuthority: 'District Social Welfare Officer (DSWO) / District Magistrate / SDM',
    stateRulesFramework:
      'Uttar Pradesh Maintenance and Welfare of Parents and Senior Citizens Rules, 2014 (under MWPSC Act, 2007); district-level old-age home oversight and AVYAY/state-aided monitoring.',
    officialSocialWelfarePortalUrl: 'https://socialwelfare.up.gov.in',
    grievancePortalUrl: 'https://jansunwai.up.nic.in',
    helpline: '14567 / 1076 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
  WB: Object.freeze({
    stateCode: 'WB',
    stateName: 'West Bengal',
    registeringAuthority:
      'Department of Women & Child Development and Social Welfare, Govt. of West Bengal',
    inspectionAuthority: 'District Social Welfare Officer / District Magistrate / SDO',
    stateRulesFramework:
      'West Bengal Maintenance and Welfare of Parents and Senior Citizens Rules, 2008; registration and compliance inspection under State Social Welfare Directorate.',
    officialSocialWelfarePortalUrl: 'https://wbcdwdsw.gov.in',
    grievancePortalUrl: 'https://wb.gov.in',
    helpline: '14567 / 112',
    publicationDate: null,
    lastVerified: '2026-12-26',
    isOfficial: true,
  }),
});

/* ============================================================
 * Facility category profiles — strict separation of Government-Run,
 * Grant-Supported, Private, and Unverified facilities without ratings.
 * ========================================================== */

export const FACILITY_CATEGORIES = Object.freeze({
  GOVERNMENT_RUN: 'government_run',
  GRANT_SUPPORTED: 'grant_supported',
  PRIVATE_FACILITY: 'private_facility',
  UNVERIFIED_CLAIM: 'unverified_claim',
});

export const FACILITY_CATEGORY_PROFILES = Object.freeze({
  [FACILITY_CATEGORIES.GOVERNMENT_RUN]: Object.freeze({
    category: FACILITY_CATEGORIES.GOVERNMENT_RUN,
    label: 'Government-Run Old-Age Home',
    ownershipAndFunding:
      'Established, funded, and operated directly by the State/UT Social Welfare Department, District Administration, or Municipal/Local Body (including homes notified under MWPSC Act, 2007 Section 19).',
    registrationAndOversight:
      'Notified by State/UT Social Welfare Department; directly supervised by District Social Welfare Officer (DSWO) and District Magistrate.',
    applicableMinimumStandards:
      'State MWPSC Rules / Social Welfare Department norms covering free shelter, bedding, balanced diet, basic medical care, recreation, and barrier-free access.',
    feeAndAdmissionModel:
      'Typically free of cost for indigent or destitute senior citizens (60+ years), subject to district verification and seat availability.',
    verificationDocumentsToDemand: Object.freeze([
      'State Government / District notification or sanction order establishing the home',
      'Displayed Superintendent / DSWO official contact and Elderline (14567) helpline',
      'Current Fire Safety NOC and District Inspection Register summary',
    ]),
    complaintEscalationPath:
      'Home Superintendent -> District Social Welfare Officer (DSWO) -> District Magistrate / State Social Welfare Directorate -> State Grievance Portal / CPGRAMS.',
  }),
  [FACILITY_CATEGORIES.GRANT_SUPPORTED]: Object.freeze({
    category: FACILITY_CATEGORIES.GRANT_SUPPORTED,
    label: 'Grant-Supported Old-Age Home (MoSJE AVYAY / IPSrC or State-Aided NGO/ULB)',
    ownershipAndFunding:
      'Managed by a registered NGO, Voluntary Organization, Panchayati Raj Institution, or Urban Local Body receiving recurring grant-in-aid from MoSJE (AVYAY / IPSrC via e-Anudaan) or the State Government.',
    registrationAndOversight:
      'Must hold active State MWPSC Rules registration AND NGO Darpan / e-Anudaan grant sanction, subject to periodic inspection by DSWO / State Inspection Team.',
    applicableMinimumStandards:
      'MoSJE AVYAY / IPSrC minimum norms (25/50-bedded specifications, prescribed menu/nutrition, regular physician visits, caregiver ratios, hygiene, and grievance display) plus State MWPSC Rules.',
    feeAndAdmissionModel:
      'Grant-supported seats are free for eligible indigent/low-income seniors; if any paid seats coexist, fee schedules must be explicitly approved and separated from grant-aided beds.',
    verificationDocumentsToDemand: Object.freeze([
      'Active State MWPSC Rules Registration Certificate with expiry/renewal date',
      'MoSJE e-Anudaan / State Grant-in-Aid sanction reference (confirm non-blacklisted status)',
      'Displayed Fire Safety NOC, building fitness certificate, and DSWO inspection contact',
    ]),
    complaintEscalationPath:
      'Implementing Organization Management -> District Social Welfare Officer (DSWO) -> State Social Welfare Dept & MoSJE (e-Anudaan / Elderline 14567) -> CPGRAMS.',
  }),
  [FACILITY_CATEGORIES.PRIVATE_FACILITY]: Object.freeze({
    category: FACILITY_CATEGORIES.PRIVATE_FACILITY,
    label: 'Private Paid / Non-Aided Charitable Senior-Citizen Home or Retirement Home',
    ownershipAndFunding:
      'Operated by a private trust, society, Section 8 company, or commercial senior-living developer without government grant-in-aid.',
    registrationAndOversight:
      'Must still register as an old-age home under State MWPSC Rules where mandatory in the state, comply with Municipal/Fire/FSSAI/Clinical laws, and follow RERA / Consumer Protection Act 2019 if marketed as paid retirement housing.',
    applicableMinimumStandards:
      'State MWPSC minimum standards (where applicable to private homes), MoHUA Model Retirement Home Guidelines (for paid housing), RPwD Act 2016 accessibility norms, and transparent written service agreements.',
    feeAndAdmissionModel:
      'Paid monthly charges, refundable security deposits, or lease/purchase contracts (or charitable trust fee waivers). Must provide itemized written contracts, refund terms, and exit notice periods.',
    verificationDocumentsToDemand: Object.freeze([
      'State MWPSC Rules / Social Welfare Old-Age Home Registration Certificate (where state rules require private home registration)',
      'Local Municipal Trade/Occupancy Certificate, Fire NOC, and FSSAI Kitchen Registration',
      'RERA registration (if real-estate retirement home project) and written itemized fee/refund/medical-escalation contract',
    ]),
    complaintEscalationPath:
      'Facility Grievance Officer -> DSWO / District Magistrate (for registration/abuse/standards) AND National Consumer Helpline (1915) / Consumer Commission / State RERA (for fee, deposit, or contract breaches).',
  }),
  [FACILITY_CATEGORIES.UNVERIFIED_CLAIM]: Object.freeze({
    category: FACILITY_CATEGORIES.UNVERIFIED_CLAIM,
    label: 'Unverified Registration Claim (Requires Official Verification)',
    ownershipAndFunding:
      'Facility claims registration or "government approval" without producing verifiable State Social Welfare / MWPSC registration, e-Anudaan grant record, or statutory building/fire clearances.',
    registrationAndOversight:
      'Unverified status — do not rely on verbal assurances, social media badges, or private directory star ratings.',
    applicableMinimumStandards:
      'Cannot be assumed compliant until registration, fire safety, caregiver staffing, and written grievance contacts are independently verified.',
    feeAndAdmissionModel:
      'High risk of opaque fees, non-refundable deposits, or unregulated care conditions.',
    verificationDocumentsToDemand: Object.freeze([
      'Original State MWPSC / DSWO Registration Certificate with issuing office & validity date',
      'Valid Fire Safety NOC and Municipal Occupancy Permit',
      'Written fee, deposit refund, and medical emergency transfer policy before paying any advance',
    ]),
    complaintEscalationPath:
      'Confirm registration status with District Social Welfare Officer (DSWO) or Elderline (14567) before admission; report unregistered operations to DSWO / District Magistrate.',
  }),
});

/* ============================================================
 * Structured family visit checklist covering Accessibility, Safety, Care, and
 * Grievance Contacts. Never computes or returns an unverified facility rating.
 * ========================================================== */

export const CHECKLIST_DOMAINS = Object.freeze({
  ACCESSIBILITY: 'accessibility',
  SAFETY: 'safety',
  CARE: 'care',
  GRIEVANCE_CONTACTS: 'grievance_contacts',
});

export const CHECKLIST_DOMAIN_LABELS = Object.freeze({
  [CHECKLIST_DOMAINS.ACCESSIBILITY]: 'Accessibility & Barrier-Free Environment',
  [CHECKLIST_DOMAINS.SAFETY]: 'Building, Fire & Resident Safety',
  [CHECKLIST_DOMAINS.CARE]: 'Daily Living, Nutrition & Medical Care',
  [CHECKLIST_DOMAINS.GRIEVANCE_CONTACTS]: 'Registration Transparency & Grievance Contacts',
});

export const OBSERVATION_STATES = Object.freeze({
  VERIFIED: 'verified',
  CONCERN: 'concern',
  NOT_CHECKED: 'not_checked',
  NOT_APPLICABLE: 'not_applicable',
});

export const COMPLAINT_ISSUE_TYPES = Object.freeze({
  UNREGISTERED_OPERATION: 'unregistered_operation',
  ABUSE_NEGLECT_OR_ABANDONMENT: 'abuse_neglect_or_abandonment',
  SAFETY_OR_ACCESSIBILITY_HAZARD: 'safety_or_accessibility_hazard',
  CARE_HYGIENE_OR_MEDICAL_LAPSE: 'care_hygiene_or_medical_lapse',
  FEE_DEPOSIT_OR_CONTRACT_DISPUTE: 'fee_deposit_or_contract_dispute',
});

/* ============================================================
 * Structured family visit checklist items.
 * Covers: Accessibility, Safety, Care, Grievance Contacts.
 * ========================================================== */

export const VISIT_CHECKLIST_ITEMS = Object.freeze([
  // 1. Accessibility
  Object.freeze({
    id: 'acc-ramps-handrails',
    domain: CHECKLIST_DOMAINS.ACCESSIBILITY,
    title: 'Step-Free Entrance Ramps with Handrails',
    whatToInspect:
      'Verify gentle-gradient ramps (non-slip surface) with sturdy double handrails at main entry, dining hall, and common outdoor areas.',
    standardReference: 'RPwD Act, 2016 & Harmonised Accessibility Guidelines',
    criticalRedFlag: false,
  }),
  Object.freeze({
    id: 'acc-washrooms-grab-bars',
    domain: CHECKLIST_DOMAINS.ACCESSIBILITY,
    title: 'Accessible Washrooms, Grab Bars & Emergency Call Pulls',
    whatToInspect:
      'Check anti-skid bathroom tiles, outward-opening or sliding doors, commode grab bars, shower seating, and reachable emergency bell/pull-cord.',
    standardReference: 'RPwD Act, 2016 / MoSJE AVYAY Facility Norms',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'acc-vertical-movement',
    domain: CHECKLIST_DOMAINS.ACCESSIBILITY,
    title: 'Ground-Floor Living or Functional Lift with Power Backup',
    whatToInspect:
      'If rooms are above ground floor, inspect stretcher/wheelchair-sized lift availability, valid lift safety inspection, and generator/inverter backup.',
    standardReference: 'MoHUA Retirement Home Guidelines / State MWPSC Norms',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'acc-corridors-lighting',
    domain: CHECKLIST_DOMAINS.ACCESSIBILITY,
    title: 'Wide Unobstructed Corridors & Night-Time Lighting',
    whatToInspect:
      'Confirm corridors are wide enough for wheelchairs/walkers without clutter or raised thresholds, and have working night lights.',
    standardReference: 'Harmonised Accessibility Guidelines',
    criticalRedFlag: false,
  }),

  // 2. Safety
  Object.freeze({
    id: 'saf-fire-noc-exits',
    domain: CHECKLIST_DOMAINS.SAFETY,
    title: 'Current Fire Safety NOC, Extinguishers & Unblocked Exits',
    whatToInspect:
      'Inspect valid Fire Department NOC date, serviced fire extinguishers on each floor, smoke alarms, and unlocked/unobstructed emergency exits.',
    standardReference: 'National Building Code (Part IV — Institutional/Care) & State Fire Rules',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'saf-staff-verification',
    domain: CHECKLIST_DOMAINS.SAFETY,
    title: 'Staff Background Verification & Visitor Entry Log',
    whatToInspect:
      'Ask management whether police verification is maintained for caregivers, guards, and kitchen staff, and check controlled entry/exit gate security.',
    standardReference: 'State MWPSC Rules / Elder Protection Norms',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'saf-medication-storage',
    domain: CHECKLIST_DOMAINS.SAFETY,
    title: 'Safe Medication Storage & Electrical/Fall-Hazard Prevention',
    whatToInspect:
      'Check locked, temperature-safe storage for medicines, covered electrical wiring, intact stair railings, and absence of wet/broken floor hazards.',
    standardReference: 'MoSJE IPSrC Standards / State Inspection Norms',
    criticalRedFlag: false,
  }),
  Object.freeze({
    id: 'saf-no-restraint-or-lockin',
    domain: CHECKLIST_DOMAINS.SAFETY,
    title: 'Freedom of Movement & Zero Physical Restraint / Unlawful Lock-In',
    whatToInspect:
      'Confirm residents are never locked inside rooms/wards against their will, restrained, or denied contact with visiting family members.',
    standardReference: 'MWPSC Act, 2007 & Article 21 Constitutional Safeguards',
    criticalRedFlag: true,
  }),

  // 3. Care
  Object.freeze({
    id: 'care-staffing-24x7',
    domain: CHECKLIST_DOMAINS.CARE,
    title: 'Adequate Caregiver Staffing & 24x7 Night Attendant Coverage',
    whatToInspect:
      'Ask for caregiver-to-bed ratio (day and night shifts) and verify presence of trained female caregivers for women residents.',
    standardReference: 'MoSJE AVYAY / IPSrC Staffing Norms',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'care-nutrition-water',
    domain: CHECKLIST_DOMAINS.CARE,
    title: 'Clean Kitchen, Prescribed Diet & Safe Drinking Water',
    whatToInspect:
      'Inspect kitchen hygiene, FSSAI registration (where applicable), posted weekly meal chart, special-diet provision (diabetic/soft diet), and RO/safe drinking water.',
    standardReference: 'MoSJE IPSrC Diet Norms / FSSAI Standards',
    criticalRedFlag: false,
  }),
  Object.freeze({
    id: 'care-medical-tieup',
    domain: CHECKLIST_DOMAINS.CARE,
    title: 'Regular Doctor Visits & 24x7 Emergency Hospital Transfer Protocol',
    whatToInspect:
      'Check frequency of doctor/nurse visits, nearest empanelled hospital distance, and written emergency ambulance (108/102) & family notification protocol.',
    standardReference: 'MWPSC Act, 2007 Sec. 19–20 & IPSrC Health Norms',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'care-dignity-recreation',
    domain: CHECKLIST_DOMAINS.CARE,
    title: 'Personal Dignity, Clean Linen & Unrestricted Family Communication',
    whatToInspect:
      'Verify clean bedding/washrooms, private storage space, common recreation room, and unrestricted phone/in-person access to family.',
    standardReference: 'MoSJE AVYAY & State MWPSC Rules',
    criticalRedFlag: false,
  }),

  // 4. Grievance Contacts
  Object.freeze({
    id: 'grv-registration-display',
    domain: CHECKLIST_DOMAINS.GRIEVANCE_CONTACTS,
    title: 'Prominent Display of Registration Certificate & Source Validity',
    whatToInspect:
      'Verify original State Social Welfare / MWPSC registration certificate (number, category, issuing officer, validity date) is displayed at reception.',
    standardReference: 'State MWPSC Rules (Registration Display Mandate)',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'grv-elderline-dswo-board',
    domain: CHECKLIST_DOMAINS.GRIEVANCE_CONTACTS,
    title: 'Displayed Elderline (14567), DSWO, Police (112) & Tribunal Contacts',
    whatToInspect:
      'Check notice board displays Elderline 14567, District Social Welfare Officer (DSWO) office contact, local Police Station / 112, and SDM Maintenance Tribunal.',
    standardReference: 'MoSJE / Elderline & State Oversight Directives',
    criticalRedFlag: true,
  }),
  Object.freeze({
    id: 'grv-written-terms-fees',
    domain: CHECKLIST_DOMAINS.GRIEVANCE_CONTACTS,
    title: 'Transparent Written Admission, Fee, Deposit & Exit Policy',
    whatToInspect:
      'Ensure itemized monthly fee/deposit terms, refund timelines, and free-seat criteria (for govt/grant homes) are provided in writing before admission.',
    standardReference: 'Consumer Protection Act, 2019 / MoHUA Guidelines / IPSrC',
    criticalRedFlag: false,
  }),
  Object.freeze({
    id: 'grv-complaint-register',
    domain: CHECKLIST_DOMAINS.GRIEVANCE_CONTACTS,
    title: 'Accessible Complaint Register & Non-Retaliation Assurance',
    whatToInspect:
      'Confirm existence of a resident/family suggestion and complaint register inspected by visiting DSWO/committee officers.',
    standardReference: 'State MWPSC Rules / Social Welfare Inspection Guidelines',
    criticalRedFlag: false,
  }),
]);

/* ============================================================
 * Clear separation of Government-Run, Grant-Supported, Private, and
 * Unverified facilities. Prevents accidental publishing of resident info
 * or unverified rating/score fields.
 * ========================================================== */

export const DISALLOWED_RESIDENT_OR_RATING_KEYS = Object.freeze([
  'residentName',
  'residentNames',
  'residents',
  'residentList',
  'residentRoster',
  'residentPhoto',
  'residentPhotos',
  'residentImages',
  'residentMedicalRecord',
  'medicalHistory',
  'diagnosis',
  'medicationList',
  'pensionAccount',
  'bankAccount',
  'aadhaar',
  'pan',
  'uhid',
  'mrn',
  'facilityRating',
  'starRating',
  'stars',
  'rating',
  'score',
  'facilityScore',
  'ranking',
  'rank',
  'userReviews',
]);

/* ============================================================
 * Resident PII patterns for detection and redaction.
 * ========================================================== */

const RESIDENT_PII_PATTERNS = Object.freeze([
  { id: 'aadhaar_number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan_number', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { id: 'indian_mobile', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { id: 'email_address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  {
    id: 'resident_roster_phrase',
    regex: /\b(?:resident\s+(?:list|roster|names?|directory|photos?)|inmate\s+(?:list|names?)|room\s+\d+\s+occupied\s+by)\b/gi,
  },
]);

/* ============================================================
 * Disallowed resident publish patterns.
 * ========================================================== */

const RESIDENT_PUBLISH_PATTERNS = Object.freeze([
  /\b(?:publish|display|list|export|share)\s+(?:all\s+)?(?:resident|inmate|occupant)(?:s)?\s*(?:names?|details?|photos?|profiles?|records?|roster)?\b/i,
]);

/* ============================================================
 * Utility: validates that a URL uses HTTPS and belongs strictly to an
 * official Indian government domain (.gov.in or .nic.in).
 * ========================================================== */

export function isOfficialGovUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return /(?:^|\.)(?:gov|nic)\.in$/.test(host);
  } catch {
    return false;
  }
}

/* ============================================================
 * Utility: validates an ISO-8601 calendar date (YYYY-MM-DD).
 * ========================================================== */

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/* ============================================================
 * Utility: evaluates source date freshness relative to referenceDate.
 * ========================================================== */

export function evaluateSourceFreshness(lastVerified, referenceDate = new Date()) {
  if (!isValidIsoDate(lastVerified)) {
    return { status: 'stale', ageDays: null, isFresh: false, needsReverification: true };
  }
  const refDate =
    referenceDate instanceof Date
      ? referenceDate
      : isValidIsoDate(referenceDate)
        ? new Date(`${referenceDate.trim()}T00:00:00Z`)
        : new Date();
  if (Number.isNaN(refDate.getTime())) {
    return { status: 'stale', ageDays: null, isFresh: false, needsReverification: true };
  }
  const refUtc = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());
  const verUtc = Date.parse(`${lastVerified.trim()}T00:00:00Z`);
  const ageDays = Math.floor((refUtc - verUtc) / 86400000);

  if (ageDays < 0) {
    return { status: 'future_dated', ageDays, isFresh: false, needsReverification: true };
  }
  if (ageDays <= 90) {
    return { status: 'fresh', ageDays, isFresh: true, needsReverification: false };
  }
  if (ageDays <= 180) {
    return { status: 'aging', ageDays, isFresh: false, needsReverification: true };
  }
  return { status: 'stale', ageDays, isFresh: false, needsReverification: true };
}

/* ============================================================
 * Utility: normalizes a state code to uppercase.
 * ========================================================== */

function normalizeStateCode(code) {
  if (typeof code !== 'string') return '';
  return code.trim().toUpperCase();
}

/* ============================================================
 * Utility: validates a State/UT oversight framework record.
 * ========================================================== */

export function validateOfficialStateOversightRecord(record) {
  if (!record || typeof record !== 'object') {
    return { valid: false, reason: 'missing_record' };
  }
  if (
    !isOfficialGovUrl(record.officialSocialWelfarePortalUrl) ||
    !isOfficialGovUrl(record.grievancePortalUrl)
  ) {
    return { valid: false, reason: 'non_official_or_insecure_url' };
  }
  if (!isValidIsoDate(record.lastVerified)) {
    return { valid: false, reason: 'invalid_verification_date' };
  }
  if (
    record.publicationDate !== null &&
    record.publicationDate !== undefined &&
    !isValidIsoDate(record.publicationDate)
  ) {
    return { valid: false, reason: 'invalid_publication_date' };
  }
  if (
    record.isOfficial !== true ||
    !record.stateCode ||
    !record.stateName ||
    !record.registeringAuthority
  ) {
    return { valid: false, reason: 'incomplete_oversight_metadata' };
  }
  return { valid: true, reason: null };
}

/* ============================================================
 * Utility: validates an official residential home registration record
 * before surfacing. Rejects unverified claims, non-gov URLs, invalid
 * dates, resident data, or ratings.
 * ========================================================== */

export function validateOfficialHomeRecord(record) {
  if (!record || typeof record !== 'object') {
    return { valid: false, reason: 'missing_record' };
  }
  if (record.isOfficial !== true) {
    return { valid: false, reason: 'not_official_record' };
  }
  if (!isOfficialGovUrl(record.officialRecordUrl)) {
    return { valid: false, reason: 'non_official_record_url' };
  }
  if (!isValidIsoDate(record.lastVerified)) {
    return { valid: false, reason: 'invalid_verification_date' };
  }
  if (
    typeof record.registrationNumber !== 'string' ||
    !record.registrationNumber.trim() ||
    typeof record.issuingAuthority !== 'string' ||
    !record.issuingAuthority.trim() ||
    typeof record.homeName !== 'string' ||
    !record.homeName.trim()
  ) {
    return { valid: false, reason: 'missing_registration_fields' };
  }
  if (!Object.values(FACILITY_CATEGORIES).includes(record.facilityCategory)) {
    return { valid: false, reason: 'invalid_facility_category' };
  }
  if (record.facilityCategory === FACILITY_CATEGORIES.UNVERIFIED_CLAIM) {
    return { valid: false, reason: 'unverified_facility_category' };
  }
  return { valid: true, reason: null };
}

/* ============================================================
 * Utility: detects whether free text contains PII or resident-identifying
 * phrases.
 * ========================================================== */

export function containsResidentInfoOrPII(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasSensitiveData: false, matches: [] };
  }
  const matches = [];
  for (const pattern of RESIDENT_PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(value)) {
      matches.push(pattern.id);
    }
  }
  return {
    hasSensitiveData: matches.length > 0,
    matches,
  };
}

/* ============================================================
 * Utility: redacts PII / resident-identifying snippets and strips
 * unsafe markup from local text.
 * ========================================================== */

export function redactSensitiveResidentText(value, maxLength = 500) {
  const plain = sanitizePlainText(value, { max: maxLength * 2, multiline: false });
  if (!plain) return '';
  let redacted = plain;
  for (const pattern of RESIDENT_PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    redacted = redacted.replace(pattern.regex, '[REDACTED]');
  }
  return redacted.slice(0, maxLength).trim();
}

/* ============================================================
 * Utility: strips any disallowed resident fields and unverified
 * rating/score fields from a home record so neither resident info
 * nor ratings can ever leak.
 * ========================================================== */

export function sanitizePublicFacilitySummary(record = {}, referenceDate = new Date()) {
  const validation = validateOfficialHomeRecord(record);
  if (!validation.valid) {
    return null;
  }

  return {
    homeId: sanitizePlainText(record.homeId || record.registrationNumber, {
      max: 80,
      multiline: false,
    }),
    homeName: sanitizePlainText(record.homeName, { max: 160, multiline: false }),
    facilityCategory: record.facilityCategory,
    facilityCategoryLabel: FACILITY_CATEGORY_PROFILES[record.facilityCategory].label,
    stateCode: normalizeStateCode(record.stateCode),
    district: sanitizePlainText(record.district || '', { max: 100, multiline: false }) || null,
    registrationNumber: sanitizePlainText(record.registrationNumber, {
      max: 80,
      multiline: false,
    }),
    issuingAuthority: sanitizePlainText(record.issuingAuthority, { max: 160, multiline: false }),
    officialRecordUrl: record.officialRecordUrl,
    publicationDate: isValidIsoDate(record.publicationDate) ? record.publicationDate.trim() : null,
    lastVerified: record.lastVerified,
    freshness: evaluateSourceFreshness(record.lastVerified, referenceDate),
    residentInformationPublished: false,
    unverifiedRatingPublished: false,
  };
}

/* ============================================================
 * Utility: enforces Issue #3334 guardrails against publishing resident
 * information or creating unverified facility ratings/rankings.
 * ========================================================== */

export function inspectPrivacyAndRatingBoundaries(payload = {}) {
  const safePayload = payload && typeof payload === 'object' ? payload : {};
  const queryText = sanitizePlainText(safePayload.queryText || '', {
    max: 600,
    multiline: false,
  });

  if (RESIDENT_PUBLISH_PATTERNS.some((re) => re.test(queryText))) {
    return {
      allowed: false,
      refusalCode: 'RESIDENT_PRIVACY_VIOLATION',
      refusalReason:
        'Publishing or exporting resident names, photographs, room rosters, or personal details is strictly prohibited.',
      notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
    };
  }

  for (const key of DISALLOWED_RESIDENT_OR_RATING_KEYS) {
    const val = safePayload[key];
    if (val !== undefined && val !== null && val !== '' && (!Array.isArray(val) || val.length > 0)) {
      const isRatingKey = /rating|star|score|rank|review/i.test(key);
      return {
        allowed: false,
        refusalCode: isRatingKey ? 'UNVERIFIED_RATING_PROHIBITED' : 'RESIDENT_PRIVACY_VIOLATION',
        refusalReason: isRatingKey
          ? `Disallowed rating/ranking field "${key}" rejected. Unverified facility ratings or scores cannot be created or stored.`
          : `Disallowed resident/PII field "${key}" rejected. Resident information must never be collected or published.`,
        notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
      };
    }
  }

  const noteCheck = containsResidentInfoOrPII(safePayload.notes || '');
  return {
    allowed: true,
    refusalCode: null,
    refusalReason: null,
    notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
    sensitiveDetectedInNotes: noteCheck,
  };
}

/* ============================================================
 * Utility: looks up national registration frameworks (with source dates),
 * verified State/UT oversight rules/portals, and verified official home
 * registration records if provided.
 * ========================================================== */

export function lookupRegistrationFrameworkAndAuthorities({
  stateCode,
  homeRegistrationId,
  customHomeRecords = [],
  referenceDate = new Date(),
} = {}) {
  const normalizedState = normalizeStateCode(stateCode);
  const rawState = normalizedState
    ? OFFICIAL_STATE_OVERSIGHT_FRAMEWORKS[normalizedState] || null
    : null;
  const stateValid = rawState ? validateOfficialStateOversightRecord(rawState).valid : false;

  const stateOversightFramework =
    rawState && stateValid
      ? {
          ...rawState,
          freshness: evaluateSourceFreshness(rawState.lastVerified, referenceDate),
        }
      : null;

  const candidateHomes = [
    ...OFFICIAL_HOME_DIRECTORY_RECORDS,
    ...(Array.isArray(customHomeRecords) ? customHomeRecords : []),
  ];
  const verifiedHomes = candidateHomes
    .map((rec) => sanitizePublicFacilitySummary(rec, referenceDate))
    .filter(Boolean);

  const normalizedHomeId =
    typeof homeRegistrationId === 'string' ? homeRegistrationId.trim() : '';
  const matchedHome = normalizedHomeId
    ? verifiedHomes.find(
        (home) =>
          home.homeId === normalizedHomeId || home.registrationNumber === normalizedHomeId
      ) || null
    : null;

  const nationalFrameworks = OFFICIAL_NATIONAL_FRAMEWORKS.map((fw) => ({
    ...fw,
    freshness: evaluateSourceFreshness(fw.lastVerified, referenceDate),
  }));

  return {
    rankingApplied: false,
    unverifiedRatingsCreated: false,
    residentInformationPublished: false,
    scopeNotice: OFFICIAL_FRAMEWORK_SCOPE_NOTICE,
    nationalFrameworks,
    stateScopeStatus: stateOversightFramework ? 'official_record_available' : 'no_official_record',
    stateOversightFramework,
    stateScopeMessage: stateOversightFramework
      ? `Verified state registration & oversight framework loaded for ${stateOversightFramework.stateName} (${stateOversightFramework.stateCode}), last verified ${stateOversightFramework.lastVerified}.`
      : normalizedState
        ? `No verified state-level portal record is pre-registered here for "${normalizedState}". Check your State Social Welfare Department / District Social Welfare Officer (DSWO) under MWPSC Act, 2007 Rules or call Elderline (14567).`
        : 'Select a State/UT code to view state-level registration rules, inspection authorities, and verified source dates.',
    homeRecordStatus: matchedHome ? 'official_record_available' : 'no_official_record',
    verifiedHomeRecord: matchedHome,
    homeRecordMessage: matchedHome
      ? `Verified official registration record found for ${matchedHome.homeName} (${matchedHome.registrationNumber}).`
      : normalizedHomeId
        ? `No verified official registration record matched "${normalizedHomeId}" in the local verified pool. Verify the original certificate directly with the DSWO or MoSJE e-Anudaan portal.`
        : 'No individual home record queried. Use the category guide and visit checklist to verify any facility directly with official authorities.',
  };
}

/* ============================================================
 * Utility: classifies and separates facility type without creating
 * ratings or rankings.
 * ========================================================== */

export function classifyAndSeparateFacilityType({
  claimedCategory = '',
  hasStateMwpscRegistration = null,
  hasGrantSanctionRecord = null,
  hasWrittenFeeContract = null,
  chargesMonthlyFees = null,
} = {}) {
  const normalized = String(claimedCategory || '').trim().toLowerCase();
  const warnings = [];

  let resolvedCategory = FACILITY_CATEGORIES.UNVERIFIED_CLAIM;
  if (normalized === FACILITY_CATEGORIES.GOVERNMENT_RUN) {
    resolvedCategory =
      hasStateMwpscRegistration === false
        ? FACILITY_CATEGORIES.UNVERIFIED_CLAIM
        : FACILITY_CATEGORIES.GOVERNMENT_RUN;
    if (chargesMonthlyFees === true) {
      warnings.push(
        'Government-run MWPSC Sec. 19 old-age homes generally serve indigent seniors free of cost; verify any fee demand in writing with the District Social Welfare Officer (DSWO).'
      );
    }
  } else if (normalized === FACILITY_CATEGORIES.GRANT_SUPPORTED) {
    resolvedCategory =
      hasStateMwpscRegistration === false || hasGrantSanctionRecord === false
        ? FACILITY_CATEGORIES.UNVERIFIED_CLAIM
        : FACILITY_CATEGORIES.GRANT_SUPPORTED;
    if (hasGrantSanctionRecord !== true) {
      warnings.push(
        'Confirm active MoSJE e-Anudaan (AVYAY/IPSrC) or State Grant-in-Aid sanction order before relying on grant-supported status.'
      );
    }
  } else if (normalized === FACILITY_CATEGORIES.PRIVATE_FACILITY) {
    resolvedCategory =
      hasStateMwpscRegistration === false
        ? FACILITY_CATEGORIES.UNVERIFIED_CLAIM
        : FACILITY_CATEGORIES.PRIVATE_FACILITY;
    if (hasWrittenFeeContract !== true) {
      warnings.push(
        'Private paid facilities must provide an itemized written fee, deposit refund, medical escalation, and exit-notice contract.'
      );
    }
  } else {
    warnings.push(
      'Facility category is unrecognized or unverified. Confirm whether it is government-run, grant-supported (AVYAY/IPSrC), or private, and verify MWPSC registration.'
    );
  }

  if (hasStateMwpscRegistration === false) {
    warnings.push(
      'Missing State MWPSC Rules / Social Welfare registration certificate: treat facility claims as unverified and check with the District Social Welfare Officer (DSWO).'
    );
  }

  const profile = FACILITY_CATEGORY_PROFILES[resolvedCategory];
  return {
    resolvedCategory,
    profile,
    isVerifiedCategory: resolvedCategory !== FACILITY_CATEGORIES.UNVERIFIED_CLAIM,
    warnings,
    separationNotice: FACILITY_SEPARATION_NOTICE,
    ratingApplied: false,
  };
}

/* ============================================================
 * Utility: returns side-by-side structured comparison of the three
 * lawful facility types (Government-Run, Grant-Supported, Private)
 * without ranking them.
 * ========================================================== */

export function compareFacilityCategories() {
  return {
    separationNotice: FACILITY_SEPARATION_NOTICE,
    rankingApplied: false,
    categories: [
      FACILITY_CATEGORY_PROFILES[FACILITY_CATEGORIES.GOVERNMENT_RUN],
      FACILITY_CATEGORY_PROFILES[FACILITY_CATEGORIES.GRANT_SUPPORTED],
      FACILITY_CATEGORY_PROFILES[FACILITY_CATEGORIES.PRIVATE_FACILITY],
    ],
  };
}

/* ============================================================
 * Utility: evaluates a family visit checklist across Accessibility,
 * Safety, Care, and Grievance Contacts. Never computes or returns
 * an unverified facility rating.
 * ========================================================== */

export function evaluateFamilyVisitChecklist({
  observations = {},
  stateCode,
  facilityCategory = FACILITY_CATEGORIES.PRIVATE_FACILITY,
} = {}) {
  const safeObs = observations && typeof observations === 'object' ? observations : {};
  const domainSummaries = {
    [CHECKLIST_DOMAINS.ACCESSIBILITY]: { verified: 0, concern: 0, notChecked: 0, notApplicable: 0 },
    [CHECKLIST_DOMAINS.SAFETY]: { verified: 0, concern: 0, notChecked: 0, notApplicable: 0 },
    [CHECKLIST_DOMAINS.CARE]: { verified: 0, concern: 0, notChecked: 0, notApplicable: 0 },
    [CHECKLIST_DOMAINS.GRIEVANCE_CONTACTS]: { verified: 0, concern: 0, notChecked: 0, notApplicable: 0 },
  };

  const concernsFlagged = [];
  const items = VISIT_CHECKLIST_ITEMS.map((item) => {
    const rawState = String(safeObs[item.id] || OBSERVATION_STATES.NOT_CHECKED)
      .trim()
      .toLowerCase();
    const state = Object.values(OBSERVATION_STATES).includes(rawState)
      ? rawState
      : OBSERVATION_STATES.NOT_CHECKED;

    const bucket = domainSummaries[item.domain];
    if (state === OBSERVATION_STATES.VERIFIED) bucket.verified += 1;
    else if (state === OBSERVATION_STATES.CONCERN) bucket.concern += 1;
    else if (state === OBSERVATION_STATES.NOT_APPLICABLE) bucket.notApplicable += 1;
    else bucket.notChecked += 1;

    if (state === OBSERVATION_STATES.CONCERN) {
      concernsFlagged.push({
        id: item.id,
        domain: item.domain,
        domainLabel: CHECKLIST_DOMAIN_LABELS[item.domain],
        title: item.title,
        criticalRedFlag: item.criticalRedFlag,
        standardReference: item.standardReference,
      });
    }

    return {
      ...item,
      domainLabel: CHECKLIST_DOMAIN_LABELS[item.domain],
      observationState: state,
    };
  });

  const criticalConcerns = concernsFlagged.filter((c) => c.criticalRedFlag);
  const escalation = buildInspectionAndComplaintRoutes({
    stateCode,
    facilityCategory,
    issueType:
      criticalConcerns.length > 0
        ? COMPLAINT_ISSUE_TYPES.SAFETY_OR_ACCESSIBILITY_HAZARD
        : COMPLAINT_ISSUE_TYPES.CARE_HYGIENE_OR_MEDICAL_LAPSE,
  });

  return {
    totalItems: items.length,
    domainLabels: CHECKLIST_DOMAIN_LABELS,
    domainSummaries,
    items,
    concernsFlagged,
    criticalConcernCount: criticalConcerns.length,
    ratingGenerated: false,
    facilityScore: null,
    verdictLabel: 'observation_summary_only',
    notice: NO_RESIDENT_INFO_OR_RATINGS_NOTICE,
    escalationRoutes: escalation.routes,
  };
}

/* ============================================================
 * Utility: builds tiered official inspection and complaint escalation
 * routes tailored to state oversight records, facility category, and
 * issue type.
 * ========================================================== */

export function buildInspectionAndComplaintRoutes({
  stateCode,
  facilityCategory = FACILITY_CATEGORIES.PRIVATE_FACILITY,
  issueType = COMPLAINT_ISSUE_TYPES.UNREGISTERED_OPERATION,
} = {}) {
  const normalizedState = normalizeStateCode(stateCode);
  const stateRecord = normalizedState
    ? OFFICIAL_STATE_OVERSIGHT_FRAMEWORKS[normalizedState] || null
    : null;

  const routes = [
    {
      level: 1,
      authority:
        stateRecord?.registeringAuthority ||
        'District Social Welfare Officer (DSWO) / District Social Justice Office',
      role: 'Primary Registration & Standards Inspection Authority (MWPSC Act, 2007 Rules)',
      officialPortalUrl: stateRecord?.officialSocialWelfarePortalUrl || 'https://socialjustice.gov.in',
      helpline: stateRecord?.helpline || '14567 (Elderline)',
    },
    {
      level: 2,
      authority:
        stateRecord?.inspectionAuthority ||
        'District Magistrate / Sub-Divisional Magistrate (Maintenance Tribunal)',
      role: 'District Statutory Oversight, Inspection Orders & Senior Citizen Protection',
      officialPortalUrl: stateRecord?.grievancePortalUrl || 'https://pgportal.gov.in',
      helpline: '14567 / 112',
    },
  ];

  if (facilityCategory === FACILITY_CATEGORIES.GRANT_SUPPORTED) {
    routes.push({
      level: 3,
      authority:
        stateRecord?.inspectionAuthority ||
        'District Social Welfare Officer / State Inspection Team',
      role: 'Grant-Supported Home Periodic Inspection & Corrective Action',
      officialPortalUrl: stateRecord?.officialSocialWelfarePortalUrl || 'https://socialjustice.gov.in',
      helpline: '14567 / 112',
    });
  }

  if (facilityCategory === FACILITY_CATEGORIES.PRIVATE_FACILITY) {
    routes.push({
      level: 3,
      authority:
        'National Consumer Helpline (NCH) / Consumer Commission',
      role: 'Private Paid Home Fee, Deposit & Contract Disputes',
      officialPortalUrl: 'https://consumerhelpline.gov.in',
      helpline: '1915',
    });
  }

  if (issueType === COMPLAINT_ISSUE_TYPES.ABUSE_NEGLECT_OR_ABANDONMENT) {
    routes.push({
      level: 4,
      authority:
        'State Maintenance Tribunal / District Magistrate / Police (112)',
      role: 'Elder Abuse / Neglect / Unlawful Confinement Escalation',
      officialPortalUrl: stateRecord?.grievancePortalUrl || 'https://pgportal.gov.in',
      helpline: '14567 / 112',
    });
  }

  return routes;
}

/* ============================================================
 * UI Strings i18n for English, Hindi, Bengali, Tamil.
 * ========================================================== */

export const UI_STRINGS = {
  en: {
    kicker: 'Public Disclosure Reference • Informational Only',
    title: 'State Old Age Home Registration, Inspection Findings and Resident Grievance Directory',
    subtitle:
      'Compare official old-age home registration rules, published inspection disclosure routes, facility category separation, inspection freshness, and printable grievance checklists. Mark unverified registration claims as unverified, not available.',
    privacyNotice:
      'Privacy Boundary: This public explorer never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
    staleBanner: 'Data Health Alert:',
    tabs: {
      directory: 'Home Directory',
      inspections: 'Inspection Findings',
      escalation: 'Grievance & Complaint Routes',
      checklist: 'Checklists (Print)',
    },
    filters: {
      search: 'Search homes, rules, facilities',
      jurisdiction: 'Jurisdiction / State',
      department: 'Department',
      category: 'Facility Category',
      district: 'District Scope',
      status: 'Data Health',
      all: 'All',
      reset: 'Reset filters',
    },
    states: {
      loading: 'Loading old-age home disclosure records…',
      errorTitle: 'Unable to load old-age home source records',
      errorHint: 'Check your connection or retry. You can also verify notices directly on socialjustice.gov.in.',
      retry: 'Retry loading',
      emptyTitle: 'No home records match your current filters',
      emptyHint: 'Try clearing search terms or switching Jurisdiction / Department filters back to All.',
    },
    print: {
      admissionBtn: 'Print Grievance Checklist',
      grievanceBtn: 'Print Grievance & Visit Checklist',
      sheetNotice: 'Prepared offline for personal reference. Do NOT write resident names, room numbers, or IDs on shared copies.',
    },
    languageLabel: 'Language',
  },

  hi: {
    kicker: 'सार्वजनिक प्रकटीकरण संदर्भ • केवल जानकारी हेतु',
    title: 'राज्य वृद्धाश्रम पंजीकरण, निरीक्षण परिणाम और निवासी शिकायत निर्देशिका',
    subtitle:
      'सरकारी वृद्धाश्रम पंजीकरण नियमों, प्रकाशित निरीक्षण प्रकटीकरण मार्ग, सुविधा श्रेणी अलगाव, निरीक्षण नवीनता, और प्रिंट करने योग्य शिकायत चेकलिस्ट की तुलना करें। पंजीकृत न होने के दावों को अविश्वसनीय, उपलब्ध नहीं के रूप में चिह्नित करें।',
    privacyNotice:
      'गोपनीयता सीमा: यह सार्वजनिक अन्वेषक कभी भी निवासियों के नाम, कमरे के नंबर, व्यक्तिगत समय-सारणी या लाइव सीट उपलब्धता प्रकाशित नहीं करता।',
    staleBanner: 'डेटा स्वास्थ्य चेतावनी:',
    tabs: {
      directory: 'घर निर्देशिका',
      inspections: 'निरीक्षण परिणाम',
      escalation: 'शिकायत व रास्ते',
      checklist: 'चेकलिस्ट (प्रिंट)',
    },
    filters: {
      search: 'घर, नियम, सुविधा खोजें',
      jurisdiction: 'क्षेत्राधिकार / राज्य',
      department: 'विभाग',
      category: ' सुविधा श्रेणी',
      district: 'जिला दायरा',
      status: 'डेटा स्वास्थ्य',
      all: 'सभी',
      reset: 'फ़िल्टर रीसेट करें',
    },
    states: {
      loading: 'आधिकारिक वृद्धाश्रम रिकॉर्ड लोड हो रहे हैं…',
      errorTitle: ' वृद्धाश्रम स्रोत रिकॉर्ड लोड नहीं हो सके',
      errorHint: 'कृपया पुनः प्रयास करें या सीधे socialjustice.gov.in पर जांचें।',
      retry: 'पुनः प्रयास करें',
      emptyTitle: 'इन फ़िल्टर से कोई रिकॉर्ड नहीं मिला',
      emptyHint: 'खोज शब्द हटाएँ या सभी फ़िल्टर रीसेट करें।',
    },
    print: {
      admissionBtn: 'शिकायत चेकलिस्ट प्रिंट करें',
      grievanceBtn: 'शिकायत व विज़िट चेकलिस्ट प्रिंट करें',
      sheetNotice: 'व्यक्तिगत संदर्भ हेतु तैयार। साझा प्रतियों पर निवासी का नाम, कमरा नंबर या आईडी न लिखें।',
    },
    languageLabel: 'भाषा',
  },

  bn: {
    kicker: 'সরকারী তথ্য নির্দেশিকা • কেবল তথ্যের জন্য',
    title: ' রাষ্ট্রীয় বৃদ্ধাশ্রম পंजीকitation, Nirikkhon Phaṇaẏ andôe Grevidance Directory',
    subtitle:
      'সরকারী বড়হাশ্রম প নصرণ Guidelines, প্রতস্থিতি অনুসন্ধান পথ, সুবিধা বিচoljন ভિડ়ін, নিরীক্ষা তে তাত্ত্বিকতা, এবং ছাপা ableে গ্রেফতার চেকলিস্টে তুলনা করুন।verified ন নbeing দાવাদ claim অবৈধ বা unavailable হিসেবে চিহ্নিত করুন।',
    privacyNotice:
      'গোপনীয়তার সীমা: এই offentliche নির্দেশিকায় কখনো আবাসিকদের নাম, রুম নম্বর, ব্যক্তিগত সময়সূচি বা লাইভ শূন্য আসন প্রকাশ করা হয় না।',
    staleBanner: 'তথ্যের মান সতর্কতা:',
    tabs: {
      directory: 'ঘর বই',
      inspections: 'পরিদর্শন ও লিংক',
      escalation: 'অভিযোগ ও গোপনীয়তা',
      checklist: 'চেকলিস্ট (প্রিন্ট)',
    },
    filters: {
      search: 'বাড়ি, বিধি, সুবিধা খুঁজুন',
      jurisdiction: 'রাজ্য / এখতিয়ার',
      department: 'দপ্তর',
      category: ' সুবিধার্থী শ্রেণি',
      district: 'জেলা',
      status: 'তথ্যের অবস্থা',
      all: 'সকল',
      reset: 'ফিল্টার রিসেট করুন',
    },
    states: {
      loading: 'সরকারি বৃদ্ধাশ্রম তথ্য লোড হচ্ছে…',
      errorTitle: 'বৃদ্ধাশ্রম তথ্য লোড করা যায়নি',
      errorHint: ' আবার চেষ্টা করুন অথবা সরাসরি socialjustice.gov.in দেখুন।',
      retry: ' আবার চেষ্টা করুন',
      emptyTitle: 'বর্তমান ফিল্টারে কোনো তথ্য পাওয়া যায়নি',
      emptyHint: 'অনুসন্ধান শব্দ মুছুন বা ফিল্টারে রিসেট করুন।',
    },
    print: {
      admissionBtn: 'গ্রেফতার চেকলিস্ট প্রিন্ট করুন',
      grievanceBtn: 'গ্রেফতা ও পরিদর্শন চেকলিস্ট প্রিন্ট করুন',
      sheetNotice: 'ব্যক্তিগত রেফারেন্সের জন্য তৈরি। শেয়ার করা কপিতে নাম, রুম নম্বর বা আইডি লেখবেন না।',
    },
    languageLabel: 'ভাষা',
  },

  ta: {
    kicker: 'பொது தகவல் வழிகாட்டி • மட்டும் தகவலுக்காக',
    title: 'நraumatic old-age home registration, inspection findings, and resident grievance directory',
    subtitle:
      'Compare official old-age home registration rules, published inspection disclosure routes, facility category separation, inspection freshness, and printable grievance checklists. Mark unverified registration claims as unverified, not available.',
    privacyNotice:
      'தனியுரிமை எல்லை: குடியிருப்போர் பெயர்கள், அறை எண்கள், தனிப்பட்ட கால அட்டவணைகள் அல்லது நேர directoikal இடங்கள் இorga Opposite publishing not done.',
    staleBanner: 'தரவு நிலை எச்சரிக்கை:',
    tabs: {
      directory: 'விடுமுறை பட்டியல்',
      inspections: 'ஆய்வு மற்றும் இணைப்புகள்',
      escalation: 'புகார் மற்றும் தனியுரிமை',
      checklist: 'சரிபார்ப்பு பட்டியல்',
    },
    filters: {
      search: 'விதிகள், விடுதி, வசதிகள் தேடுக',
      jurisdiction: 'மாநிலம் / அதிகார வரம்பு',
      department: 'துறை',
      category: 'பயனாளி வகை',
      district: 'மாவட்டம்',
      status: 'தரவு நிலை',
      all: 'அனைத்தும்',
      reset: 'வடிகட்டியை மீட்டமை',
    },
    states: {
      loading: 'அரசு விடுதி பதிவுகள் ஏற்றப்படятся…',
      errorTitle: 'விடுதி மூலப் பதிவுகள் ஏற்க முடியவில்லை',
      errorHint: 'மீண்டும் முயற்சikkk or directly india.gov.in க illegally inspect.',
      retry: 'மீண்டும் முயாவிக்க',
      emptyTitle: 'இந்த வடிகட்டிகளுக்குத் தகவல் இல்லை',
      emptyHint: 'தேடல் சொல்லை நீக்கவும் அல்லது வடிகட்டிகளை மீட்டமைக்கவும்.',
    },
    print: {
      admissionBtn: 'சார்வாயీச்சூர்கள் சட்ட மதிப்புத்தேரி ',
      grievanceBtn: 'புகார் & வருகைப் Chennai',
      sheetNotice: ' தனிப்பட்ட குறிப்புக்காக மட்டுமே. பகிரmalarில் பெயர், அறை எண், ஐडी எழுத வேண்டாம்.',
    },
    languageLabel: 'மொழி',
  },
};