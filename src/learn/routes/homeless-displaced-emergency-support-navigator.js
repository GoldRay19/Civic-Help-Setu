export default [
  {
    path: 'homeless-displaced-emergency-support-navigator',
    title: 'Homeless and Displaced Resident Emergency Support Navigator',
    summary:
      'Public navigator for officially referenced night shelters, temporary relief centres, food support, sanitation facilities, and identity-document assistance with timestamps, published access rules, coverage-gap and duplicate checks, and safe local reporting.',
    load: () =>
      import(
        '../../features/homelessDisplacedEmergencySupport/HomelessDisplacedEmergencySupportNavigator.jsx'
      ),
  },
];
