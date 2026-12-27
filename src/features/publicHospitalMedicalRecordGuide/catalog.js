/**
 * @file catalog.js
 * @description Structured civic data for the Public Hospital Medical Record Copy Request
 * and Delay Escalation Guide (#5493). Separates general guidance, unverified local policy,
 * and official national source text. Facility-specific channels are intentionally absent
 * until an authority-specific procedure can be reviewed.
 */

export const EMERGENCY_CARE_DISCLAIMER =
  'Emergency-care disclaimer: This tool is not for urgent clinical decisions. It provides administrative guidance for requesting copies of hospital records and tracking follow-ups. If a patient needs urgent medical care, emergency clinical review, or immediate transfer coordination, contact local emergency services or the treating hospital directly.';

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
      'Check whether all continuation pages and final discharge instructions requested are present.',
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
      'Ask whether the requested laboratory or imaging reports are held by another unit or supplied separately.',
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
      'Check whether all sides and pages of the requested prescription or medication record are included.',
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
      'Compare the copy received with the itemized bill and any separate receipts you requested.',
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
      'Ask both facilities which records accompanied the transfer and where any requested copies are held.',
  },
]);

export const POLICY_SOURCES = Object.freeze([
  {
    id: 'nmc-records-regulation',
    title: 'Indian Medical Council (Professional Conduct, Etiquette and Ethics) Regulations, 2002, Regulation 1.3.2',
    issuingAuthority: 'National Medical Commission',
    jurisdiction: 'India (national professional regulation)',
    publicationDate: '2002-04-06',
    effectiveDate: '2002-04-06',
    lastVerifiedDate: '2026-12-26',
    canonicalUrl: 'https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'The NMC page says the 2002 regulations were amended through 8 October 2016. NMC notification dated 23 August 2023 held the 2023 professional-conduct regulations in abeyance and adopted the 2002 regulations. Regulation 1.3.2 addresses requests to registered medical practitioners for indoor-patient records; this guide does not decide how it applies to a particular facility or case.',
  },
  {
    id: 'mohfw-patient-rights-charter',
    title: 'Charter of Patients’ Rights and Responsibilities',
    issuingAuthority: 'Ministry of Health and Family Welfare, Clinical Establishments Division',
    jurisdiction: 'India; charter framework, local adoption and applicability may vary',
    publicationDate: '2021-08-23',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-26',
    canonicalUrl: 'https://clinicalestablishments.mohfw.gov.in/sites/default/files/2023-06/3181.pdf',
    status: 'guidance_with_scope_caveat',
    scopeNote:
      'The charter describes access to copies of case papers, patient records, investigation reports and itemized bills. It is guidance; confirm current applicability and local process with the competent health authority or facility.',
  },
  {
    id: 'nmc-2023-abeyance-notice',
    title: 'NMC Registered Medical Practitioner (Professional Conduct) (Amendment) Regulations, 2023',
    issuingAuthority: 'National Medical Commission, Ethics and Medical Registration Board',
    jurisdiction: 'India (national professional regulation)',
    publicationDate: '2023-08-23',
    effectiveDate: '2023-08-23',
    lastVerifiedDate: '2026-12-26',
    canonicalUrl: 'https://www.nmc.org.in/ActivitiWebClient/open/getDocument?path=%2FDocuments%2FPublic%2FPortal%2FLatestNews%2F248297.pdf',
    status: 'verified_context',
    scopeNote:
      'This notification says the 2023 professional-conduct regulations were held in abeyance and the 2002 regulations were adopted with immediate effect. It is included to make the cited regulation’s current source context visible.',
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
      'The facility may verify identity before releasing confidential records. Confirm its current process directly; this guide does not collect identity documents or decide access.',
    requiredEvidence: [
      'Ask the facility which identity check it uses; do not enter an identity number here',
      'Ask whether an OPD card, discharge slip, or facility reference is useful on its official form',
      'Prepare a plain-language list of record categories and approximate dates',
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
      'Request on behalf of a patient under 18 years of age. Authority is not assumed for an accompanying adult.',
    authorityRule:
      'Rules for a minor’s records and accepted parent or guardian authority vary. Do not assume an accompanying adult is authorized; ask the facility what it accepts before sharing records or documents.',
    requiredEvidence: [
      'Ask the facility what relationship or guardianship proof, if any, it accepts',
      'Ask which low-risk reference is needed on the facility’s official request form',
      'Prepare record categories and approximate dates without entering the child’s identifiers here',
    ],
    cautions: [
      'A relative or caregiver’s relationship alone does not establish authority. Confirm custody, consent, privacy, and facility requirements directly.',
    ],
  },
  {
    id: 'authorized_representative',
    label: 'Authorized Representative of Adult Patient',
    assumesAuthority: false,
    summary:
      'Third party (relative, caregiver, or advocate) requesting copies on behalf of an adult patient. Authority is never assumed.',
    authorityRule:
      'This guide cannot decide whether a representative is authorized. Ask the facility what consent, representative authority, or incapacity documentation it accepts for this record and situation.',
    requiredEvidence: [
      'Ask whether patient consent or another authority document is needed and what form is accepted',
      'Ask how the facility handles a patient who cannot provide consent',
      'Ask what identity check is used; do not share IDs or medical records with this guide',
    ],
    cautions: [
      'Do not assume family status, ICU admission, or incapacity establishes authority. Confirm with the facility’s MRD or designated official.',
    ],
  },
  {
    id: 'deceased_legal_heir',
    label: 'Deceased Patient’s Records — Legal Heir / Next of Kin',
    assumesAuthority: false,
    summary:
      'Request concerning a deceased patient. The facility and applicable law determine whether and how records may be released.',
    authorityRule:
      'This guide does not determine who may receive a deceased person’s records. Ask the facility which authority documents and review route apply; medico-legal or post-mortem records may follow different processes.',
    requiredEvidence: [
      'Ask whether the facility requires proof of death and which form it accepts',
      'Ask how it establishes the requester’s authority, without sending documents through this guide',
      'Prepare the record categories and reason for the request for the official channel',
    ],
    cautions: [
      'Do not assume a next-of-kin relationship is sufficient. Ask the facility about any separate medico-legal or post-mortem process.',
    ],
  },
  {
    id: 'facility_transfer',
    label: 'Facility Transfer / Inter-Hospital Referral',
    assumesAuthority: false,
    summary:
      'Tracking records when a patient is transferred or referred from one public health facility to another.',
    authorityRule:
      'Confirm with the sending and receiving facilities which records were transferred and who can request any remaining copy. Urgent clinical decisions belong to the care team.',
    requiredEvidence: [
      'List which record categories are known to have transferred and which appear missing',
      'Ask each facility which request route and authority check apply',
      'Keep any local reference only in the facility’s official form, not in a public note or URL',
    ],
    cautions: [
      'Do not assume the receiving hospital has the full prior file. Confirm custody and the request route with both facilities.',
      'For urgent ongoing care decisions, contact the treating clinical team directly—do not rely on this administrative guide.',
    ],
  },
]);

export const PUBLIC_FACILITIES = Object.freeze([
  {
    id: 'central_tertiary_aiims',
    name: 'Central public hospital (jurisdiction hint only)',
    jurisdictionLevel: 'Central government / autonomous institution',
    generalGuidance: [
      'Ask the facility’s current official channel how to request copies and receive an acknowledgement.',
      'Prepare a list of record categories and approximate dates; keep facility references out of this workspace.',
    ],
    facilitySpecificPolicy: {
      mrdDeskWindow: 'Unknown for a selected hospital. Confirm through that hospital’s current official source.',
      copyFeeRule: 'Unknown. Do not estimate; ask the facility for its current published schedule.',
      turnaroundNorm: 'Unknown. No local processing time is asserted by this guide.',
      specialNotes: 'Local procedures, fees, representative authority, and record restrictions are not established by this jurisdiction hint.',
    },
    applicableLegalRights: [
      {
        citation: 'IMC / NMC Code of Medical Ethics, Regulation 1.3.2',
        scope: 'Indoor patient records',
        ruleSummary:
          'The regulation text says a request by a patient or authorised attendant for medical records is to be acknowledged and documents issued within 72 hours. Its text concerns registered medical practitioners and indoor-patient records; confirm applicability to the particular record and facility.',
        bindingNature: 'National professional regulation; scope caveat applies',
        sourceId: 'nmc-records-regulation',
      },
      {
        citation: 'MoHFW Charter of Patients’ Rights',
        scope: 'Right to information & copies of case papers',
        ruleSummary:
          'The charter lists access to copies of case papers, patient records, investigation reports and itemized bills. Local adoption and applicability may differ.',
        bindingNature: 'Government-issued patient-rights charter; confirm local applicability',
        sourceId: 'mohfw-patient-rights-charter',
      },
    ],
    requestChannels: [],
    escalationLadder: [
      {
        step: 1,
        triggerLabel: 'After submitting a request',
        title: 'Ask the facility for request status',
        action: 'Use the facility’s current official contact route to ask whether the request was received and what remains outstanding. Keep the response and acknowledgement in your private records.',
        authority: 'Selected facility; exact office and channel are not verified here',
      },
      {
        step: 2,
        triggerLabel: 'If the facility does not resolve the issue',
        title: 'Check the facility’s published grievance route',
        action: 'Use only a grievance officer or process listed by the facility or responsible health authority on a current official page. The route and authority vary by institution and jurisdiction.',
        authority: 'Facility or responsible health authority; verify locally',
      },
      {
        step: 3,
        triggerLabel: 'If considering a formal complaint',
        title: 'Confirm the competent authority and procedure',
        action: 'Check the current official instructions of the responsible health authority or professional regulator before filing. This guide does not determine jurisdiction, eligibility, or a breach.',
        authority: 'Confirm with the responsible authority for the selected facility',
      },
    ],
  },
  {
    id: 'state_district_medical_college',
    name: 'State or district public hospital (jurisdiction hint only)',
    jurisdictionLevel: 'State / district authority; state not selected',
    generalGuidance: [
      'Ask the facility which office holds the requested records and how to document a partial copy.',
      'State-specific procedure, office names, fees and grievance channels are not configured in this guide.',
    ],
    facilitySpecificPolicy: {
      mrdDeskWindow: 'Unknown. State and facility are not selected.',
      copyFeeRule: 'Unknown. No fee or exemption is inferred.',
      turnaroundNorm: 'Unknown. No state-level processing time is asserted.',
      specialNotes: 'Confirm record custody, authorization, and any special review directly with the facility.',
    },
    applicableLegalRights: [
      {
        citation: 'IMC / NMC Code of Medical Ethics, Regulation 1.3.2',
        scope: 'Indoor patient records',
        ruleSummary:
          'The regulation text states a 72-hour issuance period for a request to a registered medical practitioner by a patient or authorised attendant. Confirm applicability to the particular record, practitioner, and facility.',
        bindingNature: 'National professional regulation; scope caveat applies',
        sourceId: 'nmc-records-regulation',
      },
      {
        citation: 'MoHFW Charter of Patients’ Rights',
        scope: 'Access to copies of patient records',
        ruleSummary:
          'The charter lists access to copies of case papers, patient records, investigation reports and itemized bills. Confirm current state and facility applicability.',
        bindingNature: 'Government-issued patient-rights charter; confirm local applicability',
        sourceId: 'mohfw-patient-rights-charter',
      },
    ],
    requestChannels: [],
    escalationLadder: [
      {
        step: 1,
        triggerLabel: 'After submitting a request',
        title: 'Ask the facility for status and record custody',
        action: 'Ask the facility which office holds each missing category and how to record an incomplete copy. Keep the response privately.',
        authority: 'Selected facility; verify local route',
      },
      {
        step: 2,
        triggerLabel: 'If the facility does not resolve the issue',
        title: 'Use the current state or facility grievance route',
        action: 'Find the route on the state health department or facility’s official page. This guide has no verified state-specific channel or deadline.',
        authority: 'State health department / selected facility; verify locally',
      },
      {
        step: 3,
        triggerLabel: 'If a formal complaint is being considered',
        title: 'Confirm which authority handles the issue',
        action: 'Check current official jurisdiction and instructions before filing. A delay or incomplete copy alone does not establish a legal violation.',
        authority: 'Confirm with the responsible health authority',
      },
    ],
  },
  {
    id: 'municipal_general_hospital',
    name: 'Municipal public hospital (jurisdiction hint only)',
    jurisdictionLevel: 'Municipal / local authority; locality not selected',
    generalGuidance: [
      'Ask the facility which office handles medical-record and itemized-billing copies.',
      'Local facility and municipal procedures are not configured in this guide.',
    ],
    facilitySpecificPolicy: {
      mrdDeskWindow: 'Unknown. Confirm with the selected facility’s current official source.',
      copyFeeRule: 'Unknown. No fee is estimated.',
      turnaroundNorm: 'Unknown. No local processing time is asserted.',
      specialNotes: 'Clinical records and civil registration records may use different processes; confirm which record is requested.',
    },
    applicableLegalRights: [
      {
        citation: 'IMC / NMC Code of Medical Ethics, Regulation 1.3.2',
        scope: 'Indoor patient records',
        ruleSummary:
          'The regulation text states a 72-hour issuance period for a request to a registered medical practitioner by a patient or authorised attendant. Confirm applicability to the particular record, practitioner, and facility.',
        bindingNature: 'National professional regulation; scope caveat applies',
        sourceId: 'nmc-records-regulation',
      },
      {
        citation: 'MoHFW Charter of Patients’ Rights',
        scope: 'Access to clinical records & itemised billing',
        ruleSummary:
          'The charter lists access to copies of case papers, patient records, investigation reports and itemized bills. Confirm local applicability.',
        bindingNature: 'Government-issued patient-rights charter; confirm local applicability',
        sourceId: 'mohfw-patient-rights-charter',
      },
    ],
    requestChannels: [],
    escalationLadder: [
      {
        step: 1,
        triggerLabel: 'After submitting a request',
        title: 'Ask the facility to confirm receipt and status',
        action: 'Use the facility’s current official route. Record any acknowledgement and which pages or record categories are outstanding.',
        authority: 'Selected facility; verify local route',
      },
      {
        step: 2,
        triggerLabel: 'If the facility does not resolve the issue',
        title: 'Check the municipal or health-department grievance route',
        action: 'Use a channel only when it is listed by the responsible authority on a current official page. No municipal contact or deadline is supplied here.',
        authority: 'Municipal / health authority; verify locally',
      },
    ],
  },
]);

export const RESPONSE_STATUSES = Object.freeze([
  { id: 'draft', label: 'Draft (not yet submitted)' },
  { id: 'submitted_pending_ack', label: 'Submitted — awaiting acknowledgement slip' },
  { id: 'acknowledged', label: 'Acknowledged with diary / reference number' },
  { id: 'partial_copy_issued', label: 'Partial copy issued — missing pages or reports' },
  { id: 'delayed_no_response', label: 'Delay noted by user — no response recorded' },
  { id: 'facility_transfer_pending', label: 'Facility transfer — awaiting sending hospital MRD' },
  { id: 'escalated', label: 'Escalated — user recorded a follow-up through a channel they identified' },
  { id: 'resolved_complete', label: 'Resolved — complete requested copies verified' },
  { id: 'closed_with_written_reason', label: 'Closed with written facility explanation' },
]);

export const REDACTION_GUIDANCE_ITEMS = Object.freeze([
  {
    id: 'redact_ids',
    title: 'Mask full Aadhaar, PAN, ABHA, and phone/email in follow-up summaries',
    detail:
      'Do not include identity or record-reference numbers in public exports or share links. Provide a number only through an official facility channel when that process asks for it.',
  },
  {
    id: 'no_credentials',
    title: 'Never share passwords, PINs, or OTPs',
    detail:
      'Do not share portal passwords, PINs, or OTPs with a helper or enter them here. If an official portal requires authentication, use it directly.',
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
      'Listing the record categories and approximate dates can help make a request easier to understand; this guide does not promise faster processing.',
  },
]);
