export default [
  {
    path: 'traffic-signal-junction-safety',
    title: 'Traffic Signal Failure & Junction Safety Incident Coordination System',
    summary:
      'Log time-bounded non-functioning signal, unsafe crossing, and conflicting traffic direction observations; separate Central (112/NHAI), State, District, Municipal/Traffic Police, and Institutional responsibilities; strip evidence metadata locally; and prepare reviewed summaries.',
    load: () => import('../../features/trafficSignalSafety/JunctionSafetyCoordinator.jsx'),
  },
];
