import { describe, expect, it } from 'vitest';
import {
  CHANGE_TYPES,
  DOCUMENT_CATEGORIES,
  RECORD_KINDS,
  addTimelineEvent,
  buildPreparationExport,
  getSourceFreshness,
  validateNoticeRecord,
  upsertNoticeRecord,
} from './model.js';

const notice = (overrides = {}) => ({
  recordKind: RECORD_KINDS.OFFICIAL_NOTICE,
  title: 'District route consultation notice',
  authority: 'Authority named in notice',
  state: 'Example State',
  district: 'Example District',
  locality: 'Central ward area',
  route: 'Corridor A',
  changeType: 'stop_removal',
  summary: 'Notice describes a proposed stop relocation.',
  sourceTitle: 'Route consultation notice',
  sourceUrl: 'https://transport.example/notices/route-change',
  publicationDate: '2026-01-01',
  effectiveDate: '',
  consultationDeadline: '',
  lastVerifiedDate: '',
  sourceStatus: 'unverified',
  correctionRouteLabel: '',
  correctionRouteUrl: '',
  supersedesId: '',
  ...overrides,
});

describe('district transport consultation model', () => {
  it('requires source and jurisdiction fields without inventing dates or authority routes', () => {
    expect(validateNoticeRecord(notice()).valid).toBe(true);
    expect(validateNoticeRecord(notice({ sourceUrl: 'http://transport.example.gov.in/notice' })).valid).toBe(false);
    expect(validateNoticeRecord(notice({ publicationDate: '2026-02-30' })).valid).toBe(false);
    expect(validateNoticeRecord(notice({ consultationDeadline: 'not-known' })).valid).toBe(false);
    expect(validateNoticeRecord(notice({ sourceUrl: '', sourceStatus: 'unverified' })).valid).toBe(false);
    expect(validateNoticeRecord(notice({ submissionChannel: 'Online objection portal' })).valid).toBe(false);
    expect(validateNoticeRecord(notice({ submissionChannel: 'Online objection portal', submissionRouteUrl: 'https://transport.example/submit' })).valid).toBe(true);
    expect(validateNoticeRecord(notice({ correctionRouteLabel: 'Report a correction' })).valid).toBe(false);
  });

  it('labels source freshness conservatively and does not treat a user check as independent verification', () => {
    const record = validateNoticeRecord(notice({ lastVerifiedDate: '2026-01-01' })).value;
    expect(getSourceFreshness(record, '2026-04-01')).toBe('user_checked');
    expect(getSourceFreshness(record, '2026-04-02')).toBe('stale');
    expect(getSourceFreshness({ ...record, lastVerifiedDate: '' }, '2026-04-01')).toBe('unverified');
    expect(getSourceFreshness({ ...record, sourceStatus: 'conflicting' }, '2026-01-02')).toBe('conflicting');
  });

  it('keeps record kinds separate, adds local versions, and rejects unsafe input and unsupported supersession', () => {
    const first = upsertNoticeRecord([], notice());
    expect(first.valid).toBe(true);
    expect(first.record.recordKind).toBe(RECORD_KINDS.OFFICIAL_NOTICE);
    const update = upsertNoticeRecord(first.records, { ...first.record, summary: 'Updated wording from the source notice.' });
    expect(update.record.version).toBe(2);
    expect(update.record.history).toHaveLength(1);
    expect(upsertNoticeRecord([], notice({ summary: 'Call me at 9876543210' })).valid).toBe(false);
    expect(upsertNoticeRecord(first.records, notice({ supersedesId: 'missing-record-id' })).valid).toBe(false);
    expect(CHANGE_TYPES.route_withdrawal).toBeTruthy();
    expect(DOCUMENT_CATEGORIES.acknowledgement).toBeTruthy();
  });

  it('records chronology by selected notice and rejects duplicates, unsafe notes, and forward links', () => {
    const first = addTimelineEvent([], {
      noticeId: 'notice-a', date: '2026-01-02', stage: 'submission_recorded', actor: 'resident',
      recordKind: RECORD_KINDS.USER_NOTE, note: 'Resident recorded a comment submission.',
    });
    expect(first.valid).toBe(true);
    const second = addTimelineEvent(first.events, {
      noticeId: 'notice-a', date: '2026-01-03', stage: 'acknowledgement_recorded', actor: 'operator',
      recordKind: RECORD_KINDS.OFFICIAL_NOTICE, relatedEventId: first.value.id, note: 'Acknowledgement entered by resident.',
    });
    expect(second.valid).toBe(true);
    expect(addTimelineEvent(second.events, {
      noticeId: 'notice-a', date: '2026-01-03', stage: 'acknowledgement_recorded', actor: 'operator',
      recordKind: RECORD_KINDS.OFFICIAL_NOTICE, relatedEventId: first.value.id, note: 'Acknowledgement entered by resident.',
    }).valid).toBe(false);
    expect(addTimelineEvent(second.events, {
      noticeId: 'notice-a', date: '2026-01-01', stage: 'response_recorded', actor: 'operator',
      recordKind: RECORD_KINDS.OFFICIAL_NOTICE, relatedEventId: first.value.id,
    }).valid).toBe(false);
    expect(addTimelineEvent([], {
      noticeId: 'notice-a', date: '2026-01-02', stage: 'submission_recorded', actor: 'resident',
      recordKind: RECORD_KINDS.USER_NOTE, note: 'OTP 223344',
    }).valid).toBe(false);
  });

  it('exports provenance and user-entered process history while leaving missing dates unknown', () => {
    const saved = validateNoticeRecord(notice()).value;
    const result = addTimelineEvent([], {
      noticeId: saved.id, date: '2026-01-02', stage: 'notice_reviewed', actor: 'resident',
      recordKind: RECORD_KINDS.USER_NOTE, note: 'Checked the notice copy.',
    });
    const summary = buildPreparationExport({ notice: saved, events: result.events, draft: 'Please clarify the stop change.', generatedAt: '2026-01-03' });
    expect(summary).toContain('Official source URL (entered by user): https://transport.example/notices/route-change');
    expect(summary).toContain('Effective date: Not stated');
    expect(summary).toContain('Consultation date/deadline: Not stated; do not infer');
    expect(summary).toContain('USER-ENTERED; NOT INDEPENDENTLY VERIFIED');
    expect(summary).toContain('DRAFT (USER-AUTHORED; REVIEW BEFORE COPYING OR SHARING)');
  });
});
