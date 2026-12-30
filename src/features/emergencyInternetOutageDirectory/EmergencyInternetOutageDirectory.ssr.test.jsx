// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/emergency-internet-outage-directory.js';
import EmergencyInternetOutageDirectory from './EmergencyInternetOutageDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8132 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('emergency-internet-outage-directory');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, non-government notice, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyInternetOutageDirectory referenceDate="2026-12-30T12:00:00Z" />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Internet &amp; Telecom Outage Directory');
    expect(html).toContain('not a government service');
    expect(html).toContain('No live district outage notices connected');
    expect(html).not.toContain('dangerouslySetInnerHTML');

    const sourcesHtml = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyInternetOutageDirectory
          referenceDate="2026-12-30T12:00:00Z"
          initialTab="sources"
        />
      </MemoryRouter>
    );
    expect(sourcesHtml).toContain('https://www.dot.gov.in/');
    expect(sourcesHtml).toContain('https://sachet.ndma.gov.in/');
    expect(sourcesHtml).toContain('https://pmwani.cdot.in/');
    expect(sourcesHtml).toContain('https://newsonair.gov.in/');
  });
});
