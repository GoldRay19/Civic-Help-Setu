import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WaterloggingDashboard from './WaterloggingDashboard.jsx';
import routeDefs from '../../learn/routes/urban-flooding-hotspot-reporting.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('WaterloggingDashboard SSR and route registration', () => {
  it('renders static markup cleanly without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WaterloggingDashboard />
      </MemoryRouter>
    );
    expect(html).toContain('Urban Flooding Hotspot Reporting');
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('not a government service');
  });

  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('urban-flooding-hotspot-reporting');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((entry) => entry.path);
    const matching = allPaths.filter((p) => p === routeDefs[0].path);
    expect(matching).toHaveLength(1);
  });
});
