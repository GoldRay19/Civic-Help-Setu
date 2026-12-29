export default [
  {
    path: 'child-protection-missing-child-resource',
    title: 'Child Protection Committee and Missing Child Reporting Resource',
    summary:
      'Safety-first, jurisdiction-aware routing to official child protection channels (112, 1098, 139, 1930, 15100, Mission Vatsalya / TrackChild, CWC, DCPU, SJPU), Section 74 JJ Act safeguards, non-identifying checklists, and transparent official source verification.',
    load: () =>
      import(
        '../../features/childProtectionMissingChildResource/ChildProtectionMissingChildResource.jsx'
      ),
  },
];
