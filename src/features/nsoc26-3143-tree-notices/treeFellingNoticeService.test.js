import { describe, expect, it } from 'vitest';
import {
  amendTreeNotice,
  createObjectionDraft,
  createTreeNotice,
  daysUntilDeadline,
  findTreeNoticeConflicts,
  getDeadlineState,
  getTreeCitizenParticipationNotice,
  getTreeJurisdictionProfile,
  getTreeJurisdictionSourceState,
  TREE_JURISDICTION_PROFILES,
  TREE_STATES_AND_UTS,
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

describe('State-specific tree protection laws and appeal routes', () => {
  it('provides distinct Delhi, Maharashtra, Karnataka and Tamil Nadu hill-area legal profiles', () => {
    expect(TREE_JURISDICTION_PROFILES.map((item) => item.state)).toEqual(['Delhi', 'Maharashtra', 'Karnataka', 'Tamil Nadu']);
    expect(getTreeJurisdictionProfile('Delhi').statute).toContain('Delhi Preservation of Trees Act');
    expect(getTreeJurisdictionProfile('Maharashtra').statute).toContain('Maharashtra (Urban Areas)');
    expect(getTreeJurisdictionProfile('Karnataka').statute).toContain('Karnataka Preservation of Trees Act');
    expect(getTreeJurisdictionProfile('Tamil Nadu').status).toBe('limited-scope');
    expect(getTreeJurisdictionProfile('Tamil Nadu').caution).toContain('scheduled hill areas');
  });

  it('describes jurisdiction-specific objection and appeal routes without blending deadlines', () => {
    expect(getTreeCitizenParticipationNotice('Delhi')).toContain('50+ trees');
    expect(getTreeCitizenParticipationNotice('Maharashtra')).toContain('seven-day');
    expect(getTreeCitizenParticipationNotice('Karnataka')).toContain('more than 50 trees');
    expect(getTreeCitizenParticipationNotice('Tamil Nadu')).toContain('does not provide a universal public objection window');
    expect(getTreeJurisdictionProfile('Delhi').appealRoute).toContain('30 days');
    expect(getTreeJurisdictionProfile('Maharashtra').appealRoute).toContain('15 days');
    expect(getTreeJurisdictionProfile('Karnataka').appealRoute).toContain('30 days');
    expect(getTreeJurisdictionProfile('Tamil Nadu').appealRoute).toContain('two months');
  });

  it('covers all States and UTs and marks unverified jurisdictions without inventing law', () => {
    expect(TREE_STATES_AND_UTS).toHaveLength(36);
    const unknown = getTreeJurisdictionProfile('Odisha');
    expect(unknown.status).toBe('not-verified');
    expect(unknown.appealRoute).toContain('No appeal deadline is preloaded');
  });

  it('links official law and forest department sources and labels limited-scope data', () => {
    for (const profile of TREE_JURISDICTION_PROFILES) {
      expect(profile.sources.length).toBeGreaterThan(0);
      expect(profile.sources.every((source) => source.url.startsWith('https://'))).toBe(true);
      expect(getTreeJurisdictionSourceState(profile).label.length).toBeGreaterThan(0);
    }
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
