import IndustrialHazardSafetyHub from '../../features/industrialHazardSafetyHub/Workspace.jsx';
import { CHECKLIST, CONCERNS, REGIONS, SOURCES, STAGES } from '../../features/industrialHazardSafetyHub/catalog.js';

export const AUTHORITIES_6864 = [
  { level: 'Local', body: 'Municipal or local body', role: 'Check whether the local body handles the public-area concern.' },
  { level: 'District', body: 'District administration', role: 'Check district coordination and the published local contact.' },
  { level: 'State', body: 'State pollution board or industrial safety directorate', role: 'Check the authority responsible for the type of concern.' },
  { level: 'National', body: 'Ministry of Home Affairs', role: 'Find emergency response information for immediate danger.' },
];

export const CHECKLIST_GROUPS_6864 = [
  { heading: 'Safety and observations', items: CHECKLIST.slice(0, 3) },
  { heading: 'Records and official channels', items: CHECKLIST.slice(3) },
  { heading: 'Follow-up', items: ['Check the receiving office for published follow-up instructions.'] },
];
export const FRESHNESS_STATUSES_6864 = ['verified', 'stale', 'conflicting', 'unavailable', 'unverified'];

const fields = [
  { id: 'region', label: 'State or territory', type: 'select', options: REGIONS, required: true },
  { id: 'concern', label: 'Concern type', type: 'select', options: CONCERNS, required: true },
  { id: 'stage', label: 'Reporting stage', type: 'select', options: STAGES, required: true },
];

export function validateWorkflowValues_6864(values = {}) {
  return fields.filter(field => field.required && !field.options.includes(values[field.id])).map(field => field.label);
}

export function buildPreparationSummary_6864(values = {}, checkedItems = {}) {
  return [
    'INDUSTRIAL HAZARD INCIDENT REPORTING',
    'Issue: #6864 | Prepared for personal organisation only',
    ...fields.map(field => field.label + ': ' + (field.options.includes(values[field.id]) ? values[field.id] : 'Not provided')),
    'AUTHORITY & ESCALATION PATHWAY',
    ...AUTHORITIES_6864.map(entry => entry.level + ': ' + entry.body + ' — ' + entry.role),
    'CHECKLIST STATUS',
    ...CHECKLIST_GROUPS_6864.flatMap(group => [group.heading, ...group.items.map((item, index) =>
      (checkedItems[group.heading + ':' + index] ? '[x] ' : '[ ] ') + item)]),
    'DISCLAIMER',
    'Verify the responsible authority and current process on official pages. No report has been submitted.',
  ].join('\n');
}

const journey = {
  issue: 6864,
  id: 'industrial-hazard-safety-hub',
  title: 'Industrial Hazard Incident Reporting and Public Safety Information Hub',
  category: 'Safety & Environment',
  summary: 'Find official information and prepare a privacy-safe reporting checklist.',
  lastVerified: SOURCES.emergency.verified,
  status: 'active',
  tasks: CHECKLIST,
  caution: 'This hub does not dispatch responders, accept reports or determine responsibility.',
  authorities: AUTHORITIES_6864,
  checklistGroups: CHECKLIST_GROUPS_6864,
  resources: [SOURCES.emergency, SOURCES.directory].map(source => ({
    name: source.title, jurisdiction: source.geography, url: source.url, note: 'Official starting point',
  })),
  workflow: {
    title: 'Industrial hazard reporting preparation',
    description: 'Choose general options only. Verify the responsible office on the official site.',
    fields,
    documents: CHECKLIST.slice(3),
    actions: ['Use the dedicated navigator below for jurisdiction-specific guidance.'],
  },
  tool: IndustrialHazardSafetyHub,
};
export default journey;
