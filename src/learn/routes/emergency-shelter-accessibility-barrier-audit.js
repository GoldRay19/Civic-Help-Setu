export default [
  {
    path: 'emergency-shelter-accessibility-barrier-audit',
    title: 'Emergency Shelter Accessibility Barrier Audit & Escalation Workflow',
    summary:
      'Document inaccessible entrances, missing communication support, or unavailable accessible sanitation at designated emergency shelters. Separates unverified reports from official inspection records, flags duplicates and contradictions, enforces approximate-location and evidence privacy, and tracks local follow-up references.',
    load: () =>
      import(
        '../../features/emergencyShelterAccessibilityBarrierAudit/EmergencyShelterAccessibilityBarrierAudit.jsx'
      ),
  },
];
