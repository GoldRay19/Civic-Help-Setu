export default [{
  path: 'groundwater-borewell-permission-navigator',
  title: 'Groundwater Borewell Permission and Community Aquifer Rule Navigator',
  summary: 'Review source-backed registration and permission rules by jurisdiction and use category, with existing-well compliance checklists.',
  load: () => import('../../features/nsoc26-3141-groundwater/GroundwaterPermissionNavigator.jsx'),
}];
