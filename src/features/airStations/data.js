const base = 'https://dpcc.delhigovt.nic.in/uploads/news/';
const dpcc = 'Delhi Pollution Control Committee';
const checked = '2026-12-26T13:41:51Z';
const station = (id, name, area, pm10, fine) => ({
  id,
  name,
  area,
  authority: dpcc,
  jurisdiction: 'Delhi',
  type: 'Continuous ambient air monitoring station',
  status: 'Listed in 2023. Current operation unverified.',
  history: [],
  series: [
    ['PM10', pm10],
    ['PM2.5', fine],
  ].map(([pollutant, values]) => ({
    pollutant,
    unit: 'µg/m³',
    period: 'Diwali day',
    source: 'assessment',
    readings: values.map((value, i) => ({ year: 2022 + i, value })),
  })),
});
export default {
  version: 'delhi-diwali-v1',
  ingested: '2026-12-26T13:42:00Z',
  years: [2022, 2023],
  sources: {
    inventory: {
      authority: 'Department of Environment, Delhi',
      title: 'Station inventory · section V',
      published: '2023',
      checked,
      url: base + 'ae9ce818bf8b9e12ddb90177ce3108c7.pdf#page=11',
    },
    assessment: {
      authority: dpcc,
      title: 'Diwali air quality assessment · sections 3 and 4',
      published: null,
      checked,
      url: base + 'fa4061f1f1e25af0ed518247b79eda6f.pdf',
      warning:
        'Indexed report reviewed. Direct PDF certificate check failed. Recheck the original before reuse.',
    },
    tender: {
      authority: dpcc,
      title: 'Tender T11 · section on operation and maintenance',
      published: '2025-06-11',
      checked,
      url: 'https://www.dpcc.delhigovt.nic.in/uploads/news/670f0729f58742521e70b763a4e7e8b3.pdf#page=33',
    },
  },
  stations: [
    station('alipur', 'Alipur (MGICCC)', 'North Delhi', [226, 219], [154, 180]),
    station(
      'patparganj',
      'Patparganj (Mother Dairy)',
      'East Delhi',
      [372, 306],
      [253, 446],
    ),
  ],
};
