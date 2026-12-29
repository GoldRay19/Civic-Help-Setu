export default [
  {
    path: 'birth-death-delayed-entry-certificate-correction',
    title: 'Birth & Death Registration: Delayed Entry and Certificate Correction',
    summary:
      'Jurisdiction-aware civic guide covering central (RBD Act 1969, 2023 & 2026 Amendments), state, district, and local-body workflows for delayed birth/death registration (including 1–2y Executive Magistrate and >2y JMFC orders) and Section 15 / Rule 11 certificate corrections—with document checklists, status explanations, official source freshness, privacy-safe local tracking, and safe escalation. Information and navigation aid only.',
    load: () =>
      import(
        '../../features/birthDeathDelayedCorrection/BirthDeathDelayedCorrectionWorkflow.jsx'
      ),
  },
];
