export const FEATURE = {
  slug: 'public-park-accessibility-and-playground-equipment-maintenance-grievance-guide',
  title: 'Public Park Accessibility and Playground Equipment Maintenance Grievance Guide',
  summary:
    'Report accessibility barriers, broken playground equipment, and maintenance problems in public parks. Find the likely authority, prepare safe evidence, and keep the right details for follow-up.',
  disclaimer:
    'Civic Help Setu is an independent civic guide. It does not file complaints on your behalf, confirm local park ownership, or guarantee response times. Always verify the current portal or phone number with your local body.',
  emergencyNotice:
    'If someone is in immediate danger or a hazard could cause serious injury right now (such as exposed live wires, a collapsing structure, fire, or a fallen tree blocking an exit), keep everyone clear and call 112 (Emergency Response Support System). Do not touch damaged equipment or attempt repairs.',
};

export const CATEGORIES = [
  {
    id: 'accessibility',
    label: 'Accessibility',
    shortLabel: 'Accessibility',
    badge: 'Access barrier',
    description:
      'Barriers that stop disabled people, older adults, or parents with strollers from entering or using the park safely.',
    responseHint: 'Report to the park authority engineering or accessibility wing. For systemic denial of access, note the Rights of Persons with Disabilities (RPwD) Act escalation option.',
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    shortLabel: 'Maintenance',
    badge: 'Repair or upkeep',
    description:
      'Damaged play or fitness equipment, worn paths, dim or broken lights, and uncollected waste needing scheduled repair or cleaning.',
    responseHint: 'Report to the responsible municipal or park department with the park name, zone, and clear photos taken from a safe spot.',
  },
  {
    id: 'immediate-hazards',
    label: 'Immediate hazards',
    shortLabel: 'Immediate hazards',
    badge: 'Urgent safety risk',
    description:
      'Active dangers that need urgent containment before someone gets hurt — not routine repair queues.',
    responseHint: 'Move away, warn nearby visitors if safe to do so, and call 112 or the local emergency/control-room line right away. File a written ticket only after safety is addressed.',
  },
];

export const ISSUE_TOPICS = [
  {
    id: 'missing-ramps',
    category: 'accessibility',
    title: 'Missing or unsafe ramps',
    examples: 'Steps with no ramp at the park gate, steep or broken slopes, missing handrails, or kerbs without level drop-offs.',
    likelyUnit: 'Engineering / Public Works & Accessibility cell of the park owner',
    whatToNote: 'Gate name, step count or height difference, whether wheelchair or stroller entry is blocked, and any alternate step-free gate.',
    safeEvidence: 'Wide photo showing the gate, steps, and path edge from flat ground — no people needed in the frame.',
  },
  {
    id: 'inaccessible-toilets',
    category: 'accessibility',
    title: 'Inaccessible or locked toilets',
    examples: 'No step-free toilet stall, locked accessible cubicle, narrow doorway, missing grab bars, or blocked approach path.',
    likelyUnit: 'Sanitation / Public Toilet division or park operator (under municipal body)',
    whatToNote: 'Toilet block name or gate, date and time visited, whether locked or missing fittings, and if an accessible alternative exists.',
    safeEvidence: 'Exterior photo of the entrance, signage, lock, or step. Do not photograph inside occupied toilets or capture visitors.',
  },
  {
    id: 'broken-play-equipment',
    category: 'maintenance',
    title: 'Broken play equipment',
    examples: 'Snapped swing chains, cracked slides, loose bolts, rusty jagged edges, wobbly seesaws, or torn safety surfacing.',
    likelyUnit: 'Horticulture / Parks & Engineering maintenance wing',
    whatToNote: 'Equipment type (swing, slide, climber), zone or landmark inside the park, exact defect, and whether children can still reach it.',
    safeEvidence: 'Clear photo of the broken part from a safe distance plus a wider shot showing where it sits in the play area.',
  },
  {
    id: 'damaged-walking-paths',
    category: 'maintenance',
    title: 'Damaged walking paths',
    examples: 'Broken paving tiles, deep cracks, sunken slabs, loose gravel, puddles from bad drainage, or exposed tree roots creating trip risks.',
    likelyUnit: 'Civil Engineering / Works division of the park owner',
    whatToNote: 'Which loop or segment (for example, north gate to gazebo), approximate length, and whether wheelchair or cane users must detour.',
    safeEvidence: 'Level-angle photo showing the uneven surface next to a landmark or kerb — keep both feet on stable ground while shooting.',
  },
  {
    id: 'poor-lighting',
    category: 'maintenance',
    title: 'Poor or failed lighting',
    examples: 'Outage of path lamps, flickering poles, dark corners near gates or toilets, or overhanging branches blocking lights.',
    likelyUnit: 'Electrical / Street-lighting wing (or horticulture for pruning blocked lamps)',
    whatToNote: 'Number of dark poles, pole ID markings if painted, time observed, and whether exits, play areas, or toilets are left unlit.',
    safeEvidence: 'Daytime photo of the pole number and location, or a dusk wide shot from a well-lit safe spot showing the dark stretch.',
  },
  {
    id: 'waste-accumulation',
    category: 'maintenance',
    title: 'Waste accumulation',
    examples: 'Overflowing bins, scattered litter or broken glass, dumped garden debris, stagnant wet waste, or uncollected garbage bags.',
    likelyUnit: 'Solid Waste Management (SWM) / Sanitation wing or park upkeep contractor',
    whatToNote: 'Bin location or nearest gate, type of waste (dry litter, garden waste, broken glass), and roughly how long it has built up.',
    safeEvidence: 'Wide photo of the bin or pile and surroundings. Do not pick up sharp items, needles, or unknown waste to take a photo.',
  },
  {
    id: 'exposed-electrical-hazard',
    category: 'immediate-hazards',
    title: 'Exposed electrical wires or live poles',
    examples: 'Open junction box, hanging or sparked cables, water pooling near an electrical pole, or mild shocks reported from a fixture.',
    likelyUnit: 'Official emergency response (112) and local electricity/electrical control room',
    whatToNote: 'Exact gate or pole number, whether it is raining or flooded nearby, and if sparks, smoke, or shocks occurred.',
    safeEvidence: 'Keep well back. Only take a zoomed photo from a safe dry distance if it does not delay your call to 112.',
  },
  {
    id: 'structural-collapse-hazard',
    category: 'immediate-hazards',
    title: 'Collapsing equipment, fallen trees, or open drains',
    examples: 'Leaning swing frame, sharp shattered glass across a play pit, uncovered manhole or deep pit, or a tree/branch about to fall.',
    likelyUnit: 'Official emergency response (112), Fire/Rescue, and municipal emergency control room',
    whatToNote: 'Exact park entrance, whether anyone is injured or trapped, and whether the zone is currently open to the public.',
    safeEvidence: 'Do not step onto unstable ground or under leaning limbs. Share location landmarks first when calling emergency services.',
  },
];

export const PARK_SETTINGS = [
  {
    id: 'urban-municipal',
    label: 'City or town municipal park',
    description: 'Neighbourhood or zonal park managed by a Municipal Corporation, Municipal Council, or Nagar Panchayat.',
    primaryAuthority: 'Local Urban Body (Horticulture / Parks, Engineering, Electrical, and SWM wings)',
    whereToConfirm: 'Check the park entrance board, your ward office notice, or look up the local body name in the Local Government Directory (LGD).',
    recommendedChannel: 'Your city or town grievance portal/app (and Swachhata / Swachh Bharat Urban channel for waste or public toilet issues where supported).',
    fallbackNote: 'If a complaint stays unresolved, escalate to the Ward Officer, Deputy Commissioner (Parks/Horticulture), or Municipal Grievance Cell.',
  },
  {
    id: 'development-authority',
    label: 'Development authority or urban trust park',
    description: 'Parks in planned sectors or layouts not yet handed over to the municipal body.',
    primaryAuthority: 'City Development Authority / Urban Improvement Trust (Horticulture & Engineering wing)',
    whereToConfirm: 'Look for the authority abbreviation on the entrance sign, boundary wall, or sector layout map.',
    recommendedChannel: 'The Development Authority public grievance portal or helpline. Verify whether maintenance has been transferred to the municipal corporation.',
    fallbackNote: 'If the municipal body and development authority disagree on ownership, ask both in writing for the handover status and keep both ticket IDs.',
  },
  {
    id: 'rwa-handed-over',
    label: 'Colony park with resident group upkeep',
    description: 'Public park where a Resident Welfare Association (RWA) or community trust helps with day-to-day upkeep.',
    primaryAuthority: 'Local Municipal Body (owner) + assigned RWA / Park Management Committee (day-to-day upkeep)',
    whereToConfirm: 'Read the park gate notice board or ask the ward horticulture office whether a co-maintenance agreement applies.',
    recommendedChannel: 'Tell the park caretaker/RWA for minor upkeep, and file with the municipal body for broken equipment, ramps, toilets, lighting, or structural repairs.',
    fallbackNote: 'An RWA cannot substitute for municipal accountability on public park safety or accessibility obligations.',
  },
  {
    id: 'rural-panchayat',
    label: 'Village or rural public playground',
    description: 'Community park, school-adjacent playfield, or village commons in a rural area.',
    primaryAuthority: 'Gram Panchayat (supported by Block Development Office / District Rural Administration)',
    whereToConfirm: 'Confirm the village panchayat and block name in the Local Government Directory (LGD) or at the Panchayat Bhavan.',
    recommendedChannel: 'Written complaint to the Gram Panchayat Secretary or Sarpanch, keeping a dated signed or stamped copy.',
    fallbackNote: 'Escalate unresolved issues to the Block Development Officer (BDO) or District Grievance Cell.',
  },
  {
    id: 'state-forest-heritage',
    label: 'State garden, forest park, or heritage site',
    description: 'Botanical gardens, eco-parks, lakefront parks, or protected monument lawns.',
    primaryAuthority: 'State Horticulture / Forest / Tourism / Heritage Department or Special Park Trust',
    whereToConfirm: 'Check ticket booths, gate plaques, and official park web pages for the managing department or trust name.',
    recommendedChannel: 'The managing department’s official grievance desk or the State public grievance portal.',
    fallbackNote: 'For parks run by a Central Government agency or ministry, CPGRAMS may accept grievances; check eligibility before filing.',
  },
  {
    id: 'unsure',
    label: 'Not sure who manages this park',
    description: 'No nameplate, faded board, or conflicting info between local offices.',
    primaryAuthority: 'Start with the Municipal / Gram Panchayat office covering the park pin code',
    whereToConfirm: 'Check the park gate board, lighting pole stencil, or public toilet sign, then confirm the local body in the Local Government Directory (LGD).',
    recommendedChannel: 'Submit to the local municipal/panchayat grievance portal with a clear location pin and ask the desk to confirm or transfer the department in writing.',
    fallbackNote: 'Always note the date and ticket ID if your complaint is marked "transferred" or "not our jurisdiction".',
  },
];

export const REPORTING_CHECKLIST = [
  {
    id: 'loc-park-name',
    step: 'Location',
    label: 'Write the park name, locality/ward, city or village, and pin code.',
    plainTip: 'Add the nearest gate number or street corner so staff can walk straight to it.',
    category: 'all',
    required: true,
  },
  {
    id: 'loc-authority',
    step: 'Location',
    label: 'Confirm who manages the park from the gate board or local body directory.',
    plainTip: 'If unsure, note "ownership unconfirmed — please route or advise".',
    category: 'all',
    required: true,
  },
  {
    id: 'issue-category',
    step: 'Issue',
    label: 'Pick one main category (Accessibility, Maintenance, or Immediate hazard) and name the exact item.',
    plainTip: 'File separate tickets for unrelated issues (for example, broken swing vs. locked toilet) so one fix does not close the rest.',
    category: 'all',
    required: true,
  },
  {
    id: 'issue-plain-facts',
    step: 'Issue',
    label: 'Describe what is wrong in 2–3 short sentences and who is affected.',
    plainTip: 'Example: "North gate has 4 steps and no ramp, blocking wheelchair and stroller entry."',
    category: 'all',
    required: true,
  },
  {
    id: 'issue-date-time',
    step: 'Issue',
    label: 'Note the date and time you saw the problem.',
    plainTip: 'For poor lighting or locked toilets, the time of day helps inspectors verify it.',
    category: 'all',
    required: false,
  },
  {
    id: 'evidence-safe-distance',
    step: 'Safe evidence',
    label: 'Take 1 close-up photo and 1 wider landmark photo from safe, flat ground.',
    plainTip: 'Never climb broken gear, touch wires, or step into open drains to get a photo.',
    category: 'all',
    required: true,
  },
  {
    id: 'evidence-privacy',
    step: 'Safe evidence',
    label: 'Keep children’s faces, bystanders, and inside of occupied toilets out of photos.',
    plainTip: 'Crop or blur faces if anyone is accidentally captured in the background.',
    category: 'all',
    required: true,
  },
  {
    id: 'access-impact',
    step: 'Accessibility detail',
    label: 'For missing ramps or inaccessible toilets, note whether an alternate step-free option exists.',
    plainTip: 'Mention blocked doors, missing grab bars, narrow width, or steep slopes if visible.',
    category: 'accessibility',
    required: false,
  },
  {
    id: 'hazard-emergency-check',
    step: 'Safety first',
    label: 'For immediate hazards, warn others from a safe distance and call 112 before completing a web form.',
    plainTip: 'Do not wait for a routine maintenance ticket if injury risk is active.',
    category: 'immediate-hazards',
    required: false,
  },
  {
    id: 'submit-save-ref',
    step: 'After sending',
    label: 'Save the complaint reference number, date, and a screenshot of the confirmation screen.',
    plainTip: 'If filing in person, ask for a signed and dated receiving stamp on your copy.',
    category: 'all',
    required: true,
  },
];

export const FOLLOW_UP_STEPS = [
  {
    step: '1',
    title: 'Get a complaint reference right away',
    detail:
      'Submit through the official portal, app, helpline, or ward desk and ask for a unique ticket/acknowledgement ID. On paper, take a dated stamp or receipt.',
  },
  {
    step: '2',
    title: 'Check the status after the published timeline',
    detail:
      'Use your reference number on the same portal or helpline. If no service timeline is published, follow up in 7–10 working days for routine repairs (sooner for safety or access barriers).',
  },
  {
    step: '3',
    title: 'Reopen or challenge premature closures',
    detail:
      'If a ticket is marked "resolved" without the repair being done, reply or reopen referencing the old ticket ID and attach a dated follow-up photo taken safely.',
  },
  {
    step: '4',
    title: 'Escalate with your full paper trail',
    detail:
      'Send your earlier ticket ID and dates to the Ward Officer, Horticulture/Engineering Head, Municipal Grievance Cell, or State portal. For disability access denial, contact the State Commissioner or Chief Commissioner for Persons with Disabilities (CCPD).',
  },
];

export const INFO_TO_RETAIN = [
  'Complaint / ticket reference number (and any older ticket IDs if reopened)',
  'Date and time you submitted the report',
  'Authority name, department wing, and portal/app/office used',
  'Exact park name, ward/locality, gate number, or pole ID reported',
  'Copy of the short description you submitted',
  'Safe evidence photos you attached (with original dates)',
  'Published target date or SLA (only if shown on the official receipt)',
  'Screenshots of status updates, officer names/replies, or "transferred" notes',
  'Dates of any reminders, reopen requests, or escalations',
];

export const EMERGENCY_CHANNELS = [
  {
    id: 'erss-112',
    name: 'Emergency Response Support System (ERSS) — 112',
    number: '112',
    whenToUse: 'Immediate danger, serious injury risk, active electrical sparks, fire, or a falling tree/structure in a public park.',
    attribution: 'Ministry of Home Affairs / ERSS National Portal',
    jurisdiction: 'India (Pan-India integrated emergency number)',
    url: 'https://112.gov.in/',
    note: 'Dial 112 directly from any phone. Confirm local ambulance (108/102), fire (101), or police routing as provided by your State control room.',
  },
];

export const AUTHORITY_REFERENCES = [
  {
    id: 'ref-erss',
    authority: 'Emergency Response Support System (ERSS)',
    title: 'National Single Emergency Number — 112',
    jurisdiction: 'India (National emergency response)',
    role: 'Use for immediate hazards, injuries, electrical/fire risks, or dangerous collapses requiring urgent response.',
    url: 'https://112.gov.in/',
    attributionNote: 'Official ERSS portal. Civic Help Setu does not operate emergency dispatch.',
  },
  {
    id: 'ref-lgd',
    authority: 'Ministry of Panchayati Raj (Government of India)',
    title: 'Local Government Directory (LGD)',
    jurisdiction: 'India (States, districts, Urban Local Bodies & Panchayats)',
    role: 'Helps verify the official name of the Municipal Body or Gram Panchayat covering your park location.',
    url: 'https://lgdirectory.gov.in/',
    attributionNote: 'Official directory. Park-level ownership (e.g. handover to municipal body) must still be confirmed locally.',
  },
  {
    id: 'ref-sbm',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    title: 'Swachh Bharat Mission — Urban',
    jurisdiction: 'India (Urban Local Bodies)',
    role: 'Official mission portal for urban sanitation, public toilets, and solid waste management programs.',
    url: 'https://swachhbharaturban.gov.in/',
    attributionNote: 'Official MoHUA portal. Confirm whether your city routes park waste/toilet tickets via the Swachhata app or a municipal portal.',
  },
  {
    id: 'ref-mohua',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    title: 'Harmonised Guidelines for Universal Accessibility in India',
    jurisdiction: 'India (Urban public spaces & buildings)',
    role: 'Reference authority for public accessibility standards including ramps, paths, signage, and accessible toilets.',
    url: 'https://mohua.gov.in/',
    attributionNote: 'Official ministry portal. Local building/park bye-laws should be verified alongside national guidelines.',
  },
  {
    id: 'ref-depwd',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    title: 'RPwD Act, 2016 & Accessibility Frameworks',
    jurisdiction: 'India (Central legislation)',
    role: 'National department covering disability rights and mandatory public facility accessibility standards.',
    url: 'https://depwd.gov.in/',
    attributionNote: 'Official Ministry of Social Justice & Empowerment department portal.',
  },
  {
    id: 'ref-aic',
    authority: 'DEPwD, Ministry of Social Justice & Empowerment',
    title: 'Accessible India Campaign (Sugamya Bharat Abhiyan)',
    jurisdiction: 'India (Central & State nodal agencies)',
    role: 'Public facility accessibility campaign reference and barrier-free environment information.',
    url: 'https://accessibleindia.gov.in/',
    attributionNote: 'Official Accessible India Campaign portal.',
  },
  {
    id: 'ref-ccpd',
    authority: 'Chief Commissioner for Persons with Disabilities (CCPD)',
    title: 'Disability Rights & Accessibility Grievance Authority',
    jurisdiction: 'India (Escalation for RPwD Act accessibility violations)',
    role: 'National escalation reference for unresolved accessibility barriers or denial of access. Check your State Commissioner office first for local parks.',
    url: 'https://www.ccdisabilities.nic.in/',
    attributionNote: 'Official CCPD portal. Confirm filing instructions and jurisdiction before submitting.',
  },
  {
    id: 'ref-cpgrams',
    authority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    title: 'CPGRAMS (Centralised Public Grievance Redress and Monitoring System)',
    jurisdiction: 'India (Union ministries & central agencies; State forwarding varies)',
    role: 'National grievance portal for parks run by central agencies or when local escalation rules allow forwarding.',
    url: 'https://pgportal.gov.in/',
    attributionNote: 'Official DARPG portal. Municipal parks are normally handled by State/ULB grievance portals first.',
  },
];

export const EMPTY_FOLLOW_UP = {
  referenceId: '',
  parkName: '',
  authority: '',
  category: 'maintenance',
  submittedDate: '',
  status: 'Open',
};
