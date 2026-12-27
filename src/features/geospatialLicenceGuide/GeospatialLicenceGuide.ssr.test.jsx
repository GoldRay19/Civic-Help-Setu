import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GeospatialLicenceGuide from './GeospatialLicenceGuide.jsx';
import routeDefs from '../../learn/routes/public-geospatial-data-licence-guide.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('GeospatialLicenceGuide SSR & route registry', () => {
  it('renders valid initial SSR markup with a single h1 and skip link', () => {
    const html = renderToStaticMarkup(<GeospatialLicenceGuide referenceDate="2026-12-27" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Geospatial Data Licence');
    expect(html).toContain('gsg-skip-link');
    expect(html).toContain('Informational notice:');
  });

  it('registers a unique learn route with no leading slash or conflict', () => {
    expect(routeDefs).toHaveLength(1);
    const target = routeDefs[0];
    expect(target.path).toBe('public-geospatial-data-licence-guide');
    expect(target.path.startsWith('/')).toBe(false);
    expect(typeof target.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    const occurrences = allPaths.filter((p) => p === target.path);
    expect(occurrences).toHaveLength(1);
  });
});
