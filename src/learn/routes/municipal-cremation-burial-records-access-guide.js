export default [
  {
    path: 'municipal-cremation-burial-records-access-guide',
    title: 'Municipal Cremation Ground and Burial Service Records Access Guide',
    summary:
      'Jurisdiction-aware, privacy-minimized civic workflow helping residents identify the right cremation or burial record authority, prepare documents, understand process stages and statuses, and locate safe escalation routes across central, state, district, and local bodies.',
    load: () =>
      import(
        '../../features/cremationBurialRecordsAccessGuide/RecordsAccessGuide.jsx'
      ),
  },
];
