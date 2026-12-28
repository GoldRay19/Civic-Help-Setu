/**
 * Government Student Hostel Facility Rules, Inspection Disclosure and Complaint Route Directory
 * NSOC26 Level 3 Feature #3176
 *
 * Editorial & Accuracy Rules:
 * - Every substantive government-facing claim links to a real authoritative sourceId in SOURCES.
 * - Never invent individual hostel names, room counts, warden names, private phone numbers,
 *   live vacancies, inspection findings, or legal outcomes.
 * - Keep private resident information (names, room numbers, schedules, identities) completely out.
 * - Explicitly distinguish verified current rules, stale (>90 days), superseded, unavailable,
 *   and broken-link states so citizens and maintainers see data quality honestly.
 * - Mark unverified amenities as unknown, not available.
 */

// ============================================================
// Schema version and reference date
// ============================================================

export const DATA_SCHEMA_VERSION = '2026-12-26.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-26';
export const STALE_THRESHOLD_DAYS = 90;

/**
 * Supported UI languages for localisation.
 */
export const SUPPORTED_UI_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
]);

/**
 * Authoritative government sources. Every URL is an official public portal or guideline entry point.
 * Sources are the ground-truth references that hostel records link to.
 */
export const SOURCES = [
  {
    id: 'src-mosje-main',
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
      'Umbrella policy portal. Erstwhile Babu Jagjivan Ram Chhatrawas Yojana (BJRCY) hostel construction component merged into PM-AJAY with 100% central assistance for SC hostel construction.',
  },
  {
    id: 'src-pib-pmajay',
    title: 'PIB Release — PM-AJAY Merger of SC Hostel Component',
    publisher: 'Press Information Bureau, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://pib.gov.in/',
    publicationDate: '2022-03-29',
    effectiveDate: '2021-04-01',
    lastVerifiedDate: '2026-12-20',
    status: 'verified',
    linkHealth: 'reachable',
    version: '2022-release',
    notes:
      'Public information note documenting restructuring of SC boys and girls hostel funding ratios under PM-AJAY. Verify scheme-specific circulars directly on socialjustice.gov.in.',
  },
  {
    id: 'src-mwcd-sakhi',
    title: 'Ministry of Women & Child Development — Mission Shakti / Sakhi Niwas',
    publisher: 'Ministry of Women & Child Development, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://wcd.gov.in/',
    publicationDate: '2022-07-14',
    effectiveDate: '2022-04-01',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'Mission Shakti (Samarthya)',
    notes:
      'Official ministry portal hosting Mission Shakti guidelines and Sakhi Niwas (Working Women Hostel) framework, including state/UT functional hostel directory references.',
  },
  {
    id: 'src-mota-main',
    title: 'Ministry of Tribal Affairs — ST Hostel Scheme Guidelines',
    publisher: 'Ministry of Tribal Affairs, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://tribal.nic.in/',
    publicationDate: '2018-04-01',
    effectiveDate: '2018-04-01',
    lastVerifiedDate: '2026-12-18',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'CSS-ST-Hostels',
    notes:
      'Centrally Sponsored Scheme of Hostels for ST Girls (100% central assistance) and Boys (50:50 with states; 100% for UT/LWE districts as published).',
  },
  {
    id: 'src-nests-emrs',
    title: 'NESTS — Eklavya Model Residential Schools (EMRS) Guidelines & Circulars',
    publisher: 'National Education Society for Tribal Students, MoTA',
    jurisdiction: 'Central / All India',
    url: 'https://nests.tribal.gov.in/',
    publicationDate: '2023-06-01',
    effectiveDate: '2023-06-01',
    lastVerifiedDate: '2026-12-22',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'EMRS-SOP-2023',
    notes:
      'Publishes residential school safety norms for girls hostels, warden/house-master duty frameworks, and mess/hygiene SOPs.',
  },
  {
    id: 'src-mh-hmas',
    title: 'Maharashtra Hostel Management System (Social Justice & Special Assistance)',
    publisher: 'Social Justice & Special Assistance Department, Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    url: 'https://hmas.mahait.org/',
    publicationDate: '2023-06-15',
    effectiveDate: '2023-06-15',
    lastVerifiedDate: '2026-12-24',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'HMAS-current',
    notes:
      'Official online application route for direct admission to government-run backward class boys and girls hostels in Maharashtra.',
  },
  {
    id: 'src-mh-mahadbt',
    title: 'MahaDBT Portal — Hostel Maintenance Allowance Schemes',
    publisher: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    url: 'https://mahadbt.maharashtra.gov.in/',
    publicationDate: '2024-01-10',
    effectiveDate: '2024-01-10',
    lastVerifiedDate: '2026-12-20',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'MahaDBT-1.0',
    notes:
      'Official portal for department scholarship and hostel maintenance allowance schemes (e.g., Dr. Panjabrao Deshmukh Hostel Maintenance Allowance).',
  },
  {
    id: 'src-mh-mahadbt2',
    title: 'MahaDBT 2.0 Portal (Updated Platform Reference)',
    publisher: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    url: 'https://mahadbt2.maharashtra.gov.in/',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    lastVerifiedDate: '2026-12-20',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'MahaDBT-2.0',
    notes:
      'Updated Maharashtra DBT platform entry point. Applicants should confirm which portal version is active for their specific academic cycle and department.',
  },
  {
    id: 'src-ka-swd',
    title: 'Karnataka Social Welfare Department Portal',
    publisher: 'Social Welfare Department, Government of Karnataka',
    jurisdiction: 'Karnataka',
    url: 'https://swd.karnataka.gov.in/',
    publicationDate: '2024-05-01',
    effectiveDate: '2024-05-01',
    lastVerifiedDate: '2026-12-21',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'SWD-KA',
    notes:
      'Official department portal covering pre-matric and post-matric SC student hostel circulars and district office directories.',
  },
  {
    id: 'src-ka-shp',
    title: 'Karnataka State Hostel Portal (BCWD / SHP)',
    publisher: 'Backward Classes Welfare Department, Government of Karnataka',
    jurisdiction: 'Karnataka',
    url: 'https://shp.karnataka.gov.in/',
    publicationDate: '2024-06-01',
    effectiveDate: '2024-06-01',
    lastVerifiedDate: '2026-08-12',
    status: 'stale',
    linkHealth: 'reachable',
    version: 'SHP-KA',
    notes:
      'Centralized admission portal reference for Karnataka backward classes welfare hostels. Last verified more than 90 days ago — re-verify current cycle dates directly.',
  },
  {
    id: 'src-ka-swdhmis',
    title: 'Karnataka SWD Hostel Management Information System (SWDHMIS)',
    publisher: 'Social Welfare Department, Government of Karnataka',
    jurisdiction: 'Karnataka',
    url: 'https://swdhmis.karnataka.gov.in/',
    publicationDate: '2024-05-15',
    effectiveDate: '2024-05-15',
    lastVerifiedDate: '2026-09-01',
    status: 'stale',
    linkHealth: 'reachable',
    version: 'SWDHMIS-KA',
    notes:
      'Department management portal reference for SC hostel tracking. Re-verification overdue (>90 days).',
  },
  {
    id: 'src-tn-nallosai',
    title: 'Tamil Nadu Nallosai — Adi Dravidar & Tribal Welfare Hostel Portal',
    publisher: 'Adi Dravidar and Tribal Welfare Department, Government of Tamil Nadu',
    jurisdiction: 'Tamil Nadu',
    url: 'https://nallosai.tn.gov.in/',
    publicationDate: '2025-05-01',
    effectiveDate: '2025-05-01',
    lastVerifiedDate: '2026-12-23',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'Nallosai-TN',
    notes:
      'Official online application portal for government-run Adi Dravidar and Tribal Welfare student hostels in Tamil Nadu.',
  },
  {
    id: 'src-tn-adw',
    title: 'Tamil Nadu Directorate of Adi Dravidar Welfare',
    publisher: 'Government of Tamil Nadu',
    jurisdiction: 'Tamil Nadu',
    url: 'https://tnadw.tn.gov.in/',
    publicationDate: '2024-04-01',
    effectiveDate: '2024-04-01',
    lastVerifiedDate: '2026-12-23',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'TNADW-portal',
    notes:
      'Department notices, hostel welfare policy links, and post-matric scholarship references.',
  },
  {
    id: 'src-tn-bcmbc',
    title: 'Tamil Nadu BC, MBC & Minorities Welfare Portal',
    publisher: 'BC, MBC and Minorities Welfare Department, Government of Tamil Nadu',
    jurisdiction: 'Tamil Nadu',
    url: 'https://bcmbcmw.tn.gov.in/',
    publicationDate: '2023-07-01',
    effectiveDate: '2023-07-01',
    lastVerifiedDate: '2026-12-19',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'BCMBCMW-TN',
    notes:
      'Official portal for BC, MBC, and Minorities student hostels. Specimen application routes may also be handled via district offices or wardens.',
  },
  {
    id: 'src-moma-main',
    title: 'Ministry of Minority Affairs — Official Portal',
    publisher: 'Ministry of Minority Affairs, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://minorityaffairs.gov.in/',
    publicationDate: '2023-01-01',
    effectiveDate: '2023-01-01',
    lastVerifiedDate: '2026-12-18',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'MoMA-current',
    notes:
      'Central ministry portal covering minority student welfare schemes and linked state hosteller notices.',
  },
  {
    id: 'src-nsp',
    title: 'National Scholarship Portal (NSP)',
    publisher: 'Ministry of Electronics & Information Technology, Government of India',
    jurisdiction: 'Central / All India',
    url: 'https://scholarships.gov.in/',
    publicationDate: '2024-06-01',
    effectiveDate: '2024-06-01',
    lastVerifiedDate: '2026-12-26',
    status: 'verified',
    linkHealth: 'reachable',
    version: 'NSP-current',
    notes:
      'Common scholarship and hosteller allowance portal used alongside state hostel admissions.',
  },
  {
    id: 'src-cpgrams',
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
      'Instant unique registration ID upon filing. Standard disposal timeline updated to 21 days; appeals may be filed within 30 days of closure with citizen feedback.',
  },
  {
    id: 'src-darpg',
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
    id: 'src-india-gov-states',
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
  {
    id: 'src-legacy-bjrcy',
    title: 'Legacy BJRCY Standalone Hostel Circular (Superseded by PM-AJAY)',
    publisher: 'Department of Social Justice & Empowerment (Archived)',
    jurisdiction: 'Central / All India',
    url: 'http://socialjustice.nic.in/legacy-bjrcy-hostel-notice',
    publicationDate: '2019-06-01',
    effectiveDate: '2019-06-01',
    lastVerifiedDate: '2025-11-10',
    status: 'superseded',
    linkHealth: 'broken',
    version: 'BJRCY-archived-2019',
    supersededBy: 'src-mosje-main',
    notes:
      'Legacy HTTP-only reference from before the PM-AJAY merger. Flagged as broken/superseded so citizens are directed to socialjustice.gov.in instead.',
  },
  {
    id: 'src-unavailable-district-audit',
    title: 'District-Level Annual Hostel Inspection Register (Not Centrally Published)',
    publisher: 'Respective District Welfare / Directorate Offices',
    jurisdiction: 'Central / All India',
    url: '',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    status: 'unavailable',
    linkHealth: 'missing',
    version: 'not-published',
    notes:
      'Periodic facility inspection reports and corrective action orders are often held at the district office or state portal notice board rather than one central URL. Use the official state directory or RTI/grievance channels to request redacted public copies.',
  },
];

/**
 * Public hostel category & jurisdiction records.
 * Deliberately indexed at the official programme/district-directory level so no
 * unverified individual hostel names, room counts, warden names, or private phone numbers are fabricated.
 * Each record attaches official source, issuing authority, jurisdiction, and verification dates.
 */
export const HOSTEL_RECORDS = [
  {
    id: 'hostel-central-pmajay-sc',
    name: 'PM-AJAY SC Boys & Girls Hostels (formerly BJRCY)',
    jurisdiction: 'Central / All India',
    district: 'All Districts (State-Implemented)',
    department: 'Social Justice & Empowerment',
    beneficiaryCategory: 'SC Students',
    hostelType: 'Student Hostel (Secondary to University)',
    schemeStatus: 'active_amended',
    sourceId: 'src-mosje-main',
    secondarySourceIds: ['src-pib-pmajay', 'src-legacy-bjrcy'],
    inspectionSourceId: 'src-unavailable-district-audit',
    publicationDate: '2021-04-01',
    effectiveDate: '2021-04-01',
    lastVerifiedDate: '2026-12-26',
    version: 'PM-AJAY v2 (post-BJRCY merger)',
    supersededNoticeId: 'src-legacy-bjrcy',
    conflictFlag: {
      hasConflict: true,
      summary:
        'Older state handouts still cite legacy BJRCY 50:50 boys-hostel funding rules; PM-AJAY unified SC hostel construction at 100% central assistance.',
    },
    eligibilityRules: [
      'Targets Scheduled Caste (SC) students enrolled in secondary, higher secondary, college, or university education.',
      'Priority is given to low-literacy districts, remote blocks, and areas with 20% or higher SC population lacking adequate residential facilities.',
      'Actual annual admission income ceilings, seat quotas, and merit rules are notified by the implementing State/UT or university.',
    ],
    applicationAuthority: {
      title: 'District Social Welfare Officer / Institution Nodal',
      jurisdiction: 'State / UT Implementing Agency',
    },
    feeSchedule: {
      tuition: 'No tuition fee (fully funded under PM-AJAY)',
      deposit: 'Refundable security deposit as per state circular',
      annualMaintenance: 'Included in central assistance',
      cautionFee: 'Refundable at admission closure',
      notes: 'No per-student fee is charged. Confirm current written fee schedule with the district office.',
    },
    admissionDocuments: [
      'Caste certificate issued by the competent authority',
      'Institution enrolment / bonafide certificate for the current academic year',
      'Income certificate (where required by the State/UT admission notice)',
      'Address / distance proof as specified in the hostel prospectus',
    ],
    applicationWindow: {
      status: 'not_disclosed',
      cycleLabel: 'Academic Year 2026–27 (State-specific)',
      opensOn: null,
      closesOn: null,
      portalSourceId: 'src-india-gov-states',
      applicationLinkHealth: 'reachable',
      notes: 'Applications open through each State/UT Social Welfare portal or institution office; no single national deadline exists.',
    },
    waitlistNotice: {
      published: false,
      status: 'Check State/UT or institution notice board',
      summary: 'Waiting-list order and vacancy rounds are published locally by wardens/directorates. A waitlist entry never guarantees a seat.',
    },
    occupancyStandards: [
      'Published framework covers residential hostel construction, repair, and essential student amenities under PM-AJAY.',
      'Live bed counts and room-wise occupancy are NOT centrally published here — confirm current sanctioned capacity with the implementing office.',
    ],
    facilityCategories: [
      'Residential Dorms',
      'Study Space',
      'Sanitation & Water',
      'Repair & Maintenance',
    ],
    wardenContact: {
      roleTitle: 'Hostel Superintendent / Warden (District Implementing Agency)',
      channelType: 'Official State/District Directory',
      publicDirectoryUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
      contactStatus: 'directory_only',
      lastVerifiedDate: '2026-12-26',
      note: 'Individual warden phone numbers change on transfer and are not stored here to prevent outdated contacts.',
    },
    inspectionSummary: {
      availability: 'unavailable',
      statusLabel: 'Held at State / District Office',
      lastInspectionDate: null,
      correctiveActionNote:
        'Central portal does not host a unified live inspection PDF feed for every district hostel. Request redacted inspection/repair action summaries from the District Social Welfare Office.',
    },
    inspectionDisclosure: {
      availability: 'unavailable',
      note: 'District-level inspection registers are not published centrally. Use RTI or the district grievance counter to request redacted public summaries.',
    },
    escalationRoute: {
      level1: 'Hostel Superintendent / Warden (written complaint register with diary number)',
      level2: 'District Social Welfare Officer / Institution Head',
      level3: 'State Directorate of Social Justice & State Grievance Portal',
      level4: 'CPGRAMS (pgportal.gov.in) for central scheme compliance matters (21-day target disposal)',
      acknowledgementPractice: 'Always retain the written diary receipt or online grievance registration ID.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department, and jurisdiction from official sources.',
      'Verify the current fee schedule and payment mode in writing from the district office.',
      'Record the application window dates and portal URL from the official notice.',
      'Note the warden/superintendent contact role title (do not record personal phone numbers).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Request a signed diary number or online grievance registration ID when submitting.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Keep a personal copy of the submitted complaint and any acknowledgement receipt.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
  {
    id: 'hostel-mh-bc-student',
    name: 'Maharashtra Govt. Backward Class Boys & Girls Hostels',
    jurisdiction: 'Maharashtra',
    district: 'Multiple Districts (Pune, Nagpur, Mumbai & others via HMAS)',
    department: 'Social Justice & Special Assistance (Maharashtra)',
    beneficiaryCategory: 'SC / Backward Class Students',
    hostelType: 'Student Hostel (School & College)',
    schemeStatus: 'active',
    sourceId: 'src-mh-hmas',
    secondarySourceIds: ['src-mh-mahadbt', 'src-mh-mahadbt2'],
    inspectionSourceId: 'src-mh-hmas',
    publicationDate: '2023-06-15',
    effectiveDate: '2023-06-15',
    lastVerifiedDate: '2026-12-24',
    version: 'HMAS / MahaDBT 2026',
    supersededNoticeId: null,
    conflictFlag: {
      hasConflict: true,
      summary:
        'Both MahaDBT 1.0 (mahadbt.maharashtra.gov.in) and MahaDBT 2.0 (mahadbt2.maharashtra.gov.in) are publicly referenced for maintenance allowance schemes. Confirm the active portal before submitting.',
    },
    eligibilityRules: [
      'Direct admission applications to Maharashtra Social Justice backward class hostels are routed through the official HMAS portal.',
      'Separate hostel maintenance allowance applications (where not residing in a government hostel) are routed via MahaDBT.',
      'Course-level, domicile, and annual income eligibility must be verified from the current year notice on HMAS.',
    ],
    applicationAuthority: {
      title: 'Assistant Commissioner, Social Welfare (District Office)',
      jurisdiction: 'District Social Justice Office, Maharashtra',
    },
    feeSchedule: {
      tuition: 'No tuition fee (state-funded)',
      deposit: 'Refundable security deposit as per HMAS circular',
      annualMaintenance: 'Included in scheme provisions',
      cautionFee: 'Refundable at admission closure',
      notes: 'Confirm the current written fee schedule on the HMAS portal before paying.',
    },
    admissionDocuments: [
      'Domicile and caste/category certificates',
      'Previous academic mark sheet and current admission receipt',
      'Income certificate matching the active notification ceiling',
      'Bank account seeding proof if applying for maintenance allowance',
    ],
    applicationWindow: {
      status: 'closed',
      cycleLabel: 'Academic Year 2026–27 Primary Cycle (Verify Spot/Vacancy Rounds)',
      opensOn: '2026-06-01',
      closesOn: '2026-08-31',
      portalSourceId: 'src-mh-hmas',
      applicationLinkHealth: 'reachable',
      notes: 'Dates shown reflect typical mid-year window boundaries for demonstration; always verify exact extension/round dates on hmas.mahait.org.',
    },
    waitlistNotice: {
      published: true,
      status: 'Portal Merit / Round Notices (Verify on HMAS)',
      summary: 'Merit and waiting-list rounds are posted on the official portal. Do not pay intermediaries for allotment.',
    },
    occupancyStandards: [
      'Hostel capacity and category allocations follow state Social Justice department norms published per hostel on HMAS.',
      'Room-level resident occupancy and student identities are excluded from this public explorer.',
    ],
    facilityCategories: [
      'Residential Dorms',
      'Mess / Meals',
      'Study Space',
      'Sanitation & Water',
    ],
    wardenContact: {
      roleTitle: 'Hostel Warden / Assistant Commissioner (Social Welfare)',
      channelType: 'HMAS Official Portal Directory',
      publicDirectoryUrl: 'https://hmas.mahait.org/',
      contactStatus: 'directory_only',
      lastVerifiedDate: '2026-12-24',
      note: 'Use the HMAS district/hostel lookup for current office contact routes rather than cached third-party lists.',
    },
    inspectionSummary: {
      availability: 'partial',
      statusLabel: 'Portal Reference Only — District Audit Notices Local',
      lastInspectionDate: null,
      correctiveActionNote:
        'Check HMAS circulars or the district Assistant Commissioner (Social Welfare) notice board for published repair/corrective action orders.',
    },
    inspectionDisclosure: {
      availability: 'partial',
      note: 'District-level inspection notices are referenced via HMAS circulars; full inspection PDFs are not centrally published.',
    },
    escalationRoute: {
      level1: 'Hostel Warden / Superintendent',
      level2: 'Assistant Commissioner, Social Welfare (District Office)',
      level3: 'Commissioner, Social Welfare, Maharashtra / State Grievance Portal',
      level4: 'Official RTI / CPGRAMS escalation if unresolved',
      acknowledgementPractice: 'Keep the HMAS application ID and written grievance receipt.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department (Social Justice, Maharashtra), and jurisdiction from the HMAS portal.',
      'Verify the current fee schedule and payment mode in writing from the HMAS circular.',
      'Record the application window dates (opens 2026-06-01, closes 2026-08-31) and portal URL.',
      'Note the warden contact role title from the HMAS directory (do not record personal phone numbers).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Submit via the HMAS official grievance register or portal and save the application/reference ID.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Keep a personal copy of the submitted complaint and any acknowledgement receipt.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
  {
    id: 'hostel-ka-sc-bcwd',
    name: 'Karnataka Pre-Matric & Post-Matric Student Hostels (SWD / BCWD)',
    jurisdiction: 'Karnataka',
    district: 'Multiple Districts (Bengaluru Urban, Mysuru, Dharwad & others)',
    department: 'Social Welfare & Backward Classes Welfare (Karnataka)',
    beneficiaryCategory: 'SC / ST / OBC Students',
    hostelType: 'Student Hostel (Pre-Matric & Post-Matric)',
    schemeStatus: 'active',
    sourceId: 'src-ka-swd',
    secondarySourceIds: ['src-ka-shp', 'src-ka-swdhmis'],
    inspectionSourceId: 'src-ka-swdhmis',
    publicationDate: '2024-05-01',
    effectiveDate: '2024-05-01',
    lastVerifiedDate: '2026-08-12',
    version: 'SHP / SWDHMIS',
    supersededNoticeId: null,
    conflictFlag: {
      hasConflict: false,
      summary: null,
    },
    eligibilityRules: [
      'Covers Pre-Matric and Post-Matric students belonging to eligible SC, ST, and Backward Classes categories under respective Karnataka departments.',
      'Online admission and seat allotment are managed via SWD / State Hostel Portal (SHP).',
      'Check academic year eligibility, category income ceiling, and renewal rules directly on swd.karnataka.gov.in or shp.karnataka.gov.in.',
    ],
    applicationAuthority: {
      title: 'Taluk Social Welfare Officer / BCWD District Officer',
      jurisdiction: 'Karnataka District Welfare Offices',
    },
    feeSchedule: {
      tuition: 'No tuition fee (state-funded)',
      deposit: 'Refundable security deposit as per Karnataka circular',
      annualMaintenance: 'Included in scheme provisions',
      cautionFee: 'Refundable at admission closure',
      notes: 'Confirm the current written fee schedule on the SWD or SHP portal before paying.',
    },
    admissionDocuments: [
      'Caste and income certificate RD number (as accepted on Karnataka portal)',
      'Institution admission / student ID (SATS / SSP ID where applicable)',
      'Previous qualifying exam result',
      'Residence proof / distance criteria declaration',
    ],
    applicationWindow: {
      status: 'stale_notice',
      cycleLabel: '2026–27 Window (Re-verification Overdue)',
      opensOn: '2026-05-15',
      closesOn: '2026-07-31',
      portalSourceId: 'src-ka-shp',
      applicationLinkHealth: 'stale',
      notes: 'SHP and SWDHMIS links were last verified over 90 days ago; check current admission notices directly before relying on dates.',
    },
    waitlistNotice: {
      published: false,
      status: 'Portal Status Login Required',
      summary: 'Individual allotment/waitlist outcomes are kept private inside the applicant portal login and are never published publicly here.',
    },
    occupancyStandards: [
      'Sanctioned intake and hostel type (Pre-Matric vs Post-Matric, Boys vs Girls) are defined in department orders.',
      'Live vacant bed figures must be checked directly with the taluk/district welfare office or official portal.',
    ],
    facilityCategories: [
      'Residential Dorms',
      'Mess / Meals',
      'Sanitation & Water',
      'Digital Portal Tracking',
    ],
    wardenContact: {
      roleTitle: 'Hostel Warden / Taluk Social Welfare Officer',
      channelType: 'Official Department Portal (Stale Verification)',
      publicDirectoryUrl: 'https://swd.karnataka.gov.in/',
      contactStatus: 'outdated',
      lastVerifiedDate: '2026-08-12',
      note: 'Contact verification is older than 90 days. Treat directory entries as stale until re-verified by maintainers.',
    },
    inspectionSummary: {
      availability: 'stale',
      statusLabel: 'Inspection Route Needs Re-verification',
      lastInspectionDate: null,
      correctiveActionNote:
        'SWDHMIS oversight portal verification is overdue. Confirm whether district inspection orders or social audits were updated after August 2026.',
    },
    inspectionDisclosure: {
      availability: 'stale',
      note: 'Inspection records held by SWDHMIS are overdue for re-verification. Confirm current status with the district officer.',
    },
    escalationRoute: {
      level1: 'Hostel Warden (written complaint register)',
      level2: 'Taluk Social Welfare / BCWD Officer',
      level3: 'Deputy Director (District Social Welfare Office)',
      level4: 'State Directorate / Karnataka Public Grievance Route',
      acknowledgementPractice: 'Record the written submission date and portal acknowledgement number.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department (SWD / BCWD), and jurisdiction from the official portal.',
      'Verify the current fee schedule and payment mode in writing from the portal circular.',
      'Record the application window dates and note that the notice is stale (>90 days since verification).',
      'Note the warden contact role title from the portal (contact status is outdated — re-verify before use).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Submit via the official complaint register at the taluk level and obtain a receipt number.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Record the written submission date and portal acknowledgement number for tracking.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
  {
    id: 'hostel-tn-adw-bcmbc',
    name: 'Tamil Nadu Adi Dravidar, Tribal & BC/MBC Welfare Student Hostels',
    jurisdiction: 'Tamil Nadu',
    district: 'Multiple Districts (Chennai, Madurai, Coimbatore & others)',
    department: 'Adi Dravidar, Tribal & BC/MBC Welfare (Tamil Nadu)',
    beneficiaryCategory: 'SC / ST / BC / MBC / Minority Students',
    hostelType: 'Student Hostel (School & College)',
    schemeStatus: 'active',
    sourceId: 'src-tn-nallosai',
    secondarySourceIds: ['src-tn-adw', 'src-tn-bcmbc'],
    inspectionSourceId: 'src-tn-adw',
    publicationDate: '2025-05-01',
    effectiveDate: '2025-05-01',
    lastVerifiedDate: '2026-12-23',
    version: 'Nallosai-2025+',
    supersededNoticeId: null,
    conflictFlag: {
      hasConflict: false,
      summary: null,
    },
    eligibilityRules: [
      'Adi Dravidar and Tribal Welfare student hostel applications are accepted online via the official Nallosai portal (nallosai.tn.gov.in).',
      'BC, MBC & Minorities Welfare hostels also publish specimen/district office application routes via bcmbcmw.tn.gov.in.',
      'Community, parental income, and distance norms vary by school vs college hostel category — confirm current year notification.',
    ],
    applicationAuthority: {
      title: 'District Adi Dravidar / BC & MBC Welfare Officer',
      jurisdiction: 'Tamil Nadu District Welfare Offices',
    },
    feeSchedule: {
      tuition: 'No tuition fee (state-funded)',
      deposit: 'Refundable security deposit as per Tamil Nadu notification',
      annualMaintenance: 'Included in scheme provisions',
      cautionFee: 'Refundable at admission closure',
      notes: 'Confirm the current written fee schedule on the Nallosai or BC/MBC portal before paying.',
    },
    admissionDocuments: [
      'Community certificate',
      'Income certificate (where required)',
      'School/college admission confirmation',
      'Transfer / previous marksheet for fresh applicants',
    ],
    applicationWindow: {
      status: 'upcoming',
      cycleLabel: 'Next Academic Admission Window (2027–28)',
      opensOn: '2027-05-01',
      closesOn: '2027-06-30',
      portalSourceId: 'src-tn-nallosai',
      applicationLinkHealth: 'reachable',
      notes: 'Illustrative boundary check showing an upcoming future window. Exact 2027–28 dates are pending official Tamil Nadu notification.',
    },
    waitlistNotice: {
      published: false,
      status: 'Verify via Nallosai / District Welfare Office',
      summary: 'Admission shortlists and vacancy notices are issued by district welfare officers and hostel wardens.',
    },
    occupancyStandards: [
      'Separate hostels operate for school and college students across Adi Dravidar, Tribal, and BC/MBC/Minorities wings.',
      'No personal room assignments or student lists are published in this public guide.',
    ],
    facilityCategories: [
      'Residential Dorms',
      'Mess / Meals',
      'Study Space',
      'Sanitation & Water',
    ],
    wardenContact: {
      roleTitle: 'Hostel Warden / Matron & District Welfare Officer',
      channelType: 'Official State Department Portal',
      publicDirectoryUrl: 'https://tnadw.tn.gov.in/',
      contactStatus: 'directory_only',
      lastVerifiedDate: '2026-12-23',
      note: 'Use district office directories linked from tnadw.tn.gov.in or bcmbcmw.tn.gov.in.',
    },
    inspectionSummary: {
      availability: 'unavailable',
      statusLabel: 'District Inspection Summaries Not Centrally Linked',
      lastInspectionDate: null,
      correctiveActionNote:
        'Check district collectorate press releases or tnadw.tn.gov.in circulars for periodic inspection and repair updates.',
    },
    inspectionDisclosure: {
      availability: 'unavailable',
      note: 'District-level inspection summaries are not centrally linked. Use the district collectorate or RTI to request redacted public copies.',
    },
    escalationRoute: {
      level1: 'Hostel Warden / Matron (or confidential route if complaint involves staff)',
      level2: 'District Adi Dravidar / BC & MBC Welfare Officer',
      level3: 'Directorate of Adi Dravidar Welfare / BC & MBC Welfare',
      level4: 'District Collectorate Grievance Day / State Portal',
      acknowledgementPractice: 'Request a stamped acknowledgement slip at district grievance counters.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department (Adi Dravidar, Tribal & BC/MBC Welfare), and jurisdiction from the Nallosai portal.',
      'Verify the current fee schedule and payment mode in writing from the official notification.',
      'Record the application window dates (opens 2027-05-01, closes 2027-06-30) and portal URL.',
      'Note the warden contact role title from the district directory (do not record personal phone numbers).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Submit via the district grievance counter and request a stamped acknowledgement slip.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Request a stamped acknowledgement slip at the district grievance counter.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
  {
    id: 'hostel-central-mota-emrs',
    name: 'ST Hostels & Eklavya Model Residential School (EMRS) Hostels',
    jurisdiction: 'Central / All India',
    district: 'Scheduled / Tribal & LWE Districts',
    department: 'Ministry of Tribal Affairs / NESTS',
    beneficiaryCategory: 'ST Students',
    hostelType: 'Residential School & Student Hostel',
    schemeStatus: 'active',
    sourceId: 'src-nests-emrs',
    secondarySourceIds: ['src-mota-main'],
    inspectionSourceId: 'src-nests-emrs',
    publicationDate: '2023-06-01',
    effectiveDate: '2023-06-01',
    lastVerifiedDate: '2026-12-22',
    version: 'EMRS-SOP-2023 / CSS-ST',
    supersededNoticeId: null,
    conflictFlag: {
      hasConflict: false,
      summary: null,
    },
    eligibilityRules: [
      'CSS Hostels for ST Girls (100% central assistance) and ST Boys (50:50 state matching; 100% for UT/LWE districts) serve middle to university ST students.',
      'EMRS residential hostels serve ST students admitted through the published EMRS residential school criteria overseen by NESTS/state societies.',
      'Specific safety, entry, and escort protocols apply strictly to girls hostels under published NESTS circulars.',
    ],
    applicationAuthority: {
      title: 'State Tribal Welfare Society / District Tribal Welfare Officer',
      jurisdiction: 'State Tribal Welfare Department',
    },
    feeSchedule: {
      tuition: 'No tuition fee (centrally sponsored)',
      deposit: 'Refundable security deposit as per state directive',
      annualMaintenance: 'Included in central assistance',
      cautionFee: 'Refundable at admission closure',
      notes: 'Confirm the current fee structure with the state tribal welfare office.',
    },
    admissionDocuments: [
      'Scheduled Tribe (ST) certificate from competent authority',
      'School/institution enrolment or EMRS selection intimation',
      'Guardian emergency contact details (submitted privately to the school ONLY, never here)',
    ],
    applicationWindow: {
      status: 'not_disclosed',
      cycleLabel: 'Managed per State Tribal Society / University Cycle',
      opensOn: null,
      closesOn: null,
      portalSourceId: 'src-nests-emrs',
      applicationLinkHealth: 'reachable',
      notes: 'EMRS and ST hostel admission windows vary by state society and academic year.',
    },
    waitlistNotice: {
      published: false,
      status: 'Published by State Tribal Welfare Society',
      summary: 'Waitlists are managed locally per sanctioned intake.',
    },
    occupancyStandards: [
      'NESTS circulars publish residential duties for wardens/house masters, safety protocols for girls hostels (restricted male entry, visitor register, escort rules), and mess hygiene SOPs.',
      'Mess SOPs incorporate local cuisine and nutrition guidance including millets where applicable.',
    ],
    facilityCategories: [
      'Girls Safety Protocols',
      'Mess Hygiene SOP',
      'Warden Duty Standards',
      'Sanitation & Water',
    ],
    wardenContact: {
      roleTitle: 'Hostel Warden / House Master & School Principal',
      channelType: 'NESTS / State Tribal Welfare Directory',
      publicDirectoryUrl: 'https://nests.tribal.gov.in/',
      contactStatus: 'directory_only',
      lastVerifiedDate: '2026-12-22',
      note: 'Individual staff details are maintained by the respective school/state society.',
    },
    inspectionSummary: {
      availability: 'partial',
      statusLabel: 'Standard Operating Procedures Published (Site Audits Local)',
      lastInspectionDate: null,
      correctiveActionNote:
        'Operational circulars and safety SOPs are publicly hosted on nests.tribal.gov.in; school-specific inspection reports remain with state societies/district authorities.',
    },
    inspectionDisclosure: {
      availability: 'partial',
      note: 'Safety SOPs and operational circulars are published on nests.tribal.gov.in; school-specific inspection reports remain with state societies/district authorities.',
    },
    escalationRoute: {
      level1: 'Hostel Warden / House Master',
      level2: 'Principal of the EMRS / Institution Head (independent route for warden conduct)',
      level3: 'State Tribal Welfare Society / District Tribal Welfare Officer',
      level4: 'Ministry of Tribal Affairs / CPGRAMS (pgportal.gov.in)',
      acknowledgementPractice: 'Keep dated copies of written complaints and portal tracking IDs.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department (Tribal Affairs / NESTS), and jurisdiction from the NESTS portal.',
      'Verify the current fee structure and deposit terms with the state tribal welfare office.',
      'Record the application window status (typically not disclosed centrally; varies by state society).',
      'Note the warden contact role title from the directory (do not record personal phone numbers).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Submit via the state tribal welfare office or CPGRAMS and save the registration ID.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Keep dated copies of written complaints and portal tracking IDs.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
  {
    id: 'hostel-central-mwcd-sakhi',
    name: 'Sakhi Niwas — Working Women Hostels (Mission Shakti)',
    jurisdiction: 'Central / All India',
    district: 'All States & UTs (Functional Directory on MWCD Portal)',
    department: 'Ministry of Women & Child Development',
    beneficiaryCategory: 'Working Women & Trainees',
    hostelType: 'Worker Hostel (with Day-Care where available)',
    schemeStatus: 'active_amended',
    sourceId: 'src-mwcd-sakhi',
    secondarySourceIds: ['src-cpgrams'],
    inspectionSourceId: 'src-mwcd-sakhi',
    publicationDate: '2022-07-14',
    effectiveDate: '2022-04-01',
    lastVerifiedDate: '2026-12-26',
    version: 'Mission Shakti (Samarthya)',
    supersededNoticeId: null,
    conflictFlag: {
      hasConflict: false,
      summary: null,
    },
    eligibilityRules: [
      'Designed for single, widowed, divorced, separated, or married working women whose immediate families reside outside the same city/area.',
      'Women undergoing employment-related training are also eligible as per Mission Shakti / Sakhi Niwas guidelines.',
      'Preference is given to disadvantaged sections and women with physical disabilities; accompanied children (girls up to 18, boys up to 12) may stay with working mothers per scheme guidelines.',
    ],
    applicationAuthority: {
      title: 'Hostel Superintendent / Managing Committee (Implementing Agency)',
      jurisdiction: 'State Women & Child Development Department',
    },
    feeSchedule: {
      tuition: 'No tuition fee (scheme-funded)',
      deposit: 'Refundable security deposit as per MWCD guidelines',
      annualMaintenance: 'Included in scheme provisions',
      cautionFee: 'Refundable at admission closure',
      notes: 'Confirm the current written fee and deposit schedule with the implementing agency.',
    },
    admissionDocuments: [
      'Employment / training offer or verification letter',
      'Identity and address proof (submitted privately to the hostel office, NEVER to this guide)',
      'Income statement where required for rent tier calculation',
      'Child age proof if requesting accompanied-child accommodation',
    ],
    applicationWindow: {
      status: 'open',
      cycleLabel: 'Rolling / Enquiry-Based per Functional Hostel',
      opensOn: '2026-01-01',
      closesOn: '2026-12-31',
      portalSourceId: 'src-mwcd-sakhi',
      applicationLinkHealth: 'reachable',
      notes: 'Applications are handled continuously by individual functional Sakhi Niwas units subject to written vacancy checks.',
    },
    waitlistNotice: {
      published: false,
      status: 'Confirm directly with implementing agency',
      summary: 'Old directory listings do not indicate live bed availability. Always confirm written rent, deposit, and waitlist rules before visiting.',
    },
    occupancyStandards: [
      'Scheme guidelines specify safe, secure, conveniently located accommodation and day-care/crèche facilities where provisioned.',
      'Fee, deposit, refund, visitor, and safety terms must be obtained in writing from the implementing unit.',
    ],
    facilityCategories: [
      'Worker Safety & Security',
      'Day-Care / Crèche',
      'Accessibility Support',
      'Sanitation & Water',
    ],
    wardenContact: {
      roleTitle: 'Hostel Superintendent / Managing Committee (Implementing Agency)',
      channelType: 'MWCD Functional List Reference',
      publicDirectoryUrl: 'https://wcd.gov.in/',
      contactStatus: 'directory_only',
      lastVerifiedDate: '2026-12-26',
      note: 'Do not rely on unofficial broker listings or personal numbers; verify the functional unit via wcd.gov.in.',
    },
    inspectionSummary: {
      availability: 'partial',
      statusLabel: 'Grant / Guideline Docs Published — Unit Audits District-Held',
      lastInspectionDate: null,
      correctiveActionNote:
        'MWCD hosts Mission Shakti guidelines, functional state lists, and historical sanction docs; periodic unit inspection notes are held by state WCD/District offices.',
    },
    inspectionDisclosure: {
      availability: 'partial',
      note: 'Mission Shakti guidelines and functional state lists are published on wcd.gov.in; periodic unit inspection notes are held by state WCD/District offices.',
    },
    escalationRoute: {
      level1: 'Hostel Superintendent / Management Committee (written notice)',
      level2: 'District Women & Child Development Officer / District Programme Officer',
      level3: 'State Department of Women & Child Development',
      level4: 'CPGRAMS (pgportal.gov.in) — 21-day target disposal / emergency police for immediate safety threats',
      acknowledgementPractice: 'Keep written receipts of deposits, complaints, and CPGRAMS registration numbers.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department (Women & Child Development), and jurisdiction from the MWCD portal.',
      'Verify the current fee schedule and deposit terms in writing from the MWCD guidelines.',
      'Record the application window dates (rolling, opens 2026-01-01, closes 2026-12-31) and portal URL.',
      'Note the warden/superintendent contact role title from the directory (do not record personal phone numbers).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Submit via the official complaint register or CPGRAMS and save the registration ID.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Keep written receipts of deposits, complaints, and CPGRAMS registration numbers.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
  {
    id: 'hostel-central-minority-nsp',
    name: 'Minority Welfare Student Hostels & Linked Hosteller Allowances',
    jurisdiction: 'Central / All India',
    district: 'State / UT Implemented Districts',
    department: 'Ministry of Minority Affairs',
    beneficiaryCategory: 'Minority Students',
    hostelType: 'Student Hostel & Allowance Route',
    schemeStatus: 'active',
    sourceId: 'src-moma-main',
    secondarySourceIds: ['src-nsp', 'src-legacy-bjrcy'],
    inspectionSourceId: 'src-unavailable-district-audit',
    publicationDate: '2023-01-01',
    effectiveDate: '2023-01-01',
    lastVerifiedDate: '2026-12-18',
    version: 'MoMA / NSP 2026',
    supersededNoticeId: null,
    conflictFlag: {
      hasConflict: false,
      summary: null,
    },
    eligibilityRules: [
      'Student hostels for minority communities are operated largely through state Minority Welfare departments.',
      'Hosteller scholarship/allowance components are often linked via the National Scholarship Portal (NSP) or state portals.',
      'Confirm eligibility, institution recognition, and income thresholds from the current academic-year circular.',
    ],
    applicationAuthority: {
      title: 'District Minority Welfare Officer',
      jurisdiction: 'State / UT Minority Welfare Department',
    },
    feeSchedule: {
      tuition: 'No tuition fee (state-funded)',
      deposit: 'Refundable security deposit as per state notification',
      annualMaintenance: 'Linked via NSP or state portal allowance',
      cautionFee: 'Refundable at admission closure',
      notes: 'Confirm the current fee and allowance schedule with the district minority welfare office.',
    },
    admissionDocuments: [
      'Community/minority self-declaration or certificate per state rule',
      'Institution enrolment proof and hosteller verification certificate',
      'Annual income certificate',
    ],
    applicationWindow: {
      status: 'not_disclosed',
      cycleLabel: 'Academic Year Cycle (Check NSP & State Portal)',
      opensOn: null,
      closesOn: null,
      portalSourceId: 'src-nsp',
      applicationLinkHealth: 'reachable',
      notes: 'NSP and state Minority Welfare calendars publish separate opening and closing dates each year.',
    },
    waitlistNotice: {
      published: false,
      status: 'Managed at State / Institution Level',
      summary: 'Waitlist position does not guarantee accommodation or scholarship disbursement.',
    },
    occupancyStandards: [
      'Hostel admission standards and facility guidelines are set by the operating State/UT Minority Welfare Directorate.',
    ],
    facilityCategories: [
      'Residential Dorms',
      'Scholarship-Linked Hosteller Support',
      'Sanitation & Water',
    ],
    wardenContact: {
      roleTitle: 'Hostel Warden / District Minority Welfare Officer',
      channelType: 'State Directory / Broken Legacy Link Flagged',
      publicDirectoryUrl: 'https://minorityaffairs.gov.in/',
      contactStatus: 'broken_link_flagged',
      lastVerifiedDate: '2026-12-18',
      note: 'Historical third-party circulars referencing old non-HTTPS ministry paths are flagged; use minorityaffairs.gov.in and scholarships.gov.in.',
    },
    inspectionSummary: {
      availability: 'unavailable',
      statusLabel: 'No Unified Public Inspection Feed',
      lastInspectionDate: null,
      correctiveActionNote:
        'Request district inspection status or repair timelines through the District Minority Welfare Office.',
    },
    inspectionDisclosure: {
      availability: 'unavailable',
      note: 'No unified public inspection feed. Request district inspection status through the District Minority Welfare Office.',
    },
    escalationRoute: {
      level1: 'Hostel Warden / Institution Nodal Officer',
      level2: 'District Minority Welfare Officer',
      level3: 'State Directorate of Minority Welfare',
      level4: 'CPGRAMS (pgportal.gov.in)',
      acknowledgementPractice: 'Always keep your NSP application ID or written grievance diary number.',
    },
    complaintPreparationChecklist: [
      'Confirm the hostel name, managing department (Minority Affairs), and jurisdiction from the minority affairs portal.',
      'Verify the current fee schedule and allowance terms in writing from the district office.',
      'Record the application window status and NSP/state portal URLs.',
      'Note the warden contact role title from the directory (status is broken_link_flagged — use official portal).',
      'Write a factual description of the issue — date, common-area location, and nature of concern only.',
      'Submit via CPGRAMS or the district minority welfare office and save the registration ID.',
      'Do not include resident names, room numbers, personal schedules, or identity documents.',
      'Always keep your NSP application ID or written grievance diary number.',
    ],
    privacyBoundaryNotice:
      'This guide never publishes resident names, room numbers, personal schedules, phone numbers, or live room availability. Notes stay in browser memory only.',
  },
];

/**
 * Chronological timeline of rule revisions, portal transitions, and oversight reforms.
 * Focused on hostel-relevant changes for the complaint/inspection disclosure route.
 */
export const RULE_REVISION_TIMELINE = [
  {
    id: 'rev-2026-mahadbt2',
    date: '2026-04-01',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    jurisdiction: 'Maharashtra',
    department: 'Social Justice & Special Assistance (Maharashtra)',
    changeType: 'portal_transition',
    title: 'MahaDBT 2.0 Portal Reference Active Alongside MahaDBT 1.0',
    summary:
      'Applicants for hostel maintenance allowance schemes should confirm whether their department cycle routes to mahadbt2.maharashtra.gov.in or legacy mahadbt.maharashtra.gov.in.',
    sourceId: 'src-mh-mahadbt2',
    supersedes: 'MahaDBT 1.0 single-portal notices',
    impactLevel: 'moderate',
  },
  {
    id: 'rev-2025-nallosai',
    date: '2025-05-01',
    publicationDate: '2025-05-01',
    effectiveDate: '2025-05-01',
    jurisdiction: 'Tamil Nadu',
    department: 'Adi Dravidar, Tribal & BC/MBC Welfare (Tamil Nadu)',
    changeType: 'portal_transition',
    title: 'Online Student Hostel Applications via Nallosai Portal',
    summary:
      'Adi Dravidar and Tribal Welfare student hostel applications routed online through nallosai.tn.gov.in, complementing district office routes.',
    sourceId: 'src-tn-nallosai',
    supersedes: 'Paper-only ADW hostel intake instructions',
    impactLevel: 'high',
  },
  {
    id: 'rev-2024-cpgrams',
    date: '2024-08-23',
    publicationDate: '2024-08-23',
    effectiveDate: '2024-08-23',
    jurisdiction: 'Central / All India',
    department: 'DARPG / All Central Ministries',
    changeType: 'grievance_reform',
    title: 'CPGRAMS Disposal Timeline Reduced to 21 Days',
    summary:
      'DARPG reduced standard public grievance resolution timelines to 21 days (from 30/45/60 days previously), with instant registration IDs and a 30-day appeal window after closure.',
    sourceId: 'src-cpgrams',
    supersedes: 'Earlier 30-day CPGRAMS disposal ceiling',
    impactLevel: 'high',
  },
  {
    id: 'rev-2023-emrs-sop',
    date: '2023-06-01',
    publicationDate: '2023-06-01',
    effectiveDate: '2023-06-01',
    jurisdiction: 'Central / All India',
    department: 'Ministry of Tribal Affairs / NESTS',
    changeType: 'inspection_notice',
    title: 'EMRS Girls Hostel Safety, Warden Duty & Mess Hygiene SOPs',
    summary:
      'NESTS standardized operational guidelines covering restricted male entry in girls hostels, visitor registers, escort protocols, warden duties, and mess hygiene norms.',
    sourceId: 'src-nests-emrs',
    supersedes: 'Ad-hoc institutional hostel instructions',
    impactLevel: 'high',
  },
  {
    id: 'rev-2022-sakhi-niwas',
    date: '2022-04-01',
    publicationDate: '2022-07-14',
    effectiveDate: '2022-04-01',
    jurisdiction: 'Central / All India',
    department: 'Ministry of Women & Child Development',
    changeType: 'scheme_merger',
    title: 'Working Women Hostel Integrated as Sakhi Niwas under Mission Shakti',
    summary:
      'Standalone Working Women Hostel scheme reorganized as Sakhi Niwas under the Samarthya sub-scheme of Mission Shakti, retaining safe accommodation and day-care provisions.',
    sourceId: 'src-mwcd-sakhi',
    supersedes: 'Standalone Working Women Hostel framework',
    impactLevel: 'high',
  },
  {
    id: 'rev-2021-pmajay',
    date: '2021-04-01',
    publicationDate: '2022-03-29',
    effectiveDate: '2021-04-01',
    jurisdiction: 'Central / All India',
    department: 'Social Justice & Empowerment',
    changeType: 'amended_record',
    title: 'BJRCY SC Hostel Component Merged into PM-AJAY (100% Central Assistance)',
    summary:
      'Erstwhile Babu Jagjivan Ram Chhatrawas Yojana (BJRCY) merged into PM-AJAY umbrella scheme, unifying SC hostel construction funding to 100% central assistance.',
    sourceId: 'src-mosje-main',
    supersedes: 'src-legacy-bjrcy (BJRCY 2019 circular)',
    impactLevel: 'high',
  },
];

/**
 * Interactive checklists for admission preparation and grievance/visit preparation.
 * Kept intentionally free of personal identifiers.
 */
export const CHECKLIST_TEMPLATES = {
  admission: [
    {
      id: 'adm-dept',
      label: 'Confirm administering department and hostel category',
      detail: 'Verify whether the hostel is run by Social Welfare, Tribal Welfare, Minority Welfare, BC/MBC Welfare, or WCD (Sakhi Niwas).',
    },
    {
      id: 'adm-window',
      label: 'Check current academic-year or rolling application window',
      detail: 'Confirm the active portal URL and opening/closing dates directly on the official department notice.',
    },
    {
      id: 'adm-eligibility',
      label: 'Verify eligibility, income ceiling, and priority rules',
      detail: 'Read the latest circular (e.g., check for scheme mergers like BJRCY → PM-AJAY or portal transitions like MahaDBT 2.0).',
    },
    {
      id: 'adm-docs',
      label: 'Prepare required certificates (keep copies private)',
      detail: 'Gather category, bonafide/employment, income, and distance proof as required; never upload private IDs to public tools.',
    },
    {
      id: 'adm-fees',
      label: 'Request written fee, deposit, and refund rules',
      detail: 'Confirm what is included (meals, utilities, maintenance) and official payment mode; avoid unreceipted cash payments.',
    },
    {
      id: 'adm-waitlist',
      label: 'Verify waiting-list publication and reporting rules',
      detail: 'Ask how merit lists and vacancy rounds are officially notified. Do not treat a waitlist number as a guaranteed bed.',
    },
    {
      id: 'adm-inspection',
      label: 'Request inspection / corrective-action status',
      detail: 'Ask for the scheduled repair date, inspection confirmation, and written closure reason before closing the issue.',
    },
  ],
  grievance: [
    {
      id: 'grv-classify',
      label: 'Classify issue type and urgency',
      detail: 'Separate routine repair/mess/water issues from conduct issues or immediate safety emergencies (call local police/emergency immediately for danger).',
    },
    {
      id: 'grv-facts',
      label: 'Write factual date and common-area location only',
      detail: 'Avoid putting resident names, room numbers, personal schedules, or identifying photos in public complaints or exports.',
    },
    {
      id: 'grv-contact',
      label: 'Verify current warden/office contact from official directory',
      detail: 'Do not send grievances to outdated cached numbers or broken legacy URLs.',
    },
    {
      id: 'grv-independent',
      label: 'Use an independent channel if complaint involves hostel staff',
      detail: 'Escalate directly to the institution head, district welfare officer, or confidential committee when conflicted.',
    },
    {
      id: 'grv-receipt',
      label: 'Submit via official register/portal and save reference ID',
      detail: 'Keep the diary number or CPGRAMS registration ID to track disposal (21-day standard target under DARPG guidelines).',
    },
    {
      id: 'grv-inspection',
      label: 'Request inspection / corrective-action status',
      detail: 'Ask for the scheduled repair date, inspection confirmation, and written closure reason before closing the issue.',
    },
    {
      id: 'grv-escalation',
      label: 'Follow escalation hierarchy if unresolved',
      detail: 'Level 1 → Warden; Level 2 → District Welfare Officer; Level 3 → Directorate; Level 4 → CPGRAMS.',
    },
  ],
};

/**
 * Explicit boundary table separating public disclosures from private resident records.
 */
export const PRIVACY_BOUNDARY_MATRIX = [
  {
    category: 'Hostel Rules & Eligibility',
    publicAllowed: 'Published eligibility criteria, income ceilings, priority rules, scheme mergers, and source URLs.',
    privateExcluded: 'Individual applicant caste/income certificates, Aadhaar numbers, or verification decisions.',
  },
  {
    category: 'Occupancy & Facilities',
    publicAllowed: 'Sanctioned standards, facility categories (mess, sanitation, day-care, accessibility), and repair SOPs.',
    privateExcluded: 'Room numbers, bed assignments, live resident headcounts tied to rooms, or personal schedules.',
  },
  {
    category: 'Contacts & Escalation',
    publicAllowed: 'Official role titles, department directories, CPGRAMS/state portal routes, and stale-link flags.',
    privateExcluded: 'Personal mobile numbers of wardens or residents, private emails, or informal WhatsApp numbers.',
  },
  {
    category: 'Inspections & Grievances',
    publicAllowed: 'Redacted inspection summaries, corrective action dates, and official escalation hierarchies.',
    privateExcluded: 'Complainant identities, resident names, medical notes, photographs of residents, or disciplinary files.',
  },
];

/**
 * Feature configuration object.
 * Follows the pattern used across NSOC26 level-3 workspaces.
 */
export const FEATURE = {
  slug: '3176-government-student-hostel-facility-directory',
  title: 'Government Student Hostel Facility Rules, Inspection Disclosure and Complaint Route Directory',
  summary:
    'Institution- and department-aware directory of government hostels and publicly released operational records. Shows eligibility, fee schedules, published facility details, inspection disclosure routes, and complaint escalation channels. Mark unverified amenities as unknown, not available.',
  warning:
    'Hostel admission, fee, inspection, and complaint-route details are institution- and state-specific. This workspace does not access applicant records or predict outcomes. Confirm current notices with the hostel authority. Do not store student identity numbers or confidential family documents.',
  groups: [
    'Hostel authority and admission cycle',
    'Eligibility and fee schedule',
    'Inspection disclosure and corrective actions',
    'Complaint escalation and grievance routes',
    'Source verification and privacy review',
  ],
  sourceTypes: [
    'Official hostel portal',
    'Government/institution admission/fee notice',
    'Published inspection or SOP circular',
    'Warden / department contact directory',
    'Grievance portal (CPGRAMS / state portal)',
  ],
};