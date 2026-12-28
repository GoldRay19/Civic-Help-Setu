/**
 * Dedicated edge-case test fixtures required by Issue #5234:
 *  - stale sources
 *  - conflicting sources
 *  - duplicate records
 *  - missing fields
 *  - invalid uploads
 *  - cross-jurisdiction cases
 *  - date edge cases
 */

import { AUTHORITY_TIERS, KNOWLEDGE_LAYERS, RECORD_STATUSES, RECORD_TYPES } from '../constants.js';

export const STALE_SOURCE_FIXTURE = Object.freeze({
  id: 'fix-stale-001',
  version: 1,
  facilityId: 'fac-tn-gcc-perungudi',
  title: 'Stale Leachate Inspection Summary',
  recordType: RECORD_TYPES.CORRECTIVE_ACTION,
  status: RECORD_STATUSES.STALE,
  knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
  verifiedOfficial: true,
  jurisdiction: { state: 'Tamil Nadu', ulbName: 'Greater Chennai Corporation', locality: 'Perungudi' },
  responsibleAuthority: { name: 'TNPCB', tier: AUTHORITY_TIERS.SPCB_PCC },
  sourceUrl: 'https://tnpcb.gov.in/swm-directions',
  publicationDate: '2026-01-15',
  lastVerifiedDate: '2026-02-01',
  reportingPeriod: '2026-Q1',
  summary: 'Record verified > 300 days prior to December 2026.',
});

export const CONFLICTING_SOURCES_FIXTURE = Object.freeze([
  {
    id: 'fix-conflict-ulb',
    version: 1,
    facilityId: 'fac-ka-bbmp-bommanahalli',
    title: 'ULB Disclosed MRF Capacity (220 TPD)',
    recordType: RECORD_TYPES.CAPACITY_DISCLOSURE,
    status: RECORD_STATUSES.CONFLICTING,
    knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
    verifiedOfficial: true,
    hasConflict: true,
    jurisdiction: { state: 'Karnataka', ulbName: 'BBMP', locality: 'Bommanahalli' },
    responsibleAuthority: { name: 'BBMP SWM', tier: AUTHORITY_TIERS.MUNICIPAL_ULB },
    sourceUrl: 'https://bbmp.gov.in/swm-disclosures',
    publicationDate: '2026-12-01',
    lastVerifiedDate: '2026-12-19',
    reportingPeriod: '2026-11',
    metrics: [{ id: 'c1', metric: 'Design Capacity', valueKind: 'planned', value: 220, unit: 'TPD', reportingPeriod: '2026-11' }],
  },
  {
    id: 'fix-conflict-spcb',
    version: 1,
    facilityId: 'fac-ka-bbmp-bommanahalli',
    title: 'SPCB Form II Authorized Capacity (180 TPD)',
    recordType: RECORD_TYPES.OPERATING_NOTICE,
    status: RECORD_STATUSES.CONFLICTING,
    knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
    verifiedOfficial: true,
    hasConflict: true,
    jurisdiction: { state: 'Karnataka', ulbName: 'BBMP', locality: 'Bommanahalli' },
    responsibleAuthority: { name: 'KSPCB', tier: AUTHORITY_TIERS.SPCB_PCC },
    sourceUrl: 'https://kspcb.karnataka.gov.in/solid-waste-management',
    publicationDate: '2025-11-10',
    lastVerifiedDate: '2026-12-19',
    reportingPeriod: '2026-11',
    metrics: [{ id: 'c2', metric: 'Authorized Capacity', valueKind: 'planned', value: 180, unit: 'TPD', reportingPeriod: '2026-11' }],
  },
]);

export const DUPLICATE_RECORDS_FIXTURE = Object.freeze([
  {
    id: 'fix-dup-01',
    version: 1,
    facilityId: 'fac-mh-pmc-hadapsar',
    title: 'Hadapsar Nov 2026 Return',
    recordType: RECORD_TYPES.CAPACITY_DISCLOSURE,
    status: RECORD_STATUSES.VERIFIED,
    knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
    jurisdiction: { state: 'Maharashtra', ulbName: 'Pune Municipal Corporation' },
    responsibleAuthority: { name: 'PMC', tier: AUTHORITY_TIERS.MUNICIPAL_ULB },
    sourceUrl: 'https://www.pmc.gov.in/en/solid-waste-management',
    publicationDate: '2026-12-08',
    lastVerifiedDate: '2026-12-20',
    reportingPeriod: '2026-11',
  },
  {
    id: 'fix-dup-01',
    version: 1,
    facilityId: 'fac-mh-pmc-hadapsar',
    title: 'Hadapsar Nov 2026 Return (Duplicate)',
    recordType: RECORD_TYPES.CAPACITY_DISCLOSURE,
    status: RECORD_STATUSES.VERIFIED,
    knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
    jurisdiction: { state: 'Maharashtra', ulbName: 'Pune Municipal Corporation' },
    responsibleAuthority: { name: 'PMC', tier: AUTHORITY_TIERS.MUNICIPAL_ULB },
    sourceUrl: 'https://www.pmc.gov.in/en/solid-waste-management',
    publicationDate: '2026-12-08',
    lastVerifiedDate: '2026-12-20',
    reportingPeriod: '2026-11',
  },
]);

export const MISSING_FIELDS_FIXTURE = Object.freeze({
  id: 'fix-missing-001',
  version: 1,
  facilityId: '',
  title: 'Incomplete Record Missing URL, Jurisdiction, and Verification Date',
  recordType: RECORD_TYPES.CAPACITY_DISCLOSURE,
  status: RECORD_STATUSES.MISSING_DISCLOSURE,
  knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
  jurisdiction: {},
  responsibleAuthority: {},
  sourceUrl: '',
  publicationDate: '',
  lastVerifiedDate: '',
});

export const INVALID_UPLOADS_FIXTURE = Object.freeze({
  svgScript: { name: 'facility-map.svg', type: 'image/svg+xml', size: 1200 },
  htmlPayload: { name: 'report.html', type: 'text/html', size: 800 },
  executable: { name: 'installer.exe', type: 'application/octet-stream', size: 4096 },
  oversizedPdf: { name: 'huge-audit.pdf', type: 'application/pdf', size: 6 * 1024 * 1024, bytesPrefix: [0x25, 0x50, 0x44, 0x46] },
  emptyFile: { name: 'empty.pdf', type: 'application/pdf', size: 0 },
  badMagicBytes: { name: 'spoofed.pdf', type: 'application/pdf', size: 1024, bytesPrefix: [0x3c, 0x73, 0x63, 0x72] },
  extensionMismatch: { name: 'photo.png', type: 'image/jpeg', size: 2048, bytesPrefix: [0xff, 0xd8, 0xff] },
  piiInFilename: { name: 'aadhaar_554433221100_photo.jpg', type: 'image/jpeg', size: 2048, bytesPrefix: [0xff, 0xd8, 0xff] },
});

export const CROSS_JURISDICTION_FIXTURES = Object.freeze([
  {
    id: 'fix-xjur-ulb-mh',
    facilityId: 'fac-mh-pmc-hadapsar',
    jurisdiction: { state: 'Maharashtra', district: 'Pune', ulbName: 'Pune Municipal Corporation' },
    authorityTier: AUTHORITY_TIERS.MUNICIPAL_ULB,
  },
  {
    id: 'fix-xjur-spcb-ka',
    facilityId: 'fac-ka-bbmp-bommanahalli',
    jurisdiction: { state: 'Karnataka', district: 'Bengaluru Urban', ulbName: 'BBMP' },
    authorityTier: AUTHORITY_TIERS.SPCB_PCC,
  },
  {
    id: 'fix-xjur-ngt-tn',
    facilityId: 'fac-tn-gcc-perungudi',
    jurisdiction: { state: 'Tamil Nadu', district: 'Chennai', ulbName: 'Greater Chennai Corporation' },
    authorityTier: AUTHORITY_TIERS.TRIBUNAL_COURT,
  },
]);

export const DATE_EDGE_CASE_FIXTURES = Object.freeze({
  leapYearFeb: '2024-02',
  nonLeapFeb: '2026-02',
  invalidFeb30: '2026-02-30',
  invalidMonth13: '2026-13-01',
  reversedVerification: {
    id: 'fix-date-reversed',
    version: 1,
    facilityId: 'fac-mh-pmc-hadapsar',
    recordType: RECORD_TYPES.OPERATING_NOTICE,
    status: RECORD_STATUSES.CONFLICTING,
    knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL,
    jurisdiction: { state: 'Maharashtra', ulbName: 'PMC' },
    responsibleAuthority: { name: 'MPCB', tier: AUTHORITY_TIERS.SPCB_PCC },
    sourceUrl: 'https://mpcb.gov.in/',
    publicationDate: '2026-12-15',
    lastVerifiedDate: '2026-12-01',
  },
});
