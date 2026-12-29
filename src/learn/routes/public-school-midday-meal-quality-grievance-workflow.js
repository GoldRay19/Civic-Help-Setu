export default [
  {
    path: 'public-school-midday-meal-quality-grievance-workflow',
    title: 'Public School Midday Meal Quality and Grievance Workflow',
    summary:
      'Jurisdiction-aware guide for reporting meal quality, irregular provision, kitchen hygiene, and inclusion barriers through school, local, state, and central oversight channels — protecting children’s identities with official source provenance.',
    load: () =>
      import(
        '../../features/publicSchoolMiddayMealWorkflow/PublicSchoolMiddayMealWorkflow.jsx'
      ),
  },
];
