export default [
  {
    path: 'social-security-grievance-ombudsperson',
    title: 'Social Security Scheme Grievance Ombudsperson Jurisdiction & Order Search',
    summary:
      'Search published social security grievance authorities, jurisdiction rules, official order records, scheme transitions, renamed offices, and printable routing summaries without collecting private beneficiary data.',
    load: () =>
      import('../../features/socialSecurityGrievanceOmbudsperson/SocialSecurityGrievanceGuide.jsx'),
  },
];
