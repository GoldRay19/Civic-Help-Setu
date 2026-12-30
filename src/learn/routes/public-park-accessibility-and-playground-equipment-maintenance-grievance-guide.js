export default [
  {
    path: 'public-park-accessibility-and-playground-equipment-maintenance-grievance-guide',
    title: 'Public Park Accessibility and Playground Equipment Maintenance Grievance Guide',
    summary:
      'Plain-language guide to reporting park accessibility barriers, playground and park maintenance issues, and immediate hazards to the responsible authority.',
    load: () =>
      import(
        '../../features/public-park-accessibility-and-playground-equipment-maintenance-grievance-guide/Workspace.jsx'
      ),
  },
];
