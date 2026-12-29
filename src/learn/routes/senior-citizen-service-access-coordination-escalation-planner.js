export default [
  {
    path: 'senior-citizen-service-access-coordination-escalation-planner',
    title: 'Senior Citizen Service Access Coordination & Escalation Planner',
    summary:
      'Accessible multi-role coordination and governance workspace for senior citizen public-service pathways in India (Elderline 14567, 112, NSAP/IGNOAPS pension, Jeevan Pramaan life certificate, Maintenance Tribunal/SDO, Appellate Tribunal/DM, DLSA/NALSA legal aid, and CPGRAMS), with official-source provenance, jurisdiction-specific rules, ambiguity holds, version history, separation-of-duties gates, and privacy-by-design safeguards. Informational guidance only — never an official decision or submission.',
    load: () =>
      import(
        '../../features/seniorCitizenServiceAccessPlanner/SeniorCitizenServiceAccessPlanner.jsx'
      ),
  },
];
