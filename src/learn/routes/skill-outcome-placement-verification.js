export default [{
  path: 'skill-outcome-placement-verification',
  title: 'Government Skill Training Outcome and Placement Claim Verification',
  summary: 'Compare dated public training claims, prepare evidence summaries and request corrections.',
  load: () => import('../../features/skillOutcomeVerification/SkillOutcomeWorkspace.jsx'),
}];
