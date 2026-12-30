export default [
  {
    path: 'soil-health-card-correction-support',
    title: 'Agricultural Soil Health Card Correction and Support Guide',
    summary:
      'Prepare a record-correction or soil-retesting request, identify the local agriculture authority and track acknowledgement without exposing private land or identity details.',
    load: () => import('../../pages/SoilHealthCardCorrectionWorkspace.jsx'),
  },
];
