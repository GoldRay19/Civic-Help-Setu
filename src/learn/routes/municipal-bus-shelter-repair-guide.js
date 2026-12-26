export default [
  {
    path: 'municipal-bus-shelter-repair-guide',
    title: "Municipal Public Bus Shelter Repair Request Guide",
    summary: "A source-first citizen workspace for municipal bus shelter repair reporting, public contact discovery and request preparation.",
    load: () => import('../../features/municipalBusShelterRepair/MunicipalBusShelterRepairWorkspace.jsx'),
  },
];
