import { describe, expect, it } from 'vitest';
import { REFERENCE_AUDIT_DATE, createInitialDataset } from './catalog.js';
import {
  buildDemoIngestionBatch,
  detectOfficialConflicts,
  evaluateRecordHealth,
  ingestBatch,
  runSourceHealthChecks,
  validateRecord,
} from './ingestion.js';

describe('stateSchemeHelplineDirectory ingestion & source health (#5642)', () => {
  it('validates all seed records across all 6 entity types without errors', () => {
    const ds = createInitialDataset();
    const allRecords = [
      ...ds.authorities,
      ...ds.locations,
      ...ds.projects,
      ...ds.documents,
      ...ds.services,
      ...ds.statuses,
    ];
    allRecords.forEach((rec) => {
      const res = validateRecord(rec, { referenceDate: REFERENCE_AUDIT_DATE });
      expect(res.valid, `Record ${rec.id} failed: ${res.errors.join('; ')}`).toBe(true);
    });
  });

  it('rejects crowd-sourced numbers in official layer, bad domains, inverted timestamps, and PII keys', () => {
    const base = createInitialDataset().services[1];

    const crowd = validateRecord({ ...base, isCrowdSourced: true });
    expect(crowd.valid).toBe(false);
    expect(crowd.errors.join(' ')).toContain('Crowd-sourced');

    const badUrl = validateRecord({
      ...base,
      provenance: { ...base.provenance, sourceUrl: 'https://random-blog.example.com' },
    });
    expect(badUrl.valid).toBe(false);
    expect(badUrl.errors.join(' ')).toContain('.gov.in/.nic.in');

    const inverted = validateRecord({
      ...base,
      provenance: {
        ...base.provenance,
        publishedAt: '2026-12-15',
        retrievedAt: '2026-12-01T00:00:00Z',
      },
    });
    expect(inverted.valid).toBe(false);
    expect(inverted.errors.join(' ')).toContain('retrievedAt');

    const withPii = validateRecord({ ...base, callerNumber: '9876543210' });
    expect(withPii.valid).toBe(false);
    expect(withPii.errors.join(' ')).toContain('callerNumber');

    const withCert = validateRecord({ ...base, complianceCertificate: 'ISO-999' });
    expect(withCert.valid).toBe(false);
    expect(withCert.errors.join(' ')).toContain('out-of-scope');
  });

  it('detects active official conflicts across the seed catalog', () => {
    const ds = createInitialDataset();
    const conflicts = detectOfficialConflicts(ds.services, ds.documents);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    const tnConflict = conflicts.find((c) => c.logicalSeriesId === 'series-tn-scholarship');
    expect(tnConflict).toBeDefined();
    expect(tnConflict.conflictType).toBe('different_active_numbers');
    expect(tnConflict.severity).toBe('high');
  });

  it('classifies healthy, warning, stale, conflicting, unavailable, and missing_provenance accurately', () => {
    const ds = createInitialDataset();
    const report = runSourceHealthChecks(ds, REFERENCE_AUDIT_DATE);
    expect(report.byServiceId.get('svc-mh-agri-v2-active').state).toBe('healthy');
    expect(report.byServiceId.get('svc-gj-skill-warn').state).toBe('warning');
    expect(report.byServiceId.get('svc-up-pds-stale').state).toBe('stale');
    expect(report.byServiceId.get('svc-tn-schol-a').state).toBe('conflicting');
    expect(report.byServiceId.get('svc-gj-labour-unavail').state).toBe('unavailable');

    const missingProv = evaluateRecordHealth(
      { id: 'x', dataLayer: 'official', provenance: { sourceName: 'X' } },
      { referenceDate: REFERENCE_AUDIT_DATE },
    );
    expect(missingProv.state).toBe('missing_provenance');
  });

  it('deduplicates exact copies, rejects invalid incoming records, and archives previous versions', () => {
    const ds = createInitialDataset();
    const batch = buildDemoIngestionBatch();
    const res = ingestBatch(ds.services, batch, { referenceDate: REFERENCE_AUDIT_DATE });

    expect(res.summary.totalIncoming).toBe(3);
    expect(res.summary.duplicateCount).toBe(1);
    expect(res.summary.rejectedCount).toBe(1);
    expect(res.summary.archivedUpdateCount).toBe(1);
    expect(res.rejected[0].id).toBe('svc-crowd-rejected');

    const updatedUp = res.records.find((r) => r.id === 'svc-up-pds-stale');
    expect(updatedUp.provenance.documentVersion).toBe('1.2.0');
    expect(updatedUp.archivedHistory).toHaveLength(1);
    expect(updatedUp.archivedHistory[0].version).toBe('1.1.0');
  });
});
