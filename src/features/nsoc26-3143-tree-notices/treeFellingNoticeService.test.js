import { describe, expect, it } from 'vitest';
import {
  amendTreeNotice,
  createObjectionDraft,
  createTreeNotice,
  daysUntilDeadline,
  findTreeNoticeConflicts,
  getDeadlineState,
  validateAttachmentFile,
  validateTreeNotice,
} from './treeFellingNoticeService';

const noticeInput = {
  jurisdiction: 'Example City',
  applicationReference: 'TREE/2026/014',
  treeDescription: 'Three mature roadside trees',
  locationDescription: 'Public road near Ward 6 park',
  objectionDeadline: '2026-12-31',
  purpose: 'Road widening project',
  source: {
    authority: 'Municipal Tree Officer',
    url: 'https://example.gov.in/tree/notice/014',
    publishedAt: '2026-12-20',
    checkedAt: '2026-12-22',
  },
};

describe('tree-felling notice and deadline handling', () => {
  it('requires all notice reference, location, deadline and source fields', () => {
    expect(validateTreeNotice(noticeInput)).toEqual([]);
    expect(validateTreeNotice({ ...noticeInput, applicationReference: '', objectionDeadline: '' }).length).toBeGreaterThan(0);
  });

  it('calculates deadlines using date-only UTC boundaries', () => {
    expect(daysUntilDeadline('2026-12-29', '2026-12-28')).toBe(1);
    expect(daysUntilDeadline('2026-12-28', '2026-12-28')).toBe(0);
    expect(daysUntilDeadline('2026-12-27', '2026-12-28')).toBe(-1);
    expect(getDeadlineState('2026-12-28', '2026-12-28').status).toBe('today');
    expect(getDeadlineState('2026-12-27', '2026-12-28').status).toBe('passed');
  });

  it('records notice amendments as a new revision and preserves the previous deadline', () => {
    const notice = createTreeNotice(noticeInput, 'notice-1').notice;
    const amended = amendTreeNotice(notice, {
      objectionDeadline: '2027-01-05',
      reason: 'Amended notice published by authority',
    }, 'amendment-1');
    expect(amended.ok).toBe(true);
    expect(amended.notice.revision).toBe(2);
    expect(amended.notice.amendmentHistory[0]).toMatchObject({
      previousDeadline: '2026-12-31',
      nextDeadline: '2027-01-05',
    });
  });

  it('detects conflicting duplicate application references only within the same jurisdiction', () => {
    const first = createTreeNotice(noticeInput, 'notice-1').notice;
    const conflict = createTreeNotice({ ...noticeInput, objectionDeadline: '2027-01-05' }, 'notice-2').notice;
    const otherJurisdiction = createTreeNotice({ ...noticeInput, jurisdiction: 'Other City', objectionDeadline: '2027-01-05' }, 'notice-3').notice;
    expect(findTreeNoticeConflicts([first, conflict])).toHaveLength(1);
    expect(findTreeNoticeConflicts([first, otherJurisdiction])).toHaveLength(0);
  });
});

describe('factual objection drafts and attachment privacy', () => {
  it('separates observations, assumptions and requested action', () => {
    const result = createObjectionDraft({
      noticeId: 'notice-1',
      observations: 'The notice lists three roadside trees.',
      assumptions: 'The alternative alignment has not been explained.',
      requestedAction: 'Please provide the permission order and site assessment.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-not-submitted');
    expect(createObjectionDraft({ noticeId: 'notice-1', observations: '', requestedAction: '' }).ok).toBe(false);
  });

  it('rejects personal details in public objection content', () => {
    expect(createObjectionDraft({
      noticeId: 'notice-1',
      observations: 'Phone number 9999999999',
      requestedAction: 'Provide the order.',
    }).ok).toBe(false);
  });

  it('accepts only bounded raster image types for metadata-stripped re-encoding', () => {
    expect(validateAttachmentFile({ type: 'image/jpeg', size: 1024 }).ok).toBe(true);
    expect(validateAttachmentFile({ type: 'image/svg+xml', size: 1024 }).ok).toBe(false);
    expect(validateAttachmentFile({ type: 'image/png', size: 9 * 1024 * 1024 }).ok).toBe(false);
  });
});
