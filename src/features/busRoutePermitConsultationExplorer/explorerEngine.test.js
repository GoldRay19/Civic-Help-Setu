import { describe, expect, it } from 'vitest';
import {
  addReviewerNote,
  buildRedactedTextSummary,
  buildSeriesHistory,
  computeJourneyProgress,
  computeSummaryKpis,
  detectDuplicates,
  exportPublicRecordsCsv,
  exportPublicRecordsJson,
  filterRecords,
  submitDraftNotice,
  updateRecordVerificationStatus,
} from './explorerEngine.js';
import {
  INITIAL_NOTICE_RECORDS,
  INITIAL_REVIEWER_NOTES,
  REFERENCE_CLOCK_MS,
} from './catalog.js';
import { ROLES } from './privacy.js';

describe('explorerEngine — filtering, KPIs, and amendment history', () => {
  it('computes accurate jurisdiction breakdown and health KPIs', () => {
    const kpis = computeSummaryKpis(INITIAL_NOTICE_RECORDS, REFERENCE_CLOCK_MS);
    expect(kpis.total).toBe(INITIAL_NOTICE_RECORDS.length);
    expect(kpis.byJurisdiction.national).toBe(1);
    expect(kpis.byJurisdiction.state).toBe(3);
    expect(kpis.byJurisdiction.district).toBe(2);
    expect(kpis.byJurisdiction.municipal).toBe(1);
    expect(kpis.byJurisdiction.agency).toBe(1);
    expect(kpis.supersededCount).toBe(1);
    expect(kpis.listedOpenWindowCount).toBe(1);
    expect(kpis.flaggedCount).toBeGreaterThanOrEqual(4);
  });

  it('filters by jurisdiction, search term, health flag, and hides superseded when unchecked', () => {
    const municipal = filterRecords(
      INITIAL_NOTICE_RECORDS,
      { jurisdictionLevel: 'municipal' },
      REFERENCE_CLOCK_MS,
    );
    expect(municipal.map((r) => r.id)).toEqual(['MUN-CORP-2026-07']);

    const stale = filterRecords(
      INITIAL_NOTICE_RECORDS,
      { healthFlag: 'stale' },
      REFERENCE_CLOCK_MS,
    );
    expect(stale.map((r) => r.id)).toContain('AGY-SRTU-2026-09');

    const withoutSuperseded = filterRecords(
      INITIAL_NOTICE_RECORDS,
      { showSuperseded: false },
      REFERENCE_CLOCK_MS,
    );
    expect(withoutSuperseded.some((r) => r.verificationStatus === 'superseded')).toBe(false);

    const search = filterRecords(
      INITIAL_NOTICE_RECORDS,
      { query: 'Industrial Feeder' },
      REFERENCE_CLOCK_MS,
    );
    expect(search.map((r) => r.id)).toEqual(['DIST-RTA-2026-04']);
  });

  it('builds chronological amendment history with field diffs', () => {
    const history = buildSeriesHistory(INITIAL_NOTICE_RECORDS, 'series-st-corridor-214');
    expect(history).toHaveLength(2);
    expect(history[0].record.version).toBe('1.0.0');
    expect(history[1].record.version).toBe('1.1.0');
    expect(history[1].diffsFromPrevious.map((d) => d.field)).toEqual(
      expect.arrayContaining(['effectiveDate', 'authorityResponseSummary']),
    );
  });
});

describe('explorerEngine — duplicate detection and draft submission', () => {
  it('blocks exact reference duplicates and allows explicit override with audit note', () => {
    const dupCandidate = {
      referenceCode: 'RTA/DIST/DEMO-2026-042',
      title: 'Duplicate RTA Notice',
      routeCorridor: 'Route 42E (Central Market — Industrial Feeder)',
      jurisdictionLevel: 'district',
      jurisdictionLabel: 'Sample District',
      issuingAuthority: 'Regional Transport Authority (Illustrative)',
      changeType: 'route_extension',
      publishedDate: '2026-12-14',
      effectiveDate: '2027-02-15',
      sourceUrl: 'https://vahan.parivahan.gov.in/',
      lastVerifiedAt: '2026-12-24T12:00:00Z',
    };

    const matches = detectDuplicates(dupCandidate, INITIAL_NOTICE_RECORDS);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].severity).toBe('high');

    const blocked = submitDraftNotice({
      candidate: dupCandidate,
      existingRecords: INITIAL_NOTICE_RECORDS,
      actorRole: ROLES.RESIDENT,
      now: REFERENCE_CLOCK_MS,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.duplicates.length).toBeGreaterThan(0);

    const overridden = submitDraftNotice({
      candidate: dupCandidate,
      existingRecords: INITIAL_NOTICE_RECORDS,
      actorRole: ROLES.RESIDENT,
      allowDuplicate: true,
      now: REFERENCE_CLOCK_MS,
    });
    expect(overridden.ok).toBe(true);
    expect(overridden.auditEntry.summary).toContain('override duplicate warning');
  });

  it('redacts sensitive data in submitted draft notices and fails invalid URLs', () => {
    const bad = submitDraftNotice({
      candidate: {
        referenceCode: 'TEST/1',
        title: 'Bad URL draft',
        routeCorridor: 'Route 9',
        jurisdictionLevel: 'district',
        jurisdictionLabel: 'District X',
        issuingAuthority: 'RTA X',
        sourceUrl: 'https://not-official.example.com/',
      },
      existingRecords: INITIAL_NOTICE_RECORDS,
      actorRole: ROLES.RESIDENT,
      now: REFERENCE_CLOCK_MS,
    });
    expect(bad.ok).toBe(false);
    expect(bad.validationErrors.join(' ')).toMatch(/\.gov\.in or \.nic\.in/);

    const good = submitDraftNotice({
      candidate: {
        referenceCode: 'RTA/NEW/2026-99',
        title: 'New Feeder Route Proposal',
        routeCorridor: 'Route 99 (North Hub)',
        jurisdictionLevel: 'district',
        jurisdictionLabel: 'District North',
        issuingAuthority: 'RTA North',
        publishedDate: '2026-12-20',
        effectiveDate: '2027-02-01',
        sourceUrl: 'https://parivahan.gov.in/',
        lastVerifiedAt: '2026-12-26T00:00:00Z',
        summary: 'Draft note with phone 9876543210 that must be redacted.',
      },
      existingRecords: INITIAL_NOTICE_RECORDS,
      actorRole: ROLES.RESIDENT,
      now: REFERENCE_CLOCK_MS,
    });
    expect(good.ok).toBe(true);
    expect(good.wasRedacted).toBe(true);
    expect(good.record.summary).toContain('[REDACTED-PHONE]');
    expect(good.record.summary).not.toContain('9876543210');
  });
});

describe('explorerEngine — permissions, summary, and exports', () => {
  it('blocks residents from adding reviewer notes or updating verification status', () => {
    const noteDenied = addReviewerNote({
      notes: INITIAL_REVIEWER_NOTES,
      recordId: 'DIST-RTA-2026-04',
      actorRole: ROLES.RESIDENT,
      text: 'Should fail',
      now: REFERENCE_CLOCK_MS,
    });
    expect(noteDenied.ok).toBe(false);

    const statusDenied = updateRecordVerificationStatus({
      records: INITIAL_NOTICE_RECORDS,
      recordId: 'DIST-RTA-2026-04',
      actorRole: ROLES.REVIEWER,
      nextStatus: 'conflicting',
      now: REFERENCE_CLOCK_MS,
    });
    expect(statusDenied.ok).toBe(false);

    const noteOk = addReviewerNote({
      notes: INITIAL_REVIEWER_NOTES,
      recordId: 'DIST-RTA-2026-04',
      actorRole: ROLES.REVIEWER,
      text: 'Verified board copy; ignore email user@example.org',
      now: REFERENCE_CLOCK_MS,
    });
    expect(noteOk.ok).toBe(true);
    expect(noteOk.wasRedacted).toBe(true);
    expect(noteOk.note.text).toContain('[REDACTED-EMAIL]');

    const statusOk = updateRecordVerificationStatus({
      records: INITIAL_NOTICE_RECORDS,
      recordId: 'DIST-RTA-2026-04',
      actorRole: ROLES.EDITOR,
      nextStatus: 'conflicting',
      reason: 'Two stop lists observed',
      now: REFERENCE_CLOCK_MS,
    });
    expect(statusOk.ok).toBe(true);
    expect(statusOk.updatedRecord.verificationStatus).toBe('conflicting');
    expect(statusOk.auditEntry.action).toBe('verification_status_updated');
  });

  it('tracks required vs optional evidence and separates user notes in summary output', () => {
    const prog = computeJourneyProgress(
      ['identify_tier', 'verify_version'],
      ['ev_route_code', 'ev_notice_ref', 'ev_affected_stops', 'ev_official_url'],
    );
    expect(prog.readyToSubmit).toBe(true);
    expect(prog.requiredDone).toBe(prog.requiredTotal);
    expect(prog.optionalDone).toBe(0);

    const text = buildRedactedTextSummary({
      record: INITIAL_NOTICE_RECORDS[3],
      completedSteps: ['identify_tier'],
      checkedEvidence: ['ev_route_code'],
      userNotes: 'Personal check with Aadhaar 1234 5678 9012',
      now: REFERENCE_CLOCK_MS,
    });
    expect(text).toContain('[1] OFFICIAL / CATALOG SOURCE METADATA');
    expect(text).toContain('[3] USER-ENTERED NOTES (NOT OFFICIAL CASE STATUS)');
    expect(text).toContain('[REDACTED-ID]');
    expect(text).not.toContain('1234 5678 9012');
  });

  it('exports sanitized JSON and formula-safe CSV', () => {
    const csv = exportPublicRecordsCsv(
      [
        {
          ...INITIAL_NOTICE_RECORDS[0],
          title: '=HYPERLINK("http://evil.example","Click")',
        },
      ],
      REFERENCE_CLOCK_MS,
    );
    expect(csv).toContain('"\'=HYPERLINK');
    const json = JSON.parse(exportPublicRecordsJson(INITIAL_NOTICE_RECORDS, REFERENCE_CLOCK_MS));
    expect(json.count).toBe(INITIAL_NOTICE_RECORDS.length);
    expect(json.schema).toBe('civic-help-setu/bus-route-permit-consultation-explorer');
  });
});
