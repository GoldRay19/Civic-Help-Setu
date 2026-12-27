export default [
  {
    path: 'environmental-clearance-portal',
    title: 'Public Environmental Clearance Compliance Report & Condition Search Portal',
    summary:
      'Search clearance records by project, authority, location and approval date; filter conditions by water, air, biodiversity, waste and rehabilitation themes; compare original wording with editorially reviewed plain-language explanations; track amendments, extensions and superseding approvals; inspect OCR confidence and manual correction queues; flag missing report periods neutrally; monitor broken links; and export researcher citations.',
    load: () =>
      import(
        '../../features/environmentalClearancePortal/EnvironmentalClearancePortal.jsx'
      ),
  },
];
