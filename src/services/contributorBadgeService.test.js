import { describe, it, expect, beforeEach } from 'vitest';
import {
  BADGE_DEFINITIONS,
  RANK_BADGE_DEFINITIONS,
  getAllBadgeCatalogue,
  getBadgeDefinition,
  getRankBadgeForTier,
  generateEvidenceDigest,
  validateContributionUrl,
  sanitizeEvidence,
  formatEarnedDate,
  evaluateBadgeCriteria,
  evaluateRankBadge,
  evaluateContributorBadges,
  createCorrectionRequestPayload,
  ContributorBadgeLedger
} from './contributorBadgeService.js';
import { CONTRIBUTOR_TIERS } from './contributorRankingService.js';

describe('contributorBadgeService', () => {
  describe('catalogue integrity & separation of milestones vs ranks', () => {
    it('defines all 10 achievement milestone badges and 5 rank badges separately', () => {
      const catalogue = getAllBadgeCatalogue();
      expect(Object.keys(BADGE_DEFINITIONS).length).toBe(10);
      expect(Object.keys(RANK_BADGE_DEFINITIONS).length).toBe(5);
      expect(catalogue.milestones.length).toBe(10);
      expect(catalogue.ranks.length).toBe(5);

      const milestoneIds = new Set(catalogue.milestones.map((b) => b.id));
      const rankIds = new Set(catalogue.ranks.map((r) => r.id));

      for (const id of rankIds) {
        expect(milestoneIds.has(id)).toBe(false);
      }

      for (const def of catalogue.milestones) {
        expect(def.badgeType).toBe('milestone');
        expect(def.assetId).toBeTruthy();
        expect(def.shape).toBeTruthy();
        expect(def.icon).toBeTruthy();
        expect(def.meaning).toBeTruthy();
        expect(def.criteriaSummary).toBeTruthy();
        expect(def.howToEarn).toBeTruthy();
        expect(Array.isArray(def.eligibilityRules)).toBe(true);
        expect(def.eligibilityRules.length).toBeGreaterThan(0);
      }

      for (const def of catalogue.ranks) {
        expect(def.badgeType).toBe('rank');
        expect(def.assetId).toBeTruthy();
        expect(def.shape).toBeTruthy();
        expect(def.distinctionNote).toBeTruthy();
      }
    });

    it('resolves definitions and rank tiers accurately', () => {
      expect(getBadgeDefinition('FIRST_MERGED_PR')?.name).toBe('First Voyage');
      expect(getBadgeDefinition('RANK_FELLOW')?.tier).toBe(CONTRIBUTOR_TIERS.FELLOW);
      expect(getBadgeDefinition('DOES_NOT_EXIST')).toBeNull();
      expect(getRankBadgeForTier(CONTRIBUTOR_TIERS.BUILDER).id).toBe('RANK_BUILDER');
      expect(getRankBadgeForTier('UNKNOWN').id).toBe('RANK_INITIATE');
    });
  });

  describe('generateEvidenceDigest', () => {
    it('produces deterministic hexadecimal digests for identical evidence', () => {
      const evidence = {
        prNumber: 936,
        commitSha: 'abcdef1234567890',
        author: 'civic-contributor',
        timestamp: 1700000000000
      };

      const d1 = generateEvidenceDigest(evidence);
      const d2 = generateEvidenceDigest(evidence);
      expect(d1).toBe(d2);
      expect(d1).toMatch(/^dig_[a-f0-9]{8}$/);
    });
  });

  describe('security & privacy guards', () => {
    it('accepts only safe GitHub repository URLs and rejects unsafe schemes or external hosts', () => {
      expect(
        validateContributionUrl('https://github.com/GoldRay19/Civic-Help-Setu/pull/6557')
      ).toBe('https://github.com/GoldRay19/Civic-Help-Setu/pull/6557');
      expect(validateContributionUrl('javascript:alert(1)')).toBeNull();
      expect(validateContributionUrl('http://github.com/GoldRay19/Civic-Help-Setu/pull/1')).toBeNull();
      expect(validateContributionUrl('https://evil.example.com/GoldRay19/Civic-Help-Setu/pull/1')).toBeNull();
      expect(validateContributionUrl('https://github.com/OtherOwner/OtherRepo/pull/1')).toBeNull();
    });

    it('strips personal data and private review contents from evidence', () => {
      const clean = sanitizeEvidence({
        prNumber: 42,
        commitSha: '1234567abcdef',
        email: 'secret@example.com',
        ipAddress: '10.0.0.1',
        privateReviewBody: 'Internal reviewer comment',
        location: 'Mumbai',
        url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/42'
      });

      expect(clean.prNumber).toBe(42);
      expect(clean.qualifyingLinks).toHaveLength(1);
      expect(clean).not.toHaveProperty('email');
      expect(clean).not.toHaveProperty('ipAddress');
      expect(clean).not.toHaveProperty('privateReviewBody');
      expect(clean).not.toHaveProperty('location');
    });

    it('formats dates cleanly and safely', () => {
      expect(formatEarnedDate(Date.UTC(2026, 11, 27))).toBe('Dec 27, 2026');
      expect(formatEarnedDate('not-a-date')).toBe('Date unavailable');
      expect(formatEarnedDate(null)).toBe('Date unavailable');
    });

    it('builds safe correction request URLs without personal data instructions bypassed', () => {
      const req = createCorrectionRequestPayload({
        username: 'asha_dev',
        badgeId: 'CIVIC_RESEARCHER',
        issueType: 'missing_badge',
        prNumbers: [101, 101, -5, 202],
        reason: 'PRs verified and merged'
      });

      expect(req.prNumbers).toEqual([101, 202]);
      expect(req.issueUrl).toContain('https://github.com/GoldRay19/Civic-Help-Setu/issues/new?');
      expect(req.issueUrl).toContain('CIVIC_RESEARCHER');
    });
  });

  describe('evaluateBadgeCriteria', () => {
    it('evaluates FIRST_MERGED_PR based on merged PR count', () => {
      expect(evaluateBadgeCriteria('FIRST_MERGED_PR', { mergedPRCount: 0 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('FIRST_MERGED_PR', { mergedPRCount: 1 }).qualified).toBe(true);
    });

    it('evaluates DOC_STEWARD requiring at least 3 documentation changes', () => {
      expect(evaluateBadgeCriteria('DOC_STEWARD', { docsEditedCount: 2 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('DOC_STEWARD', { docsEditedCount: 3 }).qualified).toBe(true);
    });

    it('evaluates ACCESSIBILITY_ADVOCATE requiring accessibility labels', () => {
      expect(evaluateBadgeCriteria('ACCESSIBILITY_ADVOCATE', { hasAccessibilityTag: false }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('ACCESSIBILITY_ADVOCATE', { hasAccessibilityTag: true }).qualified).toBe(true);
    });

    it('evaluates CIVIC_RESEARCHER requiring civic research tag or count', () => {
      expect(evaluateBadgeCriteria('CIVIC_RESEARCHER', { civicResearchPRCount: 0 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('CIVIC_RESEARCHER', { civicResearchPRCount: 1 }).qualified).toBe(true);
    });

    it('evaluates BUG_SQUASHER requiring at least 2 merged bugfix PRs', () => {
      expect(evaluateBadgeCriteria('BUG_SQUASHER', { mergedBugfixPRs: 1 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('BUG_SQUASHER', { mergedBugfixPRs: 2 }).qualified).toBe(true);
    });

    it('evaluates FEATURE_BUILDER requiring at least 2 merged feature PRs', () => {
      expect(evaluateBadgeCriteria('FEATURE_BUILDER', { mergedFeaturePRs: 1 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('FEATURE_BUILDER', { mergedFeaturePRs: 2 }).qualified).toBe(true);
    });

    it('evaluates TEST_GUARDIAN requiring at least 5 authored test cases', () => {
      expect(evaluateBadgeCriteria('TEST_GUARDIAN', { testsAuthored: 4 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('TEST_GUARDIAN', { testsAuthored: 6 }).qualified).toBe(true);
    });

    it('evaluates SECURITY_SENTINEL requiring security hardening tag', () => {
      expect(evaluateBadgeCriteria('SECURITY_SENTINEL', { hasSecurityTag: false }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('SECURITY_SENTINEL', { hasSecurityTag: true }).qualified).toBe(true);
    });

    it('evaluates REVIEW_ALLY requiring at least 3 constructive public reviews', () => {
      expect(evaluateBadgeCriteria('REVIEW_ALLY', { publicReviewsConducted: 2 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('REVIEW_ALLY', { publicReviewsConducted: 3 }).qualified).toBe(true);
    });

    it('evaluates SUSTAINED_STEWARD requiring 4 active weeks or 2 active months', () => {
      expect(evaluateBadgeCriteria('SUSTAINED_STEWARD', { activeWeeks: 3, activeMonths: 1 }).qualified).toBe(false);
      expect(evaluateBadgeCriteria('SUSTAINED_STEWARD', { activeWeeks: 4, activeMonths: 1 }).qualified).toBe(true);
      expect(evaluateBadgeCriteria('SUSTAINED_STEWARD', { activeWeeks: 2, activeMonths: 2 }).qualified).toBe(true);
    });

    it('returns false for unknown badge IDs', () => {
      expect(evaluateBadgeCriteria('UNKNOWN_BADGE', {}).qualified).toBe(false);
    });
  });

  describe('evaluateRankBadge', () => {
    it('evaluates rank tiers independently using ranking service scoring', () => {
      const rank = evaluateRankBadge({
        username: 'maya_civic',
        mergedFeaturePRs: 2,
        mergedBugfixPRs: 2
      });
      expect(rank.badgeType).toBe('rank');
      expect(rank.tier).toBe(CONTRIBUTOR_TIERS.BUILDER);
      expect(rank.badgeId).toBe('RANK_BUILDER');
      expect(rank.totalScore).toBe(86);
    });

    it('excludes bots from rank badges', () => {
      const rank = evaluateRankBadge({ username: 'dependabot[bot]', mergedFeaturePRs: 20 });
      expect(rank.isBot).toBe(true);
      expect(rank.badgeId).toBeNull();
    });
  });

  describe('evaluateContributorBadges (reproducibility, duplicates, privacy, revocations)', () => {
    const sampleEvents = [
      {
        eventId: 'ev-1',
        type: 'merged_pr',
        username: 'asha_dev',
        prNumber: 101,
        commitSha: 'aaaa1111bbbb2222',
        status: 'merged',
        timestamp: '2026-01-05T10:00:00Z',
        tags: ['feature', 'a11y'],
        docsEditedCount: 2,
        testsAuthored: 3
      },
      {
        eventId: 'ev-2',
        type: 'merged_pr',
        username: 'asha_dev',
        prNumber: 102,
        commitSha: 'cccc3333dddd4444',
        status: 'merged',
        timestamp: '2026-02-10T12:00:00Z',
        tags: ['feature', 'civic-research'],
        docsEditedCount: 1,
        testsAuthored: 2
      },
      {
        eventId: 'ev-3',
        type: 'code_review',
        username: 'asha_dev',
        prNumber: 200,
        status: 'approved',
        timestamp: '2026-02-12T08:00:00Z',
        commentBody: 'Consider adding focus restoration on dialog close.'
      },
      {
        eventId: 'ev-4',
        type: 'code_review',
        username: 'asha_dev',
        prNumber: 201,
        status: 'approved',
        timestamp: '2026-02-14T08:00:00Z',
        commentBody: 'Missing error state announcement for screen readers.'
      },
      {
        eventId: 'ev-5',
        type: 'code_review',
        username: 'asha_dev',
        prNumber: 202,
        status: 'approved',
        timestamp: '2026-02-16T08:00:00Z',
        commentBody: 'This branch could avoid mutating the shared array.'
      }
    ];

    it('produces identical milestone awards and digests regardless of event order', () => {
      const forward = evaluateContributorBadges('asha_dev', sampleEvents);
      const reversed = evaluateContributorBadges('asha_dev', [...sampleEvents].reverse());

      expect(forward.milestones.map((m) => m.badgeId)).toEqual(reversed.milestones.map((m) => m.badgeId));
      expect(forward.milestones.map((m) => m.evidence.digest)).toEqual(reversed.milestones.map((m) => m.evidence.digest));
      expect(forward.rank.badgeId).toBe(reversed.rank.badgeId);
      expect(forward.rank.totalScore).toBe(reversed.rank.totalScore);

      const ids = forward.milestones.map((m) => m.badgeId);
      expect(ids).toContain('FIRST_MERGED_PR');
      expect(ids).toContain('DOC_STEWARD');
      expect(ids).toContain('ACCESSIBILITY_ADVOCATE');
      expect(ids).toContain('CIVIC_RESEARCHER');
      expect(ids).toContain('FEATURE_BUILDER');
      expect(ids).toContain('TEST_GUARDIAN');
      expect(ids).toContain('REVIEW_ALLY');
      expect(ids).toContain('SUSTAINED_STEWARD');
    });

    it('deduplicates repeated events and repeated PR references', () => {
      const doubled = [...sampleEvents, ...sampleEvents, { ...sampleEvents[0], eventId: undefined }];
      const res = evaluateContributorBadges('asha_dev', doubled);
      expect(res.deduplicatedCount).toBeGreaterThanOrEqual(sampleEvents.length);
      expect(res.summary.mergedPRCount).toBe(2);
      expect(res.summary.publicReviewsConducted).toBe(3);
    });

    it('excludes private reviews, trivial comments, draft/spam PRs, and reverted PRs', () => {
      const noisyEvents = [
        {
          eventId: 'r-priv',
          type: 'code_review',
          username: 'kiran',
          prNumber: 300,
          status: 'approved',
          isPrivate: true,
          timestamp: '2026-03-01T10:00:00Z'
        },
        {
          eventId: 'r-lgtm',
          type: 'code_review',
          username: 'kiran',
          prNumber: 301,
          status: 'approved',
          commentBody: 'LGTM!',
          timestamp: '2026-03-02T10:00:00Z'
        },
        {
          eventId: 'p-draft',
          type: 'merged_pr',
          username: 'kiran',
          prNumber: 302,
          status: 'draft',
          tags: ['security'],
          timestamp: '2026-03-03T10:00:00Z'
        },
        {
          eventId: 'p-spam',
          type: 'merged_pr',
          username: 'kiran',
          prNumber: 303,
          status: 'spam',
          timestamp: '2026-03-04T10:00:00Z'
        },
        {
          eventId: 'p-good-then-reverted',
          type: 'merged_pr',
          username: 'kiran',
          prNumber: 304,
          status: 'merged',
          tags: ['security'],
          timestamp: '2026-03-05T10:00:00Z'
        },
        {
          eventId: 'p-revert-notice',
          type: 'merged_pr',
          username: 'kiran',
          prNumber: 304,
          status: 'reverted',
          timestamp: '2026-03-06T10:00:00Z'
        }
      ];

      const res = evaluateContributorBadges('kiran', noisyEvents);
      expect(res.milestones).toHaveLength(0);
      expect(res.summary.mergedPRCount).toBe(0);
      expect(res.summary.publicReviewsConducted).toBe(0);
      expect(res.excludedEvents.length).toBeGreaterThanOrEqual(5);
    });

    it('excludes automated bot accounts completely', () => {
      const res = evaluateContributorBadges('renovate[bot]', [
        {
          eventId: 'b-1',
          type: 'merged_pr',
          username: 'renovate[bot]',
          prNumber: 999,
          status: 'merged',
          timestamp: '2026-03-01T10:00:00Z'
        }
      ]);
      expect(res.isBot).toBe(true);
      expect(res.milestones).toHaveLength(0);
      expect(res.rank.badgeId).toBeNull();
    });
  });

  describe('ContributorBadgeLedger', () => {
    let ledger;

    beforeEach(() => {
      ledger = new ContributorBadgeLedger();
    });

    it('awards badge with verifiable evidence digest', () => {
      const grant = ledger.awardBadge('contributor_raj', 'FIRST_MERGED_PR', {
        prNumber: 42,
        commitSha: '9a8b7c6d5e4f',
        timestamp: 1710000000000
      });

      expect(grant.badgeId).toBe('FIRST_MERGED_PR');
      expect(grant.badgeType).toBe('milestone');
      expect(grant.username).toBe('contributor_raj');
      expect(grant.evidence.digest).toMatch(/^dig_/);
      expect(grant.evidence.prNumber).toBe(42);
      expect(grant.evidence.qualifyingLinks[0].url).toBe('https://github.com/GoldRay19/Civic-Help-Setu/pull/42');

      const badges = ledger.getBadgesForUser('contributor_raj');
      expect(badges.length).toBe(1);
    });

    it('prevents duplicate awarding of the same badge to the same user (case-insensitive)', () => {
      ledger.awardBadge('user_bob', 'DOC_STEWARD', { prNumber: 101 });
      ledger.awardBadge('User_Bob', 'DOC_STEWARD', { prNumber: 102 });

      const badges = ledger.getBadgesForUser('user_bob');
      expect(badges.length).toBe(1);
    });

    it('throws error when awarding non-existent badge or rank badge as milestone', () => {
      expect(() => {
        ledger.awardBadge('user_bob', 'NON_EXISTENT_BADGE', {});
      }).toThrow(/Invalid badge ID/);

      expect(() => {
        ledger.awardBadge('user_bob', 'RANK_BUILDER', {});
      }).toThrow(/Invalid badge ID/);
    });

    it('records revocation tombstones and reconciles reverted contributions cleanly', () => {
      const initialEvents = [
        {
          eventId: 'ev-a',
          type: 'merged_pr',
          username: 'dev_one',
          prNumber: 55,
          commitSha: 'abcd1234',
          status: 'merged',
          tags: ['security'],
          timestamp: '2026-04-01T10:00:00Z'
        }
      ];

      ledger.reconcileFromActivity('dev_one', initialEvents);
      expect(ledger.getMilestonesForUser('dev_one').map((b) => b.badgeId)).toEqual([
        'FIRST_MERGED_PR',
        'SECURITY_SENTINEL'
      ]);
      expect(ledger.getRankForUser('dev_one')?.tier).toBe(CONTRIBUTOR_TIERS.INITIATE);

      // Revert PR #55
      ledger.reconcileFromActivity('dev_one', [
        ...initialEvents,
        {
          eventId: 'ev-a-rev',
          type: 'merged_pr',
          username: 'dev_one',
          prNumber: 55,
          status: 'reverted',
          timestamp: '2026-04-02T10:00:00Z'
        }
      ]);

      expect(ledger.getMilestonesForUser('dev_one')).toHaveLength(0);
      const exported = ledger.exportPortableRecord('dev_one');
      expect(exported.revokedMilestones.length).toBe(2);
      expect(exported.revokedMilestones[0].tombstone.revertedPrNumber).toBe(55);
      expect(exported.auditLog.some((entry) => entry.action === 'REVOKED')).toBe(true);
    });

    it('rejects bots during direct awardBadge calls', () => {
      expect(() => {
        ledger.awardBadge('dependabot[bot]', 'FIRST_MERGED_PR', { prNumber: 1 });
      }).toThrow(/bot/i);
    });
  });
});
