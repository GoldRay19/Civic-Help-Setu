export default [
  {
    path: 'public-water-supply-interruption-tanker-map',
    title: 'Public Water Supply Interruption Notice and Tanker Deployment Accountability Map',
    summary:
      'Ward-level service dashboard for scheduled interruptions, emergency supply notices, tanker deployment windows, and restoration advisories with dated official .gov.in/.nic.in sources, strict separation of official notices vs unverified citizen reports, masked complaint references, and zero live GPS/ETA claims.',
    load: () =>
      import(
        '../../features/publicWaterSupplyTankerMap/WaterSupplyTankerMap.jsx'
      ),
  },
];
