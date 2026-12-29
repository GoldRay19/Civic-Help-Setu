/**
 * @file translations.js
 * @description Plain-language UI labels and civic redressal glossary for the
 * Public Grievance Redressal Escalation and Department Mapping Engine (#7307).
 */

export const GLOSSARY_TERMS = [
  {
    term: 'CPGRAMS',
    full: 'Centralised Public Grievance Redress and Monitoring System',
    definition:
      'National online portal operated by DARPG for lodging grievances against Central Government ministries/departments and connected state portals. Civic Help Setu does not submit to or track live CPGRAMS status.',
  },
  {
    term: 'Nodal Grievance Officer',
    full: 'Designated First-Level / Appellate Grievance Officer',
    definition:
      'Official nominated by a department, municipal body, or state portal to monitor unresolved complaints and oversee escalations.',
  },
  {
    term: 'Public Service Guarantee Act (RTS/PSG)',
    full: 'State Right to Public Services Legislation',
    definition:
      'State-specific laws that publish notified service timelines and appellate officers for select civic services. Timelines vary by state and service — never assume a universal SLA.',
  },
  {
    term: 'ULB',
    full: 'Urban Local Body',
    definition:
      'Municipal Corporation, Municipal Council, or Nagar Panchayat responsible for notified urban services such as street lighting, sanitation, and local drainage.',
  },
  {
    term: 'Gram Panchayat',
    full: 'Rural Local Self-Government Institution',
    definition:
      'Village-level elected authority responsible for local rural civic works, drinking water operation (often with PHE/Jal Board), and rural sanitation.',
  },
  {
    term: 'Jurisdiction Conflict',
    full: 'Overlapping Statutory Responsibility',
    definition:
      'A situation where two or more bodies (for example, a Municipal Corporation and a State PWD) share or dispute responsibility for an asset. This engine blocks automatic single-department routing when a conflict is recorded.',
  },
  {
    term: 'Unsupported Routing',
    full: 'Intentional Refusal to Guess a Department',
    definition:
      'When a complaint falls outside civic department mandates (such as a private civil dispute), is in an unmapped jurisdiction, or relies on an expired/conflicting rule, the engine stops instead of inventing a route.',
  },
  {
    term: 'Rule Version',
    full: 'Versioned Jurisdiction Mapping Snapshot',
    definition:
      'Every routing table update carries a semantic version number, effective date, change reason, and official source URL so citizens and maintainers can audit or roll back changes.',
  },
];

export const STATUS_LABELS = {
  verified: { label: 'Verified source', symbol: '✓', tone: 'verified' },
  stale: { label: 'Stale (>180 days)', symbol: '!', tone: 'stale' },
  conflicting: { label: 'Conflicting rule', symbol: '⚠', tone: 'conflicting' },
  expired: { label: 'Expired / superseded', symbol: '✕', tone: 'expired' },
  unavailable: { label: 'Unavailable', symbol: '∅', tone: 'unavailable' },
  superseded: { label: 'Superseded', symbol: '↺', tone: 'expired' },
};

export const LOCALITY_LABELS = {
  urban_ulb: 'Urban (Municipal Corp / Council / ULB)',
  rural_panchayat: 'Rural (Gram Panchayat / Block)',
  cantonment: 'Cantonment Board Area',
  industrial_estate: 'Industrial Estate / Special Authority',
  unmapped: 'Other / Unmapped Jurisdiction',
};

export const PRIOR_FILING_LABELS = {
  not_filed: 'Not filed yet (first-time complaint)',
  pending_within_window: 'Already filed — still within published timeline',
  overdue_no_response: 'Already filed — overdue or no response',
  unsatisfactory_closure: 'Closed without resolving the issue',
  wrong_department_closed: 'Closed saying "wrong department" / jurisdiction mismatch',
};

export const FOLLOWUP_STAGE_LABELS = {
  preparing: 'Preparing evidence',
  submitted_official_portal: 'Submitted on official portal',
  acknowledgement_noted: 'Acknowledgement saved (off-platform)',
  pending_beyond_window: 'Pending beyond published window',
  escalated_level_2: 'Escalated to Level 2 (Appellate / Nodal)',
  escalated_level_3: 'Escalated to Level 3 (CPGRAMS / State / Ombudsman)',
  closed_unsatisfied: 'Closed — unsatisfied',
  resolved: 'Resolved',
};
