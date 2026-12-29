import { createElement } from 'react';
import StreetLightingMonitor from '../../features/streetLightingWardSla/StreetLightingMonitor.jsx';
import { areas } from '../../features/streetLightingWardSla/catalog.js';

export const AUTHORITIES_6865 = Object.values(areas).map(({ level, authority, scope }) => ({
  level, body: authority, role: scope,
}));
export const CHECKLIST_GROUPS_6865 = [
  { heading: 'Identify the asset', items: ['Confirm the maintaining authority and public ward code.', 'Record the approximate dark stretch safely.'] },
  { heading: 'Prepare evidence', items: ['Keep dated observations and complaint receipts privately.', 'Check the published target for the selected authority.'] },
  { heading: 'Follow up', items: ['Check the official response and request a review if the fault remains.'] },
];
export const FRESHNESS_STATUSES_6865 = ['Checked', 'Outdated', 'Incomplete', 'Conflicting', 'Unavailable'];
const fields = [{ id: 'area', label: 'Authority area', type: 'select', required: true, options: Object.keys(areas) }];
export function validateWorkflowValues_6865(values = {}) {
  return Object.hasOwn(areas, values.area) ? [] : ['Authority area'];
}
export function buildPreparationSummary_6865(values = {}, checkedItems = {}) {
  const area = Object.hasOwn(areas, values.area) ? areas[values.area] : null;
  return [
    'Street lighting preparation · Issue: #6865',
    'AUTHORITY & ESCALATION PATHWAY',
    area ? area.authority + ' · ' + area.scope : 'Confirm the maintaining authority first.',
    ...CHECKLIST_GROUPS_6865.flatMap(({ heading, items }) => [heading, ...items.map((item, i) =>
      (checkedItems[heading + ':' + i] ? '[x] ' : '[ ] ') + item)]),
    'DISCLAIMER', 'Confirm the target with the responsible authority. This plan does not submit a complaint.',
  ].join('\n');
}
const journey = {
  issue: 6865, id: 'street-lighting-failure-sla-monitor',
  title: 'Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor',
  category: 'Utilities & Safety',
  summary: 'Map approximate ward cells, record repair events and compare published targets with the maintaining authority.',
  lastVerified: '2026-12-29', status: 'active',
  tasks: CHECKLIST_GROUPS_6865.flatMap((group) => group.items),
  caution: 'Keep away from damaged poles and wires. The monitor cannot dispatch help or decide liability.',
  authorities: AUTHORITIES_6865, checklistGroups: CHECKLIST_GROUPS_6865,
  resources: Object.values(areas).map((area) => ({
    name: area.authority, jurisdiction: area.scope, url: area.sources[0].url, note: area.level,
  })),
  workflow: { title: 'Street lighting preparation', description: 'Use the ward monitor below to prepare your private plan.', fields,
    documents: ['Keep complaint receipts and dated observations privately.'],
    actions: ['Confirm the responsible authority and use its official reporting channel.'] },
  tool: function StreetLightingWorkspace() { return createElement(StreetLightingMonitor); },
};
export default journey;
