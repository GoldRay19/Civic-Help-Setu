const checked = '2026-12-26T14:11:22Z';
function citation(title, url) {
  return { title, url, checked, published: null, effective: null };
}
const newDelhi = {
  name: 'New Delhi Municipal Council',
  scope: 'New Delhi · NDMC area only',
  unit: 'Rateable value is the annual rental basis used for assessment. Section 63 describes a maintenance allowance and exceptions. Use the value already assessed in rupees.',
  channels: [
    {
      ...citation(
        'NDMC Act §63 · Rateable value',
        'https://www.ndmc.gov.in/ndmcact/section63.htm',
      ),
      detail: 'Check the valuation basis and any applicable exception.',
    },
    {
      ...citation(
        'NDMC Act §70 · Assessment list',
        'https://www.ndmc.gov.in/NDMCAct/section70.htm',
      ),
      detail:
        'For an assessment list, write to the Chairperson before the date fixed in the public notice. Identify the disputed entry and your reasons. The consideration date must be at least one month after public notice.',
    },
    {
      ...citation(
        'NDMC Act §72 · Proposed amendment',
        'https://ndmc.gov.in/ndmcact/section72.htm',
      ),
      detail:
        'For a proposed amendment, the Chairperson must give at least one month of notice and consider objections. Confirm the filing method and date on that notice. Do not assume a 30-day countdown.',
    },
  ],
};
const mumbai = {
  name: 'Brihanmumbai Municipal Corporation',
  scope: 'Mumbai · BMC limits',
  unit: 'Capital value is the property valuation used as the tax base. Check the assessment area and use category separately from the amount billed.',
  channels: [
    {
      ...citation(
        'BMC property tax FAQ · assessment and collection',
        'https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=98',
      ),
      detail:
        'Confirm the applicable valuation method with your ward. The FAQ includes historical examples.',
    },
    {
      ...citation(
        'BMC assessment manual · special notices',
        'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Assessment%20And%20Collection/RTI%20Manuals/Assessment_Collection_RTI_E_04.pdf#page=5',
      ),
      detail:
        'For a special notice, the manual describes a written complaint by the owner stating the grounds within 15 days of receipt. Confirm the receiving assessment office and delivery method on the notice.',
    },
  ],
};
function budget(year, page) {
  const fy = year + '-' + String(year + 1).slice(-2);
  return {
    ...citation(
      'NDMC budget ' + fy + ' · Volume 2, ST-XIII A',
      'https://ndmc.gov.in/departments/Departments/Finance/budget-' +
        fy +
        '/Budget%20' +
        fy +
        '%20Vol%202.pdf#page=' +
        page,
    ),
    effective: year + '-04-01',
    until: year + 1 + '-03-31',
    rates: [20, 25, 30],
  };
}
function record(body, year, schedule) {
  return {
    body,
    year,
    version: 1,
    ...(body === 'ndmc' ? newDelhi : mumbai),
    schedule,
    rebate: null,
    due: null,
  };
}
export default [
  record('ndmc', 2026, budget(2026, 151)),
  record('ndmc', 2025, budget(2025, 136)),
  record('bmc', 2026, null),
  record('bmc', 2025, null),
];
