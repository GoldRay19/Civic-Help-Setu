/**
 * @file catalog.js
 * @description Structured civic data for the Public Hospital Medical Record Copy Request
 * and Delay Escalation Guide (#5473). Separates general guidance, facility-specific policy,
 * and applicable legal rights, and includes only verified public health-department or
 * statutory procedure links.
 */

export const EMERGENCY_CARE_DISCLAIMER =
  'Emergency-care disclaimer: This tool is not for urgent clinical decisions. It provides administrative guidance for requesting copies of hospital records and tracking delays. If a patient needs urgent medical care, emergency clinical review, or immediate transfer coordination, contact emergency services (112 / 108) or the treating hospital emergency desk right away.';

export const PRIVACY_FIRST_NOTICE =
  'Privacy-first workspace: Do not upload complete medical files or share portal passwords, OTPs, or ABHA credentials. All tracking notes stay in your browser only and personal identifiers are redacted from exported summaries by default.';

export const RECORD_CATEGORIES = Object.freeze([
  {
    id: 'discharge_summaries',
    label: 'Discharge Summaries',
    coreChecklist: true,
    departmentSource: 'Treating Ward / Medical Records Department (MRD)',
    explanation:
      'Summarizes admission dates, clinical course summary, procedures noted at discharge, and follow-up instructions issued when leaving inpatient care or transferring wards.',
    verificationTips: [
      'Check admission date, discharge/transfer date, ward/unit name, and treating unit sign-off.',
      'Confirm continuation pages are numbered (e.g. "Page 1 of 3") so no trailing advice page is missing.',
    ],
    partialCopyRisk:
      'Draft or unauthenticated ward slips may omit continuation pages or final discharge medication advice.',
  },
  {
    id: 'investigation_reports',
    label: 'Investigation Reports',
    coreChecklist: true,
    departmentSource: 'Central Laboratory / Pathology / Radiology / MRD Archive',
    explanation:
      'Laboratory blood/biochemistry/pathology reports, microbiology cultures, ECG/ECHO printouts, and written radiology (X-ray, USG, CT, MRI) reports.',
    verificationTips: [
      'Match test request dates against report dates so pending or outsourced lab panels are not silently skipped.',
      'Note separately whether radiology written reports vs imaging films/CDs are covered by the facility copy fee.',
    ],
    partialCopyRisk:
      'Radiology departments and central labs often archive separately from ward indoor files, causing partial MRD copies.',
  },
  {
    id: 'prescriptions',
    label: 'Prescriptions',
    coreChecklist: true,
    departmentSource: 'OPD Consultation Desk / Ward Drug Chart / Hospital Pharmacy',
    explanation:
      'Outpatient prescription slips, inpatient daily treatment/drug administration sheets, and discharge medication lists.',
    verificationTips: [
      'Check that both front and back of OPD slips or multi-day IPD treatment sheets were photocopied.',
      'Verify date stamps and prescribing department stamp are legible.',
    ],
    partialCopyRisk:
      'Double-sided OPD cards and multi-page IPD nurse medication charts frequently lose reverse-side pages during copying.',
  },
  {
    id: 'billing_records',
    label: 'Billing Records',
    coreChecklist: true,
    departmentSource: 'Hospital Accounts / Cash Counter / Public Scheme Desk (PM-JAY / State Scheme)',
    explanation:
      'Itemised inpatient/outpatient bills, user-charge receipts, diagnostic fee slips, implant/consumable bills, and scheme pre-authorization or waiver slips.',
    verificationTips: [
      'Request an itemised breakdown alongside consolidated cash receipts.',
      'For free/subsidized public schemes, ask for the zero-balance or scheme settlement slip if applicable.',
    ],
    partialCopyRisk:
      'Consolidated cash receipts may omit diagnostic or pharmacy sub-receipts unless explicitly listed in the request.',
  },
  {
    id: 'transfer_referral_notes',
    label: 'Facility Transfer & Referral Notes',
    coreChecklist: false,
    departmentSource: 'Emergency / Casualty / Referring Ward & Receiving Hospital Desk',
    explanation:
      'Referral slips, inter-hospital transfer notes, and stabilization/vitals handover sheets sent when moving a patient between public facilities.',
    verificationTips: [
      'Distinguish the immediate clinical handover copy sent with the ambulance from the full archival indoor record requested later from MRD.',
    ],
    partialCopyRisk:
      'Ambulance referral slips often summarize only vitals and reason for referral while detailed inpatient sheets stay at the sending hospital MRD.',
  },
]);

export const REQUESTER_SCENARIOS = Object.freeze([
  {
    id: 'patient_self',
    label: 'Patient (Self — Adult)',
    assumesAuthority: false,
    summary:
      'Competent adult patient requesting copies of their own outpatient or inpatient public hospital records.',
    authorityRule:
      'Identity verification is still required at the Medical Records Department (MRD) or portal desk before releasing confidential health records.',
    requiredEvidence: [
      'Government-issued photo ID of the patient',
      'OPD card, discharge slip, or UHID/IPD reference number (entered on official form only, not uploaded here)',
      'Signed written copy request specifying record categories and date range',
    ],
    cautions: [
      'Keep an acknowledgement slip with date and diary/token number before leaving the MRD counter.',
    ],
  },
  {
    id: 'minor_parent_guardian',
    label: 'Minor Patient (<18) — Parent or Legal Guardian',
    assumesAuthority: false,
    summary:
      'Request on behalf of a patient under 18 years of age. Authority is never assumed for an accompanying adult without documentary linkage.',
    authorityRule:
      'Public hospitals require proof of parental relationship or a valid legal guardianship order; non-guardian relatives or family friends cannot be assumed authorized.',
    requiredEvidence: [
      'Photo ID of the applying parent or court-appointed legal guardian',
      'Document linking parent/guardian to the minor (birth certificate, hospital birth record, school/ration linkage, or guardianship order)',
      'Minor patient hospital registration / OPD / IPD reference on the official facility form',
      'Signed application stating relationship and specific records requested',
    ],
    cautions: [
      'Do not assume an uncle, aunt, adult sibling, or caregiver has automatic authority without legal guardianship or written parental/court documentation.',
      'Sensitive adolescent clinical notes may be subject to additional facility Medical Superintendent review under applicable policy.',
    ],
  },
  {
    id: 'authorized_representative',
    label: 'Authorized Representative of Adult Patient',
    assumesAuthority: false,
    summary:
      'Third party (relative, caregiver, or advocate) requesting copies on behalf of an adult patient. Authority is never assumed.',
    authorityRule:
      'A representative has zero automatic right to a patient’s medical records without explicit signed patient authorization (or documented incapacity/court/medical board verification under facility policy).',
    requiredEvidence: [
      'Signed authorization/consent letter from the patient naming the representative, record categories, and date range',
      'Self-attested photo ID copy of the patient (or facility-verified incapacity attestation if patient cannot sign)',
      'Original photo ID of the representative for counter verification',
      'Hospital visit/admission reference details on the official request form',
    ],
    cautions: [
      'If the patient is incapacitated or in ICU, confirm with the Medical Superintendent / MRD officer whether a treating-doctor attestation or legal guardian certificate is required.',
      'Generic "family member" status alone does not grant authority.',
    ],
  },
  {
    id: 'deceased_legal_heir',
    label: 'Deceased Patient’s Records — Legal Heir / Next of Kin',
    assumesAuthority: false,
    summary:
      'Request for records of a deceased patient. Facilities verify death documentation and legal-heir/next-of-kin standing without assuming authority.',
    authorityRule:
      'Confidentiality obligations continue after death; facilities require death proof and relationship/legal-heir verification, and medico-legal (MLC) or post-mortem records follow separate statutory clearance.',
    requiredEvidence: [
      'Copy of official Death Certificate or hospital death summary/intimation',
      'Photo ID of the applicant',
      'Proof of relationship / legal heir status or notarized family no-objection / succession document as required by facility policy',
      'Written application addressed to the Medical Superintendent / MRD Officer stating purpose and record list',
    ],
    cautions: [
      'Medico-legal case (MLC) files and post-mortem reports are often restricted to police/court requisition or specific statutory procedures rather than routine MRD counters.',
      'Facility policy may require Medical Superintendent countersignature before release.',
    ],
  },
  {
    id: 'facility_transfer',
    label: 'Facility Transfer / Inter-Hospital Referral',
    assumesAuthority: false,
    summary:
      'Tracking records when a patient is transferred or referred from one public health facility to another.',
    authorityRule:
      'An urgent clinical transfer note is meant for continuity at the receiving hospital, whereas complete indoor records require a separate formal MRD copy request with patient or authorized representative consent.',
    requiredEvidence: [
      'Referral / transfer slip showing sending and receiving facility names and transfer date',
      'Patient ID or authorized representative / guardian proof (never assumed automatically for non-patient collectors)',
      'Separate checklist tracking what arrived with the patient vs what remains at the sending facility MRD',
    ],
    cautions: [
      'Receiving hospitals rarely pull old inpatient sheets automatically from the sending hospital; file a formal MRD request at the sending hospital for missing pages or investigation reports.',
      'For urgent ongoing care decisions, contact the treating clinical team directly—do not rely on this administrative guide.',
    ],
  },
]);

export const PUBLIC_FACILITIES = Object.freeze([
  {
    id: 'central_tertiary_aiims',
    name: 'Central Government Tertiary Teaching Hospital (e.g., AIIMS / PGIMER / JIPMER pattern)',
    jurisdictionLevel: 'Central Autonomous / MoHFW',
    generalGuidance: [
      'Submit a written, itemized request specifying exact admission/OPD dates rather than asking verbally for "the whole file".',
      'Always collect a stamped counter receipt or diary number before leaving the Medical Records Department (MRD).',
    ],
    facilitySpecificPolicy: {
      mrdDeskWindow: 'MRD Counter (typically Monday–Friday working hours, Saturday half-day; verify local hospital notice board).',
      copyFeeRule: 'Facility-prescribed per-page photocopying or CD/film charges apply; some facilities waive discharge summary first copy.',
      turnaroundNorm: 'Standard MRD indoor copy processing generally runs 3–7 working days after identity and authorization verification.',
      specialNotes: 'Medico-legal (MLC) records and ICU/deceased files typically require Medical Superintendent (MS) approval.',
    },
    applicableLegalRights: [
      {
        citation: 'IMC / NMC Code of Medical Ethics, Regulation 1.3.2',
        scope: 'Indoor patient records',
        ruleSummary:
          'Upon request by the patient or authorized attendant, indoor patient medical records must be provided within 72 hours.',
        bindingNature: 'Statutory professional conduct regulation (India)',
      },
      {
        citation: 'MoHFW Charter of Patients’ Rights',
        scope: 'Right to information & copies of case papers',
        ruleSummary:
          'Recognizes patient right to receive copies of case papers, indoor records, investigation reports, and itemised bills.',
        bindingNature: 'National guidance framework adopted across central/state advisories',
      },
      {
        citation: 'Right to Information (RTI) Act, 2005 (Sections 6 & 7)',
        scope: 'Public authorities (excluding third-party exempt personal data unless authorized)',
        ruleSummary:
          'Public hospitals are public authorities; CPIO must respond within 30 days (48 hours if life or liberty is directly concerned), subject to Section 8(1)(j) privacy exemptions for third parties.',
        bindingNature: 'Central statute',
      },
    ],
    requestChannels: [
      {
        id: 'mrd_counter',
        name: 'Hospital Medical Records Department (MRD) Counter',
        channelType: 'In-person / Authorized representative',
        procedureNote: 'Submit written request with ID & authorization proof; obtain dated diary/acknowledgement slip.',
        verified: true,
        verifiedAt: '2026-10-15',
        authority: 'Hospital Administration / MRD',
        url: 'https://www.aiims.edu/',
      },
      {
        id: 'abdm_digital',
        name: 'ABDM Patient-Consented Digital Health Record Framework',
        channelType: 'Official digital health information ecosystem',
        procedureNote: 'Where the facility is ABDM-enabled, records can be linked via patient-initiated consent without sharing passwords or OTPs with third parties.',
        verified: true,
        verifiedAt: '2026-10-15',
        authority: 'National Health Authority (ABDM)',
        url: 'https://abdm.gov.in/',
      },
    ],
    escalationLadder: [
      {
        step: 1,
        triggerDays: 3,
        title: 'Medical Records Officer (MRO) / MRD In-Charge Follow-Up',
        action: 'Present acknowledgement slip / diary number and cite the 72-hour indoor record norm (NMC Reg 1.3.2) or ask for written reason for delay/partial pages.',
        verifiedUrl: 'https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/',
        authority: 'National Medical Commission (Regulation 1.3.2)',
        verifiedAt: '2026-10-15',
      },
      {
        step: 2,
        triggerDays: 7,
        title: 'Medical Superintendent (MS) / Hospital Grievance Cell',
        action: 'Submit written escalation referencing MRD diary number, missing categories/pages, and representative/guardian proof.',
        verifiedUrl: 'https://mohfw.gov.in/',
        authority: 'Ministry of Health & Family Welfare',
        verifiedAt: '2026-10-15',
      },
      {
        step: 3,
        triggerDays: 15,
        title: 'CPGRAMS Public Grievance or RTI Application (CPIO)',
        action: 'File a central public grievance on CPGRAMS or an RTI application to the hospital CPIO (only for your own or legally authorized records; redact unnecessary sensitive details in public narratives).',
        verifiedUrl: 'https://pgportal.gov.in/',
        authority: 'Department of Administrative Reforms & Public Grievances (CPGRAMS)',
        verifiedAt: '2026-10-15',
      },
      {
        step: 4,
        triggerDays: 30,
        title: 'RTI Online First Appeal / Statutory Medical Council Complaint',
        action: 'If an RTI application receives no response within 30 days or is improperly denied, file First Appeal; for NMC Reg 1.3.2 breach, refer to statutory medical council grievance procedure.',
        verifiedUrl: 'https://rtionline.gov.in/',
        authority: 'RTI Online (Government of India)',
        verifiedAt: '2026-10-15',
      },
    ],
  },
  {
    id: 'state_district_medical_college',
    name: 'State District Hospital / State Medical College Hospital',
    jurisdictionLevel: 'State Directorate of Health Services / Medical Education',
    generalGuidance: [
      'Separate ward discharge queries from old archive requests: wards handle current admissions, while archived files move to the MRD room.',
      'Ask for a written defect/missing-page memo if the counter says a lab or radiology sheet has not reached MRD yet.',
    ],
    facilitySpecificPolicy: {
      mrdDeskWindow: 'District Hospital Medical Record Cell / Rogi Kalyan Samiti Helpdesk during OPD hours.',
      copyFeeRule: 'State health department user-charge notification governs copy/CD rates; BPL/priority exemptions depend on state order.',
      turnaroundNorm: 'Typically 3–10 working days depending on whether records are in ward custody or central MRD archive.',
      specialNotes: 'Deceased patient or inter-district transfer files often require Civil Surgeon / Medical Superintendent counter-endorsement.',
    },
    applicableLegalRights: [
      {
        citation: 'IMC / NMC Code of Medical Ethics, Regulation 1.3.2',
        scope: 'Indoor patient records',
        ruleSummary:
          'Medical records of indoor patients should be supplied within 72 hours upon request by the patient or authorized attendant.',
        bindingNature: 'Statutory professional conduct regulation (India)',
      },
      {
        citation: 'National Health Mission (NHM) & Rogi Kalyan Samiti Patient Charter',
        scope: 'District & sub-district public health facilities',
        ruleSummary:
          'Supports transparent grievance desks, discharge documentation, and fee transparency at public health facilities.',
        bindingNature: 'Programmatic / administrative charter',
      },
      {
        citation: 'Right to Information (RTI) Act, 2005 (State Public Authorities)',
        scope: 'Public hospitals funded/controlled by State Government',
        ruleSummary:
          'State PIO must respond within 30 days (48 hours for life/liberty urgency), observing patient confidentiality rules for third-party applicants.',
        bindingNature: 'Central statute applicable to State public authorities',
      },
    ],
    requestChannels: [
      {
        id: 'state_mrd_helpdesk',
        name: 'Facility MRD / Rogi Kalyan Samiti Grievance Desk',
        channelType: 'In-person / Registered post with acknowledgement due',
        procedureNote: 'Submit written request and retain stamped photocopy or postal receipt.',
        verified: true,
        verifiedAt: '2026-10-15',
        authority: 'National Health Mission / State Health Facility Framework',
        url: 'https://nhm.gov.in/',
      },
      {
        id: 'state_cpgrams',
        name: 'CPGRAMS (State-Linked Public Grievance Portal)',
        channelType: 'Official online grievance route',
        procedureNote: 'Routes state health department grievances with a trackable registration number; never upload raw clinical files or credentials.',
        verified: true,
        verifiedAt: '2026-10-15',
        authority: 'CPGRAMS (GoI / State Integration)',
        url: 'https://pgportal.gov.in/',
      },
    ],
    escalationLadder: [
      {
        step: 1,
        triggerDays: 3,
        title: 'MRD Officer / Nursing Superintendent Check',
        action: 'Verify whether ward files, lab registers, or radiology reports have been collated into MRD; record exact missing items.',
        verifiedUrl: 'https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/',
        authority: 'National Medical Commission (Regulation 1.3.2)',
        verifiedAt: '2026-10-15',
      },
      {
        step: 2,
        triggerDays: 7,
        title: 'Medical Superintendent / Chief Medical Officer (CMO) / Civil Surgeon',
        action: 'Escalate in writing with acknowledgement date, missing page list, and authorization proof.',
        verifiedUrl: 'https://nhm.gov.in/',
        authority: 'National Health Mission Public Facility Guidelines',
        verifiedAt: '2026-10-15',
      },
      {
        step: 3,
        triggerDays: 15,
        title: 'State Health Department / CPGRAMS Escalation',
        action: 'Log delay or unresolved partial copy on CPGRAMS / State Health Grievance portal using redacted case metadata.',
        verifiedUrl: 'https://pgportal.gov.in/',
        authority: 'CPGRAMS Public Grievance Portal',
        verifiedAt: '2026-10-15',
      },
    ],
  },
  {
    id: 'municipal_general_hospital',
    name: 'Municipal Corporation General / Maternity Public Hospital',
    jurisdictionLevel: 'Urban Local Body / Municipal Health Department',
    generalGuidance: [
      'For maternity, pediatric, or minor records, bring birth/parentage linkage documents alongside guardian ID.',
      'For billing or scheme exemption queries, check both the Accounts Cash Counter and Scheme Helpdesk.',
    ],
    facilitySpecificPolicy: {
      mrdDeskWindow: 'Hospital Medical Record Office / Deputy Medical Superintendent Desk.',
      copyFeeRule: 'Municipal schedule of charges applies; verify whether certified copy vs plain photocopy fee differs.',
      turnaroundNorm: '3–7 working days for recent admissions; older archived registers may take 10–15 days.',
      specialNotes: 'Birth/death record certificates are separate from clinical indoor sheets and go through the municipal registrar desk.',
    },
    applicableLegalRights: [
      {
        citation: 'IMC / NMC Code of Medical Ethics, Regulation 1.3.2',
        scope: 'Indoor patient records',
        ruleSummary:
          'Mandates provision of indoor patient medical records within 72 hours of request by patient or authorized attendant.',
        bindingNature: 'Statutory professional conduct regulation (India)',
      },
      {
        citation: 'MoHFW Charter of Patients’ Rights',
        scope: 'Access to clinical records & itemised billing',
        ruleSummary:
          'Establishes patient entitlement to discharge summaries, investigation reports, prescriptions, and itemised bills.',
        bindingNature: 'National guidance framework',
      },
    ],
    requestChannels: [
      {
        id: 'municipal_mrd_desk',
        name: 'Municipal Hospital MRD / Administrative Counter',
        channelType: 'In-person written request',
        procedureNote: 'Obtain diary number with date stamp; note any missing pages immediately upon collection.',
        verified: true,
        verifiedAt: '2026-10-15',
        authority: 'MoHFW Public Health Facility Guidance',
        url: 'https://mohfw.gov.in/',
      },
    ],
    escalationLadder: [
      {
        step: 1,
        triggerDays: 3,
        title: 'MRD In-Charge Follow-Up',
        action: 'Follow up with diary receipt and ask for written date of availability.',
        verifiedUrl: 'https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/',
        authority: 'National Medical Commission (Regulation 1.3.2)',
        verifiedAt: '2026-10-15',
      },
      {
        step: 2,
        triggerDays: 10,
        title: 'Medical Superintendent & Municipal Health Officer',
        action: 'Submit written complaint referencing request date, missing record categories, and prior follow-up dates.',
        verifiedUrl: 'https://pgportal.gov.in/',
        authority: 'CPGRAMS / Public Health Grievance Channel',
        verifiedAt: '2026-10-15',
      },
    ],
  },
]);

export const RESPONSE_STATUSES = Object.freeze([
  { id: 'draft', label: 'Draft (not yet submitted)' },
  { id: 'submitted_pending_ack', label: 'Submitted — awaiting acknowledgement slip' },
  { id: 'acknowledged', label: 'Acknowledged with diary / reference number' },
  { id: 'partial_copy_issued', label: 'Partial copy issued — missing pages or reports' },
  { id: 'delayed_no_response', label: 'Delayed — no response within expected window' },
  { id: 'facility_transfer_pending', label: 'Facility transfer — awaiting sending hospital MRD' },
  { id: 'escalated', label: 'Escalated to Medical Superintendent / Health Dept / RTI' },
  { id: 'resolved_complete', label: 'Resolved — complete requested copies verified' },
  { id: 'closed_with_written_reason', label: 'Closed with written facility explanation' },
]);

export const REDACTION_GUIDANCE_ITEMS = Object.freeze([
  {
    id: 'redact_ids',
    title: 'Mask full Aadhaar, PAN, ABHA, and phone/email in follow-up summaries',
    detail:
      'Keep full UHID/IPD numbers only on the official hospital counter form or verified portal. Mask them in printed escalation logs or third-party notes.',
  },
  {
    id: 'no_credentials',
    title: 'Never share passwords, PINs, or OTPs',
    detail:
      'Hospital MRD counters, ABDM apps, and RTI portals never require you to hand over an account password or OTP to a helper or intermediary.',
  },
  {
    id: 'no_full_file_upload',
    title: 'Never upload complete medical files into unverified tools',
    detail:
      'Track record categories, page counts, and missing-page numbers locally instead of uploading scans of clinical notes or lab reports.',
  },
  {
    id: 'scope_minimization',
    title: 'Specify exact date range and record types',
    detail:
      'Listing only the needed admission dates and categories (discharge summary, labs, prescriptions, billing) speeds MRD retrieval and limits unnecessary exposure.',
  },
]);
