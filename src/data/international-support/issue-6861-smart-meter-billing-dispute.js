import { createElement as h } from 'react';
import Workspace from '../../features/electricitySmartMeterDispute/Workspace.jsx';
import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  ISSUE_ID,
  LEGACY_FRESHNESS_STATUSES,
  ROUTE_PATH,
  SOURCE_CATALOG,
} from '../../features/electricitySmartMeterDispute/catalog.js';
import { redactSensitiveText } from '../../features/electricitySmartMeterDispute/privacy.js';

export const AUTHORITIES_6861 = AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6861 = CHECKLIST_GROUPS;
export const FRESHNESS_STATUSES_6861 = LEGACY_FRESHNESS_STATUSES;

export function buildPreparationSummary_6861(values = {}, checkedItems = {}) {
  const fields = journey.workflow.fields || [];
  const lines = [
    FEATURE_TITLE.toUpperCase(),
    `Issue: #${BASELINE_ISSUE_ID} (enhanced by #${ISSUE_ID}) | Prepared for personal organisation only`,
    '',
    'CASE DETAILS (REDACTED IF SENSITIVE PATTERNS DETECTED)',
    ...fields.map((field) => {
      const raw = String(values[field.id] || '').trim();
      const safe = raw ? redactSensitiveText(raw) : 'Not provided';
      return `- ${field.label}: ${safe}`;
    }),
    '',
    'AUTHORITY & ESCALATION PATHWAY',
    ...AUTHORITIES_6861.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6861.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '- [x] ' : '- [ ] '}${text}`);
    });
  });

  lines.push(
    '',
    'DISCLAIMER',
    'Civic Help Setu is an information and navigation aid, not a government service, legal determination, meter accuracy test, or emergency dispatch system.',
    'Verify all rules, deadlines, and eligibility directly on official government/regulator portals.',
    'Do not include passwords, OTPs, Aadhaar, PAN, passport numbers, UPI IDs, or bank account credentials.',
  );
  return lines.join('\n');
}

export function validateWorkflowValues_6861(values = {}) {
  const fields = journey.workflow.fields || [];
  return fields
    .filter((field) => field.required && !String(values[field.id] || '').trim())
    .map((field) => field.label);
}

const FEATURED_RESOURCE_IDS = [
  'mop-portal',
  'cea-metering-regulations',
  'nch-portal',
];

const featuredResources = FEATURED_RESOURCE_IDS
  .map((id) => SOURCE_CATALOG.find((item) => item.id === id))
  .filter((item) => item && item.status === 'active' && typeof item.url === 'string' && item.url.startsWith('https://'))
  .map((item) => ({
    name: item.title,
    jurisdiction: item.geography,
    url: item.url,
    note: `${item.ruleVersion} · Last verified ${item.lastVerifiedDate}`,
  }));

const journey = {
  issue: BASELINE_ISSUE_ID,
  enhancedByIssue: ISSUE_ID,
  id: 'smart-meter-billing-dispute',
  routePath: `/learn/${ROUTE_PATH}`,
  title: FEATURE_TITLE,
  category: 'Utilities & Billing',
  summary:
    'Jurisdiction-aware guidance, billing anomaly arithmetic cross-check, authority escalation matrix, source-freshness indicators, and session-only privacy-safe preparation packet for Electricity Smart Meter Dispute and Billing Anomaly Investigation.',
  lastVerified: DEFAULT_REFERENCE_DATE,
  status: 'active',
  tasks: CHECKLIST_GROUPS_6861.flatMap((group) => group.items).slice(0, 8),
  caution:
    'Civic Help Setu is an information and navigation aid, not a government service, meter test, legal determination, emergency dispatch system, or guarantee of outcome. Official requirements vary by state, district, and licensee.',
  authorities: AUTHORITIES_6861,
  checklistGroups: CHECKLIST_GROUPS_6861,
  resources: featuredResources,
  workflow: {
    title: 'Electricity Smart Meter Dispute and Billing Anomaly Investigation planner',
    description:
      'Complete the non-sensitive fields below or use the embedded jurisdiction-aware workspace to review authorities, run a reading cross-check, and prepare a redacted summary.',
    fields: [
      {
        id: 'jurisdiction',
        label: 'State / District / Local Body (general)',
        type: 'text',
        required: true,
      },
      {
        id: 'referenceId',
        label: 'Notice / Complaint / Case reference (optional, private only)',
        type: 'text',
        required: false,
      },
      {
        id: 'stage',
        label: 'Current stage',
        type: 'select',
        options: [
          'Initial bill & reading verification',
          'Evidence preparation',
          'Internal utility complaint filed / awaiting response',
          'Meter inspection / lab test requested',
          'Escalated to CGRF',
          'Electricity Ombudsman representation',
          'Section 126/135 separate statutory review',
        ],
        required: true,
      },
      {
        id: 'authorityLevel',
        label: 'Authority contacted',
        type: 'select',
        options: [
          'None yet',
          'Local / Field Office',
          'District Authority / CGRF',
          'State Regulator / Ombudsman',
          'National Portal / Regulator',
        ],
        required: false,
      },
      {
        id: 'summaryNotes',
        label: 'Non-sensitive factual summary',
        type: 'textarea',
        required: false,
      },
    ],
    documents: CHECKLIST_GROUPS_6861.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Confirm the exact distribution licensee / municipal undertaking name printed on your bill header.',
      'Check whether the notice cites Section 126 or Section 135 before filing at a CGRF.',
      'Verify current deadlines, fees, and meter-testing procedures on the linked official portals.',
      'Never enter passwords, OTPs, Aadhaar, PAN, passport numbers, UPI IDs, or bank details here.',
    ],
  },
  tool: function Issue6861WorkspaceTool() {
    return h(Workspace, { embedded: true });
  },
};

export default journey;
