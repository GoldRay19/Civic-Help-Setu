import EmergencyResponseDirectoryAuditWorkspace from '../../components/nsoc26-guides/EmergencyResponseDirectoryAuditWorkspace.jsx';

export default {
  id: '8141-emergency-response-service-directory-data-quality-authority-audit',
  title: '[NSOC26][level3][feature] Emergency response service directory data quality and authority audit dashboard',
  summary: 'Audit emergency service directory records for completeness, source provenance, freshness, review dates, publication status and duplicate candidates before public information is relied upon.',
  focus: 'Includes record editing, quality filters, source checks, JSON import, CSV/JSON export, review activity and a documented human-verification workflow. All sample records are synthetic.',
  jurisdictionNote: 'Emergency service ownership varies by State/UT, district, municipality and service provider. Confirm each record with the competent authority. This client-side preview does not provide authenticated roles, durable audit storage or live directory synchronization.',
  checklist: [], steps: [], scenarios: [], sourceHints: [],
  workspace: EmergencyResponseDirectoryAuditWorkspace,
};
