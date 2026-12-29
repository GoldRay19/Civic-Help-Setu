export default [
  {
    path: 'electricity-smart-meter-dispute',
    title: 'Electricity smart meter dispute and billing anomaly investigation',
    summary:
      'Jurisdiction-aware guidance across central, state, district, and municipal electricity authorities, billing anomaly cross-check, privacy-safe preparation packet, and official source freshness indicators.',
    load: () => import('../../features/electricitySmartMeterDispute/Workspace.jsx'),
  },
];
