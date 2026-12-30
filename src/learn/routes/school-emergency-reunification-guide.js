export default [
  {
    path: 'school-emergency-reunification-guide',
    title: 'School Emergency Reunification & Guardian Procedure Guide',
    summary:
      'School- and district-aware guide to published emergency reunification procedures, guardian verification steps, child safeguarding expectations, printable checklists, and an education-authority source review workflow. No student lookup or personal child data is collected.',
    load: () =>
      import(
        '../../features/schoolEmergencyReunificationGuide/SchoolEmergencyReunificationGuide.jsx'
      ),
  },
];
