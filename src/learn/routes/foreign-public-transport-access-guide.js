export default [{
  path: 'foreign-public-transport-access-guide',
  title: 'Foreign Public Transport Accessibility and Assistance Booking Guide',
  summary: 'Find official accessible transit, step-free routes, passenger assistance and specialised paratransit information in selected cities.',
  load: () => import('../../features/foreign-public-transport-access-guide/ForeignPublicTransportAccessGuide.jsx'),
}];
