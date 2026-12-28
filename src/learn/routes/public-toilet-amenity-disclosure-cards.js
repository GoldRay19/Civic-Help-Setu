export default [{
  path: 'public-toilet-amenity-disclosure-cards',
  title: 'Public Toilet Functional-Amenity Inspection and Maintenance Cards',
  summary: 'Review time-stamped amenity availability, separate official / operator / community evidence and report maintenance issues.',
  load: () => import('../../features/nsoc26-3138-public-toilets/PublicToiletDisclosureCards.jsx'),
}];
