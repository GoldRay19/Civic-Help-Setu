import { createElement } from 'react';
import StreetLightingMonitor from '../../features/streetLightingWardSla/StreetLightingMonitor.jsx';
import { areas } from '../../features/streetLightingWardSla/catalog.js';
import {
  freshnessExplanations,
  getDocumentChecklist,
  getGuidance,
} from '../../features/streetLightingWardSla/monitor.js';

export const AUTHORITIES_6925 = Object.values(areas).map(({ level, authority, geography, scope }) => ({
  level,
  body: authority,
  geography,
  role: scope,
}));

export const CHECKLIST_GROUPS_6925 = [
  {
    heading: 'Identify the asset and hazard status',
    items: [
      'Confirm whether the streetlight is maintained by a municipal body, panchayat, state utility licensee or other agency.',
      'Stay away from damaged poles or exposed wires and record only an approximate ward cell safely.',
    ],
  },
  {
    heading: 'Prepare privacy-safe documentation',
    items: [
      'Keep public ward/zone codes, landmark notes and complaint receipts privately without uploading personal details.',
      'Verify the official source URL, rule version and last-verified date for the selected authority.',
    ],
  },
  {
    heading: 'Track stages and escalate safely',
    items: [
      'Record complaint acknowledgement, inspection or repair timestamps in IST with matching evidence types.',
      'Use only the verified authority reporting or review channel if a published repair target elapses.',
    ],
  },
];

export const FRESHNESS_STATUSES_6925 = Object.keys(freshnessExplanations);

const fields = [
  { id: 'area', label: 'Authority area', type: 'select', required: true, options: Object.keys(areas) },
  { id: 'ownership', label: 'Asset ownership confirmed', type: 'select', required: false, options: ['confirmed', 'unsure'] },
];

export function validateWorkflowValues_6925(values = {}) {
  return Object.hasOwn(areas, values.area) ? [] : ['Authority area'];
}

export function buildPreparationSummary_6925(values = {}, checkedItems = {}, now = Date.now()) {
  const guidance = getGuidance(values.area, now, areas);
  const docs = getDocumentChecklist(values.area, '', areas);
  return [
    'Street lighting preparation · Issue: #6925',
    'AUTHORITY & ESCALATION PATHWAY',
    guidance
      ? `${guidance.level} · ${guidance.authority} · ${guidance.geography} · ${guidance.scope}`
      : 'Confirm the maintaining authority first.',
    ...(values.ownership === 'unsure'
      ? ['Ownership status: Unconfirmed — verify the responsible agency before filing.']
      : []),
    ...(guidance && guidance.ready
      ? guidance.sources.map((s) => `- ${s.title} (${s.version}, checked ${s.checked}): ${s.verifiedUrl}`)
      : guidance
        ? guidance.sources.map((s) => `- ${s.title}: ${s.state} (link and target withheld)`)
        : []),
    'DOCUMENT CHECKLIST',
    ...docs.map((item) => `- ${item}`),
    ...CHECKLIST_GROUPS_6925.flatMap(({ heading, items }) => [
      heading,
      ...items.map((item, i) => (checkedItems[heading + ':' + i] ? '[x] ' : '[ ] ') + item),
    ]),
    'DISCLAIMER',
    'Information and navigation aid only, not a government service, legal determination, emergency dispatch system, or guarantee of outcome. Confirm the target with the responsible authority. This plan does not submit a complaint.',
  ].join('\n');
}

const journey = {
  issue: 6925,
  id: 'street-lighting-failure-sla-monitor-6925',
  title: 'Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor',
  category: 'Utilities & Safety',
  summary: 'Map approximate ward cells, verify authority level and source freshness, prepare documents privately, and compare published repair targets.',
  lastVerified: '2026-12-29',
  status: 'active',
  tasks: CHECKLIST_GROUPS_6925.flatMap((group) => group.items),
  caution: 'Keep away from damaged poles and wires. This guide is an information and navigation aid only — it cannot dispatch help, determine liability or submit a complaint.',
  authorities: AUTHORITIES_6925,
  checklistGroups: CHECKLIST_GROUPS_6925,
  resources: Object.values(areas).map((area) => ({
    name: area.authority,
    jurisdiction: `${area.level} · ${area.geography}`,
    url: area.sources[0].url,
    version: area.sources[0].version,
    lastVerified: area.sources[0].checked,
    note: area.scope,
  })),
  workflow: {
    title: 'Street lighting preparation',
    description: 'Use the ward monitor below to confirm the authority, prepare documents, record IST events and generate a private follow-up plan.',
    fields,
    documents: [
      'Public ward or zone code and nearest landmark (kept privately)',
      'Dated personal observation and complaint receipt or official status response',
    ],
    actions: [
      'Confirm the responsible authority and verify source freshness before relying on any published target.',
      'Submit and follow up only through the authority’s official channel.',
    ],
  },
  tool: function StreetLightingWorkspace6925() {
    return createElement(StreetLightingMonitor);
  },
};

export default journey;
