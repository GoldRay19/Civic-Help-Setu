export default [
  {
    path: 'tender-clarification-amendment-history',
    title: 'Public Procurement Tender Clarification & Bid Amendment History Viewer',
    summary:
      'Explore official tender notices, pre-bid clarifications, versioned bid amendments, supersession history, jurisdiction-specific rules, stale/conflicting data flags, and printable follow-up checklists — without replacing the responsible authority.',
    load: () =>
      import(
        '../../features/tenderClarificationHistory/TenderClarificationHistoryWorkspace.jsx'
      ),
  },
];
