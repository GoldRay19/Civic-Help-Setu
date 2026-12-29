export default [
  {
    path: 'public-land-encroachment-record-lookup',
    title: 'Public Land Encroachment Record Lookup & Lawful Complaint Pathway',
    summary:
      'Jurisdiction-aware guide covering central, state, district, and local-body land record lookups, official complaint pathways, document checklists, status explanations, freshness flags, and privacy-safe local tracking. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/publicLandEncroachmentRecordLookup/PublicLandEncroachmentRecordLookup.jsx'
      ),
  },
];
