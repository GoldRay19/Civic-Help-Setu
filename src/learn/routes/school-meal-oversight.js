export default [
  {
    path: 'school-meal-oversight',
    title: 'School midday meal quality and delivery oversight',
    summary:
      'Compare meal availability and menus, document hygiene observations privately and find state reporting channels.',
    load: () => import('../../features/schoolMealOversight/Navigator.jsx'),
  },
];
