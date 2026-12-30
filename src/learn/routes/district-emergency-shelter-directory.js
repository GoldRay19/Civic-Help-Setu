export default [
  {
    path: 'district-emergency-shelter-directory',
    title: 'Public Emergency Shelter Status, Service & Accessibility Directory',
    summary:
      'Sourced emergency shelter facility information with a role-scoped status confirmation preview for opening, broad space-availability bands, services and accessibility. Community reports stay unverified until an assigned authority source owner reviews them; stale and conflicting status is suppressed. Browser-only preview data is not a shared live feed.',
    load: () =>
      import(
        '../../features/districtEmergencyShelterDirectory/DistrictEmergencyShelterDirectory.jsx'
      ),
  },
];
