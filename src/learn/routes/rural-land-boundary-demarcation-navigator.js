/**
 * @file rural-land-boundary-demarcation-navigator.js
 * @description Auto-discovered Learn route entry for Issue #7276:
 * Rural Land Boundary Demarcation and Survey Objection Navigator.
 */

export default [
  {
    path: 'rural-land-boundary-demarcation-navigator',
    title: 'Rural Land Boundary Demarcation and Survey Objection Navigator',
    summary:
      'Independent, source-linked workflow for requesting official rural land demarcation, locating survey and cadastral records, preparing boundary evidence and hearing notes, and reviewing verified objection/appeal timelines by state. Informational only — not a title determination or government portal.',
    load: () =>
      import(
        '../../features/ruralLandBoundaryDemarcation/RuralLandBoundaryDemarcationNavigator.jsx'
      ),
  },
];
