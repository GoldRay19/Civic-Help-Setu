// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/building-collapse-public-assistance-directory.js';
import BuildingCollapseDirectory from './BuildingCollapseDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8036 route registry and SSR safety', () => {
  it('registers a unique slash-free route in src/learn/routes with no collisions', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('building-collapse-public-assistance-directory');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, safety rules, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/building-collapse-public-assistance-directory']}>
        <BuildingCollapseDirectory referenceDate="2026-12-30" />
      </MemoryRouter>
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('Do not enter damaged structures');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://ndma.gov.in/');
    expect(html).toContain('https://ndrf.gov.in/');
    expect(html).toContain('https://telemanas.mohfw.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
