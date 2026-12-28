export default [
  {
    path: 'government-service-delivery-guarantee-deadline-compensation-guide',
    title: 'Government Service Delivery Guarantee Deadline and Compensation Guide',
    summary:
      'Jurisdiction-aware civic guide covering central, state, district, and local-body service delivery guarantee rules, deadline checks, penalty vs. compensation distinctions, document preparation, source freshness, and safe escalation pathways. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/serviceDeliveryGuaranteeGuide/ServiceDeliveryGuaranteeGuide.jsx'
      ),
  },
];
