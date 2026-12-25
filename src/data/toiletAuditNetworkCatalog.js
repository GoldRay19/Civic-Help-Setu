/**
 * Versioned Multi-State Catalog for the Public Toilet Availability,
 * Accessibility and Maintenance Audit Network (#4317).
 *
 * Provenance policy:
 *  - Only authoritative government / statutory / municipal portals are cited as source URLs.
 *  - Publication dates not verified from an inspected gazette/PDF are set to `null`
 *    with an explicit `publicationDateNote` instead of guessing.
 *  - Unsupported, missing, conflicting, and unverified details are explicitly marked.
 *  - Official requirements, explanatory tips, user observations, and maintainer notes
 *    are kept in strictly separate fields.
 *  - Zero personal identifiers (no staff names, personal phone numbers, or resident addresses).
 */

import {
  AUTHORITY_LEVELS,
  FIELD_DATA_STATUS,
  FRESHNESS_TIERS,
  RECORD_TYPES,
  SEARCH_CATEGORIES,
  TOILET_AUDIT_SCHEMA_VERSION,
  VERIFICATION_STATUS,
} from '../constants/toiletAuditNetwork.js';

export const TOILET_AUDIT_CATALOG_RECORDS = Object.freeze([
  // 1. CENTRAL — SBM-Urban 2.0 / Toilets 2.0 Framework
  {
    id: 'PTA-IN-MOHUA-001',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.ACCESSIBILITY_STANDARD,
    title: 'Swachh Bharat Mission (Urban) 2.0 — Public & Community Toilets Framework',
    plainLanguageTitle: 'National rules for clean, usable public toilets in cities',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdictionCode: 'IN-CENTRAL',
    jurisdiction: {
      scope: 'national',
      state: 'India (Central)',
      district: null,
      municipality: 'All Urban Local Bodies',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.CLEANLINESS,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'sbm', 'swachh bharat', 'mohua', 'toilets 2.0', 'public toilet', 'community toilet',
      '1969', 'swachhata', 'dirty toilet', 'no water', 'odf', 'urban sanitation',
    ],
    source: {
      title: 'Swachh Bharat Mission — Urban Official Portal (MoHUA)',
      issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
      jurisdiction: 'National (Urban Local Bodies)',
      url: 'https://sbmurban.org/',
      publicationDate: null,
      publicationDateNote: 'Exact gazette/PDF issue date of individual CT/PT advisories was not inspected; consult the latest operational guidelines PDF on sbmurban.org.',
      lastVerifiedDate: '2026-12-15',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.ACCESSIBILITY_STANDARD,
    procedure: 'Check the SBM-Urban portal for CT/PT O&M guidelines and Toilets 2.0 advisories; file city-level sanitation complaints through your municipality or the Swachhata-MoHUA app / helpline 1969.',
    eligibility: 'Applies to Urban Local Bodies implementing SBM-Urban 2.0. Individual residents, commuters, and visitors can use public toilets and raise hygiene complaints.',
    fees: 'National guidelines permit free or nominal user-fee models decided by each Urban Local Body. Exact fee per facility is not centrally fixed.',
    deadlines: 'Resolution timelines vary by local body and Swachhata-MoHUA category; do not assume a uniform national deadline without checking your ULB charter.',
    contactDestination: {
      label: 'Swachh Bharat Mission (Urban) / Helpline 1969',
      url: 'https://sbmurban.org/',
      helpline: '1969',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Public and community toilets funded/tracked under SBM-Urban 2.0 emphasise sustained operations, maintenance (O&M), running water, ventilation, lighting, and accessible design.',
      'Local urban bodies are responsible for routine upkeep, signage, user feedback capture, and defect resolution.',
    ],
    explanatoryTips: [
      'If a toilet advertises a QR feedback code or Swachhata sticker, check that it links to an official municipal domain before entering information.',
      'Record the facility landmark and posted ward number rather than any private address.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Review every 180 days or when MoHUA publishes revised Toilets 2.0 / ODF++ toolkit guidance.',
      'Local fee amounts are marked unsupported at central level because they are set by each ULB.',
    ],
    fieldStatuses: {
      fees: FIELD_DATA_STATUS.UNSUPPORTED,
      deadlines: FIELD_DATA_STATUS.UNSUPPORTED,
      publicationDate: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 2. CENTRAL — Harmonised Guidelines 2021 (Universal Accessibility)
  {
    id: 'PTA-IN-DEPWD-002',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.ACCESSIBILITY_STANDARD,
    title: 'Harmonised Guidelines & Standards for Universal Accessibility in India (2021) — Accessible Toilets',
    plainLanguageTitle: 'National accessibility rules for wheelchair-friendly public toilets',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdictionCode: 'IN-CENTRAL',
    jurisdiction: {
      scope: 'national',
      state: 'India (Central)',
      district: null,
      municipality: 'All Public Buildings & Spaces',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.ACCESSIBILITY_STANDARD,
      SEARCH_CATEGORIES.SAFETY,
    ],
    keywords: [
      'wheelchair', 'ramp', 'grab bar', 'door width', '900 mm', 'accessible toilet',
      'rpwd', 'harmonised guidelines', 'niua', 'depwd', 'emergency alarm', 'turning radius',
      'disability', 'universal design', 'tactile',
    ],
    source: {
      title: 'Harmonised Guidelines and Standards for Universal Accessibility in India (2021)',
      issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA) / NIUA; notified under RPwD Rules via DEPwD',
      jurisdiction: 'National (Public Buildings & Facilities)',
      url: 'https://niua.org/harmonised-guide/chapter-1',
      publicationDate: null,
      publicationDateNote: 'Published in 2021; exact day-month notification date on the companion RPwD amendment gazette should be checked on divyangjan.depwd.gov.in.',
      lastVerifiedDate: '2026-12-10',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.ACCESSIBILITY_STANDARD,
    procedure: 'Use the accessibility checklist to document physical barriers neutrally (blocked ramp, missing grab bar, inward-swinging narrow door, absent alarm pull-cord). Escalate through the facility authority, then State Commissioner for Persons with Disabilities if unresolved.',
    eligibility: 'Applies to public buildings and spaces covered under Rule 15 of the Rights of Persons with Disabilities (RPwD) Rules.',
    fees: 'No fee applies to accessibility compliance inspection or filing a complaint with statutory disability commissions.',
    deadlines: 'Statutory compliance timelines and retrofit exemptions depend on building category and gazette rules; check DEPwD notifications directly.',
    contactDestination: {
      label: 'DEPwD Official Portal (Divyangjan)',
      url: 'https://divyangjan.depwd.gov.in/',
      helpline: null,
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Dedicated universal / unisex accessible toilet compartments are expected alongside gender-segregated blocks in public buildings.',
      'Key design benchmarks include a minimum clear door opening width of 900 mm, outward-opening or sliding doors with external emergency release, sturdy horizontal/vertical grab bars, lever/sensor taps, and accessible emergency pull-cords or alarms.',
    ],
    explanatoryTips: [
      'This tool records visual observations only — it does not certify legal RPwD compliance or replace an accredited access auditor.',
      'When noting door width or ramp slope, state "appears narrow / blocked (not measured)" unless measured with a tape or inclinometer.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Verify chapter URLs on niua.org and gazette status on divyangjan.depwd.gov.in every 180 days.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.UNSUPPORTED,
    },
  },

  // 3. CENTRAL — CPGRAMS Escalation Pathway
  {
    id: 'PTA-IN-CPGRAMS-003',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.AUTHORITY_PATHWAY,
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    plainLanguageTitle: 'National online complaint portal for unresolved government grievances',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdictionCode: 'IN-CENTRAL',
    jurisdiction: {
      scope: 'national',
      state: 'India (Central)',
      district: null,
      municipality: 'Participating Central & State Authorities',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.GRIEVANCE_PATHWAY,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'cpgrams', 'pgportal', 'darpg', 'escalation', 'central grievance', 'unresolved complaint',
      'public toilet complaint', 'government portal',
    ],
    source: {
      title: 'CPGRAMS Official Citizen Portal',
      issuingAuthority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
      jurisdiction: 'National (Central Ministries & Participating States)',
      url: 'https://pgportal.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Portal guidance is continuously updated; consult the FAQ and latest DARPG Office Memorandum on pgportal.gov.in.',
      lastVerifiedDate: '2026-12-12',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    procedure: 'First lodge the toilet maintenance issue with the local municipal or transit authority. If eligible and unresolved, submit a neutral summary on pgportal.gov.in directly (Civic Help Setu does not file complaints for you).',
    eligibility: 'Accepts public service grievances against central ministries/departments and participating state/UT authorities. Excludes RTI matters, sub-judice court cases, and purely private disputes.',
    fees: 'No filing fee on pgportal.gov.in.',
    deadlines: 'Target redress timelines are published on CPGRAMS FAQ/guidelines; verify current DARPG turnaround rules on the portal.',
    contactDestination: {
      label: 'CPGRAMS Portal (DARPG)',
      url: 'https://pgportal.gov.in/',
      helpline: '1800-11-4000',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Submissions must be made directly by the citizen on pgportal.gov.in or via post / CSC.',
      'RTI applications, court matters, and private commercial disputes outside public authority control are excluded.',
    ],
    explanatoryTips: [
      'Include date observed, exact public landmark, municipal authority name, and any prior local ticket number (keep phone/ID details strictly on the official portal form).',
    ],
    userObservations: [],
    maintainerNotes: [
      'Check CPGRAMS helpline and scope exclusions every 90 days.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.UNSUPPORTED,
    },
  },

  // 4. CENTRAL — RTI Online (Public Maintenance Contracts & Audit Logs)
  {
    id: 'PTA-IN-RTI-004',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.AUTHORITY_PATHWAY,
    title: 'RTI Online — Requesting Central Sanitation Contracts & Inspection Logs',
    plainLanguageTitle: 'Ask for official cleaning logs and maintenance contracts',
    authorityLevel: AUTHORITY_LEVELS.CENTRAL,
    jurisdictionCode: 'IN-CENTRAL',
    jurisdiction: {
      scope: 'national',
      state: 'India (Central)',
      district: null,
      municipality: 'Central Public Authorities Only',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.RECORD_ACCESS_RTI,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'rti', 'contract', 'inspection log', 'audit record', 'maintenance budget', 'pio',
      'rtionline', 'cleaning schedule', 'public records',
    ],
    source: {
      title: 'RTI Online Portal',
      issuingAuthority: 'Department of Personnel and Training (DoPT), Government of India',
      jurisdiction: 'Central Ministries / Listed Public Authorities',
      url: 'https://rtionline.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Portal fee/scope text verified on portal homepage; state/municipal RTI portals have separate statutory rules and fees.',
      lastVerifiedDate: '2026-12-08',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.ACCESSIBILITY_STANDARD,
    procedure: 'Identify whether the toilet is managed by a Central Public Authority (e.g. Railways / Central agency) or a State/Municipal ULB. Use rtionline.gov.in only for listed Central authorities; use the relevant State RTI portal or municipal PIO for local body toilets.',
    eligibility: 'Indian citizens seeking records held by a public authority under the RTI Act, 2005.',
    fees: 'Central RTI rules apply on rtionline.gov.in; state and municipal RTI fees vary by state rule.',
    deadlines: 'Standard statutory response window applies under the RTI Act, 2005; confirm exact fees and first-appeal timelines on the target authority portal.',
    contactDestination: {
      label: 'RTI Online (Central Authorities)',
      url: 'https://rtionline.gov.in/',
      helpline: null,
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Municipal corporations (BBMP, BMC, NDMC, MCD, GHMC, PMC) are generally State/Local Public Authorities and are not filed through Central RTI Online.',
    ],
    explanatoryTips: [
      'Request specific public records (e.g., sanctioned cleaning frequency, latest inspection date, fee-schedule tender) rather than asking open-ended opinion questions.',
    ],
    userObservations: [],
    maintainerNotes: [
      'State-specific RTI portal links are intentionally omitted until verified per state.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 5. KARNATAKA — BBMP Koramangala 5th Block (Conflicting Portal Transition Flagged!)
  {
    id: 'PTA-KA-BBMP-001',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 2,
    recordType: RECORD_TYPES.FACILITY_AUDIT,
    title: 'Koramangala 5th Block Community Sanitation Complex',
    plainLanguageTitle: 'Community public toilet near Koramangala BDA Complex (Bengaluru)',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode: 'IN-KA-BBMP',
    jurisdiction: {
      scope: 'municipal',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      ward: '150 - Bellandur',
    },
    linkedFacilityId: 'pt-blr-ward150-001',
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.CLEANLINESS,
      SEARCH_CATEGORIES.SAFETY,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'koramangala', 'bengaluru', 'bangalore', 'bbmp', 'bda complex', 'ward 150',
      'wheelchair', 'baby care', 'free toilet', 'sanitary napkin', 'sahaaya', '1533',
      'nammabengaluru', 'gba', 'broken tap', 'dirty',
    ],
    source: {
      title: 'BBMP Citizen Sanitation Portal (Transition Conflict Notice)',
      issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP) — Solid Waste & Health',
      jurisdiction: 'Bengaluru Urban (Ward 150 - Bellandur)',
      url: 'https://bbmp.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Facility attributes mirror seeded municipal directory data (`pt-blr-ward150-001`). Official portal transition notices (BBMP / Sahaaya / Namma Bengaluru) require maintainer confirmation.',
      lastVerifiedDate: '2026-12-01',
    },
    verificationStatus: VERIFICATION_STATUS.CONFLICTING,
    freshnessTier: FRESHNESS_TIERS.MAINTENANCE_RESPONSE,
    conflictNote: 'Public grievance portal links differ across legacy BBMP references (`bbmp.gov.in` vs `nammabengaluru.org.in` / municipal transition). Verify the active complaint destination before filing.',
    auditDimensions: {
      opening_status: {
        summary: 'Scheduled daily 05:00–23:00 (not 24/7). Free public facility.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      accessibility: {
        summary: 'Ramp, grab bars, 950 mm door width, tactile paving, Braille signage, step-free entrance (35 m). Internal 1500 mm turning radius measurement not recorded.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
        missingDetails: ['1500 mm turning radius not independently measured'],
      },
      water: {
        summary: 'Running water and handwashing station recorded as available in seed audit.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      cleanliness: {
        summary: 'Baby care station, sanitary napkin dispenser & incinerator, soap recorded. Live cleanliness changes daily and is NOT guaranteed.',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      safety: {
        summary: 'Exterior/interior lighting recorded as working. Emergency pull-cord alarm status is missing from source data.',
        dataStatus: FIELD_DATA_STATUS.MISSING,
        missingDetails: ['Emergency pull-cord / alarm status missing', 'External door emergency-release latch unverified'],
      },
      maintenance_response: {
        summary: 'Local helpline 1533 noted in existing directory; active online complaint portal transition is flagged conflicting.',
        dataStatus: FIELD_DATA_STATUS.CONFLICTING,
      },
    },
    procedure: 'Inspect posted opening/cleaning board at the complex. For defects, call municipal helpline 1533 or verify the active Bengaluru civic grievance portal before submitting.',
    eligibility: 'Open to all residents, commuters, and visitors.',
    fees: 'Free (no user fee posted in seeded municipal record).',
    deadlines: null,
    contactDestination: {
      label: 'BBMP Portal (Verify Active Transition Link)',
      url: 'https://bbmp.gov.in/',
      helpline: '1533',
      dataStatus: FIELD_DATA_STATUS.CONFLICTING,
    },
    officialRequirements: [
      'Free public convenience complex listed under BBMP Solid Waste & Health.',
      'Step-free ramp, grab bars, and 950 mm accessible door recorded in directory baseline.',
    ],
    explanatoryTips: [
      'Because grievance portal URLs are flagged as conflicting, confirm the active civic app/portal directly via bbmp.gov.in or helpline 1533 before leaving personal details.',
      'Live water and soap availability fluctuate hourly; treat directory status as baseline metadata, not a live guarantee.',
    ],
    userObservations: [
      {
        label: 'Directory baseline note',
        text: 'Existing /public-toilets directory contains community feedback entries separately from authority records; always review the verification badge.',
        status: 'unverified_observation',
      },
    ],
    maintainerNotes: [
      'Resolve conflict between bbmp.gov.in and nammabengaluru.org.in before switching status from conflicting to verified.',
      'Verify emergency pull-cord alarm status during next field audit.',
    ],
    fieldStatuses: {
      deadlines: FIELD_DATA_STATUS.MISSING,
      safety: FIELD_DATA_STATUS.MISSING,
      maintenance_response: FIELD_DATA_STATUS.CONFLICTING,
      publicationDate: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 6. KARNATAKA — BMRCL MG Road Metro (Institutional / Transit Operator)
  {
    id: 'PTA-KA-BMRCL-002',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.FACILITY_AUDIT,
    title: 'MG Road Metro Station North Concourse Restrooms',
    plainLanguageTitle: 'Pay-and-use accessible metro station toilet at MG Road (Bengaluru)',
    authorityLevel: AUTHORITY_LEVELS.INSTITUTIONAL,
    jurisdictionCode: 'IN-KA-BMRCL',
    jurisdiction: {
      scope: 'institutional',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'Bengaluru (Transit Station Premises)',
      ward: '111 - Shantala Nagar',
    },
    linkedFacilityId: 'pt-blr-ward111-002',
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.CLEANLINESS,
      SEARCH_CATEGORIES.SAFETY,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'mg road', 'metro', 'bmrcl', 'bengaluru', 'transit hub', 'pay and use', '5 rupees',
      'wheelchair', 'lift', 'ramp', 'exit gate 2', 'station toilet',
    ],
    source: {
      title: 'BMRCL Official Commuter Portal',
      issuingAuthority: 'Bangalore Metro Rail Corporation Ltd (BMRCL) — Station Operations',
      jurisdiction: 'BMRCL Station Premises (MG Road)',
      url: 'https://english.bmrc.co.in/',
      publicationDate: null,
      publicationDateNote: 'Concourse restroom specs mirror seeded directory record (`pt-blr-ward111-002`); fee circulars should be re-verified directly on-site or via BMRCL.',
      lastVerifiedDate: '2026-12-05',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    auditDimensions: {
      opening_status: {
        summary: 'Scheduled daily 05:30–23:30 (Metro operating hours).',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      accessibility: {
        summary: 'Lift and ramp from Exit Gate 2 concourse, tactile strips, Braille signage, grab bars, 1000 mm door width, 2 accessible cabins.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      water: {
        summary: 'Running water and handwashing station recorded as available.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      cleanliness: {
        summary: 'Soap, baby care, sanitary napkin dispenser & incinerator recorded. Hourly cleanliness not guaranteed live.',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      safety: {
        summary: 'Station concourse lighting working. Emergency alarm pull-cord status not published.',
        dataStatus: FIELD_DATA_STATUS.MISSING,
        missingDetails: ['Emergency alarm pull-cord status not recorded'],
      },
      maintenance_response: {
        summary: 'Report immediately to the station customer service desk or BMRCL commuter portal.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
    },
    procedure: 'For station toilet issues, alert the nearby customer service desk during operating hours or contact BMRCL through the official commuter portal.',
    eligibility: 'Metro commuters and visitors accessing the concourse level (check paid vs unpaid area access rules on-site).',
    fees: 'Rs 5 for toilet cabin; urinals free (as recorded in baseline seed — verify posted board).',
    deadlines: null,
    contactDestination: {
      label: 'BMRCL Official Commuter Portal',
      url: 'https://english.bmrc.co.in/',
      helpline: '1800-425-12345',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Institutional transit facility operated by BMRCL, separate from general BBMP street toilets.',
      'Posted user-fee board governs cabin vs urinal charges.',
    ],
    explanatoryTips: [
      'If overcharged beyond the posted rate, ask calmly for a printed receipt and note the posted rate board without confronting staff.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Confirm whether the ₹5 cabin fee remains current in the next 90-day verification pass.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.MISSING,
      safety: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 7. DELHI — NDMC Connaught Place She-Toilet Complex
  {
    id: 'PTA-DL-NDMC-001',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.FACILITY_AUDIT,
    title: 'Connaught Place Central Park She-Toilet Complex',
    plainLanguageTitle: 'Free 24/7 women & children public toilet at Connaught Place (New Delhi)',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode: 'IN-DL-NDMC',
    jurisdiction: {
      scope: 'municipal',
      state: 'Delhi',
      district: 'New Delhi',
      municipality: 'New Delhi Municipal Council (NDMC)',
      ward: '045 - Connaught Place',
    },
    linkedFacilityId: 'pt-del-ward045-003',
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.CLEANLINESS,
      SEARCH_CATEGORIES.SAFETY,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'ndmc', 'new delhi', 'connaught place', 'central park', 'she toilet', 'women toilet',
      '24x7', 'free toilet', 'baby care', 'sanitary napkin', '1533', 'pink toilet',
    ],
    source: {
      title: 'NDMC Official Public Services Portal',
      issuingAuthority: 'New Delhi Municipal Council (NDMC) — Public Health Department',
      jurisdiction: 'New Delhi Municipal Council Area',
      url: 'https://www.ndmc.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Facility baseline mirrors seeded record (`pt-del-ward045-003`); verify active NDMC public health notices directly on ndmc.gov.in.',
      lastVerifiedDate: '2026-12-10',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    auditDimensions: {
      opening_status: {
        summary: 'Listed as 24/7 free facility for women and young children.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      accessibility: {
        summary: 'Level entry, paved approach (25 m), ramp, grab bars, 900 mm door, tactile paving, 2 accessible cabins. Braille signage not installed per baseline.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      water: {
        summary: 'Running water and handwashing station recorded as available.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      cleanliness: {
        summary: 'Baby care, sanitary napkin dispenser & incinerator, soap recorded. Real-time stock not guaranteed.',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      safety: {
        summary: 'Lighting recorded working. Late-night attendant presence and emergency alarm pull-cord not verified.',
        dataStatus: FIELD_DATA_STATUS.MISSING,
        missingDetails: ['Night-time attendant coverage unverified', 'Emergency alarm pull-cord status missing'],
      },
      maintenance_response: {
        summary: 'NDMC helpline 1533 and official portal ndmc.gov.in.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
    },
    procedure: 'Report lighting, lock, water, or hygiene defects directly via NDMC helpline 1533 or ndmc.gov.in.',
    eligibility: 'Dedicated public convenience for women and young children.',
    fees: 'Free.',
    deadlines: null,
    contactDestination: {
      label: 'NDMC Official Portal',
      url: 'https://www.ndmc.gov.in/',
      helpline: '1533',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Free dedicated public toilet complex maintained by NDMC Public Health Department.',
    ],
    explanatoryTips: [
      'For night-time safety concerns such as unlit approaches or broken stall locks, prioritise logging the safety dimension and calling official NDMC 1533 (or emergency services 112 in immediate danger).',
    ],
    userObservations: [],
    maintainerNotes: [
      'Confirm Braille signage retrofit and late-night lock/lighting status in next scheduled review.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.MISSING,
      safety: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 8. DELHI — MCD 311 Sanitation Grievance Pathway
  {
    id: 'PTA-DL-MCD-002',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.AUTHORITY_PATHWAY,
    title: 'MCD 311 — Municipal Corporation of Delhi Public Sanitation Complaints',
    plainLanguageTitle: 'Where to report public toilet problems in MCD areas of Delhi',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode: 'IN-DL-MCD',
    jurisdiction: {
      scope: 'municipal',
      state: 'Delhi',
      district: 'Delhi',
      municipality: 'Municipal Corporation of Delhi (MCD)',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.GRIEVANCE_PATHWAY,
      SEARCH_CATEGORIES.CLEANLINESS,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'mcd', 'mcd 311', 'delhi', '155305', 'public toilet complaint', 'south delhi', 'north delhi',
      'east delhi', 'municipal sanitation',
    ],
    source: {
      title: 'Municipal Corporation of Delhi Official Portal',
      issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
      jurisdiction: 'Delhi (MCD zones — excludes NDMC & Delhi Cantonment)',
      url: 'https://mcdonline.nic.in/',
      publicationDate: null,
      publicationDateNote: 'Unified portal helpline details reflect public MCD listings; confirm exact SLA categories inside MCD 311.',
      lastVerifiedDate: '2026-12-09',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    procedure: 'Confirm the toilet lies inside MCD jurisdiction (not NDMC or Delhi Cantonment), then lodge a sanitation complaint on mcdonline.nic.in or via helpline 155305.',
    eligibility: 'Residents and visitors reporting public convenience defects within MCD wards.',
    fees: 'Free to file a municipal grievance.',
    deadlines: null,
    contactDestination: {
      label: 'MCD Online Portal',
      url: 'https://mcdonline.nic.in/',
      helpline: '155305',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'MCD handles wards outside NDMC (Central Lutyens area) and Delhi Cantonment Board.',
    ],
    explanatoryTips: [
      'If unsure whether a Delhi toilet belongs to MCD or NDMC, check the painted signboard at the entrance before lodging a complaint.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Review helpline and portal link every 90 days.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 9. MAHARASHTRA — BMC Dadar Terminus (STALE source fixture in real catalog to show stale-flag behavior!)
  {
    id: 'PTA-MH-BMC-001',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.FACILITY_AUDIT,
    title: 'Dadar Western Railway Terminus Circulating Area Toilet',
    plainLanguageTitle: 'Pay-and-use toilet outside Dadar West Station (Mumbai — status needs re-check)',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode: 'IN-MH-BMC',
    jurisdiction: {
      scope: 'municipal',
      state: 'Maharashtra',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation (BMC)',
      ward: 'Ward G-North',
    },
    linkedFacilityId: 'pt-mum-ward012-004',
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
      SEARCH_CATEGORIES.SAFETY,
    ],
    keywords: [
      'dadar', 'mumbai', 'bmc', 'mcgm', '1916', 'railway', 'ward g-north', 'under maintenance',
      'closed', 'sewer repair', 'no ramp', 'staircase', 'pay and use',
    ],
    source: {
      title: 'BMC Citizen Portal (G-North Ward Maintenance Notice)',
      issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC) — G-North Ward',
      jurisdiction: 'Mumbai (Ward G-North)',
      url: 'https://portal.mcgm.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Last checked date exceeds the 30-day maintenance_response freshness interval; flagged stale so temporary closure is not shown as live verified fact.',
      lastVerifiedDate: '2026-05-10',
    },
    verificationStatus: VERIFICATION_STATUS.NEEDS_VERIFICATION,
    freshnessTier: FRESHNESS_TIERS.MAINTENANCE_RESPONSE,
    auditDimensions: {
      opening_status: {
        summary: 'Previously marked under maintenance for sewer line replacement (last verified 2026-05-10 — STALE; confirm on-site).',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      accessibility: {
        summary: 'No ramp, no grab bars, 750 mm narrow door, raised threshold, squat-only in baseline audit.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      water: {
        summary: 'Running water recorded in May 2026 audit; unverified since then.',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      cleanliness: {
        summary: 'Major maintenance issues flagged; soap unavailable in May 2026 snapshot.',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      safety: {
        summary: 'Lighting recorded working in May 2026; lock/alarm status missing.',
        dataStatus: FIELD_DATA_STATUS.MISSING,
        missingDetails: ['Stall latch / privacy lock status missing', 'Emergency alarm absent / unrecorded'],
      },
      maintenance_response: {
        summary: 'BMC helpline 1916 / portal.mcgm.gov.in. Actual reopening date not re-confirmed.',
        dataStatus: FIELD_DATA_STATUS.MISSING,
      },
    },
    procedure: 'Confirm current opening status before relying on this facility. Report ongoing defects or inaccessible entrance barriers to BMC G-North Ward via helpline 1916 or portal.mcgm.gov.in.',
    eligibility: 'Public facility for commuters and visitors outside Dadar West Station.',
    fees: 'Rs 2 nominal fee in baseline record (confirm posted board on-site).',
    deadlines: null,
    contactDestination: {
      label: 'BMC Citizen Portal (1916)',
      url: 'https://portal.mcgm.gov.in/',
      helpline: '1916',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Maintained under BMC G-North Ward Solid Waste Management / Engineering Cell.',
    ],
    explanatoryTips: [
      'Because the maintenance source is older than 30 days, this record is automatically gated from appearing as a current verified fact.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Re-verify whether the sewer line repair concluded and update opening status via maintainer review queue.',
    ],
    fieldStatuses: {
      opening_status: FIELD_DATA_STATUS.UNVERIFIED,
      deadlines: FIELD_DATA_STATUS.MISSING,
      publicationDate: FIELD_DATA_STATUS.MISSING,
      safety: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 10. MAHARASHTRA — PMC Public Sanitation Pathway
  {
    id: 'PTA-MH-PMC-002',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.AUTHORITY_PATHWAY,
    title: 'PMC — Pune Municipal Corporation Public Toilet Maintenance & Complaints',
    plainLanguageTitle: 'Where to report public toilet issues in Pune (PMC)',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode: 'IN-MH-PMC',
    jurisdiction: {
      scope: 'municipal',
      state: 'Maharashtra',
      district: 'Pune',
      municipality: 'Pune Municipal Corporation (PMC)',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.GRIEVANCE_PATHWAY,
      SEARCH_CATEGORIES.CLEANLINESS,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'pune', 'pmc', 'maharashtra', 'public toilet', 'sanitation complaint', 'ward office',
      'cleanliness', 'water outage',
    ],
    source: {
      title: 'Pune Municipal Corporation Official Portal',
      issuingAuthority: 'Pune Municipal Corporation (PMC)',
      jurisdiction: 'Pune Municipal Limits',
      url: 'https://www.pmc.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Individual ward desk contacts and facility fee schedules were not audited for this catalog release.',
      lastVerifiedDate: '2026-12-06',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    procedure: 'Submit public toilet complaints through the official PMC citizen grievance portal on pmc.gov.in or your local ward office.',
    eligibility: 'Residents and visitors within PMC municipal limits.',
    fees: 'Not published centrally in this catalog — check the posted board at the facility.',
    deadlines: null,
    contactDestination: {
      label: 'PMC Official Portal',
      url: 'https://www.pmc.gov.in/',
      helpline: null,
      dataStatus: FIELD_DATA_STATUS.MISSING,
    },
    officialRequirements: [
      'Use official PMC channels; verify active helpline numbers directly on pmc.gov.in.',
    ],
    explanatoryTips: [
      'Because no direct Pune sanitation helpline was independently verified during this release, the helpline field is left blank instead of guessing.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Add verified PMC helpline and facility-level audits once inspected from primary municipal records.',
    ],
    fieldStatuses: {
      fees: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.MISSING,
      publicationDate: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 11. TELANGANA — GHMC Gachibowli Smart Public Urinal
  {
    id: 'PTA-TS-GHMC-001',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.FACILITY_AUDIT,
    title: 'Gachibowli Stadium Road Smart Public Urinal',
    plainLanguageTitle: 'Free 24/7 solar-powered smart urinal at Gachibowli (Hyderabad)',
    authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode: 'IN-TS-GHMC',
    jurisdiction: {
      scope: 'municipal',
      state: 'Telangana',
      district: 'Hyderabad',
      municipality: 'Greater Hyderabad Municipal Corporation (GHMC)',
      ward: 'Ward 88 - Gachibowli',
    },
    linkedFacilityId: 'pt-hyd-ward088-005',
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.SAFETY,
      SEARCH_CATEGORIES.MAINTENANCE_RESPONSE,
    ],
    keywords: [
      'ghmc', 'hyderabad', 'gachibowli', 'iiit junction', 'smart urinal', 'free', '24x7',
      'solar', 'gender neutral', 'wheelchair', 'telangana',
    ],
    source: {
      title: 'GHMC Official Portal — Sanitation Wing',
      issuingAuthority: 'Greater Hyderabad Municipal Corporation (GHMC)',
      jurisdiction: 'Hyderabad (Serilingampally Zone / Ward 88)',
      url: 'https://www.ghmc.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Facility specs mirror seeded record (`pt-hyd-ward088-005`). Confirm live automated-door status before visiting.',
      lastVerifiedDate: '2026-12-03',
    },
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    auditDimensions: {
      opening_status: {
        summary: 'Automated solar-powered unit listed as open 24/7, free of charge.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      accessibility: {
        summary: 'Level footpath access (40 m), ramp, grab bars, 900 mm door, tactile paving, accessible urinal. No Western commode / no baby care / no Braille signage.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      water: {
        summary: 'Running water and handwashing recorded in baseline audit.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
      cleanliness: {
        summary: 'Automated solar unit; live cleanliness and soap stock are not guaranteed.',
        dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
      },
      safety: {
        summary: 'Lighting recorded working. Electronic auto-lock override / emergency release not verified.',
        dataStatus: FIELD_DATA_STATUS.MISSING,
        missingDetails: ['Automated lock emergency-release mechanism unverified'],
      },
      maintenance_response: {
        summary: 'GHMC portal ghmc.gov.in / helpline 040-21111111.',
        dataStatus: FIELD_DATA_STATUS.VERIFIED,
      },
    },
    procedure: 'Report stuck doors, water outage, or power/lighting failure to GHMC Sanitation Wing via ghmc.gov.in or 040-21111111.',
    eligibility: 'Public facility for commuters and pedestrians.',
    fees: 'Free.',
    deadlines: null,
    contactDestination: {
      label: 'GHMC Official Portal',
      url: 'https://www.ghmc.gov.in/',
      helpline: '040-21111111',
      dataStatus: FIELD_DATA_STATUS.VERIFIED,
    },
    officialRequirements: [
      'Standalone smart urinal only — does not provide seated commode, baby care, or sanitary napkin dispenser.',
    ],
    explanatoryTips: [
      'Distinguish urinal-only units from full public convenience complexes when guiding commuters with mobility or menstrual-hygiene needs.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Verify emergency manual door-release sticker on next field inspection.',
    ],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.MISSING,
      safety: FIELD_DATA_STATUS.MISSING,
    },
  },

  // 12. STATE — Accessibility Commission / RPwD Escalation Pathway (Generic State Layer)
  {
    id: 'PTA-IN-STATE-005',
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.AUTHORITY_PATHWAY,
    title: 'State Commissioner for Persons with Disabilities — Accessibility Escalation',
    plainLanguageTitle: 'State-level escalation when a public toilet is inaccessible',
    authorityLevel: AUTHORITY_LEVELS.STATE,
    jurisdictionCode: 'IN-CENTRAL',
    jurisdiction: {
      scope: 'state',
      state: 'All States / UTs (Verify State Office)',
      district: null,
      municipality: 'State-specific — not enumerated individually here',
      ward: null,
    },
    categories: [
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.ACCESSIBILITY_STANDARD,
      SEARCH_CATEGORIES.GRIEVANCE_PATHWAY,
    ],
    keywords: [
      'state commissioner', 'pwd', 'disability complaint', 'rpwd', 'inaccessible toilet',
      'ramp missing', 'state escalation', 'locked accessible stall',
    ],
    source: {
      title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
      issuingAuthority: 'Department of Empowerment of Persons with Disabilities, Government of India',
      jurisdiction: 'National Directory Reference (State Commissioners)',
      url: 'https://divyangjan.depwd.gov.in/',
      publicationDate: null,
      publicationDateNote: 'Individual state commission websites and filing instructions are not individually preloaded; check DEPwD directory.',
      lastVerifiedDate: '2026-12-04',
    },
    verificationStatus: VERIFICATION_STATUS.NEEDS_VERIFICATION,
    freshnessTier: FRESHNESS_TIERS.ACCESSIBILITY_STANDARD,
    procedure: 'Document the barrier neutrally (blocked ramp, locked accessible cabin, missing grab bars) and confirm your State Commissioner for Persons with Disabilities contact through DEPwD or your state government portal.',
    eligibility: 'Applies where public buildings/toilets fail accessibility mandates under the RPwD Act / Rules.',
    fees: 'Verify on the target State Commissioner website.',
    deadlines: null,
    contactDestination: {
      label: 'DEPwD Official Portal',
      url: 'https://divyangjan.depwd.gov.in/',
      helpline: null,
      dataStatus: FIELD_DATA_STATUS.UNVERIFIED,
    },
    officialRequirements: [
      'Each State/UT designates its own State Commissioner for Persons with Disabilities with independent filing instructions.',
    ],
    explanatoryTips: [
      'Keep private disability certificates or medical records out of Civic Help Setu; upload them only on the official statutory portal if requested.',
    ],
    userObservations: [],
    maintainerNotes: [
      'Verify and add individual State Commissioner URLs (KA, DL, MH, TS) in subsequent reviewed data releases.',
    ],
    fieldStatuses: {
      fees: FIELD_DATA_STATUS.MISSING,
      deadlines: FIELD_DATA_STATUS.MISSING,
      publicationDate: FIELD_DATA_STATUS.MISSING,
    },
  },
]);
