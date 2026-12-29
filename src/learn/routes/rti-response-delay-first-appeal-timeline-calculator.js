export default [
  {
    path: 'rti-response-delay-first-appeal-timeline-calculator',
    title: 'RTI Response Delay and First-Appeal Timeline Calculator',
    summary:
      'Estimate RTI Act, 2005 response deadlines, delay/deemed-refusal days, Section 7(3)(a) fee pauses, Section 6(3) transfer windows, and First Appeal timelines with official-source provenance, uncertainty flags, ambiguity governance, and privacy-by-design local calculation. Informational guidance only — not a government decision or filing portal.',
    load: () =>
      import(
        '../../features/rtiResponseDelayTimelineCalculator/RtiResponseDelayTimelineCalculator.jsx'
      ),
  },
];
