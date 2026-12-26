import { describe, expect, it } from 'vitest';
import { INITIAL_RECORDS, SAMPLE_INGESTION_FEEDS } from './dataset.js';
import {
  adaptCentralArchivesFeed,
  adaptDepartmentalScheduleRow,
  adaptStateGazetteNoticeFeed,
  applyVersionedRecordUpdate,
  assessSourceHealth,
  detectDuplicates,
  ingestRecordsBatch,
  sha256Hex,
  validateEntityRecord,
} from './ingestion.js';
import { DATA_LAYERS, HEALTH_STATUSES, SCHEMA_VERSION, createProvenance } from './schemas.js';

describe('ingestion adapters, version immutability, deduplication & source health (#5597)', () => {
  it('computes standard FIPS 180-4 SHA-256 digests cleanly', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('validates all seeded dataset records with zero duplicates', () => {
    INITIAL_RECORDS.forEach((rec) => {
      const check = validateEntityRecord(rec);
      expect(check.errors, `Record ${rec.id} errors`).toEqual([]);
      expect(check.ok).toBe(true);
    });
    expect(detectDuplicates(INITIAL_RECORDS).hasDuplicates).toBe(false);
  });

  it('normalizes central archives, state gazette, and departmental rows while keeping unknown schedules unguessed', () => {
    const central = adaptCentralArchivesFeed(SAMPLE_INGESTION_FEEDS.centralArchivesFeed);
    expect(central.validation.ok).toBe(true);
    expect(central.record.scheduleStatus).toBe('known');
    expect(central.record.provenance.checksum).toMatch(/^[a-f0-9]{64}$/);

    const gazette = adaptStateGazetteNoticeFeed(SAMPLE_INGESTION_FEEDS.stateGazetteNoticeFeed);
    expect(gazette.validation.ok).toBe(true);
    expect(gazette.record.disposalStage).toBe('proposed');
    expect(gazette.record.completedDate).toBeNull();

    const deptRow = adaptDepartmentalScheduleRow(SAMPLE_INGESTION_FEEDS.departmentalScheduleRow);
    expect(deptRow.validation.ok).toBe(true);
    expect(deptRow.record.scheduleStatus).toBe('unknown');
    expect(deptRow.record.retentionScheduleId).toBeNull();
  });

  it('enforces distinct proposed vs completed disposal validation rules', () => {
    const badProposed = {
      id: 'dn-bad-prop',
      schemaVersion: SCHEMA_VERSION,
      entityType: 'destruction_notice',
      dataLayer: DATA_LAYERS.OFFICIAL,
      isOfficialSource: true,
      noticeNumber: 'TEST/1',
      title: 'Bad Proposed Notice',
      jurisdictionId: 'jur-in-central',
      authorityId: 'auth-darpg',
      recordClassIds: ['rc-darpg-establishment'],
      disposalStage: 'proposed',
      completedDate: '2026-12-01',
      provenance: createProvenance({
        sourceName: 'DARPG',
        sourceUrl: 'https://darpg.gov.in/test',
        publishedAt: '2026-12-01',
        retrievedAt: '2026-12-02',
        lastVerifiedDate: '2026-12-02',
        documentVersion: '1.0.0',
      }),
    };
    const check = validateEntityRecord(badProposed);
    expect(check.ok).toBe(false);
    expect(check.errors.join(' ')).toMatch(/cannot record completedDate/i);
  });

  it('enforces immutable version history and rejects same-version mutation or date regression', () => {
    const existing = INITIAL_RECORDS.find((r) => r.id === 'sched-darpg-catc');
    const mutatedSameVersion = {
      ...existing,
      retentionYears: 99,
    };
    const sameVerFail = applyVersionedRecordUpdate(existing, mutatedSameVersion);
    expect(sameVerFail.ok).toBe(false);
    expect(sameVerFail.action).toBe('immutable_version_conflict');

    const regressiveDate = {
      ...existing,
      effectiveFrom: '2015-01-01',
      provenance: { ...existing.provenance, documentVersion: '2.2.0' },
    };
    const dateFail = applyVersionedRecordUpdate(existing, regressiveDate);
    expect(dateFail.ok).toBe(false);
    expect(dateFail.action).toBe('effective_date_regression');

    const validNext = adaptCentralArchivesFeed(SAMPLE_INGESTION_FEEDS.centralArchivesFeed).record;
    const upgraded = applyVersionedRecordUpdate(existing, validNext, {
      timestamp: '2026-12-20T09:00:00Z',
    });
    expect(upgraded.ok).toBe(true);
    expect(upgraded.action).toBe('version_superseded');
    expect(upgraded.record.versionHistory.length).toBe(existing.versionHistory.length + 1);
    const latestArchived =
      upgraded.record.versionHistory[upgraded.record.versionHistory.length - 1];
    expect(latestArchived.superseded).toBe(true);
    expect(latestArchived.supersededBy).toBe('2.2.0');
  });

  it('deduplicates identical re-ingested batches cleanly', () => {
    const adapted = adaptStateGazetteNoticeFeed(SAMPLE_INGESTION_FEEDS.stateGazetteNoticeFeed).record;
    const firstPass = ingestRecordsBatch(INITIAL_RECORDS, [adapted]);
    expect(firstPass.summary.inserted).toBe(1);

    const secondPass = ingestRecordsBatch(firstPass.records, [adapted]);
    expect(secondPass.summary.deduplicated).toBe(1);
    expect(secondPass.summary.inserted).toBe(0);
  });

  it('detects stale (>180 days), conflicting, unavailable, and missing/unknown records', () => {
    const health = assessSourceHealth(INITIAL_RECORDS, { asOf: '2026-12-25T12:00:00Z' });
    expect(health.healthById['auth-tn-dme'].status).toBe(HEALTH_STATUSES.STALE);
    expect(health.healthById['sched-rj-school-tc'].status).toBe(HEALTH_STATUSES.STALE);
    expect(health.healthById['auth-tn-dme'].ageDays).toBeGreaterThan(180);
    expect(health.healthById['sched-tn-health-opd-mlc'].status).toBe(HEALTH_STATUSES.UNAVAILABLE);
    expect(health.healthById['sched-bbmp-tax-30yr'].status).toBe(HEALTH_STATUSES.CONFLICTING);
    expect(health.healthById['sched-bbmp-tax-perm'].status).toBe(HEALTH_STATUSES.CONFLICTING);
    expect(health.healthById['rc-pmc-sanitation-logs'].status).toBe(
      HEALTH_STATUSES.MISSING_PROVENANCE
    );
    expect(health.conflicts.length).toBe(1);
  });
});
