export default [
  {
    path: 'fire-safety-certificate-verification-complaint-guide',
    title: 'Fire Safety Certificate Verification and Building Inspection Complaint Guide',
    summary:
      'Jurisdiction-aware, privacy-minimized civic workflow helping residents identify the right fire-safety authority, prepare factual documents, understand certificate and inspection statuses, and locate safe escalation options across central, state, district, and local bodies.',
    load: () =>
      import(
        '../../features/fireSafetyCertificateComplaintGuide/FireSafetyVerificationComplaintGuide.jsx'
      ),
  },
];
