/**
 * @file district-public-works-land-acquisition-compensation-workspace.js
 * @description Auto-discovered Learn route entry for Issue #5619.
 */

export default [
  {
    path: 'district-public-works-land-acquisition-compensation-workspace',
    title: 'District Public Works Land Acquisition Compensation Record Navigation Workspace',
    summary:
      'Source-linked document navigation workspace mapping land acquisition stages, responsible authorities, published forms, version comparisons, stale/conflicting/unavailable record states, private user chronology, editorial review, and exportable evidence bundles without computing legal compensation.',
    load: () =>
      import(
        '../../features/districtPublicWorksLandAcquisition/DistrictPublicWorksLandAcquisitionWorkspace.jsx'
      ),
  },
];
