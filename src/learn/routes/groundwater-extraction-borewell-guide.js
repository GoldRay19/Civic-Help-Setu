/**
 * @file groundwater-extraction-borewell-guide.js
 * @description Auto-discovered Learn route entry for Issue #6916.
 */

export default [
  {
    path: 'groundwater-extraction-borewell-guide',
    title: 'Groundwater Extraction Permission and Borewell Compliance Guide',
    summary:
      'Jurisdiction-aware guide covering central, state, district, and local-body groundwater authorities, source freshness, overlapping/conflicting rules, privacy-minimized checklists, status explainers, and safe escalation options.',
    load: () =>
      import(
        '../../features/groundwaterExtractionBorewellGuide/GroundwaterExtractionBorewellGuide.jsx'
      ),
  },
];
