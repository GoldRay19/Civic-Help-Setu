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
  inventorySource: 'inventory',
  locationNote: 'Station name and district are present in the 2023 inventory. Coordinates and current site operation are not confirmed in this archive.',
  history: [],
  series: [
    ['PM10', pm10],
    ['PM2.5', fine],
  ].map(([pollutant, values]) => ({
    pollutant,
    unit: 'µg/m³',
    period: 'Diwali day',
    source: 'assessment',
    timeZone: 'Asia/Kolkata',
    readings: values.map((value, i) => ({ year: 2022 + i, value, measuredAt: null })),
  })),
});
export default {
  version: 'delhi-diwali-v2',
  ingested: '2026-12-30T12:00:00Z',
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
    cpcbaqi: {
      authority: 'Central Pollution Control Board',
      title: 'How is AQI calculated?',
      published: null,
      checked: '2026-12-30T00:00:00Z',
      url: 'https://www.cpcb.nic.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvSG93X0FRSV9DYWxjdWxhdGVkLnBkZg%3D%3D',
    },
    cpcbhealth: {
      authority: 'Central Pollution Control Board',
      title: 'About National Air Quality Index and health breakpoints',
      published: null,
      checked: '2026-12-30T00:00:00Z',
      url: 'https://cpcb.nic.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvQWJvdXRfQVFJLnBkZg%3D%3D',
    },
    cpcbparticles: {
      authority: 'Central Pollution Control Board',
      title: 'CPCB Annual Report 2022–23 · monitoring programme and pollutant definitions',
      published: '2023',
      checked: '2026-12-30T00:00:00Z',
      url: 'https://cpcb.nic.in/openpdffile.php?id=UmVwb3J0RmlsZXMvMTY2OV8xNzI3NDE0NTc1X21lZGlhcGhvdG8yOTAyNy5wZGY%3D#page=29',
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
