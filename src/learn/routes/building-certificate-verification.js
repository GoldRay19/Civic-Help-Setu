export default [{
  path: 'building-certificate-verification',
  title: 'Building completion and occupancy certificate verification',
  summary: 'Find municipal records, compare the approved plan and certificate scope, and prepare a private follow-up checklist.',
  load: () => import('../../features/buildingCertificates/Navigator.jsx'),
}];
