import { createElement as h } from 'react';
import Workspace from '../../features/consumerCommissionEfilingAssistant/Workspace.jsx';
import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_SLUG,
  FEATURE_TITLE,
  ISSUE_ID,
  LEGACY_FRESHNESS_STATUSES,
  ROUTE_PATH,
  SOURCE_CATALOG,
} from '../../features/consumerCommissionEfilingAssistant/catalog.js';
import { redactSensitiveText } from '../../features/consumerCommissionEfilingAssistant/privacy.js';

export const AUTHORITIES_6860 = AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6860 = CHECKLIST_GROUPS.map((group) => ({
  heading: group.heading,
  items: group.items.map((item) => item.text),
}));
export const FRESHNESS_STATUSES_6860 = LEGACY_FRESHNESS_STATUSES;

export function buildPreparationSummary_6860(values = {}, checkedItems = {}) {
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
    ...AUTHORITIES_6860.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6860.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '- [x]' : '- [ ]'} ${text}`);
    });
  });

  lines.push(
    '',
    'DISCLAIMER',
    'Civic Help Setu is an information and navigation aid, not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.',
    'Verify all rules, fees, deadlines, and eligibility directly on official government portals (e-Jagriti: https://e-jagriti.gov.in/).',
    'Do not include passwords, OTPs, Aadhaar, PAN, passport numbers, UPI IDs, or bank account credentials.',
  );
  return lines.join('\n');
}

export function validateWorkflowValues_6860(values = {}) {
  const fields = journey.workflow.fields || [];
  return fields
    .filter((field) => field.required && !String(values[field.id] || '').trim())
    .map((field) => field.label);
}

const PRIMARY_RESOURCES = SOURCE_CATALOG.filter(
  (source) =>
    source.url &&
    ['ejagriti-portal', 'nch-ingram', 'doca-rules', 'ncdrc-portal', 'ccpa-authority', 'nalsa-legal-aid'].includes(
      source.id,
    ),
).map((source) => ({
  name: source.name,
  jurisdiction: source.applicableGeography,
  url: source.url,
  note: `${source.freshnessStatus.toUpperCase()} · Last verified ${source.lastVerified} · ${source.ruleVersion}`,
}));

const journey = {
  issue: BASELINE_ISSUE_ID,
  enhancedByIssue: ISSUE_ID,
  id: FEATURE_SLUG,
  routePath: ROUTE_PATH,
  title: FEATURE_TITLE,
  category: 'Consumer Rights',
  summary:
    'Jurisdiction-aware workflow covering central, state, district, and local-body consumer authorities, e-Jagriti process stages, Rule 7 vs G.S.R. 912(E) conflict alerts, and privacy-safe preparation packets.',
  lastVerified: DEFAULT_REFERENCE_DATE,
  status: 'active',
  tasks: CHECKLIST_GROUPS_6860.flatMap((group) => group.items).slice(0, 8),
  caution:
    'Information and navigation aid only — not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome. Official requirements vary by jurisdiction and change over time. Note: e-Daakhil and CONFONET are transitioning/integrated into e-Jagriti (launched 2025-01-01).',
  authorities: AUTHORITIES_6860,
  checklistGroups: CHECKLIST_GROUPS_6860,
  resources: PRIMARY_RESOURCES,
  workflow: {
    title: `${FEATURE_TITLE} planner`,
    description:
      'Complete non-sensitive fields and use the embedded jurisdiction-aware workspace below to prepare for e-Jagriti filing or track case progress.',
    fields: [
      {
        id: 'jurisdiction',
        label: 'State / District / Local Body (general)',
        type: 'text',
        required: true,
      },
      {
        id: 'referenceId',
        label: 'Non-sensitive reminder label (do NOT enter case/diary IDs publicly)',
        type: 'text',
        required: false,
      },
      {
        id: 'stage',
        label: 'Current stage',
        type: 'select',
        options: [
          'Initial verification',
          'Evidence preparation',
          'Submitted / awaiting scrutiny',
          'Admitted / notice issued',
          'Mediation / hearing',
          'Delayed / portal mismatch',
          'Order / execution / appeal',
        ],
        required: true,
      },
      {
        id: 'authorityLevel',
        label: 'Authority contacted',
        type: 'select',
        options: [
          'None yet',
          'Local / Field Office / NCH (1915)',
          'District Commission (DCDRC)',
          'State Commission (SCDRC)',
          'National Commission (NCDRC) / CCPA',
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
    documents: CHECKLIST_GROUPS_6860.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Verify current jurisdiction limits, filing fees, and bench notices directly on e-Jagriti (https://e-jagriti.gov.in/).',
      'Check Rule 7 (2020) vs G.S.R. 912(E) (2021) fee-heading conflicts before making payments.',
      'Never enter passwords, OTPs, Aadhaar, PAN, passport numbers, UPI IDs, or bank credentials here.',
    ],
  },
  tool: function Issue6860WorkspaceTool() {
    return h(Workspace, { embedded: true, referenceDate: DEFAULT_REFERENCE_DATE });
  },
};

export default journey;
