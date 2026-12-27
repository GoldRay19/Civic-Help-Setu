function form(code, summary) {
  const portal = code === 'portal';
  return {
    id: 'eci-' + code,
    scope: portal ? code : 'Form ' + code,
    versions: [
      {
        version: 1,
        authority: 'Election Commission of India',
        title: portal
          ? 'Voters’ Service Portal'
          : 'Form ' + code + ' (official PDF)',
        url: portal
          ? 'https://voters.eci.gov.in/'
          : 'https://voters.eci.gov.in/formspdf/Form_' + code + '_English.pdf',
        published: null,
        effective: null,
        checked: '2026-12-27T11:46:23Z',
        status: 'verified',
        summary,
        reviewer: 'Editorial review',
        note: portal
          ? 'National entry point only. Recheck your local office before visiting.'
          : 'Checked the form purpose. Confirm the current edition before use.',
      },
    ],
  };
}
export default [
  form(
    '6',
    'New electors can review the photograph, age and residence sections before approaching the Electoral Registration Officer.',
  ),
  form(
    '6A',
    'The overseas elector form refers to the Indian address in the passport. Review the passport and visa instructions for your submission method.',
  ),
  form(
    '7',
    'Choose one purpose. The form separates deletion of an existing entry, objection to proposed inclusion and removal of your own entry.',
  ),
  form(
    '8',
    'The form separates shifting residence, correcting details and replacing an elector photo identity card (EPIC). Check the evidence section for your choice.',
  ),
  form(
    'portal',
    'Use the official portal to check your electoral roll entry and locate the relevant registration office. Enter any personal details only on the official site.',
  ),
];
