import { describe, expect, it } from 'vitest';
import {
  ANTI_RAGGING_SCHEMA_VERSION,
  CONFIDENTIALITY_POLICIES,
  canTransitionRecordStatus,
  canTransitionWorkflowState,
  isValidIsoCalendarDate,
  migrateDraftToV110,
  rollbackDraftToV100,
  validateAntiRaggingRecord,
} from '../schema.js';
import { INITIAL_ANTI_RAGGING_RECORDS } from '../catalog.js';
import {
  FIXTURE_CONFLICTING_SOURCES,
  FIXTURE_CROSS_JURISDICTION_CASES,
  FIXTURE_DUPLICATE_RECORDS,
  FIXTURE_MISSING_FIELDS_RECORD,
  FIXTURE_REFERENCE_DATE,
  FIXTURE_STALE_SOURCE,
} from '../fixtures.js';
import {
  createUserReminder,
  detectAntiRaggingPii,
  diffDaysUtc,
  evaluateRecordFreshness,
  evaluateSafetyAndChannelRouting,
  exportRecordsCsv,
  ingestAntiRaggingCatalog,
  redactAntiRaggingText,
  resolveRecordRelationships,
  searchAndFilterAntiRaggingRecords,
  validateCorrectionReportPayload,
  validateReviewTransition,
} from '../engine.js';

describe('Issue #5235 domain validation, freshness, filtering & transitions', () => {
  it('validates bundled official catalog with zero rejected or duplicate records', () => {
    const ingested = ingestAntiRaggingCatalog(INITIAL_ANTI_RAGGING_RECORDS, FIXTURE_REFERENCE_DATE);
    expect(ingested.rejected).toEqual([]);
    expect(ingested.duplicates).toEqual([]);
    expect(ingested.records.length).toBe(INITIAL_ANTI_RAGGING_RECORDS.length);
  });

  it('rejects records with missing fields, invalid dates, insecure URLs, or self-referential links', () => {
    const res = validateAntiRaggingRecord(FIXTURE_MISSING_FIELDS_RECORD, new Set(['fixture-missing-fields']));
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('title'))).toBe(true);
    expect(res.errors.some((e) => e.includes('HTTPS'))).toBe(true);
    expect(res.errors.some((e) => e.includes('publicationDate'))).toBe(true);
    expect(res.errors.some((e) => e.includes('lastVerifiedDate'))).toBe(true);
    expect(res.errors.some((e) => e.includes('cannot reference itself'))).toBe(true);
  });

  it('handles date edge cases including leap years, exact cadence boundaries, and future dates', () => {
    expect(isValidIsoCalendarDate('2024-02-29')).toBe(true);
    expect(isValidIsoCalendarDate('2025-02-29')).toBe(false);
    expect(diffDaysUtc('2024-02-28', '2024-03-01')).toBe(2);

    const exactBoundary = evaluateRecordFreshness(
      { ...FIXTURE_STALE_SOURCE, recordType: 'institutional_contact', lastVerifiedDate: '2026-09-29' },
      '2026-12-28'
    );
    expect(exactBoundary.ageDays).toBe(90);
    expect(exactBoundary.freshnessState).toBe('current');
    expect(exactBoundary.canPresentAsCurrentVerified).toBe(true);

    const oneDayPast = evaluateRecordFreshness(
      { ...FIXTURE_STALE_SOURCE, recordType: 'institutional_contact', lastVerifiedDate: '2026-09-28' },
      '2026-12-28'
    );
    expect(oneDayPast.ageDays).toBe(91);
    expect(oneDayPast.freshnessState).toBe('stale');
    expect(oneDayPast.canPresentAsCurrentVerified).toBe(false);

    const futureDated = evaluateRecordFreshness(
      { ...FIXTURE_STALE_SOURCE, lastVerifiedDate: '2027-01-15' },
      '2026-12-28'
    );
    expect(futureDated.freshnessState).toBe('future_dated');
    expect(futureDated.canPresentAsCurrentVerified).toBe(false);
  });

  it('detects duplicate records and preserves conflicting sources transparently', () => {
    const dupIngest = ingestAntiRaggingCatalog(FIXTURE_DUPLICATE_RECORDS, FIXTURE_REFERENCE_DATE);
    expect(dupIngest.records).toHaveLength(1);
    expect(dupIngest.duplicates).toHaveLength(1);

    const conflictIngest = ingestAntiRaggingCatalog(FIXTURE_CONFLICTING_SOURCES, FIXTURE_REFERENCE_DATE);
    expect(conflictIngest.records).toHaveLength(2);
    expect(conflictIngest.records.every((r) => !r.freshness.canPresentAsCurrentVerified)).toBe(true);
  });

  it('preserves historical versions and resolves amendments, follow-ups, and parent regulators', () => {
    const reg2009 = INITIAL_ANTI_RAGGING_RECORDS.find((r) => r.id === 'ugc-regulations-2009');
    const rels = resolveRecordRelationships(reg2009, INITIAL_ANTI_RAGGING_RECORDS);
    expect(rels.outgoing.some((r) => r.type === 'amended_by' && r.targetId === 'ugc-regulations-3rd-amendment-2016')).toBe(true);
    expect(rels.incoming.some((r) => r.sourceId === 'ugc-regulations-3rd-amendment-2016')).toBe(true);
    expect(rels.timeline.length).toBeGreaterThanOrEqual(1);
  });

  it('supports plain-language and official-term search, combined 6-facet filtering, sorting, and match reasons', () => {
    const plainSearch = searchAndFilterAntiRaggingRecords(
      INITIAL_ANTI_RAGGING_RECORDS,
      { query: 'hostel bullying', stateCode: 'IN' },
      FIXTURE_REFERENCE_DATE
    );
    expect(plainSearch.filteredCount).toBeGreaterThan(0);
    expect(plainSearch.items[0].matchReasons.length).toBeGreaterThan(0);

    const combined = searchAndFilterAntiRaggingRecords(
      INITIAL_ANTI_RAGGING_RECORDS,
      {
        jurisdiction: 'state',
        stateCode: 'MH',
        locality: 'Pune',
        authority: 'state_higher_education',
        dateFrom: '2026-12-01',
        dateTo: '2026-12-28',
        recordType: 'statutory_regulation',
        status: 'conflicting',
        sortBy: 'title_asc',
      },
      FIXTURE_REFERENCE_DATE
    );
    expect(combined.filteredCount).toBe(1);
    expect(combined.items[0].id).toBe('mh-dhe-pune-colleges');
    expect(combined.items[0].matchReasons.some((m) => m.includes('Locality match'))).toBe(true);
  });

  it('routes cross-jurisdiction and incomplete records to official fallbacks and distinguishes urgent danger', () => {
    const urgent = evaluateSafetyAndChannelRouting({ immediateDanger: true, stateCode: 'DL' });
    expect(urgent.urgentSafetyNeeded).toBe(true);
    expect(urgent.primaryPathway).toBe('immediate_emergency_safety');

    for (const c of FIXTURE_CROSS_JURISDICTION_CASES) {
      const target = INITIAL_ANTI_RAGGING_RECORDS.find((r) => r.jurisdiction.stateCode === c.stateCode);
      const routed = evaluateSafetyAndChannelRouting({
        stateCode: c.stateCode,
        institutionRecord: target,
      });
      for (const expectedId of c.expectedFallbackIds) {
        expect(routed.recommendedChannelIds, c.name).toContain(expectedId);
      }
    }
  });

  it('enforces confidentiality policy limits, workflow transitions, and review status transitions', () => {
    const policePol = CONFIDENTIALITY_POLICIES.find((p) => p.id === 'direct_police_fir');
    expect(policePol.supportedByPolicy).toBe(false);

    expect(canTransitionWorkflowState('not_started', 'safety_triaged')).toBe(true);
    expect(canTransitionWorkflowState('not_started', 'closed_or_resolved')).toBe(false);
    expect(canTransitionRecordStatus('superseded', 'verified')).toBe(false);
    expect(canTransitionRecordStatus('incomplete', 'verified')).toBe(true);

    const base = INITIAL_ANTI_RAGGING_RECORDS.find((r) => r.id === 'dl-dhe-du-college-arc');
    const conflict = validateReviewTransition({
      record: base,
      currentReview: { revision: 2, status: 'incomplete' },
      action: 'approve',
      reason: 'Verified updated college noticeboard link.',
      expectedRevision: 1,
      actor: null,
    });
    expect(conflict.valid).toBe(false);
    expect(conflict.status).toBe(409);
  });

  it('blocks PII/incident narratives in reminders & corrections, distinguishes user reminders, and escapes CSV', () => {
    const badRem = createUserReminder({ title: 'Call 9876543210', dueDate: '2026-12-30' });
    expect(badRem.valid).toBe(false);

    const goodRem = createUserReminder({ title: 'Check UGC helpline docket', dueDate: '2026-12-30' });
    expect(goodRem.valid).toBe(true);
    expect(goodRem.reminder.isOfficialDate).toBe(false);
    expect(goodRem.reminder.dateOrigin).toBe('user_entered_reminder');

    const piiScan = detectAntiRaggingPii('Accused named Ramesh in Room No. 204 took OTP 445566');
    expect(piiScan.hasSensitiveData).toBe(true);
    expect(redactAntiRaggingText('Email test@example.com or 1234 5678 9012')).not.toContain('test@example.com');

    const badCor = validateCorrectionReportPayload({
      consent: true,
      recordId: 'dl-dhe-du-college-arc',
      reason: 'missing_contact',
      note: 'Call warden at 9876543210 for Room No. 12',
    });
    expect(badCor.valid).toBe(false);

    const csv = exportRecordsCsv([{ ...FIXTURE_STALE_SOURCE, title: '=HYPERLINK("bad")' }]);
    expect(csv).toContain("'=HYPERLINK");
  });

  it('supports forward and rollback draft schema migrations without losing checklist progress', () => {
    const migrated = migrateDraftToV110({
      schemaVersion: '1.0.0',
      workflowState: 'channel_verified',
      checkedIds: ['chk-safe-location'],
      privateChecklistNotes: 'Checked official noticeboard date.',
    });
    expect(migrated.schemaVersion).toBe(ANTI_RAGGING_SCHEMA_VERSION);
    expect(migrated.checkedIds).toEqual(['chk-safe-location']);

    const rolledBack = rollbackDraftToV100(migrated);
    expect(rolledBack.schemaVersion).toBe('1.0.0');
    expect(rolledBack.checkedIds).toEqual(['chk-safe-location']);
    expect(rolledBack.privateChecklistNotes).toBe('Checked official noticeboard date.');
  });
});
