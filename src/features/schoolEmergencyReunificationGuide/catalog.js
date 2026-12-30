/**
 * Scoped, sourced, and date-stamped catalog for the School Emergency
 * Reunification & Guardian Procedure Guide (#8053).
 *
 * PRIVACY GUARANTEE:
 * - Zero student lookup, zero child names, zero school/student IDs,
 *   and zero personal or guardian phone numbers are stored or collected.
 * - No fabricated phone numbers, email addresses, live shelter occupancy,
 *   or guaranteed pickup timelines are invented.
 * - Official national/state URLs are tagged `dataKind: 'official_reference'`.
 *   School- and district-level scenario records demonstrating conflicts,
 *   stale contacts, missing safeguarding, and unavailable sources are clearly
 *   tagged `dataKind: 'illustrative_demo'`.
 */

export const GUIDE_META = {
  referenceDate: '2026-12-30',
  staleFrameworkDays: 180,
  staleProcedureDays: 30,
  staleContactDays: 60,
  version: '2026.12.1',
  ownerRole: 'Civic Help Setu Education Safety Maintainers (community-reviewed; non-government)',
  disclaimer:
    'General preparedness guide only — not live incident command, not an official school notice, and not a public student lookup. Never share child names, school IDs, or guardian phone numbers here.',
  liveIncidentWarning:
    'During an active emergency, follow ONLY live official alerts from your district administration, police/112, SACHET, and your school’s pre-registered communication channels. Do not travel to campus solely based on this static preparation page.',
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official source reference',
  illustrative_demo: 'Illustrative procedure demo (verify locally)',
};

export const RECORD_STATUS_META = {
  verified: { label: 'Published & current', tone: 'success' },
  stale: { label: 'Stale / needs re-verification', tone: 'warning' },
  conflicting: { label: 'Conflicting school vs district rules', tone: 'danger' },
  incomplete: { label: 'Incomplete safeguarding details', tone: 'warning' },
  unavailable: { label: 'Source unavailable', tone: 'danger' },
  superseded: { label: 'Superseded', tone: 'neutral' },
};

export const SCOPE_LABELS = {
  school: 'School level',
  district: 'District level',
  state: 'State level',
  national: 'National level',
};

export const OFFICIAL_SOURCES = [
  {
    id: 'ndma-home',
    title: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'National (India)',
    url: 'https://www.ndma.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'NDMA, Government of India',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'National disaster preparedness framework covering school disaster management plans and public safety advisories.',
  },
  {
    id: 'ndma-school-safety-policy',
    title: 'NDMA National Disaster Management Guidelines — School Safety Policy',
    jurisdiction: 'National (India)',
    url: 'https://www.ndma.gov.in/images/guidelines/School-Safety-Policy.pdf',
    lastVerifiedAt: '2026-12-30',
    owner: 'NDMA, Government of India',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Authoritative statutory policy reference on school safety committees, emergency drills, and structured evacuation/handover preparedness.',
  },
  {
    id: 'sachet-cap',
    title: 'SACHET — Common Alerting Protocol (CAP) Official Alert Portal',
    jurisdiction: 'National (India)',
    url: 'https://sachet.ndma.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'NDMA / State Disaster Management Authorities',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Official geo-targeted disaster alert feed for active weather, flood, and civil emergency warnings.',
  },
  {
    id: 'erss-112',
    title: 'Emergency Response Support System (112 India)',
    jurisdiction: 'National (India)',
    url: 'https://112.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'Ministry of Home Affairs, Government of India',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Single national emergency response portal (112) when school or district phone channels are unreachable.',
  },
  {
    id: 'moe-dsel',
    title: 'Department of School Education & Literacy (MoE)',
    jurisdiction: 'National (India)',
    url: 'https://dsel.education.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'Ministry of Education, Government of India',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Central school education circulars, Samagra Shiksha safety components, and compliance frameworks.',
  },
  {
    id: 'ncpcr-home',
    title: 'National Commission for Protection of Child Rights (NCPCR)',
    jurisdiction: 'National (India)',
    url: 'https://ncpcr.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'NCPCR (Statutory Body)',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Statutory child safety manuals, safeguarding expectations, and escalation context for schools.',
  },
  {
    id: 'mission-vatsalya',
    title: 'Mission Vatsalya — Child Welfare & Protection Framework',
    jurisdiction: 'National (India)',
    url: 'https://missionvatsalya.wcd.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'Ministry of Women & Child Development',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Official child protection and Child Welfare Committee (CWC) escalation portal for unaccompanied or uncollected children during emergencies.',
  },
  {
    id: 'cbse-home',
    title: 'Central Board of Secondary Education (CBSE)',
    jurisdiction: 'National — CBSE-affiliated schools',
    url: 'https://www.cbse.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'CBSE',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Official board circular portal for affiliated schools. Individual schools must publish local reunification appendices.',
  },
  {
    id: 'osdma-home',
    title: 'Odisha State Disaster Management Authority (OSDMA)',
    jurisdiction: 'State — Odisha',
    url: 'https://www.osdma.org/',
    lastVerifiedAt: '2026-12-30',
    owner: 'OSDMA, Government of Odisha',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'State disaster advisories and coastal emergency coordination portal for Odisha districts.',
  },
  {
    id: 'ksdma-home',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    jurisdiction: 'State — Kerala',
    url: 'https://sdma.kerala.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'KSDMA, Government of Kerala',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'State emergency alert and district disaster coordination authority for Kerala.',
  },
  {
    id: 'maharashtra-portal',
    title: 'Government of Maharashtra — Official Portal',
    jurisdiction: 'State — Maharashtra',
    url: 'https://www.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'Government of Maharashtra',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Official state government gateway linking to School Education and Sports Department notices.',
  },
  {
    id: 'scert-maharashtra',
    title: 'SCERT Maharashtra (MAA) Official Portal',
    jurisdiction: 'State — Maharashtra',
    url: 'https://www.maa.ac.in/',
    lastVerifiedAt: '2026-12-30',
    owner: 'State Council of Educational Research & Training, Maharashtra',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'official_reference',
    note: 'Academic and school preparedness guidance portal for Maharashtra schools.',
  },
  {
    id: 'stale-circular-demo',
    title: 'Archived School Evacuation Circular Reference (Stale Demo)',
    jurisdiction: 'National (Illustrative Archived Reference)',
    url: 'https://www.ndma.gov.in/',
    lastVerifiedAt: '2026-02-15',
    owner: 'Illustrative archived entry — do not rely on for active contact routing',
    reviewCadenceDays: 180,
    availability: 'available',
    dataKind: 'illustrative_demo',
    note: 'Intentionally outdated reference date used to test stale-source warning propagation and review queues.',
  },
  {
    id: 'unavailable-school-feed-demo',
    title: 'School Reunification Circular Portal (Unavailable Source Demo)',
    jurisdiction: 'District — Pune (Illustrative Unreachable Circular)',
    url: 'https://www.maharashtra.gov.in/',
    lastVerifiedAt: '2026-11-10',
    owner: 'Illustrative unavailable school-circular endpoint',
    reviewCadenceDays: 30,
    availability: 'unavailable',
    dataKind: 'illustrative_demo',
    note: 'Simulates an unreachable or withdrawn school circular so guardians are shown fallback official portals instead of guessed instructions.',
  },
];

export const DISTRICT_PROFILES = [
  {
    id: 'odisha',
    name: 'Odisha',
    stateAuthorityLabel: 'Odisha State Disaster Management Authority (OSDMA)',
    statePortalUrl: 'https://www.osdma.org/',
    districts: [
      {
        id: 'balasore',
        name: 'Balasore',
        educationOfficeRole: 'District Education Officer (DEO) & Block Education Officers (BEOs)',
        emergencyCoordinationRole: 'District Emergency Operations Centre (DEOC) / District Collectorate',
        localNote: 'Coastal cyclone and flood zone; verify whether schools are also designated as relief shelters before travelling.',
      },
    ],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    stateAuthorityLabel: 'Kerala State Disaster Management Authority (KSDMA)',
    statePortalUrl: 'https://sdma.kerala.gov.in/',
    districts: [
      {
        id: 'wayanad',
        name: 'Wayanad',
        educationOfficeRole: 'Deputy Director of Education (DDE) & District School Safety Nodal Officer',
        emergencyCoordinationRole: 'District Emergency Operations Centre (DEOC)',
        localNote: 'Hill-terrain heavy-rainfall and landslide advisory area; road closures can redirect reunification to secondary staging zones.',
      },
    ],
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    stateAuthorityLabel: 'Government of Maharashtra / SCERT (MAA)',
    statePortalUrl: 'https://www.maharashtra.gov.in/',
    districts: [
      {
        id: 'pune',
        name: 'Pune',
        educationOfficeRole: 'Education Officer (Primary / Secondary), Zilla Parishad / Municipal School Board',
        emergencyCoordinationRole: 'District Disaster Management Cell & Municipal Emergency Control',
        localNote: 'Urban waterlogging and traffic-disruption context; always wait for school release-window notices to avoid blocking emergency lanes.',
      },
    ],
  },
];

export const PROCEDURES = [
  {
    id: 'odisha-balasore-district-reunification',
    title: 'Balasore District — Coastal Emergency School Reunification Framework',
    stateId: 'odisha',
    districtId: 'balasore',
    scope: 'district',
    jurisdiction: 'District — Balasore, Odisha (Illustrative district profile)',
    authorityRole: 'District Education Officer (DEO) in coordination with Balasore DEOC',
    status: 'verified',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-22',
    contactLastVerifiedAt: '2026-12-20',
    sourceIds: ['ndma-school-safety-policy', 'osdma-home', 'sachet-cap', 'mission-vatsalya'],
    guidanceScope: 'general_preparation',
    releaseLocationType: 'offsite_designated_zone',
    travelDirective: 'wait_for_official_clearance',
    guardianIdRule: 'photo_id_or_secondary_verification',
    summary:
      'General preparedness structure for controlled student release after cyclone, flood, or severe-weather alerts in coastal districts. Live incident staging sites are announced only during an active alert.',
    communicationChannels: [
      'Official SACHET / district disaster alert broadcasts before campus travel.',
      'School’s pre-registered parent notice channel (SMS / school app / noticeboard) — no phone numbers are published here.',
      'Printed bilingual notice posted at designated reunification gate and block education office.',
    ],
    guardianVerificationSteps: [
      'Bring valid photo ID and check whether your name is pre-listed on the school’s offline emergency authorization card (kept inside the school, never online here).',
      'Line up in the marked Request Area so the Release Area remains uncrowded and safe.',
      'If ID is lost during evacuation, staff should apply the school’s secondary verification rule with two authorized school staff witnessing.',
      'Sign the school’s private paper release log before exiting; do not photograph other children or log sheets.',
    ],
    childSafeguarding: [
      'No child is released to an unlisted adult solely on verbal assurance or unverified phone call.',
      'Two-staff supervision is expected at the student holding and handover checkpoints.',
      'No public rosters, student photos, or roll numbers posted on social media or public web lookup tools.',
      'Uncollected children remain under supervised school care until guardian arrival or formal Child Welfare Committee (CWC) / 1098 protocol handoff.',
    ],
    uncertaintyNote:
      'Illustrative district baseline built from national policy references. Confirm the exact off-site assembly zone and signed authorisation form directly with your school office.',
  },
  {
    id: 'odisha-balasore-school-gate-conflict',
    title: 'Sample Government High School Notice — Gate Pickup Circular (Conflict Demo)',
    stateId: 'odisha',
    districtId: 'balasore',
    scope: 'school',
    jurisdiction: 'School — Balasore Block (Illustrative school circular)',
    authorityRole: 'School Headmaster / School Disaster Management Committee',
    status: 'conflicting',
    dataKind: 'illustrative_demo',
    conflictsWithId: 'odisha-balasore-district-reunification',
    lastVerifiedAt: '2026-12-18',
    contactLastVerifiedAt: '2026-12-18',
    sourceIds: ['ndma-school-safety-policy', 'osdma-home'],
    guidanceScope: 'general_preparation',
    releaseLocationType: 'main_campus_gate',
    travelDirective: 'immediate_parent_pickup',
    guardianIdRule: 'photo_id_or_secondary_verification',
    summary:
      'Illustrative school-level handbook line advising parents to come straight to the main campus gate immediately after hearing an alarm — directly conflicting with the district framework.',
    communicationChannels: [
      'Printed school handbook notice (may predate latest district cyclone shelter routing).',
      'Local school noticeboard announcement.',
    ],
    guardianVerificationSteps: [
      'Request student at main campus gate using parent photo ID.',
      'Manual paper sign-out by class teacher.',
    ],
    childSafeguarding: [
      'Supervised waiting area inside school verandah.',
      'No formal backup protocol published for uncollected children or lost IDs during off-site relocation.',
    ],
    conflictSummary:
      'CONFLICT: School handbook instructs immediate pickup at the main campus gate, whereas the district framework instructs guardians to wait for official clearance and use an off-site designated reunification zone.',
    uncertaintyNote:
      'Do not follow the conflicting instruction during a live emergency. Request written clarification from the School Headmaster and District Education Officer before an incident.',
  },
  {
    id: 'kerala-wayanad-district-reunification',
    title: 'Wayanad District — Monsoon & Landslide Relocation Reunification Guide',
    stateId: 'kerala',
    districtId: 'wayanad',
    scope: 'district',
    jurisdiction: 'District — Wayanad, Kerala (Illustrative district profile)',
    authorityRole: 'Deputy Director of Education (DDE) with Wayanad DEOC',
    status: 'verified',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-26',
    contactLastVerifiedAt: '2026-12-24',
    sourceIds: ['ndma-school-safety-policy', 'ksdma-home', 'sachet-cap', 'ncpcr-home'],
    guidanceScope: 'general_preparation',
    releaseLocationType: 'offsite_designated_zone',
    travelDirective: 'wait_for_official_clearance',
    guardianIdRule: 'photo_id_or_secondary_verification',
    summary:
      'Preparedness workflow emphasizing road-access clearance, language-accessible announcements, disability-inclusive handover zones, and strict child-release logging.',
    communicationChannels: [
      'Official KSDMA / SACHET advisories and DEOC public announcements.',
      'School’s pre-registered parent notice channel with plain-language updates (no live student roster posted publicly).',
      'Accessible verbal and printed notices at the designated request desk.',
    ],
    guardianVerificationSteps: [
      'Confirm the active pickup zone from an official school/DEOC notice before travelling.',
      'Present photo ID or complete the school’s documented two-witness secondary verification when displaced without documents.',
      'Ensure a calm, step-free pickup lane is available for guardians or students requiring mobility or sensory support.',
    ],
    childSafeguarding: [
      'Controlled separation between Request Area, Student Holding Area, and Release Exit.',
      'Authorized guardian list checked privately by school staff; no public list lookup permitted.',
      'Unaccompanied or injured children follow medical / CWC protection handoff recorded privately by authorised officials.',
    ],
    uncertaintyNote:
      'Illustrative district baseline. Live road closures and secondary staging zones are published only by official district authorities during an active alert.',
  },
  {
    id: 'kerala-wayanad-school-stale-contact',
    title: 'Sample Hill-Zone Upper Primary School — Reunification Contact Sheet (Stale Demo)',
    stateId: 'kerala',
    districtId: 'wayanad',
    scope: 'school',
    jurisdiction: 'School — Wayanad District (Illustrative school record)',
    authorityRole: 'School Safety Nodal Teacher / Parent-Teacher Association',
    status: 'stale',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-09-10',
    contactLastVerifiedAt: '2026-07-10',
    sourceIds: ['stale-circular-demo', 'ksdma-home'],
    guidanceScope: 'general_preparation',
    releaseLocationType: 'offsite_designated_zone',
    travelDirective: 'wait_for_official_clearance',
    guardianIdRule: 'photo_id_only_unstated_backup',
    summary:
      'Demonstrates a school reunification notice whose contact channel verification date is older than the 60-day freshness threshold and relies on an archived reference circular.',
    communicationChannels: [
      'School office landline / nodal desk channel — UNVERIFIED / STALE (last checked over 60 days ago; contact number intentionally withheld).',
      'Fallback: check official KSDMA / SACHET portal or dial 112 in an active emergency.',
    ],
    guardianVerificationSteps: [
      'Notice specifies photo ID check, but backup rule for guardians without ID has not been re-verified since September 2026.',
    ],
    childSafeguarding: [
      'Basic gate sign-out mentioned; updated two-staff supervision and CWC handoff note pending annual review.',
    ],
    uncertaintyNote:
      'Contact verification is overdue (>60 days). Do not depend on unverified school desk contacts during a crisis; escalate through the review workflow to refresh.',
  },
  {
    id: 'maharashtra-pune-district-incomplete',
    title: 'Pune District — Urban School Emergency Release Baseline (Incomplete Demo)',
    stateId: 'maharashtra',
    districtId: 'pune',
    scope: 'district',
    jurisdiction: 'District — Pune, Maharashtra (Illustrative district profile)',
    authorityRole: 'Education Officer (Zilla Parishad / Municipal School Board)',
    status: 'incomplete',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-10',
    contactLastVerifiedAt: '2026-12-08',
    sourceIds: ['moe-dsel', 'maharashtra-portal', 'scert-maharashtra', 'cbse-home'],
    guidanceScope: 'general_preparation',
    releaseLocationType: 'offsite_designated_zone',
    travelDirective: 'wait_for_official_clearance',
    guardianIdRule: 'not_published',
    summary:
      'Shows published urban traffic/staging expectations while transparently marking missing published details on lost-ID verification and child safeguarding handoffs.',
    communicationChannels: [
      'School’s pre-registered parent communication channel during official dispersal windows.',
      'Municipal disaster alert notices and official state portal announcements.',
    ],
    guardianVerificationSteps: [
      'Not published in full — guardian verification rules for lost ID or temporary alternate pickup adults must be confirmed in writing with the school.',
    ],
    childSafeguarding: [],
    uncertaintyNote:
      'Child safeguarding handoff expectations are not yet attached to this district profile. Treat missing sections as unconfirmed — never assume policy.',
  },
  {
    id: 'maharashtra-pune-school-unavailable',
    title: 'Sample Urban Secondary School — Reunification Circular (Unavailable Source Demo)',
    stateId: 'maharashtra',
    districtId: 'pune',
    scope: 'school',
    jurisdiction: 'School — Pune Urban Block (Illustrative school record)',
    authorityRole: 'School Management Committee (SMC)',
    status: 'unavailable',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-11-10',
    contactLastVerifiedAt: '2026-10-01',
    sourceIds: ['unavailable-school-feed-demo', 'erss-112', 'ncpcr-home'],
    guidanceScope: 'general_preparation',
    releaseLocationType: 'unknown',
    travelDirective: 'wait_for_official_clearance',
    guardianIdRule: 'not_published',
    summary:
      'School circular URL could not be retrieved or was withdrawn. Civic Help Setu refuses to guess school-specific gates, contacts, or timelines.',
    communicationChannels: [
      'School circular feed currently unavailable — rely on official printed school notices, district education office, SACHET, or 112.',
    ],
    guardianVerificationSteps: [],
    childSafeguarding: [],
    uncertaintyNote:
      'Primary school circular source is unavailable. Contact the school office directly during normal hours or review national safeguarding guidance (NDMA / NCPCR).',
  },
];

export const PREPAREDNESS_CHECKLISTS = [
  {
    id: 'family-before',
    title: 'Family Preparedness Checklist (Before an Emergency)',
    phase: 'general_preparation',
    subtitle:
      'Complete and keep privately at home or on paper. Do NOT enter child names, school IDs, or phone numbers into this website.',
    items: [
      { id: 'fam-1', text: 'Confirm how the school sends emergency alerts (SMS, official app, or printed noticeboard) and keep your contact current with the school office directly.' },
      { id: 'fam-2', text: 'Write down on paper (not in this app) the school’s approved alternate pickup adults and verify the school holds that signed card.' },
      { id: 'fam-3', text: 'Ask the school where the primary and backup off-site reunification zones are located.' },
      { id: 'fam-4', text: 'Ask the school what guardian ID or secondary verification rule applies if photo ID is lost during evacuation.' },
      { id: 'fam-5', text: 'Keep a photocopy or accessible backup of guardian photo ID ready in your emergency pouch.' },
      { id: 'fam-6', text: 'Confirm accessibility accommodations (step-free pickup lane, language support, or medical-equipment handover) with the school coordinator.' },
    ],
    paperPrompt: 'Private paper note (fill in ONLY after printing): Approved zone: __________________ | Alternate gate: __________________ | Date checked with school: ____-__-__',
  },
  {
    id: 'live-incident',
    title: 'Guardian Live Incident Reunification Checklist',
    phase: 'live_incident_protocol',
    subtitle:
      'Use alongside live official instructions only. Static checklists NEVER override active police, DEOC, or school orders.',
    items: [
      { id: 'live-1', text: 'Pause and verify the latest alert via official SACHET, 112, DEOC, or your school’s registered notice channel — do not act on forwarded rumours.' },
      { id: 'live-2', text: 'Travel only after official clearance confirms the active reunification site and safe approach roads.' },
      { id: 'live-3', text: 'Leave emergency vehicle lanes clear around the school and staging zone.' },
      { id: 'live-4', text: 'Bring valid photo ID and proceed to the marked Request Area (not directly into student holding rooms).' },
      { id: 'live-5', text: 'Do NOT post student names, photos, roll numbers, or live gate videos on social media.' },
      { id: 'live-6', text: 'Complete the school’s private paper release sign-out before leaving with your child.' },
    ],
    paperPrompt: 'Private paper note (fill in ONLY after printing): Active official alert time: __________ | Announced zone: __________________ | Sign-out completed: [ ] Yes',
  },
  {
    id: 'authority-review',
    title: 'Education Authority & School Safety Review Checklist',
    phase: 'general_preparation',
    subtitle:
      'For District Education Officers, School Headmasters, SMCs, and Parent-Teacher representatives auditing published procedures.',
    items: [
      { id: 'auth-1', text: 'Verify school-level reunification gate and travel rules do not conflict with district disaster shelter assignments.' },
      { id: 'auth-2', text: 'Confirm reunification contact channels have been tested and re-dated within the past 60 days (no stale desk contacts).' },
      { id: 'auth-3', text: 'Publish clear guardian verification steps including a documented secondary verification path when photo ID is unavailable.' },
      { id: 'auth-4', text: 'Document child safeguarding controls: two-staff supervision, private paper sign-out logs, no public student lookup, and CWC/1098 escalation for uncollected children.' },
      { id: 'auth-5', text: 'Ensure instructions are plain-language, translated for local families, printable in black-and-white, and accessible to low-bandwidth devices.' },
      { id: 'auth-6', text: 'Remove withdrawn or outdated circulars immediately and label effective/last-verified dates clearly.' },
    ],
    paperPrompt: 'Official committee review record (fill in ONLY offline): School / Block code: __________________ | Next review due: ____-__-__',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'Controlled reunification',
    definition:
      'An organised handover process where schools verify each guardian privately and record sign-out before releasing a child, keeping children accounted for during confusion or evacuation.',
  },
  {
    term: 'General preparation vs live incident instructions',
    definition:
      'General preparation covers planning, drills, and verifying published policies before a crisis. Live incident instructions are time-sensitive orders issued by official authorities during an actual emergency and always take priority.',
  },
  {
    term: 'Request Area vs Student Holding Area',
    definition:
      'Guardians check in at the Request Area while students stay supervised in a separate Holding Area. Staff bring the student to the Release Area only after private verification.',
  },
  {
    term: 'Child safeguarding handoff',
    definition:
      'Published rules ensuring children are released only to authorised adults, supervised by staff (ideally two), kept out of public photos/rosters, and referred to official child welfare authorities (CWC / 1098) if uncollected.',
  },
  {
    term: 'Stale contact channel',
    definition:
      'A communication desk or phone/notice channel whose last-verified date is older than 60 days. It may be unreachable or reassigned during an emergency.',
  },
  {
    term: 'Conflicting school vs district procedure',
    definition:
      'A mismatch where a school notice directs families differently from the district disaster plan (for example, main campus gate vs off-site reunification zone, or immediate travel vs waiting for official clearance).',
  },
];

export const SOURCE_LIMITATIONS = [
  'Civic Help Setu is an independent civic guidance tool and does not operate a live alert service, school database, or public student lookup.',
  'Never assume a school-level circular is current unless its last-verified date and contact-verified date are within the review window.',
  'This page does not invent pickup timelines, staffing levels, contact phone numbers, or live campus closure status.',
  'Review packets generated in the Source Review Workflow remain strictly inside your browser (NOT submitted to any government office).',
];
