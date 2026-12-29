export default [
  {
    path: 'consumer-product-recall-safety-notice-aggregation',
    title: 'Consumer Product Recall & Public Safety Notice Aggregation',
    summary:
      'Jurisdiction-aware aggregation of dated official recall notices with uncertainty badges, supersession chains, conflict review, immutable audit history, privacy-safe citizen reports, and regulator routing.',
    load: () =>
      import(
        '../../features/consumerProductRecallSafetyNoticeAggregation/ConsumerProductRecallSafetyNoticeAggregation.jsx'
      ),
  },
];
