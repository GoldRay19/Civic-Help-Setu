/**
 * @file catalog.js
 * @description Verified authoritative public maternity care directory,
 * referral pathways, accessible emergency/support contacts, fallback guidance,
 * and non-sensitive preparation checklist for Issue #7862.
 *
 * No live hospital slot API is connected and no facility-level OPD timings,
 * bed counts, doctor names, or local phone numbers are invented here.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const AGING_THRESHOLD_DAYS = 90;
export const STALE_THRESHOLD_DAYS = 180;

export const HUB_META = Object.freeze({
  issueNumber: 7862,
  routePath: 'public-maternity-hospital-appointment-referral-hub',
  catalogLastReviewed: DEFAULT_REFERENCE_DATE,
  disclaimerShort:
    'Navigation and verification aid only — not a government portal, medical service, or appointment booking system.',
  noLiveDataNote:
    'Civic Help Setu does not connect to live hospital OPD queues, bed counts, or doctor rosters. Always confirm appointment availability, timings, and referral rules directly with the official portal or receiving facility.',
});

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'mohfw.gov.in',
  'nhm.gov.in',
  'ors.gov.in',
  'esanjeevani.mohfw.gov.in',
  'myscheme.gov.in',
  'abdm.gov.in',
  'facility.abdm.gov.in',
  'pgportal.gov.in',
  'health.delhi.gov.in',
  'arogya.maharashtra.gov.in',
  'ehealth.kerala.gov.in',
  'arogyakeralam.gov.in',
  'picme.tn.gov.in',
  'qps.nhsrcindia.org',
]);

export const EMERGENCY_DISCLAIMER = Object.freeze({
  heading: 'Emergency obstetric care comes first — do not wait for online booking',
  body:
    'If there is labour pain, heavy bleeding, severe headache or vision changes, fits/convulsions, fever, leaking fluid, reduced baby movement, breathing trouble, or any sudden danger sign, seek urgent in-person care at the nearest public hospital or call emergency services immediately.',
  rightsNote:
    'Do not delay emergency care for an online OPD slot, referral slip, ABHA ID, or Aadhaar card. This hub cannot diagnose symptoms, book beds, or replace a qualified clinician.',
});

export const ACCESSIBLE_CONTACTS = Object.freeze([
  {
    id: 'helpline-112',
    number: '112',
    name: 'Emergency Response Support System (All-in-One)',
    scope: 'Pan-India (National)',
    availability: '24/7 toll-free emergency dispatch (ambulance, police, fire).',
    accessibilityNote:
      'Voice call. Ask a family member, neighbour, or caregiver to place the call if speech or hearing support is needed; state the nearest landmark clearly.',
    verificationSource: 'National Emergency / NHM district directories',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'helpline-108',
    number: '108',
    name: 'Emergency Ambulance Service',
    scope: 'Most States & UTs (confirm local operator)',
    availability: '24/7 toll-free emergency ambulance for acute/critical cases.',
    accessibilityNote:
      'Voice call. Tell the dispatcher if the emergency is obstetric/maternal so the ambulance team can prepare; if unreachable, dial 112 immediately.',
    verificationSource: 'NHM / State emergency ambulance directories',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'helpline-102',
    number: '102',
    name: 'Maternal & Newborn Ambulance (JSSK / Janani Express)',
    scope: 'State-implemented (coverage varies by state/district)',
    availability:
      'Free transport for pregnant women and sick infants up to 1 year (home-to-facility, inter-facility referral, drop-back) where active.',
    accessibilityNote:
      'Voice call. Availability and naming vary across states; if busy or inactive in your area, dial 108 or 112 or ask the local ASHA/ANM.',
    verificationSource: 'MoHFW / NHM JSSK referral transport guidance',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'helpline-104',
    number: '104',
    name: 'State Health Helpline (Non-Emergency)',
    scope: 'State-level (not active in every state/UT)',
    availability:
      'Non-emergency health guidance, public facility directory enquiries, maternal counselling, and health service grievances where operating.',
    accessibilityNote:
      'Do not rely on 104 for active labour or life-threatening emergencies — dial 112 or 108 instead. If 104 is unavailable in your state, contact your District Hospital helpdesk or CMO office.',
    verificationSource: 'NHM state health helpline directories',
    lastVerifiedDate: '2026-12-30',
  },
]);

export const JURISDICTION_OPTIONS = Object.freeze([
  { id: 'all', label: 'All jurisdictions (National + verified states)' },
  { id: 'national', label: 'Central / National (Pan-India)' },
  { id: 'delhi', label: 'NCT of Delhi' },
  { id: 'maharashtra', label: 'Maharashtra' },
  { id: 'kerala', label: 'Kerala' },
  { id: 'tamil_nadu', label: 'Tamil Nadu' },
  { id: 'central_autonomous', label: 'Central Autonomous (AIIMS / ESIC / CGHS / Railway)' },
  { id: 'municipal_ulb', label: 'Municipal Corporation / ULB Hospital (Local Body)' },
  { id: 'other_state_unverified', label: 'Other State / UT (facility listings not yet verified here)' },
]);

export const CARE_STAGE_OPTIONS = Object.freeze([
  { id: 'all', label: 'All care stages' },
  { id: 'routine_anc', label: 'Routine Antenatal Care (ANC) / OPD' },
  { id: 'high_risk_referral', label: 'High-Risk Pregnancy (HRP) / Specialist Referral' },
  { id: 'delivery_registration', label: 'Planned Delivery Registration & Entitlements' },
  { id: 'emergency_labour', label: 'Emergency / Active Labour Warning Signs' },
  { id: 'postnatal_newborn', label: 'Postnatal & Newborn Follow-Up' },
  { id: 'grievance_records', label: 'Referral Slip, Quality Check & Grievance' },
]);

export const CHANNEL_TYPE_OPTIONS = Object.freeze([
  { id: 'all', label: 'All entry types' },
  { id: 'appointment_portal', label: 'Appointment / Teleconsultation Portal' },
  { id: 'facility_registry', label: 'Facility Directory / Ministry Portal' },
  { id: 'entitlement_program', label: 'Maternal Care Scheme / Quality Standard' },
  { id: 'grievance_portal', label: 'Grievance / Escalation Portal' },
  { id: 'unavailable_placeholder', label: 'Known Data Gap / Unavailable Coverage' },
]);

export const FRESHNESS_FILTER_OPTIONS = Object.freeze([
  { id: 'all', label: 'All verification statuses' },
  { id: 'fresh', label: 'Recently verified (≤ 90 days)' },
  { id: 'aging', label: 'Aging (91–180 days)' },
  { id: 'stale', label: 'Outdated / Stale (> 180 days)' },
  { id: 'unavailable', label: 'Unavailable / Not yet verified' },
]);

export const FACILITY_DIRECTORY = Object.freeze([
  {
    id: 'ors-ehospital',
    title: 'Online Registration System (ORS) — e-Hospital OPD Booking',
    authority: 'Ministry of Health and Family Welfare (MoHFW) / NIC',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Participating State Hospitals',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'appointment_portal',
    careStages: ['routine_anc', 'high_risk_referral', 'postnatal_newborn'],
    sourceUrl: 'https://ors.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official portal scope via web search on 2026-12-30.',
    appointmentMethod:
      'Choose State → Participating Hospital → Obstetrics & Gynaecology department → available OPD date.',
    plainSummary:
      'Central online OPD appointment portal for participating central and state government hospitals (for example, major medical colleges and AIIMS campuses). Not every public maternity hospital is listed.',
    accessibilityAndContactNote:
      'Requires mobile OTP or optional ABHA/Aadhaar verification for online booking; walk-in OPD counters still exist at public hospitals if you cannot book online.',
    limitations:
      'Does not cover emergency labour admissions or all district/CHC maternity clinics. Verify whether your hospital participates before relying on an online token.',
    fallbackAdvice:
      'If your hospital is missing or slots are unavailable, check the hospital notice board, state health portal, or visit the OPD registration counter in person.',
  },
  {
    id: 'esanjeevani',
    title: 'eSanjeevani — National Telemedicine Service',
    authority: 'Ministry of Health and Family Welfare (MoHFW) / C-DAC Mohali',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Pan-India (Non-Emergency)',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'appointment_portal',
    careStages: ['routine_anc', 'postnatal_newborn'],
    sourceUrl: 'https://esanjeevani.mohfw.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official portal scope via web search on 2026-12-30.',
    appointmentMethod:
      'Free doctor-to-patient remote video consultation and digital prescription for non-emergency queries; assisted doctor-to-doctor consultations run at Ayushman Arogya Mandirs.',
    plainSummary:
      'Useful for non-urgent routine follow-up questions or initial guidance when travelling to a clinic is difficult.',
    accessibilityAndContactNote:
      'Requires internet/mobile registration. If video access is difficult, visit your nearest Sub-Centre / Ayushman Arogya Mandir or PHC.',
    limitations:
      'Not for active labour, bleeding, eclampsia symptoms, reduced foetal movement, physical examinations, ultrasounds, or emergencies.',
    fallbackAdvice:
      'For any urgent or physical-examination need, go in person to a public hospital or call 112 / 108.',
  },
  {
    id: 'abdm-hfr',
    title: 'ABDM Health Facility Registry (HFR)',
    authority: 'National Health Authority (NHA) — Ayushman Bharat Digital Mission',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Pan-India Registry',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'facility_registry',
    careStages: ['routine_anc', 'high_risk_referral', 'delivery_registration'],
    sourceUrl: 'https://facility.abdm.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official HFR domain via web search on 2026-12-30.',
    appointmentMethod:
      'Reference registry for checking registered public and private health facilities integrated with ABDM.',
    plainSummary:
      'Helps confirm whether a facility is officially registered in the national digital health ecosystem.',
    accessibilityAndContactNote:
      'ABHA registration is optional for accessing public maternity care and must never block emergency care.',
    limitations:
      'Listing in HFR does not confirm live maternity bed availability, 24/7 obstetrician staffing, or blood-storage readiness.',
    fallbackAdvice:
      'Confirm emergency obstetric readiness and OPD timings directly with the receiving hospital or District CMO office.',
  },
  {
    id: 'mohfw-portal',
    title: 'Ministry of Health and Family Welfare (MoHFW)',
    authority: 'Government of India — MoHFW',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Union Policy & Guidelines',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'facility_registry',
    careStages: ['routine_anc', 'high_risk_referral', 'delivery_registration', 'grievance_records'],
    sourceUrl: 'https://www.mohfw.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official ministry URL via web search on 2026-12-30.',
    appointmentMethod: 'Policy, maternal health circulars, guidelines, and central hospital references.',
    plainSummary:
      'Authoritative central source for national maternal health guidelines and ministry-level public notices.',
    accessibilityAndContactNote:
      'Policy website only — not an appointment desk for state-run hospitals.',
    limitations:
      'Individual district hospitals, CHCs, and municipal maternity homes follow state or local-body operational schedules.',
    fallbackAdvice:
      'Check your state health department portal or District Hospital helpdesk for local clinic days and timings.',
  },
  {
    id: 'nhm-portal',
    title: 'National Health Mission (NHM)',
    authority: 'Ministry of Health and Family Welfare (MoHFW)',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / State-Implemented Programmes',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'facility_registry',
    careStages: ['routine_anc', 'high_risk_referral', 'delivery_registration', 'postnatal_newborn'],
    sourceUrl: 'https://www.nhm.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official NHM portal URL via web search on 2026-12-30.',
    appointmentMethod:
      'Information hub for maternal referral frameworks, FRU standards, RCH services, and links to state NHM missions.',
    plainSummary:
      'Explains how PHC, CHC/FRU, and District Hospital maternal care pathways are organised across states.',
    accessibilityAndContactNote:
      'Local ASHA and ANM workers implement NHM maternal outreach in the community.',
    limitations:
      'Operational rules, facility designations, and helpline numbers differ by state.',
    fallbackAdvice:
      'Ask your ANM/ASHA worker or Block Medical Officer which facility is currently designated as the functional FRU near you.',
  },
  {
    id: 'myscheme-pmsma',
    title: 'Pradhan Mantri Surakshit Matritva Abhiyan (PMSMA)',
    authority: 'MoHFW (published on myScheme / MeitY)',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Designated Public Facilities',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'entitlement_program',
    careStages: ['routine_anc', 'high_risk_referral'],
    sourceUrl: 'https://www.myscheme.gov.in/schemes/pmsma',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official myScheme page via web search on 2026-12-30.',
    appointmentMethod:
      'Fixed-day free antenatal check-up on the 9th of every month for pregnant women in their 2nd and 3rd trimesters at designated public health facilities.',
    plainSummary:
      'Supports specialist/obstetrician check-ups, essential diagnostics, screening for high-risk pregnancies, and free recommended supplements where available.',
    accessibilityAndContactNote:
      'Confirm the exact designated facility and session timing ahead of the 9th through your ANM/ASHA or PHC (some states add an extra monthly day if the 9th is a holiday).',
    limitations:
      'Not every clinic runs a specialist PMSMA camp every month; confirm locally before travelling.',
    fallbackAdvice:
      'If a PMSMA clinic is closed or relocated, check regular ANC OPD days at the PHC, CHC, or District Hospital.',
  },
  {
    id: 'myscheme-jssk',
    title: 'Janani Shishu Suraksha Karyakram (JSSK)',
    authority: 'MoHFW (published on myScheme / MeitY)',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Public Health Institutions',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'entitlement_program',
    careStages: ['delivery_registration', 'high_risk_referral', 'postnatal_newborn'],
    sourceUrl: 'https://www.myscheme.gov.in/schemes/jssk',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official myScheme page via web search on 2026-12-30.',
    appointmentMethod:
      'Entitlement framework accessed directly at public health institutions (no private online booking required).',
    plainSummary:
      'Covers free institutional delivery care (including C-sections where needed), diagnostics, medicines, diet, blood where required/available, and free referral transport under public-facility rules.',
    accessibilityAndContactNote:
      'Ask the hospital helpdesk or maternity ward supervisor about JSSK entitlements if asked to pay unexpectedly; keep any written slips or receipts.',
    limitations:
      'Specific local stock, blood-bank readiness, and transport availability vary by facility; this hub cannot guarantee zero stock-outs.',
    fallbackAdvice:
      'If a service or transport is unavailable locally, request a written referral slip and escalate to the Medical Superintendent or state helpline (104 where active).',
  },
  {
    id: 'myscheme-jsy',
    title: 'Janani Suraksha Yojana (JSY)',
    authority: 'MoHFW / NHM (published on myScheme / MeitY)',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / State Classification Applies',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'entitlement_program',
    careStages: ['delivery_registration', 'postnatal_newborn'],
    sourceUrl: 'https://www.myscheme.gov.in/schemes/jsy',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official myScheme page via web search on 2026-12-30.',
    appointmentMethod:
      'Enrolment typically occurs through the ANM/ASHA/public health facility during antenatal registration or delivery.',
    plainSummary:
      'Safe motherhood incentive scheme under NHM promoting institutional delivery; eligibility and cash assistance depend on state classification and current scheme rules.',
    accessibilityAndContactNote:
      'Do not share bank details, OTPs, or Aadhaar numbers on unofficial websites; verify enrolment documents only at the authorised facility.',
    limitations:
      'Eligibility varies between Low Performing States (LPS) and High Performing States (HPS) and may differ from state-run maternity cash schemes.',
    fallbackAdvice:
      'Confirm current state-specific JSY eligibility and required paperwork with your ANM/ASHA or District Hospital helpdesk.',
  },
  {
    id: 'myscheme-suman',
    title: 'Surakshit Matritva Aashwasan (SUMAN)',
    authority: 'MoHFW (published on myScheme / MeitY)',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Public Health Institutions',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'entitlement_program',
    careStages: ['delivery_registration', 'emergency_labour', 'grievance_records'],
    sourceUrl: 'https://www.myscheme.gov.in/schemes/suman',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official myScheme page via web search on 2026-12-30.',
    appointmentMethod:
      'Service-assurance framework covering dignified maternal and newborn care and grievance redressal at designated public facilities.',
    plainSummary:
      'Outlines assured respectful maternity care standards, zero-tolerance principles for denial of care, and escalation mechanisms for eligible public facilities.',
    accessibilityAndContactNote:
      'Ask at the facility helpdesk for the SUMAN desk or local grievance officer details.',
    limitations:
      'Not every public facility has yet been notified as a SUMAN-accredited facility; confirm current designation directly.',
    fallbackAdvice:
      'If denied care or dignity standards are breached, request the Medical Superintendent or District CMO contact and keep a factual timeline.',
  },
  {
    id: 'nhsrc-laqshya',
    title: 'LaQshya — Labour Room Quality Improvement Initiative',
    authority: 'NHSRC (MoHFW technical support institution)',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central / Certified Public Facilities',
    hostType: 'mohfw_technical_agency',
    hostTypeLabel: 'MoHFW technical agency (.org, not .gov.in)',
    channelType: 'entitlement_program',
    careStages: ['delivery_registration', 'grievance_records'],
    sourceUrl: 'https://qps.nhsrcindia.org/laqshya',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed NHSRC LaQshya page via web search on 2026-12-30.',
    appointmentMethod:
      'Quality-improvement resource portal (not an appointment booking site).',
    plainSummary:
      'Explains labour-room and maternity operation-theatre quality standards used to assess participating public hospitals.',
    accessibilityAndContactNote:
      'Note: hosted on nhsrcindia.org, the official technical support institution for MoHFW — distinct from .gov.in booking portals.',
    limitations:
      'A programme page does not confirm whether a specific local hospital currently holds active LaQshya certification.',
    fallbackAdvice:
      'Ask the hospital administration directly for its current quality certification status.',
  },
  {
    id: 'cpgrams-grievance',
    title: 'CPGRAMS — Central Public Grievance Portal',
    authority: 'DARPG, Government of India',
    jurisdictionId: 'national',
    jurisdictionLabel: 'Central Ministries & Central Hospitals',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'grievance_portal',
    careStages: ['grievance_records'],
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official CPGRAMS portal via web search on 2026-12-30.',
    appointmentMethod:
      'Online grievance filing with registration ID tracking and appeal option; also accessible via UMANG.',
    plainSummary:
      'Official escalation route for grievances involving MoHFW or central government hospitals (and forwarding support for some state matters).',
    accessibilityAndContactNote:
      'Keep grievances factual and avoid pasting unnecessary sensitive medical details in public-facing summaries. Never use a grievance portal for an active medical emergency.',
    limitations:
      'Not an emergency response desk. For state-run or municipal hospitals, contact the hospital Medical Superintendent, District CMO, or state grievance portal first where faster.',
    fallbackAdvice:
      'Save your written acknowledgement number locally. For urgent care refusal, contact the duty Medical Superintendent or District CMO in person/phone.',
  },
  {
    id: 'delhi-health',
    title: 'Delhi Department of Health & Family Welfare',
    authority: 'Government of NCT of Delhi',
    jurisdictionId: 'delhi',
    jurisdictionLabel: 'NCT of Delhi (State/UT)',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'facility_registry',
    careStages: ['routine_anc', 'high_risk_referral', 'delivery_registration', 'grievance_records'],
    sourceUrl: 'https://health.delhi.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official Delhi Health Dept URL via web search on 2026-12-30.',
    appointmentMethod:
      'State department directory linking to Delhi government hospitals; participating hospitals may also appear on ORS (ors.gov.in).',
    plainSummary:
      'Official directory entry point for Delhi government-run hospitals and public health notices.',
    accessibilityAndContactNote:
      'Separate from Municipal Corporation of Delhi (MCD), Cantonment, and Central Government (AIIMS/Safdarjung/RML) hospitals — verify which body owns your chosen hospital.',
    limitations:
      'Does not display live maternity OPD wait times or verified delivery-bed counts in this hub.',
    fallbackAdvice:
      'If a hospital page does not load or lacks maternity timings, call the hospital enquiry desk or check ORS (ors.gov.in) for participating hospitals.',
  },
  {
    id: 'maharashtra-arogya',
    title: 'Public Health Department, Government of Maharashtra',
    authority: 'Government of Maharashtra',
    jurisdictionId: 'maharashtra',
    jurisdictionLabel: 'Maharashtra (State)',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'facility_registry',
    careStages: ['routine_anc', 'high_risk_referral', 'delivery_registration', 'grievance_records'],
    sourceUrl: 'https://arogya.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official Maharashtra Public Health URL via web search on 2026-12-30.',
    appointmentMethod:
      'State health department portal covering district hospitals, women’s hospitals, CHCs, PHCs, and telemedicine integration links.',
    plainSummary:
      'Authoritative state entry point for public health programmes, facility notices, and maternal care updates in Maharashtra.',
    accessibilityAndContactNote:
      'Municipal corporation maternity homes (e.g., city ULBs) are often governed separately by the local municipal health department.',
    limitations:
      'Individual district women’s hospital OPD hours and FRU staffing are not verified in this hub.',
    fallbackAdvice:
      'Confirm maternity OPD days, referral slips, and ambulance access (102/108) with the District Hospital or Civil Surgeon office.',
  },
  {
    id: 'kerala-ehealth',
    title: 'eHealth Kerala — Public Hospital Online Appointments',
    authority: 'Government of Kerala — Department of Health & Family Welfare',
    jurisdictionId: 'kerala',
    jurisdictionLabel: 'Kerala (State)',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'appointment_portal',
    careStages: ['routine_anc', 'high_risk_referral', 'postnatal_newborn'],
    sourceUrl: 'https://ehealth.kerala.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official eHealth Kerala portal via web search on 2026-12-30.',
    appointmentMethod:
      'Online hospital registration and OPD appointment portal for integrated Kerala public health institutions.',
    plainSummary:
      'Supports advance OPD token booking at participating government hospitals and health centres in Kerala.',
    accessibilityAndContactNote:
      'Walk-in registration remains available for urgent needs and people unable to book online.',
    limitations:
      'Not every facility or specialist clinic may have online tokens enabled on a given day.',
    fallbackAdvice:
      'If a hospital is unavailable on eHealth Kerala, confirm directly at the hospital counter or check NHM Kerala guidance.',
  },
  {
    id: 'kerala-nhm',
    title: 'National Health Mission (NHM) Kerala — Arogyakeralam',
    authority: 'Government of Kerala — NHM',
    jurisdictionId: 'kerala',
    jurisdictionLabel: 'Kerala (State)',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'facility_registry',
    careStages: ['routine_anc', 'delivery_registration', 'postnatal_newborn', 'grievance_records'],
    sourceUrl: 'https://arogyakeralam.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official NHM Kerala portal via web search on 2026-12-30.',
    appointmentMethod: 'State NHM maternal-child programme notices, guidelines, and district contacts.',
    plainSummary:
      'Authoritative Kerala NHM portal complementing eHealth Kerala for maternal care initiatives.',
    accessibilityAndContactNote:
      'Check district-level contact pages published on the portal for updated office details.',
    limitations:
      'Does not publish live maternity bed availability inside this hub.',
    fallbackAdvice:
      'Contact the nearest public hospital or District Medical Officer (DMO) office when programme notices look outdated.',
  },
  {
    id: 'tamilnadu-picme',
    title: 'PICME — Tamil Nadu Maternal & Child Tracking Portal',
    authority: 'Department of Health and Family Welfare, Government of Tamil Nadu',
    jurisdictionId: 'tamil_nadu',
    jurisdictionLabel: 'Tamil Nadu (State)',
    hostType: 'gov_in',
    hostTypeLabel: 'Official .gov.in portal',
    channelType: 'entitlement_program',
    careStages: ['routine_anc', 'delivery_registration', 'postnatal_newborn'],
    sourceUrl: 'https://picme.tn.gov.in/',
    lastVerifiedDate: '2026-12-30',
    verificationBasis: 'Confirmed official Tamil Nadu PICME portal via web search on 2026-12-30.',
    appointmentMethod:
      'Pregnancy registration and RCH tracking portal linked to state maternal care programmes and public health facilities.',
    plainSummary:
      'Supports official pregnancy registration in Tamil Nadu; often coordinated through Village/Urban Health Nurses (VHN/UHN) or PHCs.',
    accessibilityAndContactNote:
      'Keep your registration/RCH ID private; do not enter it into Civic Help Setu.',
    limitations:
      'Separate from hospital OPD slot booking for tertiary medical colleges — confirm local appointment process directly.',
    fallbackAdvice:
      'If portal access fails, ask your local PHC, Urban Health Nurse, or e-Sevai centre to confirm registration status.',
  },
  {
    id: 'gap-other-states',
    title: 'Other States & UTs — Facility-Level Listings Not Yet Verified',
    authority: 'No verified facility record in this hub yet',
    jurisdictionId: 'other_state_unverified',
    jurisdictionLabel: 'Other States / Union Territories (Unverified Coverage)',
    hostType: 'unavailable',
    hostTypeLabel: 'No verified listing stored',
    channelType: 'unavailable_placeholder',
    careStages: [
      'routine_anc',
      'high_risk_referral',
      'delivery_registration',
      'postnatal_newborn',
      'grievance_records',
    ],
    sourceUrl: null,
    lastVerifiedDate: null,
    explicitStatus: 'unavailable',
    verificationBasis:
      'Intentionally left blank rather than inventing unverified state URLs, OPD schedules, or contact numbers.',
    appointmentMethod:
      'Use ORS (ors.gov.in) if your hospital participates, or verify via your State NHM / District Hospital / local ASHA or ANM.',
    plainSummary:
      'Facility-level maternity hospital listings, OPD hours, and local phone numbers for your State/UT have not yet been verified inside Civic Help Setu.',
    accessibilityAndContactNote:
      'For urgent or labour care, call 112 or 108 (or 102 where active). For non-emergency guidance, dial 104 if operating in your state or visit your nearest PHC / District Hospital.',
    limitations:
      'No facility address, doctor roster, fee waiver promise, or appointment slot is inferred here.',
    fallbackAdvice:
      'Verify your facility directly through the official State Health Department website ending in .gov.in/.nic.in, the District CMO office, or in person at the hospital enquiry desk.',
  },
  {
    id: 'gap-live-opd-slots',
    title: 'Live Maternity OPD Slots, Bed Counts & Doctor Rosters',
    authority: 'Live integration not connected',
    jurisdictionId: 'national',
    jurisdictionLabel: 'All Jurisdictions (Unavailable Live Feed)',
    hostType: 'unavailable',
    hostTypeLabel: 'Not connected — confirm directly',
    channelType: 'unavailable_placeholder',
    careStages: [
      'routine_anc',
      'high_risk_referral',
      'delivery_registration',
      'emergency_labour',
    ],
    sourceUrl: null,
    lastVerifiedDate: null,
    explicitStatus: 'unavailable',
    verificationBasis: 'Static informational hub with no live hospital HMIS feed.',
    appointmentMethod:
      'Check participating hospitals directly on ORS (ors.gov.in), eHealth Kerala, or the hospital registration counter.',
    plainSummary:
      'Real-time OPD slots, labour-room bed availability, blood-unit stock, and on-duty obstetrician rosters are unavailable here.',
    accessibilityAndContactNote:
      'Ask a caregiver or local health worker to confirm availability by phone before non-emergency travel.',
    limitations:
      'Never assume a hospital has an open bed, specialist, or blood bank based solely on a directory page.',
    fallbackAdvice:
      'Always call ahead for planned transfers, and for emergencies proceed immediately to the nearest public hospital or dial 112 / 108.',
  },
]);

export const REFERRAL_TIERS = Object.freeze([
  {
    level: 'Level 1',
    name: 'Community / Sub-Centre (Ayushman Arogya Mandir) & Primary Health Centre (PHC)',
    role: 'First point of contact for routine antenatal care (ANC), early pregnancy registration, basic screening, high-risk identification, and normal deliveries (at designated delivery points).',
    whenReferredUp:
      'Referred upward when specialist obstetric care, surgery, blood transfusion, NICU, or high-risk monitoring is required beyond primary-level capacity.',
    askBeforeLeaving: [
      'Ask for a written referral slip noting the reason for referral and any pre-referral medicines given.',
      'Ask the referring clinician/staff to call the receiving facility if it is an urgent transfer.',
      'Confirm transport arrangements (102/108 ambulance where active).',
    ],
  },
  {
    level: 'Level 2',
    name: 'Community Health Centre (CHC) / Sub-District Hospital / First Referral Unit (FRU)',
    role: 'Secondary emergency obstetric and newborn care hub. Under MoHFW standards, a functional FRU is designated to provide 24/7 Comprehensive Emergency Obstetric and Newborn Care (CEmONC) — nine signal functions including emergency C-section and blood transfusion.',
    whenReferredUp:
      'Referred onward to a District Hospital or Medical College if an FRU lacks an on-duty specialist/anaesthetist, blood stock, ICU/HDU, or advanced neonatal care (confirm current functional status directly).',
    askBeforeLeaving: [
      'Confirm whether the target CHC/SDH is actually functioning as a 24/7 FRU today (not just on paper).',
      'Carry antenatal records, lab reports, and the written referral slip from Level 1.',
      'Note the name/designation of the duty Medical Officer and time of referral on your own copy.',
    ],
  },
  {
    level: 'Level 3',
    name: 'District Hospital (DH) & Government Medical College / Tertiary Hospital',
    role: 'Higher-tier referral centres for complex high-risk pregnancies, specialist obstetrics, blood banks, intensive care, and specialised newborn care units (confirm exact services locally).',
    whenReferredUp:
      'If a tertiary hospital cannot admit due to capacity or sub-specialty limits, staff should arrange stabilization and a documented onward referral — do not leave without asking for a written transfer note.',
    askBeforeLeaving: [
      'Locate the maternity casualty/labour room entrance (separate from routine OPD outside clinic hours).',
      'Ask for written discharge/transfer summaries and keep copies of diagnostic reports.',
      'If asked to buy urgent supplies or pay unexpected fees, ask the hospital helpdesk/MS office for written clarification.',
    ],
  },
]);

export const FRU_SIGNAL_FUNCTIONS_REFERENCE = Object.freeze([
  'Parenteral antibiotics',
  'Uterotonic drugs (oxytocics)',
  'Parenteral anticonvulsants (for eclampsia management)',
  'Manual removal of placenta',
  'Removal of retained products of conception',
  'Assisted vaginal delivery',
  'Basic / emergency newborn care and resuscitation',
  'Emergency Caesarean section (C-section)',
  'Blood transfusion services',
]);

export const OWNERSHIP_CAVEATS = Object.freeze({
  all: 'Public maternity hospitals may be run by a State Health Department, a Municipal Corporation/ULB, or a Central/Autonomous body — confirm ownership before filing appointments or grievances.',
  national: 'Central / national schemes (JSSK, PMSMA, SUMAN, JSY) operate through state and local facilities. Check local implementation.',
  delhi: 'Delhi includes State-run hospitals, Municipal Corporation (MCD) hospitals, Cantonment facilities, and Central hospitals (e.g., AIIMS/Safdarjung). Appointments and escalation offices differ by ownership.',
  maharashtra: 'District/Women’s hospitals are overseen by the State Public Health Department (Civil Surgeon / CMO), while city maternity homes are often run by Municipal Corporations.',
  kerala: 'Many state facilities use eHealth Kerala; tertiary medical colleges and some special units follow separate clinic/referral rules.',
  tamil_nadu: 'Antenatal tracking commonly uses PICME through VHN/UHN/PHC; verify separate OPD booking requirements for medical colleges.',
  central_autonomous:
    'Central/autonomous hospitals (AIIMS, ESIC, CGHS, Railway) follow central ministry/board rules — escalate to the Hospital Medical Superintendent, parent Ministry/Board, or CPGRAMS, NOT the State CMO.',
  municipal_ulb:
    'Municipal Corporation / ULB maternity homes are managed by the city/local body Health Department. Confirm appointment desks and grievance officers with the local body office.',
  other_state_unverified:
    'Your State/UT facility directory is not yet verified in this hub. Use official .gov.in/.nic.in portals, your District CMO office, or ASHA/ANM workers directly.',
});

export const SOURCE_STATUS_MODES = Object.freeze([
  {
    id: 'not_checked',
    label: 'Not checked yet',
    tone: 'neutral',
    message:
      'Local note only — this app does not ping official websites live. Open the official .gov.in link directly and check the date on the page.',
  },
  {
    id: 'opened_ok',
    label: 'Official page opened and looked current',
    tone: 'ok',
    message:
      'Good practice: still confirm OPD timings, holidays, and whether a referral slip is needed before non-emergency travel.',
  },
  {
    id: 'outdated_notice',
    label: 'Page showed an outdated date / old circular',
    tone: 'warn',
    message:
      'Do not rely on outdated OPD hours or old camp dates. Call the facility enquiry desk, dial 104 (where active), or verify in person at the registration counter.',
  },
  {
    id: 'portal_unavailable',
    label: 'Portal failed to load / timed out / maintenance',
    tone: 'bad',
    message:
      'Do not delay care waiting for a website. Use walk-in OPD counters for non-urgent visits, contact your ASHA/ANM or District Hospital desk, or call 112 / 108 for emergencies.',
  },
  {
    id: 'no_facility_listing',
    label: 'My hospital or clinic is missing from the portal',
    tone: 'warn',
    message:
      'Many CHCs, PHCs, and municipal maternity homes are not listed on national booking portals. Check your State Health Department portal, District Hospital list, or local PHC counter.',
  },
]);

export const FALLBACK_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Treat emergencies immediately',
    detail:
      'If there is active labour or any danger sign, skip online portals completely — call 112 or 108 (or 102 where active) or go directly to the nearest public hospital casualty/labour room.',
  },
  {
    step: 2,
    title: 'Verify the official domain before trusting contact details',
    detail:
      'Check that web addresses end in .gov.in or .nic.in (or explicitly noted MoHFW technical institutions like nhsrcindia.org). Avoid paying fees on unofficial booking websites.',
  },
  {
    step: 3,
    title: 'Confirm directly at the local public-health layer',
    detail:
      'Ask your local ASHA/ANM worker, Sub-Centre / Ayushman Arogya Mandir, PHC, or Block Medical Officer which hospital currently holds maternity OPD days and functional 24/7 delivery care.',
  },
  {
    step: 4,
    title: 'Use District or Helpline fallback when a portal is down',
    detail:
      'Call 104 (where active in your state) or contact the District Hospital helpdesk / Civil Surgeon / CMO office. Municipal hospitals are handled by the city ULB Health Department.',
  },
  {
    step: 5,
    title: 'Request written referral or enquiry answers',
    detail:
      'If referred elsewhere or told a service is unavailable, politely ask for a written referral slip or date-stamped acknowledgement noting the time and reason (keep copies privately).',
  },
]);

export const APPOINTMENT_CHECKLIST = Object.freeze([
  {
    id: 'chk-emergency-plan',
    label: 'Saved 112 / 108 (and checked whether 102 operates in my district) for emergencies.',
    category: 'Safety first',
  },
  {
    id: 'chk-jurisdiction',
    label: 'Confirmed who runs the hospital (State, Municipal/ULB, or Central/Autonomous).',
    category: 'Facility verification',
  },
  {
    id: 'chk-official-url',
    label: 'Opened the official .gov.in / .nic.in source and checked its published date.',
    category: 'Facility verification',
  },
  {
    id: 'chk-opd-hours',
    label: 'Confirmed maternity / Obs & Gynae OPD days, holiday schedule, and walk-in counter rules directly.',
    category: 'Appointment prep',
  },
  {
    id: 'chk-referral-rule',
    label: 'Checked whether a referral slip from a PHC/CHC is required for specialist clinics.',
    category: 'Referral readiness',
  },
  {
    id: 'chk-fru-status',
    label: 'Confirmed current 24/7 delivery / C-section / blood-storage status directly (not assumed from an old page).',
    category: 'Referral readiness',
  },
  {
    id: 'chk-documents-offline',
    label: 'Kept existing antenatal card / lab reports packed offline for in-person visits (do not upload them here).',
    category: 'Privacy & records',
  },
  {
    id: 'chk-accessibility-support',
    label: 'Planned transport and a companion/caregiver if mobility, language, or hearing/speech support is helpful.',
    category: 'Accessibility',
  },
]);
