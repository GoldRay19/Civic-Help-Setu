export default [
  {
    path: 'public-fire-noc-evidence-planner',
    title: 'Public Fire NOC Application, Renewal & Building Compliance Evidence Planner',
    summary:
      'State-, district-, and building-use-aware planner for Fire NOC applications, renewals, inspection preparation, rectification reports, official forms, and evidence checklists. Clearly separates general procedural guidance from technical certification by licensed professionals and competent authorities; does not submit applications or verify eligibility.',
    load: () =>
      import(
        '../../features/publicFireNocEvidencePlanner/PublicFireNocEvidencePlanner.jsx'
      ),
  },
];
