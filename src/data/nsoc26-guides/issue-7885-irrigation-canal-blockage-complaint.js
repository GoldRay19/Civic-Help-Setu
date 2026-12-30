export default {
  id: '7885',
  pageComponent: 'FieldGuideWorkspace',
  title: 'Irrigation Canal Blockage Complaint and Authority Finder',
  summary: 'Prepare a location-aware report for a blocked, damaged or obstructed irrigation canal. Identify the state irrigation/water-resources authority and local division, record safe evidence and follow the official complaint acknowledgement and escalation path.',
  focus: 'Do not enter a canal, climb an embankment, remove debris, operate gates or approach a breach or fast-moving water. If flooding or an embankment failure threatens people or property, alert local emergency and district authorities immediately.',
  jurisdictionNote: 'Canal ownership, maintenance responsibility and complaint channels depend on the state, irrigation project, canal division and reach. Confirm the responsible department and field office from the official state water-resources/irrigation directory; do not assume the nearest office is competent.',
  steps: [
    { title: 'Assess immediate safety', detail: 'Keep away from unstable banks, flowing water, damaged gates and suspected embankment breaches. Do not attempt to clear or repair the canal yourself.' },
    { title: 'Locate the canal reach', detail: 'Record the state, district, block, village, canal or distributary name, and a public landmark or reach/chainage if it is already known from a safe source.' },
    { title: 'Identify the responsible authority', detail: 'Check the state irrigation/water-resources department directory for the project, division, subdivision or section office responsible for that canal reach.' },
    { title: 'Prepare a factual complaint', detail: 'Describe the visible obstruction or damage, date observed, affected reach and any safely obtained evidence. Do not enter private land or the canal to collect photographs.' },
    { title: 'Submit and retain acknowledgement', detail: 'Use the published department grievance portal, helpline or office. Retain the complaint reference privately and ask for the responsible division and inspection status.' },
    { title: 'Escalate an unresolved report', detail: 'Follow the department's published district/state grievance route. For a breach or flood threat, contact district disaster-management/local emergency authorities without waiting for routine escalation.' }
  ],
  checklist: [
    { id: 'jurisdiction', label: 'State, district and block confirmed', detail: 'These determine the relevant water-resources department.' },
    { id: 'canal', label: 'Canal, branch or distributary name identified', detail: 'Use an official project map or sign visible from a safe public place.' },
    { id: 'reach', label: 'Affected village/reach and public landmark recorded', detail: 'Do not publish a private household address or personal coordinates.' },
    { id: 'issue', label: 'Blockage or damage type described factually', detail: 'Do not guess the cause or assign blame.' },
    { id: 'authority', label: 'Responsible division/subdivision verified', detail: 'Check the state department's official directory.' },
    { id: 'evidence', label: 'Safe evidence and observation date noted', detail: 'Do not enter the canal, private land or unsafe embankment.' },
    { id: 'ack', label: 'Official complaint acknowledgement retained', detail: 'Keep reference details private and request written status.' },
    { id: 'escalation', label: 'Emergency or grievance escalation route checked', detail: 'Use emergency channels immediately for breach/flood risk.' }
  ],
  scenarios: [
    { title: 'Canal is blocked by debris or silt', response: 'Report the affected reach and observed obstruction to the responsible canal division; do not remove it yourself.' },
    { title: 'Embankment is damaged or water is escaping', response: 'Keep away and alert district emergency/disaster-management authorities and the irrigation department immediately.' },
    { title: 'The responsible division is unclear', response: 'Use the state water-resources department's project and division directory; ask the district office to confirm jurisdiction.' },
    { title: 'No acknowledgement is received', response: 'Use the official grievance route and request a dated acknowledgement; do not submit duplicate reports to unverified contacts.' }
  ],
  sourceHints: [
    'Ministry of Jal Shakti, Department of Water Resources, River Development and Ganga Rejuvenation: https://jalshakti-dowr.gov.in/',
    'State Government Irrigation / Water Resources Department: verify the canal project, division and subdivision directory for the affected reach.',
    'District Administration / District Disaster Management Authority: use its official emergency route for an embankment breach or flood threat.'
  ],
  workflow: {
    heading: 'Prepare a canal blockage or damage complaint',
    description: 'This session-only note helps identify the responsible authority. It does not submit a complaint or determine canal ownership.',
    fields: [
      { name: 'state', label: 'State or Union Territory', required: true },
      { name: 'district', label: 'District', required: true },
      { name: 'block', label: 'Block or tehsil', required: true },
      { name: 'village', label: 'Village or locality', required: true },
      { name: 'canalName', label: 'Canal, branch or distributary name (if known)', required: true },
      { name: 'issueType', label: 'Observed issue', type: 'select', required: true, options: ['Debris or vegetation blockage', 'Silt accumulation', 'Damaged canal lining or structure', 'Gate or regulator damage', 'Embankment erosion or breach', 'Water not reaching the expected outlet', 'Other / unsure'] },
      { name: 'observedOn', label: 'Date observed', type: 'date', required: false },
      { name: 'landmark', label: 'Nearby public landmark or known reach/chainage', required: true },
      { name: 'notes', label: 'Factual description (do not include personal data)', type: 'textarea', required: false }
    ],
    nextSteps: [
      'Keep away from water, damaged banks and gates; do not attempt a repair or debris removal.',
      'Confirm the state department, canal project and responsible division from an official directory.',
      'Submit the factual report through the published department channel and retain the acknowledgement privately.',
      'For a breach or flood threat, alert district emergency/disaster-management authorities immediately.',
      'Use the department grievance route for unresolved non-emergency complaints.'
    ]
  }
};
