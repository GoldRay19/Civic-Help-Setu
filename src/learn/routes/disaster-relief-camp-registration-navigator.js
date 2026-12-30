export default [
  {
    path: 'disaster-relief-camp-registration-navigator',
    title: 'Disaster Relief Camp Registration and Entitlement Status Navigator',
    summary:
      'Guided information tool explaining relief camp registration, temporary assistance, compensation, rehabilitation authorities, confirmed-only document rules, application stages, overlapping schemes, changed rules, and official appeal links. Does not collect sensitive data or determine entitlement.',
    load: () =>
      import(
        '../../features/disasterReliefCampNavigator/DisasterReliefCampNavigator.jsx'
      ),
  },
];
