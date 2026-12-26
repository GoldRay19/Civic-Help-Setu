export const areas = {
  other: 'Other or unconfirmed licensee',
  mh: 'Maharashtra · MSEDCL',
  dl: 'Delhi · Tata Power-DDL',
};
const charter =
  'https://www.tatapower-ddl.com/Editor_UploadedDocuments/Content/Customer_Charter_2025.pdf';
const routes = {
  mh: [
    [
      'Complaint · MSEDCL internal redressal',
      'Register the billing issue with MSEDCL and keep the acknowledgement.',
      'https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en-US',
    ],
    [
      'Meter test · Maharashtra Supply Code 2021, section 15.5',
      'Request an accuracy test from the licensee. Confirm the approved testing charges and request a written result.',
      'https://www.mahadiscom.in/consumer/wp-content/uploads/2025/06/Supply-Code-Regulations-2021-English.pdf#page=36',
    ],
    [
      'Consumer Grievance Redressal Forum · MSEDCL',
      'Check the forum filing requirements for an unresolved complaint.',
      'https://mcp.mahadiscom.in/CGRF/cgrf?uiActionName=getCreateGrievance',
    ],
    [
      'Electricity Ombudsman · MERC regulations 2020',
      'Check the representation process, applicable office and time limit after the forum stage.',
      'https://merc.gov.in/wp-content/uploads/2022/07/CGRF-EO-Regulations-2020-English.pdf#page=25',
    ],
  ],
  dl: [
    [
      'Complaint · Tata Power-DDL customer charter 2025',
      'Use the complaint section or your district customer care centre and retain the reference.',
      charter + '#page=4',
    ],
    [
      'Meter testing · Tata Power-DDL customer charter 2025',
      'Ask customer care to register a meter testing request. Confirm the latest fee and procedure.',
      charter + '#page=3',
    ],
    [
      'Consumer forum and Electricity Ombudsman · DERC directory, April 2026',
      'Find the Tata Power-DDL grievance forum entry. For further review check the Electricity Ombudsman entry and current filing conditions.',
      'https://www.derc.gov.in/sites/default/files/CGRF%26EO_TELEPHONE_LIST%20%282%29%202026.pdf#page=1',
    ],
  ],
};
export function sources(area, today) {
  return (routes[area] || []).map(([title, tip, url]) => {
    const checked = '2026-12-25';
    const age = (Date.parse(today) - Date.parse(checked)) / 86400000;
    const status =
      !Number.isFinite(age) || age < 0
        ? 'Unverified date'
        : age >= 90
          ? 'Stale · recheck with issuer'
          : 'Source checked';
    return {
      title,
      tip,
      url,
      citation: [areas[area], title, url, 'Verified ' + checked, status].join(' · '),
    };
  });
}
