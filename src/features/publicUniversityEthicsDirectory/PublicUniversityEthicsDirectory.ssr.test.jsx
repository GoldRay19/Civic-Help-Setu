import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/public-university-ethics-directory.js';
import PublicUniversityEthicsDirectory from './PublicUniversityEthicsDirectory.jsx';
import { createInitialEthicsDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicUniversityEthicsDirectory SSR & LearnRoutes auto-discovery (#5612)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'public-university-ethics-directory');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single H1, stale/conflict/missing banners, and non-approval notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicUniversityEthicsDirectory initialDataset={createInitialEthicsDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Accepting Submissions');
    expect(html).toContain('Scheduled Cycle');
    expect(html).toContain('Reconstitution / Paused');
    expect(html).toContain('Conflicting Official Notices');
    expect(html).toContain('Stale Data Visible');
    expect(html).toContain('Civic Help Setu does NOT approve research');
  });
});
