export default [
  {
    path: 'state-scheme-helpline-directory',
    title: 'State Government Scheme Helpline Quality & Contact Change History Directory',
    summary:
      'Provenance-backed directory tracking official state scheme helpline listings, circulars announcing changes, effective dates, archived/withdrawn numbers, source-health checks, and a strictly separated public correction queue.',
    load: () => import('../../features/stateSchemeHelplineDirectory/HelplineDirectory.jsx'),
  },
];
