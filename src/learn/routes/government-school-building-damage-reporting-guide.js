export default [
  {
    path: 'government-school-building-damage-reporting-guide',
    title: 'Government School Building Damage Reporting & Repair Follow-up Guide',
    summary:
      'Plain-language, multilingual, mobile-friendly guide helping parents, students, and community members report visible damage at government school buildings, distinguish urgent safety hazards from routine repairs, protect children’s privacy in photos and checklists, identify the right education authority, and follow up when no response is received.',
    load: () =>
      import(
        '../../features/schoolBuildingDamageGuide/SchoolBuildingDamageGuide.jsx'
      ),
  },
];
