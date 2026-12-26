export default [
  {
    path: 'prison-legal-aid-navigator',
    title: 'Prison Legal Aid, Visit Rules & Family Information Navigator',
    summary:
      'Public guide to official prison administration portals, general visitor registration rules, NALSA free legal aid under Section 12(g), grievance/RTI routing, lawful request checklists, and non-disclosure safeguards — with zero individual prisoner data.',
    load: () => import('../../features/prisonLegalAid/PrisonLegalAidNavigator.jsx'),
  },
];
