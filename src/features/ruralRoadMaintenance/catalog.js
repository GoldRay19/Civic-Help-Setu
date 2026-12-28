// Official publications reviewed on 2026-12-28. The catalogue deliberately includes no invented road segments.
export const authorities = {
  nrida: { id: 'nrida', name: 'National Rural Infrastructure Development Agency', state: 'India', hosts: ['pmgsy.nic.in', 'www.pmgsy.nic.in'] },
};

export const documents = [
  {
    id: 'nrida-pbmc-sop', seriesId: 'nrida-pbmc-sop', version: 1, previous: null, authority: 'nrida',
    kind: 'maintenance-policy', title: 'Standard Operating Procedure for Rural Road Maintenance Performance Based Maintenance Contract',
    url: 'https://www.pmgsy.nic.in/sites/default/files/SOP_PBMC.pdf',
    published: null, effectiveFrom: null, effectiveTo: null,
    retrievedAt: '2026-12-28T00:00:00+05:30', checked: '2026-12-28', checksum: null, availability: 'available',
    summary: 'The national SOP describes performance-based maintenance, road inventory, routine and periodic work, inspections and eMARG records. Confirm the applicable state contract and later circulars.',
    topics: ['contract', 'inspection', 'maintenance', 'road-inventory'],
  },
  {
    id: 'nrida-rural-maintenance-guide-2014', seriesId: 'nrida-rural-maintenance-guide-2014', version: 1, previous: null, authority: 'nrida',
    kind: 'technical-guide', title: 'Guide on Managing Maintenance of Rural Roads in India',
    url: 'https://www.pmgsy.nic.in/sites/default/files/pdf/GMMR_2014.pdf',
    published: null, effectiveFrom: null, effectiveTo: null,
    retrievedAt: '2026-12-28T00:00:00+05:30', checked: '2026-12-28', checksum: null, availability: 'available',
    summary: 'This 2014 guide discusses routine maintenance during a defects liability period and the value of regular inspections. It is historical technical guidance, not proof of a current contract term.',
    topics: ['contract', 'inspection', 'maintenance'],
  },
  {
    id: 'nrida-annual-report-2024-25', seriesId: 'nrida-annual-report-2024-25', version: 1, previous: null, authority: 'nrida',
    kind: 'programme-report', title: 'National Rural Infrastructure Development Agency Annual Report 2024-25',
    url: 'https://pmgsy.nic.in/sites/default/files/annual_report/Annual%20Report%202024-25English.pdf',
    published: null, effectiveFrom: null, effectiveTo: null,
    retrievedAt: '2026-12-28T00:00:00+05:30', checked: '2026-12-28', checksum: null, availability: 'available',
    summary: 'The report describes Meri Sadak as a feedback and complaint channel for PMGSY and non-PMGSY roads and says complaint status can be monitored. It describes 2024-25 programme activity, not a guaranteed response for a new report.',
    topics: ['access-notice', 'reporting'],
  },
];

export const sourceStatus = {
  current: 'Source reviewed',
  stale: 'Source review overdue',
  unknown: 'Verification unavailable',
  future: 'Verification date conflict',
  unavailable: 'Source unavailable',
};

export const roadKinds = ['contract', 'maintenance-schedule', 'inspection', 'access-notice', 'completion'];
export const observationKinds = ['surface', 'drainage', 'seasonal-access', 'closure-notice', 'maintenance-follow-up'];
