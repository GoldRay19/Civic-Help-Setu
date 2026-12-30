export default [
  {
    path: 'dairy-cooperative-grievance-guide',
    title: 'Dairy cooperative membership and milk payment grievances',
    summary: 'Check procurement rules, request milk quality slips and payment records, and find cooperative and state complaint routes.',
    load: () => import('../../features/dairyCooperative/Guide.jsx'),
  },
];
