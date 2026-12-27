export default [
  {
    path: 'road-excavation-utility-restoration-explorer',
    title: 'Road Excavation Permission & Utility Restoration Coordination Explorer',
    summary:
      'Link published excavation permits with utility owners, work periods, restoration obligations, amendment history, and official complaint channels — keeping national, state, district, municipal, and agency rules clearly separated.',
    load: () =>
      import(
        '../../features/roadExcavationUtilityExplorer/RoadExcavationExplorer.jsx'
      ),
  },
];
