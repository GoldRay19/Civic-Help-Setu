import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_CHECKLIST_ITEMS,
  INITIAL_RECORDS,
  JURISDICTION_LEVELS,
  REFERENCE_DATE,
} from './catalog.js';
import {
  applyRecordAmendment,
  assessFreshness,
  buildCsvExport,
  buildJsonExport,
  buildPrintableSummary,
  canPerformReviewAction,
  classifyRejectionSituation,
  createEvidenceEntry,
  detectDuplicates,
  filterRecords,
  getJourneyProgress,
  getRecordHealth,
  transitionReviewStatus,
  validateSourceRecord,
} from './engine.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';

describe('scholarshipBankRejectionNavigator engine (#6098)', () => {
  beforeEach(() => {
    clearDraft('engine-test-key');
  });

  it('keeps national, state, district, municipal, and agency records present and distinct', () => {
    const present = new Set(INITIAL_RECORDS.map((r) => r.jurisdictionLevel));
    for (const level of JURISDICTION_LEVELS) {
      expect(present.has(level)).toBe(true);
    }
    expect(detectDuplicates(INITIAL_RECORDS)).toHaveLength(0);
  });

  it('flags invalid and incomplete records during schema validation', () => {
    const bad = {
      id: '',
      code: 'BAD-1',
      title: 'Broken',
      issuingAuthority: '',
      jurisdictionLevel: 'planet',
      category: 'unknown',
      verificationStatus: 'bogus',
      sourceUrl: 'javascript:alert(1)',
      sourceType: 'unofficial',
      publicationDate: 'bad-date',
      effectiveDate: '',
      lastVerifiedAt: '2026-99-99',
      requiredEvidence: 'not-array',
      optionalEvidence: null,
    };
    const res = validateSourceRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(8);
  });

  it('detects duplicate IDs, duplicate active composite keys, and near-duplicate titles', () => {
    const base = INITIAL_RECORDS[0];
    const dupes = detectDuplicates([
      base,
      { ...base },
      { ...base, id: 'dup-other-id' },
    ]);
    expect(dupes.some((d) => d.type === 'duplicate_id')).toBe(true);
    expect(dupes.some((d) => d.type === 'duplicate_active_rule')).toBe(true);
    expect(dupes.some((d) => d.type === 'duplicate_title')).toBe(true);
  });

  it('computes freshness and flags stale, superseded, conflicting, incomplete, and unavailable records', () => {
    const staleFreshness = assessFreshness(
      { lastVerifiedAt: '2026-04-01' },
      REFERENCE_DATE,
      180
    );
    expect(staleFreshness.isStale).toBe(true);
    expect(staleFreshness.status).toBe('stale');

    const missingFreshness = assessFreshness({ lastVerifiedAt: '' }, REFERENCE_DATE);
    expect(missingFreshness.status).toBe('missing_date');
    expect(missingFreshness.isStale).toBe(true);

    const statuses = INITIAL_RECORDS.map(
      (r) => getRecordHealth(r, INITIAL_RECORDS, REFERENCE_DATE).primaryStatus
    );
    expect(statuses).toContain('current');
    expect(statuses).toContain('stale');
    expect(statuses).toContain('superseded');
    expect(statuses).toContain('conflicting');
    expect(statuses).toContain('incomplete');
    expect(statuses).toContain('unavailable');
  });

  it('separates bank validation failures from eligibility decisions in triage', () => {
    const bank = classifyRejectionSituation({
      sanctionStatus: 'approved_or_sanctioned',
      reportedIssue: 'name_mismatch',
      jurisdictionLevel: 'national',
    });
    expect(bank.classification).toBe('bank_validation_failure');
    expect(bank.isOfficialDecision).toBe(false);
    expect(bank.headline.toLowerCase()).toContain('bank validation');

    const elig = classifyRejectionSituation({
      sanctionStatus: 'defective_or_rejected',
      reportedIssue: 'duplicate_scheme',
      jurisdictionLevel: 'national',
    });
    expect(elig.classification).toBe('eligibility_or_merit_decision');
    expect(elig.isOfficialDecision).toBe(false);
    expect(elig.plainExplanation.toLowerCase()).toContain('will not reverse');

    const unclear = classifyRejectionSituation({
      sanctionStatus: 'unsure',
      reportedIssue: 'unsure',
    });
    expect(unclear.classification).toBe('unclear_needs_triage');
  });

  it('enforces role permissions and records auditable PII-scrubbed transitions', () => {
    const target = INITIAL_RECORDS[0];
    expect(canPerformReviewAction('viewer', 'flag_conflict')).toBe(false);
    expect(canPerformReviewAction('reviewer', 'flag_conflict')).toBe(true);
    expect(canPerformReviewAction('reviewer', 'mark_verified')).toBe(false);
    expect(canPerformReviewAction('maintainer', 'mark_verified')).toBe(true);

    const denied = transitionReviewStatus(target, {
      nextStatus: 'conflicting',
      actorRole: 'viewer',
      reviewerNote: 'Attempted viewer change',
    });
    expect(denied.ok).toBe(false);

    const reviewerDeniedVerify = transitionReviewStatus(target, {
      nextStatus: 'verified',
      actorRole: 'reviewer',
      reviewerNote: 'Reviewer trying to verify',
    });
    expect(reviewerDeniedVerify.ok).toBe(false);

    const allowed = transitionReviewStatus(target, {
      nextStatus: 'conflicting',
      actorRole: 'reviewer',
      reviewerNote: 'Saw conflicting notice; contact learner@example.com',
      timestamp: '2026-12-27T10:00:00Z',
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.redactedSensitiveData).toBe(true);
    expect(allowed.record.verificationStatus).toBe('conflicting');
    expect(allowed.record.reviewerNotes.at(-1).note).toContain('[REDACTED-EMAIL]');
    expect(allowed.record.changeHistory.at(-1).action).toBe('STATUS_CONFLICTING');
  });

  it('creates versioned amendments while keeping the prior record superseded', () => {
    const target = INITIAL_RECORDS[0];
    const denied = applyRecordAmendment(
      target,
      { title: 'Updated Title' },
      { actorRole: 'reviewer', reason: 'Should fail for reviewer' }
    );
    expect(denied.ok).toBe(false);

    const amended = applyRecordAmendment(
      target,
      { title: 'Beneficiary Name Mismatch (v3 Guidance)' },
      {
        actorRole: 'maintainer',
        reason: 'Clarified bank KYC verification note.',
        timestamp: '2026-12-27T12:00:00Z',
      }
    );
    expect(amended.ok).toBe(true);
    expect(amended.supersededRecord.verificationStatus).toBe('superseded');
    expect(amended.supersededRecord.supersededById).toBe(amended.amendedRecord.id);
    expect(amended.amendedRecord.version).toBe(target.version + 1);
    expect(amended.amendedRecord.supersedesId).toBe(target.id);
  });

  it('validates, deduplicates, scrubs PII, and marks evidence entries as user-entered', () => {
    const first = createEvidenceEntry(
      {
        date: '2026-12-20',
        channel: 'Bank branch / official bank desk',
        referenceLabel: 'BANK-TKT-01',
        summary: 'Asked about DBT seeding; avoid otp: 000999',
      },
      []
    );
    expect(first.ok).toBe(true);
    expect(first.hadSensitiveData).toBe(true);
    expect(first.entry.origin).toBe('user_entered');
    expect(first.entry.officiallyConfirmed).toBe(false);
    expect(first.entry.summary).not.toContain('000999');

    const dupe = createEvidenceEntry(
      {
        date: '2026-12-20',
        channel: 'Bank branch / official bank desk',
        referenceLabel: 'BANK-TKT-01',
        summary: first.entry.summary,
      },
      [first.entry]
    );
    expect(dupe.ok).toBe(false);
    expect(dupe.isDuplicate).toBe(true);

    const badRef = createEvidenceEntry(
      {
        date: '2026-12-20',
        channel: 'Official scheme portal',
        referenceLabel: '1111 2222 3333',
        summary: 'Checked status',
      },
      []
    );
    expect(badRef.ok).toBe(false);
  });

  it('filters records by jurisdiction boundary, category, health, and search', () => {
    const stateOnly = filterRecords(INITIAL_RECORDS, { jurisdiction: 'state' });
    expect(stateOnly.length).toBeGreaterThan(0);
    expect(stateOnly.every((r) => r.jurisdictionLevel === 'state')).toBe(true);

    const eligOnly = filterRecords(INITIAL_RECORDS, {
      category: 'eligibility_or_merit_decision',
    });
    expect(eligOnly.every((r) => r.category === 'eligibility_or_merit_decision')).toBe(true);

    const staleOnly = filterRecords(INITIAL_RECORDS, { health: 'stale' }, REFERENCE_DATE);
    expect(staleOnly.some((r) => r.id === 'state-up-stale-circular')).toBe(true);

    const noMatch = filterRecords(INITIAL_RECORDS, { query: 'zzz-no-such-term' });
    expect(noMatch).toHaveLength(0);
  });

  it('separates official references from user-entered notes in printable, JSON, and CSV exports', () => {
    const progress = getJourneyProgress(DEFAULT_CHECKLIST_ITEMS, ['read-exact-status']);
    expect(progress.completed).toBe(1);
    expect(progress.total).toBe(DEFAULT_CHECKLIST_ITEMS.length);

    const triageAnswers = {
      sanctionStatus: 'approved_or_sanctioned',
      reportedIssue: 'name_mismatch',
      jurisdictionLevel: 'national',
    };
    const triageResult = classifyRejectionSituation(triageAnswers);

    const summary = buildPrintableSummary({
      triageAnswers,
      triageResult,
      checklistItems: DEFAULT_CHECKLIST_ITEMS,
      completedIds: ['read-exact-status'],
      chronology: [],
      privateNotes: 'note with password=demo-secret',
      referencedRecords: [INITIAL_RECORDS[0]],
    });
    expect(summary).toContain('NOT OFFICIAL CASE STATUS');
    expect(summary).not.toContain('demo-secret');

    const json = JSON.parse(
      buildJsonExport({
        records: INITIAL_RECORDS,
        triageAnswers,
        triageResult,
        completedIds: ['read-exact-status'],
        chronology: [],
        privateNotes: 'email learner@example.com',
      })
    );
    expect(json.userEnteredData.officiallyConfirmed).toBe(false);
    expect(json.userEnteredData.privateNotesRedacted).not.toContain('learner@example.com');
    expect(Array.isArray(json.officialReferences)).toBe(true);

    const csv = buildCsvExport([{ ...INITIAL_RECORDS[0], title: '=EVIL()' }]);
    expect(csv).toContain('"\'=EVIL()"');
  });

  it('persists and recovers local drafts cleanly', () => {
    const saved = saveDraft('engine-test-key', { privateNotes: 'Draft note' });
    expect(saved.ok).toBe(true);
    const loaded = loadDraft('engine-test-key');
    expect(loaded.recovered).toBe(true);
    expect(loaded.state.privateNotes).toBe('Draft note');
    clearDraft('engine-test-key');
    expect(loadDraft('engine-test-key').recovered).toBe(false);
  });
});
