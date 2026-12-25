import { describe, expect, it } from 'vitest';
import {
  AUTHORITATIVE_SOURCES,
  DEFAULT_CHECKLIST_ITEMS,
  SAMPLE_TRACKER_RECORDS,
  TRACKER_REFERENCE_DATE,
} from './catalog.js';
import {
  appendStatusHistoryEntry,
  buildCorrectionReport,
  buildEnquiryDraft,
  createSafeEntryRecord,
  enrichRecordWithSource,
  exportChecklistMarkdown,
  exportRecordsCsv,
  filterTrackerRecords,
  summarizeTrackerState,
  validateSourceMetadata,
} from './trackerEngine.js';

describe('statePublicHousingTracker engine & source validation (#5458)', () => {
  it('validates all authoritative sources for required provenance fields and HTTPS URLs', () => {
    for (const src of AUTHORITATIVE_SOURCES) {
      const result = validateSourceMetadata(src, { referenceDate: TRACKER_REFERENCE_DATE });
      expect(result.isValid).toBe(true);
      expect(result.missingFields).toEqual([]);
      expect(result.urlCheck.isHttps).toBe(true);
    }
  });

  it('flags stale sources (>90 days) and unavailable sources accurately', () => {
    const stale = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-stale-archive-snapshot');
    const unavailable = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-unavailable-feed-snapshot');
    const fresh = AUTHORITATIVE_SOURCES.find((s) => s.id === 'src-mhada-portal');

    const staleCheck = validateSourceMetadata(stale, { referenceDate: TRACKER_REFERENCE_DATE });
    expect(staleCheck.isStale).toBe(true);
    expect(staleCheck.freshnessStatus).toBe('stale');
    expect(staleCheck.warnings.some((w) => w.includes('Stale source'))).toBe(true);

    const unavailableCheck = validateSourceMetadata(unavailable, {
      referenceDate: TRACKER_REFERENCE_DATE,
    });
    expect(unavailableCheck.isUnavailable).toBe(true);
    expect(unavailableCheck.freshnessStatus).toBe('unavailable');

    const freshCheck = validateSourceMetadata(fresh, { referenceDate: TRACKER_REFERENCE_DATE });
    expect(freshCheck.freshnessStatus).toBe('fresh');
  });

  it('rejects sources missing metadata, using HTTP, or containing invalid dates', () => {
    const invalid = validateSourceMetadata({
      id: 'bad',
      title: '',
      officialUrl: 'http://bad.gov.in',
      jurisdiction: '',
      publicationDate: '2026-15-99',
      lastVerifiedDate: 'not-a-date',
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.freshnessStatus).toBe('invalid');
    expect(invalid.missingFields).toEqual(expect.arrayContaining(['title', 'jurisdiction']));
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('filters records by jurisdiction, origin, category, date range, query, and attention flag', () => {
    const enriched = SAMPLE_TRACKER_RECORDS.map((r) =>
      enrichRecordWithSource(r, AUTHORITATIVE_SOURCES, { referenceDate: TRACKER_REFERENCE_DATE }),
    );

    expect(filterTrackerRecords(enriched, { origin: 'community' })).toHaveLength(1);
    expect(filterTrackerRecords(enriched, { origin: 'private_note' })).toHaveLength(1);
    expect(filterTrackerRecords(enriched, { jurisdiction: 'Delhi (NCT)' })).toHaveLength(1);
    expect(filterTrackerRecords(enriched, { onlyAttention: true }).length).toBeGreaterThanOrEqual(2);
    expect(
      filterTrackerRecords(enriched, {
        dateFrom: '2026-12-01',
        dateTo: '2026-12-31',
      }).every((r) => r.publishedDate >= '2026-12-01'),
    ).toBe(true);
    expect(filterTrackerRecords(enriched, { query: 'TNHB' }).length).toBe(1);
  });

  it('computes accurate summary counts separating official, community, and private records', () => {
    const enriched = SAMPLE_TRACKER_RECORDS.map((r) =>
      enrichRecordWithSource(r, AUTHORITATIVE_SOURCES, { referenceDate: TRACKER_REFERENCE_DATE }),
    );
    const summary = summarizeTrackerState(enriched, AUTHORITATIVE_SOURCES, DEFAULT_CHECKLIST_ITEMS);
    expect(summary.officialCount).toBe(4);
    expect(summary.communityCount).toBe(1);
    expect(summary.privateNoteCount).toBe(1);
    expect(summary.staleSourceCount).toBeGreaterThanOrEqual(1);
    expect(summary.unavailableSourceCount).toBeGreaterThanOrEqual(1);
  });

  it('redacts sensitive data when creating user notes/observations and blocks official impersonation', () => {
    const created = createSafeEntryRecord({
      origin: 'official', // must downgrade to private_note so users cannot spoof official records
      title: 'Checked notice otp=998877',
      summary: 'Aadhaar 1234 5678 9012 phone 9876543210',
      acknowledgementRef: 'MHD-2026-4412',
      followUpAction: 'Verify portal next week',
    });

    expect(created.ok).toBe(true);
    expect(created.record.origin).toBe('private_note');
    expect(created.wasRedacted).toBe(true);
    expect(created.record.title).not.toContain('998877');
    expect(created.record.summary).not.toContain('1234 5678');
    expect(created.record.acknowledgementRefs[0].maskedRef).toBe('MHD-***6-***2');
  });

  it('appends status history immutably and redacts notes', () => {
    const original = SAMPLE_TRACKER_RECORDS[0];
    const updated = appendStatusHistoryEntry(
      original,
      'stage_updated',
      'Confirmed notice update; phone 9876543210',
      '2026-12-25',
    );
    expect(updated.currentStatus).toBe('stage_updated');
    expect(updated.statusHistory).toHaveLength(original.statusHistory.length + 1);
    expect(updated.statusHistory.at(-1).note).not.toContain('9876543210');
    expect(original.currentStatus).toBe('open_for_review');
  });

  it('builds factual enquiry drafts and correction reports with redaction and no invented claims', () => {
    const draft = buildEnquiryDraft({
      jurisdiction: 'Maharashtra',
      authority: 'MHADA',
      officialUrl: 'https://housing.mhada.gov.in/',
      noticeRef: 'REF-2026-01',
      acknowledgementRef: 'MHD-2026-7788',
      summary: 'Please confirm published stage. otp: 443322',
    });
    expect(draft.wasRedacted).toBe(true);
    expect(draft.text).not.toContain('443322');
    expect(draft.text).not.toContain('7788');
    expect(draft.text).toContain('does not state statutory deadlines, fee amounts');

    const corr = buildCorrectionReport({
      sourceId: 'src-stale-archive-snapshot',
      sourceTitle: 'Snapshot',
      issueType: 'stale_date',
      suggestedUrl: 'https://housing.mhada.gov.in/',
      details: 'Updated brochure checked; contact 9876543210 removed.',
    });
    expect(corr.ok).toBe(true);
    expect(corr.report.redactedSensitiveData).toBe(true);
    expect(corr.report.details).not.toContain('9876543210');
    expect(corr.markdown).toContain('Pending maintainer verification');
  });

  it('exports Markdown checklists and formula-safe CSV rows', () => {
    const enriched = SAMPLE_TRACKER_RECORDS.map((r) =>
      enrichRecordWithSource(r, AUTHORITATIVE_SOURCES, { referenceDate: TRACKER_REFERENCE_DATE }),
    );
    const md = exportChecklistMarkdown(DEFAULT_CHECKLIST_ITEMS, enriched, AUTHORITATIVE_SOURCES);
    expect(md).toContain('# State Public Housing Allotment Waiting List & Grievance Checklist');
    expect(md).toContain('[STALE SOURCE]');
    expect(md).toContain('[UNAVAILABLE SOURCE]');
    expect(md).toContain('https://pgportal.gov.in/');

    const csv = exportRecordsCsv(enriched);
    expect(csv.split('\n').length).toBe(enriched.length + 1);
    expect(csv).toContain('"Record ID"');
  });
});
