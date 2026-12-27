import { describe, expect, it } from 'vitest';
import { EVIDENCE_CHECKLIST, INITIAL_AUDIT_LOG, INITIAL_RECORDS, REFERENCE_CLOCK } from './catalog.js';
import {
  applyReviewerNote,
  applyStatusReview,
  buildEnrichedRecords,
  buildPrintableSummary,
  detectDuplicateDraftNote,
  detectDuplicateRecords,
  evaluateRecordHealth,
  exportRecordsToCsv,
  exportRecordsToJson,
  filterRecords,
  resolveEscalationPath,
} from './trackerEngine.js';

describe('evaluateRecordHealth and source expiry', () => {
  it('flags records older than 90 days as stale', () => {
    const staleRec = INITIAL_RECORDS.find((r) => r.id === 'ag-wr-toilets-stale');
    const health = evaluateRecordHealth(staleRec, REFERENCE_CLOCK, 90);
    expect(health.isStale).toBe(true);
    expect(health.flags).toContain('stale');
    expect(health.effectiveStatus).toBe('stale');
    expect(health.ageDays).toBeGreaterThan(90);
  });

  it('preserves superseded, conflicting, unavailable, and incomplete flags', () => {
    const enriched = buildEnrichedRecords({
      records: INITIAL_RECORDS,
      nowIso: REFERENCE_CLOCK,
    });
    const byId = Object.fromEntries(enriched.map((r) => [r.id, r]));
    expect(byId['ag-nr-signage-v1'].health.effectiveStatus).toBe('superseded');
    expect(byId['st-grp-rpf-conflict'].health.effectiveStatus).toBe('conflicting');
    expect(byId['dist-station-relief-unavail'].health.effectiveStatus).toBe('unavailable');
    expect(byId['mun-approach-boundary-incomplete'].health.effectiveStatus).toBe('incomplete');
    expect(byId['nat-railmadad-lifts'].health.effectiveStatus).toBe('verified');
  });
});

describe('filtering and duplicate detection', () => {
  it('filters by facility, jurisdiction, status, and search query', () => {
    const enriched = buildEnrichedRecords({ records: INITIAL_RECORDS, nowIso: REFERENCE_CLOCK });
    expect(filterRecords(enriched, { facilityCategory: 'lifts' }).length).toBeGreaterThan(0);
    expect(filterRecords(enriched, { jurisdictionLevel: 'municipal' }).length).toBe(1);
    expect(filterRecords(enriched, { status: 'conflicting' }).map((r) => r.id)).toContain('st-grp-rpf-conflict');
    expect(filterRecords(enriched, { query: 'CPGRAMS' }).map((r) => r.id)).toContain('nat-cpgrams-escalation');
  });

  it('detects duplicate public records by exact or near-duplicate title', () => {
    const base = INITIAL_RECORDS[0];
    const dup = { ...base, id: 'dup-test-copy' };
    const found = detectDuplicateRecords([base, dup]);
    expect(found.length).toBe(1);
    expect(found[0].recordAId).toBe(base.id);
    expect(found[0].recordBId).toBe('dup-test-copy');
  });

  it('detects duplicate citizen draft matching an existing chronology note', () => {
    const match = detectDuplicateDraftNote(
      {
        facilityCategory: 'lifts',
        stationName: 'Demo Junction',
        issueSummary: 'Platform 2 lift out of service since morning',
      },
      [
        {
          id: 'un-1',
          facilityCategory: 'lifts',
          stationName: 'Demo Junction',
          summary: 'Platform 2 lift out of service observed this morning',
        },
      ],
    );
    expect(match?.id).toBe('un-1');
  });
});

describe('escalation routing and reviewer permissions', () => {
  it('excludes superseded records from escalation path recommendations', () => {
    const enriched = buildEnrichedRecords({ records: INITIAL_RECORDS, nowIso: REFERENCE_CLOCK });
    const plan = resolveEscalationPath(enriched, 'signage', 'agency');
    expect(plan.primaryReferences.some((r) => r.id === 'ag-nr-signage-v1')).toBe(false);
    expect(plan.primaryReferences.some((r) => r.id === 'ag-nr-signage-v2')).toBe(true);
  });

  it('denies reviewer note and status updates for citizen role and audits reviewer actions', () => {
    const deniedNote = applyReviewerNote({
      role: 'citizen',
      recordId: 'nat-railmadad-lifts',
      noteText: 'Should be rejected',
      reviewerNotes: {},
      auditLog: INITIAL_AUDIT_LOG,
    });
    expect(deniedNote.ok).toBe(false);

    const allowedNote = applyReviewerNote({
      role: 'reviewer',
      recordId: 'nat-railmadad-lifts',
      noteText: 'Verified portal link; contact test@example.com redacted',
      reviewerNotes: {},
      auditLog: INITIAL_AUDIT_LOG,
      nowIso: REFERENCE_CLOCK,
    });
    expect(allowedNote.ok).toBe(true);
    expect(allowedNote.auditLog[0].summary).toContain('[REDACTED_EMAIL]');

    const deniedStatus = applyStatusReview({
      role: 'citizen',
      recordId: 'nat-railmadad-lifts',
      newStatus: 'stale',
      reason: 'test',
      statusOverrides: {},
      auditLog: INITIAL_AUDIT_LOG,
    });
    expect(deniedStatus.ok).toBe(false);

    const allowedStatus = applyStatusReview({
      role: 'reviewer',
      recordId: 'ag-wr-toilets-stale',
      newStatus: 'verified',
      reason: 'Re-checked circular',
      statusOverrides: {},
      auditLog: INITIAL_AUDIT_LOG,
      nowIso: REFERENCE_CLOCK,
    });
    expect(allowedStatus.ok).toBe(true);
    expect(allowedStatus.statusOverrides['ag-wr-toilets-stale']).toBe('verified');
  });
});

describe('printable summary and safe exports', () => {
  it('labels user notes clearly as non-official and redacts sensitive fields', () => {
    const enriched = buildEnrichedRecords({ records: INITIAL_RECORDS, nowIso: REFERENCE_CLOCK });
    const summary = buildPrintableSummary({
      draft: {
        facilityCategory: 'drinking_water',
        jurisdictionLevel: 'agency',
        stationName: 'Sample Station',
        issueSummary: 'Tap dry; contact 9876543210 OTP 123456',
      },
      checklist: EVIDENCE_CHECKLIST,
      checkedEvidenceIds: ['ev-station'],
      userNotes: [
        {
          observedDate: '2026-12-20',
          stationName: 'Sample Station',
          facilityCategory: 'drinking_water',
          summary: 'Still dry at 14:00',
        },
      ],
      escalationRefs: [enriched[0]],
    });
    expect(summary).toContain('NOT OFFICIAL STATUS');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('123456');
    expect(summary).toContain('[x] (Required)');

    const csv = exportRecordsToCsv([enriched[0]]);
    expect(csv).toContain('"nat-railmadad-lifts"');
    const json = JSON.parse(exportRecordsToJson([enriched[0]]));
    expect(json[0].id).toBe('nat-railmadad-lifts');
  });
});
