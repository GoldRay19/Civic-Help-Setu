export default [
  {
    path: 'district-shelter-home-inspection-closure-tracker',
    title: 'Public District Shelter Home Inspection Recommendation Closure Tracker',
    summary:
      'Source-linked tracker connecting published district shelter home inspection recommendations, responsible authority action responses, action dates, and subsequent follow-up inspection documents — separating recommendations from verified closures with zero resident identity exposure.',
    load: () =>
      import(
        '../../features/districtShelterHomeClosureTracker/DistrictShelterHomeClosureTracker.jsx'
      ),
  },
];
