import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/district-land-map-boundary-mismatch-survey-tracker.js';
import DistrictLandMapMismatchTracker from './DistrictLandMapMismatchTracker.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictLandMapMismatchTracker SSR & LearnRoutes auto-discovery (#6453)', () => {
  it('registers a unique slash-free route with zero collisions in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path)
    );
    const matching = allPaths.filter(
      (p) => p === 'district-land-map-boundary-mismatch-survey-tracker'
    );
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR without window/localStorage errors and preserves non-ownership notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictLandMapMismatchTracker />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'District Land Record Map Boundary Mismatch &amp; Survey Request Case Tracker'
    );
    expect(html).toContain('Does Not Assert Ownership or Submit Filings');
    expect(html).toContain('2026-12-29');
  });
});
