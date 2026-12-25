export const MATERNITY_JOURNEY_VERIFIED_AT = '2026-12-24';

export const MATERNITY_STATES_AND_UTS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
];

export const EMPLOYMENT_CATEGORIES = [
  { id: 'private_employee', label: 'Employee in a private or non-government workplace' },
  { id: 'esi_possible', label: 'Employee who may be covered by ESI, or is unsure' },
  { id: 'public_employee', label: 'Government or public-sector employee' },
  { id: 'informal_worker', label: 'Informal, self-employed, gig, or other independent work' },
  { id: 'unsure', label: 'I am not sure which category applies' }
];

export const MATERNITY_SOURCES = [
  {
    id: 'maternity-benefit-act',
    title: 'Maternity Benefit Act, 1961',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'India; application and administration can depend on establishment and the applicable government',
    sourceType: 'Central law',
    publishedDate: '1961-12-12',
    effectiveDate: null,
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 180,
    status: 'reviewed',
    url: 'https://www.labour.gov.in/static/uploads/2025/06/811d51e052c2e98592fcd55ca6f3ca52.pdf',
    note: 'Use the Act and later amendments together. The Act itself contains application and ESI-related provisions; this planner does not decide which provisions apply to a person or establishment.'
  },
  {
    id: 'maternity-benefit-amendment-2017',
    title: 'Maternity Benefit (Amendment) Act, 2017',
    authority: 'Ministry of Labour and Employment, Government of India',
    jurisdiction: 'India; read with the principal Act and provision-specific commencement information',
    sourceType: 'Central amendment',
    publishedDate: '2017-03-28',
    effectiveDate: null,
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 180,
    status: 'reviewed',
    url: 'https://www.labour.gov.in/static/uploads/2025/07/b474f27e24a77e762d68b87bf12a8662.pdf',
    note: 'The document records the amendment and commencement details. Confirm later amendments and any provision-specific commencement before relying on a rule.'
  },
  {
    id: 'esic-standard-note',
    title: 'Employees’ State Insurance Scheme: Standard Note',
    authority: 'Employees’ State Insurance Corporation, Ministry of Labour and Employment',
    jurisdiction: 'India; applies only within the relevant ESI framework and subject to current rules and facts',
    sourceType: 'Official scheme overview',
    publishedDate: '2025-01-01',
    effectiveDate: null,
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 180,
    status: 'reviewed',
    url: 'https://nta.esic.gov.in/attachments/publicationfile/Standard_Note_on_Employees_State_Insurance_Scheme_as_on_01_01_2025_English_1757940841.pdf',
    note: 'This is a dated overview, not an individual coverage or benefit decision. Confirm current insured status, procedure, and requirements with ESIC.'
  },
  {
    id: 'pmmvy',
    title: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    authority: 'Ministry of Women and Child Development, Government of India',
    jurisdiction: 'Central scheme administered through State and Union Territory implementation arrangements',
    sourceType: 'Scheme information',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 90,
    status: 'reviewed',
    url: 'https://www.wcd.gov.in/women/pradhan-mantri-matru-vandana-yojna',
    note: 'The official page describes scheme rules and state implementation differences. It does not determine an individual’s eligibility; check current state instructions and the linked official documents.'
  },
  {
    id: 'jsy',
    title: 'Janani Suraksha Yojana (JSY)',
    authority: 'National Health Mission, Ministry of Health and Family Welfare, Government of India',
    jurisdiction: 'India; state-specific implementation information is published by the health system',
    sourceType: 'Public health scheme information',
    publishedDate: null,
    effectiveDate: null,
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 90,
    status: 'reviewed',
    url: 'https://www.nhm.gov.in/index1.php?lang=1&level=3&lid=309&sublinkid=841',
    note: 'Use this official overview to find current instructions. The planner does not assess eligibility or infer an amount, deadline, or approval.'
  },
  {
    id: 'ccs-leave-rules',
    title: 'Central Civil Services (Leave) Rules, 1972',
    authority: 'Department of Personnel and Training, Government of India',
    jurisdiction: 'Central Government civil services covered by the published rules; not a general rule for all public employees',
    sourceType: 'Central public-service rules',
    publishedDate: null,
    effectiveDate: null,
    sourceUpdatedAt: '2023-10-18',
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 180,
    status: 'reviewed',
    url: 'https://dopt.gov.in/documents/acts-and-policies/personnel-policy-division-YzM0EjMtQWa',
    note: 'The DoPT page identifies an updated rule set. State, local-body, PSU, and other public employees may have different service rules; confirm with the employing authority.'
  },
  {
    id: 'telangana-kcr-kit-legacy',
    title: 'KCR Kit page (historical state page; current status unconfirmed)',
    authority: 'Hyderabad District Administration, Government of Telangana',
    jurisdiction: 'Telangana; a district information page, not proof of current scheme operation or entitlement',
    sourceType: 'Historical state information page',
    publishedDate: null,
    sourceUpdatedAt: '2019-04-27',
    effectiveDate: null,
    lastVerifiedAt: MATERNITY_JOURNEY_VERIFIED_AT,
    reviewIntervalDays: 1,
    status: 'historical-unconfirmed',
    url: 'https://hyderabad.telangana.gov.in/scheme/kcr-kit/',
    note: 'The page contains an old scheme period ending in 2022. Current status, process, and availability are not confirmed here. Ask the Telangana health department or local public health facility.'
  }
];

export const MATERNITY_CHECKLISTS = {
  employment: [
    'Identify the broad employment relationship and the establishment or service-rule context.',
    'Ask the employer or responsible office which current law, service rule, or policy they use for this request.',
    'If ESI may apply, confirm current insured status and process with ESIC; do not assume one route replaces another.',
    'Request the current document list and submission channel from the responsible office.',
    'Keep a copy of the request and acknowledgement, without adding identity or medical documents to this planner.'
  ],
  public: [
    'Check whether the workplace is covered by the relevant public-service rules or a separate employer policy.',
    'Ask the HR or service-rule office for the current return-to-work, leave, and workplace communication process.',
    'Confirm any review or grievance route in the employer’s published rules.',
    'Keep the date and reference of communications in a private record.'
  ],
  scheme: [
    'Choose the scheme or public health route only after checking the current official scheme page.',
    'Confirm the implementing office and current application instructions for the selected State or Union Territory.',
    'Ask the office for its current evidence list; do not upload documents into this planner.',
    'Record the application and response dates only if useful, and keep reference numbers out of shared exports.'
  ],
  informal: [
    'Check current central and State or Union Territory scheme information with the relevant public department.',
    'Ask a public health facility or the listed scheme office which route is currently active in the area.',
    'Request a plain-language explanation of evidence, application, and grievance steps.',
    'Do not treat a scheme page as confirmation that a person qualifies or will receive payment.'
  ]
};

export const EMPLOYMENT_PATHWAY_SUMMARIES = {
  private_employee: {
    heading: 'Workplace protection and employer process',
    text: 'Start by asking which current employment law and establishment rules the employer applies. Coverage depends on the employment relationship, establishment, applicable law, and facts; this planner does not decide it.',
    checklist: 'employment',
    sourceIds: ['maternity-benefit-act', 'maternity-benefit-amendment-2017']
  },
  esi_possible: {
    heading: 'Check the ESI route and workplace route',
    text: 'Ask ESIC to confirm current insured status and process, and ask the employer which workplace rules apply. The planner cannot decide coverage or entitlement.',
    checklist: 'employment',
    sourceIds: ['esic-standard-note', 'maternity-benefit-act', 'maternity-benefit-amendment-2017']
  },
  public_employee: {
    heading: 'Public employment service rules',
    text: 'Ask the employing department or HR office for the service rules that apply to this post. The DoPT source below is for central civil services; State, local, PSU, and other public employers may follow different rules.',
    checklist: 'public',
    sourceIds: ['ccs-leave-rules']
  },
  informal_worker: {
    heading: 'Public scheme and health-service routes',
    text: 'Check current scheme and public health instructions with the State or Union Territory implementing office. The route and criteria may differ; no scheme eligibility is determined here.',
    checklist: 'informal',
    sourceIds: ['pmmvy', 'jsy']
  },
  unsure: {
    heading: 'Clarify the route with an official office',
    text: 'Employment category and scheme coverage are not clear from the information in this planner. Ask the employer, ESIC, or the relevant State or Union Territory scheme office which process applies.',
    checklist: 'scheme',
    sourceIds: ['maternity-benefit-act', 'esic-standard-note', 'pmmvy', 'jsy']
  }
};
