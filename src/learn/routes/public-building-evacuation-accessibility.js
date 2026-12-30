export default [
  {
    path: 'public-building-evacuation-accessibility',
    title: '[NSOC26][level3][feature] Public building evacuation plan disclosure and accessibility request guide',
    summary: 'Help residents request publicly shareable evacuation and accessibility information from public building managers and competent authorities, and report barriers safely.',
    load: () => import('../../features/public-building-evacuation-accessibility/PublicBuildingEvacuationGuide.jsx'),
  },
];
