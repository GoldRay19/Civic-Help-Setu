export default [
  {
    path: 'crz-classification-development-notice-explainer',
    title: 'Coastal Regulation Zone Classification and Development-Notice Explainer',
    summary:
      'Explain CRZ-IA/IB/II/IIIA/IIIB/IVA/IVB categories from CRZ Notification 2019 and approved CZMPs, provide location-sensitive official source links without parcel-level legal determinations, distinguish draft proposals from approved plans and final permissions, and offer a public-notice response checklist and authority directory.',
    load: () =>
      import(
        '../../features/crzClassificationExplainer/CrzClassificationExplainer.jsx'
      ),
  },
];
