export default [
  {
    path: 'public-grievance-redressal-escalation-mapping',
    title: 'Public Grievance Redressal Escalation & Department Mapping Engine',
    summary:
      'Rules-based navigator with versioned jurisdiction mapping that classifies civic complaints, prevents unsupported routing, links official portals and escalation channels, tracks evidence and follow-ups privately, and includes a local administrator mapping-maintenance workspace.',
    load: () =>
      import(
        '../../features/publicGrievanceRedressalMapping/PublicGrievanceRedressalMapping.jsx'
      ),
  },
];
