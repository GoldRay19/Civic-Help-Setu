/**
 * @file catalog.js
 * @description Sourced, date-stamped railway disruption passenger support
 * catalog (#8037).
 *
 * Strict provenance & non-fabrication policy:
 * - Every source URL uses an HTTPS endpoint already verified in this repo.
 * - Live train status feeds are NOT connected (`realTimeFeedAvailable: false`).
 * - Station-level disruption entries are explicitly marked
 *   `dataOrigin: 'illustrative_reference'` to model cancelled services,
 *   duplicate notices, stale guidance, and unavailable station contacts
 *   without claiming to be live official railway alerts.
 * - Missing or unverified station desk phone numbers remain `null` and fall
 *   back to verified national channels (Helpline 139 / RailMadad / 112 ERSS).
 */

export const NAVIGATOR_META = Object.freeze({
  id: 'railway-disruption-passenger-support-navigator',
  issueNumber: 8037,
  schemaVersion: '1.0.0',
  referenceDate: '2026-12-30',
  realTimeFeedAvailable: false,
  operationalStaleAfterDays: 7,
  statutoryStaleAfterDays: 180,
});

export const OFFICIAL_SOURCES = Object.freeze([
  Object.freeze({
    id: 'src-ntes',
    name: 'NTES — National Train Enquiry System',
    owner: 'CRIS / Ministry of Railways',
    jurisdiction: 'National (Indian Railways)',
    category: 'alerts',
    url: 'https://enquiry.indianrail.gov.in/',
    lastVerified: '2026-12-30',
    staleAfterDays: 7,
    retrievalStatus: 'available',
    uncertaintyNote:
      'External portal; Civic Help Setu does not mirror live NTES schedules, cancellations, or platform updates.',
  }),
  Object.freeze({
    id: 'src-railmadad',
    name: 'RailMadad — Official Grievance & Helpline 139',
    owner: 'Ministry of Railways — Indian Railways',
    jurisdiction: 'National (Indian Railways)',
    category: 'complaints',
    url: 'https://railmadad.indianrailways.gov.in/',
    lastVerified: '2026-12-30',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Primary national complaint and assistance channel. Response and resolution timelines are determined solely by Indian Railways.',
  }),
  Object.freeze({
    id: 'src-indianrailways',
    name: 'Indian Railways Official Portal',
    owner: 'Ministry of Railways, Government of India',
    jurisdiction: 'National (Indian Railways)',
    category: 'alerts',
    url: 'https://indianrailways.gov.in/',
    lastVerified: '2026-12-30',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Covers Indian Railways network only; metro rail SPVs and state buses operate under separate portals.',
  }),
  Object.freeze({
    id: 'src-irctc',
    name: 'IRCTC — E-Ticket Cancellation & Refund Portal',
    owner: 'Indian Railway Catering and Tourism Corporation (IRCTC)',
    jurisdiction: 'National (IRCTC e-tickets)',
    category: 'refunds',
    url: 'https://www.irctc.co.in/',
    lastVerified: '2026-12-30',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'E-ticket cancellations and TDR filing apply to IRCTC e-tickets; rules and refund approval decisions rest with Railways/IRCTC.',
  }),
  Object.freeze({
    id: 'src-irctc-ops',
    name: 'IRCTC Counter Ticket Cancellation & Operations',
    owner: 'IRCTC / Indian Railways',
    jurisdiction: 'National (PRS counter tickets)',
    category: 'refunds',
    url: 'https://www.operations.irctc.co.in/',
    lastVerified: '2026-12-28',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Counter (PRS) tickets follow different cash-collection rules than online e-tickets; verify exact cutoffs on the portal.',
  }),
  Object.freeze({
    id: 'src-divyangjan',
    name: 'Indian Railways Divyangjan Assistance & Concession Portal',
    owner: 'Ministry of Railways, Government of India',
    jurisdiction: 'National (Indian Railways)',
    category: 'accessibility',
    url: 'https://divyangjanid.indianrail.gov.in/',
    lastVerified: '2026-12-28',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Station-level wheelchair, battery-operated vehicle, and lift availability must be confirmed locally before travel.',
  }),
  Object.freeze({
    id: 'src-cpgrams',
    name: 'CPGRAMS — Central Public Grievance Escalation',
    owner: 'DARPG, Government of India',
    jurisdiction: 'National (Central Ministries)',
    category: 'complaints',
    url: 'https://pgportal.gov.in/',
    lastVerified: '2026-12-27',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Escalation channel for unresolved grievances after trying RailMadad. Does not handle urgent stranded-passenger rescue.',
  }),
  Object.freeze({
    id: 'src-ccpd',
    name: 'Office of Chief Commissioner for Persons with Disabilities',
    owner: 'Ministry of Social Justice & Empowerment',
    jurisdiction: 'National (RPwD Act 2016)',
    category: 'accessibility',
    url: 'https://ccpdcourt.gov.in/',
    lastVerified: '2026-12-27',
    staleAfterDays: 180,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Statutory accessibility grievance channel for unresolved disability rights concerns; not an emergency dispatch desk.',
  }),
  Object.freeze({
    id: 'src-sachet',
    name: 'NDMA SACHET — Disaster Early Warning Portal',
    owner: 'National Disaster Management Authority (NDMA)',
    jurisdiction: 'National / State disaster alerts',
    category: 'emergency',
    url: 'https://sachet.ndma.gov.in/',
    lastVerified: '2026-12-27',
    staleAfterDays: 7,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Weather and disaster alerts supplement railway advisories; verify rail operations separately with NTES or Helpline 139.',
  }),
  Object.freeze({
    id: 'src-archive-bulletin',
    name: 'Zonal Disruption Circular Archive Snapshot (stale reference)',
    owner: 'Indian Railways (archived portal reference)',
    jurisdiction: 'National / Regional Zones',
    category: 'alerts',
    url: 'https://www.indianrail.gov.in/',
    lastVerified: '2026-12-01',
    staleAfterDays: 7,
    retrievalStatus: 'available',
    uncertaintyNote:
      'Intentionally aged operational snapshot (>7 days old) demonstrating stale-data warnings.',
  }),
  Object.freeze({
    id: 'src-regional-feed-unavailable',
    name: 'Regional Station Advisory Bulletin Endpoint (unavailable demo)',
    owner: 'Regional Railway Division Portal (unverified mirror)',
    jurisdiction: 'Regional / Divisional',
    category: 'alerts',
    url: 'https://contents.irctc.co.in/',
    lastVerified: '2026-12-18',
    staleAfterDays: 7,
    retrievalStatus: 'unavailable',
    uncertaintyNote:
      'Source marked unavailable in this snapshot to demonstrate honest fallback handling when an advisory source cannot be retrieved.',
  }),
]);

export const SUPPORT_CHANNELS = Object.freeze([
  Object.freeze({
    id: 'ch-helpline-139',
    category: 'helpline',
    title: 'Integrated Railway Helpline 139 (RailMadad)',
    jurisdiction: 'National (Indian Railways)',
    phone: '139',
    availabilityNote: '24x7 integrated helpline (IVRS + executive support as published).',
    summary:
      'Primary single number for rail enquiries, stranded passenger assistance, security help, medical support requests, wheelchair assistance, and complaint registration.',
    sourceId: 'src-railmadad',
  }),
  Object.freeze({
    id: 'ch-erss-112',
    category: 'emergency',
    title: 'National Emergency Response Support System (ERSS) 112',
    jurisdiction: 'National (All States & UTs)',
    phone: '112',
    availabilityNote: '24x7 life-safety, medical, and immediate rescue emergencies.',
    summary:
      'Use 112 when there is an immediate threat to life, medical emergency, injury, fire, or unsafe crowd situation inside or outside station premises.',
    sourceId: 'src-sachet',
  }),
  Object.freeze({
    id: 'ch-ntes-alerts',
    category: 'alerts',
    title: 'NTES — Official Train Enquiry & Disruption Checks',
    jurisdiction: 'National (Indian Railways)',
    phone: null,
    availabilityNote: 'Online enquiry portal — always verify live status directly.',
    summary:
      'Check official train schedules, cancellations, diversions, and rescheduling directly on NTES before leaving for the station or arranging onward travel.',
    sourceId: 'src-ntes',
  }),
  Object.freeze({
    id: 'ch-irctc-eticket-refund',
    category: 'refunds',
    title: 'Authorised E-Ticket Cancellation & TDR (IRCTC)',
    jurisdiction: 'National (IRCTC e-tickets)',
    phone: null,
    availabilityNote: 'Online only for e-tickets; do not use third-party fee-charging intermediaries.',
    summary:
      'File cancellations or Ticket Deposit Receipt (TDR) claims directly through IRCTC for cancelled or severely delayed trains. Exact eligibility and refund amounts are decided solely by Railways/IRCTC.',
    sourceId: 'src-irctc',
  }),
  Object.freeze({
    id: 'ch-prs-counter-refund',
    category: 'refunds',
    title: 'Counter (PRS) Ticket Cancellation Guidance',
    jurisdiction: 'National (PRS counter tickets)',
    phone: '139',
    availabilityNote: 'Counter refund rules differ from e-tickets; confirm at PRS counter or 139.',
    summary:
      'PRS counter tickets are generally cancelled at PRS counters or initiated through official IRCTC operations / 139 OTP flow with cash collection at a counter as published.',
    sourceId: 'src-irctc-ops',
  }),
  Object.freeze({
    id: 'ch-accessibility-help',
    category: 'accessibility',
    title: 'Divyangjan Station Assistance & Lift/Ramp Escalation',
    jurisdiction: 'National (Indian Railways)',
    phone: '139',
    availabilityNote: 'Confirm wheelchair, ramp, and lift availability before arrival.',
    summary:
      'Request boarding/alighting help via Helpline 139 or the Station Master / "May I Help You" desk. Report non-working lifts, ramps, or tactile paths on RailMadad.',
    sourceId: 'src-divyangjan',
  }),
  Object.freeze({
    id: 'ch-ccpd-rights',
    category: 'accessibility',
    title: 'CCPD Statutory Disability Rights Escalation',
    jurisdiction: 'National (RPwD Act 2016)',
    phone: null,
    availabilityNote: 'For unresolved accessibility rights grievances (non-emergency).',
    summary:
      'If repeated station/divisional complaints fail to resolve a barrier-free access issue, residents may reference the Office of the Chief Commissioner for Persons with Disabilities.',
    sourceId: 'src-ccpd',
  }),
  Object.freeze({
    id: 'ch-cpgrams',
    category: 'complaints',
    title: 'CPGRAMS Escalation (Unresolved Grievances)',
    jurisdiction: 'National (Central Ministries)',
    phone: null,
    availabilityNote: 'Use only after first filing via RailMadad or station channel.',
    summary:
      'National public grievance portal for unresolved Ministry of Railways complaints. Keep only redacted factual notes without OTPs or bank credentials.',
    sourceId: 'src-cpgrams',
  }),
]);

export const STATION_ADVISORIES = Object.freeze([
  Object.freeze({
    id: 'adv-csmt-cancelled-01',
    stationCode: 'CSMT',
    stationName: 'Chhatrapati Shivaji Maharaj Terminus',
    district: 'Mumbai City',
    state: 'Maharashtra',
    zone: 'Central Railway (CR)',
    corridor: 'Mumbai–Pune Mainline (Illustrative scenario)',
    serviceStatus: 'cancelled',
    category: 'cancellation',
    effectiveDate: '2026-12-30',
    lastVerified: '2026-12-30',
    sourceId: 'src-ntes',
    dataOrigin: 'illustrative_reference',
    title: 'Cancelled service support card — mainline suspension scenario',
    summary:
      'Illustrative template for full service cancellation: verify exact train cancellation status on NTES before heading to CSMT, keep ticket details private, and use official IRCTC/PRS refund channels.',
    stationContactStatus: 'available',
    stationDeskLabel: 'Station Master / May I Help You booth (confirm locally inside concourse)',
    accessibilitySupport:
      'Confirm step-free ramp, lift, and wheelchair escort availability via Helpline 139 before arriving at the terminus.',
    refundGuidance:
      'For e-tickets, check automatic cancellation/TDR status on IRCTC. For PRS counter tickets, verify counter surrender rules at a PRS window or Helpline 139. Do not pay unofficial agents.',
    uncertaintyNote:
      'Illustrative scenario — NOT a live cancellation notice for CSMT. Confirm actual running trains on NTES.',
  }),
  Object.freeze({
    id: 'adv-csmt-cancelled-dup-02',
    stationCode: 'CSMT',
    stationName: 'Chhatrapati Shivaji Maharaj Terminus',
    district: 'Mumbai City',
    state: 'Maharashtra',
    zone: 'Central Railway (CR)',
    corridor: 'Mumbai–Pune Mainline (Illustrative scenario)',
    serviceStatus: 'cancelled',
    category: 'cancellation',
    effectiveDate: '2026-12-30',
    lastVerified: '2026-12-29',
    sourceId: 'src-indianrailways',
    dataOrigin: 'illustrative_reference',
    title: 'Duplicate bulletin: mainline suspension guidance copy',
    summary:
      'Secondary copy of the same CSMT mainline cancellation scenario received from a separate reference feed. Grouped with the primary notice to prevent passenger confusion during disruptions.',
    stationContactStatus: 'available',
    stationDeskLabel: 'Station Master / May I Help You booth',
    accessibilitySupport:
      'Request assistance via Helpline 139 or Station Master desk; check lift operational status locally.',
    refundGuidance:
      'Verify refund rules strictly on IRCTC (e-ticket) or PRS counter (counter ticket). Never share OTPs or bank PINs.',
    uncertaintyNote:
      'Duplicate illustrative record used to verify duplicate-notice detection and grouping.',
  }),
  Object.freeze({
    id: 'adv-ngp-unavailable-contact-01',
    stationCode: 'NGP',
    stationName: 'Nagpur Junction',
    district: 'Nagpur',
    state: 'Maharashtra',
    zone: 'Central Railway (CR)',
    corridor: 'Delhi–Chennai Trunk Corridor (Illustrative scenario)',
    serviceStatus: 'delayed',
    category: 'station_assistance',
    effectiveDate: '2026-12-30',
    lastVerified: '2026-12-29',
    sourceId: 'src-railmadad',
    dataOrigin: 'illustrative_reference',
    title: 'Extended delay & stranded passenger desk — direct desk phone unavailable',
    summary:
      'Illustrative template showing transparent handling when a direct station desk phone number is not verified in the catalog. Passengers are routed to verified national Helpline 139, RailMadad, and in-person desks.',
    stationContactStatus: 'unavailable',
    stationDeskLabel: null,
    accessibilitySupport:
      'Direct local booth phone unavailable in catalog; request wheelchair or boarding assistance via Helpline 139 and confirm platform lift status in person.',
    refundGuidance:
      'If a train is delayed beyond published thresholds or you choose not to travel, review TDR eligibility directly on IRCTC or at a PRS counter.',
    uncertaintyNote:
      'Local desk phone deliberately omitted (unavailable) rather than fabricated. Use Helpline 139 or 112 for emergencies.',
  }),
  Object.freeze({
    id: 'adv-hwh-diverted-01',
    stationCode: 'HWH',
    stationName: 'Howrah Junction',
    district: 'Howrah',
    state: 'West Bengal',
    zone: 'Eastern Railway (ER)',
    corridor: 'Howrah–New Delhi Mainline (Illustrative scenario)',
    serviceStatus: 'diverted',
    category: 'weather_disaster',
    effectiveDate: '2026-12-30',
    lastVerified: '2026-12-28',
    sourceId: 'src-sachet',
    dataOrigin: 'illustrative_reference',
    title: 'Weather-linked diversion & shelter readiness guidance',
    summary:
      'Illustrative advisory for severe fog or storm diversions: cross-check NDMA SACHET weather alerts alongside NTES train routing before boarding connecting transport.',
    stationContactStatus: 'available',
    stationDeskLabel: 'Station Enquiry / May I Help You counter (verify current counter location)',
    accessibilitySupport:
      'Notify Helpline 139 if diverted arrival affects step-free platform exits or onward accessible transport.',
    refundGuidance:
      'Check official IRCTC/PRS refund rules for diverted routes where a passenger decides not to complete the journey.',
    uncertaintyNote:
      'Illustrative scenario — weather and diversion status must be checked live on SACHET and NTES.',
  }),
  Object.freeze({
    id: 'adv-ndls-cancelled-01',
    stationCode: 'NDLS',
    stationName: 'New Delhi Railway Station',
    district: 'New Delhi',
    state: 'Delhi',
    zone: 'Northern Railway (NR)',
    corridor: 'Northern Fog Corridor (Illustrative scenario)',
    serviceStatus: 'cancelled',
    category: 'cancellation',
    effectiveDate: '2026-12-29',
    lastVerified: '2026-12-29',
    sourceId: 'src-irctc',
    dataOrigin: 'illustrative_reference',
    title: 'Winter disruption cancelled-service & refund checklist',
    summary:
      'Illustrative passenger support note covering cancelled departures, onward safety, authorised refund filing, and avoiding unofficial ticket brokers outside station gates.',
    stationContactStatus: 'available',
    stationDeskLabel: 'Station Master & RailMadad Help Desk',
    accessibilitySupport:
      'Confirm accessible waiting area, ramp access, and Divyangjan coach position locally via Helpline 139.',
    refundGuidance:
      'Submit e-ticket TDR/refund checks strictly via irctc.co.in; keep PRS counter receipts intact if claiming at a counter.',
    uncertaintyNote:
      'Illustrative scenario — does not confirm any active NDLS cancellation or refund payout timeline.',
  }),
  Object.freeze({
    id: 'adv-sbc-stale-01',
    stationCode: 'SBC',
    stationName: 'KSR Bengaluru City Junction',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    zone: 'South Western Railway (SWR)',
    corridor: 'Bengaluru–Mysuru / Hubballi Link (Illustrative scenario)',
    serviceStatus: 'delayed',
    category: 'alerts',
    effectiveDate: '2026-12-01',
    lastVerified: '2026-12-01',
    sourceId: 'src-archive-bulletin',
    dataOrigin: 'illustrative_reference',
    title: 'Archived signal-maintenance advisory (stale-data example)',
    summary:
      'Intentionally outdated reference record (>7 days old) demonstrating how Civic Help Setu surfaces stale operational data warnings instead of presenting old advisories as current.',
    stationContactStatus: 'available',
    stationDeskLabel: 'Station Enquiry Desk (verify current timing locally)',
    accessibilitySupport:
      'Always re-confirm lift, ramp, and wheelchair support through Helpline 139 because older notices may not reflect current works.',
    refundGuidance:
      'Do not rely on archived notices for refund eligibility; verify on IRCTC or official station counters.',
    uncertaintyNote:
      'Stale illustrative record (>7 days old). Confirm live status on NTES before travel.',
  }),
  Object.freeze({
    id: 'adv-mas-source-unavailable-01',
    stationCode: 'MAS',
    stationName: 'Puratchi Thalaivar Dr. M.G. Ramachandran Central',
    district: 'Chennai',
    state: 'Tamil Nadu',
    zone: 'Southern Railway (SR)',
    corridor: 'Chennai–Coastal Line (Illustrative scenario)',
    serviceStatus: 'unknown',
    category: 'alerts',
    effectiveDate: '2026-12-18',
    lastVerified: '2026-12-18',
    sourceId: 'src-regional-feed-unavailable',
    dataOrigin: 'illustrative_reference',
    title: 'Coastal advisory snapshot — linked source currently unavailable',
    summary:
      'Illustrative record whose linked regional source is marked unavailable. Demonstrates honest uncertainty messaging when an official advisory source cannot be reached.',
    stationContactStatus: 'unavailable',
    stationDeskLabel: null,
    accessibilitySupport:
      'Source unavailable; call Helpline 139 directly to confirm platform access and assistance options before travelling.',
    refundGuidance:
      'Wait for verified official cancellation/disruption confirmation on NTES or IRCTC before cancelling non-refundable onward bookings.',
    uncertaintyNote:
      'Both source feed and direct station desk contact are unavailable in this snapshot; verify independently.',
  }),
]);

export const OFFLINE_CARDS = Object.freeze([
  Object.freeze({
    id: 'card-emergency-safety',
    title: 'Stranded Passenger Emergency & Safety Card',
    audience: 'All passengers',
    jurisdiction: 'National (Indian Railways)',
    lastVerified: '2026-12-30',
    sourceId: 'src-railmadad',
    bullets: Object.freeze([
      'Immediate danger, medical emergency, injury, or crowd hazard: call 112 (National ERSS).',
      'Railway assistance, security, medical aid request, or station support: call 139 (RailMadad, 24x7).',
      'Never cross railway tracks or stand near platform edges during delays or crowd surges.',
      'Confirm live train status only via NTES (enquiry.indianrail.gov.in), official announcements, or Station Master desk.',
      'Do not share OTPs, UPI PINs, Aadhaar/PAN, or bank details with unknown callers or intermediaries.',
    ]),
  }),
  Object.freeze({
    id: 'card-cancelled-refund',
    title: 'Cancelled Service & Authorised Refund / TDR Card',
    audience: 'Passengers with cancelled or severely delayed journeys',
    jurisdiction: 'National (IRCTC & PRS)',
    lastVerified: '2026-12-30',
    sourceId: 'src-irctc',
    bullets: Object.freeze([
      'E-tickets: verify cancellation and TDR options strictly on https://www.irctc.co.in/.',
      'PRS counter tickets: follow counter surrender or official operations / 139 guidance; keep physical tickets safe.',
      'Do not pay unofficial agents claiming guaranteed instant refunds.',
      'Keep complaint/acknowledgement notes privately; never post full PNR or payment screenshots publicly.',
      'Exact eligibility, clerkage, and payout timelines are decided solely by Indian Railways / IRCTC.',
    ]),
  }),
  Object.freeze({
    id: 'card-accessibility',
    title: 'Accessibility & Divyangjan Assistance Card',
    audience: 'Passengers with disabilities, elders, and companions',
    jurisdiction: 'National (Indian Railways / RPwD Act 2016)',
    lastVerified: '2026-12-28',
    sourceId: 'src-divyangjan',
    bullets: Object.freeze([
      'Request wheelchair, escort, or boarding support via Helpline 139 or the Station Master / May I Help You desk.',
      'Confirm lift, ramp, and platform change impact locally when trains are diverted or delayed.',
      'Report broken lifts, blocked ramps, or missing signage on RailMadad (railmadad.indianrailways.gov.in).',
      'Unresolved accessibility rights complaints can be escalated to CCPD (ccpdcourt.gov.in) after using RailMadad.',
    ]),
  }),
  Object.freeze({
    id: 'card-complaint-escalation',
    title: 'Authorised Complaint & Escalation Ladder Card',
    audience: 'Passengers seeking follow-up after disruptions',
    jurisdiction: 'National (Indian Railways / Central Ministries)',
    lastVerified: '2026-12-27',
    sourceId: 'src-cpgrams',
    bullets: Object.freeze([
      'Step 1: Contact Station Master / May I Help You desk for immediate operational help.',
      'Step 2: Register a complaint via Helpline 139 or https://railmadad.indianrailways.gov.in/.',
      'Step 3: If unresolved, escalate factually under Ministry of Railways on CPGRAMS (https://pgportal.gov.in/).',
      'Always keep personal records redacted and avoid sharing OTPs or credentials during follow-up.',
    ]),
  }),
]);

export const GLOSSARY_TERMS = Object.freeze([
  Object.freeze({
    key: 'ntes',
    term: 'NTES (National Train Enquiry System)',
    meaning:
      'Indian Railways’ official online enquiry system for checking live train running status, cancellations, diversions, and rescheduling.',
    sourceId: 'src-ntes',
  }),
  Object.freeze({
    key: 'tdr',
    term: 'TDR (Ticket Deposit Receipt)',
    meaning:
      'Formal refund claim process for eligible e-tickets (such as cancelled or heavily delayed trains). Eligibility and payout decisions rest solely with Indian Railways/IRCTC.',
    sourceId: 'src-irctc',
  }),
  Object.freeze({
    key: 'prs',
    term: 'PRS (Passenger Reservation System Counter Ticket)',
    meaning:
      'Physical ticket bought at a railway reservation counter. Cancellation and refund procedures differ from online IRCTC e-tickets.',
    sourceId: 'src-irctc-ops',
  }),
  Object.freeze({
    key: 'railmadad',
    term: 'RailMadad & Helpline 139',
    meaning:
      'Integrated official grievance portal and 24x7 phone helpline for Indian Railways assistance, complaints, and enquiries.',
    sourceId: 'src-railmadad',
  }),
  Object.freeze({
    key: 'erss',
    term: 'ERSS 112',
    meaning:
      'National Emergency Response Support System for immediate life-safety, medical, injury, fire, and rescue emergencies across India.',
    sourceId: 'src-sachet',
  }),
  Object.freeze({
    key: 'divyangjan',
    term: 'Divyangjan / Accessible Boarding Support',
    meaning:
      'Step-free ramps, lifts, tactile indicators, wheelchair/escort requests, and designated coach facilities for persons with disabilities.',
    sourceId: 'src-divyangjan',
  }),
  Object.freeze({
    key: 'cpgrams',
    term: 'CPGRAMS (PGPortal)',
    meaning:
      'Centralised Public Grievance Redress and Monitoring System for escalating unresolved central ministry complaints, including Ministry of Railways.',
    sourceId: 'src-cpgrams',
  }),
  Object.freeze({
    key: 'ccpd',
    term: 'CCPD',
    meaning:
      'Office of the Chief Commissioner for Persons with Disabilities — statutory authority handling unresolved RPwD Act 2016 accessibility complaints.',
    sourceId: 'src-ccpd',
  }),
]);
