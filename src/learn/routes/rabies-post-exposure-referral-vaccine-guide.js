export default [
  {
    path: 'rabies-post-exposure-referral-vaccine-guide',
    title: 'Rabies Post-Exposure Public Health Referral and Vaccine Availability Guide',
    summary:
      'Safety-first civic-health workflow explaining urgent care pathways after possible rabies exposure, public facility discovery checks (no live stock API), document checklists, non-binding follow-up prompts, source freshness, and safe escalation when ARV or RIG is unavailable.',
    load: () =>
      import(
        '../../features/rabiesPostExposureGuide/RabiesPostExposureGuide.jsx'
      ),
  },
];
