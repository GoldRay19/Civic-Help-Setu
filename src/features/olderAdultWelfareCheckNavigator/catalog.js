/**
 * @file catalog.js
 * @description Authoritative public reference catalog for the Older Adult
 * Emergency Welfare Check and Support Referral Navigator (#8043).
 *
 * Important:
 * - Only verified national .gov.in / .nic.in portals already referenced in
 *   this repository are listed. No state/district street addresses, personal
 *   phone numbers, availability guarantees, or welfare-visit timelines are
 *   invented.
 * - Live external availability is not polled automatically by the browser.
 *   Stale and unavailable states are represented explicitly so users always
 *   know when to verify details directly with the issuing authority.
 */

export const DEFAULT_AS_OF_DATE = '2026-12-30';

export const SOURCE_OWNER = Object.freeze({
  team: 'Civic Help Setu Content & Safety Maintainers',
  updateCadence: 'Review emergency/helpline records every 60–90 days and policy portals every 120 days.',
  verificationNote:
    'Editorial check against repository-recorded official .gov.in / .nic.in URLs. This static browser guide does not poll live external availability or connect to dispatch systems.',
});

export const URGENCY_LEVELS = Object.freeze([
  {
    id: 'urgent_danger',
    label: 'Immediate danger or urgent safety risk',
    summary:
      'The older adult may be in immediate physical danger, hurt, trapped, unsafe, or facing violence/abuse right now.',
    tone: 'danger',
  },
  {
    id: 'unclear_no_contact',
    label: 'No contact during a crisis or severe weather',
    summary:
      'Family or a neighbour cannot reach an older adult who lives alone during a power outage, flood, heatwave, or emergency.',
    tone: 'warning',
  },
  {
    id: 'routine_support',
    label: 'Routine support, isolation, or office lookup',
    summary:
      'No immediate physical danger. You need official senior citizen helplines, local social welfare office links, legal aid, or carer planning.',
    tone: 'info',
  },
]);

export const JURISDICTION_TIERS = Object.freeze([
  { id: 'all', label: 'All jurisdictions' },
  { id: 'national', label: 'National (India)' },
  { id: 'state', label: 'State / UT' },
  { id: 'district', label: 'District / Local' },
]);

export const SITUATION_TYPES = Object.freeze([
  {
    id: 'immediate_safety',
    label: 'Immediate safety threat or urgent rescue need',
    defaultUrgency: 'urgent_danger',
  },
  {
    id: 'welfare_check_request',
    label: 'Cannot confirm safety of an older adult living alone',
    defaultUrgency: 'unclear_no_contact',
  },
  {
    id: 'crisis_isolation',
    label: 'Isolated during heatwave, flood, outage, or lockdown',
    defaultUrgency: 'unclear_no_contact',
  },
  {
    id: 'helpline_support',
    label: 'Senior citizen helpline guidance or emotional support',
    defaultUrgency: 'routine_support',
  },
  {
    id: 'local_office_lookup',
    label: 'Find State or District Social Welfare Office',
    defaultUrgency: 'routine_support',
  },
  {
    id: 'legal_or_neglect_support',
    label: 'Legal aid, neglect, or non-emergency grievance referral',
    defaultUrgency: 'routine_support',
  },
]);

export const CHANNEL_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All channel types' },
  { id: 'emergency', label: 'Emergency response' },
  { id: 'helpline', label: 'Senior citizen helpline' },
  { id: 'social_welfare', label: 'Social welfare offices' },
  { id: 'disaster_management', label: 'Disaster & crisis authorities' },
  { id: 'legal_aid', label: 'Legal aid' },
  { id: 'grievance', label: 'Public grievance' },
]);

export const OFFICIAL_CHANNELS = Object.freeze([
  {
    id: 'erss-112',
    name: 'National Emergency Response Support System (ERSS)',
    phone: '112',
    category: 'emergency',
    urgencyGroup: 'urgent',
    tier: 'national',
    jurisdiction: 'India (National — participating States/UTs)',
    authority: 'Ministry of Home Affairs / State Emergency Response Centres',
    sourceUrl: 'https://112.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 90,
    sourceStatus: 'verified',
    availabilityNote: 'Listed as 24×7 toll-free emergency dispatch across participating States/UTs. Confirm local coverage on 112.gov.in.',
    uncertaintyNote:
      'Dispatch decisions and arrival times are controlled solely by local emergency services. Calling 112 does not guarantee a routine welfare visit.',
    scope: 'Immediate danger, violence, fall/injury, fire, or urgent need for police/ambulance response.',
    situations: ['immediate_safety', 'welfare_check_request', 'crisis_isolation'],
    printable: true,
    voiceLabel: '1-1-2 Emergency Response',
  },
  {
    id: 'ambulance-108-102',
    name: 'Public Ambulance Services (State Coverage)',
    phone: '108 / 102',
    category: 'emergency',
    urgencyGroup: 'urgent',
    tier: 'state',
    jurisdiction: 'State / UT (varies by State Health Mission)',
    authority: 'National Health Mission / State Health Departments',
    sourceUrl: 'https://nhm.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 90,
    sourceStatus: 'verified',
    availabilityNote: 'Availability, toll-free numbers (108 vs 102), and coverage vary by State/UT. Use 112 if unsure.',
    uncertaintyNote:
      'This guide does not confirm live ambulance availability or wait times. Do not share medical details on public websites.',
    scope: 'Urgent medical transport requests via public health systems.',
    situations: ['immediate_safety'],
    printable: true,
    voiceLabel: '1-0-8 or 1-0-2 Ambulance, check state coverage',
  },
  {
    id: 'elderline-14567',
    name: 'Elderline — National Helpline for Senior Citizens',
    phone: '14567',
    category: 'helpline',
    urgencyGroup: 'routine',
    tier: 'national',
    jurisdiction: 'India (State-operated helpline nodes)',
    authority: 'Department of Social Justice & Empowerment (DoSJE / MoSJE)',
    sourceUrl: 'https://elderline.dosje.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 60,
    sourceStatus: 'verified',
    availabilityNote:
      'Toll-free voice helpline run through state-operated nodes. Operating hours and field-team capacity vary by state; confirm current hours on the official portal.',
    uncertaintyNote:
      'Elderline may coordinate referrals with local authorities where available, but this guide cannot promise a welfare visit or specific response time.',
    scope: 'Information, pension/legal guidance, emotional support, abuse referral, and coordination enquiries for older adults.',
    situations: ['welfare_check_request', 'crisis_isolation', 'helpline_support', 'legal_or_neglect_support'],
    printable: true,
    voiceLabel: '1-4-5-6-7 Elderline Senior Citizen Helpline',
  },
  {
    id: 'ndma-guidance',
    name: 'National Disaster Management Authority (NDMA)',
    phone: '',
    category: 'disaster_management',
    urgencyGroup: 'routine',
    tier: 'national',
    jurisdiction: 'India (National policy & State/District links)',
    authority: 'National Disaster Management Authority',
    sourceUrl: 'https://ndma.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 90,
    sourceStatus: 'verified',
    availabilityNote: 'Official website for disaster advisories and State Disaster Management Authority links; no universal walk-in welfare-check number is listed here.',
    uncertaintyNote:
      'Disaster control room numbers change by event and district. Check the current official alert from your State or District Disaster Management Authority.',
    scope: 'Crisis advisories (heatwave, flood, cyclone) and links to state disaster authorities.',
    situations: ['crisis_isolation', 'local_office_lookup'],
    printable: false,
    voiceLabel: 'National Disaster Management Authority website',
  },
  {
    id: 'mha-ndm-portal',
    name: 'MHA Disaster Management Division (Control Room Reference)',
    phone: '',
    category: 'disaster_management',
    urgencyGroup: 'routine',
    tier: 'national',
    jurisdiction: 'India (National — re-verification due)',
    authority: 'Ministry of Home Affairs (Disaster Management Division)',
    sourceUrl: 'https://ndmindia.mha.gov.in/',
    lastVerifiedDate: '2025-11-15',
    reviewCadenceDays: 90,
    sourceStatus: 'verified',
    availabilityNote: 'Official disaster advisories portal. Confirm current contact numbers directly on the site before relying on them in a crisis.',
    uncertaintyNote:
      'This entry is past its review cycle and marked stale until re-checked against the live official portal.',
    scope: 'National disaster situation reports and official preparedness references.',
    situations: ['crisis_isolation'],
    printable: false,
    voiceLabel: 'Ministry of Home Affairs Disaster Management portal',
  },
  {
    id: 'dosje-policy',
    name: 'Department of Social Justice & Empowerment (Senior Citizen Policy)',
    phone: '',
    category: 'social_welfare',
    urgencyGroup: 'routine',
    tier: 'national',
    jurisdiction: 'India (Central framework)',
    authority: 'Ministry of Social Justice & Empowerment',
    sourceUrl: 'https://socialjustice.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 120,
    sourceStatus: 'verified',
    availabilityNote: 'Official policy portal (Maintenance and Welfare of Parents and Senior Citizens Act, 2007 and national programmes). Not an emergency dispatch channel.',
    uncertaintyNote:
      'Scheme rules, helplines, and local office structures differ by State/UT. Confirm implementation with your State Social Welfare Department.',
    scope: 'National senior citizen welfare policies, Maintenance Act references, and programme documentation.',
    situations: ['helpline_support', 'local_office_lookup', 'legal_or_neglect_support'],
    printable: false,
    voiceLabel: 'Department of Social Justice and Empowerment website',
  },
  {
    id: 'india-gov-state-directory',
    name: 'Official State & UT Government Websites Directory',
    phone: '',
    category: 'social_welfare',
    urgencyGroup: 'routine',
    tier: 'state',
    jurisdiction: 'All Indian States & Union Territories',
    authority: 'National Portal of India (india.gov.in)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 90,
    sourceStatus: 'verified',
    availabilityNote: 'Official directory pointing to authentic State/UT government portals to locate Social Welfare Departments without relying on forwarded numbers.',
    uncertaintyNote:
      'Local department names vary (Social Welfare, Social Justice, Women & Child/Senior Welfare). Check the latest district directory on the state portal.',
    scope: 'Finding authentic State/UT Social Welfare Departments and District Collectorate websites.',
    situations: ['local_office_lookup', 'welfare_check_request', 'helpline_support'],
    printable: true,
    voiceLabel: 'India dot gov dot in State and Union Territory portal directory',
  },
  {
    id: 'district-social-welfare-feed',
    name: 'District Social Welfare Officer (DSWO) Local Contact Feed',
    phone: '',
    category: 'social_welfare',
    urgencyGroup: 'routine',
    tier: 'district',
    jurisdiction: 'District / Local (India — directory feed unavailable)',
    authority: 'District Administration / State Social Welfare Departments',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedDate: '',
    reviewCadenceDays: 60,
    sourceStatus: 'unavailable',
    availabilityNote:
      'No verified live district-level phone directory is connected to this guide. Do not rely on unverified forwarded numbers.',
    uncertaintyNote:
      'Office locations, local desk hours, and outreach availability cannot be confirmed here. Use your official State/District portal or Elderline (14567) to look up the current office.',
    scope: 'Placeholder official-source route showing that local DSWO contacts must be confirmed directly with the District Administration.',
    situations: ['local_office_lookup', 'welfare_check_request'],
    printable: false,
    voiceLabel: 'District Social Welfare Office local listing is currently unavailable; verify on official state portal',
  },
  {
    id: 'nalsa-legal-aid',
    name: 'NALSA / SLSA / DLSA Free Legal Aid Information',
    phone: '',
    category: 'legal_aid',
    urgencyGroup: 'routine',
    tier: 'district',
    jurisdiction: 'National, State & District Legal Services Authorities',
    authority: 'National Legal Services Authority (NALSA)',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 120,
    sourceStatus: 'verified',
    availabilityNote: 'Official information on legal services for senior citizens. Front-office hours vary by district court complex; not for urgent rescue.',
    uncertaintyNote:
      'Eligibility and panel-advocate assignment depend on the applicable State Legal Services Authority rules.',
    scope: 'Legal awareness, neglect/maintenance guidance, and locating District Legal Services Authorities.',
    situations: ['legal_or_neglect_support', 'local_office_lookup'],
    printable: true,
    voiceLabel: 'National Legal Services Authority website',
  },
  {
    id: 'cpgrams-grievance',
    name: 'CPGRAMS — Public Grievance Redress Portal',
    phone: '',
    category: 'grievance',
    urgencyGroup: 'routine',
    tier: 'national',
    jurisdiction: 'India (Central & State-linked grievances)',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-30',
    reviewCadenceDays: 120,
    sourceStatus: 'verified',
    availabilityNote: 'Online grievance portal for routine service-delivery issues only. Do NOT use for emergencies or urgent welfare checks.',
    uncertaintyNote:
      'Processing times vary by ministry or state department. This guide makes no timeline promise.',
    scope: 'Formal follow-up on delayed public welfare services or administrative complaints after routine contact fails.',
    situations: ['legal_or_neglect_support'],
    printable: false,
    voiceLabel: 'CPGRAMS public grievance portal for non-emergency complaints only',
  },
]);

export const CARER_CHECKLIST = Object.freeze([
  {
    id: 'urgent-first',
    heading: '1. Rule out immediate danger first',
    body: 'If you have reason to believe an older adult is in immediate physical danger, injured, locked in during a hazard, or facing abuse, call 112 directly. Do not wait for a routine helpline callback or website form.',
  },
  {
    id: 'protect-privacy',
    heading: '2. Never publish personal details or status publicly',
    body: 'Do not post a person’s name, home address, apartment number, phone number, live location, medical condition, or "alone / unreachable" status on social media, open group chats, or public trackers.',
  },
  {
    id: 'consent-dignity',
    heading: '3. Respect autonomy and consent in non-emergencies',
    body: 'When there is no urgent safety risk, check in directly or through a trusted person the older adult has previously agreed to involve. Share information only with official channels on a need-to-know basis.',
  },
  {
    id: 'non-medical-prep',
    heading: '4. Prepare practical, non-medical details privately',
    body: 'Before calling an official channel privately (never type these into this page), keep basic practical notes handy: last confirmed contact time, nearest landmark/jurisdiction, preferred spoken language, and whether a trusted key-holder lives nearby.',
  },
  {
    id: 'verify-source',
    heading: '5. Double-check forwarded numbers',
    body: 'Local welfare desks and crisis control rooms change numbers during emergencies. Confirm any local number through an official .gov.in or .nic.in portal before calling or sharing it with family.',
  },
  {
    id: 'paper-backup',
    heading: '6. Keep a printed offline card',
    body: 'Print the high-contrast contact card and write private local numbers on paper only. Store it near a landline or fridge so it stays readable during power cuts or poor mobile connectivity.',
  },
]);

export const PRINTABLE_BLANK_SLOTS = Object.freeze([
  'Local police station number (write on paper only)',
  'District Social Welfare Office / DSWO (write on paper only)',
  'Trusted neighbour or building contact (write on paper only)',
  'Family member or carer contact (write on paper only)',
  'Preferred language & access note (write on paper only — no medical details)',
]);
