import { describe, it, expect, vi } from 'vitest';
import {
  METRIC_DEFINITIONS,
  PORTFOLIO_CACHE_STORAGE_KEY,
  PORTFOLIO_CACHE_TTL_MS,
  PORTFOLIO_PREFS_STORAGE_KEY,
  PORTFOLIO_SORT_OPTIONS,
  applyVisibilityPreference,
  buildContributorPortfolio,
  buildPortfolioMarkdown,
  buildPortfolioShareUrl,
  classifyIssue,
  classifyPullRequest,
  escapeXml,
  fetchContributorPortfolios,
  filterContributors,
  generateSocialPreviewSvg,
  getInitials,
  isSafeAvatarUrl,
  isSafeGitHubUrl,
  loadVisibilityPreferences,
  saveVisibilityPreference,
  sortContributors,
} from './contributorPortfolioService.js';
import { VISIBILITY_OPTIONS } from './contributionPassportService.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    _dump: () => Object.fromEntries(store.entries()),
  };
}

describe('contributorPortfolioService (#6558)', () => {
  describe('safety & formatting helpers', () => {
    it('allows only HTTPS GitHub links and avatar hosts', () => {
      expect(isSafeGitHubUrl('https://github.com/GoldRay19/Civic-Help-Setu/pull/42')).toBe(true);
      expect(isSafeGitHubUrl('http://github.com/GoldRay19')).toBe(false);
      expect(isSafeGitHubUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeGitHubUrl('https://evil.example/phish')).toBe(false);

      expect(isSafeAvatarUrl('https://avatars.githubusercontent.com/u/123?v=4')).toBe(true);
      expect(isSafeAvatarUrl('https://evil.example/avatar.png')).toBe(false);
      expect(isSafeAvatarUrl('')).toBe(false);
    });

    it('computes clean initials and escapes XML entities', () => {
      expect(getInitials('ananya-sharma')).toBe('AS');
      expect(getInitials('@GoldRay19')).toBe('GO');
      expect(getInitials('')).toBe('C');
      expect(escapeXml('<script>"a&b"</script>')).toBe('&lt;script&gt;&quot;a&amp;b&quot;&lt;/script&gt;');
    });

    it('builds stable encoded portfolio URLs', () => {
      expect(buildPortfolioShareUrl('alice-dev', 'https://civic.example')).toBe(
        'https://civic.example/contributors/alice-dev'
      );
      expect(buildPortfolioShareUrl('user name', 'https://civic.example/')).toBe(
        'https://civic.example/contributors/user%20name'
      );
    });
  });

  describe('classification & verification integrity', () => {
    it('classifies PRs and issues accurately from labels and titles', () => {
      const prCls = classifyPullRequest({
        title: 'docs: add screen-reader keyboard guide',
        labels: [{ name: 'accessibility' }, { name: 'security' }],
      });
      expect(prCls.isDocumentation).toBe(true);
      expect(prCls.isAccessibility).toBe(true);
      expect(prCls.isSecurity).toBe(true);

      const issueCls = classifyIssue({
        title: 'Update WCAG contrast documentation',
        state_reason: 'completed',
        labels: [{ name: 'accepted' }],
      });
      expect(issueCls.isAccepted).toBe(true);
      expect(issueCls.isDocumentation).toBe(true);
      expect(issueCls.isAccessibility).toBe(true);
    });

    it('excludes bot accounts and strips private fields', () => {
      expect(buildContributorPortfolio({ contributor: { login: 'dependabot[bot]', contributions: 50 } })).toBeNull();

      const profile = buildContributorPortfolio({
        contributor: {
          id: 7,
          login: 'priya-civic',
          name: 'Priya Civic',
          email: 'private@example.com',
          phone: '+91-9999999999',
          address: 'Secret St',
          location: 'Mumbai',
          bio: 'Contact me at leak@example.com for civic tech!',
          avatar_url: '',
          html_url: 'https://github.com/priya-civic',
          contributions: 14,
        },
        preference: { showDisplayName: false, showBio: true },
      });

      expect(profile.email).toBeUndefined();
      expect(profile.phone).toBeUndefined();
      expect(profile.location).toBeUndefined();
      expect(profile.bio).not.toContain('leak@example.com');
      expect(profile.bio).toContain('[redacted]');
      // Display name is NOT exposed without explicit opt-in
      expect(profile.displayName).toBeNull();
      expect(profile.publicLabel).toBe('@priya-civic');
    });

    it('never fabricates ranks, badges, or detailed metrics when only commit data exists', () => {
      const profile = buildContributorPortfolio({
        contributor: {
          id: 1,
          login: 'new-contributor',
          html_url: 'https://github.com/new-contributor',
          contributions: 9,
        },
        mergedPRs: null,
        acceptedIssues: null,
        reviews: null,
      });

      expect(profile.metrics.commits).toBe(9);
      expect(profile.metrics.mergedPRs).toBeNull();
      expect(profile.metrics.acceptedIssues).toBeNull();
      expect(profile.metrics.documentation).toBeNull();
      expect(profile.metrics.accessibility).toBeNull();
      expect(profile.metrics.reviews).toBeNull();
      expect(profile.metricsVerified).toBe(false);
      expect(profile.tier).toBeNull();
      expect(profile.tierVerified).toBe(false);
      expect(profile.earnedBadges).toEqual([]);
      expect(profile.highlights).toEqual([]);
    });

    it('computes verified metrics, badges, rank, and PR/issue links from verified records', () => {
      const profile = buildContributorPortfolio({
        contributor: {
          id: 2,
          login: 'maya-dev',
          name: 'Maya Dev',
          avatar_url: 'https://avatars.githubusercontent.com/u/2?v=4',
          html_url: 'https://github.com/maya-dev',
          contributions: 33,
        },
        mergedPRs: [
          {
            number: 101,
            title: 'docs: update contributor guide',
            merged_at: '2026-12-01T10:00:00Z',
            merge_commit_sha: 'abc123',
            html_url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/101',
            labels: [{ name: 'documentation' }],
          },
          {
            number: 102,
            title: 'fix: improve ARIA labels on forms',
            merged_at: '2026-12-05T10:00:00Z',
            merge_commit_sha: 'def456',
            html_url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/102',
            labels: [{ name: 'accessibility' }, { name: 'bug' }],
          },
        ],
        acceptedIssues: [
          {
            number: 201,
            title: 'doc: clarify passport checklist steps',
            state_reason: 'completed',
            closed_at: '2026-12-03T10:00:00Z',
            html_url: 'https://github.com/GoldRay19/Civic-Help-Setu/issues/201',
            labels: [{ name: 'documentation' }],
          },
          {
            number: 202,
            title: 'random closed duplicate',
            state_reason: 'not_planned',
            closed_at: '2026-12-04T10:00:00Z',
            labels: [{ name: 'duplicate' }],
          },
        ],
        reviews: [{ id: 1 }, { id: 2 }],
        lastUpdatedAt: '2026-12-10T12:00:00Z',
        preference: { visibility: VISIBILITY_OPTIONS.PUBLIC, showDisplayName: true },
      });

      expect(profile.displayName).toBe('Maya Dev');
      expect(profile.metrics.mergedPRs).toBe(2);
      expect(profile.metrics.acceptedIssues).toBe(1);
      expect(profile.metrics.documentation).toBe(2); // 1 doc PR + 1 accepted doc issue
      expect(profile.metrics.accessibility).toBe(1);
      expect(profile.metrics.reviews).toBe(2);
      expect(profile.tierVerified).toBe(true);
      expect(profile.tier).toBeTruthy();
      expect(profile.earnedBadges.map((b) => b.id)).toContain('FIRST_MERGED_PR');
      expect(profile.earnedBadges.map((b) => b.id)).toContain('ACCESSIBILITY_ADVOCATE');
      expect(profile.highlights[0].url).toBe('https://github.com/GoldRay19/Civic-Help-Setu/pull/102');
      expect(profile.highlights.some((h) => h.number === 202)).toBe(false);
    });
  });

  describe('visibility preferences & persistence', () => {
    it('saves and reloads visibility preferences and display name opt-in', () => {
      const storage = createMemoryStorage();
      saveVisibilityPreference(
        'Maya-Dev',
        { visibility: VISIBILITY_OPTIONS.PRIVATE, showDisplayName: true, showBio: false },
        storage
      );

      const loaded = loadVisibilityPreferences(storage);
      expect(loaded['maya-dev'].visibility).toBe(VISIBILITY_OPTIONS.PRIVATE);
      expect(loaded['maya-dev'].showDisplayName).toBe(true);
      expect(loaded['maya-dev'].showBio).toBe(false);
      expect(storage._dump()[PORTFOLIO_PREFS_STORAGE_KEY]).toBeTruthy();

      const profile = buildContributorPortfolio({
        contributor: { login: 'maya-dev', name: 'Maya Dev', bio: 'Hello' },
      });
      const updated = applyVisibilityPreference(profile, loaded['maya-dev'], 'Maya Dev', 'Hello');
      expect(updated.visibility).toBe(VISIBILITY_OPTIONS.PRIVATE);
      expect(updated.displayName).toBe('Maya Dev');
      expect(updated.bio).toBe('');
    });

    it('hides PRIVATE and UNLISTED contributors from directory filtering', () => {
      const pub = buildContributorPortfolio({
        contributor: { login: 'alpha' },
        mergedPRs: [{ number: 1, title: 'feat: a', merged_at: '2026-12-01T00:00:00Z' }],
        preference: { visibility: VISIBILITY_OPTIONS.PUBLIC },
      });
      const unlisted = buildContributorPortfolio({
        contributor: { login: 'beta' },
        mergedPRs: [{ number: 2, title: 'feat: b', merged_at: '2026-12-01T00:00:00Z' }],
        preference: { visibility: VISIBILITY_OPTIONS.UNLISTED },
      });
      const priv = buildContributorPortfolio({
        contributor: { login: 'gamma' },
        mergedPRs: [{ number: 3, title: 'feat: c', merged_at: '2026-12-01T00:00:00Z' }],
        preference: { visibility: VISIBILITY_OPTIONS.PRIVATE },
      });

      const filtered = filterContributors([pub, unlisted, priv], 'all');
      expect(filtered.map((c) => c.login)).toEqual(['alpha']);
    });

    it('provides neutral sorting options without ranking bias', () => {
      const ids = PORTFOLIO_SORT_OPTIONS.map((o) => o.id);
      expect(ids).toContain('alphabetical_asc');
      expect(ids).toContain('alphabetical_desc');
      expect(ids).toContain('broadest_focus');
      expect(ids).not.toContain('score');
      expect(ids).not.toContain('rank');

      const a = buildContributorPortfolio({
        contributor: { login: 'zara' },
        mergedPRs: [{ number: 1, title: 'docs: guide', merged_at: '2026-12-09T00:00:00Z', labels: ['documentation', 'a11y'] }],
      });
      const b = buildContributorPortfolio({
        contributor: { login: 'arjun' },
        mergedPRs: [{ number: 2, title: 'fix: bug', merged_at: '2026-12-01T00:00:00Z' }],
      });

      expect(sortContributors([a, b], 'alphabetical_asc').map((c) => c.login)).toEqual(['arjun', 'zara']);
      expect(sortContributors([a, b], 'recently_active').map((c) => c.login)).toEqual(['zara', 'arjun']);
      expect(sortContributors([a, b], 'broadest_focus').map((c) => c.login)).toEqual(['zara', 'arjun']);
    });
  });

  describe('fetchContributorPortfolios states', () => {
    it('returns unavailable on API failure with no cache', async () => {
      const storage = createMemoryStorage();
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        headers: { get: () => null },
      });

      const res = await fetchContributorPortfolios({ fetchImpl: mockFetch, storage, forceRefresh: true });
      expect(res.status).toBe('unavailable');
      expect(res.contributors).toEqual([]);
      expect(res.errorMessage).toContain('500');
    });

    it('returns unavailable with rate-limit message on 403 remaining=0', async () => {
      const storage = createMemoryStorage();
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        headers: { get: (h) => (h === 'x-ratelimit-remaining' ? '0' : null) },
      });

      const res = await fetchContributorPortfolios({ fetchImpl: mockFetch, storage, forceRefresh: true });
      expect(res.status).toBe('unavailable');
      expect(res.rateLimited).toBe(true);
    });

    it('serves stale snapshot with lastUpdatedAt when refresh fails after TTL', async () => {
      const oldTime = Date.UTC(2026, 11, 1, 10, 0, 0);
      const now = oldTime + PORTFOLIO_CACHE_TTL_MS + 60_000;
      const storage = createMemoryStorage({
        [PORTFOLIO_CACHE_STORAGE_KEY]: JSON.stringify({
          cachedAt: new Date(oldTime).toISOString(),
          detailsAvailable: true,
          contributors: [
            {
              contributor: { id: 1, login: 'cached-dev', html_url: 'https://github.com/cached-dev', contributions: 12 },
              mergedPRs: [],
              acceptedIssues: [],
              reviews: [],
            },
          ],
        }),
      });

      const mockFetch = vi.fn().mockRejectedValue(new Error('Network offline'));
      const res = await fetchContributorPortfolios({ fetchImpl: mockFetch, storage, now });
      expect(res.status).toBe('stale');
      expect(res.isStale).toBe(true);
      expect(res.lastUpdatedAt).toBe(new Date(oldTime).toISOString());
      expect(res.contributors.map((c) => c.login)).toEqual(['cached-dev']);
    });

    it('returns partial warning when secondary PR/issue endpoints fail without fabricating counts', async () => {
      const storage = createMemoryStorage();
      const mockFetch = vi.fn(async (url) => {
        if (url.includes('/contributors')) {
          return {
            ok: true,
            status: 200,
            headers: { get: () => '40' },
            json: async () => [{ id: 1, login: 'solo-dev', html_url: 'https://github.com/solo-dev', contributions: 5 }],
          };
        }
        return {
          ok: false,
          status: 403,
          headers: { get: () => '0' },
        };
      });

      const res = await fetchContributorPortfolios({ fetchImpl: mockFetch, storage, forceRefresh: true });
      expect(res.status).toBe('success');
      expect(res.detailsAvailable).toBe(false);
      expect(res.warningMessage).toBeTruthy();
      expect(res.contributors[0].metrics.commits).toBe(5);
      expect(res.contributors[0].metrics.mergedPRs).toBeNull();
      expect(res.contributors[0].tierVerified).toBe(false);
    });
  });

  describe('social preview SVG & markdown export', () => {
    it('escapes user text safely in generated SVG and blocks private profiles', () => {
      const risky = buildContributorPortfolio({
        contributor: {
          login: 'user<script>',
          name: 'Name & "Quote"',
          contributions: 4,
        },
        mergedPRs: [{ number: 5, title: 'docs: test', merged_at: '2026-12-01T00:00:00Z' }],
        lastUpdatedAt: '2026-12-10T00:00:00Z',
        preference: { visibility: VISIBILITY_OPTIONS.PUBLIC, showDisplayName: true },
      });

      const svg = generateSocialPreviewSvg(risky);
      expect(svg).toContain('<svg');
      expect(svg).not.toContain('<script>');
      expect(svg).toContain('&lt;script&gt;');
      expect(svg).toContain('Name &amp; &quot;Quote&quot;');

      const md = buildPortfolioMarkdown(risky, 'https://civic.example/contributors/user');
      expect(md).toContain('https://civic.example/contributors/user');
      expect(Object.keys(METRIC_DEFINITIONS)).toContain('accessibility');

      const privProfile = applyVisibilityPreference(risky, { visibility: VISIBILITY_OPTIONS.PRIVATE });
      expect(generateSocialPreviewSvg(privProfile)).toBeNull();
      expect(buildPortfolioMarkdown(privProfile, 'https://civic.example')).toBe('');
    });
  });
});
