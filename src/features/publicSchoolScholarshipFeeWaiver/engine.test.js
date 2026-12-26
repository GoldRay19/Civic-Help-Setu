import { describe, expect, it } from 'vitest';
import {
  DATA_LANES,
  DEFAULT_CHECKLIST_ITEMS,
  DEFAULT_MILESTONES,
  OFFICIAL_BOARD_RECORDS,
} from './catalog.js';
import {
  buildJsonExport,
  buildTextExport,
  createCorrectionObservation,
  daysSince,
  detectRecordConflicts,
  filterBoardRecords,
  getChecklistProgress,
  getRecordHealth,
  transitionMilestoneStatus,
  transitionObservationStatus,
  validateSourceRecord,
} from './engine.js';

const REF_DATE = '2026-12-25';

describe('publicSchoolScholarshipFeeWaiver engine (#5456)', () => {
  it('validates every catalog record for required metadata and HTTPS URLs', () => {
    for (const record of OFFICIAL_BOARD_RECORDS) {
      const validation = validateSourceRecord(record, { referenceDate: REF_DATE });
      expect(validation.valid).toBe(true);
      expect(validation.errors).toEqual([]);
      expect(record.lane).toBe(DATA_LANES.OFFICIAL_VERIFIED);
      expect(record.sourceUrl.startsWith('https://')).toBe(true);
      expect(record.feeAmountNote).toBe('not_stated_in_source');
    }
  });

  it('flags missing metadata, invalid URLs, wrong lane, future dates, and staleness', () => {
    const broken = validateSourceRecord(
      {
        lane: DATA_LANES.USER_OBSERVATION,
        sourceTitle: '',
        sourceUrl: 'http://insecure.example.org',
        jurisdiction: '',
        effectiveDate: '2026-99-99',
        lastVerifiedDate: '2025-01-01',
      },
      { referenceDate: REF_DATE },
    );
    expect(broken.valid).toBe(false);
    expect(broken.errors.length).toBeGreaterThanOrEqual(4);
    expect(broken.isStale).toBe(true);

    const future = validateSourceRecord(
      {
        ...OFFICIAL_BOARD_RECORDS[0],
        lastVerifiedDate: '2027-02-01',
      },
      { referenceDate: REF_DATE },
    );
    expect(future.valid).toBe(true);
    expect(future.warnings.some((w) => w.includes('future'))).toBe(true);

    expect(daysSince('2025-11-10', REF_DATE)).toBeGreaterThan(180);
  });

  it('flags stale catalog entries and overlapping/conflicting records', () => {
    const conflicts = detectRecordConflicts(OFFICIAL_BOARD_RECORDS, []);
    const cisce = OFFICIAL_BOARD_RECORDS.find((r) => r.id === 'cisce-central');
    const cisceVal = validateSourceRecord(cisce, { referenceDate: REF_DATE });
    expect(cisceVal.isStale).toBe(true);
    expect(getRecordHealth(cisce, cisceVal, conflicts[cisce.id]).id).toBe('stale');

    const delhi = OFFICIAL_BOARD_RECORDS.find((r) => r.id === 'delhi-doe-edudel');
    expect(conflicts[delhi.id].hasConflict).toBe(true);
    expect(
      getRecordHealth(
        delhi,
        validateSourceRecord(delhi, { referenceDate: REF_DATE }),
        conflicts[delhi.id],
      ).id,
    ).toBe('conflicting');
  });

  it('detects conflicts when duplicate boardCode+academicYear records diverge', () => {
    const dupe = [
      OFFICIAL_BOARD_RECORDS.find((r) => r.id === 'cbse-central'),
      {
        ...OFFICIAL_BOARD_RECORDS.find((r) => r.id === 'cbse-central'),
        id: 'cbse-central-alt',
        sourceUrl: 'https://www.digilocker.gov.in',
      },
    ];
    const conflicts = detectRecordConflicts(dupe, []);
    expect(conflicts['cbse-central'].hasConflict).toBe(true);
    expect(conflicts['cbse-central-alt'].hasConflict).toBe(true);
  });

  it('filters records by query, jurisdiction scope, instrument type, and health status', () => {
    const conflicts = detectRecordConflicts(OFFICIAL_BOARD_RECORDS, []);

    const staleOnly = filterBoardRecords(
      OFFICIAL_BOARD_RECORDS,
      { healthFilter: 'stale' },
      { conflicts, referenceDate: REF_DATE },
    );
    expect(staleOnly.map((r) => r.boardCode)).toEqual(
      expect.arrayContaining(['CISCE', 'RBSE']),
    );

    const centralScholarship = filterBoardRecords(
      OFFICIAL_BOARD_RECORDS,
      { jurisdictionScope: 'central', instrumentType: 'scholarship' },
      { conflicts, referenceDate: REF_DATE },
    );
    expect(centralScholarship.map((r) => r.boardCode)).toEqual(['NSP']);

    const queryResult = filterBoardRecords(
      OFFICIAL_BOARD_RECORDS,
      { query: 'reimbursement' },
      { conflicts, referenceDate: REF_DATE },
    );
    expect(queryResult.some((r) => r.boardCode === 'UPMSP')).toBe(true);
  });

  it('enforces valid milestone transitions, masks ack refs, redacts PII, and logs history', () => {
    const start = DEFAULT_MILESTONES[0];

    // Invalid direct jump: not_started -> completed
    const invalidJump = transitionMilestoneStatus(start, 'completed');
    expect(invalidJump.ok).toBe(false);
    expect(invalidJump.error).toMatch(/Cannot transition/i);

    // Valid step: not_started -> in_progress -> awaiting_authority -> completed
    const s1 = transitionMilestoneStatus(start, 'in_progress', {
      reason: 'Called office phone 9876543210',
      ackRef: 'ENQ-2026-8899',
      timestamp: '2026-12-25T10:00:00.000Z',
    });
    expect(s1.ok).toBe(true);
    expect(s1.milestone.maskedAckRef).toBe('***899');
    expect(s1.milestone.history[0].reason).not.toContain('9876543210');

    const s2 = transitionMilestoneStatus(s1.milestone, 'awaiting_authority', {
      reason: 'Written enquiry submitted.',
      timestamp: '2026-12-25T11:00:00.000Z',
    });
    expect(s2.ok).toBe(true);

    const s3 = transitionMilestoneStatus(s2.milestone, 'completed', {
      reason: 'Written circular confirmation received.',
      timestamp: '2026-12-25T12:00:00.000Z',
    });
    expect(s3.ok).toBe(true);
    expect(s3.milestone.history).toHaveLength(3);
  });

  it('creates unverified observations with validation and enforces review transitions', () => {
    const bad = createCorrectionObservation(
      { recordId: 'missing', category: '', summary: 'short', sourceUrl: 'http://bad.com' },
      OFFICIAL_BOARD_RECORDS,
    );
    expect(bad.ok).toBe(false);
    expect(bad.errors.recordId).toBeTruthy();
    expect(bad.errors.category).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();
    expect(bad.errors.sourceUrl).toBeTruthy();

    const created = createCorrectionObservation(
      {
        recordId: 'cbse-central',
        category: 'circular_updated',
        summary: 'Newer 2026-27 notice checked; contact email test@example.org removed.',
        sourceUrl: 'https://www.cbse.gov.in',
        createdAt: '2026-12-25T09:00:00.000Z',
      },
      OFFICIAL_BOARD_RECORDS,
    );
    expect(created.ok).toBe(true);
    expect(created.sensitiveRedacted).toBe(true);
    expect(created.observation.lane).toBe(DATA_LANES.USER_OBSERVATION);
    expect(created.observation.officialFinding).toBe(false);
    expect(created.observation.summary).not.toContain('test@example.org');

    // Invalid jump: reported -> corroborated_needs_catalog_update
    const invalidObs = transitionObservationStatus(
      created.observation,
      'corroborated_needs_catalog_update',
    );
    expect(invalidObs.ok).toBe(false);

    const reviewed = transitionObservationStatus(created.observation, 'pending_review');
    expect(reviewed.ok).toBe(true);
    const queued = transitionObservationStatus(
      reviewed.observation,
      'corroborated_needs_catalog_update',
    );
    expect(queued.ok).toBe(true);
    expect(queued.observation.history).toHaveLength(3);

    const conflicts = detectRecordConflicts(OFFICIAL_BOARD_RECORDS, [queued.observation]);
    expect(conflicts['cbse-central'].hasUnverifiedFlag).toBe(true);
  });

  it('keeps private notes out of default text and JSON exports and redacts when opted in', () => {
    const comparedRecords = [OFFICIAL_BOARD_RECORDS[0]];
    const privateNotes = [
      { id: 'n1', boardCode: 'CBSE', text: 'Private question Aadhaar 1234 5678 9012', createdAt: '2026-12-25' },
    ];
    const progress = getChecklistProgress([DEFAULT_CHECKLIST_ITEMS[0].id]);
    expect(progress.completed).toBe(1);

    const defaultTxt = buildTextExport({
      comparedRecords,
      privateNotes,
      includePrivateNotes: false,
      referenceDate: REF_DATE,
    });
    expect(defaultTxt).toContain('excluded by default');
    expect(defaultTxt).not.toContain('Private question');

    const optInTxt = buildTextExport({
      comparedRecords,
      privateNotes,
      includePrivateNotes: true,
      referenceDate: REF_DATE,
    });
    expect(optInTxt).toContain('Private question');
    expect(optInTxt).not.toContain('1234 5678 9012');

    const defaultJson = JSON.parse(
      buildJsonExport({
        comparedRecords,
        privateNotes,
        includePrivateNotes: false,
        referenceDate: REF_DATE,
      }),
    );
    expect(defaultJson.privateNotesExcluded).toBe(true);
    expect(defaultJson.lanes[DATA_LANES.PRIVATE_NOTE]).toEqual([]);
  });
});
