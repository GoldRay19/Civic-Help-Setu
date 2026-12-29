export const DASHBOARD_SCHEMA_VERSION = 1;
export const RESTORATION_STALE_AFTER_HOURS = 24;
export const DEFAULT_REFERENCE_DATE = '2026-12-28';

export const SERVICE_TYPES = [
  { id: 'water', label: 'Water supply' },
  { id: 'transport', label: 'Public transport' },
  { id: 'health', label: 'Public health facilities' },
  { id: 'power', label: 'Electricity' },
  { id: 'sanitation', label: 'Sanitation and waste' },
  { id: 'communications', label: 'Public communications' },
  { id: 'local-administration', label: 'Local administration' },
];

export const STATUS_TYPES = [
  { id: 'disrupted', label: 'Disruption reported' },
  { id: 'limited', label: 'Limited service reported' },
  { id: 'restoration-reported', label: 'Restoration reported' },
  { id: 'unknown', label: 'Status unavailable' },
];

export const RECORD_TYPES = [
  { id: 'official-notice', label: 'Official notice reference' },
  { id: 'community-observation', label: 'Community observation' },
];

// These are navigation pointers only. They do not contain incident or service-status claims.
export const SOURCE_DIRECTORY = [
  {
    id: 'sachet-alert-portal',
    title: 'SACHET — National Disaster Alert Portal',
    authority: 'National Disaster Management Authority',
    scope: 'National alert portal; not a district restoration register',
    url: 'https://sachet.ndma.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: DEFAULT_REFERENCE_DATE,
    status: 'reference-only',
  },
  {
    id: 'igod-district-directory',
    title: 'Integrated Government Online Directory — Districts',
    authority: 'National Informatics Centre, Ministry of Electronics and Information Technology',
    scope: 'Directory to locate state and district government websites',
    url: 'https://igod.gov.in/districts',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: DEFAULT_REFERENCE_DATE,
    status: 'reference-only',
  },
];

export const EMPTY_DASHBOARD = {
  schemaVersion: DASHBOARD_SCHEMA_VERSION,
  records: [],
  dependencies: [],
  observations: [],
  audit: [],
};

export const DASHBOARD_DISCLAIMER =
  'This workspace organizes source-linked notices and user-entered observations. It is not a live emergency feed, does not confirm restoration, and is not an official government service. For immediate danger, follow local emergency authority instructions.';
