import { createElement as h } from 'react';
import Workspace from '../../features/waterQualityIncidentExplainer/Workspace.jsx';
import {
  AUTHORITIES_MATRIX,
  CHECKLIST_GROUPS,
  LEGACY_FRESHNESS_STATUSES,
  ROUTE_PATH,
  SOURCE_CATALOG,
} from '../../features/waterQualityIncidentExplainer/catalog.js';
import { redactSensitiveText } from '../../features/waterQualityIncidentExplainer/privacy.js';

export const AUTHORITIES_6862 = AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6862 = CHECKLIST_GROUPS;
export const FRESHNESS_STATUSES_6862 = LEGACY_FRESHNESS_STATUSES;

export function buildPreparationSummary_6862(values = {}, checkedItems = {}) {
  const fields = journey.workflow.fields || [];
  const lines = [
    'PUBLIC WATER QUALITY INCIDENT REPORTING AND LABORATORY RESULT EXPLAINER',
    'Issue: #6862 (enhanced by #6882) | Prepared for personal organisation only',
    '',
    'CASE DETAILS (REDACTED IF SENSITIVE PATTERNS DETECTED)',
    ...fields.map((field) => {
      const raw = String(values[field.id] || '').trim();
      const safe = raw ? redactSensitiveText(raw) : 'Not provided';
      return `- ${field.label}: ${safe}`;
    }),
    '',
    'AUTHORITY & ESCALATION PATHWAY',
    ...AUTHORITIES_6862.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6862.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '- [x] ' : '- [ ] '}${text}`);
    });
  });

  lines.push(
    '',
    'DISCLAIMER',
    'Civic Help Setu is an information and navigation aid, not a government service, legal determination, or emergency dispatch system.',
    'Verify all rules, deadlines, advisories, and lab interpretations directly on official government/regulator portals.',
    'Do not include passwords, OTPs, Aadhaar, PAN, passport numbers, or bank account credentials.',
  );
  return lines.join('\n');
}

export function validateWorkflowValues_6862(values = {}) {
  const fields = journey.workflow.fields || [];
  return fields
    .filter((field) => field.required && !String(values[field.id] || '').trim())
    .map((field) => field.label);
}

const FEATURED_RESOURCE_IDS = [
  'jal-shakti-dowr',
  'cpcb-home',
  'jjm-wqmis-reports',
  'cpcb-bis-standards-pdf',
  'cpgrams-portal',
  'india-gov-state-directory',
];

const journey = {
  issue: 6862,
  id: 'water-quality-incident-explainer',
  title: 'Public Water Quality Incident Reporting and Laboratory Result Explainer',
  category: 'Utilities & Health',
  summary:
    'Jurisdiction-aware guidance (#6882 extending #6862), BIS IS 10500:2012 lab result explainer, privacy-minimized evidence packet, and official source freshness checks.',
  lastVerified: '2026-12-28',
  status: 'active',
  standaloneRoute: ROUTE_PATH,
  tasks: CHECKLIST_GROUPS_6862.flatMap((group) => group.items).slice(0, 8),
  caution:
    'Information and navigation aid only — not a government service, legal determination, emergency dispatch system, or water-safety certification. Official rules vary by jurisdiction and change over time; verify directly on linked official portals.',
  authorities: AUTHORITIES_6862,
  checklistGroups: CHECKLIST_GROUPS_6862,
  resources: FEATURED_RESOURCE_IDS.map((id) => SOURCE_CATALOG.find((entry) => entry.id === id))
    .filter(Boolean)
    .map((entry) => ({
      name: entry.title,
      jurisdiction: entry.geography,
      url: entry.url,
      authority: entry.authority,
      lastVerifiedDate: entry.lastVerifiedDate,
      ruleVersion: entry.ruleVersion,
      note: entry.note,
    })),
  workflow: {
    title: 'Public Water Quality Incident Reporting and Laboratory Result Explainer planner',
    description:
      'Use the dedicated four-step workspace below to route to the right authority, explain single lab readings against BIS IS 10500:2012, verify privacy safeguards, and inspect official source freshness.',
    fields: [
      {
        id: 'jurisdiction',
        label: 'State / District / Local Body (general)',
        type: 'text',
        required: true,
      },
      {
        id: 'referenceId',
        label: 'Notice / Complaint / Case reference (optional)',
        type: 'text',
        required: false,
      },
      {
        id: 'stage',
        label: 'Current stage',
        type: 'select',
        options: [
          'Initial verification',
          'Sample collection & lab testing',
          'Submitted / awaiting response',
          'Delayed / escalated',
          'Review / appeal',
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
          'District Authority',
          'State Department',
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
    documents: CHECKLIST_GROUPS_6862.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Confirm the competent local, district, state, or central authority before filing directly on an official portal.',
      'Check sample date, units, qualifiers, and lab accreditation status before acting on any laboratory reading.',
      'Never enter passwords, OTPs, Aadhaar, PAN, passport numbers, bank details, or medical records.',
    ],
  },
  tool: function Issue6862WorkspaceTool(props) {
    return h(Workspace, { embedded: true, ...props });
  },
};

export default journey;
