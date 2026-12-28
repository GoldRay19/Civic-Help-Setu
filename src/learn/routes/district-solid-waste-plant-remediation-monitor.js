export default [
  {
    path: 'district-solid-waste-plant-remediation-monitor',
    title: 'District Solid Waste Processing Plant Capacity, Legacy Waste and Remediation Monitor',
    summary:
      'Data view for published facility capacity, waste received, processing outcomes, legacy waste remediation milestones, and inspection findings — with source provenance, reporting periods, and clear handling of missing or inconsistent municipal data.',
    load: () =>
      import('../../features/solidWastePlantMonitor/SolidWastePlantMonitor.jsx'),
  },
];
