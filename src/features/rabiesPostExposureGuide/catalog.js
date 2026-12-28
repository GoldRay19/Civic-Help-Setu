/**
 * @file catalog.js
 * @description Safety-first, jurisdiction-aware catalog for the Rabies
 * Post-Exposure Public Health Referral and Vaccine Availability Guide (#7329).
 *
 * Content integrity rules:
 * - Every rule, fee note, schedule reference, and authority detail links to a
 *   verified official HTTPS .gov.in / .nic.in source already tracked in this
 *   repository with authority, sourceUrl, lastVerifiedAt, geography, ruleVersion,
 *   freshnessState, and dataKind.
 * - Never invent live vaccine (ARV/RIG) stock status, local clinic phone numbers,
 *   universal fees, or guaranteed outcomes.
 * - Clearly distinguish general public-health information from clinical advice
 *   and mark illustrative edge cases as `illustrative_demo`.
 */

export const GUIDE_META = Object.freeze({
  issueId: '7329',
  slug: 'rabies-post-exposure-referral-vaccine-guide',
  ruleVersion: 'NRCP-PEP-v2026.12',
  referenceDate: '2026-12-29',
  staleThresholdDays: 180,
  disclaimer:
    'Civic Help Setu is an independent informational platform only — not a government agency, hospital, medical practitioner, or emergency dispatch service. It does NOT diagnose bite severity, prescribe vaccines or immunoglobulin, show live ARV/RIG stock, submit grievances, or guarantee treatment availability or outcomes.',
  emergencyNotice:
    'Possible rabies exposure requires immediate medical assessment by a licensed clinician. If there is heavy bleeding, a bite to the face/head/neck, breathing difficulty, or severe trauma, call 112 (where active) or go to the nearest emergency hospital immediately.',
  dataMinimizationNotice:
    'Do not enter Aadhaar, PAN, Voter ID, Passport, ABHA/UHID/OPD/MLC numbers, phone numbers, emails, OTP/PIN/passwords, bank/UPI/IFSC/card details, prescription IDs, or patient/doctor/guardian names. File uploads are disabled.',
  liveStockNotice:
    'Live vaccine (ARV) and immunoglobulin (RIG) stock levels are NOT integrated into Civic Help Setu. Always confirm stock and anti-rabies clinic hours directly at the public facility.',
});

export const TIER_OPTIONS = Object.freeze([
  {
    id: 'central',
    label: 'National / Central (MoHFW / NCDC / NRCP)',
    shortLabel: 'National',
    description:
      'National rabies prevention guidelines, Emergency Response Support System (112), ORS public hospital listing, DVDMS programme overview, and central grievance links.',
  },
  {
    id: 'state',
    label: 'State / UT Health Department & NHM Society',
    shortLabel: 'State / UT',
    description:
      'State-specific anti-rabies clinic circulars, free-drug/vaccine procurement policy, State NHM grievance portals, and regional referral directories.',
  },
  {
    id: 'district',
    label: 'District Hospital / CMO / Civil Surgeon',
    shortLabel: 'District',
    description:
      'Primary referral point for Anti-Rabies Vaccine (ARV) and Rabies Immunoglobulin (RIG) evaluation, written stock-out slips, and district-level escalation.',
  },
  {
    id: 'local_body',
    label: 'CHC / PHC / Urban PHC & Municipal Boundary',
    shortLabel: 'Local Facility',
    description:
      'First-contact public clinics for initial wound washing, assessment, and referral; note that stray-animal control belongs to the local municipal body, separate from human medical care.',
  },
]);

export const CARE_PATHWAYS = Object.freeze([
  {
    id: 'urgent_exposure',
    label: 'Urgent Exposure — Immediate Care Pathway',
    shortLabel: 'Urgent Care',
    sourceRefId: 'rab-nat-ncdc-nrcp',
    summary:
      'Immediate wound care signposting, emergency red flags, and directing the person to the nearest licensed clinician or public emergency department.',
  },
  {
    id: 'facility_discovery',
    label: 'Public Facility Discovery & Pre-Visit Checks',
    shortLabel: 'Find Facility',
    sourceRefId: 'rab-nat-ors',
    summary:
      'How to identify participating government hospitals, CHCs, and PHCs and verify ARV/RIG availability directly without relying on unverified cached stock claims.',
  },
  {
    id: 'arv_rig_unavailable',
    label: 'Vaccine (ARV) or RIG Unavailable — Escalation',
    shortLabel: 'Stock Unavailable',
    sourceRefId: 'rab-nat-mera-aspataal',
    summary:
      'Safe escalation steps when a public clinic reports ARV or RIG unavailable, closed hours, or unclear referral instructions.',
  },
  {
    id: 'follow_up_doses',
    label: 'Follow-Up Doses & Missed-Dose Recovery',
    shortLabel: 'Follow-Up',
    sourceRefId: 'rab-nat-ncdc-nrcp',
    summary:
      'Checklist for carrying your clinician-issued ARV card, tracking non-binding reminder prompts, and confirming next steps if a dose date is delayed or facility changes.',
  },
]);

export const EXPOSURE_CONTEXTS = Object.freeze([
  {
    id: 'unsure_exposure',
    label: 'Unsure / Needs Clinician Assessment',
    urgencyLevel: 'urgent_assessment',
    pepGuidance:
      'Seek prompt evaluation at a public hospital or licensed clinic. Do not self-classify exposure as safe when unsure.',
    rigNote:
      'Only the examining clinician determines whether Anti-Rabies Vaccine (ARV) and/or Rabies Immunoglobulin (RIG) is indicated.',
    woundCareNote:
      'If skin may have been broken or saliva touched broken skin or mucous membranes, general guidance advises gentle washing with soap and running water for at least 15 minutes right away and proceeding to medical care.',
    clinicalBoundary: true,
    sourceRefId: 'rab-nat-ncdc-nrcp',
  },
  {
    id: 'category_i',
    label: 'Category I reference (Touching / licks on intact skin)',
    urgencyLevel: 'verify_with_clinician',
    pepGuidance:
      'WHO/NRCP general guidance describes intact-skin contact without mucous membrane exposure as Category I (usually wash with soap and water). Confirm with a clinician if there is any doubt about tiny scratches or broken skin.',
    rigNote: 'RIG is generally not indicated for confirmed intact-skin contact.',
    woundCareNote: 'Wash exposed intact skin thoroughly with soap and running water.',
    clinicalBoundary: true,
    sourceRefId: 'rab-nat-ncdc-nrcp',
  },
  {
    id: 'category_ii',
    label: 'Category II reference (Minor scratch/abrasion without bleeding)',
    urgencyLevel: 'prompt_medical_care',
    pepGuidance:
      'General WHO/NRCP guidance flags minor scratches or nibbling of uncovered skin without bleeding as requiring prompt medical evaluation for Anti-Rabies Vaccine (ARV).',
    rigNote:
      'RIG is typically not indicated unless the clinician identifies special risk factors (such as immunocompromise).',
    woundCareNote:
      'Wash gently with soap and running water for at least 15 minutes, apply an antiseptic as advised by clinicians, and go promptly to a health facility.',
    clinicalBoundary: true,
    sourceRefId: 'rab-nat-ncdc-nrcp',
  },
  {
    id: 'category_iii',
    label: 'Category III reference (Bleeding bite, mucous membrane, deep scratch, bat)',
    urgencyLevel: 'immediate_emergency',
    pepGuidance:
      'General WHO/NRCP guidance treats bleeding bites/scratches, licks on broken skin, mucous-membrane saliva contamination, or bat exposure as severe — requiring IMMEDIATE medical evaluation for both ARV and RIG.',
    rigNote:
      'Ask the emergency/casualty doctor about Rabies Immunoglobulin (RIG) availability immediately; if unavailable at that clinic, request an urgent written referral to a higher public hospital.',
    woundCareNote:
      'Begin thorough gentle washing with soap and running water for at least 15 minutes immediately (do not seal or pack wounds tightly before medical evaluation) and seek emergency care without delay.',
    clinicalBoundary: true,
    sourceRefId: 'rab-nat-ncdc-nrcp',
  },
]);

export const REGIMEN_REFERENCES = Object.freeze([
  {
    id: 'clinician_decided',
    label: 'Clinician-prescribed schedule (default — follow ARV card)',
    routeNote: 'Follow the exact route and dates written by your treating doctor.',
    dayOffsets: [],
    note: 'Civic Help Setu does not prescribe a dosing regimen.',
  },
  {
    id: 'essen_im',
    label: 'Essen Intramuscular (IM) reference — 5 visits',
    routeNote: 'Standard IM reference listed in NRCP/WHO guidance (Days 0, 3, 7, 14, 28).',
    dayOffsets: [0, 3, 7, 14, 28],
    note: 'Non-binding educational prompt only. Actual dose dates depend on your clinician’s written card and prior vaccination status.',
  },
  {
    id: 'trc_id',
    label: 'Thai Red Cross Intradermal (ID) reference — 4 visits',
    routeNote: 'Dose-sparing ID reference used in many Indian public clinics (Days 0, 3, 7, 28).',
    dayOffsets: [0, 3, 7, 28],
    note: 'Non-binding educational prompt only. Do not switch routes without a doctor’s written direction.',
  },
  {
    id: 'zagreb_im',
    label: 'Zagreb Intramuscular (IM 2-1-1) reference — 3 visits',
    routeNote: 'Accelerated IM reference listed in WHO/NRCP guidance (Days 0, 7, 21).',
    dayOffsets: [0, 7, 21],
    note: 'Non-binding educational prompt only. Verify clinic availability of the prescribed regimen.',
  },
]);

export const FACILITY_TIERS = Object.freeze([
  {
    id: 'medical_college',
    name: 'Government Medical College / Tertiary Hospital',
    typicalCapability: 'Usually highest likelihood of 24×7 emergency casualty, ARV, and RIG access (verify on arrival/call).',
    liveStockStatus: 'unavailable',
    preVisitQuestion: 'Confirm emergency casualty desk location and whether HRIG/ERIG is stocked today.',
  },
  {
    id: 'district_hospital',
    name: 'District Hospital / Sub-District Hospital (SDH)',
    typicalCapability: 'Primary public Anti-Rabies Clinic (ARC) hub for most districts; RIG availability varies by supply cycle.',
    liveStockStatus: 'unavailable',
    preVisitQuestion: 'Ask for Anti-Rabies Clinic OPD hours and off-hours emergency backup for Day 0.',
  },
  {
    id: 'chc',
    name: 'Community Health Centre (CHC)',
    typicalCapability: 'Common first-contact public facility for wound care and ARV where stocked; RIG often requires referral to District Hospital.',
    liveStockStatus: 'unavailable',
    preVisitQuestion: 'Confirm whether ARV is stocked today and which higher hospital handles RIG referrals.',
  },
  {
    id: 'phc_uphc',
    name: 'Primary Health Centre (PHC) / Urban PHC (UPHC)',
    typicalCapability: 'May provide initial wound washing and basic triage; ARV/RIG schedules and hours vary widely by State and block.',
    liveStockStatus: 'unavailable',
    preVisitQuestion: 'Verify if bite-care OPD runs daily or on specific days, and get written referral if ARV is out of stock.',
  },
]);

export const URGENT_FIRST_STEPS = Object.freeze([
  {
    id: 'step-1-safety',
    order: 1,
    kind: 'general_guidance',
    title: 'Move to safety and check for emergency red flags',
    detail:
      'Step away from the animal. Do not chase, catch, or harm it. Call 112 (or local emergency ambulance where active) immediately for heavy bleeding, bites to face/head/neck, breathing trouble, fainting, or severe trauma.',
    sourceRefId: 'rab-nat-erss-112',
  },
  {
    id: 'step-2-wash',
    order: 2,
    kind: 'general_guidance',
    title: 'Start thorough wound washing right away',
    detail:
      'General WHO/NRCP public-health guidance advises washing bite or scratch wounds gently with soap and running water for at least 15 minutes as soon as possible. Do not apply home irritants such as chili, oil, or mud.',
    sourceRefId: 'rab-nat-ncdc-nrcp',
  },
  {
    id: 'step-3-assess',
    order: 3,
    kind: 'official_referral',
    title: 'Go immediately to a public hospital or licensed clinician',
    detail:
      'Do not wait for online portal booking or symptom onset. Only a qualified clinician decides exposure category, tetanus protection, wound management, Anti-Rabies Vaccine (ARV), and Rabies Immunoglobulin (RIG).',
    sourceRefId: 'rab-nat-ors',
  },
  {
    id: 'step-4-stockout',
    order: 4,
    kind: 'official_referral',
    title: 'If ARV or RIG is unavailable, ask for a written referral immediately',
    detail:
      'Politely ask the duty doctor or Medical Superintendent desk for a written non-availability / referral slip naming the nearest higher public hospital (District Hospital / Medical College) that may hold stock. Do not delay Day 0 care waiting for administrative replies.',
    sourceRefId: 'rab-nat-mera-aspataal',
  },
  {
    id: 'step-5-record',
    order: 5,
    kind: 'general_guidance',
    title: 'Keep your clinician-issued ARV card safe',
    detail:
      'Ensure every dose date, vaccine batch/route note, and next visit date is recorded on the hospital ARV card. Keep private IDs and medical records out of public websites and unencrypted chats.',
    sourceRefId: null,
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_central',
    name: 'All India / Central Reference (MoHFW / NCDC / NRCP)',
    authority: 'Ministry of Health & Family Welfare (MoHFW) & NCDC (NRCP)',
    primarySourceId: 'rab-nat-ncdc-nrcp',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'National public-health policy promotes free/subsidised PEP at government facilities, but actual charges or stock policies vary by State/UT. Confirm directly at the hospital counter.',
    deadlineNote:
      'No administrative deadline replaces urgent clinical timing — seek medical evaluation immediately after possible exposure. Follow clinician-prescribed dose dates.',
    liveStockNote:
      'No live national public API for clinic-level ARV/RIG stock is integrated. DVDMS is an internal government supply portal.',
    boundaryNote:
      'Human bite care is managed by Health Departments; stray-animal sterilisation/vaccination concerns are handled separately by local municipal bodies.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-11-20',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    authority: 'Public Health Department, Government of Maharashtra & NHM Maharashtra',
    primarySourceId: 'rab-state-mh-arogya',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-state-mh-grievance',
    feePolicyNote:
      'Verify current State free-medicine / user-charge exemptions directly on arogya.maharashtra.gov.in or at the District Hospital OPD desk.',
    deadlineNote:
      'No verified static SLA is published here for ARV restocking. Request an immediate written referral to a District Hospital or Government Medical College if Day 0 stock is absent.',
    liveStockNote:
      'District/CHC daily ARV & RIG stock is unavailable in this guide — confirm directly with the facility.',
    boundaryNote:
      'Municipal corporations (urban) and Zilla Parishad / DHS facilities (rural) coordinate separately; human care must not wait for municipal action.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-11-18',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    authority: 'Department of Health and Family Welfare, Government of Karnataka',
    primarySourceId: 'rab-state-ka-arogya',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'Check current State public-hospital fee/exemption notices directly on arogya.karnataka.gov.in or with the treating facility.',
    deadlineNote:
      'Seek immediate clinical evaluation. Escalate same-day to the Medical Superintendent or District Health Officer (DHO) desk if ARV/RIG is unavailable.',
    liveStockNote:
      'Live vaccine/RIG stock per taluk or district hospital is not integrated.',
    boundaryNote:
      'Local urban/rural body animal-control desks are separate from Health Department clinics.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-11-12',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    authority: 'Health and Family Welfare Department, Government of Tamil Nadu',
    primarySourceId: 'rab-state-tn-health',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'Confirm current public-facility fee policy directly on tnhealth.tn.gov.in or at the Government Hospital / PHC counter.',
    deadlineNote:
      'Day 0 care should not wait for administrative turnaround; obtain an immediate referral slip if a local centre lacks RIG.',
    liveStockNote:
      'No live clinic-level ARV/RIG availability feed is connected.',
    boundaryNote:
      'Confirm whether the hospital follows intradermal (ID) or intramuscular (IM) clinic days before travelling for follow-up doses.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-11-10',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    authority: 'Health & Family Welfare Department, Government of Odisha',
    primarySourceId: 'rab-state-od-health',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'Verify current State public-hospital fee/free-drug policy on health.odisha.gov.in or with the facility.',
    deadlineNote:
      'Immediate medical assessment applies; escalate stock-outs to the CDMO/District Hospital duty desk.',
    liveStockNote: 'Live ARV/RIG stock is unavailable in this static guide.',
    boundaryNote:
      'Confirm CHC/PHC vs. District Hospital RIG availability directly before traveling for non-emergency follow-up doses.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-11-05',
  },
  {
    id: 'west_bengal',
    name: 'West Bengal',
    authority: 'Department of Health & Family Welfare, Government of West Bengal',
    primarySourceId: 'rab-state-wb-health',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'Verify current State public-hospital fee and free-drug circulars directly on wbhealth.gov.in.',
    deadlineNote:
      'Seek immediate medical care at the nearest emergency hospital; no static SLA replaces Day 0 assessment.',
    liveStockNote: 'No live public stock integration is available.',
    boundaryNote:
      'Rural blocks, municipal clinics, and Medical Colleges operate distinct referral routes.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-10-28',
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi [OUTDATED CHECK]',
    authority: 'Health & Family Welfare Department, Government of NCT of Delhi',
    primarySourceId: 'rab-state-dl-health',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'Verification date is older than 180 days. Confirm current hospital fee/free-vaccine rules directly at health.delhi.gov.in or the hospital counter.',
    deadlineNote:
      'Record is flagged [OUTDATED]; verify current anti-rabies clinic days and emergency timings directly before non-emergency visits.',
    liveStockNote:
      'Live stock across State, Municipal (MCD), and Central hospitals in Delhi is not integrated.',
    boundaryNote:
      'Multiple authorities operate public hospitals in Delhi (GNCTD, Central Government, Municipal bodies); policies and OPD days can differ.',
    freshnessState: 'outdated',
    lastVerifiedAt: '2026-04-15',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh [CONFLICT]',
    authority: 'Department of Medical Health & Family Welfare, Government of Uttar Pradesh',
    primarySourceId: 'rab-state-up-health',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-mera-aspataal',
    feePolicyNote:
      'Conflicting notices have been reported regarding OPD user-charge receipts and clinic days across districts. Verify directly on uphealth.up.gov.in and at the hospital counter.',
    deadlineNote:
      'Flagged [CONFLICT]: do not rely on third-party blogs for CHC/PHC anti-rabies clinic schedules or Day 0 timings.',
    liveStockNote:
      'No verified live district-level ARV/RIG stock source is integrated.',
    boundaryNote:
      'Confirm whether the specific District Hospital operates separate emergency Day 0 vs. follow-up OPD counters.',
    freshnessState: 'conflicting',
    lastVerifiedAt: '2026-10-12',
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory [INCOMPLETE]',
    authority: 'Respective State / UT Health & Family Welfare Department (Unverified Locally)',
    primarySourceId: 'rab-nat-india-portal',
    facilityDirectorySourceId: 'rab-nat-ors',
    grievanceSourceId: 'rab-nat-pgportal',
    feePolicyNote:
      'State-specific fee policy and free-vaccine circulars are not yet catalogued here ([INCOMPLETE]). Check your State/UT official .gov.in/.nic.in health portal directly.',
    deadlineNote:
      'Seek immediate medical assessment regardless of missing State metadata in this guide.',
    liveStockNote:
      'No State-specific live ARV/RIG stock source is populated for this selection.',
    boundaryNote:
      'Do not assume another State’s clinic days, helpline numbers, or fee exemptions apply in your jurisdiction.',
    freshnessState: 'incomplete',
    lastVerifiedAt: '2026-11-01',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'rab-nat-ncdc-nrcp',
    title: 'National Rabies Control Programme (NRCP) — NCDC',
    authority: 'National Centre for Disease Control (NCDC), MoHFW',
    sourceUrl: 'https://ncdc.mohfw.gov.in/',
    lastVerifiedAt: '2026-11-20',
    geography: 'India (National Programme Guidance)',
    ruleVersion: 'NRCP-2026.11',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Authoritative national hub for rabies prevention frameworks and clinical PEP programme guidance.',
    limitation: 'Guides clinicians and States; does not publish live facility stock or individual patient advice.',
  },
  {
    id: 'rab-nat-mohfw',
    title: 'Ministry of Health and Family Welfare (MoHFW)',
    authority: 'Ministry of Health and Family Welfare, Government of India',
    sourceUrl: 'https://mohfw.gov.in/',
    lastVerifiedAt: '2026-11-15',
    geography: 'India (All States & UTs)',
    ruleVersion: 'MoHFW-2026.11',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Central ministry portal linking national health advisories, disease-control programmes, and State/UT departments.',
    limitation: 'Does not provide clinic-level ARV/RIG availability or emergency dispatch.',
  },
  {
    id: 'rab-nat-erss-112',
    title: 'Emergency Response Support System (ERSS — 112)',
    authority: 'Ministry of Home Affairs, Government of India',
    sourceUrl: 'https://112.gov.in/',
    lastVerifiedAt: '2026-11-10',
    geography: 'India (Participating States/UTs)',
    ruleVersion: 'ERSS-2026.11',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Unified emergency portal for urgent medical, police, or fire distress calls across participating States/UTs.',
    limitation: 'Civic Help Setu cannot place calls, dispatch ambulances, or confirm response times.',
  },
  {
    id: 'rab-nat-ors',
    title: 'Online Registration System (ORS) — Public Hospital Directory',
    authority: 'National Informatics Centre (NIC) / MoHFW',
    sourceUrl: 'https://ors.gov.in/',
    lastVerifiedAt: '2026-11-01',
    geography: 'Participating Government Hospitals (India)',
    ruleVersion: 'ORS-2026.11',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Directory of participating government hospitals for outpatient information and registration where supported.',
    limitation: 'Not all district hospitals, CHCs, or PHCs participate; never delay urgent bite care for online booking.',
  },
  {
    id: 'rab-nat-nhm',
    title: 'National Health Mission (NHM) Portal',
    authority: 'National Health Mission, MoHFW',
    sourceUrl: 'https://nhm.gov.in/',
    lastVerifiedAt: '2025-12-10',
    geography: 'India (Union Framework via States/UTs)',
    ruleVersion: 'NHM-2025.12',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'National framework for primary and secondary public health infrastructure (PHC/CHC/District Hospital).',
    limitation: 'Last verified >180 days ago (auto-promoted to [OUTDATED]); confirm current State NHM circulars separately.',
  },
  {
    id: 'rab-nat-dvdms',
    title: 'DVDMS — Drugs & Vaccine Distribution Management System',
    authority: 'Ministry of Health and Family Welfare, Government of India',
    sourceUrl: 'https://dvdms.mohfw.gov.in/',
    lastVerifiedAt: '2026-10-25',
    geography: 'India (Internal Supply Portal)',
    ruleVersion: 'DVDMS-2026.10',
    tier: 'central',
    freshnessState: 'unavailable',
    dataKind: 'official_reference',
    summary: 'Official supply-chain system used by public health agencies to manage medicine/vaccine logistics.',
    limitation: 'NOT a public live clinic stock API. Live ARV/RIG stock status is [UNAVAILABLE] inside Civic Help Setu.',
  },
  {
    id: 'rab-nat-idsp',
    title: 'Integrated Disease Surveillance Programme (IDSP)',
    authority: 'NCDC / MoHFW, Government of India',
    sourceUrl: 'https://idsp.mohfw.gov.in/',
    lastVerifiedAt: '2026-10-18',
    geography: 'India (Surveillance Network)',
    ruleVersion: 'IDSP-2026.10',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official disease surveillance programme portal covering public-health reporting frameworks.',
    limitation: 'Surveillance reporting portal — not a patient triage, referral, or clinic stock service.',
  },
  {
    id: 'rab-nat-mera-aspataal',
    title: 'Mera Aspataal — Public Hospital Patient Feedback',
    authority: 'Ministry of Health and Family Welfare, Government of India',
    sourceUrl: 'https://meraaspataal.mohfw.gov.in/',
    lastVerifiedAt: '2026-11-15',
    geography: 'Participating Public Hospitals (India)',
    ruleVersion: 'MA-2026.11',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official feedback portal for participating government hospitals (useful after recording a service gap or stock-out).',
    limitation: 'Feedback does not replace immediate emergency referral or live medical care.',
  },
  {
    id: 'rab-nat-pgportal',
    title: 'CPGRAMS — Centralised Public Grievance Redress System',
    authority: 'DARPG, Government of India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-11-08',
    geography: 'India (Union Grievance Scope)',
    ruleVersion: 'CPGRAMS-2026.11',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Union public grievance portal for unresolved complaints involving covered central/state escalation channels.',
    limitation: 'Scope caveat: health delivery is largely a State subject; use State health/CMO channels first for urgent care issues.',
  },
  {
    id: 'rab-nat-india-portal',
    title: 'National Portal of India — State & UT Directory',
    authority: 'National Informatics Centre (NIC), Government of India',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-11-01',
    geography: 'India (All States & UTs)',
    ruleVersion: 'NPI-2026.11',
    tier: 'central',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    summary: 'Official gateway to locate your State or UT’s genuine .gov.in/.nic.in Health Department portal.',
    limitation: 'General directory link; State-specific bite-care circulars are not yet individually catalogued for unmapped States.',
  },
  {
    id: 'rab-state-mh-arogya',
    title: 'Maharashtra Public Health Department Portal',
    authority: 'Public Health Department, Government of Maharashtra',
    sourceUrl: 'https://arogya.maharashtra.gov.in/',
    lastVerifiedAt: '2026-11-18',
    geography: 'Maharashtra',
    ruleVersion: 'MH-PHD-2026.11',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Maharashtra Health Department portal for public hospital programmes and notices.',
    limitation: 'Confirm daily district ARV/RIG stock and clinic hours directly at the hospital.',
  },
  {
    id: 'rab-state-mh-grievance',
    title: 'NHM Maharashtra Grievance Redressal',
    authority: 'National Health Mission, Maharashtra',
    sourceUrl: 'https://nhm.maharashtra.gov.in/en/grievance-redressal/',
    lastVerifiedAt: '2026-11-18',
    geography: 'Maharashtra',
    ruleVersion: 'MH-NHM-2026.11',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official State NHM grievance escalation information page for public health service issues.',
    limitation: 'Escalation does not replace urgent same-day hospital referral for Day 0 exposure.',
  },
  {
    id: 'rab-state-ka-arogya',
    title: 'Karnataka Health & Family Welfare Portal',
    authority: 'Department of Health & Family Welfare, Government of Karnataka',
    sourceUrl: 'https://arogya.karnataka.gov.in/',
    lastVerifiedAt: '2026-11-12',
    geography: 'Karnataka',
    ruleVersion: 'KA-HFW-2026.11',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Karnataka Health Department portal for public hospital schemes and department circulars.',
    limitation: 'Does not supply live ARV/RIG stock feeds to this guide.',
  },
  {
    id: 'rab-state-tn-health',
    title: 'Tamil Nadu Health & Family Welfare Portal',
    authority: 'Health & Family Welfare Department, Government of Tamil Nadu',
    sourceUrl: 'https://tnhealth.tn.gov.in/',
    lastVerifiedAt: '2026-11-10',
    geography: 'Tamil Nadu',
    ruleVersion: 'TN-HFW-2026.11',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Tamil Nadu Health Department portal covering public hospitals and medical services.',
    limitation: 'Confirm local intradermal/intramuscular clinic schedule directly at the facility.',
  },
  {
    id: 'rab-state-od-health',
    title: 'Odisha Health & Family Welfare Portal',
    authority: 'Health & Family Welfare Department, Government of Odisha',
    sourceUrl: 'https://health.odisha.gov.in/',
    lastVerifiedAt: '2026-11-05',
    geography: 'Odisha',
    ruleVersion: 'OD-HFW-2026.11',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official Odisha Health Department portal for State health services and district administration links.',
    limitation: 'Live CHC/PHC stock and timings are not integrated.',
  },
  {
    id: 'rab-state-wb-health',
    title: 'West Bengal Health & Family Welfare Portal',
    authority: 'Department of Health & Family Welfare, Government of West Bengal',
    sourceUrl: 'https://www.wbhealth.gov.in/',
    lastVerifiedAt: '2026-10-28',
    geography: 'West Bengal',
    ruleVersion: 'WB-HFW-2026.10',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    summary: 'Official West Bengal Health Department portal for government hospital and public-health notices.',
    limitation: 'Live facility-level stock status is unavailable here.',
  },
  {
    id: 'rab-state-dl-health',
    title: 'Delhi Health & Family Welfare Portal',
    authority: 'Department of Health & Family Welfare, GNCTD',
    sourceUrl: 'https://health.delhi.gov.in/',
    lastVerifiedAt: '2026-04-15',
    geography: 'NCT of Delhi',
    ruleVersion: 'DL-HFW-2026.04',
    tier: 'state',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    summary: 'Official Delhi Health Department portal (flagged [OUTDATED] — requires re-verification >180 days).',
    limitation: 'Check hospital jurisdiction (GNCTD vs. Central vs. MCD) directly before travelling for follow-up doses.',
  },
  {
    id: 'rab-state-up-health',
    title: 'Uttar Pradesh Medical Health & Family Welfare Portal',
    authority: 'Department of Medical Health & Family Welfare, Government of Uttar Pradesh',
    sourceUrl: 'https://uphealth.up.gov.in/',
    lastVerifiedAt: '2026-10-12',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-HFW-2026.10',
    tier: 'state',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    summary: 'Official UP Health Department portal. Flagged [CONFLICT] due to varying district-level notices on clinic hours and OPD fees.',
    limitation: 'Always confirm current OPD days, emergency Day 0 access, and fee rules directly at the facility.',
  },
  {
    id: 'rab-demo-stockout-scenario',
    title: 'Illustrative Scenario: Local CHC Out of RIG on Day 0',
    authority: 'Civic Help Setu (Synthetic Training Example)',
    sourceUrl: 'https://ncdc.mohfw.gov.in/',
    lastVerifiedAt: '2026-12-29',
    geography: 'Illustrative — Not a Real Facility',
    ruleVersion: 'DEMO-v1',
    tier: 'district',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    summary: 'Example workflow showing what to ask when a rural/urban CHC has ARV but lacks RIG: request an immediate written referral to the District Hospital or Medical College, and log only non-sensitive dates.',
    limitation: 'Synthetic illustrative example only — does NOT describe any real hospital, stock-out, or official notice.',
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc-wound-wash',
    label: 'First aid started: gentle soap & running water wash noted (≥15 min guidance)',
    required: true,
    pathways: ['urgent_exposure', 'facility_discovery', 'arv_rig_unavailable', 'follow_up_doses'],
    hint: 'Do not delay emergency medical care while gathering paperwork.',
  },
  {
    id: 'doc-exposure-notes',
    label: 'Basic exposure context ready (approximate date/time, animal type, general area)',
    required: true,
    pathways: ['urgent_exposure', 'facility_discovery', 'arv_rig_unavailable'],
    hint: 'Keep notes non-sensitive; no full home address or ID numbers needed here.',
  },
  {
    id: 'doc-prior-arv',
    label: 'Previous rabies vaccination record / ARV card (if any prior doses exist)',
    required: false,
    pathways: ['urgent_exposure', 'follow_up_doses'],
    hint: 'Helps the treating doctor decide whether a shorter booster schedule applies.',
  },
  {
    id: 'doc-allergies-meds',
    label: 'Current medicines, allergies, or immunocompromised status note (tell doctor directly)',
    required: false,
    pathways: ['urgent_exposure', 'follow_up_doses'],
    hint: 'Share directly with the clinician — DO NOT type medical details into this website.',
  },
  {
    id: 'doc-tetanus-note',
    label: 'Approximate last tetanus shot date (if known — tell doctor directly)',
    required: false,
    pathways: ['urgent_exposure'],
    hint: 'Only the clinician decides whether tetanus prophylaxis is also required.',
  },
  {
    id: 'doc-id-optional',
    label: 'Basic identity/registration card to show at hospital counter (never delay emergency care)',
    required: false,
    pathways: ['facility_discovery', 'follow_up_doses'],
    hint: 'Show directly at the facility only when required; never upload IDs to Civic Help Setu.',
  },
  {
    id: 'doc-arv-card-issued',
    label: 'Clinician-issued hospital OPD slip & ARV card collected with Day 0 date and next dose date',
    required: true,
    pathways: ['urgent_exposure', 'follow_up_doses'],
    hint: 'Ask the nurse/doctor to write the route (ID or IM) and exact next appointment date.',
  },
  {
    id: 'doc-written-referral',
    label: 'Written non-availability / referral slip requested (if ARV or RIG was out of stock)',
    required: true,
    pathways: ['arv_rig_unavailable'],
    hint: 'Carry this slip to the referred District Hospital or Medical College to avoid repeat delays.',
  },
  {
    id: 'doc-stockout-note',
    label: 'Non-sensitive facility log: clinic name, date/time visited, desk contacted, and reason given',
    required: false,
    pathways: ['arv_rig_unavailable'],
    hint: 'Useful if you later submit feedback via Mera Aspataal or the State NHM grievance portal.',
  },
  {
    id: 'doc-receipt-check',
    label: 'Official printed receipt collected if any counter fee was charged',
    required: false,
    pathways: ['facility_discovery', 'arv_rig_unavailable', 'follow_up_doses'],
    hint: 'Verify whether fee exemptions apply under your State/UT public health rules.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    level: 1,
    authority: 'Emergency / Casualty Desk & Duty Medical Officer',
    action:
      'Immediately alert the duty doctor if Day 0 ARV or RIG is unavailable or a bleeding/high-risk bite is waiting. Do not leave without clear clinical advice on where to go right away.',
    expectedOutcome: 'Immediate triage, wound care, and verbal/written direction to a stocked public hospital.',
    sourceRefId: 'rab-nat-ncdc-nrcp',
  },
  {
    level: 2,
    authority: 'Medical Superintendent / Chief Medical Officer (CMO) / Civil Surgeon',
    action:
      'Request a written non-availability or referral slip naming the nearest higher public hospital (District Hospital / Medical College) holding ARV/RIG.',
    expectedOutcome: 'Documented referral trail and same-day transfer guidance (still prioritize immediate care at an alternate hospital if delayed).',
    sourceRefId: 'rab-nat-ors',
  },
  {
    level: 3,
    authority: 'State / UT Health Department or NHM Grievance Cell',
    action:
      'After securing urgent medical care, report repeated stock-outs, unannounced clinic closures, or improper charges using your State/UT official .gov.in portal.',
    expectedOutcome: 'Service-level inquiry and supply accountability review by the State health authority.',
    sourceRefId: 'rab-nat-nhm',
  },
  {
    level: 4,
    authority: 'Mera Aspataal (MoHFW) / CPGRAMS (Scope Caveat)',
    action:
      'Log service-quality feedback for participating hospitals on Mera Aspataal. For unresolved escalations beyond local response, review CPGRAMS scope before filing.',
    expectedOutcome: 'Tracked feedback reference (note: NOT an emergency dispatch or guaranteed clinical remedy).',
    sourceRefId: 'rab-nat-mera-aspataal',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated .gov.in / .nic.in portal link' },
  { id: 'authority_change', label: 'Hospital/Health authority routing or tier change' },
  { id: 'stock_claim_issue', label: 'Misleading or stale availability / clinic-hour note' },
  { id: 'conflicting_guidance', label: 'Conflicting State vs. District policy or fee notice' },
  { id: 'accessibility_issue', label: 'Accessibility or plain-language barrier' },
  { id: 'privacy_concern', label: 'Privacy or data-minimization concern' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'ARV (Anti-Rabies Vaccine)',
    definition:
      'Vaccine administered after possible rabies exposure to stimulate the body’s immune protection. Only a clinician decides the schedule.',
  },
  {
    term: 'RIG (Rabies Immunoglobulin — HRIG / ERIG)',
    definition:
      'Ready-made antibodies infiltrated into/around severe (Category III) wounds for immediate protection before the vaccine takes effect. HRIG is human-derived; ERIG is equine-derived.',
  },
  {
    term: 'PEP (Post-Exposure Prophylaxis)',
    definition:
      'Complete urgent prevention protocol after possible exposure: thorough wound washing, Anti-Rabies Vaccine (ARV), and Rabies Immunoglobulin (RIG) when indicated by a clinician.',
  },
  {
    term: 'ID vs. IM Route',
    definition:
      'Intradermal (ID) is injected into the upper skin layer (common dose-sparing method in Indian public clinics); Intramuscular (IM) is injected into the muscle (deltoid or thigh). Never switch without clinician direction.',
  },
  {
    term: 'NRCP (National Rabies Control Programme)',
    definition:
      'National public-health programme coordinated by NCDC under MoHFW that issues technical rabies prevention guidelines for India.',
  },
  {
    term: 'ORS (Online Registration System)',
    definition:
      'NIC/MoHFW directory portal listing participating government hospitals. Not every clinic participates, and emergency bite care must never wait for online slots.',
  },
  {
    term: 'DVDMS',
    definition:
      'Drugs & Vaccine Distribution Management System used internally by government agencies. It does NOT provide a public live ARV/RIG stock API here.',
  },
  {
    term: 'ARV Card / OPD Slip',
    definition:
      'The physical hospital document recording your Day 0 date, vaccine route (ID/IM), batch details, and clinician-prescribed dates for follow-up doses.',
  },
]);
