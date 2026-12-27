import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/ferry-timetable-seasonal-suspension.js';
import PublicFerryDisruptionBoardPage from '../../pages/PublicFerryDisruptionBoardPage.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Ferry timetable & safety verification route registry & SSR (#6106)', () => {
  it('registers a unique learn route and renders required disclosures safely', async () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === 'ferry-timetable-seasonal-suspension')).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);

    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('ferry-timetable-seasonal-suspension');
    expect(route[0].path.startsWith('/')).toBe(false);
    expect(typeof route[0].load).toBe('function');

    const { default: Workspace } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Workspace />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('independent civic-information platform');
    expect(html).toContain('Illustrative demo records');
    expect(html).toContain('/public-ferry-disruption-board');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
  });

  it('renders loading, offline, and error states cleanly in SSR', async () => {
    const { default: Workspace } = await route[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Workspace initialLoading initialOffline initialError="feed-down" />
      </MemoryRouter>,
    );

    expect(html).toContain('Loading ferry verification catalog');
    expect(html).toContain('Offline mode:');
    expect(html).toContain('Unable to load the verification feed');
    expect(html).toContain('Retry');
  });

  it('links from PublicFerryDisruptionBoardPage to the verification workspace', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicFerryDisruptionBoardPage />
      </MemoryRouter>,
    );

    expect(html).toContain('/learn/ferry-timetable-seasonal-suspension');
    expect(html).toContain('Open Safety Notice &amp; Seasonal Timetable Verification');
  });
});
