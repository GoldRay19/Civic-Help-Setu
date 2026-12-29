import { createElement as h } from 'react';
import Workspace from '../../features/childProtectionServiceReferral/Workspace.jsx';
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
} from '../../features/childProtectionServiceReferral/catalog.js';
import { redactSensitiveText } from '../../features/childProtectionServiceReferral/privacy.js';

export const AUTHORITIES_6859 = AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6859 = CHECKLIST_GROUPS.map((group) => ({
  heading: group.heading,
  items: group.items.map((item) => item.text),
}));
export const FRESHNESS_STATUSES_6859 = LEGACY_FRESHNESS_STATUSES;

export function buildPreparationSummary_6859(values = {}, checkedItems = {}) {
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
    ...AUTHORITIES_6859.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6859.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '- [x]' : '- [ ]'} ${text}`);
    });
  });

  lines.push(
    '',
    'DISCLAIMER',
    'Civic Help Setu is an information and navigation aid, not a government service, legal determination, emergency dispatch system, mandatory-reporting ruling, or guarantee of eligibility or outcome.',
    'If a child is in immediate danger, call 112 (ERSS) or 1098 (Child Helpline). Verify rules directly on official portals (https://missionvatsalya.wcd.gov.in/).',
    'JJ Act Section 74 prohibits disclosing child identities publicly. Do not include names, photos, schools, addresses, Aadhaar, PAN, passport numbers, OTPs, passwords, or bank account credentials.',
  );
  return lines.join('\n');
}

export function validateWorkflowValues_6859(values = {}) {
  const fields = journey.workflow.fields || [];
  return fields
    .filter((field) => field.required && !String(values[field.id] || '').trim())
    .map((field) => field.label);
}

const PRIMARY_RESOURCES = SOURCE_CATALOG.filter(
  (source) =>
    source.url &&
    [
      'mwcd-portal',
      'mission-vatsalya-portal',
      'erss-112-portal',
      'ncpcr-portal',
      'ncpcr-ebaalnidan',
      'cara-portal',
      'cybercrime-portal',
      'nalsa-portal',
    ].includes(source.id),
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
  category: 'Protection & Welfare',
  summary:
    'Jurisdiction-aware workflow covering central, state/UT, district, and local-body child protection authorities, Mission Vatsalya 2022 & JJ Amendment Act 2021 caveats, source freshness checks, and case-safe session-only follow-up packets.',
  lastVerified: DEFAULT_REFERENCE_DATE,
  status: 'active',
  tasks: CHECKLIST_GROUPS_6859.flatMap((group) => group.items).slice(0, 8),
  caution:
    'Information and navigation aid only — not a government service, legal determination, emergency dispatch system, mandatory-reporting ruling, or guarantee of outcome. For immediate danger call 112 or 1098. Never enter child-identifying details (JJ Act Sec 74).',
  authorities: AUTHORITIES_6859,
  checklistGroups: CHECKLIST_GROUPS_6859,
  resources: PRIMARY_RESOURCES,
  workflow: {
    title: `${FEATURE_TITLE} planner`,
    description:
      'Use the embedded jurisdiction-aware workspace below to confirm official authorities, verify source freshness, and prepare a redacted, session-only follow-up packet.',
    fields: [
      {
        id: 'jurisdiction',
        label: 'State / District / Local Body (general)',
        type: 'text',
        required: true,
      },
      {
        id: 'referenceId',
        label: 'Masked local reference label (optional)',
        type: 'text',
        required: false,
      },
      {
        id: 'stage',
        label: 'Current stage',
        type: 'select',
        options: [
          'Immediate safety triage',
          'Confirm official authority & local route',
          'Submit confidential referral directly to the authority',
          'Social investigation / child-friendly assessment',
          'Case-safe status check & escalation',
          'Closure, continuity, or appeal review',
        ],
        required: true,
      },
      {
        id: 'authorityLevel',
        label: 'Authority contacted',
        type: 'select',
        options: [
          'None yet',
          'Local / Field',
          'District',
          'State / UT',
          'Central / National',
        ],
        required: false,
      },
      {
        id: 'summaryNotes',
        label: 'Non-sensitive follow-up note',
        type: 'textarea',
        required: false,
      },
    ],
    documents: CHECKLIST_GROUPS_6859.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Address immediate danger first via 112 (ERSS) or 1098 (Child Helpline).',
      'Confirm current rules, helpline routing, and district contacts directly on official .gov.in / .nic.in portals.',
      'Never enter child names, photos, schools, addresses, Aadhaar, PAN, phone numbers, OTPs, passwords, or incident narratives here.',
    ],
  },

  tool: function Issue6859WorkspaceTool() {
    return h(Workspace, { embedded: true, referenceDate: DEFAULT_REFERENCE_DATE });
  },
};

export default journey;
