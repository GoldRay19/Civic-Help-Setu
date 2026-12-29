export default [{
  path: 'cross-border-animal-welfare-directory',
  title: 'Cross-Border Animal Welfare and Lost Pet Reunification Resource Directory',
  summary: 'Find official local animal-control, shelter, welfare and lost-pet reporting routes, plus cross-border travel checks.',
  load: () => import('../../features/cross-border-animal-welfare-directory/CrossBorderAnimalWelfareDirectory.jsx'),
}];
