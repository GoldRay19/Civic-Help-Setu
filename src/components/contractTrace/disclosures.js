import { seed } from './trace';

const road = seed.find(row => row.id === 'nhai-2025-row-1');
export const catalogue = [
  {
    id: 'dmrc-mundka', version: 1, project: 'Mundka staff quarters',
    jurisdiction: 'Delhi', agency: 'Delhi Metro Rail Corporation (DMRC)',
    issuer: 'Comptroller and Auditor General of India', title: 'Union audit report 12 of 2024 · section 7.1',
    url: 'https://cag.gov.in/uploads/download_audit_report/2024/Final-Report-No.12-English%2805.11.2024%29-signed-067615b308aac13.57331340.pdf#page=107',
    date: '2024-12-16', dateType: 'Tabled in Parliament',
    checked: '2026-12-26T05:11:30Z', status: 'verified',
    review: 'Initial audit extract. The original certificate and later amendments have not been independently checked.',
    events: [
      { kind: 'award', date: '2009-08-28', text: 'DMRC awarded the construction work for ₹19.87 crore.' },
      { kind: 'completion', date: '2013-02-15', text: 'Completion took effect on this date according to the later certificate.' },
      { kind: 'defects', date: '2014-02', text: 'The audit describes repairs during the defect liability period. Its exact end date is unconfirmed.' },
      { kind: 'security', date: '2014-04-30', text: 'The audit reports release of ₹1.98 crore and questions the timing under clause 4.6.2.2.' },
      { kind: 'completion', date: '2014-06-18', text: 'DMRC issued the completion certificate. The audit separately reports no maintenance certificate under clause 17.3.2.',
        conflict: 'The certificate described good quality while the audit recorded defects. Ask for the inspection record and the agency response.' }
    ]
  },
  {
    id: road.id, project: road.project, version: 1, jurisdiction: road.state,
    agency: road.source.authority, issuer: road.source.authority,
    title: 'NHAI award register · ' + road.source.locator, url: road.source.url,
    date: road.date, dateType: 'Award date · publication date unconfirmed',
    checked: road.source.retrieved, status: 'incomplete',
    review: 'Initial link to the existing award trace. No later document matched here. This does not establish non-performance.',
    events: [{ kind: 'award', date: road.date, text: road.scope }]
  }
];
