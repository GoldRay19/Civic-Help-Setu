export default [
  {
    path: 'state-disability-certificate-renewal-portability-navigator',
    title: 'State Disability Certificate Renewal, Reassessment & Inter-State Portability Navigator',
    summary:
      'Guided, official-source preparation workflow covering temporary renewals, reassessment triggers, UDID record updates, inter-state relocation portability, document variants, accessible appointment prep, status milestones, and official escalation routes without storing sensitive medical records.',
    load: () =>
      import(
        '../../features/stateDisabilityCertificatePortabilityNavigator/StateDisabilityCertificatePortabilityNavigator.jsx'
      ),
  },
];
