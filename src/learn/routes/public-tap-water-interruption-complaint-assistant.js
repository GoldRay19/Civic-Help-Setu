export default [
  {
    path: 'public-tap-water-interruption-complaint-assistant',
    title: 'Public tap water interruption notice and complaint assistant',
    summary:
      'Document intermittent or interrupted piped-water supply, check jurisdiction mismatches before routing complaints, review complaint evidence prompts and escalation steps, and inspect verified HTTPS .gov.in/.nic.in sources with last-verified dates and safe fallbacks.',
    load: () =>
      import(
        '../../features/publicTapWaterInterruptionAssistant/PublicTapWaterInterruptionAssistant.jsx'
      ),
  },
];
