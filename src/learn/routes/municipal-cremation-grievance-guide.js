export default [
  {
    path: 'municipal-cremation-grievance-guide',
    title: "Municipal Public Cremation Facility Grievance Acknowledgement Guide",
    summary: "A source-first citizen workspace for municipal public cremation facility grievance acknowledgement and escalation information.",
    load: () => import('../../features/municipalCremationGrievance/MunicipalCremationGrievanceWorkspace.jsx'),
  },
];
