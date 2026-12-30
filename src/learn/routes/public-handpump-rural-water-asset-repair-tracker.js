export default [
  {
    path: 'public-handpump-rural-water-asset-repair-tracker',
    title: 'Public Handpump & Rural Drinking Water Asset Repair Tracker',
    summary:
      'Directory of public handpumps and rural drinking water assets with official repair channels, responsible department mapping, duplicate-asset and uncertain-ownership checks, provenance metadata, safe location precision, and offline-first repair report preparation.',
    load: () =>
      import(
        '../../features/ruralWaterAssetRepairTracker/RuralWaterAssetRepairTracker.jsx'
      ),
  },
];
