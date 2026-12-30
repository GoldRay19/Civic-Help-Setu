/**
 * Sourced, date-stamped static catalog for the Road Crash Victim Assistance
 * and Emergency Response Information Hub (#8038).
 *
 * Safety & integrity rules:
 * - No medical treatment, triage, diagnosis, or first-aid instructions.
 * - No photo uploads or requests for identifiable victim photographs.
 * - Every authoritative guidance item links to an official source record with
 *   URL (if available), jurisdiction, authority, and lastVerifiedDate.
 * - No invented hospital bed counts, ambulance ETAs, station numbers, fees, or
 *   binding timelines.
 * - Stale, conflicting, and unavailable/inaccessible source states are modeled
 *   explicitly so uncertainty is visible rather than hidden.
 */

export const HUB_META = Object.freeze({
  issueNumber: 8038,
  slug: 'road-crash-victim-assistance-hub',
  version: '2026.12.1',
  referenceDate: '2026-12-30',
  staleAfterDays: 180,
  disclaimer:
    'Independent public information guide — NOT a government portal, emergency dispatch centre, hospital, police station, or law firm. Nothing entered here is uploaded or submitted.',
  medicalBoundary:
    'This hub does not provide medical treatment, diagnosis, triage, or first-aid instructions. Contact official emergency services (112 / 108 / 1033) and follow instructions from qualified emergency responders.',
  photoBoundary:
    'Do not capture, upload, or share identifiable victim photographs, faces, minors, injury images, vehicle registration plates, identity documents, or personal phone numbers here or on public platforms.',
});

export const AUDIENCES = Object.freeze([
  {
    id: 'witness',
    label: 'Witness / Good Samaritan',
    summary:
      'Focus on official emergency dispatch first, your legal Good Samaritan protections under Motor Vehicles Act Section 134A, and privacy-safe factual observations only.',
  },
  {
    id: 'family',
    label: 'Affected Family / Caregiver',
    summary:
      'Reach official emergency services first if care is urgent. After immediate stabilization, review public hospital enquiry channels, police reporting records, and legal/victim assistance services.',
  },
]);

export const EMERGENCY_CHANNELS = Object.freeze([
  {
    id: 'ch-112',
    number: '112',
    name: 'ERSS Unified Emergency Response',
    audience: ['witness', 'family'],
    role: 'Primary 24x7 national emergency number connecting Police, Ambulance, and Fire dispatch across India.',
    coverage: 'Pan-India',
    hours: '24x7',
    cost: 'Free statutory emergency helpline',
    availabilityNote: 'Response times depend on local dispatch load and road conditions — not estimated here.',
    sourceId: 'src-erss-112',
    priority: 'immediate',
  },
  {
    id: 'ch-108',
    number: '108',
    name: 'Emergency Medical Ambulance Service',
    audience: ['witness', 'family'],
    role: 'State-operated emergency ambulance dispatch for transport to public or designated trauma hospitals.',
    coverage: 'Pan-India (operated by State / UT health departments)',
    hours: '24x7 (verify local network availability)',
    cost: 'Free under government EMS network; confirm before using private ambulances',
    availabilityNote: 'Ambulance dispatch availability varies by State/UT and district.',
    sourceId: 'src-nhm-108',
    priority: 'immediate',
  },
  {
    id: 'ch-1033',
    number: '1033',
    name: 'NHAI National Highway Helpline',
    audience: ['witness', 'family'],
    role: 'Dedicated 24x7 emergency coordination, highway patrol, and ambulance dispatch on National Highways.',
    coverage: 'National Highways (Pan-India)',
    hours: '24x7',
    cost: 'Toll-free',
    availabilityNote: 'Applies to National Highways managed under NHAI; call 112 for city/state roads or when unsure.',
    sourceId: 'src-nhai-1033',
    priority: 'immediate',
  },
]);

export const SUPPORT_CHANNELS = Object.freeze([
  {
    id: 'sup-14555',
    number: '14555',
    name: 'NHA / PM-RAHAT Cashless Hospital Desk',
    audience: ['family', 'witness'],
    role: 'Confirm designated cashless trauma hospital empanelment and report denial of cashless emergency admission or advance-deposit demands.',
    coverage: 'Pan-India',
    hours: '24x7',
    cost: 'Free helpline',
    availabilityNote: 'Confirm active local hospital participation directly with the desk; this hub does not list live bed status.',
    sourceId: 'src-nha-pmrahat',
  },
  {
    id: 'sup-15100',
    number: '15100',
    name: 'NALSA Free Legal Aid Helpline',
    audience: ['family', 'witness'],
    role: 'Connects affected families and eligible applicants to State/District Legal Services Authorities for guidance on police reports, victim support, and statutory claims.',
    coverage: 'Pan-India (via SLSA / DLSA)',
    hours: 'Not verified uniformly — check your State Legal Services Authority timings',
    cost: 'Free for eligible persons under Legal Services Authorities Act, 1987',
    availabilityNote: 'Callback or office hours vary by district.',
    sourceId: 'src-nalsa',
  },
]);

export const PUBLIC_HOSPITAL_GUIDANCE = Object.freeze([
  {
    id: 'hosp-cashless-info',
    title: 'Confirm public or designated trauma hospital status via official desks',
    audiences: ['family', 'witness'],
    plainSummary:
      'Use 112, 108, or 14555 to confirm nearby public hospitals or PM-RAHAT / TMS 2.0 designated trauma hospitals. This hub does not display live bed availability, ICU counts, or wait times.',
    uncertaintyNote:
      'Hospital empanelment and cashless desk readiness change over time; verify directly with 14555 or the hospital casualty/medico-legal desk.',
    sourceId: 'src-nha-pmrahat',
  },
  {
    id: 'hosp-records',
    title: 'Request official admission and Medico-Legal Case (MLC) acknowledgement',
    audiences: ['family'],
    plainSummary:
      'After emergency stabilization, ask the hospital casualty or medical records desk for the official admission slip, MLC intimation reference (where recorded), and discharge summary copies through the hospital counter.',
    uncertaintyNote:
      'Record turnaround times and counter timings vary by State and hospital; do not rely on informal timelines.',
    sourceId: 'src-morth-edar',
  },
  {
    id: 'hosp-witness-boundary',
    title: 'Good Samaritan hand-off at the hospital',
    audiences: ['witness'],
    plainSummary:
      'Under Section 134A of the Motor Vehicles Act, witnesses assisting a road crash victim are protected from civil and criminal liability and cannot be forced to disclose personal details at a hospital.',
    uncertaintyNote:
      'If seeking recognition under the Rah-Veer scheme, voluntary verification by police/hospital is required. Confirm current rules on official portals.',
    sourceId: 'src-rahveer',
  },
  {
    id: 'hosp-non-emergency',
    title: 'Escalation for cashless refusal or service failures',
    audiences: ['family'],
    plainSummary:
      'If a designated hospital refuses cashless emergency processing or demands an unlawful advance deposit, call 14555 first and retain the written hospital refusal/receipt reference if available before escalating to the State Health Agency or CPGRAMS.',
    uncertaintyNote:
      'Escalation resolution timelines are not guaranteed here; check CPGRAMS or State Health Agency circulars.',
    sourceId: 'src-cpgrams',
  },
]);

export const POLICE_REPORTING_STEPS = Object.freeze([
  {
    id: 'pol-1',
    step: 1,
    phase: 'post_incident',
    audiences: ['witness', 'family'],
    title: 'Confirm the incident was logged via 112 or the jurisdictional police station',
    detail:
      'After immediate safety and emergency care are handled, ask which police station holds jurisdiction for the road stretch. When a crash occurs on a highway or border road, jurisdiction may belong to a different station than the hospital location.',
    recordToKeep: 'Official acknowledgement / station diary reference (keep privately — do not enter here).',
    sourceId: 'src-erss-112',
  },
  {
    id: 'pol-2',
    step: 2,
    phase: 'post_incident',
    audiences: ['family'],
    title: 'Check FIR / First Accident Report (FAR) and eDAR status',
    detail:
      'Police record road crash facts into FIR / General Diary and, in participating States/UTs, the MoRTH eDAR (Electronic Detailed Accident Report) system linking police, hospitals, insurers, and tribunals.',
    recordToKeep: 'FIR/eDAR reference copy obtained directly from the official police portal or station.',
    sourceId: 'src-morth-edar',
  },
  {
    id: 'pol-3',
    step: 3,
    phase: 'post_incident',
    audiences: ['witness'],
    title: 'Understand voluntary witness statement protections',
    detail:
      'If you witnessed the crash, you may voluntarily give factual observations to police. Under Section 134A protections, a Good Samaritan cannot be compelled to stay or repeatedly attend police stations merely for bringing a victim to emergency care.',
    recordToKeep: 'Keep any voluntary statement date/station name privately; do not post details publicly.',
    sourceId: 'src-rahveer',
  },
  {
    id: 'pol-4',
    step: 4,
    phase: 'post_incident',
    audiences: ['family'],
    title: 'Request official copies through authorized police or court channels',
    detail:
      'Obtain certified or digitally issued copies of FIR, spot mahazar/panchnama, post-mortem report (where applicable), and Detailed Accident Report (DAR) only via the State police portal, investigating officer, or tribunal registry.',
    recordToKeep: 'Store official documents offline securely; never upload ID or case documents to public tools.',
    sourceId: 'src-ecourts',
  },
]);

export const VICTIM_ASSISTANCE_SERVICES = Object.freeze([
  {
    id: 'ast-pmrahat',
    title: 'PM-RAHAT Cashless Trauma Treatment Framework',
    audiences: ['family', 'witness'],
    summary:
      'Motor Vehicles Act Section 162 framework notified via MoRTH gazette orders for emergency cashless stabilization at designated hospitals (published cap: up to ₹1.5 lakh for up to 7 days, subject to scheme conditions and eDAR–TMS 2.0 verification).',
    scopeNote: 'Check live eligibility, stabilization windows, and participating hospitals via 14555.',
    sourceId: 'src-pmrahat-gazette',
  },
  {
    id: 'ast-nalsa',
    title: 'Free Legal Aid via NALSA / SLSA / DLSA (15100)',
    audiences: ['family'],
    summary:
      'District Legal Services Authorities provide free legal guidance and assistance to eligible road crash victims and families for obtaining police reports, filing claims, and navigating compensation proceedings.',
    scopeNote: 'Eligibility and clinic hours must be confirmed with the relevant DLSA/SLSA.',
    sourceId: 'src-nalsa',
  },
  {
    id: 'ast-hit-and-run',
    title: 'Hit-and-Run Compensation Scheme (Untraced Vehicle)',
    audiences: ['family'],
    summary:
      'Under Section 161 and the 2022 Scheme, affected families may apply through the notified Claims Enquiry Officer (often SDM/revenue office) when the offending vehicle cannot be identified.',
    scopeNote: 'Verify current prescribed amounts, forms, and Claims Enquiry Officer office with your district administration.',
    sourceId: 'src-hit-and-run-2022',
  },
  {
    id: 'ast-rahveer',
    title: 'Rah-Veer (Good Samaritan) Protection & Recognition',
    audiences: ['witness'],
    summary:
      'Documents statutory liability protection under Section 134A and directs witnesses to official verification procedures if applying voluntarily for Good Samaritan recognition.',
    scopeNote: 'Recognition eligibility is verified strictly by police/district authorities.',
    sourceId: 'src-rahveer',
  },
  {
    id: 'ast-mact-status',
    title: 'MACT Case Status & Procedural Uncertainty Notice',
    audiences: ['family'],
    summary:
      'Use e-Courts to check public Motor Accidents Claims Tribunal case status where digitized. Note that Section 166(3) statutory limitation rules have been under pending Supreme Court review — do not assume a filing bar or deadline without checking current status.',
    scopeNote: 'Conflicting / evolving legal status — confirm live guidance with DLSA (15100) or a qualified advocate.',
    sourceId: 'src-sc-sec166-limitation',
  },
]);

export const EVIDENCE_HANDLING_RULES = Object.freeze([
  {
    id: 'ev-do-1',
    type: 'safe',
    title: 'Record non-identifying context only when physically safe',
    detail:
      'From a safe public spot outside traffic lanes, note approximate road name, nearest public landmark, rough time, and weather/lighting conditions if you plan to report factually to official authorities.',
  },
  {
    id: 'ev-do-2',
    type: 'safe',
    title: 'Keep official acknowledgement references offline and private',
    detail:
      'If police or a hospital gives you a diary, FIR, MLC, or eDAR reference number, store it securely offline or inside official portals only — never paste it into public trackers or social media.',
  },
  {
    id: 'ev-do-3',
    type: 'safe',
    title: 'Share factual observations only with authorized officers',
    detail:
      'Provide unedited factual notes directly to the investigating police officer, Claims Enquiry Officer, or legal aid officer through official channels.',
  },
  {
    id: 'ev-dont-1',
    type: 'avoid',
    title: 'Do NOT take or share identifiable victim photographs',
    detail:
      'Never photograph, record, upload, or forward identifiable faces, injured persons, minors, blood/medical trauma scenes, or deceased individuals. This protects victim dignity, privacy, and family safety.',
  },
  {
    id: 'ev-dont-2',
    type: 'avoid',
    title: 'Do NOT publish vehicle plates, ID cards, or phone numbers',
    detail:
      'Avoid sharing licence plates, Aadhaar/PAN/driving licence images, insurance policy numbers, hospital UHID/ABHA numbers, or witness phone numbers on social media or unofficial forms.',
  },
  {
    id: 'ev-dont-3',
    type: 'avoid',
    title: 'Do NOT alter, speculate on, or stage crash scenes',
    detail:
      'Do not enter moving traffic, speculate about fault or vehicle speed, or alter physical surroundings for photos. Safety and official responders always come first.',
  },
]);

export const READINESS_CHECKLIST = Object.freeze([
  {
    id: 'chk-emergency-first',
    phase: 'immediate',
    audiences: ['witness', 'family'],
    label: 'Confirmed immediate emergency services (112, 108, or 1033 on highways) were called if anyone may be hurt',
  },
  {
    id: 'chk-safe-position',
    phase: 'immediate',
    audiences: ['witness', 'family'],
    label: 'Kept away from live traffic lanes and left medical care strictly to qualified responders',
  },
  {
    id: 'chk-no-victim-photos',
    phase: 'evidence',
    audiences: ['witness', 'family'],
    label: 'Did NOT take, store, or share identifiable photographs of victims, minors, or injuries',
  },
  {
    id: 'chk-general-location',
    phase: 'evidence',
    audiences: ['witness', 'family'],
    label: 'Noted only general public landmark, road type, and approximate time window (no personal IDs)',
  },
  {
    id: 'chk-hospital-confirm',
    phase: 'post_incident',
    audiences: ['family'],
    label: 'Verified designated/public hospital desk via 14555 or casualty counter (not unofficial lists)',
  },
  {
    id: 'chk-police-jurisdiction',
    phase: 'post_incident',
    audiences: ['family', 'witness'],
    label: 'Confirmed the jurisdictional police station or official eDAR/FIR portal for the road stretch',
  },
  {
    id: 'chk-private-refs',
    phase: 'post_incident',
    audiences: ['family'],
    label: 'Stored FIR/MLC/admission acknowledgement references offline — not entered in public websites',
  },
  {
    id: 'chk-legal-aid',
    phase: 'post_incident',
    audiences: ['family'],
    label: 'Checked free legal aid options via NALSA (15100) or the relevant State Legal Services Authority',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-erss-112',
    title: 'ERSS-112 Unified Emergency Response Support System',
    authority: 'Ministry of Home Affairs, Government of India',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://112.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'emergency',
    note: 'Single national emergency number integrating Police, Ambulance, and Fire dispatch.',
  },
  {
    id: 'src-nhm-108',
    title: 'National Health Mission — 108 / Emergency Medical Services',
    authority: 'Ministry of Health & Family Welfare, Government of India',
    jurisdiction: 'Pan-India (State-operated)',
    jurisdictionCode: 'ALL',
    url: 'https://nhm.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'emergency',
    note: 'State/UT-operated emergency ambulance services; local dispatch availability varies.',
  },
  {
    id: 'src-nhai-1033',
    title: 'NHAI 1033 Highway Emergency & Trauma Helpline',
    authority: 'National Highways Authority of India',
    jurisdiction: 'National Highways (Pan-India)',
    jurisdictionCode: 'ALL',
    url: 'https://nhai.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'emergency',
    note: '24x7 patrol and emergency response coordination on National Highways.',
  },
  {
    id: 'src-nha-pmrahat',
    title: 'National Health Authority (NHA) / AB PM-JAY & PM-RAHAT Desk (14555)',
    authority: 'National Health Authority, Government of India',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://nha.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'hospital',
    note: 'Verify designated trauma hospital empanelment and report unlawful advance-deposit demands.',
  },
  {
    id: 'src-pmrahat-gazette',
    title: 'MoRTH Cashless Treatment & PM-RAHAT Gazette Notifications',
    authority: 'Ministry of Road Transport and Highways (via eGazette)',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://egazette.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'assistance',
    note: 'Covers statutory cashless treatment framework (S.O. 2015(E), S.O. 2489(E), S.O. 952(E)). Confirm active operational SOP directly on official portals.',
  },
  {
    id: 'src-morth-edar',
    title: 'MoRTH eDAR (Electronic Detailed Accident Report) Ecosystem',
    authority: 'Ministry of Road Transport and Highways & NIC',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://morth.nic.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'police',
    note: 'Digital accident reporting framework connecting police, hospitals, insurers, and tribunals. Public report download availability varies by State/UT.',
  },
  {
    id: 'src-mv-act',
    title: 'Motor Vehicles Act, 1988 (Sections 134A, 161, 162, 164, 166)',
    authority: 'Legislative Department / India Code, Government of India',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://www.indiacode.nic.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'statute',
    note: 'Statutory framework for Good Samaritan protection, hit-and-run relief, cashless trauma treatment, and tribunal claims.',
  },
  {
    id: 'src-rahveer',
    title: 'Rah-Veer (Good Samaritan) Scheme & Section 134A Overview',
    authority: 'MoRTH / myScheme Official Portal',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://www.myscheme.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'assistance',
    note: 'Protects witnesses/Good Samaritans from civil/criminal liability and forced disclosure.',
  },
  {
    id: 'src-hit-and-run-2022',
    title: 'Compensation to Victims of Hit and Run Motor Accidents Scheme, 2022',
    authority: 'MoRTH / General Insurance Council (MVAF)',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://www.gicouncil.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'assistance',
    note: 'Claims process for untraced-vehicle crashes via notified Claims Enquiry Officer.',
  },
  {
    id: 'src-nalsa',
    title: 'NALSA Free Legal Aid & State Legal Services Directory (15100)',
    authority: 'National Legal Services Authority',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://nalsa.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'assistance',
    note: 'Directory for free legal guidance via State (SLSA) and District (DLSA) Legal Services Authorities.',
  },
  {
    id: 'src-ecourts',
    title: 'e-Courts Services Portal (District Courts & MACT)',
    authority: 'e-Committee, Supreme Court of India',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://services.ecourts.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'police',
    note: 'Public case-status lookup for digitized District Courts and Motor Accidents Claims Tribunals.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Redressal Portal',
    authority: 'DARPG, Government of India',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'grievance',
    note: 'Secondary escalation channel for unresolved agency service failures after primary helpline contact.',
  },
  {
    id: 'src-sc-sec166-limitation',
    title: 'Section 166(3) Limitation Status — Conflicting / Pending Judicial Review',
    authority: 'Supreme Court of India',
    jurisdiction: 'Pan-India',
    jurisdictionCode: 'ALL',
    url: 'https://www.sci.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'conflicting',
    category: 'statute',
    note: 'Statutory text lists a 6-month limit, but validity is under pending Supreme Court review. Do not rely on fixed countdowns — verify live status with DLSA (15100).',
  },
  {
    id: 'src-state-dl',
    title: 'Delhi State Legal Services Authority (DSLSA)',
    authority: 'Delhi State Legal Services Authority',
    jurisdiction: 'NCT of Delhi',
    jurisdictionCode: 'DL',
    url: 'https://dslsa.org/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid channel for NCT of Delhi; verify active police/hospital circulars directly.',
  },
  {
    id: 'src-state-mh',
    title: 'Maharashtra State Legal Services Authority',
    authority: 'Maharashtra State Legal Services Authority',
    jurisdiction: 'Maharashtra',
    jurisdictionCode: 'MH',
    url: 'https://legalservices.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid portal for Maharashtra; confirm district Claims Enquiry Officer notifications.',
  },
  {
    id: 'src-state-ka',
    title: 'Karnataka State Legal Services Authority (KSLSA)',
    authority: 'Karnataka State Legal Services Authority',
    jurisdiction: 'Karnataka',
    jurisdictionCode: 'KA',
    url: 'https://kslsa.kar.nic.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid portal for Karnataka; confirm state trauma scheme coordination via 14555.',
  },
  {
    id: 'src-state-tn',
    title: 'Tamil Nadu State Legal Services Authority (TNSLSA)',
    authority: 'Tamil Nadu State Legal Services Authority',
    jurisdiction: 'Tamil Nadu',
    jurisdictionCode: 'TN',
    url: 'https://www.tnlegalservices.tn.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid portal for Tamil Nadu; verify state emergency trauma scheme alignment via 14555.',
  },
  {
    id: 'src-state-kl',
    title: 'Kerala State Legal Services Authority (KeLSA)',
    authority: 'Kerala State Legal Services Authority',
    jurisdiction: 'Kerala',
    jurisdictionCode: 'KL',
    url: 'https://kelsa.nic.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid portal for Kerala; check district-level road safety circulars.',
  },
  {
    id: 'src-state-gj',
    title: 'Gujarat State Legal Services Authority',
    authority: 'Gujarat State Legal Services Authority',
    jurisdiction: 'Gujarat',
    jurisdictionCode: 'GJ',
    url: 'https://gujaratlsa.org/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid portal for Gujarat; verify district hospital and CEO office details.',
  },
  {
    id: 'src-state-wb',
    title: 'West Bengal State Legal Services Authority',
    authority: 'West Bengal State Legal Services Authority',
    jurisdiction: 'West Bengal',
    jurisdictionCode: 'WB',
    url: 'https://wbslsa.bangla.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    category: 'state_portal',
    note: 'Official legal aid portal for West Bengal; confirm local eDAR and hospital desk guidance.',
  },
  {
    id: 'src-state-up-stale',
    title: 'Uttar Pradesh Transport Department Portal (Needs Re-verification)',
    authority: 'Transport Department, Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionCode: 'UP',
    url: 'https://uptransport.upsdc.gov.in/',
    lastVerifiedDate: '2026-03-15',
    dataStatus: 'stale',
    category: 'state_portal',
    note: 'Last verified over 180 days ago. Do not rely on older state circulars without confirming current notices directly.',
  },
  {
    id: 'src-state-up-slsa',
    title: 'Uttar Pradesh State Legal Services Authority (UPSLSA)',
    authority: 'Uttar Pradesh State Legal Services Authority',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionCode: 'UP',
    url: 'https://upslsa.up.nic.in/',
    lastVerifiedDate: '2026-03-15',
    dataStatus: 'stale',
    category: 'state_portal',
    note: 'Last verified on 2026-03-15 (>180 days). Confirm helpline hours and local DLSA contact details directly.',
  },
  {
    id: 'src-state-rj-unavailable',
    title: 'Rajasthan State Road-Crash Circular & District Directory (Unavailable)',
    authority: 'State Transport / District Administration — Verification Pending',
    jurisdiction: 'Rajasthan',
    jurisdictionCode: 'RJ',
    url: '',
    lastVerifiedDate: '',
    dataStatus: 'unavailable',
    category: 'state_portal',
    note: 'State-specific road crash circular URL is currently inaccessible / unverified. No fallback URL is invented; use verified Pan-India channels (112, 108, 1033, 14555, 15100) and https://nalsa.gov.in/ until re-verified.',
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    code: 'ALL',
    name: 'Pan-India (National Baseline)',
    publicHospitalNote:
      'Use 112/108 for emergency transport and 14555 to confirm designated trauma hospitals. Live bed capacity is not tracked here.',
    policeProcedureNote:
      'Confirm jurisdictional police station via 112 and ask for FIR / eDAR reference directly through official police channels.',
    victimSupportNote:
      'National baselines: PM-RAHAT cashless trauma desk (14555), NALSA free legal aid (15100), and Hit-and-Run 2022 via notified Claims Enquiry Officer.',
    localUncertainty:
      'District-level police station links, hospital bed availability, and state ex-gratia schemes vary — select your State/UT or confirm officially.',
    sourceIds: ['src-erss-112', 'src-nha-pmrahat', 'src-morth-edar', 'src-nalsa'],
  },
  {
    code: 'DL',
    name: 'NCT of Delhi',
    publicHospitalNote:
      'Confirm active designated trauma hospitals with Delhi State Health Agency / 14555; no live bed status shown.',
    policeProcedureNote:
      'Delhi uses digital FAR/IAR/DAR reporting linked with eDAR; obtain official copies through the police portal or station.',
    victimSupportNote:
      'District Magistrate / SDM offices act as notified Hit-and-Run Claims Enquiry Officers (verify current circular) alongside DSLSA legal aid.',
    localUncertainty: 'Station-level officer timings and court fees are not verified here — check DSLSA.',
    sourceIds: ['src-state-dl', 'src-morth-edar'],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    publicHospitalNote:
      'Verify Maharashtra SHA / PM-RAHAT empanelled hospitals via 14555; do not rely on static lists.',
    policeProcedureNote:
      'Confirm jurisdictional police station (city vs highway police) and ask for eDAR/FIR acknowledgement.',
    victimSupportNote:
      'Verify notified SDO / Tehsildar Claims Enquiry Officer office and free legal aid via Maharashtra SLSA.',
    localUncertainty: 'District-level state ex-gratia circulars and filing fees are not verified here.',
    sourceIds: ['src-state-mh', 'src-mv-act'],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    publicHospitalNote:
      'Confirm designated trauma hospitals via 14555 / Karnataka State Health Agency; live bed data is unavailable.',
    policeProcedureNote:
      'Ask the jurisdictional police station for official FIR / eDAR reference details.',
    victimSupportNote:
      'Confirm Assistant Commissioner / notified revenue authority for Hit-and-Run claims and free legal aid via KSLSA.',
    localUncertainty: 'Alignment between state trauma relief schemes and PM-RAHAT should be confirmed with the hospital desk.',
    sourceIds: ['src-state-ka', 'src-pmrahat-gazette'],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    publicHospitalNote:
      'Confirm active coordination between state emergency trauma care and PM-RAHAT on 14555 to prevent duplicate billing.',
    policeProcedureNote:
      'Obtain official FIR / eDAR copies through the jurisdictional police station or official Tamil Nadu police portal.',
    victimSupportNote:
      'Revenue Divisional Officer / Collectorate handles notified Hit-and-Run enquiries; legal aid is available via TNSLSA.',
    localUncertainty: 'District-level tribunal fee schedules and local office timings are not verified here.',
    sourceIds: ['src-state-tn', 'src-pmrahat-gazette'],
  },
  {
    code: 'KL',
    name: 'Kerala',
    publicHospitalNote:
      'Verify PM-RAHAT designated hospitals and trauma unit status directly on 14555.',
    policeProcedureNote:
      'Confirm the jurisdictional police station and request official FIR/eDAR status via official police channels.',
    victimSupportNote:
      'Verify notified RDO / District Collectorate office for Hit-and-Run claims and free legal aid via KeLSA.',
    localUncertainty: 'Current district-level road safety fund notices are not verified here.',
    sourceIds: ['src-state-kl', 'src-mv-act'],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    publicHospitalNote:
      'Verify designated trauma hospitals via 14555 / Gujarat State Health Agency.',
    policeProcedureNote:
      'Obtain FIR / eDAR reference copies directly from the jurisdictional police station.',
    victimSupportNote:
      'Verify Deputy Collector / SDM notification for Hit-and-Run claims and contact Gujarat SLSA for legal aid.',
    localUncertainty: 'District trauma centre lists and local office hours are not verified here.',
    sourceIds: ['src-state-gj', 'src-mv-act'],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    publicHospitalNote:
      'Verify designated trauma hospitals via 14555; no live bed count or wait-time data is shown.',
    policeProcedureNote:
      'Confirm the jurisdictional police station and official eDAR / FIR procedure.',
    victimSupportNote:
      'Verify SDO / DM office notification for Hit-and-Run claims and consult West Bengal SLSA.',
    localUncertainty: 'Local portal download availability and district office timings are not verified here.',
    sourceIds: ['src-state-wb', 'src-mv-act'],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    publicHospitalNote:
      'State source record is stale (last verified 2026-03-15). Confirm active designated trauma hospitals directly on 14555.',
    policeProcedureNote:
      'Confirm current FIR / eDAR station procedure directly with the local police station or 112.',
    victimSupportNote:
      'State links last checked 2026-03-15 (>180 days). Re-verify current DM/SDM Claims Enquiry Officer notice and UPSLSA contact.',
    localUncertainty: 'STALE DATA: Uttar Pradesh state-specific links have exceeded the 180-day review window.',
    sourceIds: ['src-state-up-stale', 'src-state-up-slsa'],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    publicHospitalNote:
      'State-specific directory source is currently unavailable. Use Pan-India 112, 108, and 14555 to confirm designated hospitals.',
    policeProcedureNote:
      'State-specific circular URL is inaccessible. Confirm jurisdictional police station via 112 and ask directly for FIR / eDAR details.',
    victimSupportNote:
      'Fallback to Pan-India verified legal aid via NALSA (15100 / https://nalsa.gov.in/) until Rajasthan-specific source is re-verified.',
    localUncertainty: 'UNAVAILABLE SOURCE: No Rajasthan-specific official URL is currently verified; no link has been invented.',
    sourceIds: ['src-state-rj-unavailable', 'src-nalsa'],
  },
]);
