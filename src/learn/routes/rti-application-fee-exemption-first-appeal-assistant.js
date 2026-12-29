export default [
  {
    path: 'rti-application-fee-exemption-first-appeal-assistant',
    title: 'RTI Application, Fee Exemption & First Appeal Assistant',
    summary:
      'Jurisdiction-aware guide for selecting the public authority, preparing a privacy-safe RTI request, understanding fees and BPL exemptions, comparing Central vs State rules, tracking response deadlines, preparing a First Appeal, and maintaining verified official sources. Independent informational tool — not a government service.',
    load: () =>
      import(
        '../../features/rtiFeeExemptionFirstAppeal/RtiFeeExemptionFirstAppeal.jsx'
      ),
  },
];
