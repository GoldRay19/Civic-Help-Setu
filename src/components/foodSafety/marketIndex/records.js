const review = {
  version: 1,
  checked: '2026-12-26T13:31:03Z',
  status: 'verified',
};
export const records = [
  {
    ...review,
    id: 'kargil-main-20230224',
    office: 'kargil',
    title: 'Main market, Kargil · Food inspection',
    date: '2023-02-27',
    basis: 'Published',
    url: 'https://ladakh.gov.in/adc-conducts-market-checking-at-kargil/',
    summary:
      'On 24 February 2023 a district team checked about 55 businesses, including food stalls and shops, for expired food and overpricing.',
    note: 'Initial review. The district account does not establish current conditions at any stall.',
  },
  {
    ...review,
    id: 'raj-nagar-20230314',
    office: 'djb',
    title: 'Near Indicate Market, Raj Nagar I · Drinking water',
    date: '2023-03-14',
    basis: 'Report dated',
    url: 'https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/universal-tab/water_samples_collection_reports_on_10.03.2023_to_27.03.2023_1.pdf#page=14',
    summary:
      'The Dwarka laboratory listed a sample near Indicate Market among unsatisfactory results. The report covers multiple locations.',
    note: 'Initial review of page 14, row 7. The precise market tap and any follow-up result are unconfirmed. This sample cannot establish current water quality.',
  },
  {
    ...review,
    id: 'connect-20250801',
    office: 'fssai',
    title: 'Food Safety Connect · Licence and complaint guide',
    date: '2025-08-01',
    basis: 'Published',
    url: 'https://fssai.gov.in/upload/uploadfiles/files/Press%20Release_Food%20Safety%20Connect%20App%20QR%20Code.pdf',
    summary:
      'FSSAI describes displaying a food business licence or registration certificate with a Food Safety Connect QR code.',
    note: 'Initial review. Checking a registration does not confirm a recent hygiene inspection.',
  },
];
