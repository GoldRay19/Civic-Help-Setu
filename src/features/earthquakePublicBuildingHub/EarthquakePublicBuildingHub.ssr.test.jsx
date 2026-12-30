// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/earthquake-safe-public-building-hub.js';
import EarthquakePublicBuildingHub from './EarthquakePublicBuildingHub.jsx';

const routesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../learn/routes'
);

describe('Issue #8025 route registry and SSR safety', () => {
  it('registers a unique slash-free route in src/learn/routes with no collisions', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('earthquake-safe-public-building-hub');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const matches = readdirSync(routesDir)
      .filter((name) => name.endsWith('.js'))
      .filter((name) => {
        const source = readFileSync(path.join(routesDir, name), 'utf8');
        return source.includes(`'${entry.path}'`) || source.includes(`"${entry.path}"`);
      });
    expect(matches).toEqual(['earthquake-safe-public-building-hub.js']);
  });

  it('renders cleanly on the server with one h1, non-assessment notice, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/earthquake-safe-public-building-hub']}>
        <EarthquakePublicBuildingHub referenceDate="2026-12-30" />
      </MemoryRouter>
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a structural assessment');
    expect(html).toContain('cannot certify any building as safe');
    expect(html).toContain('https://ndma.gov.in/Natural-Hazards/Earthquakes');
    expect(html).toContain('https://seismo.gov.in/');
    expect(html).toContain('https://www.bis.gov.in/');
    expect(html).toContain('https://vai.bmtpc.org/');
    expect(html).toContain('https://igod.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
