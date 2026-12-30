/**
 * @file catalog.js
 * @description Factual, source-attributed catalog for the Government Hostel
 * Essential-Facility Complaint and Inspection Request Assistant (#8354).
 *
 * Official portal URLs reuse verified references already tracked in
 * src/features/publicHostelSafetyComplaintEscalation/catalog.js.
 * External live availability was not re-queried during this build; users are
 * reminded to confirm current notices and district contacts before filing.
 */

export const ASSISTANT_META = Object.freeze({
  issueNumber: 8354,
  slug: 'government-hostel-essential-facility-complaint-assistant',
  title: 'Government Hostel Essential-Facility Complaint and Inspection Request Assistant',
  subtitle:
    'Guided reporting checklist, hostel and district escalation steps, plain-language follow-up guidance, and official grievance links for repairs or inspections — without collecting sensitive student records.',
  lastReviewed: '2026-12-30',
  reviewNote:
    'Guide content last reviewed on 2026-12-30. Source links inherit last-verified dates from the repository reference catalog; verify current hostel circulars and district contacts directly before filing.',
  disclaimer:
    'Independent informational and preparation aid only. This tool does not submit complaints, dispatch emergency services, verify allegations, store student records on any server, or guarantee repair timelines.',
});

export const EMERGENCY_HELPLINES = Object.freeze([
  {
    id: 'erss-112',
    label: 'Emergency Response (Police / Fire / Medical)',
    number: '112',
    when: 'Immediate danger, violence, collapse risk, or medical emergency',
  },
  {
    id: 'fire-101',
    label: 'Fire Service',
    number: '101',
    when: 'Active fire, smoke, gas leak, or live electrical sparking',
  },
  {
    id: 'ambulance-108',
    label: 'Ambulance',
    number: '108',
    when: 'Injury, electric shock, or suspected waterborne / food illness',
  },
  {
    id: 'women-181',
    label: 'Women Helpline',
    number: '181',
    when: 'Unsafe hostel conditions, harassment, or urgent support for women',
  },
  {
    id: 'childline-1098',
    label: 'Child Helpline (under 18)',
    number: '1098',
    when: 'Urgent safety or neglect involving minor school-hostel residents',
  },
  {
    id: 'antiragging-1800',
    label: 'UGC Anti-Ragging Helpline',
    number: '1800-180-5522',
    when: 'Intimidation, threats, or ragging in college or university hostels',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'ugc-samadhaan',
    title: 'UGC e-Samadhaan Student Grievance Portal',
    authority: 'University Grants Commission (UGC)',
    url: 'https://samadhaan.ugc.ac.in/',
    scope: 'University and college hostel facility complaints and appeals',
    catalogLastVerified: '2026-11-18',
  },
  {
    id: 'ugc-main',
    title: 'UGC Regulations and Student Advisories',
    authority: 'University Grants Commission (UGC)',
    url: 'https://www.ugc.gov.in/',
    scope: 'Student Grievance Redressal Regulations and Ombudsperson guidance',
    catalogLastVerified: '2026-11-10',
  },
  {
    id: 'cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress System',
    authority: 'DARPG, Government of India',
    url: 'https://pgportal.gov.in/',
    scope: 'Central ministries, central universities, and central hostel schemes',
    catalogLastVerified: '2026-11-24',
  },
  {
    id: 'mosje',
    title: 'Ministry of Social Justice & Empowerment',
    authority: 'MoSJE, Government of India',
    url: 'https://socialjustice.gov.in/',
    scope: 'SC/OBC/EWS welfare hostel scheme policy and accessibility standards',
    catalogLastVerified: '2026-10-15',
  },
  {
    id: 'nests',
    title: 'NESTS / EMRS Residential School Framework',
    authority: 'Ministry of Tribal Affairs (MoTA / NESTS)',
    url: 'https://nests.tribal.gov.in/',
    scope: 'Eklavya Model Residential Schools and tribal hostel oversight',
    catalogLastVerified: '2026-10-20',
  },
  {
    id: 'mission-shakti',
    title: 'Mission Shakti & Women Helpline (181)',
    authority: 'Ministry of Women and Child Development (MWCD)',
    url: 'https://missionshakti.wcd.gov.in/',
    scope: 'Sakhi Niwas / working women hostels, One Stop Centres, and 181',
    catalogLastVerified: '2026-11-28',
  },
  {
    id: 'ncw',
    title: 'National Commission for Women (Complaint Cell)',
    authority: 'National Commission for Women (NCW)',
    url: 'https://ncwapps.nic.in/',
    scope: 'Safety, dignity, and neglect complaints involving women residents',
    catalogLastVerified: '2026-11-05',
  },
  {
    id: 'nhrc',
    title: 'National Human Rights Commission',
    authority: 'NHRC, India',
    url: 'https://nhrc.nic.in/',
    scope: 'Severe neglect of drinking water, sanitation, or basic living safety',
    catalogLastVerified: '2026-11-02',
  },
  {
    id: 'ndma',
    title: 'NDMA Disaster & Fire Safety Guidelines',
    authority: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    scope: 'Fire safety preparedness, evacuation exits, and building hazards',
    catalogLastVerified: '2026-10-12',
  },
  {
    id: 'antiragging',
    title: 'National Anti-Ragging Portal (24x7 Helpline)',
    authority: 'UGC / Anti-Ragging Monitoring Agency',
    url: 'https://antiragging.in/',
    scope: 'Confidential escalation for threats or intimidation on campus',
    catalogLastVerified: '2026-12-02',
  },
  {
    id: 'nalsa',
    title: 'NALSA Free Legal Aid & DLSA Directory',
    authority: 'National Legal Services Authority (NALSA)',
    url: 'https://nalsa.gov.in/',
    scope: 'Free legal guidance for eligible students, women, SC/ST, and minors',
    catalogLastVerified: '2026-11-12',
  },
  {
    id: 'india-states',
    title: 'Official Directory of States & Union Territories',
    authority: 'National Portal of India (NIC)',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    scope: 'Locate state welfare, education, PWD, and grievance portals directly',
    catalogLastVerified: '2026-12-01',
  },
]);

export const CONCERN_CATEGORIES = Object.freeze([
  {
    id: 'drinking-water',
    label: 'Drinking water',
    shortSummary: 'Non-working RO/cooler, dirty tanks, irregular supply, foul odour, or suspected contamination.',
    urgencyNote:
      'If residents report vomiting, diarrhoea, or visibly contaminated supply, seek medical help (108 if urgent), stop using the source, and alert hostel and district health offices the same day.',
    inspectionFocus: 'RO/filter maintenance log, overhead tank cleaning date, backup supply hours, and water-sample testing request.',
    departmentHint: 'Public Health Engineering / Municipal Water Wing + District Health / Welfare Officer',
    checklist: [
      {
        id: 'dw-area',
        label: 'Shared floor, wing, or drinking-water point noted',
        detail: 'Use a general location such as "Ground floor corridor cooler" instead of a student room or bed number.',
      },
      {
        id: 'dw-dates',
        label: 'Date, time, and duration of shortage or quality issue recorded',
        detail: 'Note whether supply stopped, smelled unusual, appeared cloudy, or cooled poorly across specific hours.',
      },
      {
        id: 'dw-filter-log',
        label: 'Last displayed tank-cleaning or filter-service date checked',
        detail: 'Check notice boards or cooler stickers if safely visible; note "not displayed" if missing.',
      },
      {
        id: 'dw-scope',
        label: 'Approximate number of residents affected (no names)',
        detail: 'Say "about 25 residents on Floor 2" rather than listing student names, phones, or roll numbers.',
      },
      {
        id: 'dw-prior',
        label: 'Earlier verbal/register report date noted (if already raised)',
        detail: 'Keep any diary or acknowledgement number private for follow-up.',
      },
    ],
    avoidSharing: 'Student medical prescriptions, individual names, roll numbers, room/bed numbers, or photos showing residents.',
    sourceIds: ['nhrc', 'ugc-samadhaan', 'mosje', 'cpgrams'],
  },
  {
    id: 'sanitation',
    label: 'Sanitation',
    shortSummary: 'Blocked toilets or drains, broken taps/flushes, missing soap or disposal bins, stagnant water, or pest breeding.',
    urgencyNote:
      'Raw sewage overflow near sleeping or dining areas or severe stagnant water requires prompt public-health inspection alongside local maintenance repair.',
    inspectionFocus: 'Daily cleaning roster, toilet-to-resident ratio, functional water/flush fixtures, drainage slope, and waste/menstrual-disposal bins.',
    departmentHint: 'Municipal / Block Sanitation Officer + District Welfare / Health Department',
    checklist: [
      {
        id: 'san-zone',
        label: 'Common washroom block, floor, or drain location identified',
        detail: 'Describe the shared wing/floor washroom, not an individual student’s room.',
      },
      {
        id: 'san-count',
        label: 'Number of unusable toilets, taps, doors, or blocked drains counted',
        detail: 'Factual counts (e.g., "3 of 6 toilets non-functional") help inspectors prioritize repairs.',
      },
      {
        id: 'san-duration',
        label: 'Days the issue has continued and cleaning schedule status noted',
        detail: 'Mention if daily sweeping, disinfection, or waste pickup was skipped.',
      },
      {
        id: 'san-health',
        label: 'Standing water, sewage odour, or mosquito/pest risk noted',
        detail: 'Flag proximity to kitchens, dining halls, or ground-floor corridors.',
      },
      {
        id: 'san-evidence',
        label: 'Optional date-stamped photo of the fixture only (zero people)',
        detail: 'Keep photos strictly on your device until requested by an official channel.',
      },
    ],
    avoidSharing: 'Photos of people, names of cleaners or residents, private medical details, or student ID documents.',
    sourceIds: ['nhrc', 'mosje', 'ugc-samadhaan', 'india-states'],
  },
  {
    id: 'electricity',
    label: 'Electricity',
    shortSummary: 'Exposed wires, tripping breakers, sparking sockets, power outages, non-working corridor/stair lights, or broken fans.',
    urgencyNote:
      'Do not touch exposed wiring or wet switches. For live sparking, smoke, or electric shock risk, turn off the area away from the hazard, alert hostel staff, and call 101 / 112 immediately.',
    inspectionFocus: 'Distribution board safety, earthing, circuit breakers/MCBs, emergency corridor lighting, backup supply, and licensed-electrician inspection log.',
    departmentHint: 'PWD Electrical Wing / State Electricity Board Safety Desk + District Fire Officer (if hazard)',
    checklist: [
      {
        id: 'el-location',
        label: 'Exact common area or floor corridor hazard described',
        detail: 'Example: "Stairwell landing between Floors 1 and 2 — dark at night; junction box cover missing."',
      },
      {
        id: 'el-hazard',
        label: 'Hazard type distinguished (outage vs. shock/sparking risk)',
        detail: 'Clearly mark live wires, burning smell, or water near sockets as urgent safety hazards.',
      },
      {
        id: 'el-timing',
        label: 'Dates, outage frequency, or peak hours affected recorded',
        detail: 'Note whether backup lighting or inverter support fails during power cuts.',
      },
      {
        id: 'el-safe-note',
        label: 'Safe distance observed (no DIY electrical repair attempted)',
        detail: 'Never open a panel box or photograph a sparking board at close range.',
      },
      {
        id: 'el-prior',
        label: 'Previous maintenance ticket/register date noted (if any)',
        detail: 'Ask for a licensed-electrician inspection date in the written follow-up.',
      },
    ],
    avoidSharing: 'Close-up photos taken near live hazards, student contact lists, room numbers, or meter account credentials.',
    sourceIds: ['ndma', 'cpgrams', 'ugc-samadhaan', 'india-states'],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    shortSummary: 'Missing or broken ramps, jammed lifts, inaccessible washrooms, blocked tactile paths, poor signage, or unsafe handrails.',
    urgencyNote:
      'If a broken lift or blocked ramp traps a resident or cuts off safe evacuation, request immediate staff assistance and notify the institution head and district authority.',
    inspectionFocus: 'Ramp gradient and handrails, lift service certificate, accessible washroom grab bars/width, ground-floor accommodation access, and emergency-exit accessibility.',
    departmentHint: 'Institution Accessibility Officer / State Commissioner for Persons with Disabilities / District Welfare Office',
    checklist: [
      {
        id: 'acc-barrier',
        label: 'Specific physical barrier described plainly',
        detail: 'Examples: missing handrail, narrow doorway, step without ramp, out-of-order lift, or slippery floor.',
      },
      {
        id: 'acc-path',
        label: 'Affected route noted (entry gate, dining hall, washroom, exit)',
        detail: 'Focus on the building feature so inspectors can locate and measure it quickly.',
      },
      {
        id: 'acc-interim',
        label: 'Note whether a safe temporary alternative currently exists',
        detail: 'State clearly if residents must rely on stairs or are unable to reach essential areas.',
      },
      {
        id: 'acc-date',
        label: 'Date observed and any pending repair deadline recorded',
        detail: 'Note if an accessibility fixture has been out of service repeatedly.',
      },
      {
        id: 'acc-privacy',
        label: 'Barrier reported without exposing disability or medical records',
        detail: 'You do not need to publish a student’s UDID number or medical certificate to report a building barrier.',
      },
    ],
    avoidSharing: 'UDID numbers, disability certificates, medical reports, student names, or room/bed numbers.',
    sourceIds: ['mosje', 'ugc-main', 'ugc-samadhaan', 'nalsa'],
  },
  {
    id: 'room-maintenance',
    label: 'Room maintenance',
    shortSummary: 'Ceiling leaks, damp walls, flaking plaster, broken doors/locks, shattered window glass, damaged cots, or ventilation failures.',
    urgencyNote:
      'Falling concrete, cracked load-bearing beams, or severe seepage near electrical points should be treated as structural safety risks requiring immediate inspection.',
    inspectionFocus: 'Roof waterproofing, structural plaster integrity, functional door bolts/window latches, mosquito mesh, bed/desk stability, and cross-ventilation.',
    departmentHint: 'Hostel Maintenance / PWD Building Division + District Collector / Welfare Office',
    checklist: [
      {
        id: 'rm-zone',
        label: 'Floor, wing, or shared unit reference noted (non-identifying)',
        detail: 'In public or shared notes, describe "Floor 3 east wing" and give specific room details only directly to the official desk if needed.',
      },
      {
        id: 'rm-issue',
        label: 'Specific repair defect and functional impact stated',
        detail: 'Examples: door lock jammed, glass cracked, water dripping near bed area, plaster peeling.',
      },
      {
        id: 'rm-severity',
        label: 'Structural, glass, or lock urgency flagged clearly',
        detail: 'Mark broken locks, glass hazards, and falling plaster as urgent rather than routine.',
      },
      {
        id: 'rm-weather',
        label: 'Date observed and whether rain/humidity worsens the issue',
        detail: 'Helps PWD or building engineers plan a physical inspection.',
      },
      {
        id: 'rm-evidence',
        label: 'Optional photo of the wall, door, or leak only (no personal items)',
        detail: 'Avoid showing ID cards, notebooks, belongings, or resident faces.',
      },
    ],
    avoidSharing: 'Roommate names, hostel ID cards, personal belongings in photos, or exact bed numbers in public complaints.',
    sourceIds: ['ugc-samadhaan', 'cpgrams', 'mosje', 'india-states'],
  },
  {
    id: 'basic-safety',
    label: 'Basic safety',
    shortSummary: 'Locked emergency exits, expired fire extinguishers, weak boundary lighting, broken gate locks, missing guard coverage, or unsafe stairs.',
    urgencyNote:
      'For active threats, fire, violence, or ragging, do not wait for routine inspection channels — call 112, 101, 181, 1098 (minors), or 1800-180-5522 immediately.',
    inspectionFocus: 'Unlocked exit routes, fire extinguisher service tags, perimeter lighting and CCTV/gate protocols, stairwell railings, first-aid kit, and emergency-number notice board.',
    departmentHint: 'District Fire Officer / District Magistrate / Police (urgent) + Independent Grievance Committee',
    checklist: [
      {
        id: 'bs-hazard',
        label: 'Specific safety gap identified factually',
        detail: 'Examples: rear exit locked during night hours, fire extinguisher pressure gauge empty, loose stairwell railing.',
      },
      {
        id: 'bs-area',
        label: 'Shared building zone and time window recorded',
        detail: 'Note whether the gap occurs continuously or mainly after dark.',
      },
      {
        id: 'bs-notice',
        label: 'Emergency contact board and fire-exit signage checked',
        detail: 'Note if 112/warden/hospital numbers or evacuation routes are missing or unreadable.',
      },
      {
        id: 'bs-conflicted',
        label: 'Check whether an independent escalation channel is safer',
        detail: 'If a complaint involves hostel staff or retaliation risk, skip local-only desks and use external official portals or helplines.',
      },
      {
        id: 'bs-records',
        label: 'Date of observation and prior unanswered report noted',
        detail: 'Keep acknowledgement numbers and personal safety details strictly private.',
      },
    ],
    avoidSharing: 'CCTV footage on public sites, student names, witness identities, phone numbers, or sensitive incident statements.',
    sourceIds: ['ndma', 'antiragging', 'mission-shakti', 'ncw', 'nhrc'],
  },
]);

export const HOSTEL_ADMIN_TYPES = Object.freeze([
  {
    id: 'college-university',
    label: 'Government College or University Hostel',
    firstContact: {
      role: 'Hostel Warden / Superintendent (copy to Chief Warden / Estate or Maintenance Office)',
      how: 'Submit a dated written entry in the official hostel maintenance register, institutional portal, or office email and request a diary/ticket number.',
    },
    nextEscalation: {
      role: 'Principal / Dean of Students / Institutional Grievance Redressal Committee (GRC) & Ombudsperson',
      how: 'Escalate in writing with your acknowledgement number if unresolved, repeated, or involving hostel staff. Copy the affiliating university registrar if needed.',
    },
    departmentEscalation: {
      role: 'State Higher Education Department, District Collectorate, or UGC e-Samadhaan',
      how: 'Use your state public grievance portal or UGC e-Samadhaan (for UGC-recognized institutions); central university hostels can also escalate via CPGRAMS.',
    },
    sourceIds: ['ugc-samadhaan', 'ugc-main', 'cpgrams'],
  },
  {
    id: 'welfare-sc-st-obc',
    label: 'Social Welfare / SC / OBC / Minority Hostel',
    firstContact: {
      role: 'Hostel Superintendent / Warden (office complaint register)',
      how: 'Log the repair or inspection request factually in the official register and request a dated slip or reference number.',
    },
    nextEscalation: {
      role: 'Block / Taluk Welfare Officer or District Social Welfare Officer (DSWO) / Assistant Commissioner',
      how: 'Request a physical facility inspection through the district welfare office, referencing your earlier hostel complaint date.',
    },
    departmentEscalation: {
      role: 'District Magistrate / Collector & State Social Justice / Welfare Directorate',
      how: 'File through the state public grievance portal if district desks do not inspect or resolve essential water, sanitation, power, or safety defects.',
    },
    sourceIds: ['mosje', 'nhrc', 'india-states'],
  },
  {
    id: 'tribal-emrs',
    label: 'Tribal / EMRS Residential School Hostel',
    firstContact: {
      role: 'Hostel Warden and School Principal (with Parent/Guardian intimation for minors)',
      how: 'Record the issue in writing with the school/hostel office; for minors facing immediate danger, also notify Child Helpline 1098.',
    },
    nextEscalation: {
      role: 'District Tribal Welfare Officer / District Collector (EMRS District Committee)',
      how: 'Ask for a documented inspection of water, sanitation, electrical, accessibility, or building-safety conditions.',
    },
    departmentEscalation: {
      role: 'State Tribal Welfare Department & NESTS / Ministry of Tribal Affairs (CPGRAMS for central oversight)',
      how: 'Escalate unresolved facility or safety defects with dated follow-up records through the official state portal or CPGRAMS.',
    },
    sourceIds: ['nests', 'cpgrams', 'nhrc'],
  },
  {
    id: 'girls-working-women',
    label: 'Government Girls or Working Women Hostel (incl. Sakhi Niwas)',
    firstContact: {
      role: 'Hostel Superintendent / In-Charge & Hostel Management Committee',
      how: 'Submit a factual written request through the hostel register or official committee email; request a written acknowledgement.',
    },
    nextEscalation: {
      role: 'District Women & Child Development Officer / One Stop Centre / District Collector',
      how: 'For unsafe premises, lighting/gate failures, or unresolved sanitation/water defects, escalate directly to the district WCD officer. For urgent help, call 181.',
    },
    departmentEscalation: {
      role: 'State Women & Child Development Department / State Grievance Portal / NCW',
      how: 'Use the state grievance portal for facility inspections; use NCW or NHRC for severe safety neglect or unresponsive administration.',
    },
    sourceIds: ['mission-shakti', 'ncw', 'nhrc'],
  },
  {
    id: 'polytechnic-iti',
    label: 'Government Polytechnic / ITI / Technical Hostel',
    firstContact: {
      role: 'Hostel Warden and Maintenance / Estate Supervisor',
      how: 'Log the essential-facility repair request in the hostel register and note the expected inspection date.',
    },
    nextEscalation: {
      role: 'Institute Principal & District Collectorate / PWD Building or Electrical Division',
      how: 'Escalate with the original reference when water, power, sanitation, or structural repairs remain pending.',
    },
    departmentEscalation: {
      role: 'State Directorate of Technical Education / Skill Development & State Grievance Portal',
      how: 'File an inspection request on the state grievance portal (or CPGRAMS for centrally run institutes) attaching only factual, non-sensitive summary details.',
    },
    sourceIds: ['cpgrams', 'india-states', 'ndma'],
  },
]);

export const STATE_ESCALATION_CHANNELS = Object.freeze([
  {
    id: 'other',
    name: 'Any State / UT (find official directory)',
    portalName: 'National Portal of India — State & UT Directory',
    portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    districtDesk: 'District Collector / District Magistrate and the concerned District Welfare / Education Officer',
    catalogLastVerified: '2026-12-01',
    note: 'Select a specific state below for a mapped state grievance portal, or use this official directory to verify your State/UT portal.',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    portalName: 'Aaple Sarkar Grievance Portal',
    portalUrl: 'https://grievances.maharashtra.gov.in/',
    districtDesk: 'District Assistant Commissioner (Social Welfare) / District Collector / District Fire Officer',
    catalogLastVerified: '2026-11-19',
    note: 'Covers state welfare, higher education, and PWD department grievances.',
  },
  {
    id: 'delhi',
    name: 'Delhi (NCT)',
    portalName: 'Delhi PGMS Public Grievance Monitoring System',
    portalUrl: 'https://pgms.delhi.gov.in/',
    districtDesk: 'District Magistrate (Revenue) / Delhi Fire Service / Civic Body Engineering Wing',
    catalogLastVerified: '2026-11-22',
    note: 'Central university hostels in Delhi also have UGC e-Samadhaan and CPGRAMS routes.',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    portalName: 'UP Jansunwai — Samadhan Portal',
    portalUrl: 'https://jansunwai.up.nic.in/',
    districtDesk: 'District Social Welfare Officer (DSWO) / District Magistrate (DM)',
    catalogLastVerified: '2026-11-20',
    note: 'Routes complaints to district magistrates and state departments; keep reference numbers private.',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    portalName: 'IPGRS (Janaspandana)',
    portalUrl: 'https://ipgrs.karnataka.gov.in/',
    districtDesk: 'Deputy Director (Social Welfare) / Deputy Commissioner (DC)',
    catalogLastVerified: '2026-11-25',
    note: 'Verify whether your hostel falls under Social Welfare, Collegiate Education, or Technical Education.',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    portalName: 'Tamil Nadu CM Helpline / Mudhalvarin Mugavari',
    portalUrl: 'https://nallosai.tn.gov.in/',
    districtDesk: 'District Adi Dravidar / BC Welfare Officer & District Collector',
    catalogLastVerified: '2026-11-21',
    note: 'Confirm the exact administering welfare or education department before filing.',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    portalName: 'Odisha Jana Sunani Portal',
    portalUrl: 'https://janasunani.odisha.gov.in/',
    districtDesk: 'District Welfare Officer (DWO) & District Collector',
    catalogLastVerified: '2026-11-01',
    note: 'Verify whether the hostel is state SSD or centrally linked EMRS before escalating.',
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    portalName: 'Rajasthan Sampark Portal',
    portalUrl: 'https://sampark.rajasthan.gov.in/',
    districtDesk: 'District Social Justice Officer / District Collector',
    catalogLastVerified: '2026-11-01',
    note: 'Supports department-level escalation and district grievance tracking.',
  },
  {
    id: 'bihar',
    name: 'Bihar',
    portalName: 'Bihar Official Education Department Directory',
    portalUrl: 'https://state.bihar.gov.in/educationbihar/',
    districtDesk: 'District Welfare Officer (DWO) / District Magistrate',
    catalogLastVerified: '2026-11-01',
    note: 'Partial mapping: confirm exact district hostel grievance portal details with your DWO or Collectorate.',
  },
  {
    id: 'west_bengal',
    name: 'West Bengal',
    portalName: 'WB Higher Education Portal',
    portalUrl: 'https://banglaruchchashiksha.wb.gov.in/',
    districtDesk: 'District Magistrate / District Inspector & Welfare Officer',
    catalogLastVerified: '2026-11-01',
    note: 'Partial mapping: hostel repair timelines vary across universities and welfare boards.',
  },
  {
    id: 'gujarat',
    name: 'Gujarat',
    portalName: 'Gujarat State Portal Directory',
    portalUrl: 'https://gujaratindia.gov.in/',
    districtDesk: 'District Social Welfare Officer / District Collector',
    catalogLastVerified: '2026-08-30',
    note: 'Partial mapping: verify direct district hostel maintenance helpline from the state portal.',
  },
]);

export const FOLLOW_UP_STEPS = Object.freeze([
  {
    stage: '1. Acknowledgement',
    window: 'When you submit',
    title: 'Get a dated proof of receipt',
    detail:
      'Ask for a complaint register entry number, diary stamp, email reply, or portal ticket ID. Note the date, office name, and category — and store that reference privately, not in public chats.',
  },
  {
    stage: '2. First Follow-Up',
    window: 'If no update appears',
    title: 'Ask for inspection status and repair schedule',
    detail:
      'Follow up in writing quoting only your reference number and date. Ask three plain questions: Has the issue been inspected? Which wing or engineer is assigned? What is the tentative repair date?',
  },
  {
    stage: '3. Next Escalation',
    window: 'If stalled, ignored, or unsafe',
    title: 'Move to the institution head or district authority',
    detail:
      'Write to the Principal, Chief Warden, GRC, or District Welfare / Education Officer. Attach your earlier submission date and factual summary — avoid adding other students’ personal details.',
  },
  {
    stage: '4. Department / Statutory Escalation',
    window: 'If unresolved or conflicted',
    title: 'Use official state, central, or independent channels',
    detail:
      'File on your State Public Grievance Portal, UGC e-Samadhaan (higher education), or CPGRAMS (central institutions). If a complaint involves hostel staff or retaliation risk, skip local-only desks.',
  },
  {
    stage: '5. Closure Check',
    window: 'Before marking resolved',
    title: 'Verify the fix actually works',
    detail:
      'Confirm that water, sanitation, power, accessibility, or safety defects are actually repaired and safe — not just temporarily patched. Note the closure date and reopen with the same reference if the problem returns.',
  },
]);

export const PRIVACY_RULES = Object.freeze([
  'Do not publish student full names, roll numbers, hostel card IDs, or exact room/bed numbers.',
  'Do not upload or paste Aadhaar, PAN, phone numbers, email addresses, bank/UPI details, OTPs, or passwords.',
  'Do not include private medical prescriptions, disability certificates, or photos showing residents or bystanders.',
  'Describe the shared location (e.g., "Floor 2 east wing washroom") and factual defect instead.',
]);
