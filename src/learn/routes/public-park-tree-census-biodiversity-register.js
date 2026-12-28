export default [
  {
    path: 'public-park-tree-census-biodiversity-register',
    title: 'Public Park Tree Census and Urban Biodiversity Maintenance Register',
    summary:
      'Jurisdiction-aware civic workflow helping residents identify the right central, state, district, or local-body authority, prepare privacy-minimized documents, check source freshness, and find safe escalation options.',
    load: () =>
      import(
        '../../features/publicParkTreeCensusBiodiversityRegister/PublicParkTreeCensusBiodiversityRegister.jsx'
      ),
  },
];
