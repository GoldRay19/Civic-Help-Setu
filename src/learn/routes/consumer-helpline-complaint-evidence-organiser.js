export default [
  {
    path: 'consumer-helpline-complaint-evidence-organiser',
    title: 'Consumer helpline complaint evidence organiser',
    summary:
      'Organise purchase details, invoices, communication records, and factual complaint summaries before using official consumer grievance channels, with sensitive payment-credential protection, verified source dates, and exports.',
    load: () =>
      import(
        '../../features/consumerHelplineEvidenceOrganiser/ConsumerHelplineEvidenceOrganiser.jsx'
      ),
  },
];
