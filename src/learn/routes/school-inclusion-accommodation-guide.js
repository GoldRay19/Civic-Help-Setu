export default [
  {
    path: 'school-inclusion-accommodation-guide',
    title: 'School Inclusion and Reasonable Accommodation Request Guide',
    summary:
      'Jurisdiction-aware civic-service workflow for families seeking disability-related classroom and exam accommodations, accessible learning materials, support services, and school-system escalation under the RPwD Act 2016 and RTE Act 2009. Distinguishes statutory policy from local implementation, protects student privacy, surfaces missing/stale/conflicting guidance transparently, and includes citizen gap reporting plus a local administrator maintenance console. Independent informational guide — not affiliated with any government authority.',
    load: () =>
      import(
        '../../features/schoolInclusionAccommodationGuide/SchoolInclusionAccommodationGuide.jsx'
      ),
  },
];
