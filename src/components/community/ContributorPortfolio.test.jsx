import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ContributorCard from './ContributorCard';
import ContributorPortfolioShowcase from './ContributorPortfolioShowcase';
import ContributorPortfolioPage from '../../pages/ContributorPortfolioPage';
import {
  buildContributorPortfolio,
  filterContributors,
  saveVisibilityPreference,
  loadVisibilityPreferences,
  applyVisibilityPreference,
  sortContributors,
} from '../../services/contributorPortfolioService';
import { VISIBILITY_OPTIONS } from '../../services/contributionPassportService';

function makeManyBadges(count = 7) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `BADGE_${idx + 1}`,
    name: `Verified Badge ${idx + 1}`,
    category: 'ONBOARDING',
    description: `Awarded for verified milestone #${idx + 1}`,
    icon: 'Flag',
    evidenceUrl: `https://github.com/GoldRay19/Civic-Help-Setu/pull/${idx + 1}`,
    evidenceNumber: idx + 1,
    evidenceDigest: `dig_0000000${idx}`,
  }));
}

function renderWithRouter(ui, initialEntries = ['/']) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={initialEntries}>
      {ui}
    </MemoryRouter>
  );
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('ContributorCard, Showcase & Portfolio Page (#6558)', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.clear?.();
    }
  });

  it('renders initials fallback when avatar URL is missing', () => {
    const profile = buildContributorPortfolio({
      contributor: { login: 'kiran-patel', avatar_url: '', contributions: 4 },
      lastUpdatedAt: '2026-12-20T08:00:00Z',
    });

    const html = renderWithRouter(<ContributorCard profile={profile} variant="directory" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('initials avatar');
    expect(html).toContain('KP');
  });

  it('renders safe avatar img tag with lazy loading when GitHub avatar URL is valid', () => {
    const profile = buildContributorPortfolio({
      contributor: {
        login: 'rohan-nair',
        avatar_url: 'https://avatars.githubusercontent.com/u/999?v=4',
        contributions: 2,
      },
    });

    const html = renderWithRouter(<ContributorCard profile={profile} variant="directory" />);
    expect(html).toContain('src="https://avatars.githubusercontent.com/u/999?v=4"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("rohan-nair&#x27;s GitHub avatar");
  });

  it('handles very long usernames and enforces display name opt-in', () => {
    const longLogin = 'supercalifragilisticexpialidocious-open-source-civic-contributor-2026';

    const defaultProfile = buildContributorPortfolio({
      contributor: {
        login: longLogin,
        name: 'Hidden Until Opted In',
        contributions: 7,
      },
    });
    const defaultHtml = renderWithRouter(
      <ContributorCard profile={defaultProfile} variant="directory" />
    );
    expect(defaultHtml).toContain(`@${longLogin}`);
    expect(defaultHtml).not.toContain('Hidden Until Opted In');

    const optedInProfile = buildContributorPortfolio({
      contributor: {
        login: longLogin,
        name: 'Opted In Display Name',
        contributions: 7,
      },
      preference: { showDisplayName: true },
    });
    const optedInHtml = renderWithRouter(
      <ContributorCard profile={optedInProfile} variant="profile" />
    );
    expect(optedInHtml).toContain('Opted In Display Name');
    expect(optedInHtml).toContain(`@${longLogin}`);
  });

  it('caps many badges cleanly in directory view and displays all with evidence in profile view', () => {
    const profile = {
      ...buildContributorPortfolio({
        contributor: { login: 'badge-collector', contributions: 15 },
        mergedPRs: [{ number: 10, title: 'feat: badges', merged_at: '2026-12-01T00:00:00Z' }],
      }),
      earnedBadges: makeManyBadges(7),
    };

    const dirHtml = renderWithRouter(<ContributorCard profile={profile} variant="directory" />);
    expect(dirHtml).toContain('Verified Badge 1');
    expect(dirHtml).toContain('Verified Badge 3');
    expect(dirHtml).not.toContain('Verified Badge 4');
    expect(dirHtml).toContain('+4 more badges');
    expect(dirHtml).toContain('aria-expanded="false"');

    const profHtml = renderWithRouter(<ContributorCard profile={profile} variant="profile" />);
    expect(profHtml).toContain('Verified Badge 7');
    expect(profHtml).toContain('https://github.com/GoldRay19/Civic-Help-Setu/pull/7');
    expect(profHtml).toContain('dig_00000006');
  });

  it('handles empty profiles without fabricating highlights, badges, or ranks', () => {
    const emptyProfile = buildContributorPortfolio({
      contributor: { login: 'quiet-member', contributions: 0 },
      mergedPRs: [],
      acceptedIssues: [],
      reviews: [],
    });

    const html = renderWithRouter(<ContributorCard profile={emptyProfile} variant="profile" />);
    expect(html).toContain('No verified badges earned yet.');
    expect(html).toContain('No merged PR or accepted issue highlights recorded yet.');
    expect(html).toContain('aria-label="Contributor card for @quiet-member"');
  });

  it('shows rank pending verification and unavailable metrics when detailed API data is absent', () => {
    const unverifiedProfile = buildContributorPortfolio({
      contributor: { login: 'commit-only-user', contributions: 25 },
      mergedPRs: null,
      acceptedIssues: null,
      reviews: null,
    });

    const html = renderWithRouter(<ContributorCard profile={unverifiedProfile} variant="directory" />);
    expect(html).toContain('Rank pending verification');
    expect(html).toContain('unavailable from GitHub');
    expect(html).not.toContain('Fellow');
  });

  it('renders loading state before initial fetch resolves', () => {
    const html = renderWithRouter(<ContributorPortfolioShowcase />);
    expect(html).toContain('aria-label="Loading contributor cards"');
    expect(html).toContain('Checking verified public GitHub records');
    expect(html).toContain('What each metric counts (verified definitions)');
  });

  it('renders unavailable state on API failure with GitHub fallback link', () => {
    const html = renderWithRouter(
      <ContributorPortfolioShowcase
        initialData={{
          status: 'unavailable',
          contributors: [],
          lastUpdatedAt: null,
          isStale: false,
          errorMessage: 'GitHub API returned HTTP 503.',
        }}
      />
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('GitHub contributor data is temporarily unavailable');
    expect(html).toContain('HTTP 503');
    expect(html).toContain('Open GitHub contributor graph');
    expect(html).toContain('https://github.com/GoldRay19/Civic-Help-Setu/graphs/contributors');
  });

  it('renders stale snapshot warning with last-updated timestamp', () => {
    const staleProfile = buildContributorPortfolio({
      contributor: { login: 'stale-user', contributions: 6 },
      lastUpdatedAt: '2026-12-01T10:00:00Z',
    });

    const html = renderWithRouter(
      <ContributorPortfolioShowcase
        initialData={{
          status: 'stale',
          contributors: [staleProfile],
          lastUpdatedAt: '2026-12-01T10:00:00Z',
          isStale: true,
          warningMessage: 'Rate limited.',
        }}
      />
    );

    expect(html).toContain('Showing cached contributor snapshot (stale data)');
    expect(html).toContain('(stale snapshot)');
    expect(html).toContain('@stale-user');
  });

  it('renders empty directory state when no contributors are returned', () => {
    const html = renderWithRouter(
      <ContributorPortfolioShowcase
        initialData={{
          status: 'empty',
          contributors: [],
          lastUpdatedAt: '2026-12-10T10:00:00Z',
          isStale: false,
        }}
      />
    );

    expect(html).toContain('No verified contributors found yet');
    expect(html).toContain('Explore ways to contribute');
  });

  it('renders neutral filters, metric legend, and excludes hidden/private profiles', () => {
    const storage = createMemoryStorage();
    saveVisibilityPreference('hidden-dev', { visibility: VISIBILITY_OPTIONS.PRIVATE }, storage);
    const prefs = loadVisibilityPreferences(storage);

    const hidden = buildContributorPortfolio({
      contributor: { login: 'hidden-dev', contributions: 8 },
      preference: prefs['hidden-dev'],
    });
    const docHero = buildContributorPortfolio({
      contributor: { login: 'doc-hero', contributions: 4 },
      mergedPRs: [{ number: 12, title: 'docs: add setup FAQ', merged_at: '2026-12-10T00:00:00Z', labels: ['documentation'] }],
    });
    const a11yHero = buildContributorPortfolio({
      contributor: { login: 'a11y-hero', contributions: 3 },
      mergedPRs: [{ number: 13, title: 'fix: ARIA focus ring', merged_at: '2026-12-12T00:00:00Z', labels: ['accessibility'] }],
    });

    const html = renderWithRouter(
      <ContributorPortfolioShowcase
        initialData={{
          status: 'success',
          contributors: [hidden, docHero, a11yHero],
          lastUpdatedAt: '2026-12-15T12:00:00Z',
          isStale: false,
        }}
      />
    );

    expect(html).toContain('@doc-hero');
    expect(html).toContain('@a11y-hero');
    expect(html).not.toContain('@hidden-dev');
    expect(html).toContain('1 hidden by local visibility preference');
    expect(html).toContain('aria-label="Filter contributors by contribution area"');
    expect(html).toContain('What each metric counts (verified definitions)');
    expect(html).toContain('aria-live="polite"');

    // Verify neutral filtering & sorting helpers
    expect(filterContributors([hidden, docHero, a11yHero], 'accessibility').map((c) => c.login)).toEqual(['a11y-hero']);
    expect(sortContributors([docHero, a11yHero], 'alphabetical_asc').map((c) => c.login)).toEqual(['a11y-hero', 'doc-hero']);
  });

  it('renders public portfolio page with social preview and blocks private profiles', () => {
    const dev = buildContributorPortfolio({
      contributor: {
        id: 55,
        login: 'anita-dev',
        name: 'Anita Dev',
        bio: 'Civic accessibility contributor',
        contributions: 11,
      },
      mergedPRs: [
        {
          number: 55,
          title: 'fix: screen reader announcement',
          merged_at: '2026-12-20T00:00:00Z',
          html_url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/55',
          labels: ['accessibility'],
        },
      ],
      lastUpdatedAt: '2026-12-22T00:00:00Z',
    });

    const publicHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/contributors/anita-dev']}>
        <Routes>
          <Route
            path="/contributors/:username"
            element={
              <ContributorPortfolioPage
                initialData={{
                  status: 'success',
                  contributors: [dev],
                  lastUpdatedAt: '2026-12-22T00:00:00Z',
                  isStale: false,
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(publicHtml).toContain('Social preview card showing verified contributions');
    expect(publicHtml).toContain('data:image/svg+xml;charset=utf-8,');
    expect(publicHtml).toContain('Visibility &amp; privacy preferences');
    expect(publicHtml).toContain('https://github.com/GoldRay19/Civic-Help-Setu/pull/55');

    const privateDev = applyVisibilityPreference(dev, { visibility: VISIBILITY_OPTIONS.PRIVATE });
    const privateSocialHtml = renderWithRouter(
      <ContributorCard profile={privateDev} variant="social" shareUrl="https://civic.example/contributors/anita-dev" />
    );
    expect(privateSocialHtml).toContain('Social preview cards are disabled while this profile is set to Private');
    expect(privateSocialHtml).not.toContain('data:image/svg+xml');
  });

  it('renders portfolio not found state honestly without inventing profile data', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/contributors/nobody-here']}>
        <Routes>
          <Route
            path="/contributors/:username"
            element={
              <ContributorPortfolioPage
                initialData={{
                  status: 'success',
                  contributors: [],
                  lastUpdatedAt: '2026-12-22T00:00:00Z',
                  isStale: false,
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(html).toContain('Portfolio not found');
    expect(html).toContain('@nobody-here');
    expect(html).toContain('https://github.com/nobody-here');
  });
});
