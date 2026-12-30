export default [
  {
    path: 'public-building-elevator-safety',
    title: '[NSOC26][level3][feature] Public building elevator inspection and safety complaint navigator',
    summary: 'Help users identify the authority responsible for elevator registration, inspection and maintenance complaints in public buildings, and prepare a factual safety report.',
    load: () => import('../../features/public-building-elevator-safety/ElevatorSafetyComplaintNavigator.jsx'),
  },
];
