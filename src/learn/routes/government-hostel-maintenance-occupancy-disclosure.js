export default [
  {
    path: 'government-hostel-maintenance-occupancy-disclosure',
    title: 'Public Government Hostel Maintenance, Occupancy & Essential Service Disclosure Dashboard',
    summary:
      'Source-linked dashboard connecting authority notices, maintenance schedules, published occupancy policies (never labeled live unless published by an authority), essential service disclosures, institutional grievance contacts, version diffs, conflict/stale/unavailable flags, and human editorial review.',
    load: () =>
      import(
        '../../features/hostelMaintenanceDisclosureDashboard/HostelMaintenanceDisclosureDashboard.jsx'
      ),
  },
];
