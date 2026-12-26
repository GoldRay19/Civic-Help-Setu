import { describe, expect, it } from 'vitest';
import {
  auditTraceability,
  computeRecordDedupeKey,
  detectSourceConflicts,
  evaluateRecordHealth,
  ingestRecords,
  isOfficialGovernmentUrl,
  validateRecord,
} from './ingestion.js';
import {
  CATALOG_REFERENCE_DATE,
  LEGACY_V090_SAMPLE,
  OFFICIAL_CATALOG_RECORDS,
} from './catalog.js';
import { createProvenance } from './schemas.js';

describe('library acquisition explorer ingestion and source health', () => {
  it('validates HTTPS official government/library portal URLs', () => {
    expect(isOfficialGovernmentUrl('https://dpl.gov.in/disclosures')).toBe(true);
    expect(isOfficialGovernmentUrl('https://rrrlf.gov.in')).toBe(true);
    expect(isOfficialGovernmentUrl('https://tnpubliclibraries.gov.in')).toBe(true);
    expect(isOfficialGovernmentUrl('https://state.nic.in/lib')).toBe(true);
    expect(isOfficialGovernmentUrl('http://dpl.gov.in')).toBe(false);
    expect(isOfficialGovernmentUrl('https://random-blog.example.com')).toBe(false);
  });

  it('validates every record in the official catalog with 100% traceability', () => {
    const result = ingestRecords(OFFICIAL_CATALOG_RECORDS, {
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(result.rejected).toHaveLength(0);
    expect(result.records.length).toBe(OFFICIAL_CATALOG_RECORDS.length);

    const audit = auditTraceability(result.records);
    expect(audit.untracedCount).toBe(0);
    expect(audit.traceabilityRate).toBe(1);
  });

  it('rejects reading history keys, out-of-scope claims, user suggestions in official layer, and bad timestamps', () => {
    const badReadingHistory = {
      ...LEGACY_V090_SAMPLE,
      id: 'bad-1',
      readingHistory: ['book-x'],
    };
    expect(validateRecord(badReadingHistory).valid).toBe(false);

    const badScope = {
      ...LEGACY_V090_SAMPLE,
      id: 'bad-2',
      officialAccreditation: 'certified',
    };
    expect(validateRecord(badScope).valid).toBe(false);

    const badSuggestionAsOfficial = {
      id: 'proj-bad',
      schemaVersion: '1.0.0',
      entityType: 'project',
      dataLayer: 'official',
      logicalSeriesId: 's-1',
      title: 'User Wish List',
      authorityId: 'auth-dpl-board',
      locationId: 'loc-delhi-central',
      fiscalYear: '2026-27',
      decisionStatus: 'notice_open',
      approvedBudgetInr: 10000,
      isUserSuggestion: true,
      provenance: createProvenance({
        sourceName: 'DPL',
        sourceUrl: 'https://dpl.gov.in/x',
        publishedAt: '2026-06-01T00:00:00Z',
        retrievedAt: '2026-06-02T00:00:00Z',
        reviewedAt: '2026-06-02T00:00:00Z',
        documentVersion: '1.0.0',
      }),
    };
    expect(validateRecord(badSuggestionAsOfficial).valid).toBe(false);

    const badTimeOrder = {
      ...LEGACY_V090_SAMPLE,
      id: 'bad-3',
      pubDate: '2026-12-20T00:00:00Z',
      fetchedAt: '2026-12-01T00:00:00Z',
    };
    expect(validateRecord(badTimeOrder).valid).toBe(false);
  });

  it('deduplicates exact duplicates and archives previous revisions when content changes', () => {
    const base = {
      id: 'doc-rev-test',
      schemaVersion: '1.0.0',
      entityType: 'document',
      dataLayer: 'official',
      logicalSeriesId: 'series-rev-test',
      title: 'Policy v1',
      category: 'collection_policy',
      authorityId: 'auth-dpl-board',
      locationId: 'loc-delhi-central',
      fiscalYear: '2026-27',
      summary: 'Initial draft policy',
      availabilityStatus: 'available',
      provenance: createProvenance({
        sourceName: 'DPL',
        sourceUrl: 'https://dpl.gov.in/policy-rev-test',
        publishedAt: '2026-04-01T00:00:00Z',
        retrievedAt: '2026-04-02T00:00:00Z',
        reviewedAt: '2026-12-01T00:00:00Z',
        documentVersion: '1.0.0',
      }),
    };

    const revised = {
      ...base,
      title: 'Policy v2',
      provenance: { ...base.provenance, documentVersion: '1.1.0' },
    };

    const res1 = ingestRecords([base, base], { referenceDate: CATALOG_REFERENCE_DATE });
    expect(res1.duplicatesSkipped).toHaveLength(1);
    expect(res1.records).toHaveLength(1);

    const res2 = ingestRecords([revised], {
      existingRecords: res1.records,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(res2.versionsUpdated).toHaveLength(1);
    expect(res2.records[0].title).toBe('Policy v2');
    expect(res2.records[0].archivedHistory).toHaveLength(1);
    expect(res2.records[0].archivedHistory[0].title).toBe('Policy v1');
    expect(computeRecordDedupeKey(base)).toBe(computeRecordDedupeKey(revised));
  });

  it('classifies healthy, review_warning, stale, unavailable, and missing_provenance health states', () => {
    const makeDoc = (reviewedAt, availabilityStatus = 'available') => ({
      id: 'd',
      entityType: 'document',
      dataLayer: 'official',
      availabilityStatus,
      provenance: createProvenance({
        sourceName: 'DPL',
        sourceUrl: 'https://dpl.gov.in/doc',
        publishedAt: '2025-01-01T00:00:00Z',
        retrievedAt: '2025-01-02T00:00:00Z',
        reviewedAt,
        documentVersion: '1.0.0',
      }),
    });

    expect(evaluateRecordHealth(makeDoc('2026-12-10T00:00:00Z'), CATALOG_REFERENCE_DATE).status).toBe('healthy');
    expect(evaluateRecordHealth(makeDoc('2026-08-05T00:00:00Z'), CATALOG_REFERENCE_DATE).status).toBe('review_warning');
    expect(evaluateRecordHealth(makeDoc('2026-04-20T00:00:00Z'), CATALOG_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateRecordHealth(makeDoc('2026-12-10T00:00:00Z', 'unavailable'), CATALOG_REFERENCE_DATE).status).toBe('unavailable');
    expect(evaluateRecordHealth({ id: 'x', dataLayer: 'official', provenance: {} }, CATALOG_REFERENCE_DATE).status).toBe('missing_provenance');
  });

  it('detects cross-source budget mismatch conflicts in catalog fixtures', () => {
    const conflicts = detectSourceConflicts(OFFICIAL_CATALOG_RECORDS);
    expect(conflicts.some((c) => c.conflictType === 'budget_mismatch' && c.locationId === 'loc-chennai-anna')).toBe(true);
  });
});
