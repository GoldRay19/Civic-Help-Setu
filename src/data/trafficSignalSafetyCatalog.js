/**
 * Versioned, multi-state catalog of authoritative public sources for the
 * Traffic Signal Failure and Junction Safety Incident Coordination System (#4300).
 *
 * Provenance & no-fabrication policy:
 *  - Every non-null URL points strictly to a verified official Government of India /
 *    State / Municipal (.gov.in / .nic.in) destination verified in Civic Help Setu.
 *  - `publicationDate` and `effectiveDate` remain `null` wherever not confirmed
 *    on the official document header — never guessed.
 *  - Official requirements (`officialRequirement`), planning tips (`explanatoryTip`),
 *    community observation boundaries (`communityObservationBoundary`), maintainer notes
 *    (`maintainerNote`), and scope limits (`limitationNotice`) are strictly separated.
 *  - Missing local directories (e.g. District Road Safety phonebooks), conflicting
 *    multi-agency jurisdictions, stale advisories, and out-of-scope central portals
 *    are flagged visibly rather than masked.
 */

import { SIGNAL_SAFETY_SCHEMA_VERSION } from '../constants/trafficSignalSafety.js';

export const SIGNAL_SAFETY_CATALOG_VERSION = '2026.12.1';

export const SIGNAL_SAFETY_SUPPORTED_STATES = Object.freeze([
  'All-India / Central',
  'Maharashtra',
  'Tamil Nadu',
  'Karnataka',
  'Delhi',
  'Uttar Pradesh',
  'West Bengal',
]);

export const SIGNAL_SAFETY_SOURCE_CATALOG = Object.freeze([
  {
    id: 'TSJ-IN-ERSS-001',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'ERSS 112 — Immediate Life-Safety Junction & Signal Emergency',
    authorityLevel: 'central',
    category: 'emergency_life_safety',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Emergency Response Support System (ERSS 112) Official Portal',
      issuingAuthority: 'Ministry of Home Affairs (ERSS), Govt. of India',
      jurisdiction: 'All India · Immediate Emergency Dispatch (112)',
      url: 'https://112.gov.in/',
      publicationDate: '2020-01-01',
      effectiveDate: '2020-01-01',
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'conflicting_signal_phases',
      'damaged_pole_or_wiring_hazard',
      'signal_blackout',
    ],
    officialRequirement:
      'Use national emergency helpline 112 when a signal failure creates immediate life-safety danger: conflicting green phases causing active traffic collisions, fallen poles blocking carriageways, or exposed live electrical cables.',
    explanatoryTip:
      'Report from a safe footpath with exact intersection landmarks. Do not attempt to direct traffic or touch damaged signal cabinets yourself.',
    communityObservationBoundary:
      'Citizen notes saved here are preparation aids only and do not dispatch police or emergency crews.',
    maintainerNote:
      'Top-level national ERSS .gov.in portal verified; routine non-emergency signal outages should route to Traffic Police or the road-owning ULB/PWD.',
    limitationNotice:
      'Emergency dispatch handles acute danger only, not routine lamp timing adjustments, faded crossings, or repair SLA audits.',
  },
  {
    id: 'TSJ-IN-MRTH-002',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'MoRTH National Road Safety & Highway Junction Standards Reference',
    authorityLevel: 'central',
    category: 'national_policy_framework',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Ministry of Road Transport and Highways (MoRTH) Official Portal',
      issuingAuthority: 'Ministry of Road Transport and Highways (MoRTH), Govt. of India',
      jurisdiction: 'All India · National Road Safety & Highway Policy',
      url: 'https://morth.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_national_policy',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'unsafe_pedestrian_crossing',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'MoRTH establishes national road safety policy, highway engineering frameworks, and corridor oversight across India. Junction maintenance and signal operation remain with the road-owning authority or designated traffic police.',
    explanatoryTip:
      'Confirm whether the junction lies on a National Highway or a city/state road before choosing a grievance portal.',
    communityObservationBoundary:
      'User observations recorded in Civic Help Setu do not represent MoRTH blackspot audits or statutory enforcement findings.',
    maintainerNote:
      'Root .nic.in portal verified; specific engineering circular dates must be confirmed on the downloaded MoRTH PDF.',
    limitationNotice:
      'MoRTH policy pages do not track city-level traffic signal repair tickets or issue local SLAs.',
  },
  {
    id: 'TSJ-IN-NHAI-003',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'NHAI National Highway Junction & Service-Road Signal Custody',
    authorityLevel: 'central',
    category: 'highway_scope_boundary',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'National Highways Authority of India (NHAI) Official Portal',
      issuingAuthority: 'National Highways Authority of India (NHAI), Govt. of India',
      jurisdiction: 'All India · National Highway Corridors',
      url: 'https://nhai.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'signal_sop_standard',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'unsafe_pedestrian_crossing',
      'damaged_pole_or_wiring_hazard',
    ],
    officialRequirement:
      'Signalised intersections, flyover merge crossings, and service-road junctions along NHAI-managed National Highway corridors fall under NHAI / highway concessionaire custody rather than municipal ward offices.',
    explanatoryTip:
      'Note nearby NH milestone numbers or flyover ramp directions when reporting highway crossing signal faults.',
    communityObservationBoundary:
      'Observation records here do not confirm whether a junction has been handed over from NHAI to a municipality.',
    maintainerNote:
      'Root .gov.in portal verified; corridor-specific Project Implementation Unit (PIU) contacts are not fabricated locally.',
    limitationNotice:
      'Applies solely to NHAI corridors and excludes municipal streets, state highways, and institutional roads.',
  },
  {
    id: 'TSJ-IN-MOHU-004',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'MoHUA Urban Mobility & Smart Signal Systems Policy Reference',
    authorityLevel: 'central',
    category: 'national_policy_framework',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Ministry of Housing and Urban Affairs (MoHUA) Official Portal',
      issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA), Govt. of India',
      jurisdiction: 'All India · Urban Mobility & Municipal Policy',
      url: 'https://mohua.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_national_policy',
    supportedIncidentCategories: [
      'unsafe_pedestrian_crossing',
      'signal_blackout',
      'flashing_or_stuck_signal',
    ],
    officialRequirement:
      'MoHUA sets national urban transport and pedestrian safety policy for Urban Local Bodies. Operational maintenance of traffic signal controllers and crossing markings belongs to the city authority and traffic police.',
    explanatoryTip:
      'Pair your observation of an unsafe crossing with both signal behaviour (walk head/countdown) and physical refuge/curb details.',
    communityObservationBoundary:
      'Community descriptions are resident cues only and never establish municipal engineering non-compliance.',
    maintainerNote:
      'Verified .gov.in URL; publication dates vary per individual MoHUA urban transport advisory.',
    limitationNotice:
      'Central urban policy portal does not receive or track individual municipal signal faults.',
  },
  {
    id: 'TSJ-IN-SMRT-005',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Smart Cities Mission — ITMS Traffic Signal Controller Scope Note',
    authorityLevel: 'central',
    category: 'signal_fault_reporting',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Smart Cities Mission (MoHUA) Official Portal',
      issuingAuthority: 'Smart Cities Mission, MoHUA, Govt. of India',
      jurisdiction: 'Participating Smart Cities · ITMS Corridors',
      url: 'https://smartcities.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-24',
    },
    verificationStatus: 'partial',
    freshnessTier: 'signal_sop_standard',
    supportedIncidentCategories: [
      'flashing_or_stuck_signal',
      'conflicting_signal_phases',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'Integrated Traffic Management System (ITMS) signal controllers in participating Smart Cities may be operated jointly by a Smart City SPV and City Traffic Police. Confirm local SPV vs Traffic Police ownership directly.',
    explanatoryTip:
      'Look for a painted pole or controller box prefix (if readable safely from the sidewalk) to distinguish ITMS junctions from municipal junctions.',
    communityObservationBoundary:
      'Civic Help Setu has no live connection to Smart City ITMS feeds and cannot verify controller telemetry.',
    maintainerNote:
      'Marked partial because specific city SPV portals and maintenance SLAs differ across cities and are not bundled here.',
    limitationNotice:
      'Does not publish live controller fault logs or city-by-city ITMS vendor contact directories.',
  },
  {
    id: 'TSJ-IN-DEPD-006',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'DEPwD & Accessible India — Audible Pedestrian Signals & Safe Crossings',
    authorityLevel: 'central',
    category: 'pedestrian_crossing_safety',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Empowerment of Persons with Disabilities (DEPwD) Official Portal',
      issuingAuthority: 'Ministry of Social Justice and Empowerment (DEPwD), Govt. of India',
      jurisdiction: 'All India · Accessibility Standards & RPwD Framework',
      url: 'https://disabilityaffairs.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'accessibility_standard_guideline',
    supportedIncidentCategories: [
      'unsafe_pedestrian_crossing',
      'flashing_or_stuck_signal',
    ],
    officialRequirement:
      'DEPwD administers central disability accessibility policy covering accessible pedestrian crossings, audible pedestrian signals (APS), tactile blister paving, and step-free curb ramps.',
    explanatoryTip:
      'Record clearly whether push-buttons, audio cues, or walk countdowns failed on a specific crossing arm without sharing personal health details.',
    communityObservationBoundary:
      'Resident crossing observations highlight physical barriers only and do not constitute formal RPwD inspection orders.',
    maintainerNote:
      'Verified .gov.in destination; street repairs still route to the local ULB, PWD, or Traffic Police.',
    limitationNotice:
      'Central DEPwD policy portals do not dispatch city signal technicians.',
  },
  {
    id: 'TSJ-IN-CPGR-007',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'CPGRAMS — Central Public Grievance Portal (Central Bodies & NHAI)',
    authorityLevel: 'central',
    category: 'central_grievance_rti',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Centralized Public Grievance Redress and Monitoring System (CPGRAMS)',
      issuingAuthority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
      jurisdiction: 'All India · Central Government Ministries & NHAI Only',
      url: 'https://pgportal.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'repair_status_discrepancy',
      'unsafe_pedestrian_crossing',
    ],
    officialRequirement:
      'CPGRAMS accepts formal grievances against Central Ministries and central bodies such as NHAI/MoRTH. Filing requires logging into your own CPGRAMS account directly on pgportal.gov.in.',
    explanatoryTip:
      'Use CPGRAMS for unresolved National Highway or central-agency corridor faults after noting your earlier reference number privately.',
    communityObservationBoundary:
      'Civic Help Setu never collects CPGRAMS passwords or OTPs and cannot file or track CPGRAMS dockets.',
    maintainerNote:
      'Verified .gov.in portal; municipal and state traffic police signal complaints must go to city/state portals first.',
    limitationNotice:
      'Does not replace emergency 112 dispatch or local municipal/traffic police control rooms.',
  },
  {
    id: 'TSJ-IN-RTIO-008',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Central RTI Online Portal (Out of Scope for Municipal Signal Repairs)',
    authorityLevel: 'central',
    category: 'central_grievance_rti',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'RTI Online Portal (Central Public Authorities)',
      issuingAuthority: 'Department of Personnel and Training (DoPT), Govt. of India',
      jurisdiction: 'All India · Central Public Authorities Only',
      url: 'https://rtionline.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'unsupported',
    freshnessTier: 'statutory_national_policy',
    supportedIncidentCategories: ['repair_status_discrepancy'],
    officialRequirement:
      'Central RTI Online covers Central Government ministries and NHAI inspection records only. It is NOT the channel for requesting municipal corporation or state traffic police signal repairs.',
    explanatoryTip:
      'Check your State RTI rules or municipal grievance portal before preparing an information request about maintenance logs.',
    communityObservationBoundary:
      'Flagged unsupported for municipal and state traffic signal complaints so users do not misfile.',
    maintainerNote:
      'Intentionally marked unsupported to enforce central vs state/municipal boundary separation.',
    limitationNotice:
      'Cannot trigger emergency signal maintenance or handle state/municipal public authorities.',
  },
  {
    id: 'TSJ-MH-MCGM-009',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Mumbai (BMC) — Municipal Junction Road Safety & Civic Grievance Portal (1916)',
    authorityLevel: 'municipal',
    category: 'signal_fault_reporting',
    jurisdiction: {
      scope: 'municipal',
      state: 'Maharashtra',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation (BMC)',
    },
    source: {
      title: 'MyBMC Civic Complaint Registration Portal',
      issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
      jurisdiction: 'Mumbai · Municipal Roads & Junction Infrastructure',
      url: 'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'unsafe_pedestrian_crossing',
      'damaged_pole_or_wiring_hazard',
      'repair_status_discrepancy',
      'signal_blackout',
    ],
    officialRequirement:
      'BMC maintains municipal carriageways, zebra markings, pedestrian refuge islands, and street lighting/electrical coordination in Mumbai (public helpline 1916). Signal phasing and junction traffic control involve Mumbai Traffic Police coordination.',
    explanatoryTip:
      'Specify the exact intersection names, ward letter if known, and whether the issue affects pedestrian markings/islands or signal lamps.',
    communityObservationBoundary:
      'Notes entered here do not create a BMC 1916 complaint number or reflect live ward inspection status.',
    maintainerNote:
      'Official MCGM portal URL verified; publication date unavailable on transactional web form.',
    limitationNotice:
      'Covers BMC municipal limits only; expressways/NH stretches and state PWD corridors may sit with MMRDA/PWD/Traffic Police.',
  },
  {
    id: 'TSJ-MH-MCGM-010',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Mumbai (BMC) — Emergency & Disaster Helpline Reference Manual',
    authorityLevel: 'municipal',
    category: 'repair_status_followup',
    jurisdiction: {
      scope: 'municipal',
      state: 'Maharashtra',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation (BMC)',
    },
    source: {
      title: 'MCGM Disaster Management Department RTI Manual (Helpline 1916)',
      issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
      jurisdiction: 'Mumbai · Municipal Emergency & Civic Works Coordination',
      url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Disaster%20Management%20Department/RTI%20Manuals/Disaster_Management_Department_RTI_E04.pdf#page=3',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'signal_sop_standard',
    supportedIncidentCategories: [
      'damaged_pole_or_wiring_hazard',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'Published MCGM reference document confirming municipal control room coordination for fallen poles, roadside electrical hazards, and civic works escalation.',
    explanatoryTip:
      'Call 112 immediately for active traffic collision risks or live exposed cables, and keep any 1916 docket number private.',
    communityObservationBoundary:
      'Reference manual does not guarantee signal repair turnaround times.',
    maintainerNote:
      'Verified official MCGM PDF link; publication date remains null until header confirmation.',
    limitationNotice:
      'Municipal control room manual; does not govern signal timing programming by Traffic Police.',
  },
  {
    id: 'TSJ-MH-AAPS-011',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra — State Grievance Portal (Aaple Sarkar / State Escalation)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Maharashtra Aaple Sarkar Grievance Redressal Portal',
      issuingAuthority: 'Government of Maharashtra',
      jurisdiction: 'Maharashtra · State PWD & Urban Development Escalations',
      url: 'https://aaplesarkar.mahaonline.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'State-level grievance gateway for Maharashtra State PWD arterial roads and escalations when local municipal or traffic channels remain unresolved.',
    explanatoryTip:
      'File with your city municipality or local traffic police first for municipal streets, keeping your docket reference before escalating.',
    communityObservationBoundary:
      'Civic Help Setu cannot verify state department routing queues or SLAs.',
    maintainerNote:
      'Marked partial because municipal corporation vs State PWD vs Traffic Police intake categories vary by district.',
    limitationNotice:
      'Requires direct portal login on aaplesarkar.mahaonline.gov.in; not for immediate roadside emergencies.',
  },
  {
    id: 'TSJ-TN-GCCP-012',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Chennai (GCC) — Public Grievance Redressal (PGR) Signal & Crossing Desk (1913)',
    authorityLevel: 'municipal',
    category: 'signal_fault_reporting',
    jurisdiction: {
      scope: 'municipal',
      state: 'Tamil Nadu',
      district: 'Chennai',
      municipality: 'Greater Chennai Corporation (GCC)',
    },
    source: {
      title: 'Greater Chennai Corporation Public Grievance Registration',
      issuingAuthority: 'Greater Chennai Corporation (GCC)',
      jurisdiction: 'Chennai · Municipal Roads, Crossings & Street Infrastructure',
      url: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'unsafe_pedestrian_crossing',
      'damaged_pole_or_wiring_hazard',
      'signal_blackout',
    ],
    officialRequirement:
      'GCC PGR portal and civic helpline 1913 register municipal street, pedestrian crossing, signage, and roadside electrical safety issues within Greater Chennai Corporation limits.',
    explanatoryTip:
      'Specify intersecting road names and whether pedestrian crossing paint, bollards, or signal hardware is affected.',
    communityObservationBoundary:
      'GCC PGR intake does not replace Greater Chennai Traffic Police control for urgent phase conflicts.',
    maintainerNote:
      'Verified .gov.in URL; publication date unavailable on transactional intake page.',
    limitationNotice:
      'GCC jurisdiction only; state highways and NH stretches require state or NHAI channels.',
  },
  {
    id: 'TSJ-TN-GCCS-013',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Chennai (GCC) — PGR Status & Repair Follow-Up Portal',
    authorityLevel: 'municipal',
    category: 'repair_status_followup',
    jurisdiction: {
      scope: 'municipal',
      state: 'Tamil Nadu',
      district: 'Chennai',
      municipality: 'Greater Chennai Corporation (GCC)',
    },
    source: {
      title: 'Greater Chennai Corporation PGR Status Portal',
      issuingAuthority: 'Greater Chennai Corporation (GCC)',
      jurisdiction: 'Chennai · Complaint Status Verification',
      url: 'https://erp.chennaicorporation.gov.in/pgr/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: ['repair_status_discrepancy'],
    officialRequirement:
      'Use your official GCC complaint number directly on the GCC PGR status portal to inspect official closure status before recording a revisit discrepancy.',
    explanatoryTip:
      'If a ticket is marked closed while the crossing or signal remains unsafe, document a fresh dated revisit observation.',
    communityObservationBoundary:
      'Civic Help Setu never accesses GCC PGR status records or verifies repair closure automatically.',
    maintainerNote: 'Verified .gov.in portal link.',
    limitationNotice: 'Applies only to complaints registered with GCC PGR.',
  },
  {
    id: 'TSJ-TN-CMCL-014',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Tamil Nadu — CM Special Cell State Escalation Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Tamil Nadu Chief Minister’s Special Cell Portal',
      issuingAuthority: 'Government of Tamil Nadu',
      jurisdiction: 'Tamil Nadu · State Highways & Escalation',
      url: 'https://cmcell.tn.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'State-level grievance escalation portal for Tamil Nadu State Highways and unresolved municipal or district road safety issues.',
    explanatoryTip:
      'Confirm whether the junction sits inside a municipal corporation or on a State Highway before escalating.',
    communityObservationBoundary:
      'No turnaround guarantee or state SLA is inferred here.',
    maintainerNote:
      'Marked partial because local municipal/traffic police intake sits on separate city portals.',
    limitationNotice: 'State escalation only; call 112 for acute collision hazards.',
  },
  {
    id: 'TSJ-KA-BBMP-015',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Bengaluru (BBMP) — Municipal Junction & Pedestrian Crossing Works Portal',
    authorityLevel: 'municipal',
    category: 'pedestrian_crossing_safety',
    jurisdiction: {
      scope: 'municipal',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    },
    source: {
      title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Official Portal',
      issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      jurisdiction: 'Bengaluru · Municipal Streets, Markings & Curb Ramps',
      url: 'https://bbmp.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'unsafe_pedestrian_crossing',
      'damaged_pole_or_wiring_hazard',
    ],
    officialRequirement:
      'BBMP oversees municipal roads, footpath curb ramps, and zebra crossing markings in Bengaluru, while signal controllers and junction timing are coordinated with Bengaluru Traffic Police.',
    explanatoryTip:
      'State clearly whether the hazard is physical crossing geometry/markings (BBMP) or signal lamp/phase malfunction (Traffic Police coordination).',
    communityObservationBoundary:
      'Civic Help Setu cannot confirm which municipal ward office vs traffic police division owns a specific controller.',
    maintainerNote:
      'Marked partial because signal controller maintenance and civil road engineering split across agencies.',
    limitationNotice:
      'Top-level BBMP portal only; does not replace 112 emergency reporting.',
  },
  {
    id: 'TSJ-KA-IPGR-016',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Karnataka — Integrated Public Grievance Redressal System (iPGRS)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Karnataka',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Karnataka Integrated Public Grievance Redressal System (iPGRS)',
      issuingAuthority: 'Government of Karnataka',
      jurisdiction: 'Karnataka · State Departments & Urban Escalations',
      url: 'https://ipgrs.karnataka.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'Official Government of Karnataka grievance platform routing public works, urban development, and district escalations across Karnataka.',
    explanatoryTip:
      'Retain your grievance docket number privately after submitting on iPGRS.',
    communityObservationBoundary:
      'Draft notes here do not integrate with Karnataka iPGRS APIs.',
    maintainerNote: 'Verified .gov.in portal.',
    limitationNotice: 'Not an emergency dispatch portal; use 112 for acute danger.',
  },
  {
    id: 'TSJ-KA-DULT-017',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Karnataka (DULT) — Urban Pedestrian & Junction Safety Design Reference',
    authorityLevel: 'state',
    category: 'pedestrian_crossing_safety',
    jurisdiction: {
      scope: 'state',
      state: 'Karnataka',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Directorate of Urban Land Transport (DULT), Karnataka',
      issuingAuthority: 'Directorate of Urban Land Transport (DULT), Govt. of Karnataka',
      jurisdiction: 'Karnataka · Urban Junction & Pedestrian Planning',
      url: 'https://dult.karnataka.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'accessibility_standard_guideline',
    supportedIncidentCategories: ['unsafe_pedestrian_crossing'],
    officialRequirement:
      'DULT publishes urban street and junction pedestrian design guidance in Karnataka; individual signal maintenance remains with local ULBs and Traffic Police.',
    explanatoryTip:
      'Helpful when documenting missing pedestrian refuge islands or dangerous turning radii at city junctions.',
    communityObservationBoundary:
      'Design guidance cannot mandate immediate signal re-timing.',
    maintainerNote: 'Verified .gov.in portal; marked partial for operational repair scope.',
    limitationNotice: 'Planning authority rather than a 24/7 fault repair control room.',
  },
  {
    id: 'TSJ-DL-PWDD-018',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi — Public Works Department (PWD) Arterial Corridors Reference',
    authorityLevel: 'state',
    category: 'signal_fault_reporting',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Public Works Department (PWD), Government of NCT of Delhi',
      issuingAuthority: 'Public Works Department (PWD), Govt. of NCT of Delhi',
      jurisdiction: 'NCT of Delhi · Designated Arterial Roads',
      url: 'https://pwd.delhi.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'signal_sop_standard',
    supportedIncidentCategories: [
      'signal_blackout',
      'unsafe_pedestrian_crossing',
      'damaged_pole_or_wiring_hazard',
    ],
    officialRequirement:
      'Delhi PWD maintains designated arterial corridors, foot-over-bridges, and pedestrian crossings in NCT of Delhi, distinct from MCD municipal lanes, NDMC zones, and Delhi Traffic Police signal control.',
    explanatoryTip:
      'Verify whether the junction lies on a PWD arterial stretch before filing through Delhi PGMS.',
    communityObservationBoundary:
      'Users must verify road ownership on site or via Delhi PGMS.',
    maintainerNote: 'Verified .gov.in official Delhi PWD portal.',
    limitationNotice: 'Does not cover NDMC, Delhi Cantonment, NHAI, or MCD internal lanes.',
  },
  {
    id: 'TSJ-DL-PGMS-019',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi — Public Grievance Monitoring System (PGMS)',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Delhi Public Grievance Monitoring System (PGMS)',
      issuingAuthority: 'Government of NCT of Delhi',
      jurisdiction: 'NCT of Delhi · State & Municipal Grievance Routing',
      url: 'https://pgms.delhi.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'Official NCT of Delhi portal for filing and tracking road, crossing, and signal infrastructure grievances across Delhi departments.',
    explanatoryTip:
      'Keep your PGMS complaint number privately to track department transfers between PWD and municipal wings.',
    communityObservationBoundary:
      'Does not dispatch emergency traffic marshals; call 112 for conflicting green hazards.',
    maintainerNote: 'Verified .gov.in official portal.',
    limitationNotice: 'Excludes central NHAI corridors and Cantonment Board zones.',
  },
  {
    id: 'TSJ-DL-MCDL-020',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi (MCD) — Multi-Agency Road & Signal Custodian Conflict Notice',
    authorityLevel: 'municipal',
    category: 'conflicting_direction_escalation',
    jurisdiction: {
      scope: 'municipal',
      state: 'Delhi',
      district: 'Delhi',
      municipality: 'Municipal Corporation of Delhi (MCD)',
    },
    source: {
      title: 'Municipal Corporation of Delhi (MCD) Official Portal',
      issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
      jurisdiction: 'Delhi · MCD Streets (Boundary Conflict Flagged)',
      url: 'https://mcdonline.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'conflicting',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'conflicting_signal_phases',
      'unsafe_pedestrian_crossing',
    ],
    officialRequirement:
      'Delhi junction ownership splits across MCD, Delhi PWD, NDMC, Delhi Cantonment, NHAI, and Delhi Traffic Police depending on road width and zone. Conflicting agency routing must be confirmed before filing.',
    explanatoryTip:
      'Check intersection signage or escalate via Delhi PGMS / 112 if conflicting jurisdictions delay urgent signal repair.',
    communityObservationBoundary:
      'Flagged conflicting in catalog so users confirm custody rather than assuming MCD owns every Delhi junction.',
    maintainerNote:
      'Intentionally flagged `conflicting` due to multi-agency road/controller overlap in Delhi.',
    limitationNotice: 'Do not assume MCD custody on PWD arterial roads or NDMC/Cantonment junctions.',
  },
  {
    id: 'TSJ-UP-JANS-021',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Uttar Pradesh — Jansunwai (IGRS) Integrated Road & Signal Grievance Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Uttar Pradesh Jansunwai (IGRS) Official Portal',
      issuingAuthority: 'Government of Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh · State, District & Urban Grievance Portal',
      url: 'https://jansunwai.up.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'unsafe_pedestrian_crossing',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'Official Uttar Pradesh integrated portal routing road, urban local body, and district traffic safety grievances.',
    explanatoryTip:
      'Specify district, city/nagar nigam, and intersecting public road landmarks clearly.',
    communityObservationBoundary:
      'Does not substitute for 112 during active conflicting-signal hazards.',
    maintainerNote: 'Verified .nic.in official portal.',
    limitationNotice: 'Does not replace NHAI channels on National Highways.',
  },
  {
    id: 'TSJ-WB-PORT-022',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'West Bengal — State Portal Reference for Urban & Traffic Safety Channels',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'West Bengal',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Government of West Bengal Official State Portal',
      issuingAuthority: 'Government of West Bengal',
      jurisdiction: 'West Bengal · State Gateway',
      url: 'https://wb.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'grievance_helpline',
    supportedIncidentCategories: [
      'signal_blackout',
      'unsafe_pedestrian_crossing',
    ],
    officialRequirement:
      'State gateway linking West Bengal departments; confirm Kolkata Traffic Police, KMC, or local ULB portals directly for signal repairs.',
    explanatoryTip:
      'Check municipal or police commissionerate websites from the official state portal before filing.',
    communityObservationBoundary:
      'Local municipal and traffic police sub-portals are not individually bundled.',
    maintainerNote: 'Marked partial; top-level .gov.in state gateway verified.',
    limitationNotice: 'Individual city signal helplines require direct verification.',
  },
  {
    id: 'TSJ-MH-STAL-023',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra Corridor Signal Maintenance Advisory (Stale Verification Review Needed)',
    authorityLevel: 'state',
    category: 'repair_status_followup',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: 'Pune',
      municipality: null,
    },
    source: {
      title: 'Maharashtra State Grievance Portal Reference (Pending Fresh Re-Check)',
      issuingAuthority: 'Government of Maharashtra (Advisory Reference)',
      jurisdiction: 'Maharashtra · Corridor Repair Notice Reference',
      url: 'https://grievances.maharashtra.gov.in/',
      publicationDate: '2026-09-10',
      effectiveDate: '2026-09-10',
      lastVerifiedDate: '2026-10-15',
    },
    verificationStatus: 'verified',
    freshnessTier: 'repair_status_advisory',
    supportedIncidentCategories: ['repair_status_discrepancy'],
    officialRequirement:
      'Historical repair advisory reference retained strictly to demonstrate freshness expiration when re-verification exceeds the 14-day advisory threshold.',
    explanatoryTip:
      'Always re-check current portal instructions rather than citing an expired advisory.',
    communityObservationBoundary:
      'Blocked from current verified citation lists until a maintainer re-verifies.',
    maintainerNote:
      'Intentionally carries an older lastVerifiedDate so stale-source gating is visibly exercised and testable.',
    limitationNotice:
      'Stale verification window — do not present as current verified status.',
  },
  {
    id: 'TSJ-IN-DIST-024',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'District Road Safety Committee & PWD Division — Directory Unavailable Locally',
    authorityLevel: 'district',
    category: 'district_coordination',
    jurisdiction: {
      scope: 'district',
      state: 'All-India / Central',
      district: 'District-level (varies by district)',
      municipality: null,
    },
    source: {
      title: 'District Road Safety Committee / District Collectorate / PWD Division',
      issuingAuthority: 'District Administration & PWD Division (Local Directory Missing)',
      jurisdiction: 'District Roads & Inter-Agency Junctions',
      url: null,
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'missing',
    freshnessTier: 'signal_sop_standard',
    supportedIncidentCategories: [
      'conflicting_signal_phases',
      'signal_blackout',
      'repair_status_discrepancy',
    ],
    officialRequirement:
      'District Road Safety Committees and District PWD divisions coordinate inter-agency junctions outside municipal corporations. Individual district control-room links and phone numbers are unavailable here and must be confirmed via your State portal.',
    explanatoryTip:
      'Locate your District Collectorate or District Traffic Police office on your official State portal rather than relying on unverified third-party directories.',
    communityObservationBoundary:
      'Civic Help Setu never invents district phonebooks or unverified local office URLs.',
    maintainerNote:
      'Intentionally marked `missing` with `url: null` so unavailability is stated transparently.',
    limitationNotice:
      'No district-by-district phone numbers or direct URLs are bundled.',
  },
  {
    id: 'TSJ-IN-INST-025',
    schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Institutional Campus, Cantonment, Metro Precinct & Industrial Estate Signals',
    authorityLevel: 'institutional',
    category: 'institutional_boundary',
    jurisdiction: {
      scope: 'institutional',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Institutional Estate / Campus / Cantonment / Metro Precinct Facilities',
      issuingAuthority: 'Institutional Estates, Cantonment Boards, Port Trusts & Metro Authorities',
      jurisdiction: 'Internal Institutional Roads & Station Precincts',
      url: null,
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'signal_sop_standard',
    supportedIncidentCategories: [
      'signal_blackout',
      'unsafe_pedestrian_crossing',
      'damaged_pole_or_wiring_hazard',
    ],
    officialRequirement:
      'Internal junctions inside university campuses, hospitals, ports, industrial estates, cantonments, or metro station plazas are usually maintained by the institutional estate/security office unless formally vested with the municipality.',
    explanatoryTip:
      'Report to the campus safety desk or metro station controller first unless the crossing lies on an adjacent municipal road; dial 112 for immediate collision hazards.',
    communityObservationBoundary:
      'Institutional internal portals are not enumerated centrally here.',
    maintainerNote:
      'Separated institutional tier prevents misrouting internal campus junctions to municipal ward helplines.',
    limitationNotice:
      'Verify on site whether an internal road is maintained by the institution or the municipal corporation.',
  },
]);
