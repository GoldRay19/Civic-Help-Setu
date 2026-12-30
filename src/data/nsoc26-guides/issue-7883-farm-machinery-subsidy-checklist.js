export default {
  id: '7883',
  pageComponent: 'FieldGuideWorkspace',
  title: 'Farm Machinery Subsidy Application Document Checklist',
  summary: 'Prepare to check current farm machinery assistance and submit through the official central or state agriculture channel. The guide separates applicant, machine, scheme-year and document checks and never assumes a subsidy amount or approval.',
  focus: 'Farm machinery assistance is implemented through central and state arrangements. Eligibility, eligible equipment, application windows, beneficiary contribution, subsidy ceilings, approved dealers and payment steps can change by scheme year and state. Verify the current state circular and portal before buying machinery or paying anyone.',
  jurisdictionNote: 'The applicable scheme and application route depend on state/UT, district allocation, applicant category, equipment, scheme year and available budget. A central portal listing is not proof that an application window is open or funds remain available in a district.',
  steps: [
    { title: 'Identify the scheme and scheme year', detail: 'Check the current Department of Agriculture and Farmers Welfare mechanisation portal and the latest state agriculture department circular. Confirm whether the assistance is SMAM, a state scheme or another notified programme.' },
    { title: 'Check applicant and equipment eligibility', detail: 'Read the current scheme-year conditions for the applicant type, equipment category, land/usage requirements, prior-benefit restrictions and district allocation. Do not rely on a past-year list.' },
    { title: 'Verify the application window and dealer rules', detail: 'Confirm whether registration is open, whether prior approval is required before purchase, which manufacturers/dealers are approved and what quotation or testing documents are required.' },
    { title: 'Prepare only the required documents', detail: 'Use the official checklist for the relevant state and applicant category. Keep identity, land, bank and payment records private; do not upload them to this guide.' },
    { title: 'Submit through the official channel', detail: 'Use the official DBT agriculture mechanisation portal or state portal named in the current circular. Save the acknowledgement and check status using the portal’s official process.' },
    { title: 'Follow up on a delay or rejection', detail: 'Request the reason and applicable rule from the designated agriculture office. Use the published grievance route; never pay an agent for a guaranteed sanction.' }
  ],
  checklist: [
    { id: 'scheme', label: 'Current scheme and scheme year identified', detail: 'Confirm the latest central/state circular and effective period.' },
    { id: 'jurisdiction', label: 'State, district and responsible agriculture office confirmed', detail: 'Check the district allocation and local nodal office.' },
    { id: 'applicant', label: 'Applicant category and eligibility conditions checked', detail: 'Do not assume all applicants or groups have the same criteria.' },
    { id: 'equipment', label: 'Equipment category and specifications match the current list', detail: 'Confirm the model, testing/certification and approved supplier requirements.' },
    { id: 'window', label: 'Application window and prior-approval rule checked', detail: 'Do not purchase before checking whether approval must precede purchase.' },
    { id: 'documents', label: 'Current official document list obtained', detail: 'Requirements can differ by state, category and scheme year.' },
    { id: 'contribution', label: 'Beneficiary contribution, subsidy ceiling and budget verified', detail: 'Do not rely on historic percentages or an advertised guaranteed amount.' },
    { id: 'dealer', label: 'Approved dealer/manufacturer status checked', detail: 'Verify directly on the official portal or current state notice.' },
    { id: 'ack', label: 'Official acknowledgement and application status retained', detail: 'Keep application and payment references private.' },
    { id: 'grievance', label: 'Official grievance route identified', detail: 'Use the responsible department if the application is delayed or rejected.' }
  ],
  scenarios: [
    { title: 'The scheme portal is visible but application is closed', response: 'Do not treat the portal as an open application window. Check the current state circular or ask the designated office for the next notified window.' },
    { title: 'Dealer asks for an advance payment to secure subsidy', response: 'Verify dealer approval and payment rules independently; no agent can guarantee government sanction.' },
    { title: 'The machinery was purchased before approval', response: 'Check the applicable scheme rule with the nodal office; do not assume retrospective subsidy is permitted.' },
    { title: 'A past-year subsidy rate is advertised', response: 'Use only the current scheme-year circular and state allocation. Treat older rates as historical until reconfirmed.' }
  ],
  sourceHints: [
    'Department of Agriculture and Farmers Welfare — Digital Platform for Farm Mechanization and Technology / DBT Agriculture Mechanization: https://agrimachinery.nic.in/',
    'Press Information Bureau, Ministry of Agriculture and Farmers Welfare — National Farm Mechanisation Policy (11 August 2026): https://www.pib.gov.in/PressReleasePage.aspx?PRID=2297647&lang=1&reg=48',
    'State Agriculture Department and District Agriculture Office: verify the current scheme-year notification, local allocation, application window and approved supplier list.'
  ],
  workflow: {
    heading: 'Prepare a farm machinery subsidy application checklist',
    description: 'This is a session-only planning note. It does not determine eligibility, reserve funds or submit an application.',
    fields: [
      { name: 'state', label: 'State or Union Territory', required: true },
      { name: 'district', label: 'District', required: true },
      { name: 'applicantType', label: 'Applicant type', type: 'select', required: true, options: ['Individual farmer', 'Farmer group / SHG', 'Cooperative / FPO', 'Custom Hiring Centre / Farm Machinery Bank', 'Other / unsure'] },
      { name: 'schemeYear', label: 'Scheme or financial year being checked', required: true },
      { name: 'schemeName', label: 'Scheme name from current official notice (if known)', required: false },
      { name: 'equipment', label: 'Machinery or equipment category', required: true },
      { name: 'officialPortal', label: 'Official application portal or notice URL', required: true },
      { name: 'windowStatus', label: 'Application window status', type: 'select', required: true, options: ['Open — verified on current official notice', 'Not open / closed', 'Not published', 'Unable to verify'] },
      { name: 'notes', label: 'Questions for the agriculture office (no identity/bank details)', type: 'textarea', required: false }
    ],
    nextSteps: [
      'Confirm the scheme-year circular, applicant eligibility and equipment list on the official central/state portal.',
      'Ask whether prior approval is required before purchase and confirm approved supplier rules.',
      'Obtain the current document list, beneficiary contribution and district budget information from the nodal office.',
      'Submit only through the portal named in the current official notice and keep the acknowledgement.',
      'Treat any subsidy amount, approval or payment timeline as unconfirmed until the competent authority publishes or communicates it.'
    ]
  }
};
