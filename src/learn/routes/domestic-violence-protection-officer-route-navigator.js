export default [
  {
    path: 'domestic-violence-protection-officer-route-navigator',
    title: 'Domestic-Violence Protection Officer and Protection-Order Route Navigator',
    summary:
      'Explore safe, non-public guidance on Protection Officers, registered service providers, shelter homes, medical aid, verified district contacts, PWDVA 2005 relief categories with citations, optional quick-exit, and a local-only safety planning checklist.',
    load: () =>
      import(
        '../../features/domesticViolenceRouteNavigator/DomesticViolenceRouteNavigator.jsx'
      ),
  },
];
