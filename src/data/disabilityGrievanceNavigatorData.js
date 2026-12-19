/**
 * Structured, jurisdiction-aware directory of designated disability grievance officers (GROs),
 * District-Level Committees, State Commissioners for Persons with Disabilities (SCPDs), and
 * the Chief Commissioner for Persons with Disabilities (CCPD) channel (#3748).
 *
 * Editorial & factual integrity policy:
 * - Every record and every factual rule explicitly records:
 *   issuingAuthority, officialSourceUrl, publicationDate (null when unprinted),
 *   effectiveDate (null when unknown), jurisdiction ({ level, states, districts, localBody }),
 *   lastVerifiedAt, and status.
 * - Lifecycle status must be one of:
 *   'active' | 'expired' | 'paused' | 'unavailable' | 'awaiting_verification'.
 * - Never invent fee amounts, statutory deadlines, contacts, portal links, or legal outcomes.
 *   Unconfirmed items remain null and are transparently marked unavailable or awaiting verification.
 */

export const DIRECTORY_STATUSES = Object.freeze([
  'active',
  'expired',
  'paused',
  'unavailable',
  'awaiting_verification',
]);

export const OFFICE_CATEGORIES = Object.freeze([
  'grievance_redressal_officer',
  'district_committee',
  'state_commissioner',
  'chief_commissioner',
  'central_grievance_portal',
]);

export const COMPLAINT_DOMAINS = Object.freeze([
  'employment_discrimination',
  'built_environment_accessibility',
  'education_inclusion',
  'reasonable_accommodation_services',
  'equal_opportunity_policy',
]);

export const RESPONDENT_SCOPES = Object.freeze([
  'central_government',
  'state_government',
  'private_establishment',
  'unspecified',
]);

export const STALE_SOURCE_MAX_AGE_DAYS = 180;

export const OFFICIAL_PORTAL_FALLBACKS = Object.freeze([
  {
    name: 'Chief Commissioner for Persons with Disabilities (CCPD)',
    url: 'https://www.ccdisabilities.nic.in/',
    scope: 'Statutory notices, State/UT Commissioners directory, and Rule 38 guidance',
  },
  {
    name: 'CCPD Online Case Management Portal',
    url: 'https://ccpdcourt.gov.in/',
    scope: 'Online complaint filing and cause list before the Chief Commissioner',
  },
  {
    name: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    url: 'https://depwd.gov.in/',
    scope: 'Central RPwD Act policy, circulars, and ministry Grievance Redressal Officer details',
  },
  {
    name: 'CPGRAMS (Centralized Public Grievance Redress and Monitoring System)',
    url: 'https://pgportal.gov.in/',
    scope: 'Administrative grievances against Central and State departments',
  },
  {
    name: 'India Code — RPwD Act, 2016',
    url: 'https://www.indiacode.nic.in/',
    scope: 'Authoritative statutory text of Sections 21, 23, 72, 74–82, and 102',
  },
]);

export const RELATED_CIVIC_WORKFLOWS = Object.freeze([
  {
    path: '/accessibility-tracker',
    title: 'Accessibility Complaint Follow-Up & Escalation Tracker',
    description: 'Log chronological site-inspection dates, speed-post receipts, and built-environment barrier follow-ups.',
  },
  {
    path: '/accessibility-audit-workspace',
    title: 'Universal Accessibility Audit Workspace',
    description: 'Document physical barrier checklist observations under RPwD Sections 44–45 and Harmonised Guidelines.',
  },
  {
    path: '/udid-journey-navigator',
    title: 'UDID & Disability Certificate Journey Navigator',
    description: 'Prepare checklists for Medical Board assessment appointments, corrections, and assessment appeals.',
  },
  {
    path: '/legal-services-authority',
    title: 'Free Legal Aid (NALSA / SLSA / DLSA) Guide',
    description: 'Explore free legal representation channels under Section 12 of the Legal Services Authorities Act.',
  },
]);

const NAT = Object.freeze({ level: 'national', states: [], districts: [], localBody: '' });
const stateJurisdiction = (state) =>
  Object.freeze({ level: 'state', states: [state], districts: [], localBody: '' });

const makeRule = ({
  summary = null,
  plainLanguage = null,
  issuingAuthority,
  officialSourceUrl,
  publicationDate = null,
  effectiveDate = null,
  jurisdiction,
  lastVerifiedAt,
  status = 'active',
}) => ({
  summary,
  plainLanguage,
  issuingAuthority,
  officialSourceUrl,
  publicationDate,
  effectiveDate,
  jurisdiction,
  lastVerifiedAt,
  status,
});

export const DISABILITY_GRIEVANCE_OFFICES = Object.freeze([
  {
    id: 'ccpd-central-channel',
    title: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD)',
    officeCategory: 'chief_commissioner',
    respondentScopes: ['central_government'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
      'equal_opportunity_policy',
    ],
    status: 'active',
    jurisdiction: NAT,
    issuingAuthority:
      'Office of the Chief Commissioner for Persons with Disabilities, DEPwD, Ministry of Social Justice and Empowerment',
    officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
    submissionPortalUrl: 'https://ccpdcourt.gov.in/',
    publicationDate: '2017-06-15',
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-10',
    statutoryBasis:
      'RPwD Act, 2016 (Sections 74, 75, 77) & RPwD Rules, 2017 (Rule 38)',
    plainLanguageOverview:
      'National statutory authority that looks into complaints about denial of disability rights or non-implementation of the RPwD Act where the Central Government is the appropriate authority (central ministries, central PSUs, railways, central universities, and national banks).',
    translations: {
      hi: {
        title: 'मुख्य दिव्यांगजन आयुक्त कार्यालय (CCPD)',
        plainLanguageOverview:
          'केंद्र सरकार के मंत्रालयों, केंद्रीय उपक्रमों, रेलवे, केंद्रीय विश्वविद्यालयों और राष्ट्रीय संस्थानों से जुड़े दिव्यांग अधिकार उल्लंघन की शिकायतों के लिए राष्ट्रीय वैधानिक मंच।',
      },
    },
    contactDetails: {
      officeAddress:
        'Office of the Chief Commissioner for Persons with Disabilities, New Delhi (check current address and cause list on ccdisabilities.nic.in)',
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Confirm current registry email, desk phone, and hearing schedule directly on ccdisabilities.nic.in or ccpdcourt.gov.in before dispatching documents.',
    },
    feeInfo: {
      summary: 'No statutory filing fee applies to complaints before the Chief Commissioner.',
      isFree: true,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Under Section 75 of the RPwD Act, 2016, the Chief Commissioner may inquire into deprivation of rights of persons with disabilities and non-implementation of statutory safeguards in matters pertaining to the Central Government.',
        plainLanguage:
          'Receives complaints about denial of disability rights, workplace discrimination, accessibility failures, or ignored safeguards by Central Government bodies.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment / CCPD',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'Handles complaints involving Central Government Ministries, Departments, Public Sector Undertakings, and establishments controlled or aided by the Central Government. Complaints against State Government bodies or local municipal authorities belong to the respective State Commissioner.',
        plainLanguage:
          'Use CCPD for Central Government offices and central PSUs; use your State Commissioner for State departments, state colleges, or city corporations.',
        issuingAuthority: 'Office of the Chief Commissioner for Persons with Disabilities',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary:
          'Under Rule 38(1) of RPwD Rules, 2017, file online via ccpdcourt.gov.in, in person or through an authorized agent, by registered post, or by official email listed on ccdisabilities.nic.in. Filing is free of cost.',
        plainLanguage:
          'File online at ccpdcourt.gov.in, or send a signed written complaint by registered post, in person, or email as published on ccdisabilities.nic.in. There is no filing fee.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (RPwD Rules, 2017)',
        officialSourceUrl: 'https://ccpdcourt.gov.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Rule 38(1) particulars: complainant name, description and address; respondent name and address; chronological facts showing when and where the grievance arose; relief sought; supporting documents including self-attested Disability Certificate / UDID copy where applicable; and confirmation that the matter is not sub-judice before another court or tribunal.',
        plainLanguage:
          'Include your contact details, respondent office details, dated event summary, what remedy you request, supporting proof (such as Disability Certificate copy and earlier letters), and note that no court case on the exact issue is pending.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (Rule 38, RPwD Rules, 2017)',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'Under Rule 38(2), notice is issued directing the opposite party to submit its version within 30 days (extendable by up to 15 days). Under Section 77, CCPD exercises civil court powers for summoning witnesses and requisitioning records. Total case disposal duration is not fixed by statute and varies by docket.',
        plainLanguage:
          'Once admitted, the opposite party is given 30 days (extendable by 15 days) to reply, and hearings may be scheduled. Total resolution time is not guaranteed.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (RPwD Act Sec 77 & Rule 38)',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
    },
  },

  {
    id: 'govt-establishment-gro-sec23',
    title: 'Designated Grievance Redressal Officer (Government Establishments — Section 23)',
    officeCategory: 'grievance_redressal_officer',
    respondentScopes: ['central_government', 'state_government'],
    complaintDomains: [
      'employment_discrimination',
      'reasonable_accommodation_services',
      'equal_opportunity_policy',
    ],
    status: 'active',
    jurisdiction: NAT,
    issuingAuthority:
      'Government of India — RPwD Act, 2016 (Section 23) & RPwD Rules, 2017 (Rule 10)',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    submissionPortalUrl: null,
    publicationDate: '2017-06-15',
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-10',
    statutoryBasis: 'RPwD Act, 2016 (Section 23) & RPwD Rules, 2017 (Rule 10)',
    plainLanguageOverview:
      'Every government office, PSU, or government-controlled establishment must designate a Grievance Redressal Officer (not below Gazetted Officer rank, or senior-most officer if unavailable) to handle workplace non-discrimination complaints and inquire within two weeks.',
    translations: {
      hi: {
        title: 'नामित शिकायत निवारण अधिकारी (सरकारी संस्थान — धारा 23)',
        plainLanguageOverview:
          'प्रत्येक सरकारी संस्थान को धारा 23 के तहत एक शिकायत निवारण अधिकारी नियुक्त करना अनिवार्य है जो दो सप्ताह के भीतर शिकायत की जांच करता है।',
      },
    },
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Each government establishment publishes its own designated GRO name and office contact on its website, notice board, or Equal Opportunity Policy.',
    },
    feeInfo: {
      summary: 'No statutory fee is prescribed for lodging an internal Section 23 complaint.',
      isFree: true,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Under Section 23(2), any person aggrieved by non-compliance with Section 20 (non-discrimination in government employment, promotion, or workplace accessibility/accommodation) may file a complaint with the establishment’s Grievance Redressal Officer.',
        plainLanguage:
          'Handles complaints from employees or applicants facing discrimination or missing workplace adjustments inside a government establishment.',
        issuingAuthority: 'Parliament of India — RPwD Act, 2016 (Section 23)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'Applies to every Government establishment (Central, State, local authority, and bodies owned/controlled/aided by government). Establishments must inform the Chief Commissioner or State Commissioner of the GRO appointment.',
        plainLanguage:
          'First stop for grievances against a specific government office or public-sector employer.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (Rule 10(1), RPwD Rules, 2017)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary:
          'Submit a written complaint directly to the establishment’s notified Grievance Redressal Officer (through office diary/receipt counter, registered post, or official email published by that establishment) and ask for registration under the Rule 10(2) register.',
        plainLanguage:
          'Check the office notice board or website for the named Grievance Redressal Officer, submit your written complaint, and obtain a dated diary/register entry.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (Rule 10(2), RPwD Rules, 2017)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Under Rule 10(2), the complaint register records complainant name, date of complaint, place of incident, establishment/person against whom complaint is made, gist of complaint, and supporting documentary evidence (if any).',
        plainLanguage:
          'Provide your written summary of the incident, date and place, office or officer involved, requested adjustment, and copies of relevant documents.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (Rule 10(2), RPwD Rules, 2017)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'Section 23(3) mandates that every complaint registered by the GRO be inquired into within two weeks of registration and taken up with the establishment for corrective action. If dissatisfied with the GRO action, Section 23(4) allows approaching the District-Level Committee on Disability.',
        plainLanguage:
          'The GRO must inquire within 2 weeks (14 days) of registration. If not satisfied or no action follows, you may approach the District-Level Committee on Disability or the State/Chief Commissioner.',
        issuingAuthority: 'Parliament of India — RPwD Act, 2016 (Section 23(3)-(4))',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
    },
  },

  {
    id: 'depwd-central-nodal-gro-cpgrams',
    title: 'DEPwD Grievance Redressal Officer & CPGRAMS Nodal Channel',
    officeCategory: 'central_grievance_portal',
    respondentScopes: ['central_government', 'state_government'],
    complaintDomains: [
      'reasonable_accommodation_services',
      'built_environment_accessibility',
      'education_inclusion',
      'employment_discrimination',
    ],
    status: 'active',
    jurisdiction: NAT,
    issuingAuthority:
      'Department of Empowerment of Persons with Disabilities (DEPwD) & DARPG (CPGRAMS)',
    officialSourceUrl: 'https://depwd.gov.in/',
    submissionPortalUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'CPGRAMS Public Grievance Guidelines & DEPwD Citizen Charter / GRO Designation',
    plainLanguageOverview:
      'Central online public-grievance portal (CPGRAMS) and DEPwD nodal Grievance Redressal Officer for tracking service delays, UDID/scholarship portal grievances, and central disability department administrative complaints.',
    translations: {
      hi: {
        title: 'दिव्यांगजन सशक्तिकरण विभाग (DEPwD) शिकायत निवारण अधिकारी एवं CPGRAMS',
        plainLanguageOverview:
          'केंद्रीय योजनाओं, UDID, छात्रवृत्ति और प्रशासनिक देरी से जुड़ी शिकायतों के लिए CPGRAMS (pgportal.gov.in) और DEPwD नोडल शिकायत अधिकारी चैनल।',
      },
    },
    contactDetails: {
      officeAddress:
        'Grievance Redressal Officer, DEPwD, 5th Floor, Pt. Deendayal Antyodaya Bhawan, CGO Complex, Lodhi Road, New Delhi – 110003',
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Verify the currently designated officer name and telephone/email on depwd.gov.in before sending physical correspondence.',
    },
    feeInfo: {
      summary: 'Free public grievance portal service on pgportal.gov.in.',
      isFree: true,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Receives administrative and service-delivery grievances concerning DEPwD schemes, National Institutes, UDID processing delays, Accessible India requests, and public department inaction routed to Central or State ministries.',
        plainLanguage:
          'Best suited for administrative delays (such as pending UDID, scholarship, or department replies) that need tracking through a Central or State portal.',
        issuingAuthority: 'DEPwD / DARPG',
        officialSourceUrl: 'https://pgportal.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'Covers Central Ministries/Departments and participating State/UT departments via pgportal.gov.in. Unlike CCPD/SCPD statutory proceedings under Sections 75/80, CPGRAMS is an administrative grievance-tracking channel.',
        plainLanguage:
          'Tracks administrative action across government departments; for quasi-judicial disability-rights inquiries with Civil Court powers, file before CCPD or your State Commissioner.',
        issuingAuthority: 'DARPG / DEPwD',
        officialSourceUrl: 'https://pgportal.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary:
          'Lodge online at pgportal.gov.in (Department of Empowerment of Persons with Disabilities or relevant ministry/state), or write to the DEPwD Grievance Redressal Officer in New Delhi.',
        plainLanguage:
          'Register on pgportal.gov.in, pick the concerned department (or DEPwD), enter facts, and save your Registration ID.',
        issuingAuthority: 'DARPG / DEPwD',
        officialSourceUrl: 'https://depwd.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Registration on pgportal.gov.in, concise factual description of the department issue, scheme/application reference if applicable, and supporting PDF attachments.',
        plainLanguage:
          'Clear description of the service delay or issue, department name, prior reference number if any, and supporting PDF copy.',
        issuingAuthority: 'DARPG (CPGRAMS)',
        officialSourceUrl: 'https://pgportal.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'Under current CPGRAMS guidelines, grievances have a standard 21-day disposal norm, with a citizen feedback and Appellate Authority escalation option if disposal is unsatisfactory.',
        plainLanguage:
          'Track status using your CPGRAMS Registration ID; standard disposal norm is 21 days, with an appeal option if you disagree with the closure reply.',
        issuingAuthority: 'DARPG / PIB Official CPGRAMS Guidelines',
        officialSourceUrl: 'https://pgportal.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'district-level-committee-disability',
    title: 'District-Level Committee on Disability (Appellate Body under Section 23(4) & 72)',
    officeCategory: 'district_committee',
    respondentScopes: ['central_government', 'state_government'],
    complaintDomains: [
      'employment_discrimination',
      'reasonable_accommodation_services',
      'built_environment_accessibility',
    ],
    status: 'active',
    jurisdiction: NAT,
    issuingAuthority: 'State Governments / District Administrations under RPwD Act, 2016',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    submissionPortalUrl: null,
    publicationDate: '2016-12-28',
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-10',
    statutoryBasis: 'RPwD Act, 2016 (Section 23(4) & Section 72)',
    plainLanguageOverview:
      'Statutory district committee constituted by State Governments under Section 72. Under Section 23(4), a person dissatisfied with a government establishment Grievance Redressal Officer’s action may approach this committee.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Constituted per district by the State Government (typically convened through the District Collector / District Social Welfare / Differently Abled Officer). Verify local committee meeting details at your District Collectorate.',
    },
    feeInfo: {
      summary: null,
      isFree: null,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Receives representations under Section 23(4) where a complainant is not satisfied with the action taken by an establishment’s Grievance Redressal Officer, and monitors district-level disability implementation under Section 72.',
        plainLanguage:
          'Step after a government office’s Grievance Redressal Officer fails to resolve a Section 23 complaint or gives an unsatisfactory reply.',
        issuingAuthority: 'Parliament of India — RPwD Act, 2016 (Sections 23(4), 72)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'Operates within the administrative district where the establishment or grievance is located; composition and procedures are notified by the respective State Government under Section 72.',
        plainLanguage:
          'Covers the district where the government establishment is situated.',
        issuingAuthority: 'Parliament of India — RPwD Act, 2016 (Section 72)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: null,
        plainLanguage:
          'Local submission desk varies by state/district notification; verify submission format with your District Social Welfare / Differently Abled Welfare Office.',
        issuingAuthority: 'State Government District Notification (Section 72)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'awaiting_verification',
      }),
      requiredMaterial: makeRule({
        summary:
          'Copy of the initial complaint submitted to the establishment’s Grievance Redressal Officer, the Rule 10(2) register/diary proof, the GRO reply (or note of no reply after 2 weeks), and supporting evidence.',
        plainLanguage:
          'Attach your original complaint to the establishment GRO, proof of submission date, any reply received, and supporting papers.',
        issuingAuthority: 'RPwD Act, 2016 (Section 23(4)) & Rule 10(2)(i)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      followUp: makeRule({
        summary: null,
        plainLanguage:
          'Disposal timelines vary by State Rules. If unresolved at the district level, escalate to the State Commissioner (or Chief Commissioner for Central bodies).',
        issuingAuthority: 'State Government Rules under RPwD Act, 2016',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'unavailable',
      }),
    },
  },

  {
    id: 'private-establishment-liaison-officer',
    title: 'Private Establishment Liaison Officer & Equal Opportunity Policy (Section 21 / Rule 8)',
    officeCategory: 'grievance_redressal_officer',
    respondentScopes: ['private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'equal_opportunity_policy',
      'built_environment_accessibility',
      'reasonable_accommodation_services',
    ],
    status: 'awaiting_verification',
    jurisdiction: NAT,
    issuingAuthority: 'Ministry of Social Justice and Empowerment (RPwD Act Sec 21 & Rule 8)',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    submissionPortalUrl: null,
    publicationDate: '2017-06-15',
    effectiveDate: '2017-06-15',
    lastVerifiedAt: '2026-12-10',
    statutoryBasis: 'RPwD Act, 2016 (Section 21) & RPwD Rules, 2017 (Rule 8(3)(e))',
    plainLanguageOverview:
      'Every private establishment must publish an Equal Opportunity Policy (EOP), and those with 20 or more employees must appoint a Liaison Officer to oversee recruitment and workplace amenities. Statutory Section 23 GRO rules apply specifically to Government establishments; internal timelines for private employers depend on their published EOP.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Check the company/institution website or workplace notice board for its registered Equal Opportunity Policy and named Liaison Officer.',
    },
    feeInfo: {
      summary: null,
      isFree: null,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Private establishments with 20+ employees appoint a Liaison Officer under Rule 8(3)(e) to oversee recruitment and workplace facilities/amenities for persons with disabilities. Statutory Section 23 GRO powers apply to Government establishments.',
        plainLanguage:
          'Use the employer’s published Equal Opportunity Policy contact or Liaison Officer first; if a private establishment denies RPwD Act rights or fails to register an EOP, escalate to the State/Chief Commissioner.',
        issuingAuthority: 'Ministry of Social Justice and Empowerment (Rule 8(3)(e))',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2017-06-15',
        effectiveDate: '2017-06-15',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'Applies to establishments covered by Section 21 of the RPwD Act, 2016; every establishment must register a copy of its Equal Opportunity Policy with the Chief Commissioner or State Commissioner.',
        plainLanguage:
          'Covers private employers, private schools, and service providers required to maintain an Equal Opportunity Policy.',
        issuingAuthority: 'Parliament of India — RPwD Act, 2016 (Section 21)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: null,
        plainLanguage:
          'Submission channel depends on each organization’s published Equal Opportunity Policy; verify the Liaison Officer email or HR desk on the organization’s website.',
        issuingAuthority: 'Establishment Equal Opportunity Policy (Rule 8)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'awaiting_verification',
      }),
      requiredMaterial: makeRule({
        summary:
          'Written description of the barrier, accommodation requested, or EOP non-compliance, plus dated correspondence with the Liaison Officer or HR.',
        plainLanguage:
          'Keep dated copies of your written accommodation request and any reply from the Liaison Officer or HR.',
        issuingAuthority: 'RPwD Act, 2016 (Sections 2(y), 21)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'active',
      }),
      followUp: makeRule({
        summary: null,
        plainLanguage:
          'Private internal timelines are not fixed in Rule 8; if unaddressed, check whether your State Commissioner or Chief Commissioner handles complaints against that sector.',
        issuingAuthority: 'RPwD Rules, 2017 (Rule 8)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'awaiting_verification',
      }),
    },
  },

  {
    id: 'scpd-delhi',
    title: 'Office of the State Commissioner for Persons with Disabilities, GNCT of Delhi',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
      'equal_opportunity_policy',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Delhi'),
    issuingAuthority:
      'Office of the State Commissioner for Persons with Disabilities, Government of NCT of Delhi',
    officialSourceUrl: 'https://discomm.delhi.gov.in/',
    submissionPortalUrl: 'https://discomm.delhi.gov.in/',
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79, 80, 82) & Delhi RPwD Rules',
    plainLanguageOverview:
      'Statutory State Commissioner office for Delhi inquiring into deprivation of disability rights and non-implementation of RPwD safeguards in Delhi Government departments, municipal corporations, and Delhi state establishments.',
    translations: {
      hi: {
        title: 'राज्य दिव्यांगजन आयुक्त कार्यालय, दिल्ली सरकार',
        plainLanguageOverview:
          'दिल्ली सरकार के विभागों, नगर निकायों और राज्य स्तरीय संस्थानों से जुड़े दिव्यांग अधिकार मामलों की सुनवाई के लिए वैधानिक कार्यालय।',
      },
    },
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Check current Delhi State Commissioner address, cause list, and email/phone on discomm.delhi.gov.in before sending post.',
    },
    feeInfo: {
      summary: 'Verify current fee/filing instructions on discomm.delhi.gov.in (RPwD Commissioner proceedings normally carry no fee).',
      isFree: null,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Inquires suo motu or on application into complaints regarding deprivation of rights of persons with disabilities and non-implementation of safeguards where GNCT of Delhi is the appropriate government.',
        plainLanguage:
          'Receives complaints about disability rights violations involving Delhi Government offices, MCD/NDMC, Delhi state universities, or state-regulated services.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, GNCT of Delhi',
        officialSourceUrl: 'https://discomm.delhi.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Delhi'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'Covers matters within the jurisdiction of GNCT of Delhi. Complaints against Central Government ministries or Central PSUs located in Delhi fall under the Chief Commissioner (CCPD).',
        plainLanguage:
          'Use Delhi State Commissioner for Delhi Government/municipal matters; use CCPD for Central ministries or central PSUs.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, GNCT of Delhi',
        officialSourceUrl: 'https://discomm.delhi.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Delhi'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary:
          'Check current written, email, or portal filing instructions published on discomm.delhi.gov.in.',
        plainLanguage:
          'Follow the complaint filing steps published on discomm.delhi.gov.in.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, GNCT of Delhi',
        officialSourceUrl: 'https://discomm.delhi.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Delhi'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Complainant particulars, opposite-party particulars, dated factual statement, relief sought, and copies of supporting documents (such as Disability Certificate / UDID and prior representations).',
        plainLanguage:
          'Include your details, the respondent office name, dated facts, requested remedy, and copies of supporting documents.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, GNCT of Delhi',
        officialSourceUrl: 'https://discomm.delhi.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Delhi'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'State Commissioner exercises civil court powers under Section 82 (summoning witnesses, requisitioning public records). Check hearing schedules/orders on discomm.delhi.gov.in.',
        plainLanguage:
          'Has civil court inquiry powers under Section 82; track notices and hearing dates through the official Delhi Commissionerate website.',
        issuingAuthority: 'RPwD Act, 2016 (Sections 80 & 82)',
        officialSourceUrl: 'https://discomm.delhi.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Delhi'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-maharashtra',
    title: 'Commissionerate for Persons with Disabilities, Government of Maharashtra',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
      'equal_opportunity_policy',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Maharashtra'),
    issuingAuthority:
      'Department of Empowerment of Persons with Disabilities (Divyangjan Welfare), Government of Maharashtra',
    officialSourceUrl: 'https://divyangjan.maharashtra.gov.in/',
    submissionPortalUrl: 'https://divyangjan.maharashtra.gov.in/',
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82) & Maharashtra State Rules',
    plainLanguageOverview:
      'State Commissionerate in Pune overseeing RPwD Act 2016 implementation and rights-deprivation complaints for Maharashtra State Government bodies, local authorities, and state-regulated establishments.',
    contactDetails: {
      officeAddress: 'Commissionerate for Persons with Disabilities, Maharashtra State, 3 Church Road, Pune – 411001',
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Confirm current helpline numbers and official email on divyangjan.maharashtra.gov.in before calling or emailing.',
    },
    feeInfo: {
      summary: null,
      isFree: null,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Handles complaints concerning deprivation of disability rights, accessibility, and statutory implementation under the RPwD Act, 2016 within Maharashtra State jurisdiction.',
        plainLanguage:
          'Handles disability-rights complaints against Maharashtra State departments, municipal bodies, Zilla Parishads, and state-aided institutions.',
        issuingAuthority: 'Divyangjan Welfare Department, Government of Maharashtra',
        officialSourceUrl: 'https://divyangjan.maharashtra.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Maharashtra'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary:
          'State of Maharashtra; Central Government offices and Central PSUs fall under CCPD.',
        plainLanguage: 'Applies across Maharashtra for state and local bodies.',
        issuingAuthority: 'Divyangjan Welfare Department, Government of Maharashtra',
        officialSourceUrl: 'https://divyangjan.maharashtra.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Maharashtra'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary:
          'Submit written complaints to the Commissionerate in Pune or via procedures published on divyangjan.maharashtra.gov.in.',
        plainLanguage:
          'Check divyangjan.maharashtra.gov.in for current filing instructions or submit written papers to the Pune Commissionerate.',
        issuingAuthority: 'Divyangjan Welfare Department, Government of Maharashtra',
        officialSourceUrl: 'https://divyangjan.maharashtra.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Maharashtra'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Written complaint stating complainant particulars, opposite party details, dated chronology, relief sought, and Disability Certificate / supporting copies.',
        plainLanguage:
          'Include dated facts, respondent office details, requested action, and copies of supporting papers.',
        issuingAuthority: 'Commissionerate for Persons with Disabilities, Maharashtra',
        officialSourceUrl: 'https://divyangjan.maharashtra.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Maharashtra'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'Statutory powers under Section 82 RPwD Act 2016 apply; specific state hearing turnaround dates are not fixed and should be checked via official notice updates.',
        plainLanguage:
          'Keep your postal/submission acknowledgment and check official hearing updates from the Pune Commissionerate.',
        issuingAuthority: 'RPwD Act, 2016 (Section 82)',
        officialSourceUrl: 'https://divyangjan.maharashtra.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Maharashtra'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-tamil-nadu',
    title: 'Commissionerate for Welfare of the Differently Abled / State Commissioner, Tamil Nadu',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Tamil Nadu'),
    issuingAuthority:
      'Commissionerate for Welfare of the Differently Abled, Government of Tamil Nadu',
    officialSourceUrl: 'https://www.scd.tn.gov.in/',
    submissionPortalUrl: 'https://www.scd.tn.gov.in/',
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Tamil Nadu State Commissionerate and welfare authority in Chennai handling disability-rights grievances and district differently-abled welfare escalations across Tamil Nadu.',
    contactDetails: {
      officeAddress:
        'No. 5, Kamarajar Salai, Lady Wellington College Campus, Chennai – 600005',
      helplineOrPhone: '1800-425-0111 (verify active hours on scd.tn.gov.in)',
      email: null,
      contactVerificationNote:
        'Confirm current landline and email contacts on scd.tn.gov.in before calling or posting.',
    },
    feeInfo: {
      summary: null,
      isFree: null,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Receives grievances concerning rights of persons with disabilities, state schemes, and RPwD Act compliance within Tamil Nadu State jurisdiction.',
        plainLanguage:
          'Handles disability grievances involving Tamil Nadu Government departments, district offices, and state-level institutions.',
        issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
        officialSourceUrl: 'https://www.scd.tn.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Tamil Nadu'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary: 'Covers Tamil Nadu State establishments and district authorities; Central establishments belong to CCPD.',
        plainLanguage: 'Applies across Tamil Nadu for State/local bodies.',
        issuingAuthority: 'Government of Tamil Nadu',
        officialSourceUrl: 'https://www.scd.tn.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Tamil Nadu'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary:
          'Submit written complaints to the Chennai Commissionerate or consult District Differently Abled Welfare Officers listed on scd.tn.gov.in.',
        plainLanguage:
          'Check scd.tn.gov.in for contact details, helpline guidance, and district welfare office channels.',
        issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
        officialSourceUrl: 'https://www.scd.tn.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Tamil Nadu'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Written complaint, Disability Certificate / National Identity Card copy, respondent office details, and dated prior representations.',
        plainLanguage:
          'Include a copy of your Disability Certificate/UDID, dates of events, respondent office name, and earlier written replies.',
        issuingAuthority: 'Commissionerate for Welfare of the Differently Abled, Tamil Nadu',
        officialSourceUrl: 'https://www.scd.tn.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Tamil Nadu'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'Retain postal/acknowledgment receipts; statutory inquiry powers under Sections 80 and 82 apply without guaranteed resolution timelines.',
        plainLanguage:
          'Save your receipt or call reference and follow up via the official portal or district officer.',
        issuingAuthority: 'RPwD Act, 2016 (Sections 80 & 82)',
        officialSourceUrl: 'https://www.scd.tn.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Tamil Nadu'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-uttar-pradesh',
    title: 'Court of State Commissioner for Persons with Disabilities, Uttar Pradesh',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Uttar Pradesh'),
    issuingAuthority:
      'Office of the State Commissioner for Persons with Disabilities, Government of Uttar Pradesh',
    officialSourceUrl: 'https://cmsdivyangjan.up.gov.in/',
    submissionPortalUrl: 'https://cmsdivyangjan.up.gov.in/',
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Official Case Management System (CMS) and Court of the State Commissioner for Persons with Disabilities in Uttar Pradesh for online complaint registration and cause-list tracking.',
    translations: {
      hi: {
        title: 'राज्य दिव्यांगजन आयुक्त न्यायालय, उत्तर प्रदेश',
        plainLanguageOverview:
          'उत्तर प्रदेश में दिव्यांगजनों के अधिकारों के हनन से जुड़ी शिकायतों के ऑनलाइन पंजीकरण और सुनवाई की स्थिति देखने के लिए आधिकारिक पोर्टल।',
      },
    },
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Check current Lucknow office address and helpdesk numbers directly on cmsdivyangjan.up.gov.in.',
    },
    feeInfo: {
      summary: null,
      isFree: null,
    },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Receives applications regarding deprivation of rights and RPwD Act non-implementation within Uttar Pradesh State jurisdiction.',
        plainLanguage:
          'Handles disability rights complaints involving UP State departments, district offices, and local authorities.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
        officialSourceUrl: 'https://cmsdivyangjan.up.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Uttar Pradesh'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary: 'Covers Uttar Pradesh State subjects and authorities; Central establishments belong to CCPD.',
        plainLanguage: 'Use for Uttar Pradesh State matters; use CCPD for Central Government bodies.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
        officialSourceUrl: 'https://cmsdivyangjan.up.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Uttar Pradesh'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: 'Register complaints online through cmsdivyangjan.up.gov.in following portal instructions.',
        plainLanguage: 'Submit online through the official UP Divyangjan CMS portal.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
        officialSourceUrl: 'https://cmsdivyangjan.up.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Uttar Pradesh'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary:
          'Complainant details, opposite-party details, concise chronological complaint statement, Disability Certificate / UDID copy, and supporting records.',
        plainLanguage:
          'Prepare your written timeline, respondent details, Disability Certificate copy, and supporting PDFs.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
        officialSourceUrl: 'https://cmsdivyangjan.up.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Uttar Pradesh'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary:
          'Track registered case status and hearing cause lists through cmsdivyangjan.up.gov.in; disposal timelines depend on case proceedings.',
        plainLanguage:
          'Check case status and hearing dates on cmsdivyangjan.up.gov.in using your portal reference.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Uttar Pradesh',
        officialSourceUrl: 'https://cmsdivyangjan.up.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Uttar Pradesh'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-kerala',
    title: 'State Commissionerate for Persons with Disabilities, Kerala',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Kerala'),
    issuingAuthority:
      'State Commissionerate for Persons with Disabilities, Government of Kerala',
    officialSourceUrl: 'https://www.scpwd.kerala.gov.in/',
    submissionPortalUrl: 'https://www.scpwd.kerala.gov.in/',
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Kerala State Commissionerate under the RPwD Act, 2016 receiving grievances on rights deprivation, accessibility, and statutory implementation within Kerala.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Verify current Thiruvananthapuram office address, email, and telephone numbers on scpwd.kerala.gov.in.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Inquires into complaints alleging deprivation of rights or non-implementation of the RPwD Act within Kerala State jurisdiction.',
        plainLanguage:
          'Receives complaints involving Kerala State departments, local bodies, and state-regulated services.',
        issuingAuthority: 'State Commissionerate for Persons with Disabilities, Kerala',
        officialSourceUrl: 'https://www.scpwd.kerala.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Kerala'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary: 'Applies to Kerala State jurisdiction; Central Government offices fall under CCPD.',
        plainLanguage: 'Use for Kerala State and local-body issues.',
        issuingAuthority: 'State Commissionerate for Persons with Disabilities, Kerala',
        officialSourceUrl: 'https://www.scpwd.kerala.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Kerala'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: 'Consult filing modes and contact details published on scpwd.kerala.gov.in.',
        plainLanguage: 'Follow the complaint submission directions on scpwd.kerala.gov.in.',
        issuingAuthority: 'State Commissionerate for Persons with Disabilities, Kerala',
        officialSourceUrl: 'https://www.scpwd.kerala.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Kerala'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary: 'Written petition with facts, opposite party details, relief sought, and Disability Certificate / supporting papers.',
        plainLanguage: 'Include dated facts, respondent details, relief sought, and copies of supporting documents.',
        issuingAuthority: 'State Commissionerate for Persons with Disabilities, Kerala',
        officialSourceUrl: 'https://www.scpwd.kerala.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Kerala'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary: 'Monitor notices and hearing communications issued by the Kerala Commissionerate under Sections 80 and 82.',
        plainLanguage: 'Keep your acknowledgment copy and check official notices from scpwd.kerala.gov.in.',
        issuingAuthority: 'RPwD Act, 2016 (Sections 80 & 82)',
        officialSourceUrl: 'https://www.scpwd.kerala.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Kerala'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-odisha',
    title: 'Office of the State Commissioner for Persons with Disabilities, Odisha',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Odisha'),
    issuingAuthority:
      'Office of the State Commissioner for Persons with Disabilities / SSEPD Department, Government of Odisha',
    officialSourceUrl: 'https://scpdodisha.nic.in/',
    submissionPortalUrl: 'https://scpdodisha.nic.in/',
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Odisha State Commissioner office handling RPwD Act 2016 complaints and state disability-rights monitoring.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Check current Bhubaneswar address, email, and filing schedule on scpdodisha.nic.in.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary: 'Inquires into deprivation of disability rights and RPwD Act safeguards within Odisha State jurisdiction.',
        plainLanguage: 'Handles Odisha State and local-authority disability grievances.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Odisha',
        officialSourceUrl: 'https://scpdodisha.nic.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Odisha'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary: 'Covers Odisha State Government and local authorities; Central bodies belong to CCPD.',
        plainLanguage: 'Use for Odisha State matters; use CCPD for Central bodies.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Odisha',
        officialSourceUrl: 'https://scpdodisha.nic.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Odisha'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: 'Check current online/postal/in-person filing instructions on scpdodisha.nic.in.',
        plainLanguage: 'Follow submission guidance published on scpdodisha.nic.in.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Odisha',
        officialSourceUrl: 'https://scpdodisha.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Odisha'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary: 'Written complaint, Disability Certificate / UDID copy, opposite-party details, and supporting evidence.',
        plainLanguage: 'Include dated facts, respondent details, Disability Certificate copy, and supporting documents.',
        issuingAuthority: 'State Commissioner for Persons with Disabilities, Odisha',
        officialSourceUrl: 'https://scpdodisha.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Odisha'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      followUp: makeRule({
        summary: 'Follow up using acknowledgment reference and cause list updates on scpdodisha.nic.in.',
        plainLanguage: 'Track hearings and orders on scpdodisha.nic.in.',
        issuingAuthority: 'RPwD Act, 2016 (Sections 80 & 82)',
        officialSourceUrl: 'https://scpdodisha.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Odisha'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-karnataka-stale',
    title: 'Office of the State Commissioner for Persons with Disabilities, Karnataka',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government', 'private_establishment'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'education_inclusion',
      'reasonable_accommodation_services',
    ],
    status: 'active',
    jurisdiction: stateJurisdiction('Karnataka'),
    issuingAuthority:
      'Office of the State Commissioner for Persons with Disabilities, Government of Karnataka',
    officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
    submissionPortalUrl: null,
    publicationDate: null,
    effectiveDate: '2017-04-19',
    lastVerifiedAt: '2026-04-10',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Karnataka State Commissioner office in Bengaluru handling disability-rights grievances involving Karnataka State institutions. Source metadata needs fresh verification.',
    contactDetails: {
      officeAddress:
        'No. 55, 2nd Floor, Abhaya Sankerna, Risaldar Street, Seshadripuram, Bengaluru – 560020 (re-verify before visiting)',
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Last checked more than 180 days ago; verify current phone, email, and filing channel on dwdsc.karnataka.gov.in or CCPD State Commissioners list.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Statutory mandate covers Karnataka State establishments and deprivation of rights under Section 80 of the RPwD Act, 2016.',
        plainLanguage:
          'Covers Karnataka State government and local-body disability-rights grievances (re-verify current local filing desk).',
        issuingAuthority: 'Department for Empowerment of Differently Abled & Senior Citizens, Karnataka',
        officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Karnataka'),
        lastVerifiedAt: '2026-04-10',
        status: 'active',
      }),
      jurisdictionRule: makeRule({
        summary: 'Applies to Karnataka State jurisdiction; Central establishments fall under CCPD.',
        plainLanguage: 'Applies to Karnataka State matters.',
        issuingAuthority: 'Government of Karnataka',
        officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
        publicationDate: null,
        effectiveDate: '2017-04-19',
        jurisdiction: stateJurisdiction('Karnataka'),
        lastVerifiedAt: '2026-04-10',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: 'Verify current in-person, postal, or electronic filing instructions on dwdsc.karnataka.gov.in.',
        plainLanguage: 'Re-verify current filing modes on dwdsc.karnataka.gov.in before sending documents.',
        issuingAuthority: 'Government of Karnataka',
        officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Karnataka'),
        lastVerifiedAt: '2026-04-10',
        status: 'active',
      }),
      requiredMaterial: makeRule({
        summary: 'Written factual statement, Disability Certificate / UDID copy, opposite party details, and supporting records.',
        plainLanguage: 'Prepare your factual summary, respondent details, and supporting document copies.',
        issuingAuthority: 'Government of Karnataka',
        officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Karnataka'),
        lastVerifiedAt: '2026-04-10',
        status: 'active',
      }),
      followUp: makeRule({
        summary: 'Re-verify current hearing registry timelines on dwdsc.karnataka.gov.in.',
        plainLanguage: 'Check current contact and hearing schedule directly with the Karnataka office.',
        issuingAuthority: 'Government of Karnataka',
        officialSourceUrl: 'https://dwdsc.karnataka.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Karnataka'),
        lastVerifiedAt: '2026-04-10',
        status: 'active',
      }),
    },
  },

  {
    id: 'scpd-haryana-paused',
    title: 'State Commissioner for Persons with Disabilities Intake Portal, Haryana',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'reasonable_accommodation_services',
    ],
    status: 'paused',
    jurisdiction: stateJurisdiction('Haryana'),
    issuingAuthority:
      'Directorate of Social Justice & Empowerment / State Commissioner for Persons with Disabilities, Haryana',
    officialSourceUrl: 'https://socialjusticehry.gov.in/',
    submissionPortalUrl: null,
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Haryana disability welfare portal exists, while dedicated online State Commissioner e-filing status is marked paused until current portal filing rules and active office schedule are confirmed.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Check socialjusticehry.gov.in or CCPD State Commissioners list for current Panchkula/Chandigarh desk status before visiting.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Statutory RPwD Act Section 80 state-level complaints apply in Haryana; confirm current intake desk status on socialjusticehry.gov.in.',
        plainLanguage:
          'Haryana State matters fall under the State Commissioner, but current online intake confirmation is paused.',
        issuingAuthority: 'Directorate of Social Justice & Empowerment, Haryana',
        officialSourceUrl: 'https://socialjusticehry.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Haryana'),
        lastVerifiedAt: '2026-12-12',
        status: 'paused',
      }),
      jurisdictionRule: makeRule({
        summary: 'Haryana State establishments; Central bodies belong to CCPD.',
        plainLanguage: 'Applies to Haryana State institutions.',
        issuingAuthority: 'Directorate of Social Justice & Empowerment, Haryana',
        officialSourceUrl: 'https://socialjusticehry.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Haryana'),
        lastVerifiedAt: '2026-12-12',
        status: 'paused',
      }),
      submissionMethod: makeRule({
        summary: null,
        plainLanguage:
          'Online commissioner portal filing is currently paused/unconfirmed; check socialjusticehry.gov.in for active offline/written submission instructions.',
        issuingAuthority: 'Directorate of Social Justice & Empowerment, Haryana',
        officialSourceUrl: 'https://socialjusticehry.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Haryana'),
        lastVerifiedAt: '2026-12-12',
        status: 'paused',
      }),
      requiredMaterial: makeRule({
        summary: null,
        plainLanguage:
          'Keep standard written facts, Disability Certificate copy, and respondent details ready, and confirm exact enclosures with the Haryana office.',
        issuingAuthority: 'Directorate of Social Justice & Empowerment, Haryana',
        officialSourceUrl: 'https://socialjusticehry.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Haryana'),
        lastVerifiedAt: '2026-12-12',
        status: 'paused',
      }),
      followUp: makeRule({
        summary: null,
        plainLanguage: 'Confirm active hearing schedule directly on socialjusticehry.gov.in.',
        issuingAuthority: 'Directorate of Social Justice & Empowerment, Haryana',
        officialSourceUrl: 'https://socialjusticehry.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Haryana'),
        lastVerifiedAt: '2026-12-12',
        status: 'paused',
      }),
    },
  },

  {
    id: 'scpd-gujarat-unavailable',
    title: 'State Commissioner for Persons with Disabilities Direct Filing Details, Gujarat',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'reasonable_accommodation_services',
    ],
    status: 'unavailable',
    jurisdiction: stateJurisdiction('Gujarat'),
    issuingAuthority:
      'Social Justice and Empowerment Department, Government of Gujarat',
    officialSourceUrl: 'https://sje.gujarat.gov.in/disability/',
    submissionPortalUrl: null,
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Gujarat Social Justice & Empowerment portal is listed, while verified online filing workflows, officer contact numbers, and timelines are not available here and are not inferred.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Specific Gujarat Commissionerate address, email, and filing hours are unavailable here — verify directly on sje.gujarat.gov.in/disability/ or ccdisabilities.nic.in.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary: null,
        plainLanguage:
          'Statutory mandate rests with Gujarat State Commissioner for State matters, but state-specific procedure rules have not been verified here.',
        issuingAuthority: 'Social Justice and Empowerment Department, Gujarat',
        officialSourceUrl: 'https://sje.gujarat.gov.in/disability/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Gujarat'),
        lastVerifiedAt: '2026-12-12',
        status: 'unavailable',
      }),
      jurisdictionRule: makeRule({
        summary: 'Gujarat State jurisdiction; Central establishments fall under CCPD.',
        plainLanguage: 'Applies to Gujarat State offices.',
        issuingAuthority: 'Social Justice and Empowerment Department, Gujarat',
        officialSourceUrl: 'https://sje.gujarat.gov.in/disability/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Gujarat'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: null,
        plainLanguage: 'Submission portal and mailing instructions are unavailable here — check sje.gujarat.gov.in/disability/.',
        issuingAuthority: 'Social Justice and Empowerment Department, Gujarat',
        officialSourceUrl: 'https://sje.gujarat.gov.in/disability/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Gujarat'),
        lastVerifiedAt: '2026-12-12',
        status: 'unavailable',
      }),
      requiredMaterial: makeRule({
        summary: null,
        plainLanguage: 'Exact state-notified forms are unavailable here — check the official Gujarat portal before submitting.',
        issuingAuthority: 'Social Justice and Empowerment Department, Gujarat',
        officialSourceUrl: 'https://sje.gujarat.gov.in/disability/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Gujarat'),
        lastVerifiedAt: '2026-12-12',
        status: 'unavailable',
      }),
      followUp: makeRule({
        summary: null,
        plainLanguage: 'Follow-up timelines are unavailable here and are not guessed.',
        issuingAuthority: 'Social Justice and Empowerment Department, Gujarat',
        officialSourceUrl: 'https://sje.gujarat.gov.in/disability/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Gujarat'),
        lastVerifiedAt: '2026-12-12',
        status: 'unavailable',
      }),
    },
  },

  {
    id: 'scpd-bihar-awaiting-verification',
    title: 'State Commissioner for Persons with Disabilities Contact Channel, Bihar',
    officeCategory: 'state_commissioner',
    respondentScopes: ['state_government'],
    complaintDomains: [
      'employment_discrimination',
      'built_environment_accessibility',
      'reasonable_accommodation_services',
    ],
    status: 'awaiting_verification',
    jurisdiction: stateJurisdiction('Bihar'),
    issuingAuthority:
      'Office of the State Commissioner for Persons with Disabilities, Bihar (via CCPD Official States Directory)',
    officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
    submissionPortalUrl: null,
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-12',
    statutoryBasis: 'RPwD Act, 2016 (Sections 79–82)',
    plainLanguageOverview:
      'Awaiting direct verification of an active `.gov.in` / `.nic.in` State Commissioner portal and current contact order for Bihar. Use the CCPD States/UTs Commissioners list to confirm current official details.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote:
        'Awaiting verification from an official .gov.in / .nic.in Bihar State order or the CCPD States/UTs Commissioners directory.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary: null,
        plainLanguage:
          'State-level RPwD complaints in Bihar fall under the State Commissioner, but local intake instructions await official verification.',
        issuingAuthority: 'CCPD Official States/UTs Directory',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Bihar'),
        lastVerifiedAt: '2026-12-12',
        status: 'awaiting_verification',
      }),
      jurisdictionRule: makeRule({
        summary: 'Bihar State jurisdiction; Central establishments fall under CCPD.',
        plainLanguage: 'Applies to Bihar State matters.',
        issuingAuthority: 'CCPD Official States/UTs Directory',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Bihar'),
        lastVerifiedAt: '2026-12-12',
        status: 'active',
      }),
      submissionMethod: makeRule({
        summary: null,
        plainLanguage: 'Awaiting verification of current Bihar `.gov.in` filing address or portal.',
        issuingAuthority: 'CCPD Official States/UTs Directory',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Bihar'),
        lastVerifiedAt: '2026-12-12',
        status: 'awaiting_verification',
      }),
      requiredMaterial: makeRule({
        summary: null,
        plainLanguage: 'Awaiting verification of state-specific form requirements; confirm via ccdisabilities.nic.in.',
        issuingAuthority: 'CCPD Official States/UTs Directory',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Bihar'),
        lastVerifiedAt: '2026-12-12',
        status: 'awaiting_verification',
      }),
      followUp: makeRule({
        summary: null,
        plainLanguage: 'Follow-up timelines await official verification.',
        issuingAuthority: 'CCPD Official States/UTs Directory',
        officialSourceUrl: 'https://www.ccdisabilities.nic.in/',
        publicationDate: null,
        effectiveDate: null,
        jurisdiction: stateJurisdiction('Bihar'),
        lastVerifiedAt: '2026-12-12',
        status: 'awaiting_verification',
      }),
    },
  },

  {
    id: 'pwd-act-1995-commissioner-expired',
    title: 'Persons with Disabilities Act, 1995 Commissioner Complaint Channel (Repealed)',
    officeCategory: 'chief_commissioner',
    respondentScopes: ['central_government', 'state_government'],
    complaintDomains: ['employment_discrimination', 'reasonable_accommodation_services'],
    status: 'expired',
    jurisdiction: NAT,
    issuingAuthority: 'Parliament of India — Repealed by Section 102 of RPwD Act, 2016',
    officialSourceUrl: 'https://www.indiacode.nic.in/',
    submissionPortalUrl: null,
    publicationDate: '1996-01-01',
    effectiveDate: '1996-02-07',
    lastVerifiedAt: '2026-12-10',
    statutoryBasis: 'PwD Act, 1995 (Repealed effective 2017-04-19 via RPwD Act, 2016 Section 102)',
    plainLanguageOverview:
      'Historical reference only: the 1995 PwD Act was repealed on 19 April 2017 by Section 102 of the RPwD Act, 2016. New complaints must use the RPwD Act, 2016 channels above.',
    contactDetails: {
      officeAddress: null,
      helplineOrPhone: null,
      email: null,
      contactVerificationNote: 'Superseded by the RPwD Act, 2016 Chief and State Commissioner channels.',
    },
    feeInfo: { summary: null, isFree: null },
    rules: {
      receivableComplaints: makeRule({
        summary:
          'Expired/Repealed: Under Section 102 of the RPwD Act, 2016, the 1995 Act is repealed (with savings only for prior actions taken under it).',
        plainLanguage: 'Do not file new complaints under the repealed 1995 Act; use RPwD Act, 2016 channels.',
        issuingAuthority: 'Parliament of India — RPwD Act, 2016 (Section 102)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'expired',
      }),
      jurisdictionRule: makeRule({
        summary: 'Superseded across India effective 2017-04-19.',
        plainLanguage: 'Replaced nationwide by RPwD Act, 2016.',
        issuingAuthority: 'Parliament of India',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'expired',
      }),
      submissionMethod: makeRule({
        summary: 'Closed for new filings; file under RPwD Act, 2016 channels.',
        plainLanguage: 'No longer accepts new filings.',
        issuingAuthority: 'Parliament of India',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'expired',
      }),
      requiredMaterial: makeRule({
        summary: null,
        plainLanguage: 'Not applicable for new complaints (use RPwD Rules, 2017 requirements).',
        issuingAuthority: 'Parliament of India',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'expired',
      }),
      followUp: makeRule({
        summary: 'Only prior orders/actions saved under Section 102(2) continue as deemed under the 2016 Act.',
        plainLanguage: 'Only older actions saved under Section 102(2) remain valid.',
        issuingAuthority: 'Parliament of India — Section 102(2)',
        officialSourceUrl: 'https://www.indiacode.nic.in/',
        publicationDate: '2016-12-28',
        effectiveDate: '2017-04-19',
        jurisdiction: NAT,
        lastVerifiedAt: '2026-12-10',
        status: 'expired',
      }),
    },
  },
]);
