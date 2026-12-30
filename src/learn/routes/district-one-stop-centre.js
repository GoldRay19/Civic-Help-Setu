export default [
  {
    path: 'district-one-stop-centre',
    title: 'One-Stop Centre Service Availability and Accessibility Directory',
    summary:
      'Explore listed support services, accessibility information, public contact routes and referral follow-up. Directory entries are not confirmation of live service availability; verify details with the centre before travelling.',
    load: () => import('../../features/oneStopCentre/OneStopCentreHub.jsx'),
  },
];
