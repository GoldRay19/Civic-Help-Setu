import { createElement as h } from 'react';
import Workspace from '../../features/schoolTransferInterstateContinuity/Workspace.jsx';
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
  WORKFLOW_FORM_FIELDS,
} from '../../features/schoolTransferInterstateContinuity/catalog.js';
import { redactSensitiveText } from '../../features/schoolTransferInterstateContinuity/privacy.js';

export const AUTHORITIES_6858 = AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6858 = CHECKLIST_GROUPS.map((group) => ({
  heading: group.heading,
  items: group.items.map((item) => item.text),
}));
export const FRESHNESS_STATUSES_6858 = LEGACY_FRESHNESS_STATUSES;

export function buildPreparationSummary_6858(values = {}, checkedItems = {}) {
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
    ...AUTHORITIES_6858.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6858.forEach((group) => {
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
    'Verify all rules, deadlines, and eligibility directly on official government portals (https://udiseplus.gov.in/, https://www.education.gov.in/).',
    'Do not include student names, Aadhaar, PAN, passport numbers, UDISE+ PEN, APAAR IDs, OTPs, passwords, or bank account credentials.',
  );
  return lines.join('\n');
}

export function validateWorkflowValues_6858(values = {}) {
  const fields = journey.workflow.fields || [];
  return fields
    .filter((field) => field.required && !String(values[field.id] || '').trim())
    .map((field) => field.label);
}

const PRIMARY_RESOURCE_IDS = new Set([
  'moe-india',
  'dsel-rte',
  'rte-act-sec5',
  'udise-plus',
  'apaar-portal',
  'digilocker-portal',
  'kvs-portal',
  'nvs-portal',
  'cbse-byelaws',
  'ncpcr-portal',
  'pgportal-cpgrams',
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
  category: 'Education & Continuity',
  summary:
    'Jurisdiction-aware guidance across central, state/UT, district, and local-body school transfer authorities with UDISE+ PEN/APAAR conflict alerts, freshness checks, and privacy-safe session-only preparation tools.',
  lastVerified: DEFAULT_REFERENCE_DATE,
  status: 'active',
  tasks: CHECKLIST_GROUPS_6858.flatMap((group) => group.items).slice(0, 8),
  caution:
    'Information and navigation aid only — not a government service, legal determination, or guarantee of admission or outcome. Official requirements vary by jurisdiction, school system, and class band.',
  authorities: AUTHORITIES_6858,
  checklistGroups: CHECKLIST_GROUPS_6858,
  resources: PRIMARY_RESOURCES,
  workflow: {
    title: 'Government School Transfer and Inter-State Student Record Continuity planner',
    description:
      'Complete non-sensitive fields and track tailored checklist items to generate a redacted, printable preparation record.',
    fields: WORKFLOW_FORM_FIELDS,
    documents: CHECKLIST_GROUPS_6858.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Confirm the active academic-session circular and competent authority before filing.',
      'For Classes 1–8 with delayed TC, cite RTE Act 2009 Section 5(3) for provisional admission.',
      'Never enter student names, Aadhaar, PAN, PEN, APAAR IDs, OTPs, passwords, or bank details.',
    ],
  },
  tool: function Issue6858WorkspaceTool() {
    return h(Workspace, { embedded: true });
  },
};

export default journey;
