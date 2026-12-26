/**
 * @file catalog.js
 * @description Reference catalog for the Public Building Fire NOC Renewal and Inspection
 * Record Transparency Explorer (#5495).
 *
 * Uses synthetic demonstration dockets only, without restricted floor plans,
 * security-sensitive layouts, or personal data. No building-level record is verified here.
 */

export const CATALOG_REFERENCE_DATE = '2026-04-15';

export const SAMPLE_DATA_DISCLOSURE =
  'Demonstration fixtures only: every building name, docket number, date, notice, and status in this catalog is synthetic. These are not real building records and must not be relied on or submitted as evidence.';

export const JURISDICTION_SOURCE_DISCLOSURE =
  'Jurisdiction terminology and renewal-cycle examples below have not been verified against dated, record-specific official publications in this catalog. Confirm current requirements with the competent authority before relying on them. Portal links are authority home pages, not citations for an individual building record.';

export const EMERGENCY_CALLOUT = {
  title: 'Immediate Fire or Life-Safety Danger? Contact Emergency Services Immediately',
  numbers: ['112 (National Emergency)', '101 (Fire & Rescue Services)'],
  instruction:
    'If you observe active smoke, fire, gas leaks, sparking electrical panels, or locked/blocked exits in an occupied building, call 112 or 101 immediately and evacuate. Never rely on or wait for a portal NOC status or inspection record check during an emergency.',
};

export const PORTAL_NON_DECLARATION_RULE =
  'Portal records, NOC validity dates, and inspection logs never declare a building physically safe or unsafe. Only an on-site statutory inspection by the competent Fire Authority establishes compliance at the time of inspection.';

export const MISSING_RECORD_LABEL = 'Unavailable / Not Published on Linked Official Portal';

/**
 * Core distinctions required by Issue #5475 Scope:
 * provisional clearance, final NOC, renewal, inspection, and compliance notice.
 */
export const RECORD_STAGE_DEFINITIONS = [
  {
    key: 'provisional_clearance',
    title: 'Provisional Clearance',
    whenIssued: 'Pre-construction / building plan sanction stage',
    authorizesOccupancy: false,
    purpose:
      'Sets design-stage fire-protection conditions (setbacks, staircase width, refuge areas, hydrant/sprinkler layout requirements) before construction or major alteration begins.',
    limitation:
      'Does not authorize building occupancy or commercial operation; it only approves proposed fire-safety design provisions.',
  },
  {
    key: 'final_noc',
    title: 'Final NOC',
    whenIssued: 'Post-construction, prior to Occupancy Certificate (OC) / operations',
    authorizesOccupancy: true,
    purpose:
      'Confirms that installed fire-fighting, detection, and life-safety systems matched sanctioned requirements on the date of physical verification.',
    limitation:
      'Valid only for the prescribed statutory cycle and occupancy category; later unauthorized alterations or unserviced equipment can invalidate compliance.',
  },
  {
    key: 'renewal',
    title: 'Renewal',
    whenIssued: 'Periodic cycle (e.g., 1 to 5 years depending on state act & occupancy)',
    authorizesOccupancy: true,
    purpose:
      'Re-certifies that active and passive fire-safety installations remain operational, tested, and unaltered for the next statutory validity period.',
    limitation:
      'A pending renewal application is not an active renewed NOC, and an overdue renewal on a portal does not by itself prove an immediate physical hazard.',
  },
  {
    key: 'inspection',
    title: 'Inspection Record',
    whenIssued: 'Pre-NOC, renewal, periodic audit, or complaint-triggered visit',
    authorizesOccupancy: false,
    purpose:
      'Records dated field observations (equipment pressure, exit clearance, alarm testing, or agency Form-B certifications) by fire officials or empaneled auditors.',
    limitation:
      'Reflects conditions solely on the documented inspection date; missing or unuploaded inspection logs mean public disclosure is incomplete, not that systems passed or failed.',
  },
  {
    key: 'compliance_notice',
    title: 'Compliance Notice',
    whenIssued: 'When shortcomings, overdue renewals, or deviations are recorded',
    authorizesOccupancy: false,
    purpose:
      'Directs the owner/occupier to cure cited deficiencies within a statutory window, attend a show-cause hearing, or comply with an amended/superseded order.',
    limitation:
      'May be amended, stayed, or superseded by subsequent corrigenda or compliance verification memos—always check the full notice lineage.',
  },
];

/**
 * Jurisdiction-specific statutory acts, official document terminology, and renewal rules.
 */
export const FIRE_JURISDICTIONS = [
  {
    id: 'delhi_dfs',
    name: 'Delhi (NCT) — Delhi Fire Service (DFS)',
    state: 'Delhi (NCT)',
    authorityName: 'Delhi Fire Service (DFS)',
    competentOfficer: 'Director / Chief Fire Officer (CFO)',
    statutoryAct: 'Delhi Fire Service Act, 2007 & Delhi Fire Service Rules, 2010',
    portalName: 'Delhi Fire Service Online Portal',
    portalUrl: 'https://dfs.delhigovt.nic.in',
    verified: false,
    terminology: {
      provisional_clearance: 'Provisional Fire Safety Recommendations (via MCD/NDMC OBPS)',
      final_noc: 'Fire Safety Certificate (FSC) — Rule 35',
      renewal: 'Renewal of Fire Safety Certificate (Form J / K — Rule 37)',
      inspection: 'Fire Safety Inspection Report (Rule 33 / 36)',
      compliance_notice: 'Shortcoming Communication / Show-Cause Notice (Section 25)',
    },
    renewalCycles: {
      residential_high_rise: '5 years',
      educational: '3 years',
      institutional_hospital: '3 years',
      assembly_public: '3 years',
      business_office: '3 years',
      mercantile: '3 years',
      mixed_use: 'Strictest component cycle applies (typically 3 years for mixed commercial/assembly)',
    },
    jurisdictionRuleNote:
      'In Delhi NCT, Final NOC is officially titled Fire Safety Certificate (FSC). Mixed-use buildings follow the highest-hazard occupancy cycle unless structurally compartmentalized.',
  },
  {
    id: 'maharashtra_mfb',
    name: 'Maharashtra (Mumbai) — Mumbai Fire Brigade / MFS',
    state: 'Maharashtra',
    authorityName: 'Mumbai Fire Brigade (BMC) / Directorate of Maharashtra Fire Services',
    competentOfficer: 'Chief Fire Officer (CFO)',
    statutoryAct: 'Maharashtra Fire Prevention & Life Safety Measures Act, 2006 (amended 2023)',
    portalName: 'Maharashtra Fire Services / BMC AutoDCR Portal',
    portalUrl: 'https://mahafireservice.gov.in',
    verified: false,
    terminology: {
      provisional_clearance: 'Provisional Fire NOC (Building Proposal Stage)',
      final_noc: 'Final CFO Fire NOC (Occupation Stage)',
      renewal: 'Bi-Annual Form B Certificate (Jan & Jul) & Periodic Fire NOC Renewal',
      inspection: 'Licensed Agency Audit (Form A/B) & CFO Site Inspection',
      compliance_notice: 'Deficiency / Direction Notice (Section 6 / Section 8)',
    },
    renewalCycles: {
      residential_high_rise: '3 years (with bi-annual Form B)',
      educational: '1 year (with bi-annual Form B)',
      institutional_hospital: '1 year (with bi-annual Form B)',
      assembly_public: '1 year (with bi-annual Form B)',
      business_office: '1 year (with bi-annual Form B)',
      mercantile: '1 year (with bi-annual Form B)',
      mixed_use: 'Bi-annual Form B mandatory; commercial/mercantile wings require annual renewal',
    },
    jurisdictionRuleNote:
      'Section 3(1) requires owners/occupiers to submit Form B certified by a licensed agency every January and July in addition to periodic Fire NOC renewal.',
  },
  {
    id: 'karnataka_ksfes',
    name: 'Karnataka (Bengaluru) — KSFES',
    state: 'Karnataka',
    authorityName: 'Karnataka State Fire and Emergency Services (KSFES)',
    competentOfficer: 'Director General / Chief Fire Officer',
    statutoryAct: 'Karnataka Fire Force Act, 1964 & Karnataka Sakala Services Act',
    portalName: 'KSFES Citizen Portal',
    portalUrl: 'https://ksfes.karnataka.gov.in',
    verified: false,
    terminology: {
      provisional_clearance: 'No Objection Certificate (NOC) for Building Plan',
      final_noc: 'Fire Clearance Certificate (FCC) / Final NOC',
      renewal: 'Renewal of Fire Clearance Certificate (FCC)',
      inspection: 'District Fire Officer Inspection Memo',
      compliance_notice: 'Rectification / Non-Compliance Notice',
    },
    renewalCycles: {
      residential_high_rise: '2 years',
      educational: '1 year',
      institutional_hospital: '1 year',
      assembly_public: '1 year',
      business_office: '1 year',
      mercantile: '1 year',
      mixed_use: 'Composite FCC required; 1-year renewal applies where commercial/assembly floors exist',
    },
    jurisdictionRuleNote:
      'KSFES distinguishes plan-stage NOC from post-completion Fire Clearance Certificate (FCC), tracked under Sakala timelines.',
  },
  {
    id: 'tamil_nadu_tnfrs',
    name: 'Tamil Nadu (Chennai) — TNFRS',
    state: 'Tamil Nadu',
    authorityName: 'Tamil Nadu Fire and Rescue Services Department (TNFRS)',
    competentOfficer: 'Director / Deputy Director (Fire Prevention Wing)',
    statutoryAct: 'Tamil Nadu Fire Service Act, 1985 & TNCDBR, 2019',
    portalName: 'TNFRS Online Services Portal',
    portalUrl: 'https://tnfrs.tn.gov.in',
    verified: false,
    terminology: {
      provisional_clearance: 'MSB / Non-MSB Plan Fire Recommendation',
      final_noc: 'Fire & Rescue Services Compliance Certificate / Final NOC',
      renewal: 'Annual Fire Service Licence Renewal',
      inspection: 'Divisional Officer Inspection Report',
      compliance_notice: 'Deficiency Memo / Compliance Order',
    },
    renewalCycles: {
      residential_high_rise: '3 years',
      educational: '1 year',
      institutional_hospital: '1 year',
      assembly_public: '1 year',
      business_office: '1 year',
      mercantile: '1 year',
      mixed_use: 'MSB Panel clearance for >18.3m height; annual licence renewal for public/commercial wings',
    },
    jurisdictionRuleNote:
      'Buildings above 18.30m require Multi-Storeyed Building (MSB) Panel scrutiny jointly with planning authorities.',
  },
  {
    id: 'unlisted_municipality',
    name: 'Other / Unlisted Municipal Council',
    state: 'Unlisted State / District',
    authorityName: 'Jurisdictional State Fire Directorate / Local Fire Station',
    competentOfficer: 'District Fire Officer / Chief Fire Officer',
    statutoryAct: 'Applicable State Fire Force Act & NBC 2016 Part 4',
    portalName: MISSING_RECORD_LABEL,
    portalUrl: '',
    verified: false,
    terminology: {
      provisional_clearance: 'Provisional Fire Clearance (exact local title unavailable)',
      final_noc: 'Final Fire NOC / Safety Certificate (exact local title unavailable)',
      renewal: 'Periodic Fire NOC Renewal (interval varies by state act)',
      inspection: 'Statutory Fire Inspection Record',
      compliance_notice: 'Official Deficiency / Compliance Notice',
    },
    renewalCycles: {
      residential_high_rise: 'Unavailable — verify with local Fire Station',
      educational: 'Unavailable — verify with local Fire Station',
      institutional_hospital: 'Unavailable — verify with local Fire Station',
      assembly_public: 'Unavailable — verify with local Fire Station',
      business_office: 'Unavailable — verify with local Fire Station',
      mercantile: 'Unavailable — verify with local Fire Station',
      mixed_use: 'Unavailable — verify strictest-use rule with local Fire Station',
    },
    jurisdictionRuleNote:
      'Online rules and portal links for this municipality are not yet verified in the public catalog. Contact the district Fire Officer directly.',
  },
];

export const BUILDING_CATEGORIES = [
  { id: 'all', label: 'All Building Categories' },
  { id: 'residential_high_rise', label: 'Group A: High-Rise Residential' },
  { id: 'educational', label: 'Group B: Educational' },
  { id: 'institutional_hospital', label: 'Group C: Institutional / Hospital' },
  { id: 'assembly_public', label: 'Group D: Public Assembly / Auditorium' },
  { id: 'business_office', label: 'Group E: Business / Civic Office' },
  { id: 'mercantile', label: 'Group F: Mercantile / Market Complex' },
  { id: 'mixed_use', label: 'Mixed-Use Building (Composite / Multi-Wing)' },
];

/**
 * Synthetic civic/public-access building fixtures covering the required test scenarios:
 * 1. Expired clearance
 * 2. Pending renewal
 * 3. Amended notice (with superseded notice history)
 * 4. Mixed-use building (multiple occupancy wings / differing cycles)
 * 5. Conflicting public records (discrepancy across official portals)
 * 6. Missing / unavailable records (unlisted / undisclosed records)
 *
 * Notice: No personal owner contact details, no restricted floor plans, no security-sensitive layouts.
 */
const SAMPLE_BUILDING_RECORD_FIXTURES = [
  {
    id: 'rec-expired-market',
    buildingName: 'Ward 14 Municipal Mercantile Complex',
    locality: 'Central Market Ward, Sector 4 (Public Municipal Property)',
    jurisdictionId: 'maharashtra_mfb',
    buildingCategory: 'mercantile',
    isMixedUse: false,
    authority: 'Mumbai Fire Brigade (BMC)',
    documentType: 'final_noc',
    officialDocumentTitle: 'Final CFO Fire NOC',
    referenceNumber: 'MFB/NOC/2024/11842',
    documentDate: '2024-02-10',
    validityEndDate: '2025-02-09',
    lastInspectionDate: '2024-02-02',
    renewalStatus: 'not_filed_or_overdue',
    sourceConfirmed: true,
    userSubmittedUnverified: false,
    sourceReferences: [
      {
        label: 'Maharashtra Fire Services Public Register Entry #11842',
        url: 'https://mahafireservice.gov.in',
        publishedDate: '2024-02-10',
        reportedStatus: 'expired',
        validityEndDate: '2025-02-09',
      },
    ],
    notices: [
      {
        id: 'not-mkt-1',
        type: 'compliance_notice',
        title: 'Annual Form-B & Renewal Overdue Reminder',
        referenceNumber: 'MFB/SEC6/2025/0912',
        issuedDate: '2025-05-18',
        status: 'active',
        summary: 'Public register reflects Form-B/annual renewal overdue past 2025-02-09 validity date.',
        sourceUrl: 'https://mahafireservice.gov.in',
      },
    ],
    disclosureNotes:
      'Public record shows an expired Final CFO Fire NOC. Expiry indicates the public renewal record has lapsed; physical safety can only be assessed by an authorized Fire Officer inspection.',
  },
  {
    id: 'rec-pending-hospital',
    buildingName: 'Janakpuri District Polyclinic & Outpatient Block',
    locality: 'Institutional Area, West Zone',
    jurisdictionId: 'delhi_dfs',
    buildingCategory: 'institutional_hospital',
    isMixedUse: false,
    authority: 'Delhi Fire Service (DFS)',
    documentType: 'renewal',
    officialDocumentTitle: 'Renewal of Fire Safety Certificate (Form J Docket)',
    referenceNumber: 'DFS/FSC/REN/2026/04921',
    documentDate: '2026-03-22',
    validityEndDate: '2026-03-15',
    lastInspectionDate: '2023-03-16',
    renewalStatus: 'pending_inspection',
    pendingApplicationNumber: 'OBPS-DFS-2026-88412',
    sourceConfirmed: true,
    userSubmittedUnverified: false,
    sourceReferences: [
      {
        label: 'Delhi Fire Service FSC Renewal Status Docket',
        url: 'https://dfs.delhigovt.nic.in',
        publishedDate: '2026-03-22',
        reportedStatus: 'pending_renewal',
        validityEndDate: '2026-03-15',
      },
    ],
    notices: [
      {
        id: 'not-hosp-1',
        type: 'inspection',
        title: 'Renewal Site Inspection Scheduled',
        referenceNumber: 'DFS/INSP/2026/1140',
        issuedDate: '2026-04-04',
        status: 'active',
        summary: 'Renewal application received on 2026-03-22; field verification by Divisional Officer pending.',
        sourceUrl: 'https://dfs.delhigovt.nic.in',
      },
    ],
    disclosureNotes:
      'Prior FSC validity ended on 2026-03-15 while renewal docket OBPS-DFS-2026-88412 is awaiting physical inspection. A pending renewal application is not an active renewed certificate.',
  },
  {
    id: 'rec-amended-auditorium',
    buildingName: 'Kalaignar Civic Auditorium & Public Convention Hall',
    locality: 'Civic Cultural Precinct, Zone II',
    jurisdictionId: 'tamil_nadu_tnfrs',
    buildingCategory: 'assembly_public',
    isMixedUse: false,
    authority: 'Tamil Nadu Fire and Rescue Services Department (TNFRS)',
    documentType: 'compliance_notice',
    officialDocumentTitle: 'Amended Compliance & Rectification Notice',
    referenceNumber: 'TNFRS/CHN/2026/331-CORR',
    documentDate: '2026-03-28',
    validityEndDate: '2026-11-30',
    lastInspectionDate: '2026-03-24',
    renewalStatus: 'active_with_amended_notice',
    sourceConfirmed: true,
    userSubmittedUnverified: false,
    sourceReferences: [
      {
        label: 'TNFRS Public Compliance Corrigendum #331-CORR',
        url: 'https://tnfrs.tn.gov.in',
        publishedDate: '2026-03-28',
        reportedStatus: 'amended_notice',
        validityEndDate: '2026-11-30',
      },
    ],
    notices: [
      {
        id: 'not-aud-1',
        type: 'compliance_notice',
        title: 'Initial Deficiency Memo (Sprinkler Pump & Signage)',
        referenceNumber: 'TNFRS/CHN/2026/331',
        issuedDate: '2026-02-12',
        status: 'superseded',
        summary: 'Cited jockey pump pressure drop and east foyer exit sign illumination defect.',
        sourceUrl: 'https://tnfrs.tn.gov.in',
      },
      {
        id: 'not-aud-2',
        type: 'compliance_notice',
        title: 'Corrigendum & Amended Compliance Order',
        referenceNumber: 'TNFRS/CHN/2026/331-CORR',
        issuedDate: '2026-03-28',
        status: 'amended',
        amendsNoticeId: 'not-aud-1',
        supersedesReference: 'TNFRS/CHN/2026/331',
        summary:
          'Recorded pump rectification on 2026-03-24 re-inspection and amended compliance timeline for secondary acoustic door signage to 2026-05-15.',
        sourceUrl: 'https://tnfrs.tn.gov.in',
      },
    ],
    disclosureNotes:
      'Notice TNFRS/CHN/2026/331 was superseded by corrigendum TNFRS/CHN/2026/331-CORR after partial compliance verification on 2026-03-24.',
  },
  {
    id: 'rec-mixed-use-plaza',
    buildingName: 'Metro Link Mixed-Use Civic Plaza (Commercial + Residential)',
    locality: 'Transit Corridor Block B',
    jurisdictionId: 'maharashtra_mfb',
    buildingCategory: 'mixed_use',
    isMixedUse: true,
    authority: 'Mumbai Fire Brigade (BMC)',
    documentType: 'final_noc',
    officialDocumentTitle: 'Composite Building Final Fire NOC + Wing Renewals',
    referenceNumber: 'MFB/MIX/2025/7042',
    documentDate: '2025-01-20',
    validityEndDate: '2026-01-19',
    lastInspectionDate: '2025-01-12',
    renewalStatus: 'wing_discrepancy',
    sourceConfirmed: true,
    userSubmittedUnverified: false,
    mixedUseComponents: [
      {
        componentName: 'Podium & Ground–2nd Floors (Group F: Mercantile Retail)',
        occupancyGroup: 'mercantile',
        renewalCycle: '1 year',
        referenceNumber: 'MFB/MIX/F/2025/7042-A',
        documentDate: '2025-01-20',
        validityEndDate: '2026-01-19',
        componentStatus: 'expired',
      },
      {
        componentName: 'Upper Tower Floors 4–14 (Group A: Residential)',
        occupancyGroup: 'residential_high_rise',
        renewalCycle: '3 years',
        referenceNumber: 'MFB/MIX/A/2025/7042-B',
        documentDate: '2025-01-20',
        validityEndDate: '2028-01-19',
        componentStatus: 'active_verified',
      },
    ],
    sourceReferences: [
      {
        label: 'BMC / MFB Mixed-Use Fire Compliance Ledger #7042',
        url: 'https://mahafireservice.gov.in',
        publishedDate: '2025-01-20',
        reportedStatus: 'expired',
        validityEndDate: '2026-01-19',
      },
    ],
    notices: [
      {
        id: 'not-mix-1',
        type: 'compliance_notice',
        title: 'Mixed-Use Podium Mercantile Renewal Lapsed',
        referenceNumber: 'MFB/MIX/2026/0219',
        issuedDate: '2026-02-20',
        status: 'active',
        summary:
          'Upper residential tower NOC remains within 3-year cycle (2028-01-19), while commercial podium renewal expired on 2026-01-19. Strictest composite-use rule governs shared exits and risers.',
        sourceUrl: 'https://mahafireservice.gov.in',
      },
    ],
    disclosureNotes:
      'Mixed-use buildings can have differing renewal intervals per occupancy wing, but shared egress, fire pumps, and refuge floors are governed by the strictest component status.',
  },
  {
    id: 'rec-conflicting-transit',
    buildingName: 'Kempegowda Regional Bus Terminal & Concourse',
    locality: 'Transport Hub Division, Central Circle',
    jurisdictionId: 'karnataka_ksfes',
    buildingCategory: 'assembly_public',
    isMixedUse: false,
    authority: 'Karnataka State Fire and Emergency Services (KSFES)',
    documentType: 'final_noc',
    officialDocumentTitle: 'Fire Clearance Certificate (FCC)',
    referenceNumber: 'KSFES/FCC/2025/5519',
    documentDate: '2025-06-14',
    validityEndDate: '2026-06-13',
    lastInspectionDate: '2026-03-02',
    renewalStatus: 'conflicting_disclosures',
    sourceConfirmed: false,
    userSubmittedUnverified: false,
    sourceReferences: [
      {
        label: 'Municipal Trade & Building Licence Portal Snapshot',
        url: 'https://bpas.bbmp.gov.in',
        publishedDate: '2025-06-14',
        reportedStatus: 'active_verified',
        validityEndDate: '2026-06-13',
      },
      {
        label: 'KSFES Fire Prevention Inspection Register',
        url: 'https://ksfes.karnataka.gov.in',
        publishedDate: '2026-03-05',
        reportedStatus: 'compliance_notice_withheld',
        validityEndDate: '2026-03-05',
      },
    ],
    notices: [
      {
        id: 'not-trn-1',
        type: 'compliance_notice',
        title: 'KSFES Surprise Inspection Rectification Notice',
        referenceNumber: 'KSFES/INSP/2026/0881',
        issuedDate: '2026-03-05',
        status: 'active',
        summary:
          'Municipal portal continues to display active FCC until 2026-06-13, whereas KSFES register records a 2026-03-05 rectification notice pending re-inspection.',
        sourceUrl: 'https://ksfes.karnataka.gov.in',
      },
    ],
    disclosureNotes:
      'Conflicting public records detected between the municipal licensing portal and KSFES inspection register. Neither entry declares the building physically safe or unsafe; verify directly with KSFES.',
  },
  {
    id: 'rec-missing-college',
    buildingName: 'District Polytechnic Academic & Workshop Block',
    locality: 'Industrial Estate Road, Ward 7',
    jurisdictionId: 'unlisted_municipality',
    buildingCategory: 'educational',
    isMixedUse: false,
    authority: '',
    documentType: 'inspection',
    officialDocumentTitle: '',
    referenceNumber: '',
    documentDate: '',
    validityEndDate: '',
    lastInspectionDate: '',
    renewalStatus: 'records_unavailable',
    sourceConfirmed: false,
    userSubmittedUnverified: false,
    sourceReferences: [],
    notices: [],
    disclosureNotes:
      'Public fire NOC and inspection records for this jurisdiction are not published online. Missing records must not be interpreted as either valid clearance or confirmed non-compliance.',
  },
];

export const SAMPLE_BUILDING_RECORDS = SAMPLE_BUILDING_RECORD_FIXTURES.map((record) => ({
  ...record,
  dataProvenance: 'synthetic_fixture',
}));

/**
 * Citizen observation checklist for reporting visibly unsafe public-area conditions
 * without trespassing, requesting restricted floor plans, or exposing personal data.
 */
export const CITIZEN_HAZARD_CHECKLIST = [
  {
    id: 'chk-blocked-exits',
    label: 'Blocked, chained, or padlocked public exit doors or staircases',
    guidance:
      'Note only publicly visible lobby, corridor, or external escape door obstructions—do not enter restricted service areas.',
  },
  {
    id: 'chk-fire-lane',
    label: 'Obstructed external fire-tender access lane or hydrant pillar',
    guidance:
      'Observe whether municipal fire-engine turning space or roadside fire hydrants are visibly walled off or permanently encroached.',
  },
  {
    id: 'chk-extinguishers',
    label: 'Missing, visibly damaged, or expired public-corridor fire extinguishers',
    guidance:
      'Record floor/corridor location and visible inspection tag date if legible from a public area.',
  },
  {
    id: 'chk-exit-signage',
    label: 'Missing or unlit emergency exit signage in public assembly areas',
    guidance:
      'Applies to public halls, hospital waiting corridors, and market concourses during operating hours.',
  },
  {
    id: 'chk-electrical-storage',
    label: 'Combustible storage or exposed wiring inside common stairwells or ramps',
    guidance:
      'Document visible corridor/stairwell hazards factually without alleging criminal intent or publishing personal names.',
  },
];
