/**
 * @file catalog.js
 * @description Grounded public library accessibility, membership, digital
 * resource, complaint-channel, ownership, and statutory reference catalog (#7305).
 *
 * Core verified library records are imported read-only from
 * `src/data/libraryFacilities.js` and `src/data/libraryAccessRecords.js`.
 * Unconfirmed fields are left explicitly unknown/not published — never invented.
 */

import { VERIFIED_LIBRARY_FACILITIES } from '../../data/libraryFacilities.js';
import { records as VERIFIED_ACCESS_RECORDS } from '../../data/libraryAccessRecords.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';

export const DIRECTORY_META = {
  issueId: '#7305',
  ruleVersion: '2026.12.1',
  referenceDate: DEFAULT_REFERENCE_DATE,
  reviewCadenceDays: 90,
  disclaimer:
    'Civic Help Setu is an independent informational platform. It is not affiliated with the Ministry of Culture, any State Directorate of Public Libraries, CCPD, or any public library authority. No form here submits a government application, guarantees membership or outcomes, or provides live seat/queue availability.',
  privacyNotice:
    'Do not enter Aadhaar numbers, library card numbers, personal phone/email addresses, or borrowing/reading history. All notes, correction drafts, and local administrator reviews are redacted and stored only in your browser.',
  liveStatusNotice:
    'No live seat counts, reading-room vacancy, queue wait times, or real-time book availability are integrated. Always confirm current schedules and terms with the official portal before visiting.',
};

export const OFFICIAL_SYSTEM_SOURCES = [
  {
    id: 'src-rpwd-act-2016',
    title: 'Rights of Persons with Disabilities Act, 2016 (India Code)',
    authority: 'Legislative Department, Ministry of Law and Justice',
    jurisdiction: 'National (India)',
    url: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-20',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Civic Accessibility Maintainers',
    notes: 'Statutory framework covering barrier-free access and accessible information for persons with disabilities. Specific library compliance timelines vary by state rules.',
  },
  {
    id: 'src-ccpd',
    title: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD)',
    authority: 'Department of Empowerment of Persons with Disabilities, Govt. of India',
    jurisdiction: 'National (India)',
    url: 'https://ccdisabilities.nic.in/',
    lastVerifiedDate: '2026-12-20',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Disability Rights Data Steward',
    notes: 'National grievance channel for accessibility complaints under central jurisdiction. State Commissioner channels handle state-managed public libraries.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Government of India',
    jurisdiction: 'National (India)',
    url: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-24',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Civic Grievance Data Steward',
    notes: 'Centralised public grievance portal for Ministry of Culture institutions such as National Library of India and Delhi Public Library.',
  },
  {
    id: 'src-sugamya-pustakalaya',
    title: 'Sugamya Pustakalaya Accessible Digital Library',
    authority: 'DAISY Forum of India & Ministry of Social Justice',
    jurisdiction: 'National (India • Online)',
    url: 'https://sugamyapustakalaya.in',
    lastVerifiedDate: '2026-10-15',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Accessible Formats Reviewer',
    notes: 'Accessible books in DAISY, Braille, and audio formats for persons with print disabilities. Eligibility and publisher terms apply.',
  },
  {
    id: 'src-ndli',
    title: 'National Digital Library of India (NDLI) FAQ',
    authority: 'Ministry of Education & IIT Kharagpur',
    jurisdiction: 'National (India • Online)',
    url: 'https://ndl.iitkgp.ac.in/faq',
    lastVerifiedDate: '2026-12-24',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Digital Resources Reviewer',
    notes: 'Open-access discovery across multiple Indian languages. Some nationally licensed content requires free registration or institutional login.',
  },
  {
    id: 'src-nvli',
    title: 'National Virtual Library of India (NVLI)',
    authority: 'Ministry of Culture, Government of India',
    jurisdiction: 'National (India • Online)',
    url: 'https://nvli.in',
    lastVerifiedDate: '2026-09-10',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Digital Resources Reviewer',
    notes: 'Open digital cultural archive including rare manuscripts, maps, and gazettes.',
  },
  {
    id: 'src-swayam',
    title: 'SWAYAM MOOCs Learning Portal',
    authority: 'Ministry of Education, Government of India',
    jurisdiction: 'National (India • Online)',
    url: 'https://swayam.gov.in',
    lastVerifiedDate: '2026-10-15',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Digital Resources Reviewer',
    notes: 'Free online learning courses; optional proctored certification exams may carry separate published fees.',
  },
  {
    id: 'src-rrrlf',
    title: 'Raja Rammohun Roy Library Foundation (RRRLF)',
    authority: 'Ministry of Culture, Government of India',
    jurisdiction: 'National (India)',
    url: 'https://www.rrrlf.gov.in/',
    lastVerifiedDate: '2026-12-15',
    dataKind: 'official_reference',
    status: 'verified',
    ownerRole: 'Public Library Policy Reviewer',
    notes: 'Central nodal agency supporting public library networks across states. Does not publish live seat availability or local branch hours.',
  },
  {
    id: 'src-illustrative-conflict',
    title: 'Illustrative Example: Conflicting Fee Circular Notice',
    authority: 'Demo Edge-Case Record (Not an Official Body)',
    jurisdiction: 'Illustrative Only',
    url: '',
    lastVerifiedDate: '2026-05-01',
    dataKind: 'illustrative_edge_case',
    status: 'conflicting',
    ownerRole: 'Directory QA Maintainer',
    notes: 'Demonstrates how the directory surfaces conflicting wording between a printed notice board and a web portal without choosing one arbitrarily.',
  },
];

/**
 * Ownership, review cadence, and complaint channel metadata layered over
 * verified facility IDs from `libraryFacilities.js` and `libraryAccessRecords.js`.
 */
export const FACILITY_GOVERNANCE_OVERLAYS = {
  'delhi-public-library-central': {
    ownerRole: 'Central/Delhi Library Maintainer',
    reviewCadenceDays: 90,
    accessibleFormats: ['Braille section', 'Audiobooks', 'Screen-reader workstations'],
    assistiveTechNote: 'Braille section, screen-reader workstations, and audiobooks listed in verified seed; verify specific software versions before visiting.',
    disabilityAccessNote: 'Wheelchair access and accessible restrooms recorded in verified seed; elevator maintenance status is not live-tracked.',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'Delhi Public Library official portal & listed phone/email', url: 'https://dpl.gov.in', jurisdiction: 'Central Delhi / Ministry of Culture', responseSla: 'Not published in verified source' },
      { level: 'National Escalation', channel: 'CPGRAMS (Ministry of Culture)', url: 'https://pgportal.gov.in/', jurisdiction: 'National (India)', responseSla: 'Check portal for current disposal norms' },
      { level: 'Disability Access Escalation', channel: 'CCPD (RPwD Act, 2016)', url: 'https://ccdisabilities.nic.in/', jurisdiction: 'National (India)', responseSla: 'Not published in verified source' },
    ],
  },
  'national-library-of-india-kolkata': {
    ownerRole: 'National Library Data Steward',
    reviewCadenceDays: 90,
    accessibleFormats: ['Braille section', 'Screen-reader workstations'],
    assistiveTechNote: 'Braille section and screen-reader workstations recorded; audiobook availability is reported unavailable in the verified seed.',
    disabilityAccessNote: 'Wheelchair access and accessible restrooms recorded in verified seed. Step-free routes to specific reading rooms should be confirmed with the desk.',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'National Library of India official portal & phone/email', url: 'https://nationallibrary.gov.in', jurisdiction: 'National (Ministry of Culture)', responseSla: 'Not published in verified source' },
      { level: 'National Escalation', channel: 'CPGRAMS (Ministry of Culture)', url: 'https://pgportal.gov.in/', jurisdiction: 'National (India)', responseSla: 'Check portal for current disposal norms' },
      { level: 'Disability Access Escalation', channel: 'CCPD (RPwD Act, 2016)', url: 'https://ccdisabilities.nic.in/', jurisdiction: 'National (India)', responseSla: 'Not published in verified source' },
    ],
  },
  'anna-centenary-library-chennai': {
    ownerRole: 'Tamil Nadu Library Maintainer',
    reviewCadenceDays: 90,
    accessibleFormats: ['Braille section', 'Audiobooks', 'Screen-reader workstations'],
    assistiveTechNote: 'Verified seed notes Braille section, screen-reader workstations, and audiobooks. Effective date is not published on the official fee page.',
    disabilityAccessNote: 'Wheelchair access and accessible restrooms recorded in verified seed. Confirm lift/ramp availability for specific floors on arrival.',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'Anna Centenary Library official portal & phone/email', url: 'https://annacentenarylibrary.org', jurisdiction: 'Tamil Nadu', responseSla: 'Not published in verified source' },
      { level: 'State Escalation', channel: 'Directorate of Public Libraries, Govt. of Tamil Nadu', url: 'https://www.annacentenarylibrary.org/pages/view/membershipfeedetails', jurisdiction: 'Tamil Nadu', responseSla: 'Not published in verified source' },
      { level: 'Disability Access Escalation', channel: 'State Commissioner for Persons with Disabilities (Tamil Nadu) / CCPD reference', url: 'https://ccdisabilities.nic.in/', jurisdiction: 'Tamil Nadu / National reference', responseSla: 'Check state portal for current SLA' },
    ],
  },
  'state-central-library-bengaluru': {
    ownerRole: 'Karnataka Library Maintainer',
    reviewCadenceDays: 90,
    accessibleFormats: ['Braille section', 'Audiobooks', 'Screen-reader workstations'],
    assistiveTechNote: 'Braille section, screen-reader workstations, and audiobooks listed in verified seed.',
    disabilityAccessNote: 'Wheelchair access recorded, but accessible restrooms are reported NOT available in the verified seed. Confirm before planning a long visit.',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'Department of Public Libraries, Karnataka portal', url: 'https://dpl.karnataka.gov.in', jurisdiction: 'Karnataka', responseSla: 'Not published in verified source' },
      { level: 'Disability Access Escalation', channel: 'State Commissioner (RPwD) / CCPD reference', url: 'https://ccdisabilities.nic.in/', jurisdiction: 'Karnataka / National reference', responseSla: 'Not published in verified source' },
    ],
  },
  'state-central-library-hyderabad': {
    ownerRole: 'Telangana Library Maintainer',
    reviewCadenceDays: 90,
    accessibleFormats: ['Braille section'],
    assistiveTechNote: 'Braille section recorded. Screen-reader workstations and audiobooks are reported NOT available in the verified seed.',
    disabilityAccessNote: 'Wheelchair access and accessible restrooms are reported NOT available in the verified seed. Confirm temporary or assisted access directly with the library.',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'Department of Public Libraries, Telangana portal', url: 'https://publiclibraries.telangana.gov.in', jurisdiction: 'Telangana', responseSla: 'Not published in verified source' },
      { level: 'Disability Access Escalation', channel: 'State Commissioner (RPwD) / CCPD reference', url: 'https://ccdisabilities.nic.in/', jurisdiction: 'Telangana / National reference', responseSla: 'Not published in verified source' },
    ],
  },
  'mumbai-asiatic-society-central-library': {
    ownerRole: 'Maharashtra Library Maintainer',
    reviewCadenceDays: 90,
    accessibleFormats: [],
    assistiveTechNote: 'Braille section, screen-reader workstations, and audiobooks are reported NOT available in the verified seed.',
    disabilityAccessNote: 'Wheelchair access and accessible restrooms recorded in verified seed. Confirm heritage-building step-free entry route with staff.',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'Asiatic Society of Mumbai official portal & phone/email', url: 'https://asiaticsociety.org.in', jurisdiction: 'Maharashtra (Mumbai City)', responseSla: 'Not published in verified source' },
      { level: 'State Escalation', channel: 'Directorate of Libraries, Government of Maharashtra (verify current grievance email on portal)', url: 'https://asiaticsociety.org.in/membership-rules', jurisdiction: 'Maharashtra', responseSla: 'Not published in verified source' },
    ],
  },
  'kerala-state-central-library-trivandrum': {
    ownerRole: 'Kerala Library Maintainer',
    reviewCadenceDays: 90,
    accessibleFormats: ['Braille section', 'Audiobooks', 'Screen-reader workstations'],
    assistiveTechNote: 'Last verified 2024-01-10 (overdue for re-verification). Reconfirm current assistive technology and membership fees on the official portal.',
    disabilityAccessNote: 'Wheelchair access and accessible restrooms recorded, but verification date is stale (>180 days).',
    complaintChannels: [
      { level: 'Facility Helpdesk', channel: 'State Central Library Kerala official portal', url: 'https://statelibrary.kerala.gov.in', jurisdiction: 'Kerala', responseSla: 'Not published in verified source' },
      { level: 'State Escalation', channel: 'Higher Education Department, Government of Kerala (verify current channel)', url: 'https://statelibrary.kerala.gov.in/rules', jurisdiction: 'Kerala', responseSla: 'Not published in verified source' },
    ],
  },
};

/**
 * Additional verified specialist / digital entries from `libraryAccessRecords.js`
 * that do not appear in `libraryFacilities.js`.
 */
export function getAdditionalAccessLibraryRecords() {
  const du = VERIFIED_ACCESS_RECORDS.find((item) => item.id === 'du');
  const ndli = VERIFIED_ACCESS_RECORDS.find((item) => item.id === 'ndli');
  const extras = [];

  if (du) {
    extras.push({
      id: 'du-braille-library',
      name: du.name,
      libraryType: 'accessible_format_unit',
      managingAuthority: 'University of Delhi Library System',
      jurisdiction: { level: 'university', states: ['Delhi'], districts: ['North Delhi'], localBody: 'University of Delhi' },
      state: 'Delhi',
      district: 'North Delhi',
      address: 'Tutorial Building, Ground Floor, University of Delhi',
      officialContact: { phone: [], email: '', portalUrl: du.sources.library, opacCatalogueUrl: '' },
      operatingHours: { hours: 'Not published in verified source', readingRoomHours: 'Confirm with institution', closedDays: [] },
      membershipCategories: [],
      membershipSummary: du.facts.membership[0],
      statutoryCharges: { isFree: null, feeSchedule: [], cautionDeposit: null, lateFinesPerDay: null },
      renewalRules: { loanPeriodDays: null, maxRenewalsAllowed: null, onlineRenewalAvailable: null, renewalWindowDays: null, conditions: 'Not published in verified source.' },
      digitalLearningResources: [],
      requiredDocuments: [
        { name: 'University ID / Print-Disability Eligibility Proof (confirm exact list with unit)', type: 'conditional', condition: 'Ask about visitor eligibility before travelling.' },
      ],
      accessibility: {
        wheelchairAccessible: null,
        brailleSection: true,
        screenReaderWorkstations: null,
        audioBooksAvailable: true,
        accessibleRestrooms: null,
      },
      auditMetadata: {
        sourceUrl: du.sources.library,
        effectiveDate: null,
        lastVerified: du.checked,
        verifiedBy: 'University of Delhi Library System page',
      },
      dataKind: 'official_reference',
      recordStatus: 'verified',
      ownerRole: 'Accessible Formats Reviewer',
      reviewCadenceDays: 90,
      accessibleFormats: ['Braille books', 'Audiobooks'],
      assistiveTechNote: du.facts.technology[0],
      disabilityAccessNote: du.facts.physical[0],
      complaintChannels: [
        { level: 'Facility Helpdesk', channel: 'University of Delhi Braille Library page', url: du.sources.library, jurisdiction: 'University of Delhi', responseSla: 'Not published in verified source' },
        { level: 'Disability Access Escalation', channel: 'CCPD (RPwD Act, 2016) / University Equal Opportunity Cell', url: 'https://ccdisabilities.nic.in/', jurisdiction: 'National (India)', responseSla: 'Not published in verified source' },
      ],
    });
  }

  if (ndli) {
    extras.push({
      id: 'national-digital-library-india',
      name: ndli.name,
      libraryType: 'digital_learning_centre',
      managingAuthority: 'Ministry of Education & IIT Kharagpur',
      jurisdiction: { level: 'national', states: [], districts: [], localBody: '' },
      state: 'All India (Online)',
      district: 'Online',
      address: 'Online national digital repository (no walk-in physical branch)',
      officialContact: { phone: [], email: '', portalUrl: ndli.sources.faq, opacCatalogueUrl: 'https://ndl.iitkgp.ac.in' },
      operatingHours: { hours: 'Online resource (no published maintenance SLA)', readingRoomHours: 'Not applicable (online)', closedDays: [] },
      membershipCategories: [],
      membershipSummary: `${ndli.facts.membership[0]} ${ndli.facts.fees[0]}`,
      statutoryCharges: { isFree: true, feeSchedule: [], cautionDeposit: null, lateFinesPerDay: null },
      renewalRules: { loanPeriodDays: null, maxRenewalsAllowed: null, onlineRenewalAvailable: null, renewalWindowDays: null, conditions: 'No physical lending; access depends on publisher or institutional licences.' },
      digitalLearningResources: [
        { name: 'National Digital Library of India (NDLI)', provider: 'Ministry of Education & IIT Kharagpur', accessType: 'mixed_access', url: ndli.sources.faq, description: ndli.facts.restricted[0] },
      ],
      requiredDocuments: [
        { name: 'Email registration (only for restricted/nationally licensed content)', type: 'conditional', condition: ndli.facts.open[0] },
      ],
      accessibility: {
        wheelchairAccessible: null,
        brailleSection: null,
        screenReaderWorkstations: null,
        audioBooksAvailable: null,
        accessibleRestrooms: null,
      },
      auditMetadata: {
        sourceUrl: ndli.sources.faq,
        effectiveDate: null,
        lastVerified: ndli.checked,
        verifiedBy: 'NDLI Official FAQ',
      },
      dataKind: 'official_reference',
      recordStatus: 'verified',
      ownerRole: 'Digital Resources Reviewer',
      reviewCadenceDays: 90,
      accessibleFormats: [],
      assistiveTechNote: 'Online web platform. Specific screen-reader compatibility and accessible-format coverage vary by publisher PDF/EPUB.',
      disabilityAccessNote: 'Physical accessibility attributes are not applicable (online-only repository).',
      complaintChannels: [
        { level: 'Platform Support', channel: 'NDLI official FAQ / portal support', url: ndli.sources.faq, jurisdiction: 'National (Online)', responseSla: 'Not published in verified source' },
        { level: 'National Escalation', channel: 'CPGRAMS (Ministry of Education)', url: 'https://pgportal.gov.in/', jurisdiction: 'National (India)', responseSla: 'Check portal for current disposal norms' },
      ],
    });
  }

  // Clearly marked illustrative edge-case entries demonstrating conflict & unavailable transparency.
  extras.push({
    id: 'illustrative-conflicting-municipal-branch',
    name: 'Illustrative Example: Municipal Branch with Conflicting Fee Notice',
    libraryType: 'branch_library',
    managingAuthority: 'Illustrative Municipal Reading Room (Demo Edge Case)',
    jurisdiction: { level: 'municipal', states: ['Illustrative Only'], districts: ['Demo District'], localBody: 'Illustrative ULB' },
    state: 'Illustrative Only',
    district: 'Demo District',
    address: 'Not a real facility — included solely to demonstrate conflict disclosure.',
    officialContact: { phone: [], email: '', portalUrl: '', opacCatalogueUrl: '' },
    operatingHours: { hours: 'Conflicting notices: portal lists 09:00–18:00; notice board lists 10:00–17:00', readingRoomHours: 'Unavailable', closedDays: [] },
    membershipCategories: [],
    membershipSummary: 'CONFLICT: Published fee schedule conflicts between online circular and branch desk notice. Do not assume an amount.',
    statutoryCharges: { isFree: null, feeSchedule: [], cautionDeposit: null, lateFinesPerDay: null },
    renewalRules: { loanPeriodDays: null, maxRenewalsAllowed: null, onlineRenewalAvailable: null, renewalWindowDays: null, conditions: 'Conflicting renewal period reported — verify directly with authority.' },
    digitalLearningResources: [],
    requiredDocuments: [],
    accessibility: {
      wheelchairAccessible: null,
      brailleSection: null,
      screenReaderWorkstations: null,
      audioBooksAvailable: null,
      accessibleRestrooms: null,
    },
    auditMetadata: {
      sourceUrl: '',
      effectiveDate: null,
      lastVerified: '2026-04-01',
      verifiedBy: 'Demo Edge-Case Fixture (Not Verified)',
    },
    dataKind: 'illustrative_edge_case',
    recordStatus: 'conflicting',
    ownerRole: 'Directory QA Maintainer',
    reviewCadenceDays: 30,
    accessibleFormats: [],
    assistiveTechNote: 'Unavailable / conflicting — requires verified source upload via administrator console.',
    disabilityAccessNote: 'Not verified — never assume ramp, lift, or Braille availability.',
    complaintChannels: [],
  });

  return extras;
}

export const SERVICE_WORKFLOW_INTENTS = [
  {
    id: 'membership',
    label: 'Membership & Renewal',
    plainExplanation: 'Check eligibility categories, statutory fees, refundable caution deposits, renewal windows, and required identity/address documents before applying in person or via OPAC.',
  },
  {
    id: 'accessible_formats',
    label: 'Accessible Formats',
    plainExplanation: 'Find Braille sections, audiobooks, DAISY content (such as Sugamya Pustakalaya), and assistive-technology workstations—with clear flags whenever format support is unconfirmed.',
  },
  {
    id: 'digital_resources',
    label: 'Digital Resources',
    plainExplanation: 'Separate open-access national/state repositories (no login needed) from member-card-required e-resources and on-premises intranet databases.',
  },
  {
    id: 'disability_access',
    label: 'Disability Access Audit',
    plainExplanation: 'Review verified wheelchair/step-free access, accessible restrooms, and assistive equipment attributes, and prepare barrier-free access requests citing RPwD Act 2016.',
  },
  {
    id: 'complaint',
    label: 'Complaint & Escalation',
    plainExplanation: 'Route unresolved membership, fee, broken digital access, or accessibility complaints from the library helpdesk to the State Directorate, CPGRAMS, or CCPD.',
  },
];

export const BASE_CHECKLIST_BY_INTENT = {
  membership: [
    { id: 'mem-id', label: 'Government photo ID with current address (or verify accepted alternatives on the official portal)', required: true, note: 'Do not upload sensitive ID numbers to this site.' },
    { id: 'mem-category', label: 'Category proof if applying for concession (student ID, age proof, or scholar recommendation)', required: false, note: 'Conditional on chosen membership category.' },
    { id: 'mem-photo', label: 'Recent passport-size photographs if physical card issuance requires them', required: false, note: 'Confirmed for DPL; check local branch rules elsewhere.' },
    { id: 'mem-fee', label: 'Confirm current fee & refundable caution deposit receipt rules before paying', required: true, note: 'Ask for official printed/digital receipt.' },
  ],
  accessible_formats: [
    { id: 'acc-eligibility', label: 'Confirm print-disability or visitor eligibility directly with the library or platform (e.g., Sugamya Pustakalaya)', required: true, note: 'Requirements differ between university and public libraries.' },
    { id: 'acc-format', label: 'List the exact format needed (Braille, DAISY audio, large print, or screen-reader software)', required: true, note: 'Verify equipment availability before travelling.' },
    { id: 'acc-device', label: 'Note personal assistive tool compatibility (headphones, USB reader, screen-reader version)', required: false, note: 'Ask desk whether external drives are permitted.' },
  ],
  digital_resources: [
    { id: 'dig-access-type', label: 'Check whether the resource is open access, card-required, or on-premises intranet only', required: true, note: 'Catalogue search does not guarantee full-text access.' },
    { id: 'dig-licence', label: 'Review publisher/institutional licence terms before downloading or sharing', required: true, note: 'NDLI and e-ShodhSindhu vary by publisher.' },
    { id: 'dig-creds', label: 'Keep registration credentials private — never paste passwords or tokens into forms here', required: true, note: 'Use only official HTTPS domains.' },
  ],
  disability_access: [
    { id: 'dis-barrier', label: 'Record the exact physical/digital barrier location (entrance, floor, lift, restroom, or website page)', required: true, note: 'Avoid including personal health details.' },
    { id: 'dis-date', label: 'Note date and approximate time you observed the barrier', required: true, note: 'Helps maintenance teams reproduce the issue.' },
    { id: 'dis-evidence', label: 'Keep neutral supporting photos or screenshots if permitted by facility rules', required: false, note: 'Avoid photographing other patrons.' },
    { id: 'dis-rpwd', label: 'Reference RPwD Act 2016 barrier-free access expectation in written requests', required: false, note: 'Verify state-specific rules for local libraries.' },
  ],
  complaint: [
    { id: 'cmp-desk', label: 'Save proof of first contact with the library helpdesk / librarian (date, channel, response)', required: true, note: 'Do not store full reference IDs in public notes.' },
    { id: 'cmp-issue', label: 'Summarize the specific service gap factually (fee mismatch, broken ramp, denied access, portal outage)', required: true, note: 'Stick to observable facts and official circulars.' },
    { id: 'cmp-source', label: 'Attach or link the official published rule/notice you relied on', required: false, note: 'Helps escalation authorities verify quickly.' },
    { id: 'cmp-route', label: 'Select the matching escalation authority (State Directorate, CPGRAMS for Central, or CCPD/State Commissioner)', required: true, note: 'Follow-up timelines are not guaranteed by Civic Help Setu.' },
  ],
};

export const GLOSSARY_ITEMS = [
  { term: 'DAISY', definition: 'Digital Accessible Information System — an international standard for navigable talking books and accessible text for persons with print disabilities.' },
  { term: 'OPAC', definition: 'Online Public Access Catalogue — a library’s searchable database of holdings. Catalogue visibility does not always mean digital full-text access or current shelf availability.' },
  { term: 'Caution Deposit', definition: 'A refundable security amount collected during lending membership registration and returned after card surrender and no-dues clearance (subject to published rules).' },
  { term: 'RPwD Act 2016', definition: 'Rights of Persons with Disabilities Act, 2016 — Indian legislation establishing standards for physical and information accessibility and grievance redressal.' },
  { term: 'CCPD', definition: 'Chief Commissioner for Persons with Disabilities — central statutory authority for disability-access complaints under central jurisdiction.' },
  { term: 'CPGRAMS', definition: 'Centralised Public Grievance Redress and Monitoring System (pgportal.gov.in) — national portal for grievances against central ministries and their institutions.' },
  { term: 'Stale / Recheck Due', definition: 'A record whose last-verified date is more than 180 days old (or past its review cadence). Values must be reconfirmed on the official portal before relying on them.' },
];

export const LIBRARY_TYPE_LABELS = {
  national_library: 'National Library',
  state_central_library: 'State Central Library',
  district_central_library: 'District Central Library',
  city_central_library: 'City Central Library',
  branch_library: 'Branch Library',
  digital_learning_centre: 'Digital Learning Resource',
  accessible_format_unit: 'Accessible Format Unit',
  community_library: 'Community Library',
};

export const ACCESSIBILITY_FIELD_LABELS = {
  wheelchairAccessible: 'Wheelchair / Step-Free Access',
  brailleSection: 'Braille Section',
  screenReaderWorkstations: 'Screen-Reader Workstations',
  audioBooksAvailable: 'Audiobooks',
  accessibleRestrooms: 'Accessible Restrooms',
};

export { VERIFIED_LIBRARY_FACILITIES };
