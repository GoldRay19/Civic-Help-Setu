import { createElement as h } from 'react';
import Workspace from '../../features/publicTransportAccessibilityAudit/Workspace.jsx';
import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_SAFETY_NOTICE,
  FEATURE_SLUG,
  FEATURE_TITLE,
  ISSUE_ID,
  LEGACY_FRESHNESS_STATUSES,
  ROUTE_PATH,
  SCOPE_DISCLAIMER,
  SOURCE_CATALOG,
  WORKFLOW_FORM_FIELDS,
} from '../../features/publicTransportAccessibilityAudit/catalog.js';
import { redactSensitiveText } from '../../features/publicTransportAccessibilityAudit/privacy.js';

export const AUTHORITIES_6857 = AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6857 = CHECKLIST_GROUPS.map((group) => ({
  heading: group.heading,
  items: group.items.map((item) => item.text),
}));
export const FRESHNESS_STATUSES_6857 = LEGACY_FRESHNESS_STATUSES;

export function buildPreparationSummary_6857(values = {}, checkedItems = {}) {
  const fields = journey.workflow.fields || [];
  const lines = [
    FEATURE_TITLE.toUpperCase(),
    `Issue: #${BASELINE_ISSUE_ID} (enhanced by #${ISSUE_ID}) | Prepared for personal organisation only`,
    '',
    'CASE DETAILS (AUTO-REDACTED IF SENSITIVE PATTERNS DETECTED)',
    ...fields.map((field) => {
      const raw = String(values[field.id] || '').trim();
      const safe = raw ? redactSensitiveText(raw) : 'Not provided';
      return `- ${field.label}: ${safe}`;
    }),
    '',
    'AUTHORITY & ESCALATION PATHWAY',
    ...AUTHORITIES_6857.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6857.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '- [x]' : '- [ ]'} ${text}`);
    });
  });

  lines.push(
    '',
    'DISCLAIMER',
    SCOPE_DISCLAIMER,
    EMERGENCY_SAFETY_NOTICE,
    'Verify all rules, deadlines, and official portal URLs directly (https://accessibleindia.gov.in/, https://depwd.gov.in/, https://morth.nic.in/).',
    'Do not include names, Aadhaar, PAN, UDID numbers, passport numbers, PNR/ticket IDs, vehicle registrations, OTPs, passwords, or bank account credentials.',
  );
  return lines.join('\n');
}

export function validateWorkflowValues_6857(values = {}) {
  const fields = journey.workflow.fields || [];
  return fields
    .filter((field) => field.required && !String(values[field.id] || '').trim())
    .map((field) => field.label);
}

const PRIMARY_RESOURCE_IDS = new Set([
  'accessible-india-portal',
  'depwd-portal',
  'harmonised-2021',
  'egazette-rpwd-amendment',
  'morth-bus-code',
  'railmadad-portal',
  'indian-railways-2023',
  'dgca-car-portal',
  'airsewa-portal',
  'ccpd-portal',
  'cpgrams-portal',
]);

const PRIMARY_RESOURCES = SOURCE_CATALOG.filter(
  (source) => source.url && PRIMARY_RESOURCE_IDS.has(source.id),
).map((source) => ({
  name: source.name,
  jurisdiction: source.applicableGeography,
  url: source.url,
  note: `${(source.explicitStatus || 'active').toUpperCase()} · Last verified ${source.lastVerified} · ${source.ruleVersion}`,
}));

const journey = {
  issue: BASELINE_ISSUE_ID,
  enhancedByIssue: ISSUE_ID,
  id: FEATURE_SLUG,
  routePath: ROUTE_PATH,
  title: FEATURE_TITLE,
  category: 'Public Transport',
  summary:
    'Jurisdiction-aware guidance across central, state/UT, district, and local-body public transport accessibility authorities with freshness indicators, conflict alerts, and privacy-safe session-only preparation packets.',
  lastVerified: DEFAULT_REFERENCE_DATE,
  status: 'active',
  tasks: CHECKLIST_GROUPS_6857.flatMap((group) => group.items).slice(0, 8),
  caution: `${SCOPE_DISCLAIMER} Official requirements vary by transport mode, state/UT, and local body.`,
  authorities: AUTHORITIES_6857,
  checklistGroups: CHECKLIST_GROUPS_6857,
  resources: PRIMARY_RESOURCES,
  workflow: {
    title: 'Public Transport Accessibility Audit and Barrier Resolution Portal planner',
    description:
      'Complete non-sensitive fields and track tailored checklist items to generate a redacted, printable preparation record.',
    fields: WORKFLOW_FORM_FIELDS,
    documents: CHECKLIST_GROUPS_6857.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Confirm whether Central (RailMadad/AirSewa/CCPD) or State/Local (STU/ULB/State Commissioner) jurisdiction governs.',
      'Cite Harmonised Guidelines 2021 (G.S.R. 413(E)) rather than the superseded 2016 edition.',
      'Never enter names, Aadhaar, PAN, UDID numbers, PNR/ticket IDs, OTPs, passwords, or bank details.',
    ],
  },
  tool: function Issue6857WorkspaceTool() {
    return h(Workspace, { embedded: true });
  },
};

export default journey;
