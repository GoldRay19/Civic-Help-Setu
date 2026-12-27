import { describe, it, expect, vi } from 'vitest';
import {
  ONBOARDING_STATUSES,
  ONBOARDING_STORAGE_KEY,
  ISSUES_CACHE_KEY,
  INTEREST_AREAS,
  RANK_CRITERIA_GUIDE,
  BADGE_CATALOGUE_GUIDE,
  CERTIFICATE_ELIGIBILITY_GUIDE,
  MILESTONE_DEFINITIONS,
  DEFAULT_PROFILE,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_BIO_LENGTH,
  REPO_BASE_URL,
  createDefaultOnboardingState,
  loadOnboardingState,
  saveOnboardingState,
  normalizeProfile,
  getProfileCompletionSummary,
  updateOnboardingProfile,
  markStepVisited,
  dismissOnboarding,
  revisitOnboarding,
  completeOnboarding,
  acknowledgeCelebration,
  normalizeGitHubEvent,
  processContributorEvents,
  shouldShowWelcomePanel,
  buildWelcomeGreeting,
  getFallbackIssueLinks,
  fetchRecommendedIssues,
  fetchContributorPublicEvents,
  isSafeGitHubUrl,
  sanitizeGitHubUsername,
} from './contributorOnboardingService.js';
import { CONTRIBUTOR_TIERS } from './contributorRankingService.js';
import { BADGE_DEFINITIONS } from './contributorBadgeService.js';
import { VISIBILITY_OPTIONS } from './contributionPassportService.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
}

describe('contributorOnboardingService (#6560)', () => {
  describe('conservative privacy defaults and optional profile handling', () => {
    it('starts with private visibility and all optional sharing toggles turned off', () => {
      const state = createDefaultOnboardingState();
      expect(state.status).toBe(ONBOARDING_STATUSES.NOT_STARTED);
      expect(state.profile.visibility).toBe(VISIBILITY_OPTIONS.PRIVATE);
      expect(state.profile.showContributionCount).toBe(false);
      expect(state.profile.showActivityTimestamps).toBe(false);
      expect(state.profile.allowMentorSuggestions).toBe(false);
      expect(state.profile.displayName).toBe('');
      expect(state.profile.bio).toBe('');
      expect(state.profile.interests).toEqual([]);
    });

    it('sanitizes profile inputs, removes invalid interests, and preserves conservative defaults', () => {
      const normalized = normalizeProfile({
        displayName: '  Asha\u0007 Patel  '.repeat(10),
        bio: 'Civic researcher\u0000 interested in docs. '.repeat(12),
        interests: ['documentation', 'documentation', 'invalid-area', 'accessibility'],
        visibility: 'EVERYONE_INVALID',
        showContributionCount: 'yes', // non-boolean must stay false
        showActivityTimestamps: true,
      });

      expect(normalized.displayName.length).toBeLessThanOrEqual(MAX_DISPLAY_NAME_LENGTH);
      expect(normalized.displayName).not.toContain('\u0007');
      expect(normalized.bio.length).toBeLessThanOrEqual(MAX_BIO_LENGTH);
      expect(normalized.bio).not.toContain('\u0000');
      expect(normalized.interests).toEqual(['documentation', 'accessibility']);
      expect(normalized.visibility).toBe(VISIBILITY_OPTIONS.PRIVATE);
      expect(normalized.showContributionCount).toBe(false);
      expect(normalized.showActivityTimestamps).toBe(true);
      expect(normalized.allowMentorSuggestions).toBe(false);
    });

    it('identifies incomplete profiles without treating optional fields as errors', () => {
      const empty = getProfileCompletionSummary(DEFAULT_PROFILE);
      expect(empty.isIncomplete).toBe(true);
      expect(empty.completedOptionalCount).toBe(0);
      expect(empty.missingFields).toEqual(['displayName', 'bio', 'interests']);

      const partial = getProfileCompletionSummary({ displayName: 'Riya' });
      expect(partial.isIncomplete).toBe(true);
      expect(partial.completedOptionalCount).toBe(1);
      expect(partial.missingFields).toEqual(['bio', 'interests']);

      const complete = getProfileCompletionSummary({
        displayName: 'Riya',
        bio: 'Testing civic flows',
        interests: ['testing'],
      });
      expect(complete.isIncomplete).toBe(false);
      expect(complete.completedOptionalCount).toBe(3);
      expect(complete.missingFields).toEqual([]);
    });
  });

  describe('recognition guide alignment', () => {
    it('explains all contributor tiers, badges, and certificate eligibility', () => {
      expect(RANK_CRITERIA_GUIDE.map((r) => r.tier)).toEqual(Object.values(CONTRIBUTOR_TIERS));
      expect(BADGE_CATALOGUE_GUIDE.map((b) => b.id)).toEqual(Object.keys(BADGE_DEFINITIONS));
      expect(CERTIFICATE_ELIGIBILITY_GUIDE.criteria.length).toBeGreaterThanOrEqual(3);
      expect(CERTIFICATE_ELIGIBILITY_GUIDE.disclaimer).toMatch(/informational/i);
    });

    it('includes documentation, testing, accessibility, design, and code interests', () => {
      expect(INTEREST_AREAS.map((a) => a.id)).toEqual([
        'documentation',
        'testing',
        'accessibility',
        'design',
        'code',
      ]);
    });
  });

  describe('lifecycle persistence, returning users, dismiss, revisit, and complete', () => {
    it('recovers cleanly from missing or corrupted storage', () => {
      expect(loadOnboardingState({ storage: null }).status).toBe(ONBOARDING_STATUSES.NOT_STARTED);

      const corrupted = createMemoryStorage({ [ONBOARDING_STORAGE_KEY]: '{not valid json' });
      const recovered = loadOnboardingState({ storage: corrupted });
      expect(recovered.status).toBe(ONBOARDING_STATUSES.NOT_STARTED);
      expect(recovered.profile.visibility).toBe(VISIBILITY_OPTIONS.PRIVATE);
    });

    it('supports dismiss, revisit, profile updates, and complete for returning users', () => {
      const storage = createMemoryStorage();
      let state = createDefaultOnboardingState('civic_dev');
      state = updateOnboardingProfile(
        state,
        { displayName: 'Devika', interests: ['documentation', 'testing'] },
        '2026-12-20T10:00:00Z'
      );
      state = markStepVisited(state, 'profile', '2026-12-20T10:01:00Z');
      state = dismissOnboarding(state, '2026-12-20T10:05:00Z');
      expect(shouldShowWelcomePanel(state)).toBe(false);
      saveOnboardingState(state, { storage });

      // Returning user reloads state
      const returning = loadOnboardingState({ storage });
      expect(returning.isReturningUser).toBe(true);
      expect(returning.status).toBe(ONBOARDING_STATUSES.DISMISSED);
      expect(returning.profile.displayName).toBe('Devika');
      expect(returning.profile.interests).toEqual(['documentation', 'testing']);
      expect(returning.visitedSteps).toEqual(['profile']);
      expect(shouldShowWelcomePanel(returning)).toBe(false);

      // Revisit & complete
      const revisited = revisitOnboarding(returning, '2026-12-21T09:00:00Z');
      expect(revisited.status).toBe(ONBOARDING_STATUSES.ACTIVE);
      expect(shouldShowWelcomePanel(revisited)).toBe(true);

      const completed = completeOnboarding(revisited, '2026-12-21T09:10:00Z');
      expect(completed.status).toBe(ONBOARDING_STATUSES.COMPLETED);
      expect(shouldShowWelcomePanel(completed)).toBe(false);
      expect(completed.profile.displayName).toBe('Devika');
    });

    it('handles storage write failures gracefully without throwing', () => {
      const throwingStorage = {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      };
      const result = saveOnboardingState(createDefaultOnboardingState(), { storage: throwingStorage });
      expect(result.ok).toBe(false);
    });
  });

  describe('first-time milestones and idempotent GitHub event handling', () => {
    it('normalizes real GitHub events and filters bots, unmerged PRs, and other repos', () => {
      expect(
        normalizeGitHubEvent({
          id: '10',
          type: 'IssuesEvent',
          actor: { login: 'dependabot[bot]' },
          repo: { name: 'GoldRay19/Civic-Help-Setu' },
          payload: { action: 'opened', issue: { number: 1, title: 'Bump', html_url: `${REPO_BASE_URL}/issues/1` } },
        })
      ).toBeNull();

      expect(
        normalizeGitHubEvent({
          id: '11',
          type: 'PullRequestEvent',
          actor: { login: 'maya-dev' },
          repo: { name: 'GoldRay19/Civic-Help-Setu' },
          payload: { action: 'closed', pull_request: { merged: false, number: 2, title: 'Draft', html_url: `${REPO_BASE_URL}/pull/2` } },
        })
      ).toBeNull();

      expect(
        normalizeGitHubEvent({
          id: '12',
          type: 'IssuesEvent',
          actor: { login: 'maya-dev' },
          repo: { name: 'other/repo' },
          payload: { action: 'opened', issue: { number: 3, title: 'Other', html_url: 'https://github.com/other/repo/issues/3' } },
        })
      ).toBeNull();

      const merged = normalizeGitHubEvent({
        id: '13',
        type: 'PullRequestEvent',
        actor: { login: 'maya-dev' },
        repo: { name: 'GoldRay19/Civic-Help-Setu' },
        created_at: '2026-12-26T12:00:00Z',
        payload: {
          action: 'closed',
          pull_request: {
            merged: true,
            number: 42,
            title: 'Improve accessibility docs',
            html_url: `${REPO_BASE_URL}/pull/42`,
          },
        },
      });
      expect(merged.milestoneType).toBe('first_merged_pr');
      expect(merged.eventId).toBe('gh_event_13');
      expect(merged.referenceNumber).toBe(42);
    });

    it('triggers each milestone once and ignores duplicate GitHub events', () => {
      const initial = createDefaultOnboardingState('maya-dev');
      const issueEvent = {
        eventId: 'evt_issue_1',
        milestoneType: 'first_issue',
        username: 'maya-dev',
        timestamp: '2026-12-25T10:00:00Z',
        referenceNumber: 101,
        title: 'Typo in guide',
        url: `${REPO_BASE_URL}/issues/101`,
      };
      const secondIssueEvent = {
        eventId: 'evt_issue_2',
        milestoneType: 'first_issue',
        username: 'maya-dev',
        timestamp: '2026-12-25T12:00:00Z',
        referenceNumber: 102,
        title: 'Another issue',
        url: `${REPO_BASE_URL}/issues/102`,
      };
      const reviewEvent = {
        eventId: 'evt_review_1',
        milestoneType: 'first_review',
        username: 'maya-dev',
        timestamp: '2026-12-26T10:00:00Z',
        referenceNumber: 205,
        title: 'Helpful review',
        url: `${REPO_BASE_URL}/pull/205`,
      };
      const mergeEvent = {
        eventId: 'evt_pr_1',
        milestoneType: 'first_merged_pr',
        username: 'maya-dev',
        timestamp: '2026-12-27T10:00:00Z',
        referenceNumber: 300,
        title: 'First merged PR',
        url: `${REPO_BASE_URL}/pull/300`,
      };

      const pass1 = processContributorEvents(initial, [issueEvent, secondIssueEvent, reviewEvent, mergeEvent]);
      expect(pass1.newlyTriggeredMilestones).toHaveLength(3);
      expect(pass1.state.status).toBe(ONBOARDING_STATUSES.ACTIVE);
      expect(pass1.state.firstVerifiedContribution.eventId).toBe('evt_issue_1');
      expect(pass1.state.triggeredMilestones.first_issue.referenceNumber).toBe(101);

      // Replaying duplicate events must not re-trigger or overwrite first contribution
      const pass2 = processContributorEvents(pass1.state, [issueEvent, reviewEvent, mergeEvent]);
      expect(pass2.newlyTriggeredMilestones).toHaveLength(0);
      expect(pass2.duplicateCount).toBe(3);
      expect(pass2.state.firstVerifiedContribution.eventId).toBe('evt_issue_1');
      expect(pass2.state.processedEventIds).toHaveLength(4);

      // Dismissed state must not be forced open by new events
      const dismissed = dismissOnboarding(pass2.state);
      const pass3 = processContributorEvents(dismissed, [
        { ...mergeEvent, eventId: 'evt_pr_2', referenceNumber: 301 },
      ]);
      expect(pass3.state.status).toBe(ONBOARDING_STATUSES.DISMISSED);
      expect(pass3.newlyTriggeredMilestones).toHaveLength(0);
    });

    it('uses warm, non-competitive copy for milestones and greetings', () => {
      for (const milestone of Object.values(MILESTONE_DEFINITIONS)) {
        const combined = `${milestone.celebrationHeadline} ${milestone.description} ${milestone.gentleNote}`;
        expect(combined).not.toMatch(/beat others|top rank|compete|hurry/i);
      }

      const withName = updateOnboardingProfile(
        processContributorEvents(createDefaultOnboardingState('maya-dev'), [
          { eventId: 'e1', milestoneType: 'first_merged_pr', username: 'maya-dev', timestamp: '2026-12-27T00:00:00Z' },
        ]).state,
        { displayName: 'Maya' }
      );
      expect(buildWelcomeGreeting(withName).headline).toBe('Welcome to Civic Help Setu, Maya!');

      const seen = acknowledgeCelebration(withName, 'first_merged_pr');
      expect(seen.seenCelebrations).toEqual(['first_merged_pr']);
    });
  });

  describe('URL and username validation helpers', () => {
    it('allows only https://github.com URLs and valid GitHub handles', () => {
      expect(isSafeGitHubUrl(`${REPO_BASE_URL}/issues/1`)).toBe(true);
      expect(isSafeGitHubUrl('http://github.com/GoldRay19/Civic-Help-Setu/issues/1')).toBe(false);
      expect(isSafeGitHubUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeGitHubUrl('https://evil.example/issues/1')).toBe(false);

      expect(sanitizeGitHubUsername('@GoldRay19')).toBe('GoldRay19');
      expect(sanitizeGitHubUsername('invalid user name')).toBe('');
      expect(sanitizeGitHubUsername('-bad')).toBe('');
    });
  });

  describe('real GitHub open-issue recommendations and fallback handling', () => {
    it('filters PRs and closed issues, prioritizes beginner-friendly tasks, and caches results', async () => {
      const storage = createMemoryStorage();
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: { get: () => '55' },
        json: async () => [
          {
            id: 1,
            number: 100,
            state: 'open',
            title: 'Already a PR',
            html_url: `${REPO_BASE_URL}/pull/100`,
            pull_request: { url: 'https://api.github.com/...' },
            labels: [{ name: 'documentation' }],
          },
          {
            id: 2,
            number: 101,
            state: 'open',
            title: 'Update setup docs',
            html_url: `${REPO_BASE_URL}/issues/101`,
            labels: [{ name: 'documentation' }],
          },
          {
            id: 3,
            number: 102,
            state: 'open',
            title: 'Add a11y labels to form',
            html_url: `${REPO_BASE_URL}/issues/102`,
            labels: [{ name: 'accessibility' }, { name: 'good first issue' }],
          },
          {
            id: 4,
            number: 103,
            state: 'closed',
            title: 'Closed issue',
            html_url: `${REPO_BASE_URL}/issues/103`,
            labels: [{ name: 'accessibility' }],
          },
        ],
      });

      const res = await fetchRecommendedIssues({
        interests: ['documentation', 'accessibility'],
        fetchImpl: mockFetch,
        storage,
        now: 1000,
      });

      expect(res.status).toBe('success');
      expect(res.issues).toHaveLength(2);
      expect(res.issues[0].number).toBe(102); // beginner-friendly ranked first
      expect(res.issues[1].number).toBe(101);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      // Cached read should not invoke fetch again
      const cached = await fetchRecommendedIssues({
        interests: ['documentation'],
        fetchImpl: mockFetch,
        storage,
        now: 2000,
      });
      expect(cached.isCached).toBe(true);
      expect(cached.issues).toHaveLength(2);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('falls back cleanly to real open GitHub label links on rate limit or network error', async () => {
      const rateLimitedFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        headers: { get: (k) => (k === 'x-ratelimit-remaining' ? '0' : null) },
      });

      const limited = await fetchRecommendedIssues({
        interests: ['testing', 'design'],
        fetchImpl: rateLimitedFetch,
        storage: createMemoryStorage(),
      });
      expect(limited.status).toBe('rate_limited');
      expect(limited.issues).toEqual([]);
      expect(limited.fallbackLinks).toHaveLength(2);
      expect(limited.fallbackLinks[0].url).toContain(`${REPO_BASE_URL}/issues?q=`);

      const failingFetch = vi.fn().mockRejectedValue(new Error('Network offline'));
      const errored = await fetchRecommendedIssues({
        interests: [],
        fetchImpl: failingFetch,
        storage: createMemoryStorage({ [ISSUES_CACHE_KEY]: 'broken-json' }),
      });
      expect(errored.status).toBe('error');
      expect(errored.fallbackLinks).toHaveLength(5);

      const unavailable = await fetchRecommendedIssues({
        interests: ['code'],
        fetchImpl: null,
        storage: null,
      });
      expect(unavailable.status).toBe('unavailable');
      expect(unavailable.fallbackLinks).toEqual(getFallbackIssueLinks(['code']));
    });
  });

  describe('public GitHub contributor events lookup', () => {
    it('handles valid events, 404 users, rate limits, bots, and network errors', async () => {
      const storage = createMemoryStorage();
      const okFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: { get: () => '40' },
        json: async () => [
          {
            id: '777',
            type: 'PullRequestReviewEvent',
            actor: { login: 'priya-reviewer' },
            repo: { name: 'GoldRay19/Civic-Help-Setu' },
            created_at: '2026-12-26T08:00:00Z',
            payload: {
              action: 'created',
              pull_request: { number: 88, title: 'Review me', html_url: `${REPO_BASE_URL}/pull/88` },
            },
          },
        ],
      });

      const okRes = await fetchContributorPublicEvents({ username: 'priya-reviewer', fetchImpl: okFetch, storage });
      expect(okRes.status).toBe('success');
      expect(okRes.events).toHaveLength(1);
      expect(okRes.events[0].milestoneType).toBe('first_review');

      const botRes = await fetchContributorPublicEvents({ username: 'dependabot[bot]', fetchImpl: okFetch, storage });
      expect(botRes.status).toBe('empty');

      const notFoundRes = await fetchContributorPublicEvents({
        username: 'missing-user',
        fetchImpl: vi.fn().mockResolvedValue({ ok: false, status: 404, headers: { get: () => '39' } }),
        storage,
      });
      expect(notFoundRes.status).toBe('not_found');

      const rateRes = await fetchContributorPublicEvents({
        username: 'rate-user',
        fetchImpl: vi.fn().mockResolvedValue({ ok: false, status: 403, headers: { get: () => '0' } }),
        storage,
      });
      expect(rateRes.status).toBe('rate_limited');
    });
  });
});
