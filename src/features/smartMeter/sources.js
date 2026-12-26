export const areas = {
  other: 'Other or unconfirmed licensee',
  mh: 'Maharashtra · MSEDCL',
  dl: 'Delhi · Tata Power-DDL',
};

const reviewedOn = '2026-12-26';
const source = (record) => ({
  publicationDate: null,
  effectiveDate: null,
  sourceAsOf: null,
  ...record,
  lastVerified: reviewedOn,
});

const routes = {
  mh: [
    source({
      id: 'msedcl-complaint-centre',
      title: 'MSEDCL · internal complaint registration',
      issuingAuthority: 'Maharashtra State Electricity Distribution Company Limited (MSEDCL)',
      jurisdiction: 'Maharashtra · MSEDCL supply area',
      recordType: 'Official service channel',
      version: 'Internal Complaint Redressal System · checked 2026-12-26',
      url: 'https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en-US',
      reviewAfterDays: 30,
      tip: 'Register a billing or meter concern with MSEDCL and keep its docket. The external provider portal may ask for its own account details or OTP; this worksheet does not collect them.',
    }),
    source({
      id: 'merc-supply-code-meter-test',
      title: 'MERC · Electricity Supply Code and Standards of Performance Regulations, 2021 · regulation 15.6',
      issuingAuthority: 'Maharashtra Electricity Regulatory Commission (MERC)',
      jurisdiction: 'Maharashtra · distribution licensees and consumers',
      recordType: 'Binding regulation',
      version: '2021 Supply Code · regulation 15.6; confirm later amendments and current schedule of charges',
      url: 'https://merc.gov.in/wp-content/uploads/2022/07/Supply-Code-Regulations-2021-English.pdf#page=36',
      reviewAfterDays: 90,
      tip: 'The code describes a consumer-requested meter accuracy test and a written test result. Confirm current charges and procedure with the licensee. This arithmetic worksheet is not a meter test.',
    }),
    source({
      id: 'merc-current-cgrf-regulations',
      title: 'MERC · current regulations for consumer forums and distribution licensees',
      issuingAuthority: 'Maharashtra Electricity Regulatory Commission (MERC)',
      jurisdiction: 'Maharashtra · distribution licensees and consumer forums',
      recordType: 'Official regulations index',
      version: 'Current-regulations index · includes 2024 amendment materials and 2026 notices',
      url: 'https://new.merc.gov.in/regulation_type/current-regulations-cgrf-distribution-licensee-obligation/',
      reviewAfterDays: 90,
      tip: 'Check the current CGRF process and documents for the licensee and area shown on the bill. A billing comparison does not establish an overcharge or guarantee a remedy.',
    }),
    source({
      id: 'msedcl-cgrf-intake',
      title: 'MSEDCL · Consumer Grievance Redressal Forum portal',
      issuingAuthority: 'Maharashtra State Electricity Distribution Company Limited (MSEDCL)',
      jurisdiction: 'Maharashtra · MSEDCL consumer grievance forums',
      recordType: 'Official grievance channel',
      version: 'CGRF online grievance portal · checked 2026-12-26',
      url: 'https://mcp.mahadiscom.in/CGRF/cgrf?uiActionName=getCreateGrievance',
      reviewAfterDays: 30,
      tip: 'The portal may ask for consumer verification or an OTP. This worksheet does not collect credentials; confirm the current filing requirements before using the external service.',
    }),
    source({
      id: 'msedcl-cgrf-addresses-2026',
      title: 'MSEDCL · Consumer Grievance Redressal Forum addresses',
      issuingAuthority: 'Maharashtra State Electricity Distribution Company Limited (MSEDCL)',
      jurisdiction: 'Maharashtra · MSEDCL circle-based consumer grievance forums',
      recordType: 'Official forum directory',
      version: 'English address directory · 4 December 2026',
      publicationDate: '2026-12-04',
      sourceAsOf: '2026-12-04',
      url: 'https://www.mahadiscom.in/wp-content/uploads/2026/12/CGRF-Addresses-English-04.12.2026-3.pdf#page=1',
      reviewAfterDays: 60,
      tip: 'Use the circle mapping in the directory to identify the forum. Confirm the current address and filing method with MSEDCL before sending records.',
    }),
    source({
      id: 'msedcl-ombudsman-forms',
      title: 'MSEDCL · Consumer grievance application forms',
      issuingAuthority: 'Maharashtra State Electricity Distribution Company Limited (MSEDCL)',
      jurisdiction: 'Maharashtra · MSEDCL consumer grievance process',
      recordType: 'Official forms index',
      version: 'Application forms index · Schedule B is the representation form for the Electricity Ombudsman',
      url: 'https://www.mahadiscom.in/en/consumer-grievance-redressalapplication-forms-2/',
      reviewAfterDays: 90,
      tip: 'The page lists a representation form for the Electricity Ombudsman. Check the current MERC jurisdiction notice and requirements before using it.',
    }),
    source({
      id: 'merc-ombudsman-jurisdiction-2026',
      title: 'MERC · Electricity Ombudsman territorial jurisdiction notification',
      issuingAuthority: 'Maharashtra Electricity Regulatory Commission (MERC)',
      jurisdiction: 'Maharashtra · district-based Ombudsman jurisdiction',
      recordType: 'Official notification',
      version: 'Notification MERC/EO/2026/0225 · 27 March 2026',
      publicationDate: '2026-03-27',
      effectiveDate: '2026-03-27',
      url: 'https://merc.gov.in/wp-content/uploads/2022/07/Final-Notification-Approved-27032026.pdf',
      reviewAfterDays: 90,
      tip: 'The notification redefines Mumbai and Nagpur Ombudsman territories and withdraws the earlier Pune appointment letters. Confirm the district mapping in the notice; state selection alone is not enough to route an individual case.',
    }),
  ],
  dl: [
    source({
      id: 'tpddl-customer-charter-complaint',
      title: 'Tata Power-DDL · Customer Charter 2025 · complaint and escalation channels',
      issuingAuthority: 'Tata Power Delhi Distribution Limited (TPDDL)',
      jurisdiction: 'Delhi · TPDDL distribution area in North and North-West Delhi',
      recordType: 'Licensee service guidance',
      version: 'Customer Charter 2025 · complaint section',
      url: 'https://www.tatapower-ddl.com/Editor_UploadedDocuments/Content/Customer_Charter_2025.pdf#page=4',
      reviewAfterDays: 90,
      tip: 'Use the licensee channels for a billing or meter request and keep the complaint reference. Check the charter and current provider page before acting.',
    }),
    source({
      id: 'tpddl-customer-charter-meter-test',
      title: 'Tata Power-DDL · Customer Charter 2025 · metering request guidance',
      issuingAuthority: 'Tata Power Delhi Distribution Limited (TPDDL)',
      jurisdiction: 'Delhi · TPDDL distribution area in North and North-West Delhi',
      recordType: 'Licensee service guidance',
      version: 'Customer Charter 2025 · metering section',
      url: 'https://www.tatapower-ddl.com/Editor_UploadedDocuments/Content/Customer_Charter_2025.pdf#page=3',
      reviewAfterDays: 90,
      tip: 'Ask TPDDL to register a meter-testing request and confirm the current procedure and any applicable charge. The planner does not assess meter accuracy.',
    }),
    source({
      id: 'derc-cgrf-ombudsman-directory-2026',
      title: 'DERC · CGRF and Electricity Ombudsman directory',
      issuingAuthority: 'Delhi Electricity Regulatory Commission (DERC)',
      jurisdiction: 'Delhi · distribution-licensee forum and Ombudsman directory',
      recordType: 'Official directory',
      version: 'Directory data stated as at 1 April 2026 · DERC page issue date 22 April 2026',
      publicationDate: '2026-04-22',
      sourceAsOf: '2026-04-01',
      url: 'https://www.derc.gov.in/sites/default/files/CGRF%26EO_TELEPHONE_LIST%20%282%29%202026.pdf#page=1',
      reviewAfterDays: 90,
      tip: 'Locate the TPDDL CGRF and Electricity Ombudsman entries and confirm that the contact and forum still apply to the account area.',
    }),
  ],
};

function validDate(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

export function sourceState(record, today, broken = false) {
  if (broken) return 'Link reported unavailable · check the issuing authority';
  if (
    !validDate(record.lastVerified) ||
    !validDate(today) ||
    record.lastVerified > today ||
    typeof record.url !== 'string' ||
    !record.url.startsWith('https://') ||
    ['publicationDate', 'effectiveDate', 'sourceAsOf'].some(
      (key) => record[key] !== null && record[key] !== undefined && !validDate(record[key]),
    ) ||
    !record.issuingAuthority ||
    !record.jurisdiction ||
    !record.recordType ||
    !record.version ||
    !Number.isInteger(record.reviewAfterDays) ||
    record.reviewAfterDays < 1
  )
    return 'Unverified · check source metadata';
  const age = (Date.parse(today) - Date.parse(record.lastVerified)) / 86400000;
  return age >= record.reviewAfterDays
    ? 'Stale · recheck with issuing authority'
    : 'Source checked';
}

export function sources(area, today) {
  return (routes[area] || []).map((record) => {
    const status = sourceState(record, today);
    const publication = record.publicationDate || 'not stated';
    const effective = record.effectiveDate || 'not stated';
    const sourceAsOf = record.sourceAsOf || 'not stated';
    return {
      ...record,
      status,
      citation: [
        record.title,
        'Issuing authority: ' + record.issuingAuthority,
        'Jurisdiction: ' + record.jurisdiction,
        'Type: ' + record.recordType,
        'Version: ' + record.version,
        'Publication date: ' + publication,
        'Effective date: ' + effective,
        'Source data as of: ' + sourceAsOf,
        'Last verified: ' + record.lastVerified,
        status,
        record.url,
      ].join(' · '),
    };
  });
}
