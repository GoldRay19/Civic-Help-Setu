export default [
  {
    path: 'public-university-disability-accommodation-tracker',
    title: 'Public University Disability Accommodation & Exam Compliance Tracker',
    summary:
      'Jurisdiction-isolated transparency index and 5-step accessible preparation workflow for public university disability accommodations and examination compliance. Tracks notice provenance, version diffs, superseded/withdrawn states, stale/conflicting warnings, duplicate-checked local review, plain-language English/Hindi guidance, and print-friendly summaries without collecting medical or identity data.',
    load: () =>
      import(
        '../../features/publicUniversityDisabilityAccommodationTracker/PublicUniversityDisabilityAccommodationTracker.jsx'
      ),
  },
];
