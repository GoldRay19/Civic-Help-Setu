export default [
  {
    path: 'river-sand-mining-permit-explorer',
    title: 'River Sand Mining Permit Boundary & Transport Pass Disclosure Explorer',
    summary:
      'Navigate officially disclosed minor mineral permits, verbatim lease periods and areas, government boundary schedules, notice timelines, plain-language transport pass terminology, review flags for missing maps or overlapping leases, official complaint checklists, and printable citations — without exposing enforcement operations or personal vehicle data.',
    load: () =>
      import(
        '../../features/riverSandMiningPermitExplorer/RiverSandMiningPermitExplorer.jsx'
      ),
  },
];
