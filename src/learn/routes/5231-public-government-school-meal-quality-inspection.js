export default [
  {
    path: '5231-public-government-school-meal-quality-inspection',
    title: 'Public Government School Meal Quality Inspection Register',
    summary:
      'Auditable register for published school meal inspection summaries, food-safety observations, corrective actions and follow-up visits. Official findings distinct from community observations; child identities never public; corrective actions include owner and due date; stale inspections flagged.',
    load: () => import('../../features/5231-public-government-school-meal-quality-inspection/SchoolMealInspectionRegister.jsx'),
  },
]