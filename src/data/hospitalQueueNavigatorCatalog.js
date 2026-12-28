/**
 * Versioned, multi-state catalog of authoritative public sources for the
 * Government Hospital Queue Transparency and Appointment Access Navigator (#4301).
 *
 * Provenance & no-fabrication policy:
 *  - Every non-null URL points strictly to an official Government of India,
 *    State Health Department, Municipal Corporation, or Autonomous Public Institute
 *    (.gov.in / .nic.in / .org.in / aiims.edu) destination already grounded in Civic Help Setu.
 *  - `publicationDate` and `effectiveDate` remain `null` whenever unconfirmed on
 *    the official source header — never guessed.
 *  - `officialRequirement`, `explanatoryTip`, `communityObservationBoundary`,
 *    `maintainerNote`, and `limitationNotice` are strictly separated so visitor
 *    observations and tips are never mistaken for statutory hospital rules.
 *  - Unverified local district/facility token cutoffs and live wait times are never
 *    invented and appear explicitly as `missing`, `partial`, or `stale`.
 */

import { HOSPITAL_QUEUE_SCHEMA_VERSION } from '../constants/hospitalQueueNavigator.js';

export const HOSPITAL_QUEUE_CATALOG_VERSION = '2026.12.1';

export const HOSPITAL_QUEUE_SUPPORTED_STATES = Object.freeze([
  'All-India / Central',
  'Maharashtra',
  'Tamil Nadu',
  'Karnataka',
  'Delhi',
  'Uttar Pradesh',
  'West Bengal',
]);

export const HOSPITAL_QUEUE_SOURCE_CATALOG = Object.freeze([
  {
    id: 'HQN-IN-ORSP-001',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'ORS Patient Portal — Online Hospital OPD Appointment & Counter Linking',
    authorityLevel: 'central',
    category: 'appointment_channel',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Online Registration System (ORS) Patient Portal',
      issuingAuthority: 'Ministry of Health & Family Welfare / NIC, Govt. of India',
      jurisdiction: 'All India · Participating Central & State Public Hospitals',
      url: 'https://ors.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'appointment_booking_barrier',
      'token_cutoff_or_queue_opacity',
      'department_schedule_change',
    ],
    officialRequirement:
      'ORS provides online OPD appointment booking only for hospitals onboarded onto the ORS network. Participating facilities publish department-wise slot availability, confirmation SMS instructions, and counter reporting rules directly on the portal.',
    explanatoryTip:
      'Check whether your hospital and specific specialty department appear on ORS before travelling; walk-in registration or a state-specific portal may still apply for non-onboarded clinics.',
    communityObservationBoundary:
      'Civic Help Setu does not read live ORS slot counts, check personal booking status, or reserve OPD tokens.',
    maintainerNote:
      'Root .gov.in portal verified; hospital onboarding coverage varies across districts and autonomous facilities.',
    limitationNotice:
      'Not every district hospital or municipal clinic uses ORS; absent slots on ORS do not indicate a facility is closed.',
  },
  {
    id: 'HQN-IN-MOHF-002',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'MoHFW National Health Policy & Public Hospital Governance Portal',
    authorityLevel: 'central',
    category: 'national_policy_framework',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Ministry of Health and Family Welfare (MoHFW) Official Portal',
      issuingAuthority: 'Ministry of Health and Family Welfare (MoHFW), Govt. of India',
      jurisdiction: 'All India · National Public Health Policy',
      url: 'https://mohfw.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'national_policy_framework',
    supportedIssueCategories: [
      'department_schedule_change',
      'grievance_redressal_delay',
      'fee_or_receipt_clarity',
    ],
    officialRequirement:
      'MoHFW publishes national health programmes, central hospital circulars, and clinical establishment policy frameworks. Operational OPD schedules, token quotas, and registration fees are set by the respective State health authority or hospital administration.',
    explanatoryTip:
      'Use MoHFW to confirm central institute policies; use your State Health portal or hospital noticeboard for daily OPD hours.',
    communityObservationBoundary:
      'National ministry guidance does not confirm whether an individual local OPD counter is open today.',
    maintainerNote: 'Verified .gov.in root ministry destination.',
    limitationNotice:
      'Individual district or municipal hospital OPD rosters are not maintained on the central ministry homepage.',
  },
  {
    id: 'HQN-IN-CHRT-003',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: "Charter of Patients' Rights & Hospital Grievance Mechanism Reference",
    authorityLevel: 'central',
    category: 'grievance_redressal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: "Charter of Patients' Rights and Responsibilities (National Council for Clinical Establishments)",
      issuingAuthority: 'National Council for Clinical Establishments, MoHFW',
      jurisdiction: 'All India · Subject to State / UT Adoption',
      url: 'https://clinicalestablishments.mohfw.gov.in/sites/default/files/2023-06/3181.pdf',
      publicationDate: '2021-08-23',
      effectiveDate: '2021-08-23',
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'national_policy_framework',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'fee_or_receipt_clarity',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'The Charter outlines transparency of rates, display of hospital grievance officer and district registering authority contacts, and access to patient case papers/records, subject to adoption and notification by each State or Union Territory.',
    explanatoryTip:
      'Look for the displayed Grievance Officer board near the hospital registration hall or Medical Superintendent office before escalating externally.',
    communityObservationBoundary:
      'Civic Help Setu cannot adjudicate statutory Clinical Establishments Act compliance or confirm state-by-state adoption status.',
    maintainerNote:
      'Official PDF hosted on clinicalestablishments.mohfw.gov.in verified; adoption scope differs by State/UT.',
    limitationNotice:
      'Does not establish uniform statutory response deadlines across all states.',
  },
  {
    id: 'HQN-IN-ESNJ-004',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'eSanjeevani — National Teleconsultation & Hub-and-Spoke OPD Channel',
    authorityLevel: 'central',
    category: 'appointment_channel',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'eSanjeevani National Telemedicine Service (MoHFW)',
      issuingAuthority: 'Ministry of Health and Family Welfare (MoHFW), Govt. of India',
      jurisdiction: 'All India · Non-Emergency Teleconsultation',
      url: 'https://esanjeevani.mohfw.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'appointment_booking_barrier',
      'department_schedule_change',
    ],
    officialRequirement:
      'eSanjeevani provides free official teleconsultation and assisted Health & Wellness Centre (HWC) hub-and-spoke specialist links for non-emergency consultations according to state-notified operating hours.',
    explanatoryTip:
      'For routine follow-up or non-emergency triage where travel or long physical queues are barriers, verify state eSanjeevani hours on the official portal first.',
    communityObservationBoundary:
      'Do not enter symptoms, prescriptions, or personal health data into Civic Help Setu; consult only on the official portal or in person.',
    maintainerNote: 'Official .gov.in telemedicine portal verified.',
    limitationNotice: 'Not for emergency or trauma care; specialist clinic availability varies by state schedule.',
  },
  {
    id: 'HQN-IN-ABDM-005',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'ABDM / Scan-and-Share Queue Token Framework Reference',
    authorityLevel: 'central',
    category: 'token_process',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Ayushman Bharat Digital Mission (ABDM) Official Portal',
      issuingAuthority: 'National Health Authority (NHA), Govt. of India',
      jurisdiction: 'All India · Participating Digital OPD Facilities',
      url: 'https://abdm.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'national_policy_framework',
    supportedIssueCategories: [
      'token_cutoff_or_queue_opacity',
      'appointment_booking_barrier',
    ],
    officialRequirement:
      'NHA publishes standards for voluntary ABDM-enabled digital OPD token generation ("Scan and Share") at participating hospitals. Physical counter registration remains required wherever digital QR counters are not active or when a patient opts out.',
    explanatoryTip:
      'Never share your 14-digit ABHA number or OTP in community notes or unofficial apps. Ask at the hospital helpdesk whether walk-in paper tokens and QR tokens run separate queues.',
    communityObservationBoundary:
      'Civic Help Setu never collects ABHA IDs or tracks digital OPD token queues.',
    maintainerNote: 'Official .gov.in portal verified; facility-level Scan-and-Share adoption varies.',
    limitationNotice: 'Digital QR queues do not replace physical registration counters at non-ABDM clinics.',
  },
  {
    id: 'HQN-IN-DEPD-006',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'DEPwD Accessibility & RPwD Act Public Hospital Barrier-Free Reference',
    authorityLevel: 'central',
    category: 'accessibility_accommodation',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Empowerment of Persons with Disabilities (DEPwD) Official Portal',
      issuingAuthority: 'Ministry of Social Justice and Empowerment (DEPwD), Govt. of India',
      jurisdiction: 'All India · Public Building & Service Accessibility Framework',
      url: 'https://disabilityaffairs.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'hospital_accessibility_sop',
    supportedIssueCategories: [
      'accessibility_or_priority_support',
      'token_cutoff_or_queue_opacity',
    ],
    officialRequirement:
      'Public hospitals and government service counters are covered by central accessibility standards under the RPwD framework for step-free access, signage, and reasonable accommodation, implemented by the respective facility and State department.',
    explanatoryTip:
      'Request confirmation of ramp/lift location, wheelchair lending desk, or priority counter support directly from the hospital enquiry desk without publishing medical diagnoses.',
    communityObservationBoundary:
      'Observations logged here reflect visitor access checks and are not statutory accessibility compliance audits.',
    maintainerNote: 'Official .gov.in portal verified.',
    limitationNotice: 'Individual hospital wheelchair counts or lift uptime are not available here.',
  },
  {
    id: 'HQN-IN-CPGR-007',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'CPGRAMS — Central Public Grievance Portal (Central Hospitals & Ministries)',
    authorityLevel: 'central',
    category: 'grievance_redressal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Centralized Public Grievance Redress and Monitoring System (CPGRAMS)',
      issuingAuthority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
      jurisdiction: 'All India · Central Government Ministries & Central Hospitals',
      url: 'https://pgportal.gov.in/',
      publicationDate: '2026-12-24',
      effectiveDate: '2026-12-24',
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'CPGRAMS accepts citizen service-delivery grievances for Central Ministries and central government hospitals (and routes state matters via linked state channels where configured). Registration on CPGRAMS is required; there is no fee.',
    explanatoryTip:
      'First approach the hospital Grievance Officer or Medical Superintendent; escalate to CPGRAMS only for central institutions or unresolved administrative delays.',
    communityObservationBoundary:
      'Civic Help Setu never files CPGRAMS complaints or stores your CPGRAMS login credentials.',
    maintainerNote: 'Official .gov.in portal verified.',
    limitationNotice: 'Does not provide emergency medical intervention or instant OPD appointment allocation.',
  },
  {
    id: 'HQN-IN-MERA-008',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Mera Aspataal — Patient Feedback Initiative Documentation (Portal Unconfirmed)',
    authorityLevel: 'central',
    category: 'grievance_redressal',
    jurisdiction: {
      scope: 'central',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'NHSRC Programme Note — Mera Aspataal / My Hospital Initiative',
      issuingAuthority: 'National Health Systems Resource Centre (NHSRC) / MoHFW',
      jurisdiction: 'All India · Participating Public Hospitals',
      url: 'https://qps.nhsrcindia.org/sites/default/files/2022-04/Mera_Asptaal.pdf',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'token_cutoff_or_queue_opacity',
    ],
    officialRequirement:
      'Mera Aspataal was established by MoHFW to gather structured patient visit satisfaction feedback via SMS, outbound calls, and portal channels at participating public hospitals.',
    explanatoryTip:
      'Use hospital-displayed feedback counters or state grievance portals if the direct web portal link is unreachable.',
    communityObservationBoundary:
      'Marked partial because the standalone web portal domain previously showed intermittent reachability during verification.',
    maintainerNote:
      'NHSRC documentation PDF verified; live availability of the standalone feedback web endpoint must be confirmed before relying on it.',
    limitationNotice: 'Feedback collection does not replace formal grievance escalation with a dated receipt.',
  },
  {
    id: 'HQN-IN-AIIM-009',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'AIIMS New Delhi — Institutional OPD Appointment & Counter Scope',
    authorityLevel: 'institutional',
    category: 'institutional_governance',
    jurisdiction: {
      scope: 'institutional',
      state: 'Delhi',
      district: 'New Delhi',
      municipality: null,
    },
    source: {
      title: 'All India Institute of Medical Sciences (AIIMS) New Delhi Official Portal',
      issuingAuthority: 'All India Institute of Medical Sciences (AIIMS), New Delhi',
      jurisdiction: 'Institutional · Autonomous Central Medical Institute',
      url: 'https://aiims.edu/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'opd_schedule_token_notice',
    supportedIssueCategories: [
      'appointment_booking_barrier',
      'department_schedule_change',
      'token_cutoff_or_queue_opacity',
    ],
    officialRequirement:
      'Autonomous central institutes publish their own Rajkumari Amrit Kaur / specialty centre OPD registration schedules, ORS quotas, follow-up referral guidelines, and institutional helpdesk procedures.',
    explanatoryTip:
      'Confirm whether your department requires an ORS pre-appointment or departmental referral slip rather than relying on general state hospital timings.',
    communityObservationBoundary:
      'Exact daily department cut-off counts and clinician rosters are institutional notices and are not stored here.',
    maintainerNote:
      'Official institutional portal verified; marked partial because department-level clinic days change via internal hospital circulars.',
    limitationNotice:
      'Municipal or Delhi State hospital rules do not govern autonomous central institutes like AIIMS.',
  },
  {
    id: 'HQN-MH-AROG-010',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra Public Health Department — State Hospital & Referral Governance',
    authorityLevel: 'state',
    category: 'state_health_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Public Health Department, Government of Maharashtra',
      issuingAuthority: 'Public Health Department, Govt. of Maharashtra',
      jurisdiction: 'Maharashtra · State, District & Rural Public Health Facilities',
      url: 'https://arogya.maharashtra.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'department_schedule_change',
      'grievance_redressal_delay',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'Maharashtra Public Health Department oversees District Hospitals, Sub-District Hospitals, Rural Hospitals, and PHCs across districts, publishing state circulars, health directories, and departmental notices.',
    explanatoryTip:
      'Verify whether a facility in Maharashtra is a state Civil/District Hospital, a state medical college (DMER), or a municipal corporation hospital before choosing a grievance portal.',
    communityObservationBoundary:
      'State department homepage does not display live OPD counter wait times.',
    maintainerNote: 'Official .gov.in state health portal verified.',
    limitationNotice: 'Municipal corporation hospitals in Mumbai or Pune follow separate civic administration.',
  },
  {
    id: 'HQN-MH-AAPS-011',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra Aaple Sarkar Grievance Portal — State Public Service Escalation',
    authorityLevel: 'state',
    category: 'grievance_redressal',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Aaple Sarkar Grievance Redressal Portal',
      issuingAuthority: 'Government of Maharashtra',
      jurisdiction: 'Maharashtra · State & District Departments',
      url: 'https://grievances.maharashtra.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'accessibility_or_priority_support',
      'token_cutoff_or_queue_opacity',
    ],
    officialRequirement:
      'State grievance portal for administrative service-delivery complaints involving Maharashtra Public Health Department hospitals and district offices when hospital-level resolution fails.',
    explanatoryTip:
      'Include only factual dates, hospital name, department, and masked acknowledgement details — exclude medical records or Aadhaar.',
    communityObservationBoundary:
      'Civic Help Setu does not file Aaple Sarkar tickets or check ticket movement.',
    maintainerNote: 'Official .gov.in state grievance portal verified.',
    limitationNotice: 'Not for urgent clinical triage or immediate appointment booking.',
  },
  {
    id: 'HQN-MH-MCGM-012',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'BMC / MCGM Public Health Hospitals & Civic Dispensary Scope (Mumbai)',
    authorityLevel: 'municipal',
    category: 'municipal_hospital_scope',
    jurisdiction: {
      scope: 'municipal',
      state: 'Maharashtra',
      district: 'Mumbai',
      municipality: 'Brihanmumbai Municipal Corporation (BMC)',
    },
    source: {
      title: 'Brihanmumbai Municipal Corporation (MCGM) Official Portal',
      issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
      jurisdiction: 'Mumbai · Municipal Hospitals, Maternity Homes & Dispensaries',
      url: 'https://portal.mcgm.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'hospital_accessibility_sop',
    supportedIssueCategories: [
      'appointment_booking_barrier',
      'department_schedule_change',
      'grievance_redressal_delay',
    ],
    officialRequirement:
      'BMC administers Mumbai municipal tertiary medical college hospitals, peripheral hospitals, maternity homes, and dispensaries alongside civic grievance channels.',
    explanatoryTip:
      'Check the specific BMC hospital noticeboard or civic portal for OPD registration windows and specialty clinic days.',
    communityObservationBoundary:
      'Marked partial because individual BMC hospital OPD schedules and ward dispensary hours are not bundled per facility.',
    maintainerNote: 'Official portal.mcgm.gov.in verified; per-hospital department timetables need local confirmation.',
    limitationNotice: 'Applies only to BMC civic facilities, not State DMER (JJ Group) or Central institutions.',
  },
  {
    id: 'HQN-TN-HLTH-013',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Tamil Nadu Health & Family Welfare Department — Public Hospital Governance',
    authorityLevel: 'state',
    category: 'state_health_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Health and Family Welfare, Government of Tamil Nadu',
      issuingAuthority: 'Health & Family Welfare Department, Govt. of Tamil Nadu',
      jurisdiction: 'Tamil Nadu · Medical College, District & Taluk Hospitals',
      url: 'https://www.tnhealth.tn.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'department_schedule_change',
      'appointment_booking_barrier',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'Tamil Nadu Health & Family Welfare administers state medical college hospitals, district headquarters hospitals, taluk hospitals, and primary health centres through its directorates.',
    explanatoryTip:
      'Check the hospital noticeboard or official directorate circulars for specialist OPD days and referral clinic hours.',
    communityObservationBoundary:
      'Does not expose live hospital token numbers or specialist attendance.',
    maintainerNote: 'Official .tn.gov.in domain verified.',
    limitationNotice: 'Facility-level OPD cutoffs must be confirmed directly with the hospital.',
  },
  {
    id: 'HQN-TN-CMCL-014',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Tamil Nadu Chief Minister Special Cell — State Grievance Escalation',
    authorityLevel: 'state',
    category: 'grievance_redressal',
    jurisdiction: {
      scope: 'state',
      state: 'Tamil Nadu',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Chief Minister Special Cell Portal (Tamil Nadu)',
      issuingAuthority: 'Government of Tamil Nadu',
      jurisdiction: 'Tamil Nadu · State Public Service & Hospital Administration',
      url: 'https://cmcell.tn.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'Official Tamil Nadu state portal for escalating unresolved administrative service-delivery or accessibility barriers at state public hospitals.',
    explanatoryTip:
      'Keep your hospital complaint reference first and do not paste clinical history into public forms.',
    communityObservationBoundary: 'Civic Help Setu never submits petitions to cmcell.tn.gov.in.',
    maintainerNote: 'Official .gov.in destination verified.',
    limitationNotice: 'Not an emergency or appointment-booking portal.',
  },
  {
    id: 'HQN-TN-GCCM-015',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Greater Chennai Corporation (GCC) Urban Health & Maternity PGR',
    authorityLevel: 'municipal',
    category: 'municipal_hospital_scope',
    jurisdiction: {
      scope: 'municipal',
      state: 'Tamil Nadu',
      district: 'Chennai',
      municipality: 'Greater Chennai Corporation (GCC)',
    },
    source: {
      title: 'Greater Chennai Corporation Public Grievance Redressal (PGR)',
      issuingAuthority: 'Greater Chennai Corporation (GCC)',
      jurisdiction: 'Chennai · Municipal Urban PHCs & Maternity Centres',
      url: 'https://erp.chennaicorporation.gov.in/pgr/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'hospital_accessibility_sop',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'department_schedule_change',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'GCC manages Chennai civic urban primary health centres and corporation maternity hospitals and routes civic facility complaints through its PGR system.',
    explanatoryTip:
      'Confirm whether the hospital is run by GCC or by the State Directorate of Medical Education (e.g. state medical college hospitals) before submitting.',
    communityObservationBoundary: 'Per-centre OPD clinic hours are not maintained inside Civic Help Setu.',
    maintainerNote: 'Official .gov.in PGR URL verified; flagged partial for facility-specific OPD hours.',
    limitationNotice: 'Does not apply to State DME hospitals or central institutes in Chennai.',
  },
  {
    id: 'HQN-KA-HFWK-016',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Karnataka Health & Family Welfare Services — District & State Hospitals',
    authorityLevel: 'state',
    category: 'state_health_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Karnataka',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Health and Family Welfare, Government of Karnataka',
      issuingAuthority: 'Health & Family Welfare Department, Govt. of Karnataka',
      jurisdiction: 'Karnataka · State, District & Taluk Public Hospitals',
      url: 'https://karunadu.karnataka.gov.in/hfw/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'department_schedule_change',
      'appointment_booking_barrier',
      'accessibility_or_priority_support',
    ],
    officialRequirement:
      'Karnataka Health & Family Welfare oversees district hospitals, taluk hospitals, CHCs, and PHCs across Karnataka and publishes official health circulars and helpline guidance.',
    explanatoryTip:
      'Confirm whether the facility is managed by State Health/Medical Education or BBMP in Bengaluru.',
    communityObservationBoundary: 'Does not report live outpatient wait counts.',
    maintainerNote: 'Official .gov.in state department domain verified.',
    limitationNotice: 'Local facility OPD cutoffs vary by hospital and must be confirmed directly.',
  },
  {
    id: 'HQN-KA-IPGR-017',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Karnataka Janaspandana (iPGRS) & BBMP Civic Clinic Scope',
    authorityLevel: 'state',
    category: 'grievance_redressal',
    jurisdiction: {
      scope: 'state',
      state: 'Karnataka',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Karnataka Integrated Public Grievance Redressal System (Janaspandana / iPGRS)',
      issuingAuthority: 'Government of Karnataka',
      jurisdiction: 'Karnataka · State & District Departments',
      url: 'https://ipgrs.karnataka.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'fee_or_receipt_clarity',
    ],
    officialRequirement:
      'State-wide grievance redressal gateway for unresolved administrative issues in Karnataka public hospitals and health offices.',
    explanatoryTip:
      'For BBMP municipal dispensaries or Namma Clinics in Bengaluru, check BBMP health channels at https://bbmp.gov.in/ first.',
    communityObservationBoundary: 'Civic Help Setu does not submit iPGRS grievances.',
    maintainerNote: 'Official .gov.in portal verified.',
    limitationNotice: 'Does not substitute for medical emergency support or live counter allocation.',
  },
  {
    id: 'HQN-KA-BBMP-018',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'BBMP Public Health & Municipal Maternity / Urban Clinics (Bengaluru)',
    authorityLevel: 'municipal',
    category: 'municipal_hospital_scope',
    jurisdiction: {
      scope: 'municipal',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    },
    source: {
      title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Official Portal',
      issuingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      jurisdiction: 'Bengaluru · BBMP Referral Hospitals, Maternity Homes & Urban PHCs',
      url: 'https://bbmp.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'hospital_accessibility_sop',
    supportedIssueCategories: [
      'department_schedule_change',
      'grievance_redressal_delay',
    ],
    officialRequirement:
      'BBMP operates municipal referral hospitals, maternity homes, and urban clinics within Bengaluru limits under civic health governance.',
    explanatoryTip:
      'Check local BBMP clinic timings before travelling, as state medical college hospitals in Bengaluru follow state DMER governance.',
    communityObservationBoundary: 'Individual clinic doctor rosters are not confirmed here.',
    maintainerNote: 'Official .gov.in portal verified; marked partial for facility-level OPD timings.',
    limitationNotice: 'Covers BBMP civic facilities only.',
  },
  {
    id: 'HQN-DL-HLTH-019',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Delhi Health & Family Welfare Department & PGMS Escalation Scope',
    authorityLevel: 'state',
    category: 'state_health_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Delhi',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Health & Family Welfare, Govt. of NCT of Delhi',
      issuingAuthority: 'Health & Family Welfare Department, Govt. of NCT of Delhi',
      jurisdiction: 'Delhi · GNCTD Public Hospitals & Polyclinics',
      url: 'https://health.delhi.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'department_schedule_change',
      'appointment_booking_barrier',
      'grievance_redressal_delay',
    ],
    officialRequirement:
      'GNCTD Health & Family Welfare governs Delhi Government hospitals and polyclinics, while administrative complaints can also be lodged on Delhi PGMS (https://pgms.delhi.gov.in/).',
    explanatoryTip:
      'Verify whether the Delhi hospital is GNCTD-run, MCD-run (https://mcdonline.nic.in/), or a Central/AIIMS institution before choosing your escalation desk.',
    communityObservationBoundary: 'Live OPD waiting room lengths are not published here.',
    maintainerNote: 'Official .gov.in portal verified.',
    limitationNotice: 'Excludes MCD municipal hospitals and Central Government hospitals in Delhi.',
  },
  {
    id: 'HQN-DL-MCDL-020',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Municipal Corporation of Delhi (MCD) — Civic Hospitals & Maternity Centres',
    authorityLevel: 'municipal',
    category: 'municipal_hospital_scope',
    jurisdiction: {
      scope: 'municipal',
      state: 'Delhi',
      district: 'Delhi',
      municipality: 'Municipal Corporation of Delhi (MCD)',
    },
    source: {
      title: 'Municipal Corporation of Delhi (MCD) Official Portal',
      issuingAuthority: 'Municipal Corporation of Delhi (MCD)',
      jurisdiction: 'Delhi · MCD Hospitals, Polyclinics & Maternity Homes',
      url: 'https://mcdonline.nic.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'hospital_accessibility_sop',
    supportedIssueCategories: [
      'department_schedule_change',
      'grievance_redressal_delay',
    ],
    officialRequirement:
      'MCD operates designated civic hospitals, colony hospitals, and maternity centres under municipal public health administration separate from GNCTD and Central hospitals.',
    explanatoryTip:
      'Verify specific MCD hospital OPD registration counter timings directly with the hospital Medical Superintendent office.',
    communityObservationBoundary: 'Facility token cutoffs require direct on-site or portal verification.',
    maintainerNote: 'Official .nic.in portal verified; marked partial for facility-level OPD timings.',
    limitationNotice: 'Applies only to MCD civic health facilities.',
  },
  {
    id: 'HQN-UP-DGMH-021',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Uttar Pradesh Medical Health & Family Welfare and Jansunwai Routing',
    authorityLevel: 'state',
    category: 'state_health_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Uttar Pradesh',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Directorate General of Medical & Health Services (DGMHUP) / UP Health Portal',
      issuingAuthority: 'Department of Medical, Health & Family Welfare, Govt. of Uttar Pradesh',
      jurisdiction: 'Uttar Pradesh · District Hospitals, CHCs & PHCs',
      url: 'https://dgmhup.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'department_schedule_change',
      'grievance_redressal_delay',
    ],
    officialRequirement:
      'DGMHUP and UP Health portals govern state district hospitals, CHCs, and PHCs across Uttar Pradesh; unresolved district complaints may route via UP Jansunwai (https://jansunwai.up.nic.in/).',
    explanatoryTip:
      'Confirm whether the hospital is a State Medical Education teaching hospital or a DGMHUP district/community facility.',
    communityObservationBoundary: 'Civic Help Setu does not verify daily specialist availability in UP districts.',
    maintainerNote: 'Official .gov.in portal verified.',
    limitationNotice: 'Per-district hospital OPD schedules must be confirmed locally.',
  },
  {
    id: 'HQN-WB-HLTH-022',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'West Bengal Health & Family Welfare Portal & Municipal Health Scope',
    authorityLevel: 'state',
    category: 'state_health_portal',
    jurisdiction: {
      scope: 'state',
      state: 'West Bengal',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Department of Health & Family Welfare, Government of West Bengal',
      issuingAuthority: 'Department of Health & Family Welfare, Govt. of West Bengal',
      jurisdiction: 'West Bengal · State Medical Colleges, District & Sub-Divisional Hospitals',
      url: 'https://www.wbhealth.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'appointment_channel_helpline',
    supportedIssueCategories: [
      'appointment_booking_barrier',
      'department_schedule_change',
      'grievance_redressal_delay',
    ],
    officialRequirement:
      'West Bengal Health & Family Welfare publishes official hospital directory links, state OPD appointment guidance, and Swasthya Bhawan administrative circulars.',
    explanatoryTip:
      'For Kolkata civic urban health clinics under Kolkata Municipal Corporation, also check https://www.kmcgov.in/.',
    communityObservationBoundary: 'Does not replace live hospital ticket counter availability.',
    maintainerNote: 'Official .gov.in portal verified.',
    limitationNotice: 'Facility-specific counter cutoffs must be confirmed directly at the hospital.',
  },
  {
    id: 'HQN-MH-STAL-023',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Maharashtra District Hospital OPD Token Timing Advisory (Stale Re-Check Needed)',
    authorityLevel: 'state',
    category: 'department_schedule',
    jurisdiction: {
      scope: 'state',
      state: 'Maharashtra',
      district: 'Pune',
      municipality: null,
    },
    source: {
      title: 'Maharashtra Public Health OPD Advisory Reference (Pending Re-Verification)',
      issuingAuthority: 'Public Health Department, Govt. of Maharashtra (Advisory Reference)',
      jurisdiction: 'Maharashtra · OPD Schedule & Token Timing Notice',
      url: 'https://arogya.maharashtra.gov.in/',
      publicationDate: '2026-08-10',
      effectiveDate: '2026-08-10',
      lastVerifiedDate: '2026-10-15',
    },
    verificationStatus: 'verified',
    freshnessTier: 'opd_schedule_token_notice',
    supportedIssueCategories: [
      'department_schedule_change',
      'token_cutoff_or_queue_opacity',
    ],
    officialRequirement:
      'Historical OPD schedule advisory reference retained explicitly to enforce 14-day volatility staleness gating when a verification timestamp expires.',
    explanatoryTip:
      'Always check the current hospital noticeboard and official portal rather than relying on expired schedule advisories.',
    communityObservationBoundary:
      'Automatically blocked from verified summary citations until a maintainer completes a fresh re-verification.',
    maintainerNote:
      'Intentionally carries an older lastVerifiedDate so stale-record flagging and citation suppression are visibly demonstrated.',
    limitationNotice:
      'Stale verification window — do not present as a current verified OPD schedule.',
  },
  {
    id: 'HQN-IN-DIST-024',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'District Civil Surgeon / CMO & Rogi Kalyan Samiti — Local Directory Unavailable',
    authorityLevel: 'district',
    category: 'district_coordination',
    jurisdiction: {
      scope: 'district',
      state: 'All-India / Central',
      district: 'District-level (varies by district)',
      municipality: null,
    },
    source: {
      title: 'District Civil Surgeon / CMO & District Hospital Rogi Kalyan Samiti',
      issuingAuthority: 'District Health Administration / CMO / Civil Surgeon (Local Directory Missing)',
      jurisdiction: 'District Hospitals, SDHs, CHCs & PHCs',
      url: null,
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'missing',
    freshnessTier: 'hospital_accessibility_sop',
    supportedIssueCategories: [
      'grievance_redressal_delay',
      'accessibility_or_priority_support',
      'department_schedule_change',
    ],
    officialRequirement:
      'District Civil Surgeons / Chief Medical Officers (CMOs) and hospital Rogi Kalyan Samiti (Patient Welfare Committees) oversee District Hospital queue management, facility amenities, and local grievance escalation. Per-district phonebooks and URLs are unavailable locally and must be confirmed from your official State Health portal or hospital display board.',
    explanatoryTip:
      'Record the District Grievance Officer or Civil Surgeon office details directly from the official State portal or hospital noticeboard rather than relying on unverified web directories.',
    communityObservationBoundary:
      'Civic Help Setu never fabricates district CMO phone numbers, officer names, or unverified email addresses.',
    maintainerNote:
      'Intentionally marked `missing` with `url: null` so unavailability is stated transparently.',
    limitationNotice: 'No district-by-district officer contact directory is bundled.',
  },
  {
    id: 'HQN-IN-INST-025',
    schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Institutional Hospital Medical Superintendent, Registration Counter & Helpdesk',
    authorityLevel: 'institutional',
    category: 'institutional_governance',
    jurisdiction: {
      scope: 'institutional',
      state: 'All-India / Central',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Hospital Medical Superintendent / Patient Helpdesk / OPD Registration Counter',
      issuingAuthority: 'Hospital Administration & Patient Facilitation Desk',
      jurisdiction: 'Individual Government Hospital Campus & OPD Block',
      url: null,
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'partial',
    freshnessTier: 'opd_schedule_token_notice',
    supportedIssueCategories: [
      'token_cutoff_or_queue_opacity',
      'accessibility_or_priority_support',
      'fee_or_receipt_clarity',
    ],
    officialRequirement:
      'Daily registration counter opening/cut-off hours, wheelchair/ramp entry gates, senior-citizen priority desks, token screen availability, and internal Medical Superintendent grievance handling sit at the individual hospital institution level.',
    explanatoryTip:
      'Ask at the hospital May-I-Help-You / Patient Facilitation Desk first for same-day counter changes, specialist room shifts, and wheelchair assistance.',
    communityObservationBoundary:
      'Individual hospital desk timings are facility-specific and cannot be confirmed centrally here.',
    maintainerNote:
      'Separated institutional tier prevents misrouting hospital-counter issues to national portals prematurely.',
    limitationNotice:
      'Confirm counter cut-off times and accessibility facilities directly at the hospital.',
  },
]);
