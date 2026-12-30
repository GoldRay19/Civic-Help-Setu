// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/urban-fire-evacuation-directory-8091.js';
import UrbanFireEvacuationDirectory8091 from './UrbanFireEvacuationDirectory8091.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8091 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('urban-fire-evacuation-directory-8091');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, emergency numbers, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UrbanFireEvacuationDirectory8091 referenceDate="2026-12-30" />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('tel:112');
    expect(html).toContain('tel:101');
    expect(html).toContain('tel:108');
    expect(html).toContain('https://ndma.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('NOT an emergency dispatch service');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
