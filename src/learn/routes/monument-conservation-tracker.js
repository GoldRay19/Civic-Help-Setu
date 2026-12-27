export default [
  {
    path: 'monument-conservation-tracker',
    title: 'Public Archaeological Monument Conservation Notice & Visitor Impact Tracker',
    summary:
      'Browse conservation work orders, emergency structural advisories, accessible diversions, public tender links, amendment timelines, multilingual heritage terminology, printable group visit updates, and verified authority routing for damaged signage reports.',
    load: () =>
      import(
        '../../features/monumentConservationTracker/MonumentConservationTracker.jsx'
      ),
  },
];
