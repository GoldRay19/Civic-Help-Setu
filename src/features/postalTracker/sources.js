function reference(
  scope,
  path,
  title,
  summary,
  note,
  published = null,
  effective = null,
) {
  return {
    id: 'india-post-' + scope,
    scope,
    versions: [
      {
        version: 1,
        authority: 'Department of Posts · Ministry of Communications',
        title,
        url: 'https://www.indiapost.gov.in' + path,
        published,
        effective,
        checked: '2026-12-27T11:55:55Z',
        status: 'verified',
        summary,
        reviewer: 'Editorial review',
        note,
      },
    ],
  };
}
export default [
  reference(
    'tracking',
    '/',
    'India Post · Track and Trace',
    'Use the tracking tool on India Post with your receipt. Keep the reference on the official site.',
    'A missing scan alone cannot confirm loss.',
  ),
  reference(
    'rules',
    '/documents/documents/actsandpolicies/PORegulationAct2024.pdf#page=130',
    'Post Office Regulations, 2024 · regulations 75–77',
    'The published domestic complaint window for non-receipt starts after 15 days and ends 60 days from booking. For damage or missing contents, complain within two days of receipt. The regulations separately set a 60-day claim limit from posting. For a loss claim the sender or addressee can present proof of booking with a written request.',
    'Check the current product rules and any amendments with the office. These periods describe the cited edition.',
    '2024-12-16',
    '2024-12-16',
  ),
  reference(
    'complaint',
    '/grievance-redressal/file-a-complaint',
    'File a complaint with India Post',
    'Open the official complaint page to report the issue. Save the acknowledgement privately.',
    'Confirm how to submit a separate compensation request.',
  ),
  reference(
    'office',
    '/grievance-redressal/guidelines',
    'Complaint registration guidelines',
    'For local assistance, contact the postmaster or person in charge where the transaction took place. Use the guidelines for divisional follow-up.',
    'Check the relevant postal division before escalating.',
  ),
];
