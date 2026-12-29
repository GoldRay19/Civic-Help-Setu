import { createElement } from 'react';
import RoadWorkInspection from '../../features/roadWorkInspection/RoadWorkInspection.jsx';
import { checklist, roadOwners, sourceLabels } from '../../features/roadWorkInspection/guidance.js';

// Keep the existing hub identity and summary API. The Learn route and the hub use the same guide.
export const AUTHORITIES_6866 = ['nhai', 'kerala', 'dhule', 'chennai'].map((id) => {
  const { level, name, scope } = roadOwners[id];
  return { level, body: name, role: scope };
});

export const CHECKLIST_GROUPS_6866 = [
  { heading: 'Identify the work', items: checklist.slice(0, 2) },
  { heading: 'Evidence and contract', items: checklist.slice(2, 4) },
  { heading: 'Follow-up', items: checklist.slice(4) },
];

export const FRESHNESS_STATUSES_6866 = Object.keys(sourceLabels);

const fields = [{
  id: 'purpose', label: 'What do you need help with?', type: 'select', required: true,
  options: ['Identifying the office', 'Preparing an inspection request', 'Checking a defect clause', 'Following up on a repair'],
}];

export function validateWorkflowValues_6866(values) {
  return fields.filter((field) => !field.options.includes(values?.[field.id])).map((field) => field.label);
}

export function buildPreparationSummary_6866(values, checkedItems = {}) {
  return [
    journey.title, 'Issue: #6866',
    ...fields.map(({ label, options, id }) => label + ' ' + (options.includes(values?.[id]) ? values[id] : 'Not provided')),
    'AUTHORITY & ESCALATION PATHWAY',
    'Match one maintaining office to the stretch. These are separate examples.',
    ...AUTHORITIES_6866.map(({ level, body, role }) => level + ' — ' + body + ' · ' + role),
    ...CHECKLIST_GROUPS_6866.flatMap(({ heading, items }) => [
      heading, ...items.map((text, index) => (checkedItems[heading + ':' + index] ? '[x] ' : '[ ] ') + text),
    ]),
    'DISCLAIMER', journey.caution,
  ].join('\n');
}

const journey = {
  issue: 6866,
  id: 'road-work-quality-defect-followup',
  title: 'Public Road Work Quality Inspection and Defect Liability Follow-Up',
  category: 'Roads & Audits',
  summary: 'Identify the road authority, check defect liability dates and prepare an inspection or follow-up request.',
  lastVerified: '2026-12-29',
  status: 'active',
  tasks: checklist,
  caution: 'Verify ownership and the project contract. Civic Help Setu cannot assign liability, submit a complaint or guarantee repairs.',
  authorities: AUTHORITIES_6866,
  checklistGroups: CHECKLIST_GROUPS_6866,
  resources: [
    { name: 'Integrated Government Online Directory', jurisdiction: 'India', url: 'https://igod.gov.in/', note: 'Find a government office' },
    { name: 'Kerala PWD road map', jurisdiction: 'Kerala PWD roads only', url: 'https://pwdrmms.kerala.gov.in/citizen/portal/', note: 'Check the exact road section' },
  ],
  workflow: {
    title: 'Road inspection preparation',
    description: 'Use the guide below for a separate, printable plan with sources specific to the road owner.',
    fields, documents: checklist,
    actions: ['Confirm which agency maintains the stretch.', 'Use its published channel and keep the acknowledgement privately.'],
  },
  tool: function RoadInspectionTool() {
    return createElement(RoadWorkInspection, { embedded: true });
  },
};

export default journey;
