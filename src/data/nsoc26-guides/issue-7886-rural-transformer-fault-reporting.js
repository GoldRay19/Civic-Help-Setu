export default {
  id: '7886',
  pageComponent: 'FieldGuideWorkspace',
  title: 'Rural Electricity Transformer Fault Reporting Guide',
  summary: 'Prepare a safety-first report for a damaged, leaking, smoking, overheating or otherwise faulty distribution transformer. Identify the responsible DISCOM, record a safe location description and follow the official complaint and escalation route.',
  focus: 'Keep well away from transformers, fallen wires, sparks, smoke, oil leaks and damaged enclosures. Never touch, open, climb or attempt to repair electrical equipment. Do not approach to take a photograph. If there is immediate danger, warn others from a safe distance and contact the appropriate local emergency service before making a routine utility complaint.',
  jurisdictionNote: 'The distribution company, complaint number, local section office, service standards and escalation sequence depend on the state, DISCOM and supply area. Confirm the responsible utility using a recent bill or official utility directory; do not infer it from an unsafe site visit.',
  steps: [
    { title: 'Make the area safe', detail: 'Do not approach or touch the transformer, wires, fence, oil or debris. Keep people away from a safe distance. For fire, injury or immediate public danger, contact local emergency responders.' },
    { title: 'Identify the distribution utility', detail: 'Use a recent electricity bill or the official state/DISCOM service-area directory to identify the utility and subdivision responsible for the village.' },
    { title: 'Describe the fault without approaching', detail: 'Record the village, block, nearby public landmark, date observed and what can be seen safely. Do not enter a fenced site or collect equipment labels from close range.' },
    { title: 'Use the official fault channel', detail: 'Submit the report through the DISCOM complaint centre, official app, website or published local office. Keep the acknowledgement/reference privately.' },
    { title: 'Follow up and escalate', detail: 'If unresolved, use the utility's published escalation sequence, consumer grievance forum and State Electricity Ombudsman/SERC route where applicable. Verify the current filing rules and time limits.' }
  ],
  checklist: [
    { id: 'safe-distance', label: 'Observation made only from a safe public location', detail: 'Do not touch, open, climb or approach damaged equipment.' },
    { id: 'utility', label: 'Responsible DISCOM and subdivision confirmed', detail: 'Use a recent bill or official service-area directory.' },
    { id: 'location', label: 'Village, block and public landmark recorded', detail: 'Avoid publishing private household details or exact personal coordinates.' },
    { id: 'fault', label: 'Visible fault type and observation date recorded', detail: 'Describe only what is safely visible; do not diagnose the electrical cause.' },
    { id: 'channel', label: 'Official complaint channel checked', detail: 'Use the utility's published phone/app/portal/office.' },
    { id: 'ack', label: 'Complaint acknowledgement retained privately', detail: 'Do not post full customer IDs or personal details publicly.' },
    { id: 'escalation', label: 'Current grievance escalation route verified', detail: 'Confirm DISCOM CGRF and State Electricity Ombudsman/SERC rules.' }
  ],
  scenarios: [
    { title: 'Smoke, sparks, fire or fallen wires', response: 'Do not approach. Keep others away and contact local emergency responders and the DISCOM emergency fault channel.' },
    { title: 'Repeated outage but no visible damage', response: 'Report the outage through the DISCOM service channel; do not assume the transformer is the cause.' },
    { title: 'Complaint reference received but no update', response: 'Ask the utility for a written status and follow its published escalation ladder.' },
    { title: 'Utility area is unclear', response: 'Check the service area using a recent bill or official state/DISCOM directory before sending the report.' }
  ],
  sourceHints: [
    'Central Electricity Authority — Distribution Planning and Technology, including published O&M guidance for distribution transformers: https://cea.nic.in/divisionPage/528?lang=en',
    'Responsible State DISCOM official website: use its published outage/fault complaint channel and subdivision directory; state-specific contact details are not prefilled.',
    'State Electricity Regulatory Commission and DISCOM Consumer Grievance Redressal Forum: verify the current escalation sequence for the supply area.'
  ],
  workflow: {
    heading: 'Prepare a safe transformer fault report',
    description: 'Use public-location details only. This form stays in the current page session and does not submit a complaint.',
    fields: [
      { name: 'state', label: 'State or Union Territory', required: true },
      { name: 'district', label: 'District', required: true },
      { name: 'block', label: 'Block or tehsil', required: false },
      { name: 'village', label: 'Village or locality', required: true },
      { name: 'utility', label: 'Distribution utility / DISCOM', required: true },
      { name: 'faultType', label: 'Safely observed fault', type: 'select', required: true, options: ['Smoke or fire', 'Sparks or exposed wiring', 'Oil leak', 'Visible physical damage', 'Unusual noise or overheating observed from a distance', 'Power outage only', 'Other / unsure'] },
      { name: 'observedOn', label: 'Date observed', type: 'date', required: false },
      { name: 'landmark', label: 'Nearby public landmark (no private address)', required: true },
      { name: 'safeNotes', label: 'Brief factual observation (no names, phone numbers or account IDs)', type: 'textarea', required: false, placeholder: 'Describe only what was visible from a safe distance.' }
    ],
    nextSteps: [
      'Keep people away from the equipment; never touch, open or attempt a repair.',
      'Confirm the DISCOM and subdivision from a recent bill or official service-area directory.',
      'Use the utility’s official fault/outage complaint channel and retain the acknowledgement privately.',
      'For an unresolved complaint, verify the current DISCOM grievance forum and State Electricity Ombudsman/SERC procedure.',
      'Do not treat this local preparation note as a submitted complaint or proof of repair.'
    ]
  }
};
