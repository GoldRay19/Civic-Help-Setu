export default [
  {
    path: 'district-health-equipment-portal',
    title: 'District Public Health Facility Equipment Availability & Maintenance Disclosure Portal',
    summary:
      'Equipment inventory view combining official facility disclosures, maintenance notices, procurement records, and update history with distinct operational states, source provenance, and low-bandwidth mode.',
    load: () =>
      import('../../features/districtHealthEquipmentPortal/DistrictHealthEquipmentPortal.jsx'),
  },
];
