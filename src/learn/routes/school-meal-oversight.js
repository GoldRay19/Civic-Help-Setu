export default [
  {
    path: 'school-meal-oversight',
    title: 'School midday meal quality and delivery oversight',
    summary:
      'Compare meal availability and dated menus, strip photo metadata locally, map Central/State/District/Municipal/School responsibilities, and prepare reviewed non-identifying follow-up summaries.',
    load: () => import('../../features/schoolMealOversight/Navigator.jsx'),
  },
];
