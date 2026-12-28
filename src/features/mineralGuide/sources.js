const kerala = 'Kerala',
  raj = 'Rajasthan';
const contact =
  'https://mines.rajasthan.gov.in/dmgcms/page?menuName=HEgyvSSVTIo%3B455611%3BuZtjZFE%3B455611%3BVLYBL55vbHx3';
const mines = 'Department of Mines and Geology';
function source(state, kind, title, authority, url, summary, district = null) {
  return {
    state,
    district,
    kind,
    title,
    authority,
    url,
    summary,
    checked: '2026-12-28',
    status: 'verified',
  };
}
export default [
  source(
    kerala,
    'receipt',
    'Treasury payment',
    'Kerala Treasury',
    'https://etreasury.kerala.gov.in/',
    'For an e-Treasury challan, use the issuing treasury service to check the payment. For other receipts ask the issuer for the matching payment record.',
  ),
  source(
    kerala,
    'permit',
    'Check an electronic pass',
    'Department of Mining and Geology',
    'https://www.portal.dmg.kerala.gov.in/viewEpass.nic',
    'Use the printed ePass ID in KOMPAS to check the pass.',
  ),
  source(
    kerala,
    'permit',
    'Minor mineral transport',
    'Department of Mining and Geology',
    'https://dmg.kerala.gov.in/storage/2023/04/KMMC_Amendment-Rules-2023.pdf#page=15',
    'The 2023 amendment discusses passes for moving excavated material off site in specified cases. Ask the district geologist about later changes and your specific activity.',
  ),
  source(
    kerala,
    'report',
    'Public grievance portal',
    'Kerala General Administration Department',
    'https://gad.kerala.gov.in/en/petitions-cm',
    'Follow the online complaint link for concerns about a government office or its response.',
  ),
  ...['Ernakulam', 'Kollam'].map((d) =>
    source(
      kerala,
      'office',
      'District referral',
      d + ' Collectorate',
      d === 'Kollam'
        ? 'https://kollam.nic.in/en/contact-us/'
        : 'https://ernakulam.nic.in/en/contact/',
      'Ask the collectorate for the district Mining and Geology office handling the dispatch site.',
      d,
    ),
  ),
  source(
    raj,
    'receipt',
    'Government receipt enquiries',
    'Rajasthan e-GRAS',
    'https://egras.rajasthan.gov.in/FAQ.htm',
    'For an e-GRAS challan keep the GRN (government reference number) and bank name ready for a payment enquiry.',
  ),
  source(
    raj,
    'permit',
    'Dispatch lookup',
    mines,
    'https://mines.rajasthan.gov.in/',
    'Use the eRawanna (dispatch record) or transit pass number in the department search.',
  ),
  source(
    raj,
    'permit',
    'Royalty-paid minerals',
    mines,
    'https://mines.rajasthan.gov.in/dmgcms/link_to_external_file/03012022.pdf#page=2',
    'The January 2022 amendment addresses e-Transit Passes under rule 92. Confirm later amendments and the applicable document with the mining engineer.',
  ),
  source(
    raj,
    'report',
    'State grievance channel',
    'Government of Rajasthan',
    'https://sampark.rajasthan.gov.in/',
    'Use Rajasthan Sampark for a grievance. Identify the dispatch district and mining department.',
  ),
  ...['Ajmer', 'Dausa'].map((d) =>
    source(
      raj,
      'office',
      'Mining directory',
      mines,
      contact,
      d === 'Ajmer'
        ? 'Look for ME Ajmer (Mining Engineer). Confirm the site falls within that office’s area.'
        : 'Look for AME Dausa (Assistant Mining Engineer). Confirm the site falls within that office’s area.',
      d,
    ),
  ),
];
