// Dates describe the cited page, never a presumed ownership transfer.
const checked = '2026-12-26T05:43:32Z';
export const evidence = [
  {
    id: 'portal-edistrict-delhi', version: 1, jurisdiction: 'Delhi', checked,
    issuer: 'Government of NCT of Delhi', title: 'eDistrict directory entry',
    citation: 'https://delhi.gov.in/node/7473', effective: '2025-02-24',
    destination: 'https://edistrict.delhi.gov.in/', status: 'verified',
    note: 'The directory links to the Delhi government host. Compare the destination with the later Revenue listing.',
  },
  {
    id: 'portal-edistrict-delhi', version: 2, jurisdiction: 'Delhi', checked,
    issuer: 'Revenue Department, GNCTD', title: 'Find Sub-Division-District',
    citation: 'https://revenue.delhi.gov.in/revenue/find-sub-division-district', effective: '2026-12-18',
    destination: 'https://edistrict.delhigovt.nic.in/', status: 'conflicting',
    note: 'The Revenue listing points to the older address. Its availability is unconfirmed. Different addresses alone cannot establish a transfer.',
  },
  {
    id: 'portal-edistrict-delhi', version: 3, jurisdiction: 'Delhi', checked,
    issuer: 'Delhi e-Governance Society, Information Technology Department', title: 'e-District Delhi · ownership footer',
    citation: 'https://edistrict.delhi.gov.in/', effective: '2026-12-24',
    destination: 'https://edistrict.delhi.gov.in/', status: 'conflicting',
    note: 'The content owner differs from the department listing the service. Ask Delhi authorities to confirm their respective roles.',
  },
  {
    id: 'portal-cpgrams', version: 1, jurisdiction: 'All India', checked,
    issuer: 'Department of Administrative Reforms & Public Grievances', title: 'CPGRAMS · ownership footer',
    citation: 'https://pgportal.gov.in/', effective: '2026-12-24',
    destination: 'https://pgportal.gov.in/', status: 'verified',
    note: 'The footer identifies DARPG as content owner and NIC as host. Hosting alone does not establish ownership.',
  },
];
