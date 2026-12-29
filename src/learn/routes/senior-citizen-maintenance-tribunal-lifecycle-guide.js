export default [
  {
    path: 'senior-citizen-maintenance-tribunal-lifecycle-guide',
    title: 'Senior Citizen Maintenance Tribunal Case Lifecycle Guide',
    summary:
      'State-specific guide to application preparation, tribunal jurisdiction, notice/hearing stages, interim support, appeals, accessible forms, representative support, and verified official sources under the MWPSC Act, 2007.',
    load: () =>
      import(
        '../../features/seniorCitizenTribunalLifecycleGuide/SeniorCitizenTribunalLifecycleGuide.jsx'
      ),
  },
];
