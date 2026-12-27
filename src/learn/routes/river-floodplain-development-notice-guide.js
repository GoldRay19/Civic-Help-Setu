export default [
  {
    path: 'river-floodplain-development-notice-guide',
    title: 'River Floodplain Development Notice and Public-Objection Preparation Guide',
    summary:
      'Locate official floodplain zoning notifications and consultation records; evaluate map scale, survey date, and boundary uncertainty limitations; and prepare factual objection evidence and hearing notes without flood predictions or unconfirmed legal claims.',
    load: () =>
      import(
        '../../features/riverFloodplainNoticeGuide/RiverFloodplainNoticeGuide.jsx'
      ),
  },
];
