export default [
  {
    path: 'municipal-parking-transparency',
    title: 'Municipal Parking Contract and Fee Transparency Explorer',
    summary: 'Compare published parking contract terms and fee notices, check contract freshness, record evidence, and prepare a factual clarification or complaint draft.',
    load: () => import('../../features/municipal-parking-transparency/ParkingTransparencyExplorer.jsx'),
  },
];
