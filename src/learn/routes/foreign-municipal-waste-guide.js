export default [{
  path: 'foreign-municipal-waste-guide',
  title: 'Foreign Municipal Waste and Recycling Service Access Guide',
  summary: 'Find official household waste, recycling, bulky-item and municipal reporting instructions in selected destination cities.',
  load: () => import('../../features/foreign-municipal-waste-guide/ForeignMunicipalWasteGuide.jsx'),
}];
