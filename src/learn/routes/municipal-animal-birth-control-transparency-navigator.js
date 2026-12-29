export default [
  {
    path: 'municipal-animal-birth-control-transparency-navigator',
    title: 'Municipal Animal Birth Control Programme Transparency Navigator',
    summary:
      'Jurisdiction-aware citizen guide to authorised Animal Birth Control (ABC) programmes, sterilisation and anti-rabies vaccination oversight, redacted service-gap evidence checklists, official source freshness, and safe escalation under ABC Rules, 2023. Information and navigation aid only — never directs untrained animal handling.',
    load: () =>
      import(
        '../../features/municipalAbcTransparencyNavigator/MunicipalAbcTransparencyNavigator.jsx'
      ),
  },
];
