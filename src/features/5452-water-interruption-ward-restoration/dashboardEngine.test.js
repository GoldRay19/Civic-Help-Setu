import { describe, expect, it } from 'vitest';
import { SAMPLE_INTERRUPTION_RECORDS } from './catalog.js';
import {
  addPrivateNote,
  addUserObservation,
  buildChecklistState,
  buildExportJson,
  buildExportText,
  createCorrectionReport,
  detectRecordConflicts,
  evaluateRecord,
  filterEvaluatedRecords,
  isValidIsoDate,
  transitionCorrectionStatus,
  transitionNoticeStage,
  validateOfficialSource,
} from './dashboardEngine.js';

describe('dashboardEngine source validation & staleness (#5452)', () => {
  it('validates real ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('25-12-2026')).toBe(false);
  });

  it('accepts a valid official source with current metadata', () => {
    const res = validateOfficialSource(
      {
        title: 'Delhi Jal Board Official Portal',
        url: 'https://delhijalboard.delhi.gov.in/',
        jurisdictionId: 'delhi-djb',
        effectiveDate: '2026-12-10',
        lastVerifiedDate: '2026-12-20',
      },
      { referenceDate: '2026-12-25', staleAfterDays: 90 },
    );
    expect(res.valid).toBe(true);
    expect(res.stale).toBe(false);
    expect(res.ageDays).toBe(5);
    expect(res.errors).toEqual([]);
  });

  it('rejects missing metadata, spoofed URLs, and reversed date order', () => {
    const res = validateOfficialSource(
      {
        title: '',
        url: 'https://delhijalboard.gov.in.fake.example/notice',
        jurisdictionId: '',
        effectiveDate: '2026-12-22',
        lastVerifiedDate: '2026-12-10',
      },
      { referenceDate: '2026-12-25' },
    );
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('flags stale sources beyond threshold and warns on future verification date', () => {
    const staleRes = validateOfficialSource(
      {
        title: 'MCGM Portal',
        url: 'https://portal.mcgm.gov.in/',
        jurisdictionId: 'maharashtra-mcgm',
        effectiveDate: '2026-07-01',
        lastVerifiedDate: '2026-08-01',
      },
      { referenceDate: '2026-12-25', staleAfterDays: 90 },
    );
    expect(staleRes.valid).toBe(true);
    expect(staleRes.stale).toBe(true);
    expect(staleRes.ageDays).toBeGreaterThan(90);

    const futureRes = validateOfficialSource(
      {
        title: 'DJB Portal',
        url: 'https://delhijalboard.delhi.gov.in/',
        jurisdictionId: 'delhi-djb',
        effectiveDate: '2026-12-20',
        lastVerifiedDate: '2026-12-30',
      },
      { referenceDate: '2026-12-25' },
    );
    expect(futureRes.warnings.some((w) => w.includes('future'))).toBe(true);
  });
});

describe('dashboardEngine workflow transitions & conflict detection (#5452)', () => {
  it('allows valid workflow transitions and appends versioned history', () => {
    const base = SAMPLE_INTERRUPTION_RECORDS[0]; // testing_and_flushing
    const result = transitionNoticeStage(base, 'partial_restoration', {
      reason: 'Verified updated flushing completion bulletin',
      sourceClass: 'official_template',
      timestamp: '2026-12-25T10:00:00Z',
    });

    expect(result.ok).toBe(true);
    expect(result.record.stage).toBe('partial_restoration');
    expect(result.record.recordVersion).toBe(base.recordVersion + 1);
    const lastEntry = result.record.statusHistory[result.record.statusHistory.length - 1];
    expect(lastEntry.fromStage).toBe('testing_and_flushing');
    expect(lastEntry.toStage).toBe('partial_restoration');
  });

  it('rejects invalid stage jumps and transitions from unverified observations/notes', () => {
    const base = SAMPLE_INTERRUPTION_RECORDS[2]; // notice_published
    const jump = transitionNoticeStage(base, 'resident_confirmed', {
      reason: 'Skipping steps',
      sourceClass: 'official_template',
    });
    expect(jump.ok).toBe(false);
    expect(jump.error).toContain('Invalid transition');

    const fromObs = transitionNoticeStage(base, 'isolation_or_work', {
      reason: 'Resident report',
      sourceClass: 'user_observation',
    });
    expect(fromObs.ok).toBe(false);
    expect(fromObs.error).toContain('Unverified user observations');

    const fromNote = transitionNoticeStage(base, 'isolation_or_work', {
      reason: 'Private reminder',
      sourceClass: 'private_note',
    });
    expect(fromNote.ok).toBe(false);
  });

  it('flags conflicting source stages, windows, and observation vs restoration claims', () => {
    const conflicting = SAMPLE_INTERRUPTION_RECORDS[1];
    const conflicts = detectRecordConflicts(conflicting);
    expect(conflicts.some((c) => c.kind === 'source_stage_mismatch')).toBe(true);
    expect(conflicts.some((c) => c.kind === 'source_window_mismatch')).toBe(true);
    expect(conflicts.some((c) => c.kind === 'observation_vs_official_stage')).toBe(true);
  });

  it('keeps user observations and private notes strictly separate and PII-checked', () => {
    const base = SAMPLE_INTERRUPTION_RECORDS[0];
    const blockedObs = addUserObservation(base, {
      areaLabel: 'North lane',
      condition: 'no_supply',
      summary: 'My Aadhaar is 1234 5678 9012 and still dry',
    });
    expect(blockedObs.ok).toBe(false);

    const validObs = addUserObservation(base, {
      areaLabel: 'North lane cluster',
      condition: 'low_pressure',
      summary: 'Trickle flow observed during evening window at 18:30.',
    });
    expect(validObs.ok).toBe(true);
    expect(validObs.record.stage).toBe(base.stage);
    expect(validObs.observation.evidenceClass).toBe('user_observation');

    const validNote = addPrivateNote(validObs.record, 'Check official portal tomorrow morning.');
    expect(validNote.ok).toBe(true);
    expect(validNote.note.evidenceClass).toBe('private_note');
  });

  it('handles correction report drafts and lifecycle transitions safely', () => {
    const blocked = createCorrectionReport({
      recordId: 'r1',
      summary: 'Please reset with OTP 554433 immediately',
    });
    expect(blocked.ok).toBe(false);

    const badUrl = createCorrectionReport({
      recordId: 'r1',
      summary: 'Broken link observed on ward disclosure page.',
      suggestedOfficialUrl: 'https://example.com/fake-notice',
    });
    expect(badUrl.ok).toBe(false);

    const created = createCorrectionReport({
      recordId: 'r1',
      recordTitle: 'Sample notice',
      category: 'stale_source_or_link',
      summary: 'Source verification date is more than 90 days old.',
      suggestedOfficialUrl: 'https://portal.mcgm.gov.in/',
      observedDate: '2026-12-25',
    });
    expect(created.ok).toBe(true);
    expect(created.report.status).toBe('draft_local');

    const invalidSkip = transitionCorrectionStatus(created.report, 'logged_externally');
    expect(invalidSkip.ok).toBe(false);

    const ready = transitionCorrectionStatus(created.report, 'ready_to_send');
    expect(ready.ok).toBe(true);
    const logged = transitionCorrectionStatus(ready.report, 'logged_externally');
    expect(logged.ok).toBe(true);
  });

  it('filters records and produces PII-redacted text/JSON exports excluding private notes by default', () => {
    const evaluated = SAMPLE_INTERRUPTION_RECORDS.map((r) =>
      evaluateRecord(r, { referenceDate: '2026-12-25' }),
    );
    expect(filterEvaluatedRecords(evaluated, { health: 'stale' }).length).toBeGreaterThanOrEqual(1);
    expect(filterEvaluatedRecords(evaluated, { health: 'conflicting' }).length).toBeGreaterThanOrEqual(1);
    expect(filterEvaluatedRecords(evaluated, { query: 'nonexistent-xyz' })).toEqual([]);

    const checklist = buildChecklistState([], ['chk-authority']);
    expect(checklist.completed).toBe(1);

    const target = evaluated[1]; // has private note
    const txt = buildExportText({ evaluation: target, checklist, includePrivateNotes: false });
    expect(txt).not.toContain('Personal reminder: re-check');
    expect(txt).toContain('UNVERIFIED USER OBSERVATIONS');
    expect(txt).toContain('BWSSB/***/***/***089');

    const json = buildExportJson({ evaluation: target, checklist, includePrivateNotes: true });
    expect(json.privateNotes.length).toBe(1);
    expect(json.record.referenceMasked).toContain('*');
  });
});
