const source = {
  serviceId: 'pm-kisan',
  authority: 'Ministry of Agriculture and Farmers Welfare',
  jurisdiction: 'India · National scheme',
  checked: '2026-12-26T06:37:40Z',
  status: 'verified',
};
export const versions = [
  {
    ...source,
    versionId: 'original',
    effective: '2018-12-01',
    title: 'PM-KISAN operational guidelines',
    url: 'https://pmkisan.gov.in/Documents/OPERATIONAL%20GUIDELINES.pdf',
    note: 'Initial review of the scheme start and combined landholding condition.',
    rules: [
      {
        ruleId: 'size',
        title: 'Combined land area',
        value:
          'The family’s total cultivable holding was limited to 2 hectares.',
      },
      {
        ruleId: 'land',
        title: 'Land type',
        value: 'The scheme refers to cultivable land.',
      },
    ],
  },
  {
    ...source,
    versionId: 'expansion',
    effective: '2019-06-01',
    title: 'PM-KISAN revised FAQ · questions 2, 5–7',
    url: 'https://pmkisan.gov.in/Documents/RevisedFAQ.pdf?v=1',
    note: 'The amendment removed the size limit. A larger holding alone no longer ruled a family out. Other conditions and exclusions still mattered.',
    rules: [
      {
        ruleId: 'size',
        title: 'Combined land area',
        value: 'The revised rule set no upper limit on land area.',
      },
      {
        ruleId: 'land',
        title: 'Land type',
        value: 'The scheme refers to cultivable land.',
      },
    ],
  },
];
