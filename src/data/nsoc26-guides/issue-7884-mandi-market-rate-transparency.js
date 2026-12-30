export default {
  id: '7884',
  pageComponent: 'MandiMarketRateWorkspace',
  title: 'Public Mandi Market Rate Source and Update Transparency Page',
  summary: 'Understand where mandi prices come from, how to verify the market/commodity/date and how to distinguish the market observation date from the portal retrieval time. This guide does not publish invented or live price values.',
  focus: 'AGMARKNET and e-NAM expose wholesale market information. A reported minimum, modal or maximum price is not a retail price, a guaranteed sale price or a prediction. Always inspect the market, commodity, variety, unit, arrivals and observation date before comparing figures.',
  jurisdictionNote: 'Market reporting coverage, APMC names, commodity varieties, units and update schedules can vary by state, market and data feed. Missing or delayed records must be shown as unavailable or awaiting refresh, never filled with estimates.',
  steps: [
    { title: 'Choose the official market-data source', detail: 'Start with the AGMARKNET price dashboard or the e-NAM Agmarknet dashboard. Use the Open Government Data catalogue when checking the published dataset or its resource metadata.' },
    { title: 'Match the market and commodity', detail: 'Select the correct state, district, APMC/market, commodity, variety and unit. Similar market names or varieties are not interchangeable.' },
    { title: 'Read the observation date', detail: 'Check the date attached to the market transaction/arrival record. A page load or download date is not the same as the market observation date.' },
    { title: 'Understand the price fields', detail: 'Read minimum, modal and maximum as wholesale market-reported fields. Check arrivals and quantity/unit context; do not present the modal price as an assured farmer realization.' },
    { title: 'Check update provenance', detail: 'Record portal, source title, retrieval time, published/updated metadata and any missing fields. If the record date is old or absent, mark it stale or unverified.' },
    { title: 'Report a data mismatch', detail: 'Use the official market committee/APMC or state marketing board channel and retain the query acknowledgement. Do not silently overwrite an official value with a user estimate.' }
  ],
  checklist: [
    { id: 'source', label: 'Official source portal identified', detail: 'Prefer AGMARKNET/e-NAM and the data.gov.in catalogue.' },
    { id: 'market', label: 'State, district and APMC/market match confirmed', detail: 'Do not combine records from different markets.' },
    { id: 'commodity', label: 'Commodity, variety and unit checked', detail: 'A variety or unit mismatch can make a comparison misleading.' },
    { id: 'observation', label: 'Market observation date recorded', detail: 'Separate it from the page retrieval or download timestamp.' },
    { id: 'fields', label: 'Minimum, modal and maximum labels understood', detail: 'These are wholesale market-reported values, not retail or guaranteed prices.' },
    { id: 'arrivals', label: 'Arrival quantity and context checked', detail: 'Record units and any missing arrival data.' },
    { id: 'freshness', label: 'Stale or missing update metadata flagged', detail: 'Never carry forward an older value as today's price.' },
    { id: 'report', label: 'Mismatch sent through official market channel', detail: 'Keep the report and acknowledgement; do not alter source data.' }
  ],
  scenarios: [
    { title: 'No record for the selected date', response: 'Show no data for that filter and widen the date range only if useful; do not repeat yesterday’s value as current.' },
    { title: 'Portal retrieval date is newer than the market date', response: 'Display both dates separately and explain that a recent page retrieval does not make an old market record current.' },
    { title: 'Two portals show different values', response: 'Compare market, variety, unit, transaction date and data source metadata before treating the records as a conflict.' },
    { title: 'A user asks for a retail or assured sale price', response: 'Explain that the dashboard reports wholesale market information and cannot guarantee an individual transaction price.' }
  ],
  sourceHints: [
    'e-NAM Agmarknet Price Dashboard: https://enam.gov.in/dashboard/agmarknet',
    'Open Government Data — Current daily price of various commodities from various markets (Mandi): https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi',
    'AGMARKNET portal: https://agmarknet.gov.in/'
  ],
  workflow: {
    heading: 'Record and verify a mandi price source',
    description: 'This is a provenance worksheet, not a live price feed. Enter metadata from the official page you checked; do not use estimated values.',
    fields: [
      { name: 'state', label: 'State or Union Territory', required: true },
      { name: 'district', label: 'District', required: true },
      { name: 'market', label: 'APMC / market name', required: true },
      { name: 'commodity', label: 'Commodity', required: true },
      { name: 'variety', label: 'Variety (if listed)', required: false },
      { name: 'unit', label: 'Published unit (if listed)', required: false },
      { name: 'source', label: 'Source portal', type: 'select', required: true, options: ['AGMARKNET', 'e-NAM Agmarknet dashboard', 'data.gov.in dataset', 'State marketing board portal', 'Other official source'] },
      { name: 'observationDate', label: 'Market observation date', type: 'date', required: true },
      { name: 'retrievedAt', label: 'Date checked on the portal', type: 'date', required: true },
      { name: 'sourceUrl', label: 'Official source URL', required: true }
    ],
    nextSteps: [
      'Confirm market, commodity, variety, unit and observation date on the official source page.',
      'Record the retrieval date separately from the market observation date.',
      'Check whether minimum, modal and maximum are reported and whether arrivals are available.',
      'If the record is missing, delayed or stale, label it accordingly instead of estimating or carrying forward a value.',
      'Report suspected source errors to the official APMC/market committee or state marketing board.'
    ]
  }
};
