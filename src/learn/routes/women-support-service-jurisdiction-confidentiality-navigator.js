export default [
  {
    path: 'women-support-service-jurisdiction-confidentiality-navigator',
    title: 'Women Support Service Jurisdiction & Confidentiality Navigator',
    summary:
      'Accessible 7-stage informational navigator mapping women support jurisdictions (112, 181/OSC Sakhi, PWDVA Sec. 27, PoSH ICC/LCC, Cybercrime 1930, NALSA Sec. 12(c)), confidentiality limits and statutory exceptions, official .gov.in/.nic.in source provenance, version history, role-guarded ambiguity triage, and privacy-by-design session-only mode. Informational guidance only — never an official decision or submission.',
    load: () =>
      import(
        '../../features/womenSupportJurisdictionNavigator/WomenSupportJurisdictionNavigator.jsx'
      ),
  },
];
