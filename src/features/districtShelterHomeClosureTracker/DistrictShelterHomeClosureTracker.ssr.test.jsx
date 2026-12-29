import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/district-shelter-home-inspection-closure-tracker.js';
import DistrictShelterHomeClosureTracker from './DistrictShelterHomeClosureTracker.jsx';
import { createInitialShelterClosureDataset } from './dataset.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictShelterHomeClosureTracker SSR & LearnRoutes auto-discovery (#5614)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter(
      (p) => p === 'district-shelter-home-inspection-closure-tracker',
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single H1, separated closure states, stale/conflict/missing alerts, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictShelterHomeClosureTracker initialDataset={createInitialShelterClosureDataset()} />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Recommendation Open');
    expect(html).toContain('Authority Response Recorded');
    expect(html).toContain('Verified Closure');
    expect(html).toContain('Conflicting Official Records');
    expect(html).toContain('Stale Data Visible');
    expect(html).toContain('Unavailable or Missing Provenance');
    expect(html).toContain('NO resident identities are shown');
    expect(html).toContain('Civic Help Setu does NOT independently certify facility safety');
  });
});
