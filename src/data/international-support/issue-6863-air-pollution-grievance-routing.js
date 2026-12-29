import Workspace from '../../features/airPollutionGrievanceRouting/Workspace.jsx';
import {
  BASE_AUTHORITIES_MATRIX,
  CATEGORY_OPTIONS,
  CHECKLIST_GROUPS,
  FRESHNESS_STATUSES,
  MODULE_META,
  OFFICIAL_SOURCES,
  STAGE_OPTIONS,
  STATE_OPTIONS,
} from '../../features/airPollutionGrievanceRouting/catalog.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeShareableOfficialUrl,
} from '../../features/airPollutionGrievanceRouting/privacy.js';

export const AUTHORITIES_6863 = BASE_AUTHORITIES_MATRIX;
export const CHECKLIST_GROUPS_6863 = CHECKLIST_GROUPS;
export const FRESHNESS_STATUSES_6863 = FRESHNESS_STATUSES;

const WORKFLOW_FIELDS = [
  {
    id: 'stateId',
    label: 'State / Union Territory',
    type: 'select',
    options: STATE_OPTIONS.map((item) => item.label),
    required: true,
  },
  {
    id: 'categoryId',
    label: 'Air pollution issue category',
    type: 'select',
    options: CATEGORY_OPTIONS.map((item) => item.label),
    required: true,
  },
  {
    id: 'stage',
    label: 'Current stage',
    type: 'select',
    options: STAGE_OPTIONS.map((item) => item.label),
    required: true,
  },
  {
    id: 'referenceId',
    label: 'Official notice / complaint reference (optional, keep private)',
    type: 'text',
    required: false,
  },
  {
    id: 'summaryNotes',
    label: 'Non-sensitive factual summary',
    type: 'textarea',
    required: false,
  },
];

export function validateWorkflowValues_6863(values = {}) {
  return WORKFLOW_FIELDS.filter(
    (field) => field.required && !String(values[field.id] || '').trim()
  ).map((field) => field.label);
}

export function buildPreparationSummary_6863(values = {}, checkedItems = {}) {
  const combinedInput = WORKFLOW_FIELDS.map((field) => String(values[field.id] || '')).join('\n');
  const sensitiveFindings = detectSensitiveData(combinedInput);

  const lines = [
    'AIR POLLUTION GRIEVANCE EVIDENCE AND MULTI-AUTHORITY ROUTING SYSTEM',
    `Issue: #${MODULE_META.linkedBaselineIssue} / #${MODULE_META.issueNumber} | Prepared for personal organisation only`,
    '',
    'CASE DETAILS',
    ...WORKFLOW_FIELDS.map((field) => {
      const raw = String(values[field.id] || '').trim();
      return `- ${field.label}: ${raw ? redactSensitiveText(raw) : 'Not provided'}`;
    }),
    '',
    'AUTHORITY & ESCALATION PATHWAY',
    ...AUTHORITIES_6863.map((entry) => `- [${entry.level}] ${entry.body}: ${entry.role}`),
    '',
    'CHECKLIST STATUS',
  ];

  CHECKLIST_GROUPS_6863.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((text, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '- [x] ' : '- [ ] '}${text}`);
    });
  });

  if (sensitiveFindings.length > 0) {
    lines.push(
      '',
      'PRIVACY REDACTION NOTICE',
      `Detected and redacted: ${sensitiveFindings.map((item) => item.label).join(', ')}.`
    );
  }

  lines.push(
    '',
    'DISCLAIMER',
    MODULE_META.scopeDisclaimer,
    MODULE_META.storagePolicy,
    'Verify all rules, deadlines, and eligibility directly on official government/regulator portals.',
    'Do not include passwords, OTPs, Aadhaar, PAN, passport numbers, phone numbers, emails, or bank account credentials.'
  );

  return lines.join('\n');
}

const FEATURED_SOURCE_IDS = [
  'cpcb-main',
  'moef-main',
  'cpcb-naaqs',
  'caqm-ncr',
  'cpgrams-portal',
  'india-gov-directory',
];

const journey = {
  issue: 6863,
  id: 'air-pollution-grievance-routing',
  title: 'Air Pollution Grievance Evidence and Multi-Authority Routing System',
  category: 'Environment & Health',
  summary:
    'Jurisdiction-aware guidance, evidence checklist, source-freshness checks, and privacy-safe multi-authority routing workspace (also available at /learn/air-pollution-grievance-routing).',
  lastVerified: MODULE_META.defaultReferenceDate,
  status: 'active',
  tasks: CHECKLIST_GROUPS_6863.flatMap((group) => group.items).slice(0, 8),
  caution: MODULE_META.scopeDisclaimer,
  authorities: AUTHORITIES_6863,
  checklistGroups: CHECKLIST_GROUPS_6863,
  resources: OFFICIAL_SOURCES.filter((src) => FEATURED_SOURCE_IDS.includes(src.id)).map((src) => ({
    name: src.title,
    authority: src.authority,
    jurisdiction: src.geography,
    ruleVersion: src.ruleVersion,
    lastVerified: src.lastVerifiedDate,
    url: safeShareableOfficialUrl(src.url) || src.url,
  })),
  workflow: {
    title: 'Air Pollution Grievance Evidence and Multi-Authority Routing System planner',
    description:
      'Use the guided workspace below to choose safety status, jurisdiction, pollution category, and process stage. All inputs stay in browser memory only.',
    fields: WORKFLOW_FIELDS,
    documents: CHECKLIST_GROUPS_6863.flatMap((group) => group.items).slice(0, 6),
    actions: [
      'Call 112 (India) immediately if there is acute health distress, gas leak, or active fire.',
      'Verify current notices, versions, and portal rules directly on the linked official authority sites.',
      'Never enter Aadhaar, PAN, passport numbers, OTPs, passwords, phone numbers, emails, or bank details.',
    ],
  },
  tool: Workspace,
};

export default journey;
