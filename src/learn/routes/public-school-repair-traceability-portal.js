export default [
  {
    path: 'public-school-repair-traceability-portal',
    title: 'Public School Infrastructure Repair Budget & Work Progress Traceability Portal',
    summary:
      'School-level public record graph linking sanctioned repair works, procurement notices, contractor disclosures, progress certificates, and completion records with source provenance, version history, conflict/stale alerts, and low-bandwidth views.',
    load: () =>
      import(
        '../../features/publicSchoolRepairTraceabilityPortal/PublicSchoolRepairTraceabilityPortal.jsx'
      ),
  },
];
