export default [
  {
    path: 'coastal-fisher-registration-welfare-navigator',
    title: 'Coastal Fisher Registration and Welfare Scheme Navigator',
    summary:
      'State-aware guide for fisher identity registration (NFDP/state ID), vessel and crew documentation (ReALCRaft), welfare schemes (PMMSY), seasonal fishing ban windows, official department sources, document checklists, and grievance escalation. Information and navigation aid only — no live status integration or government affiliation.',
    load: () =>
      import(
        '../../features/coastalFisherRegistrationNavigator/CoastalFisherRegistrationNavigator.jsx'
      ),
  },
];
