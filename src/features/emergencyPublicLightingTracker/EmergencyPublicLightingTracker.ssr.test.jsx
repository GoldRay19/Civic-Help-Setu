// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/emergency-public-lighting-evacuation-access-tracker.js';
import EmergencyPublicLightingTracker from './EmergencyPublicLightingTracker.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8122 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('emergency-public-lighting-evacuation-access-tracker');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, non-government notice, official links, and no raw HTML injection', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyPublicLightingTracker referenceDate="2026-12-30" />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('https://ndma.gov.in/');
    expect(html).toContain('None verified in this tool');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
