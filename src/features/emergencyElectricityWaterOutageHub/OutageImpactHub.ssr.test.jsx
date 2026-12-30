import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OutageImpactHub from './OutageImpactHub.jsx';
import routeDefs from '../../learn/routes/emergency-electricity-water-outage-hub.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('OutageImpactHub SSR and route registration', () => {
  it('renders cleanly to static markup without browser globals and has one h1', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OutageImpactHub />
      </MemoryRouter>
    );
    expect(html).toContain('Emergency Electricity &amp; Water Outage Impact Reporting Hub');
    expect(html).toContain('NOT a government service');
    expect(html).toContain('Confirmed official estimates');
    expect(html).toContain('Unverified observations');
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('emergency-electricity-water-outage-hub');
    expect(entry.path.includes('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((item) => item.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });
});
