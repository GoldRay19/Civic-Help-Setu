export default [{
  path: 'ewaste-takeback-receipt-tracker',
  title: 'E-Waste Take-Back and Recycling Receipt Tracker',
  summary: 'Distinguish producer take-back, collection, refurbisher and recycler roles; assess entered authorization evidence; and keep private handover receipts.',
  load: () => import('../../features/nsoc26-3194-ewaste-takeback/EwasteTakebackTracker.jsx'),
}];
