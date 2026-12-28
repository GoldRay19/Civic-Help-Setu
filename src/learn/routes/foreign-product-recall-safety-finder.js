export default [{
  path: 'foreign-product-recall-safety-finder',
  title: 'Foreign Product Recall and Consumer Safety Alert Finder',
  summary: 'Search official overseas recall databases by market and product category, then compare exact model and batch identifiers.',
  load: () => import('../../features/foreign-product-recall-safety-finder/ForeignProductRecallFinder.jsx'),
}];
