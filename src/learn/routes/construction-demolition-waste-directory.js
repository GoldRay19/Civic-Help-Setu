export default [{
  path: 'construction-demolition-waste-directory',
  title: 'Construction and Demolition Waste Permission and Collection Guide',
  summary: 'Check waste-generator and contractor duties, find the correct local authority, and review official collection, facility, fee, and illegal-dumping complaint guidance. Local provider availability remains unverified unless an official source confirms it.',
  load: () => import('../../features/nsoc26-3193-cd-waste-directory/ConstructionWasteDirectory.jsx'),
}];
