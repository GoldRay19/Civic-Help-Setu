export default [
  {
    path: 'family-maintenance-application-route-explainer',
    title: 'Family Maintenance Application Route and Document Preparation Explainer',
    summary:
      'Compare statutory maintenance routes for spouses, children, and parents (BNSS Sec. 144, PWDVA, MWPSC Act, HMA, HAMA, SMA), clarify forum jurisdiction, review a neutral document checklist and official legal-aid links without predicting amounts or outcomes, and access urgent safety notices.',
    load: () =>
      import(
        '../../features/familyMaintenanceExplainer/FamilyMaintenanceExplainer.jsx'
      ),
  },
];
