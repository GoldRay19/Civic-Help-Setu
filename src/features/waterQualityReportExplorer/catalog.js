export const sourceCatalog = Object.freeze([
  Object.freeze({
    id: 'jjm-wqmis-public-report',
    version: 1,
    state: 'India',
    jurisdiction: 'India',
    availability: 'available',
    source: Object.freeze({
      title: 'JJM Water Quality Management Information System · public reports',
      authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
      url: 'https://ejalshakti.gov.in/WQMIS/Main/report',
      publicationDate: null,
      checked: '2026-12-28',
      scope: 'National portal; state/UT reported water-quality test information',
      note: 'This link opens the official portal. Civic Help Setu does not mirror its records. Confirm the selected report, sample date, sample type and locality on the source page. Ward coverage is unknown unless the report itself names a ward.',
    }),
  }),
  Object.freeze({
    id: 'jjm-wqms-framework-listing',
    version: 1,
    state: 'India',
    jurisdiction: 'India',
    availability: 'available',
    source: Object.freeze({
      title: 'Drinking Water Quality Monitoring & Surveillance Framework · JJM guidelines listing',
      authority: 'Jal Jeevan Mission, Department of Drinking Water and Sanitation',
      url: 'https://jaljeevanmission.gov.in/guidelines?page=1',
      publicationDate: '2022-01-05',
      checked: '2026-12-28',
      scope: 'National programme guidance for rural drinking-water monitoring',
      note: 'The listing identifies the monitoring framework. State and local implementation details may differ; this source is not a ward-level sampling dataset.',
    }),
  }),
  Object.freeze({
    id: 'jjm-wqmis-user-guide',
    version: 1,
    state: 'India',
    jurisdiction: 'India',
    availability: 'available',
    source: Object.freeze({
      title: 'JJM-WQMIS User Guide',
      authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
      url: 'https://ejalshakti.gov.in/WQMIS/Home/DownloadUserManualPDF',
      publicationDate: null,
      checked: '2026-12-28',
      scope: 'National portal workflow reference',
      note: 'The manual describes portal roles and reporting workflows. Its publication date was not confirmed in this explorer.',
    }),
  }),
  Object.freeze({
    id: 'pib-wqmis-public-domain-note',
    version: 1,
    state: 'India',
    jurisdiction: 'India',
    availability: 'available',
    source: Object.freeze({
      title: 'NABL-accredited water quality testing laboratories · PIB release',
      authority: 'Press Information Bureau, Ministry of Jal Shakti',
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2198887&lang=1&reg=3',
      publicationDate: '2025-12-04',
      checked: '2026-12-28',
      scope: 'National public-information notice',
      note: 'The release describes JJM-WQMIS and links to the public reports. Historical figures in the release are not current ward or sample-level results.',
    }),
  }),
]);

export const reportCategories = Object.freeze([
  'Laboratory report',
  'Sample collection record',
  'Corrective notice',
  'Source or service-area record',
]);

export function validateSourceCatalog(rows = sourceCatalog) {
  const ids = new Set();
  const issues = [];
  const authorityHosts = {
    'Department of Drinking Water and Sanitation, Ministry of Jal Shakti': ['ejalshakti.gov.in'],
    'Jal Jeevan Mission, Department of Drinking Water and Sanitation': ['jaljeevanmission.gov.in'],
    'Press Information Bureau, Ministry of Jal Shakti': ['www.pib.gov.in'],
  };
  const calendarDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  for (const record of rows) {
    if (!record || !/^[a-z0-9-]+$/.test(record.id || '') || ids.has(record.id)) {
      issues.push({ id: record?.id || 'unknown', reason: 'Missing or duplicate stable source ID' });
      continue;
    }
    ids.add(record.id);
    try {
      const url = new URL(record.source.url);
      if (url.protocol !== 'https:' || url.username || url.password ||
        !authorityHosts[record.source.authority]?.includes(url.hostname)) throw new Error();
    } catch {
      issues.push({ id: record.id, reason: 'Invalid official source URL or authority' });
    }
    if (!Number.isSafeInteger(record.version) || record.version < 1 || !record.state || !record.jurisdiction ||
      !calendarDate(record.source.checked) || !['available', 'unavailable'].includes(record.availability) ||
      (record.source.publicationDate && (!calendarDate(record.source.publicationDate) || record.source.publicationDate > record.source.checked))) {
      issues.push({ id: record.id, reason: 'Missing version, jurisdiction or source date metadata' });
    }
  }
  return issues;
}
