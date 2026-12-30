export default [{
  path: 'district-heatwave-coordination',
  title: 'District heatwave response and cooling-centre capacity',
  summary: 'Check ward services, report relief gaps and follow district review. Includes a printable emergency card in English and Hindi.',
  load: () => import('../../features/stateHeatActionMap/DistrictHub.jsx'),
}];
