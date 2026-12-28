export default [{
  path: 'education-benefit-conflict-detector',
  title: 'Student Public Education Benefit Eligibility Rule Conflict Detector',
  summary: 'Compare exact official scheme clauses, distinguish express restrictions from unclear or absent guidance, and prepare questions for scheme authorities.',
  load: () => import('../../features/nsoc26-4598-education-benefit-conflict-detector/EducationBenefitConflictDetector.jsx'),
}];
