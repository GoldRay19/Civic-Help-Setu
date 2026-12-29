export default [
  {
    path: 'public-university-ethics-directory',
    title: 'Public University Research Ethics Committee Process & Approval Status Directory',
    summary:
      'Verified directory of public university IEC/IRB/IBSC/IAEC committees, published SOPs, meeting notices, committee registration statuses, and official process contacts with provenance and low-bandwidth mode.',
    load: () =>
      import(
        '../../features/publicUniversityEthicsDirectory/PublicUniversityEthicsDirectory.jsx'
      ),
  },
];
