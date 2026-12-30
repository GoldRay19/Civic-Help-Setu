// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/emergency-public-records-replacement-navigator.js';
import EmergencyPublicRecordsNavigator from './EmergencyPublicRecordsNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('Issue #8131 route registry and SSR safety', () => {
  it('registers a unique slash-free route with no collisions in src/learn/routes', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('emergency-public-records-replacement-navigator');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.load).toBe('function');

    const allPaths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((def) => def.path);
    expect(allPaths.filter((p) => p === entry.path)).toHaveLength(1);
  });

  it('renders cleanly on the server with one h1, privacy warning, and official HTTPS links', () => {
    const html = renderToStaticMarkup(
      <EmergencyPublicRecordsNavigator referenceDate="2026-12-30" />
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('Never Upload Unredacted Identity Documents');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://nalsa.gov.in/');
    expect(html).toContain('https://cybercrime.gov.in/');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
