export default [
  {
    path: 'wildlife-conflict-compensation-response-guide',
    title: 'Wildlife Conflict Compensation and Forest Department Response Guide',
    summary:
      'Safety-first, state-aware civic guide for prioritizing official wildlife responders, avoiding dangerous handling, documenting damage with privacy safeguards, and checking verified official compensation rules and escalation steps.',
    load: () =>
      import(
        '../../features/wildlifeConflictResponseGuide/WildlifeConflictResponseGuide.jsx'
      ),
  },
];
