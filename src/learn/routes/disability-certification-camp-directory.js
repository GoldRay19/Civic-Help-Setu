export default [
  {
    path: 'disability-certification-camp-directory',
    title: 'Disability Certification Camp Accommodation & Assistive Support Directory',
    summary:
      'Browse district-level disability certification camp logistics, venue accessibility, interpreter availability, appointment slots, document checklists, notice changes, and privacy-safe accommodation query templates.',
    load: () =>
      import('../../features/disabilityCertificationCampDirectory/DisabilityCertificationCampDirectory.jsx'),
  },
];
