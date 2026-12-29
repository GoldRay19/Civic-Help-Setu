export default [
  {
    path: 'domestic-violence-osc-service-navigator',
    title: 'Domestic Violence Protection and One-Stop Centre Service Navigator',
    summary:
      'Confidential, jurisdiction-aware guide to Sakhi One Stop Centres, PWDVA protection services, free legal aid, emergency shelter, local availability limits, non-identifying checklists, discreet navigation, and verified official sources.',
    load: () =>
      import(
        '../../features/domesticViolenceOscServiceNavigator/DomesticViolenceOscServiceNavigator.jsx'
      ),
  },
];
