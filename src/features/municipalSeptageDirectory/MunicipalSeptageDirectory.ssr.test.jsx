import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/municipal-septage-treatment-directory.js';
import MunicipalSeptageDirectory from './MunicipalSeptageDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('municipal-septage-treatment-directory route & SSR', () => {
  it('registers a unique, slash-free path in src/learn/routes with no collisions', () => {
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('municipal-septage-treatment-directory');
    expect(route.path.startsWith('/')).toBe(false);
    expect(typeof route.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    const matches = allPaths.filter((p) => p === route.path);
    expect(matches).toHaveLength(1);
  });

  it('server-renders cleanly with no window access errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalSeptageDirectory />
      </MemoryRouter>
    );
    expect(html).toContain('Municipal Septage Treatment Facility Directory');
    expect(html).toContain('does not submit complaints or certify facilities');
    expect(html).toContain('Illustrative Sample');
  });
});
