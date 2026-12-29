import { describe, expect, it } from 'vitest';
import {
  buildExportBundle,
  compareStatusSources,
  deriveReviewQueue,
  evaluateRecord,
  filterRecords,
  groupTimeline,
  ingestVersions,
  isReferenceStale,
  safeOfficialUrl,
  validateDependency,
  validateAuditEntry,
  validateRestorationRecord,
} from './model.js';

const record = (overrides = {}) => ({
  id: 'notice-001', scopeId: 'incident-a', seriesId: 'series-a', version: 1, supersedesId: null,
  jurisdiction: { country: 'IN', state: 'Karnataka', district: 'Mysuru', ward: 'Ward 2' },
  serviceId: 'water', status: 'disrupted', recordType: 'official-notice',
  authority: { name: 'District service office' },
  source: { title: 'Public notice', url: 'https://mysore.nic.in/notices/restoration', publishedAt: '2026-12-27', effectiveAt: '2026-12-27', lastVerifiedAt: '2026-12-28' },
  ...overrides,
});

describe('emergency restoration data contracts', () => {
  it('accepts source-linked records but keeps their review state unverified', () => {
    const result = validateRestorationRecord(record());
    expect(result.valid).toBe(true);
    expect(result.record.reviewState).toBe('unverified');
  });

  it('rejects non-government, insecure, credential-bearing and query-string source links', () => {
    expect(safeOfficialUrl('http://mysore.nic.in/notice')).toBe('');
    expect(safeOfficialUrl('https://user:pass@mysore.nic.in/notice')).toBe('');
    expect(safeOfficialUrl('https://mysore.nic.in/notice?account=123')).toBe('');
    expect(safeOfficialUrl('https://fake-gov.in.example.org/notice')).toBe('');
  });

  it('redacts sensitive values from title, authority, locality and exportable user fields', () => {
    const result = validateRestorationRecord(record({
      authority: { name: 'Office phone 9876543210' },
      source: { ...record().source, title: 'Notice for test@example.org' },
      jurisdiction: { country: 'IN', state: 'Karnataka', district: 'Mysuru', ward: 'Aadhaar 1234 5678 9012' },
    }));
    expect(result.valid).toBe(true);
    expect(result.record.authority.name).not.toContain('9876543210');
    expect(result.record.source.title).not.toContain('test@example.org');
    expect(result.record.jurisdiction.ward).not.toContain('1234 5678 9012');
  });

  it('keeps state and district boundaries separate in filters and timelines', () => {
    const otherDistrict = validateRestorationRecord(record({
      id: 'notice-002', scopeId: 'incident-a',
      jurisdiction: { country: 'IN', state: 'Karnataka', district: 'Bengaluru', ward: null },
    })).record;
    const otherState = validateRestorationRecord(record({
      id: 'notice-003', scopeId: 'incident-a',
      jurisdiction: { country: 'IN', state: 'Kerala', district: 'Kozhikode', ward: null },
    })).record;
    const first = validateRestorationRecord(record()).record;
    expect(filterRecords([first, otherDistrict, otherState], { state: 'Karnataka', district: 'Mysuru' })).toEqual([first]);
    expect(groupTimeline([first, otherDistrict, otherState])).toHaveLength(3);
  });

  it('appends versions without replacing earlier records and rejects gaps or conflicting duplicate IDs', () => {
    const firstImport = ingestVersions([], [record()]);
    const second = record({ id: 'notice-001-v2', version: 2, supersedesId: 'notice-001', status: 'limited', source: { ...record().source, publishedAt: '2026-12-28', effectiveAt: '2026-12-28' } });
    const appended = ingestVersions(firstImport.records, [second]);
    expect(appended.records).toHaveLength(2);
    expect(appended.records[0].status).toBe('disrupted');
    expect(ingestVersions(firstImport.records, [record()]).ignoredDuplicates).toEqual(['notice-001']);
    expect(ingestVersions(firstImport.records, [record({ status: 'limited' })]).errors[0].errors[0]).toContain('different content');
    expect(ingestVersions(firstImport.records, [record({ id: 'notice-v3', version: 3, supersedesId: 'notice-001' })]).errors).toHaveLength(1);
  });

  it('flags stale source dates and does not turn an unverified report into confirmed restoration', () => {
    const stale = validateRestorationRecord(record({ source: { ...record().source, lastVerifiedAt: '2026-12-25' } })).record;
    expect(evaluateRecord(stale, '2026-12-28').stale).toBe(true);
    const queue = deriveReviewQueue([stale], [], '2026-12-28');
    expect(queue[0].reasons).toContain('not editorially reviewed');
    expect(queue[0].reasons).toContain('stale or missing freshness date');
  });

  it('requires dependency links to stay inside an existing jurisdiction and marks unsourced links as hypotheses', () => {
    const current = validateRestorationRecord(record()).record;
    const result = validateDependency({ id: 'dependency-01', scopeId: 'incident-a', jurisdiction: { state: 'Karnataka', district: 'Mysuru' }, fromServiceId: 'power', toServiceId: 'water', relationshipType: 'working-hypothesis' }, [current]);
    expect(result.valid).toBe(true);
    expect(result.dependency.sourceUrl).toBeNull();
    const crossed = validateDependency({ id: 'dependency-02', scopeId: 'incident-a', jurisdiction: { state: 'Kerala', district: 'Mysuru' }, fromServiceId: 'power', toServiceId: 'water', relationshipType: 'working-hypothesis' }, [current]);
    expect(crossed.valid).toBe(false);
    const unsupportedOfficial = validateDependency({ id: 'dependency-03', scopeId: 'incident-a', jurisdiction: { state: 'Karnataka', district: 'Mysuru' }, fromServiceId: 'power', toServiceId: 'water', relationshipType: 'official-source-linked', source: { url: 'https://mysore.nic.in/notice' } }, [current]);
    expect(unsupportedOfficial.valid).toBe(false);
  });

  it('does not treat different services in the same incident group as a source conflict', () => {
    const water = validateRestorationRecord(record()).record;
    const transport = validateRestorationRecord(record({ id: 'notice-transport', serviceId: 'transport', status: 'limited' })).record;
    expect(compareStatusSources([water, transport])).toEqual([]);
  });

  it('keeps the same incident group key independent across state and district scopes', () => {
    const mysuru = validateRestorationRecord(record()).record;
    const bengaluru = validateRestorationRecord(record({ id: 'notice-bengaluru', jurisdiction: { country: 'IN', state: 'Karnataka', district: 'Bengaluru' } })).record;
    const dependency = validateDependency({ id: 'dependency-mysuru', scopeId: 'incident-a', jurisdiction: { state: 'Karnataka', district: 'Mysuru' }, fromServiceId: 'power', toServiceId: 'water', relationshipType: 'working-hypothesis' }, [mysuru, bengaluru]);
    expect(dependency.valid).toBe(true);
  });

  it('includes provenance and guardrail methodology in exports', () => {
    const result = validateRestorationRecord(record()).record;
    const bundle = buildExportBundle({ records: [result], dependencies: [], observations: [] }, '2026-12-28T12:00:00.000Z');
    expect(bundle.records[0].source.url).toBe('https://mysore.nic.in/notices/restoration');
    expect(bundle.methodology.statusesAreSourceReportedOnly).toBe(true);
    expect(bundle.methodology.dependencyRule).toContain('do not predict');
    expect(bundle.reviewQueue).toHaveLength(1);
    expect(validateAuditEntry({ action: 'version-added-unverified', recordId: 'notice-001', at: '2026-12-28T12:00:00.000Z' }).valid).toBe(true);
    expect(validateAuditEntry({ action: 'publish-to-public', recordId: 'notice-001', at: '2026-12-28T12:00:00.000Z' }).valid).toBe(false);
  });

  it('marks stale reference-directory checks and filters notice dates inclusively', () => {
    const current = validateRestorationRecord(record()).record;
    expect(isReferenceStale('2026-12-28', '2026-12-28')).toBe(false);
    expect(isReferenceStale('2026-11-27', '2026-12-28')).toBe(true);
    expect(filterRecords([current], { fromDate: '2026-12-27', toDate: '2026-12-27' })).toEqual([current]);
  });
});
