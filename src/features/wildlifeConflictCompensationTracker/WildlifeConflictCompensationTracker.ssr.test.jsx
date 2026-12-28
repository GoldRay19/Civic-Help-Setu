import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/wildlife-conflict-compensation-claim-tracker.js';
import WildlifeConflictCompensationTracker from './WildlifeConflictCompensationTracker.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('wildlife-conflict-compensation-claim-tracker route & SSR smoke', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('wildlife-conflict-compensation-claim-tracker');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.load).toBe('function');
    expect(allPaths.filter((p) => p === route.path)).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
  });

  it('renders cleanly server-side with exactly one h1 and scope disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WildlifeConflictCompensationTracker />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Wildlife Conflict Compensation Claim and Forest Department Response Tracker');
    expect(html).toContain('NOT a government service');
    expect(html).toContain('https://www.mahaforest.gov.in/');
  });
});
