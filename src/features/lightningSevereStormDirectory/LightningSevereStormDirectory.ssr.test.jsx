// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/lightning-severe-storm-directory.js';
import LightningSevereStormDirectory from './LightningSevereStormDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8098 route registry and SSR safety', () => {
  it('registers a unique slash-free route in src/learn/routes with no collisions', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('lightning-severe-storm-directory');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, non-forecast notice, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LightningSevereStormDirectory referenceNow="2026-12-30" />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a live forecast or dispatch service');
    expect(html).toContain('https://mausam.imd.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://112.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
