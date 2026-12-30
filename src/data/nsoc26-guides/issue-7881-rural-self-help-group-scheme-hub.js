export default {
  id: '7881',
  pageComponent: 'FieldGuideWorkspace',
  title: 'Rural Self-Help Group Scheme Application Information Hub',
  summary: 'A role-aware navigator for finding official self-help group formation, capacity-building, bank-linkage and livelihood support information. It helps identify the State Rural Livelihoods Mission and block-level support institution without implying that funding is guaranteed.',
  focus: 'DAY-NRLM and state rural livelihoods programmes work through community institutions, federations and banks. Revolving funds, community investment funds, credit and livelihood support have scheme-specific conditions and are not automatic individual cash grants. Verify the current state process and the group’s status with the official mission team.',
  jurisdictionNote: 'Group formation, eligibility, support structures, documents and access to funds vary by State/UT, district, block, mission phase and programme component. A national scheme description is not an individual approval or a promise that a local application window is open.',
  steps: [
    { title: 'Identify the programme and support need', detail: 'Clarify whether the enquiry is about joining or forming an SHG, strengthening an existing group, bank linkage, training, livelihood support or a specific notified programme.' },
    { title: 'Locate the State Rural Livelihoods Mission', detail: 'Use the Ministry of Rural Development/DAY-NRLM official information and the state government’s SRLM directory to find the district and block mission support unit.' },
    { title: 'Ask the local community institution', detail: 'Where available, contact the village organisation, cluster-level federation, community resource person or block mission team for the locally applicable process.' },
    { title: 'Confirm role-specific requirements', detail: 'Ask whether the request is for an existing SHG, a newly forming group, a federation or another institution, and obtain the current written checklist for records and meetings.' },
    { title: 'Check finance and scheme conditions', detail: 'Verify bank linkage, revolving fund, community investment fund, interest support and livelihood components separately. Confirm group-level criteria and current allocations; do not assume a fixed entitlement.' },
    { title: 'Use official grievance and support channels', detail: 'Keep meeting resolutions and official acknowledgements with the group. Report demands for unofficial fees or misleading funding promises through the state mission’s published grievance route.' }
  ],
  checklist: [
    { id: 'need', label: 'Support need identified', detail: 'Formation, group strengthening, bank linkage, training, livelihood or scheme information.' },
    { id: 'location', label: 'State, district, block and village confirmed', detail: 'Local mission units and processes are state-specific.' },
    { id: 'stage', label: 'Group stage and institutional level identified', detail: 'New group, existing SHG, village organisation or federation.' },
    { id: 'role', label: 'Enquirer role clarified', detail: 'Member, office bearer, prospective member or community facilitator.' },
    { id: 'mission', label: 'State SRLM and block mission contact verified', detail: 'Use official state government or Ministry of Rural Development sources.' },
    { id: 'criteria', label: 'Current programme component and criteria obtained', detail: 'Do not assume a universal application form or eligibility rule.' },
    { id: 'records', label: 'Only required group records identified', detail: 'Ask the mission team for the current list; do not upload personal member records here.' },
    { id: 'finance', label: 'Fund, credit and contribution conditions checked separately', detail: 'Revolving Fund, CIF, bank credit and subsidy are not interchangeable.' },
    { id: 'grievance', label: 'Official support/grievance route recorded', detail: 'Do not pay intermediaries for guaranteed enrolment or funding.' }
  ],
  scenarios: [
    { title: 'A new group wants to join the programme', response: 'Ask the block mission team or authorised community facilitator about local mobilisation and group formation steps.' },
    { title: 'An existing SHG asks about a revolving fund or CIF', response: 'Confirm the current criteria, group-level performance requirements, federation role and available allocation; do not assume automatic payment.' },
    { title: 'A bank linkage request is delayed', response: 'Ask the bank and SRLM support unit for the recorded stage and missing requirements; retain written acknowledgements.' },
    { title: 'An agent promises guaranteed grant money for a fee', response: 'Do not pay for a guaranteed benefit. Verify the programme and report suspected fraud through official mission/bank channels.' }
  ],
  sourceHints: [
    'Ministry of Rural Development — DAY-NRLM / National Rural Livelihoods Mission information and guidelines: https://rural.gov.in/',
    'National Career Service — DAY-NRLM scheme overview: https://ncs.gov.in/deenDayalAntyodayScheme',
    'State Rural Livelihoods Mission (SRLM): use the relevant state government portal for district/block contacts, current circulars and grievance channels.'
  ],
  workflow: {
    heading: 'Find the right SHG support route',
    description: 'This session-only navigator helps route an enquiry. It does not register a group, submit a scheme application or approve funding.',
    fields: [
      { name: 'state', label: 'State or Union Territory', required: true },
      { name: 'district', label: 'District', required: true },
      { name: 'block', label: 'Block', required: true },
      { name: 'village', label: 'Village or Gram Panchayat', required: false },
      { name: 'groupStage', label: 'Group or institution stage', type: 'select', required: true, options: ['Interested in forming a new SHG', 'Existing SHG', 'Village Organisation', 'Cluster Level Federation', 'Other / unsure'] },
      { name: 'role', label: 'Your role in the enquiry', type: 'select', required: true, options: ['Prospective member', 'SHG member', 'SHG office bearer', 'Federation representative', 'Community facilitator', 'Other / prefer not to say'] },
      { name: 'supportNeed', label: 'Support needed', type: 'select', required: true, options: ['Group formation or joining', 'Group strengthening and training', 'Bank account or credit linkage', 'Revolving Fund / Community Investment Fund information', 'Farm or non-farm livelihood support', 'Scheme convergence or entitlement information', 'Grievance or delayed support'] },
      { name: 'existingContact', label: 'Known official mission/federation contact (optional)', required: false },
      { name: 'questions', label: 'Questions to ask the block mission team (no member names or bank details)', type: 'textarea', required: false }
    ],
    nextSteps: [
      'Locate the State Rural Livelihoods Mission and the block mission support unit for the selected district.',
      'Ask the authorised community facilitator, village organisation or federation about the current local process.',
      'Obtain the current written criteria and records list for the group stage and support component.',
      'Verify bank linkage, revolving fund, CIF, credit and livelihood support separately; no funding is guaranteed.',
      'Use the state mission’s official grievance channel for delays or suspected demands for unofficial fees.'
    ]
  }
};
